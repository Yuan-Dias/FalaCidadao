import type { Request, Response, NextFunction } from 'express';
import { Readable } from 'node:stream';
import crypto from 'node:crypto';
import { AppError } from '../utils/AppError.js';
import { salvarFoto } from '../services/storageService.js';
import { criarReservaUpload } from '../services/reservaUploadService.js';
import logger from '../utils/logger.js';

const MIMES_PERMITIDOS = ['image/jpeg', 'image/png', 'image/webp'];
const TAMANHO_MAXIMO_BYTES = 10 * 1024 * 1024; // 10MB

/** Lê o campo "foto" de um multipart/form-data e valida presença, tamanho e tipo (usado pelo cidadão e pela prefeitura). */
export const lerArquivoFoto = async (req: Request) => {
    const contentType = req.headers['content-type'] || '';
    if (!contentType.includes('multipart/form-data')) {
        throw new AppError('Content-Type deve ser multipart/form-data.', 400, 'E_REQUISICAO_INVALIDA');
    }

    // Converte a requisição Node para Web Request e faz o parse nativo do FormData
    const webReq = new Request(`http://${req.headers.host || 'localhost'}${req.originalUrl || '/api/upload'}`, {
        method: req.method,
        headers: req.headers as any,
        body: Readable.toWeb(req),
        duplex: 'half',
    } as any);

    const formData = await webReq.formData();
    const file = (formData.get('foto') || formData.get('arquivo')) as any;

    if (!file || typeof file === 'string' || !file.name) {
        throw new AppError('Nenhum arquivo enviado. Utilize o campo "foto".', 400, 'E_REQUISICAO_INVALIDA');
    }

    if (file.size > TAMANHO_MAXIMO_BYTES) {
        throw new AppError('Tamanho do arquivo excede o limite máximo permitido de 10MB.', 400, 'E_REQUISICAO_INVALIDA');
    }

    if (!MIMES_PERMITIDOS.includes(file.type.toLowerCase())) {
        throw new AppError(
            `Formato de arquivo não suportado (${file.type}). Formatos aceitos: JPG, PNG, WEBP.`,
            400,
            'E_REQUISICAO_INVALIDA'
        );
    }
    return file;
};

export const fazerUploadFoto = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const uploadId = crypto.randomUUID();
    try {
        const file = await lerArquivoFoto(req);

        const resultado = await salvarFoto(file);
        logger.info('[UPLOAD STORAGE CONCLUIDO]', {
            operacao: 'upload_storage',
            uploadId,
            storagePath: resultado.storagePath,
            tamanho: resultado.tamanho,
            provedor: resultado.provedor
        });

        // Cria a reserva temporária de upload vinculada ao arquivo gravado
        let reserva;
        try {
            reserva = await criarReservaUpload({
                storagePath: resultado.storagePath || resultado.url,
                nomeOriginal: resultado.nomeOriginal,
                mimeType: resultado.tipo,
                tamanhoBytes: resultado.tamanho,
                provedor: resultado.provedor
            });
        } catch (reservaError: any) {
            logger.error('[RESERVA FALHOU - OBJETO ORFAO POTENCIAL]', {
                operacao: 'reserva_firestore_falha',
                uploadId,
                storagePath: resultado.storagePath,
                provedor: resultado.provedor,
                erro: reservaError?.message || reservaError
            });
            throw reservaError;
        }

        res.status(201).json({
            sucesso: true,
            mensagem: 'Upload realizado com sucesso! Utilize o token de reserva para vincular à demanda.',
            url: resultado.url,
            previewUrl: resultado.url,
            uploadToken: reserva.uploadToken,
            expiraEm: reserva.expiraEm,
            storagePath: resultado.storagePath,
            uploadId,
            detalhes: {
                nomeOriginal: resultado.nomeOriginal,
                tipo: resultado.tipo,
                tamanho: resultado.tamanho,
                provedor: resultado.provedor
            },
        });
    } catch (error) {
        if (!(error instanceof AppError)) {
            logger.error('Erro ao processar upload de foto:', error);
        }
        next(error);
    }
};
