import crypto from 'node:crypto';
import logger from './logger.js';

const getPepper = (): string => {
    const pepper = process.env.CPF_PEPPER;
    if (!pepper) {
        if (process.env.NODE_ENV === 'production') {
            throw new Error('CPF_PEPPER não configurado em ambiente de produção!');
        }
        logger.warn('CPF_PEPPER não configurado. Utilizando pepper padrão para desenvolvimento/testes.');
        return 'fala-cidadao-dev-test-pepper-32-chars-long!';
    }
    return pepper;
};

export const normalizarCpf = (cpf: string): string => {
    return cpf.replace(/\D/g, '');
};

/**
 * Gera hash determinístico HMAC-SHA256 do CPF normalizado utilizando pepper secreto.
 * Utilizado para indexação cega (blind index) e buscas seguras.
 */
export const gerarCpfHash = (cpf: string): string => {
    const limpo = normalizarCpf(cpf);
    const pepper = getPepper();
    return crypto.createHmac('sha256', pepper).update(limpo).digest('hex');
};

/**
 * Mascara o CPF conforme boas práticas de privacidade e LGPD (ex: ***.***.***-12).
 */
export const mascararCpf = (cpf: string): string => {
    const limpo = normalizarCpf(cpf);
    if (limpo.length !== 11) return '***.***.***-**';
    return `***.***.***-${limpo.slice(9, 11)}`;
};
