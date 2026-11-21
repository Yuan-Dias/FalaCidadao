import { initializeApp, cert, getApps, getApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import dotenv from 'dotenv';
import path from 'node:path';
import logger from '../utils/logger.js';

import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const projectRootDir = path.resolve(currentDir, '../../..');

function findEnvFile(filename: string): string | undefined {
    // 1. Diretório de trabalho atual (cwd)
    const candidate1 = path.resolve(process.cwd(), filename);
    if (fs.existsSync(candidate1)) return candidate1;
    // 2. Se executado dentro da pasta backend, busca na raiz do projeto (..)
    const candidate2 = path.resolve(process.cwd(), '..', filename);
    if (fs.existsSync(candidate2)) return candidate2;
    // 3. Se executado na raiz, busca dentro da subpasta backend
    const candidate3 = path.resolve(process.cwd(), 'backend', filename);
    if (fs.existsSync(candidate3)) return candidate3;
    // 4. Fallback absoluto baseado na localização do próprio módulo
    const candidate4 = path.resolve(projectRootDir, filename);
    if (fs.existsSync(candidate4)) return candidate4;
    const candidate5 = path.resolve(projectRootDir, 'backend', filename);
    if (fs.existsSync(candidate5)) return candidate5;
    return undefined;
}

// 1. Carrega o .env principal (fonte única de configuração)
const defaultEnv = findEnvFile('.env');
if (defaultEnv) {
    dotenv.config({ path: defaultEnv });
} else {
    dotenv.config();
}

// 2. Avalia se o modo emulador foi solicitado (seja por process.env prévio, seja pelo .env carregado)
const isEmulatorExplicit =
    process.env.FIREBASE_ENV === 'emulator' ||
    (!process.env.FIREBASE_ENV && (process.env.IS_EMULATOR_TEST === 'true' || process.env.USE_FIREBASE_EMULATOR === 'true'));

// 3. Se for modo emulador, aplica .env.emulator com override para garantir hosts locais e isolamento
if (isEmulatorExplicit) {
    const emulatorEnv = findEnvFile('.env.emulator');
    if (emulatorEnv) {
        dotenv.config({ path: emulatorEnv, override: true });
    }
    // Assegura valores padrão seguros caso não tenham sido especificados no .env.emulator
    if (!process.env.FIRESTORE_EMULATOR_HOST) {
        process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
    }
    if (!process.env.FIREBASE_AUTH_EMULATOR_HOST) {
        process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
    }
    if (!process.env.FIREBASE_PROJECT_ID || !process.env.FIREBASE_PROJECT_ID.startsWith('demo-')) {
        process.env.FIREBASE_PROJECT_ID = 'demo-falacidadao';
    }
    if (!process.env.FIREBASE_API_KEY) {
        process.env.FIREBASE_API_KEY = 'fake-emulator-api-key';
    }
}

/**
 * Flag indicadora de ativação do Firebase Emulator Suite.
 * Ativado se FIREBASE_ENV for 'emulator', ou se IS_EMULATOR_TEST ou USE_FIREBASE_EMULATOR forem 'true',
 * ou se qualquer uma das variáveis de host de emulador estiver definida na ausência de FIREBASE_ENV.
 */
export const isEmulatorMode =
    process.env.FIREBASE_ENV === 'emulator' ||
    (!process.env.FIREBASE_ENV && (
        process.env.IS_EMULATOR_TEST === 'true' ||
        process.env.USE_FIREBASE_EMULATOR === 'true' ||
        Boolean(process.env.FIRESTORE_EMULATOR_HOST) ||
        Boolean(process.env.FIREBASE_AUTH_EMULATOR_HOST)
    ));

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
        // Inicialização estrita de Produção / Cloud
        let projectId = process.env.FIREBASE_PROJECT_ID?.trim();
        if ((!projectId || projectId.startsWith('demo-')) && process.env.FIREBASE_CLOUD_PROJECT_ID) {
            projectId = process.env.FIREBASE_CLOUD_PROJECT_ID.trim();
        }
        if (!projectId || !process.env.FIREBASE_PRIVATE_KEY || !process.env.FIREBASE_CLIENT_EMAIL) {
            throw new Error("ERRO: Faltam credenciais do Firebase no arquivo .env!");
        }

        // Trava de segurança para impedir conexões acidentais com Firebase Cloud de Produção
        const isProdProject = projectId === 'falacidadao-7d70e' || process.env.NODE_ENV === 'production';
        const hasConfirmation = process.env.CONFIRM_FIREBASE_CLOUD === 'true' || process.env.ALLOW_FIREBASE_CLOUD === 'true';

        if (isProdProject && !hasConfirmation) {
            throw new Error(
                `ERRO DE SEGURANÇA: Conexão com Firebase Cloud (projeto de produção: '${projectId}') requer confirmação explícita!\n` +
                "Para autorizar a conexão com dados reais na nuvem, defina no seu ambiente: CONFIRM_FIREBASE_CLOUD=true\n" +
                "Inicialização abortada preventivamente para proteger dados de produção."
            );
        }

        const serviceAccount = {
            projectId: projectId,
            privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
            clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        };

        initializeApp({
            credential: cert(serviceAccount),
            projectId: serviceAccount.projectId,
        });

        logger.info(`[FIREBASE CLOUD] Inicializado com credenciais para o projeto: ${serviceAccount.projectId}`);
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
