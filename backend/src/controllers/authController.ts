import type { Request, Response, NextFunction } from 'express';
import logger from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';
import { renovarSessaoFirebase, validarCredenciaisSessao } from '../services/sessaoService.js';
import { getIdentityToolkitBaseUrl, isEmulatorMode } from '../config/firebase.js';

export const login = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { email, senha } = req.body ?? {};
        if (typeof email !== 'string' || !email.trim() || typeof senha !== 'string' || !senha) {
            throw new AppError('E-mail e senha são obrigatórios.', 400);
        }

        const apiKey = process.env.FIREBASE_API_KEY || (isEmulatorMode ? 'fake-emulator-api-key' : undefined);
        if (!apiKey) {
            throw new AppError('Configuração da API Key não encontrada.', 500);
        }

        const authBaseUrl = getIdentityToolkitBaseUrl();
        const response = await fetch(
            `${authBaseUrl}/v1/accounts:signInWithPassword?key=${apiKey}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password: senha, returnSecureToken: true })
            }
        );

        const data = await response.json();
        if (data.error) {
            if (String(data.error.message ?? '').startsWith('TOO_MANY_ATTEMPTS')) {
                throw new AppError('Muitas tentativas. Aguarde alguns minutos e tente novamente.', 429);
            }
            throw new AppError('Credenciais inválidas.', 401);
        }

        const sessao = validarCredenciaisSessao(
            data.idToken,
            data.refreshToken,
            data.expiresIn
        );
        res.setHeader('Cache-Control', 'no-store');
        res.status(200).json({ sucesso: true, ...sessao });
    } catch (error) {
        logger.error('Erro no login:', error);
        next(error);
    }
};

export const renovarSessao = async (
    req: Request,
    res: Response,
    next: NextFunction
): Promise<void> => {
    res.setHeader('Cache-Control', 'no-store');

    try {
        const refreshToken: unknown = req.body?.refreshToken;
        if (typeof refreshToken !== 'string' || !refreshToken.trim()) {
            throw new AppError('Credencial de renovação é obrigatória.', 400);
        }

        const sessao = await renovarSessaoFirebase(refreshToken);
        res.status(200).json({ sucesso: true, ...sessao });
    } catch (error) {
        next(error);
    }
};

// Formato mínimo: algo@algo.algo, sem espaços.
const EMAIL_VALIDO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const recuperarSenha = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const emailBruto = req.body?.email;
        const email = typeof emailBruto === 'string' ? emailBruto.trim().toLowerCase() : '';
        if (!EMAIL_VALIDO.test(email)) {
            throw new AppError('E-mail válido é obrigatório.', 400);
        }

        const apiKey = process.env.FIREBASE_API_KEY || (isEmulatorMode ? 'fake-emulator-api-key' : undefined);
        if (!apiKey) {
            throw new AppError('Configuração da API Key não encontrada.', 500);
        }

        const authBaseUrl = getIdentityToolkitBaseUrl();
        const response = await fetch(
            `${authBaseUrl}/v1/accounts:sendOobCode?key=${apiKey}`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'X-Firebase-Locale': 'pt-BR' },
                body: JSON.stringify({ requestType: 'PASSWORD_RESET', email }),
                signal: AbortSignal.timeout(10_000),
            }
        );

        const data = await response.json();
        const erroFirebase = String(data.error?.message ?? '');
        if (erroFirebase.startsWith('TOO_MANY_ATTEMPTS')) {
            throw new AppError('Muitas tentativas de recuperação. Tente novamente mais tarde.', 429);
        }
        if (erroFirebase.startsWith('INVALID_EMAIL')) {
            throw new AppError('E-mail válido é obrigatório.', 400);
        }
        // EMAIL_NOT_FOUND continua como sucesso genérico (anti-enumeração). Qualquer outro erro é falha real.
        if (erroFirebase && erroFirebase !== 'EMAIL_NOT_FOUND') {
            logger.error(`Falha ao solicitar redefinição de senha no Firebase: ${erroFirebase}`);
            throw new AppError('Não foi possível enviar a solicitação. Tente novamente mais tarde.', 502);
        }

        res.status(200).json({
            sucesso: true,
            mensagem: 'Se o e-mail estiver cadastrado, as instruções para redefinição de senha foram enviadas.'
        });
    } catch (error) {
        next(error);
    }
};
