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
    // Só AppError tem mensagem escrita para o usuário; o resto (banco, leitor de JSON, bugs) pode conter detalhes internos.
    const mensagem = err instanceof AppError
        ? err.message
        : statusCode >= 500 ? ERROS.E_INTERNO.mensagem : 'Requisição inválida.';
    const codigo = (err instanceof AppError && err.codigo)
        ? err.codigo
        : (err.codigo || (statusCode >= 500 ? ERROS.E_INTERNO.codigo : 'E_REQUISICAO_INVALIDA'));
    const detalhes = err instanceof AppError ? err.detalhes : undefined;

    logger.error(`[${req.method}] ${req.originalUrl} - [${codigo}] ${err.message}`, {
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
