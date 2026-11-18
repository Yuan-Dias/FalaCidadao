import { initializeApp, cert, getApps, getApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import dotenv from 'dotenv';
import logger from '../utils/logger.js';

dotenv.config();

const isEmulatorMode =
    process.env.IS_EMULATOR_TEST === 'true' ||
    Boolean(process.env.FIRESTORE_EMULATOR_HOST);

if (!getApps().length) {
    if (isEmulatorMode) {
        // --- GUARDA ESTRITA DE ISOLAMENTO DE EMULADOR (ETAPA 1) ---
        const projectId = process.env.FIREBASE_PROJECT_ID || 'demo-falacidadao';

        // 1. O projeto DEVE iniciar com 'demo-'
        if (!projectId.startsWith('demo-')) {
            throw new Error(
                `[TRAVA DE SEGURANÇA FIREBASE] O modo de emulador/teste exige um Project ID iniciado por 'demo-' para garantir isolamento. Recebido: '${projectId}'. Inicialização abortada.`
            );
        }

        // 2. Proteção explícita contra o projeto de produção
        if (projectId === 'falacidadao-7d70e' || projectId.includes('7d70e')) {
            throw new Error(
                `[TRAVA DE SEGURANÇA FIREBASE] Tentativa de inicializar modo de teste apontando para o projeto de produção 'falacidadao-7d70e'. Operação bloqueada.`
            );
        }

        // 3. Bloqueio de credenciais de produção no modo de emulador
        if (process.env.FIREBASE_PRIVATE_KEY && process.env.FIREBASE_PRIVATE_KEY.includes('BEGIN PRIVATE KEY')) {
            throw new Error(
                `[TRAVA DE SEGURANÇA FIREBASE] Chave privada de produção detectada no ambiente de emulador. O modo de emulador NÃO pode carregar credenciais reais de produção. Operação bloqueada.`
            );
        }

        // 4. Verificação obrigatória da variável de emulador
        if (!process.env.FIRESTORE_EMULATOR_HOST) {
            throw new Error(
                `[TRAVA DE SEGURANÇA FIREBASE] FIRESTORE_EMULATOR_HOST não definido. Não há emulador configurado e o fallback para Firestore real é estritamente proibido.`
            );
        }

        logger.info(`[FIREBASE] Inicializando em modo EMULADOR LOCAL isolado (Project ID: ${projectId}, Firestore: ${process.env.FIRESTORE_EMULATOR_HOST})`);

        initializeApp({
            projectId,
        });
    } else {
        // --- MODO PADRÃO (PRODUÇÃO / DESENVOLVIMENTO HOMOLOGADO) ---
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
        });
    }
}

const app = getApp();
const db = getFirestore(app);
const auth = getAuth(app);

export { db, auth, isEmulatorMode };
