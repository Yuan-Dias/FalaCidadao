import type { Request, Response, NextFunction } from 'express';
import { Readable } from 'node:stream';
import { AppError } from '../utils/AppError.js';
import { salvarFoto } from '../services/storageService.js';
import logger from '../utils/logger.js';

const MIMES_PERMITIDOS = ['image/jpeg', 'image/png', 'image/webp'];
const TAMANHO_MAXIMO_BYTES = 10 * 1024 * 1024; // 10MB

export const fazerUploadFoto = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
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

        const resultado = await salvarFoto(file);

        res.status(201).json({
            sucesso: true,
            mensagem: 'Upload realizado com sucesso!',
            url: resultado.url,
            detalhes: {
                nomeOriginal: resultado.nomeOriginal,
                tipo: resultado.tipo,
                tamanho: resultado.tamanho,
            },
        });
    } catch (error) {
        if (!(error instanceof AppError)) {
            logger.error('Erro ao processar upload de foto:', error);
        }
        next(error);
    }
};
