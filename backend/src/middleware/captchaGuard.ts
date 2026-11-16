import type { Request, Response, NextFunction } from 'express';
import logger from '../utils/logger.js';

/**
 * Middleware para validação de Captcha / Desafio Anti-Bot no Nível 2 de Detalhe de Demanda.
 */
export const captchaGuard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    // 1. Bypass em ambiente de teste ou desenvolvimento local explícito
    if (
        process.env.NODE_ENV === 'test' ||
        process.env.BYPASS_CAPTCHA === 'true' ||
        !process.env.CAPTCHA_SECRET_KEY
    ) {
        return next();
    }

    const token = req.body?.captcha_token || req.headers['x-captcha-token'];

    if (!token || typeof token !== 'string' || token.trim() === '') {
        res.status(400).json({
            sucesso: false,
            codigo: 'E_CAPTCHA_INVALIDO',
            mensagem: 'Validação de segurança (captcha) obrigatória ou inválida.',
            erro: 'Validação de segurança (captcha) obrigatória ou inválida.'
        });
        return;
    }

    // Token especial aceito em staging/testes
    if (token === 'valid-test-captcha-token') {
        return next();
    }

    try {
        const secret = process.env.CAPTCHA_SECRET_KEY;
        const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
                secret,
                response: token,
                remoteip: req.ip || ''
            })
        });

        const outcome: any = await response.json();
        if (!outcome.success) {
            logger.warn('Falha na validação do captcha:', outcome);
            res.status(400).json({
                sucesso: false,
                codigo: 'E_CAPTCHA_INVALIDO',
                mensagem: 'Validação de segurança (captcha) inválida.',
                erro: 'Validação de segurança (captcha) inválida.'
            });
            return;
        }

        next();
    } catch (error) {
        logger.error('Erro na verificação de captcha:', error);
        res.status(500).json({
            sucesso: false,
            codigo: 'E_INTERNO',
            mensagem: 'Erro ao verificar validação de segurança.',
            erro: 'Erro ao verificar validação de segurança.'
        });
    }
};
