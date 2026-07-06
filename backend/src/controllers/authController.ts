import type { Request, Response, NextFunction } from 'express';
import logger from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';

export const login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { email, senha } = req.body;
        if (!email || !senha) {
            throw new AppError('E-mail e senha são obrigatórios.', 400);
        }

        const apiKey = process.env.FIREBASE_API_KEY;
        if (!apiKey) {
            throw new AppError('Configuração da API Key não encontrada.', 500);
        }

        const response = await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password: senha, returnSecureToken: true })
            }
        );

        const data = await response.json();
        if (data.error) {
            throw new AppError('Credenciais inválidas.', 401);
        }

        res.status(200).json({ sucesso: true, token: data.idToken });
    } catch (error) {
        logger.error('Erro no login:', error);
        next(error);
    }
};