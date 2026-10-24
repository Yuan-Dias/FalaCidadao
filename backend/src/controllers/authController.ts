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

export const recuperarSenha = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { email } = req.body;
        if (!email || typeof email !== 'string' || !email.includes('@')) {
            throw new AppError('E-mail válido é obrigatório.', 400);
        }

        const apiKey = process.env.FIREBASE_API_KEY;
        if (!apiKey) {
            throw new AppError('Configuração da API Key não encontrada.', 500);
        }

        const response = await fetch(
            `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${apiKey}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ requestType: 'PASSWORD_RESET', email })
            }
        );

        const data = await response.json();
        // Mitigação contra enumeração de usuários (OWASP):
        // Mesmo que a conta não exista, retorna 200 com mensagem genérica para não revelar existência de e-mails.
        if (data.error) {
            if (data.error.message === 'EMAIL_NOT_FOUND') {
                // Anti-enumeração de e-mails
            } else if (data.error.message === 'TOO_MANY_ATTEMPTS_TRY_LATER') {
                throw new AppError('Muitas tentativas de recuperação. Tente novamente mais tarde.', 429);
            } else {
                logger.warn(`Aviso na recuperação de senha para ${email}: ${data.error.message}`);
            }
        }

        res.status(200).json({
            sucesso: true,
            mensagem: 'Se o e-mail estiver cadastrado, as instruções para redefinição de senha foram enviadas.'
        });
    } catch (error) {
        logger.error('Erro na recuperação de senha:', error);
        next(error);
    }
};
