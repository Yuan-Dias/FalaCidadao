import { initializeApp, cert, getApps, getApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import dotenv from 'dotenv';
import path from 'node:path';
import logger from '../utils/logger.js';

import fs from 'node:fs';

function findEnvFile(filename: string): string | undefined {
    const candidate1 = path.resolve(process.cwd(), filename);
    if (fs.existsSync(candidate1)) return candidate1;
    const candidate2 = path.resolve(process.cwd(), 'backend', filename);
    if (fs.existsSync(candidate2)) return candidate2;
    return undefined;
}

// Se o modo emulador foi solicitado explicitamente, carrega .env.emulator com override
if (process.env.IS_EMULATOR_TEST === 'true' || process.env.USE_FIREBASE_EMULATOR === 'true') {
    const emulatorEnv = findEnvFile('.env.emulator');
    if (emulatorEnv) {
        dotenv.config({ path: emulatorEnv, override: true });
    }
} else {
    const defaultEnv = findEnvFile('.env');
    if (defaultEnv) {
        dotenv.config({ path: defaultEnv });
    } else {
        dotenv.config();
    }
}

/**
 * Flag indicadora de ativação do Firebase Emulator Suite.
 * Ativado se IS_EMULATOR_TEST ou USE_FIREBASE_EMULATOR forem 'true',
 * ou se qualquer uma das variáveis de host de emulador estiver definida.
 */
export const isEmulatorMode =
    process.env.IS_EMULATOR_TEST === 'true' ||
    process.env.USE_FIREBASE_EMULATOR === 'true' ||
    Boolean(process.env.FIRESTORE_EMULATOR_HOST) ||
    Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST);

if (!getApps().length) {
    if (isEmulatorMode) {
        const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST?.trim();
        const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST?.trim();
        const projectId = process.env.FIREBASE_PROJECT_ID?.trim();

        // Falha segura imediata: não permite subida parcial ou fallback silencioso para produção
        if (!firestoreHost || !authHost || !projectId) {
            throw new Error(
                "ERRO DE SEGURANÇA: Modo Emulator ativado, mas as configurações obrigatórias estão incompletas!\n" +
                `  - FIRESTORE_EMULATOR_HOST: ${firestoreHost || '(NÃO CONFIGURADO)'}\n` +
                `  - FIREBASE_AUTH_EMULATOR_HOST: ${authHost || '(NÃO CONFIGURADO)'}\n` +
                `  - FIREBASE_PROJECT_ID: ${projectId || '(NÃO CONFIGURADO)'}\n` +
                "Inicialização abortada para impedir qualquer conexão acidental com o Firebase de produção."
            );
        }

        // Validação estrita de formato (não deve conter prefixo de protocolo http:// ou https://)
        if (firestoreHost.includes('://') || authHost.includes('://')) {
            throw new Error(
                "ERRO DE SEGURANÇA: Hosts de emulador não devem conter protocolo ('http://' ou 'https://').\n" +
                `Formato esperado: '127.0.0.1:8080'. Valores recebidos: Firestore='${firestoreHost}', Auth='${authHost}'.`
            );
        }

        // Propaga variáveis para bibliotecas cliente que leem process.env
        process.env.FIRESTORE_EMULATOR_HOST = firestoreHost;
        process.env.FIREBASE_AUTH_EMULATOR_HOST = authHost;

        // Isola o processo: limpa chaves reais de conta de serviço caso residam no ambiente
        delete process.env.FIREBASE_PRIVATE_KEY;
        delete process.env.FIREBASE_CLIENT_EMAIL;

        // Inicializa Firebase Admin sem credenciais (emuladores locais operam sem autenticação de nuvem)
        initializeApp({
            projectId,
        });

        logger.info(
            `[FIREBASE EMULATOR] Inicializado com sucesso em modo seguro local:\n` +
            `  • Project ID: ${projectId}\n` +
            `  • Firestore Emulator: ${firestoreHost}\n` +
            `  • Auth Emulator: ${authHost}\n` +
            `  • Conexão de Produção: TOTALMENTE BLOQUEADA`
        );
    } else {
        // Inicialização estrita de Produção
        if (!process.env.FIREBASE_PROJECT_ID || !process.env.FIREBASE_PRIVATE_KEY || !process.env.FIREBASE_CLIENT_EMAIL) {
            throw new Error("ERRO: Faltam credenciais do Firebase no arquivo .env!");
        }

        const serviceAccount = {
            projectId: process.env.FIREBASE_PROJECT_ID,
            privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
            clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        };

        initializeApp({
            credential: cert(serviceAccount),
            projectId: serviceAccount.projectId,
        });

        logger.info(`[FIREBASE PROD] Inicializado com credenciais de produção para o projeto: ${serviceAccount.projectId}`);
    }
}

const app = getApp();
const db = getFirestore(app);
const auth = getAuth(app);

/** Retorna a URL base para chamadas REST ao Identity Toolkit (Auth) */
export function getIdentityToolkitBaseUrl(): string {
    if (isEmulatorMode) {
        const host = process.env.FIREBASE_AUTH_EMULATOR_HOST?.trim();
        if (!host) {
            throw new Error("ERRO DE SEGURANÇA: Modo Emulator ativo mas FIREBASE_AUTH_EMULATOR_HOST não definido.");
        }
        return `http://${host}/identitytoolkit.googleapis.com`;
    }
    return 'https://identitytoolkit.googleapis.com';
}

/** Retorna a URL base para chamadas REST ao Secure Token (Auth) */
export function getSecureTokenBaseUrl(): string {
    if (isEmulatorMode) {
        const host = process.env.FIREBASE_AUTH_EMULATOR_HOST?.trim();
        if (!host) {
            throw new Error("ERRO DE SEGURANÇA: Modo Emulator ativo mas FIREBASE_AUTH_EMULATOR_HOST não definido.");
        }
        return `http://${host}/securetoken.googleapis.com`;
    }
    return 'https://securetoken.googleapis.com';
}

export { db, auth };
