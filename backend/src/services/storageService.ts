import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { db } from '../config/firebase.js';
import { AppError } from '../utils/AppError.js';
import logger from '../utils/logger.js';
import { ERROS, REGRAS_DEMANDA } from '@falacidadao/shared';

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const TTL_UPLOAD_MS = REGRAS_DEMANDA.TOKEN_TTL_MS; // 30 minutos

export interface UploadTemporarioDoc {
    token: string;
    nomeArquivo: string;
    url: string;
    tamanho: number;
    criado_em: string;
    expira_em: number;
    consumido: boolean;
    demanda_protocolo: string | null;
    consumido_em?: string;
}

/**
 * Inspeciona rigorosamente os bytes mágicos (magic numbers) do cabeçalho binário.
 * Rejeita qualquer payload disfarçado (HTML, SVG, polyglots ou executáveis).
 */
export const validarMagicBytes = (buffer: Buffer): 'jpeg' | 'png' | 'webp' => {
    if (!buffer || buffer.length < 12) {
        throw new AppError(ERROS.E_ARQUIVO_INVALIDO.mensagem, 400, ERROS.E_ARQUIVO_INVALIDO.codigo);
    }

    // Varredura prévia para bloquear HTML/XML/SVG embutido nos primeiros 512 bytes
    const inicioTexto = buffer.subarray(0, Math.min(buffer.length, 512)).toString('utf-8').toLowerCase();
    if (
        inicioTexto.includes('<html') ||
        inicioTexto.includes('<!doctype') ||
        inicioTexto.includes('<svg') ||
        inicioTexto.includes('<?xml') ||
        inicioTexto.includes('<script')
    ) {
        throw new AppError('Conteúdo inválido ou potencialmente malicioso detectado.', 400, ERROS.E_ARQUIVO_INVALIDO.codigo);
    }

    // JPEG: FF D8 FF
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
        return 'jpeg';
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
        buffer[0] === 0x89 &&
        buffer[1] === 0x50 &&
        buffer[2] === 0x4e &&
        buffer[3] === 0x47 &&
        buffer[4] === 0x0d &&
        buffer[5] === 0x0a &&
        buffer[6] === 0x1a &&
        buffer[7] === 0x0a
    ) {
        return 'png';
    }

    // WebP: RIFF .... WEBP
    const riff = buffer.subarray(0, 4).toString('ascii');
    const webp = buffer.subarray(8, 12).toString('ascii');
    if (riff === 'RIFF' && webp === 'WEBP') {
        return 'webp';
    }

    throw new AppError('Assinatura binária de arquivo inválida. Apenas imagens reais são aceitas.', 400, ERROS.E_ARQUIVO_INVALIDO.codigo);
};

/**
 * Sanitiza e reprocessa a imagem com a biblioteca Sharp:
 * - Decodifica o bitmap e aplica rotação baseada na orientação EXIF original.
 * - Remove integralmente todos os metadados EXIF e comentários (privacidade LGPD).
 * - Redimensiona para resolução máxima de 1920x1080 (preservando proporção).
 * - Converte forçadamente para formato canônico WebP com qualidade 80.
 */
export const reprocessarESanitizarImagem = async (buffer: Buffer): Promise<Buffer> => {
    try {
        const processador = sharp(buffer)
            .rotate() // Auto-orienta com base no EXIF antes de descartar
            .resize(1920, 1080, { fit: 'inside', withoutEnlargement: true })
            .webp({ quality: 80 });

        return await processador.toBuffer();
    } catch (err: any) {
        logger.warn('Falha na decodificação de imagem com Sharp:', err?.message);
        throw new AppError('Imagem corrompida ou impossível de processar.', 400, ERROS.E_ARQUIVO_INVALIDO.codigo);
    }
};

/**
 * Salva a fotografia reprocessada em disco e registra o token temporário de alta entropia.
 */
export const salvarFotoSegura = async (
    bufferOriginal: Buffer
): Promise<{ token: string; url: string; nomeArquivo: string; tamanho: number }> => {
    // 1. Valida magic bytes
    validarMagicBytes(bufferOriginal);

    // 2. Sanitiza e recodifica em WebP canônico
    const bufferFinal = await reprocessarESanitizarImagem(bufferOriginal);

    // 3. Garante diretório de destino
    await fs.mkdir(UPLOADS_DIR, { recursive: true });

    // 4. Gera token de alta entropia e nome de arquivo canônico
    const token = `upl_${crypto.randomUUID()}`;
    const nomeArquivo = `foto-${token}.webp`;
    const caminhoDestino = path.join(UPLOADS_DIR, nomeArquivo);

    await fs.writeFile(caminhoDestino, bufferFinal);

    const baseUrl = process.env.API_BASE_URL && process.env.API_BASE_URL.trim() !== ''
        ? process.env.API_BASE_URL.replace(/\/$/, '')
        : '';
    const url = `${baseUrl}/api/upload/foto/${nomeArquivo}`;

    // 5. Persiste registro de upload temporário no Firestore
    const expiraEm = Date.now() + TTL_UPLOAD_MS;
    const docData: UploadTemporarioDoc = {
        token,
        nomeArquivo,
        url,
        tamanho: bufferFinal.length,
        criado_em: new Date().toISOString(),
        expira_em: expiraEm,
        consumido: false,
        demanda_protocolo: null,
    };

    await db.collection('uploads_temporarios').doc(token).set(docData);

    logger.info(`Foto processada e token temporário gerado: ${token} (${nomeArquivo})`);

    return {
        token,
        url,
        nomeArquivo,
        tamanho: bufferFinal.length,
    };
};

/**
 * Fase de Leitura na Transação: Valida a existência e expiração do upload antes de qualquer escrita.
 */
export const obterEValidarUploadDocTx = async (
    t: FirebaseFirestore.Transaction,
    token: string
): Promise<{ docRef: FirebaseFirestore.DocumentReference; data: UploadTemporarioDoc }> => {
    const docRef = db.collection('uploads_temporarios').doc(token);
    const docSnap = await t.get(docRef);

    if (!docSnap.exists) {
        throw new AppError(ERROS.E_UPLOAD_EXPIRADO.mensagem, 400, ERROS.E_UPLOAD_EXPIRADO.codigo);
    }

    const data = docSnap.data() as UploadTemporarioDoc;

    if (data.consumido) {
        throw new AppError(ERROS.E_UPLOAD_EXPIRADO.mensagem, 400, ERROS.E_UPLOAD_EXPIRADO.codigo);
    }

    if (Date.now() > data.expira_em) {
        throw new AppError(ERROS.E_UPLOAD_EXPIRADO.mensagem, 400, ERROS.E_UPLOAD_EXPIRADO.codigo);
    }

    // Garante que o arquivo físico existe no disco
    const caminhoArquivo = path.join(UPLOADS_DIR, data.nomeArquivo);
    try {
        await fs.access(caminhoArquivo);
    } catch {
        throw new AppError('Arquivo de foto não encontrado no servidor.', 400, ERROS.E_ARQUIVO_INVALIDO.codigo);
    }

    return { docRef, data };
};

/**
 * Fase de Escrita na Transação: Consome o uploadToken vinculando ao protocolo.
 */
export const consumirUploadDocTx = (
    t: FirebaseFirestore.Transaction,
    docRef: FirebaseFirestore.DocumentReference,
    protocolo: string
): void => {
    t.update(docRef, {
        consumido: true,
        demanda_protocolo: protocolo,
        consumido_em: new Date().toISOString(),
    });
};

/**
 * Versão autônoma com db.runTransaction para chamadas fora de transação composta.
 */
export const validarEConsumirUploadToken = async (
    token: string,
    protocolo: string
): Promise<UploadTemporarioDoc> => {
    return await db.runTransaction(async (t) => {
        const { docRef, data } = await obterEValidarUploadDocTx(t, token);
        consumirUploadDocTx(t, docRef, protocolo);
        return data;
    });
};

/**
 * Rotina periódica para remoção de arquivos e tokens temporários expirados que não viraram demanda.
 * Utiliza verificação de execução no Firestore para evitar conflitos em ambientes multi-instância / clustering.
 */
export const limparUploadsAbandonados = async (): Promise<number> => {
    try {
        const agora = Date.now();

        // Controle de concorrência multi-instância via Firestore
        const configRef = db.collection('configuracoes_sistema').doc('limpeza_uploads');
        const configSnap = await configRef.get();
        if (configSnap.exists) {
            const dataConfig = configSnap.data();
            if (dataConfig?.executando_em && agora - dataConfig.executando_em < 5 * 60 * 1000) {
                // Outra instância está executando a limpeza recentemente
                return 0;
            }
        }
        await configRef.set({ executando_em: agora }, { merge: true });

        const snapshot = await db
            .collection('uploads_temporarios')
            .where('consumido', '==', false)
            .where('expira_em', '<', agora)
            .limit(50)
            .get();

        if (snapshot.empty) return 0;

        let removidos = 0;
        for (const doc of snapshot.docs) {
            const data = doc.data() as UploadTemporarioDoc;
            const caminhoArquivo = path.join(UPLOADS_DIR, data.nomeArquivo);
            try {
                await fs.unlink(caminhoArquivo);
            } catch {
                // Arquivo já removido ou ausente
            }
            await doc.ref.delete();
            removidos++;
        }

        if (removidos > 0) {
            logger.info(`Limpeza de uploads temporários: ${removidos} arquivos órfãos expurgados.`);
        }
        return removidos;
    } catch (err) {
        logger.error('Erro na limpeza de uploads abandonados:', err);
        return 0;
    }
};

let timerLimpeza: NodeJS.Timeout | null = null;

/**
 * Inicia a rotina agendada de limpeza de uploads abandonados (NC-06).
 */
export const iniciarRotinaLimpezaUploads = (intervaloMs = 60 * 60 * 1000): NodeJS.Timeout => {
    if (timerLimpeza) return timerLimpeza;

    const timeoutInicial = setTimeout(() => {
        limparUploadsAbandonados().catch((err) => logger.error('Erro na limpeza inicial:', err));
    }, 2 * 60 * 1000); // 2 minutos após o boot

    if (timeoutInicial.unref) timeoutInicial.unref();

    timerLimpeza = setInterval(() => {
        limparUploadsAbandonados().catch((err) => logger.error('Erro no ciclo de limpeza periódica:', err));
    }, intervaloMs);

    if (timerLimpeza.unref) timerLimpeza.unref();

    logger.info(`Rotina de limpeza de uploads temporários agendada com intervalo de ${Math.round(intervaloMs / 60000)} minutos.`);
    return timerLimpeza;
};

/**
 * Interrompe a rotina de limpeza agendada.
 */
export const pararRotinaLimpezaUploads = (): void => {
    if (timerLimpeza) {
        clearInterval(timerLimpeza);
        timerLimpeza = null;
    }
};
