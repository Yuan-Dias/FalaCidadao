import crypto from 'node:crypto';
import logger from './logger.js';
import { normalizarCpf } from './cpfHash.js';

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 12; // Padrão recomendado para GCM

const getCipherKey = (): Buffer => {
    const keyEnv = process.env.CPF_CIPHER_KEY || process.env.CPF_ENCRYPTION_KEY;
    if (!keyEnv) {
        if (process.env.NODE_ENV === 'production') {
            throw new Error('CPF_CIPHER_KEY não configurado em ambiente de produção!');
        }
        logger.warn('CPF_CIPHER_KEY não configurado. Utilizando chave padrão de desenvolvimento/testes.');
        return crypto.createHash('sha256').update('fala-cidadao-dev-test-cipher-key').digest();
    }

    // Se estiver em formato hexadecimal (64 caracteres)
    if (/^[0-9a-fA-F]{64}$/.test(keyEnv)) {
        return Buffer.from(keyEnv, 'hex');
    }

    // Caso contrário, deriva 32 bytes via SHA-256
    return crypto.createHash('sha256').update(keyEnv).digest();
};

/**
 * Cifra o CPF utilizando AES-256-GCM com chave simétrica.
 * Retorna string no formato: "iv_hex:tag_hex:ciphertext_hex"
 */
export const cifrarCpf = (cpf: string): string => {
    const limpo = normalizarCpf(cpf);
    const key = getCipherKey();
    const iv = crypto.randomBytes(IV_LENGTH);

    const cipher = crypto.createCipheriv(ALGORITHM, key, iv);
    let encrypted = cipher.update(limpo, 'utf8', 'hex');
    encrypted += cipher.final('hex');

    const authTag = cipher.getAuthTag().toString('hex');
    return `${iv.toString('hex')}:${authTag}:${encrypted}`;
};

/**
 * Decifra uma string cifrada no formato "iv_hex:tag_hex:ciphertext_hex".
 */
export const decifrarCpf = (payload: string): string => {
    const partes = payload.split(':');
    if (partes.length !== 3) {
        throw new Error('Formato de carga cifrada inválido. Esperado iv:tag:ciphertext');
    }

    const [ivHex, tagHex, encryptedHex] = partes;
    const key = getCipherKey();
    const iv = Buffer.from(ivHex!, 'hex');
    const authTag = Buffer.from(tagHex!, 'hex');

    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encryptedHex!, 'hex', 'utf8');
    decrypted += decipher.final('utf8');

    return decrypted;
};
