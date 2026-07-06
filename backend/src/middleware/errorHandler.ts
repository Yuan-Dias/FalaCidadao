import type { Request, Response, NextFunction } from 'express';
import logger from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';

interface ErrorComStatusCode extends Error {
    statusCode?: number;
}

export const errorHandler = (
    err: ErrorComStatusCode | AppError,
    req: Request,
    res: Response,
    _next: NextFunction
) => {
    const statusCode = err instanceof AppError ? err.statusCode : (err.statusCode || 500);
    const mensagem = err.message || 'Erro interno do servidor.';

    logger.error(`[${req.method}] ${req.originalUrl} - ${mensagem}`, {
        statusCode,
        stack: err.stack,
    });

    res.status(statusCode).json({
        sucesso: false,
        erro: mensagem,
    });
};