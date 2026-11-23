import crypto from 'node:crypto';
import { db } from '../config/firebase.js';
import type { ReservaUpload, StatusReservaUpload } from '../models/reservaUploadModel.js';
import { AppError } from '../utils/AppError.js';
import logger from '../utils/logger.js';
import { verificarExistenciaObjetoStorage } from './storageService.js';

const COLECAO_RESERVAS = 'uploads_pendentes';
const TTL_RESERVA_MS = 15 * 60 * 1000; // 15 minutos

export interface CriarReservaParams {
    storagePath: string;
    nomeOriginal: string;
    mimeType: string;
    tamanhoBytes: number;
    provedor: 'supabase' | 'local';
}

export interface ResultadoCriacaoReserva {
    uploadToken: string;
    tokenHash: string;
    expiraEm: string;
    reserva: ReservaUpload;
}

/**
 * Gera um token aleatório criptograficamente seguro e calcula seu hash SHA-256.
 */
export function gerarTokenReserva(): { token: string; hash: string } {
    const rawBytes = crypto.randomBytes(32).toString('hex');
    const token = `upl_tok_${rawBytes}`;
    const hash = crypto.createHash('sha256').update(token).digest('hex');
    return { token, hash };
}

/**
 * Calcula o hash SHA-256 de um token de upload recebido do cliente.
 */
export function calcularHashToken(token: string): string {
    return crypto.createHash('sha256').update(token.trim()).digest('hex');
}

/**
 * Extrai o uploadToken a partir de uma entrada que pode ser o token direto ou uma URL que o contenha.
 */
export function extrairTokenDeEntrada(entrada: string | null | undefined): string | null {
    if (!entrada || typeof entrada !== 'string') return null;
    const str = entrada.trim();
    if (!str) return null;

    // É o próprio token direto com formato estrito (upl_tok_ seguido de 64 caracteres hexadecimais)
    if (/^upl_tok_[a-fA-F0-9]{64}$/.test(str)) {
        return str;
    }

    return null;
}

/**
 * Cria e persiste um registro de reserva temporária de upload no Firestore.
 * O documento utiliza o hash do token como ID para busca direta e atômica.
 */
export async function criarReservaUpload(params: CriarReservaParams): Promise<ResultadoCriacaoReserva> {
    const { token, hash } = gerarTokenReserva();
    const agora = new Date();
    const expiraEm = new Date(agora.getTime() + TTL_RESERVA_MS).toISOString();

    const reserva: ReservaUpload = {
        token_hash: hash,
        storagePath: params.storagePath,
        nomeOriginal: params.nomeOriginal,
        mimeType: params.mimeType,
        tamanhoBytes: params.tamanhoBytes,
        provedor: params.provedor,
        criado_em: agora.toISOString(),
        expira_em: expiraEm,
        status: 'pendente',
        demanda_id: null,
        consumido_em: null
    };

    const docRef = db.collection(COLECAO_RESERVAS).doc(hash);
    await docRef.set(reserva);

    logger.info(`[RESERVA UPLOAD] Reserva criada com sucesso. Path: ${params.storagePath}, Expira em: ${expiraEm}`);

    return {
        uploadToken: token,
        tokenHash: hash,
        expiraEm,
        reserva
    };
}

/**
 * Atualiza o status de uma reserva para 'expirado' de forma estritamente condicional e transacional.
 * Garante que:
 * 1. A leitura e escrita ocorram dentro de uma transação Firestore.
 * 2. Somente reservas com status 'pendente' e prazo vencido sejam alteradas.
 * 3. Reservas já 'consumidas' ou 'orfas' são preservadas intactas (proteção contra concorrência).
 * 4. Qualquer falha de persistência seja devidamente registrada no logger para rastreabilidade.
 */
export async function expirarReservaSeVencida(
    reservaRef: FirebaseFirestore.DocumentReference
): Promise<{ expirou: boolean; statusAtual?: StatusReservaUpload }> {
    try {
        return await db.runTransaction(async (transaction) => {
            const snap = await transaction.get(reservaRef);
            if (!snap.exists) {
                return { expirou: false };
            }

            const reserva = snap.data() as ReservaUpload;
            if (reserva.status !== 'pendente') {
                return { expirou: false, statusAtual: reserva.status };
            }

            const agora = new Date();
            if (new Date(reserva.expira_em) < agora) {
                transaction.update(reservaRef, {
                    status: 'expirado',
                    atualizado_em: agora.toISOString()
                });
                return { expirou: true, statusAtual: 'expirado' };
            }

            return { expirou: false, statusAtual: 'pendente' };
        });
    } catch (erro) {
        logger.error('[RESERVA UPLOAD] Falha ao persistir status expirado na reserva', {
            reservaId: reservaRef.id,
            erro: erro instanceof Error ? erro.message : String(erro)
        });
        throw erro;
    }
}

export type ResultadoValidacaoReservaNaTransacao =
    | { tipo: 'sucesso'; storagePath: string; reserva: ReservaUpload }
    | { tipo: 'expirado'; reserva: ReservaUpload };

/**
 * Valida e consome a reserva temporária de upload dentro de uma transação atômica do Firestore.
 * Garante proteção estrita contra concorrência e reaproveitamento do mesmo token.
 * Quando a reserva estiver expirada, enfileira a atualização para 'expirado' e retorna
 * um resultado discriminado { tipo: 'expirado' } sem lançar exceção, permitindo que o
 * Firestore confirme a transação e persista o status expirado no banco.
 */
export async function validarEConsumirReservaNaTransacao(
    transaction: FirebaseFirestore.Transaction,
    uploadToken: string,
    demandaId: string
): Promise<ResultadoValidacaoReservaNaTransacao> {
    const hash = calcularHashToken(uploadToken);
    const docRef = db.collection(COLECAO_RESERVAS).doc(hash);
    const snapshot = await transaction.get(docRef);

    if (!snapshot.exists) {
        throw new AppError(
            'Reserva de upload não encontrada ou token inválido.',
            400,
            'E_UPLOAD_RESERVA_INVALIDA'
        );
    }

    const reserva = snapshot.data() as ReservaUpload;

    if (reserva.status === 'consumido') {
        throw new AppError(
            'Esta imagem já foi associada a outra demanda e não pode ser reutilizada.',
            409,
            'E_UPLOAD_RESERVA_CONSUMIDA'
        );
    }

    if (reserva.status !== 'pendente') {
        throw new AppError(
            `Reserva de upload inativa ou em estado inválido (${reserva.status}).`,
            400,
            'E_UPLOAD_RESERVA_INVALIDA'
        );
    }

    const agora = new Date();
    if (new Date(reserva.expira_em) < agora) {
        transaction.update(docRef, {
            status: 'expirado',
            atualizado_em: agora.toISOString()
        });
        return {
            tipo: 'expirado',
            reserva: {
                ...reserva,
                status: 'expirado',
                atualizado_em: agora.toISOString()
            }
        };
    }

    // Se o arquivo foi enviado ao Supabase Storage, confirma que ele ainda existe fisicamente no bucket
    if (reserva.provedor === 'supabase') {
        const existe = await verificarExistenciaObjetoStorage(reserva.storagePath);
        if (!existe) {
            transaction.update(docRef, {
                status: 'orfao',
                atualizado_em: agora.toISOString()
            });
            throw new AppError(
                'O arquivo de imagem não foi encontrado no serviço de armazenamento.',
                404,
                'E_STORAGE_OBJETO_NAO_ENCONTRADO'
            );
        }
    }

    // Marca a reserva como consumida atomicamente vinculada à nova demanda
    transaction.update(docRef, {
        status: 'consumido',
        demanda_id: demandaId,
        consumido_em: agora.toISOString()
    });

    logger.info(`[RESERVA UPLOAD] Reserva consumida com sucesso na transação para demanda ID: ${demandaId}`);

    return {
        tipo: 'sucesso',
        storagePath: reserva.storagePath,
        reserva: {
            ...reserva,
            status: 'consumido',
            demanda_id: demandaId,
            consumido_em: agora.toISOString()
        }
    };
}
