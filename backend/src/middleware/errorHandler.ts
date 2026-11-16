import type { Request, Response, NextFunction } from 'express';
import logger from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';
import { ERROS } from '@falacidadao/shared';

interface ErrorComStatusCode extends Error {
    statusCode?: number;
    codigo?: string;
    detalhes?: any;
}

export const errorHandler = (
    err: ErrorComStatusCode | AppError,
    req: Request,
    res: Response,
    _next: NextFunction
) => {
    const statusCode = err instanceof AppError ? err.statusCode : (err.statusCode || 500);
    const mensagem = err.message || 'Erro interno do servidor.';
    const codigo = (err instanceof AppError && err.codigo)
        ? err.codigo
        : (err.codigo || (statusCode >= 500 ? ERROS.E_INTERNO.codigo : 'E_REQUISICAO_INVALIDA'));
    const detalhes = (err instanceof AppError) ? err.detalhes : err.detalhes;

    logger.error(`[${req.method}] ${req.originalUrl} - [${codigo}] ${mensagem}`, {
        statusCode,
        codigo,
        stack: err.stack,
    });

    res.status(statusCode).json({
        sucesso: false,
        codigo,
        mensagem,
        erro: mensagem, // compatibilidade retroativa
        ...(detalhes ? { detalhes } : {})
    });
};
