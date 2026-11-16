import type { Request, Response, NextFunction } from 'express';
import { ERROS } from '@falacidadao/shared';
import { normalizarCpf, gerarCpfHash } from '../utils/cpfHash.js';

interface RateLimitRecord {
    count: number;
    resetTime: number;
}

class MemoryStore {
    private hits = new Map<string, RateLimitRecord>();
    private cleanupInterval: NodeJS.Timeout | null = null;

    constructor() {
        // Limpeza periódica de chaves expiradas para evitar vazamento de memória
        if (typeof setInterval !== 'undefined') {
            this.cleanupInterval = setInterval(() => {
                const now = Date.now();
                for (const [key, record] of this.hits.entries()) {
                    if (now > record.resetTime) {
                        this.hits.delete(key);
                    }
                }
            }, 60000);
            if (this.cleanupInterval.unref) {
                this.cleanupInterval.unref();
            }
        }
    }

    public increment(key: string, windowMs: number): { count: number; resetTime: number } {
        const now = Date.now();
        const existing = this.hits.get(key);

        if (!existing || now > existing.resetTime) {
            const record = { count: 1, resetTime: now + windowMs };
            this.hits.set(key, record);
            return record;
        }

        existing.count += 1;
        return existing;
    }

    public reset(): void {
        this.hits.clear();
    }
}

const ipStore = new MemoryStore();
const cpfStore = new MemoryStore();

export const resetRateLimitStores = () => {
    ipStore.reset();
    cpfStore.reset();
};

/**
 * Limitador de taxa por endereço IP: 30 requisições por minuto.
 */
export const limitadorIp = (req: Request, res: Response, next: NextFunction): void => {
    // Permite bypass em testes se configurado
    if (process.env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_IN_TEST !== 'true') {
        return next();
    }

    const ip = req.ip || req.socket.remoteAddress || 'unknown-ip';
    const windowMs = 60 * 1000;
    const max = 30;

    const { count, resetTime } = ipStore.increment(`ip:${ip}`, windowMs);
    const remaining = Math.max(0, max - count);
    const resetSeconds = Math.ceil((resetTime - Date.now()) / 1000);

    res.setHeader('X-RateLimit-Limit', max);
    res.setHeader('X-RateLimit-Remaining', remaining);
    res.setHeader('X-RateLimit-Reset', Math.ceil(resetTime / 1000));

    if (count > max) {
        res.setHeader('Retry-After', resetSeconds);
        res.status(429).json({
            sucesso: false,
            codigo: ERROS.E_RATE_LIMIT.codigo,
            mensagem: ERROS.E_RATE_LIMIT.mensagem,
            erro: ERROS.E_RATE_LIMIT.mensagem
        });
        return;
    }

    next();
};

/**
 * Limitador de taxa por Hash de CPF: 10 requisições por minuto para consultas.
 */
export const limitadorCpf = (req: Request, res: Response, next: NextFunction): void => {
    if (process.env.NODE_ENV === 'test' && process.env.ENABLE_RATE_LIMIT_IN_TEST !== 'true') {
        return next();
    }

    const cpfRaw = req.body?.cpf || req.query?.cpf;
    if (!cpfRaw || typeof cpfRaw !== 'string') {
        return next();
    }

    const cpfHash = gerarCpfHash(normalizarCpf(cpfRaw));
    const windowMs = 60 * 1000;
    const max = 10;

    const { count, resetTime } = cpfStore.increment(`cpf:${cpfHash}`, windowMs);
    const remaining = Math.max(0, max - count);
    const resetSeconds = Math.ceil((resetTime - Date.now()) / 1000);

    res.setHeader('X-RateLimit-Limit-Cpf', max);
    res.setHeader('X-RateLimit-Remaining-Cpf', remaining);

    if (count > max) {
        res.setHeader('Retry-After', resetSeconds);
        res.status(429).json({
            sucesso: false,
            codigo: ERROS.E_RATE_LIMIT.codigo,
            mensagem: 'Limite de consultas por CPF atingido. Aguarde um minuto.',
            erro: 'Limite de consultas por CPF atingido. Aguarde um minuto.'
        });
        return;
    }

    next();
};
