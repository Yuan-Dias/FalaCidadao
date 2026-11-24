import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import logger from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';
import { validarArquivoImagem } from '../utils/validacaoImagem.js';
import {
    getSupabaseAdminClient,
    isSupabaseStorageConfigured,
    SUPABASE_STORAGE_CONFIG
} from '../config/supabase.js';

const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');

export function isAmbienteProducao(): boolean {
    return process.env.NODE_ENV === 'production';
}

export interface ResultadoUploadFoto {
    url: string;
    storagePath: string | null;
    nomeOriginal: string;
    tamanho: number;
    tipo: string;
    provedor: 'supabase' | 'local';
}

/**
 * Fallback local: Salva o arquivo no disco do servidor Express.
 * Mantido integralmente para compatibilidade de homologação local e registros existentes.
 */
export const salvarArquivoLocal = async (
    buffer: Buffer,
    nomeOriginal: string,
    mimeType: string
): Promise<{ url: string; nomeArquivo: string }> => {
    await fs.mkdir(UPLOADS_DIR, { recursive: true });

    const extensao = path.extname(nomeOriginal) || (mimeType === 'image/png' ? '.png' : mimeType === 'image/webp' ? '.webp' : '.jpg');
    const nomeUnico = `foto-${crypto.randomUUID()}${extensao}`;
    const caminhoDestino = path.join(UPLOADS_DIR, nomeUnico);

    await fs.writeFile(caminhoDestino, buffer);
    logger.info(`[STORAGE LOCAL] Arquivo salvo com sucesso em: ${caminhoDestino}`);

    const baseUrl = process.env.API_BASE_URL || `http://localhost:${process.env.PORT || 3000}`;
    const url = `${baseUrl}/uploads/${nomeUnico}`;

    return { url, nomeArquivo: nomeUnico };
};

/**
 * Extrai a referência estável (caminho no bucket) a partir de uma URL ou caminho de storage.
 * - Se for URL assinada do Supabase -> extrai o caminho 'demandas/AAAA/MM/foto-UUID.ext'.
 * - Se já for o caminho ou possuir protocolo 'supabase://' -> normaliza o caminho canônico.
 * - Se for registro legado local (/uploads/ ou URL antiga) -> preserva como está.
 */
export function extrairReferenciaEstavel(fotoUrlOuPath: string | null | undefined): string | null {
    if (!fotoUrlOuPath || typeof fotoUrlOuPath !== 'string') return null;

    const str = fotoUrlOuPath.trim();
    if (!str) return null;

    // 1. Já está no formato canônico ou com protocolo interno
    if (str.startsWith('supabase://')) {
        return str.replace(/^supabase:\/\//, '').replace(/^\/+/, '');
    }
    if (str.startsWith('local://')) {
        return str;
    }
    if (/^(demandas|postagens)\//.test(str) && !str.includes('://')) {
        return str;
    }

    // 2. Extrai de URL assinada ou pública do Supabase
    // Ex: https://<ref>.supabase.co/storage/v1/object/(sign|public)/<bucket>/demandas/2026/11/foto-UUID.jpg?token=...
    const matchSupabaseUrl = str.match(/\/storage\/v1\/object\/(?:sign|public)\/[^/]+\/((?:demandas|postagens)\/[^?#]+)/i);
    if (matchSupabaseUrl && matchSupabaseUrl[1]) {
        return decodeURIComponent(matchSupabaseUrl[1]);
    }

    // 3. Registro legado local: preserva a URL original sem quebrar imagens antigas
    return str;
}

/**
 * Gera uma URL assinada temporária com TTL seguro para um objeto no Supabase Storage.
 */
export async function gerarUrlAssinada(
    caminhoStorage: string,
    ttlSegundos: number = SUPABASE_STORAGE_CONFIG.URL_ASSINADA_TTL_SEGUNDOS
): Promise<string | null> {
    const supabase = getSupabaseAdminClient();
    if (!supabase) return null;

    const pathLimpo = caminhoStorage.replace(/^supabase:\/\//, '').replace(/^\/+/, '');

    try {
        const { data, error } = await supabase.storage
            .from(SUPABASE_STORAGE_CONFIG.BUCKET_NAME)
            .createSignedUrl(pathLimpo, ttlSegundos);

        if (error || !data?.signedUrl) {
            logger.warn(`[SUPABASE STORAGE] Falha ao gerar signed URL para "${pathLimpo}":`, error?.message || error);
            return null;
        }

        return data.signedUrl;
    } catch (err: any) {
        logger.error(`[SUPABASE STORAGE] Erro ao assinar URL para "${pathLimpo}":`, err?.message || err);
        return null;
    }
}

/**
 * Resolve o campo de foto de uma demanda para entrega ao usuário autorizado (Cidadão ou Gestor).
 * - Se for referência ao Supabase -> Gera URL assinada temporária válida para exibição.
 * - Se for registro legado local (/uploads/...) -> Preserva a URL legada intacta.
 */
export async function resolverUrlFotoParaLeitura(referenciaOuUrl: string | null | undefined): Promise<string | null> {
    if (!referenciaOuUrl || typeof referenciaOuUrl !== 'string') return null;

    const ref = referenciaOuUrl.trim();
    if (!ref) return null;

    // Referência local de desenvolvimento (antes do teste de '/uploads/', que também casaria com 'local://uploads/').
    if (ref.startsWith('local://')) {
        const nome = ref.replace(/^local:\/\/uploads\//, '').replace(/^local:\/\//, '');
        const baseUrl = process.env.API_BASE_URL || `http://localhost:${process.env.PORT || 3000}`;
        return `${baseUrl}/uploads/${nome}`;
    }

    // Se for URL legada local (http://, https:// apontando para /uploads ou relativa /uploads/)
    if (ref.includes('/uploads/') || (!/(demandas|postagens)\//.test(ref) && /^https?:\/\//.test(ref))) {
        return ref;
    }

    // Se for referência a objeto no Supabase Storage
    const storagePath = extrairReferenciaEstavel(ref);
    if (storagePath && /^(demandas|postagens)\//.test(storagePath)) {
        // Falha ao assinar: sem foto, em vez de devolver o caminho interno do bucket (imagem quebrada e vazamento).
        return await gerarUrlAssinada(storagePath);
    }

    return ref;
}

/** Igual a resolverUrlFotoParaLeitura, mas assina as fotos do Supabase numa chamada só (listas). */
export async function resolverUrlsFotoParaLeitura(refs: (string | null | undefined)[]): Promise<(string | null)[]> {
    const caminhos = refs.map((r) => {
        const p = typeof r === 'string' && !r.trim().startsWith('local://') ? extrairReferenciaEstavel(r) : null;
        return p && /^(demandas|postagens)\//.test(p) ? p : null;
    });
    const paraAssinar = [...new Set(caminhos.filter((p): p is string => !!p))];
    const assinadas = new Map<string, string>();
    const supabase = paraAssinar.length ? getSupabaseAdminClient() : null;
    if (supabase) {
        try {
            const { data, error } = await supabase.storage
                .from(SUPABASE_STORAGE_CONFIG.BUCKET_NAME)
                .createSignedUrls(paraAssinar, SUPABASE_STORAGE_CONFIG.URL_ASSINADA_TTL_SEGUNDOS);
            if (error) logger.warn('[SUPABASE STORAGE] Falha ao assinar URLs em lote:', error.message);
            for (const item of data ?? []) if (item.path && item.signedUrl) assinadas.set(item.path, item.signedUrl);
        } catch (err: any) {
            logger.error('[SUPABASE STORAGE] Erro ao assinar URLs em lote:', err?.message || err);
        }
    }
    return Promise.all(refs.map((r, i) => (caminhos[i] ? assinadas.get(caminhos[i]!) ?? null : resolverUrlFotoParaLeitura(r))));
}

/**
 * Realiza o upload da imagem:
 * 1. Valida tamanho e Magic Numbers binários reais.
 * 2. Se o Supabase estiver configurado, grava no bucket privado sob 'demandas/AAAA/MM/foto-UUID.ext'.
 * 3. Se o Supabase não estiver configurado, utiliza o fallback local no disco.
 */
export const salvarFoto = async (
    file: { name: string; type: string; size: number; arrayBuffer: () => Promise<ArrayBuffer> },
    pasta: 'demandas' | 'postagens' = 'demandas'
): Promise<ResultadoUploadFoto> => {
    const arrayBuf = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);

    // Validação estrita: tamanho máximo (10MB), extensão e conteúdo binário real
    const { mimeReal, extensao } = validarArquivoImagem(
        buffer,
        file.type,
        SUPABASE_STORAGE_CONFIG.LIMITE_MAX_BYTES
    );

    // Trava de segurança para ambiente de produção: impede fallback silencioso para disco local
    if (isAmbienteProducao() && !isSupabaseStorageConfigured()) {
        logger.error('[STORAGE] Bloqueio de segurança: Supabase Storage não configurado em ambiente de produção.');
        throw new AppError(
            'Armazenamento em nuvem não configurado para o ambiente de produção. Fallback local bloqueado.',
            500,
            'E_STORAGE_PRODUCAO_NAO_CONFIGURADO'
        );
    }

    // Se o Supabase Storage estiver configurado no backend
    if (isSupabaseStorageConfigured()) {
        const supabase = getSupabaseAdminClient();
        if (supabase) {
            const agora = new Date();
            const ano = agora.getUTCFullYear();
            const mes = String(agora.getUTCMonth() + 1).padStart(2, '0');
            const idAleatorio = crypto.randomUUID();
            const storagePath = `${pasta}/${ano}/${mes}/foto-${idAleatorio}${extensao}`;

            logger.info(`[SUPABASE STORAGE] Enviando buffer (${buffer.length} bytes) para bucket privado "${SUPABASE_STORAGE_CONFIG.BUCKET_NAME}": ${storagePath}`);

            const { data, error } = await supabase.storage
                .from(SUPABASE_STORAGE_CONFIG.BUCKET_NAME)
                .upload(storagePath, buffer, {
                    contentType: mimeReal,
                    upsert: false,
                    cacheControl: '3600',
                });

            if (error) {
                logger.error('[SUPABASE STORAGE] Erro na API do Supabase ao gravar objeto:', error);
                throw new AppError(
                    `Não foi possível salvar a imagem no serviço de armazenamento: ${error.message}`,
                    502,
                    'E_STORAGE'
                );
            }

            // Gera uma URL assinada temporária inicial para retorno imediato ao frontend
            const signedUrl = await gerarUrlAssinada(storagePath);
            const urlFinal = signedUrl || `supabase://${storagePath}`;

            return {
                url: urlFinal,
                storagePath,
                nomeOriginal: file.name,
                tamanho: buffer.length,
                tipo: mimeReal,
                provedor: 'supabase',
            };
        }
    }

    // Fallback: modo de desenvolvimento local com persistência em disco
    logger.info('[STORAGE] Supabase Storage não configurado. Utilizando fallback em disco local.');
    const { url, nomeArquivo } = await salvarArquivoLocal(buffer, file.name, mimeReal);

    return {
        url,
        storagePath: `local://uploads/${nomeArquivo}`,
        nomeOriginal: file.name,
        tamanho: buffer.length,
        tipo: mimeReal,
        provedor: 'local',
    };
};

/**
 * Verifica se um objeto existe fisicamente no serviço de armazenamento (Supabase Storage ou disco local).
 */
export async function verificarExistenciaObjetoStorage(caminhoStorage: string): Promise<boolean> {
    if (!caminhoStorage || typeof caminhoStorage !== 'string') return false;

    // Se for arquivo em disco local
    if (caminhoStorage.startsWith('local://') || caminhoStorage.includes('/uploads/')) {
        const nomeArquivo = path.basename(caminhoStorage.replace(/^local:\/\/uploads\//, '').replace(/^local:\/\//, ''));
        try {
            await fs.access(path.join(UPLOADS_DIR, nomeArquivo));
            return true;
        } catch {
            return false;
        }
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) return false;

    const pathLimpo = caminhoStorage.replace(/^supabase:\/\//, '').replace(/^\/+/, '');
    const partes = pathLimpo.split('/');
    const nomeArquivo = partes.pop();
    const pasta = partes.join('/');

    if (!nomeArquivo) return false;

    try {
        const { data, error } = await supabase.storage
            .from(SUPABASE_STORAGE_CONFIG.BUCKET_NAME)
            .list(pasta, { search: nomeArquivo, limit: 10 });

        if (error || !data || data.length === 0) {
            return false;
        }

        return data.some((item) => item.name === nomeArquivo);
    } catch (err: any) {
        logger.error(`[SUPABASE STORAGE] Erro ao verificar existência de "${pathLimpo}":`, err?.message || err);
        return false;
    }
}

/**
 * Remove um objeto do Supabase Storage caso necessário (exclusão administrativa ou testes).
 */
export async function excluirFotoStorage(caminhoStorage: string): Promise<boolean> {
    if (!caminhoStorage) return false;
    if (caminhoStorage.includes('/uploads/')) {
        // Arquivo local legado - não pertence ao Supabase Storage
        return true;
    }

    const supabase = getSupabaseAdminClient();
    if (!supabase) return false;

    const pathLimpo = caminhoStorage.replace(/^supabase:\/\//, '').replace(/^\/+/, '');

    try {
        const { error } = await supabase.storage
            .from(SUPABASE_STORAGE_CONFIG.BUCKET_NAME)
            .remove([pathLimpo]);

        if (error) {
            logger.warn(`[SUPABASE STORAGE] Falha ao excluir objeto "${pathLimpo}":`, error.message);
            return false;
        }

        logger.info(`[SUPABASE STORAGE] Objeto excluído com sucesso: ${pathLimpo}`);
        return true;
    } catch (err: any) {
        logger.error(`[SUPABASE STORAGE] Erro ao excluir "${pathLimpo}":`, err?.message || err);
        return false;
    }
}
