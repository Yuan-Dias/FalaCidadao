import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
import dotenv from 'dotenv';
import process from 'node:process';

dotenv.config();

const serviceAccount = {
    projectId: process.env.FIREBASE_PROJECT_ID,
    privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
};

initializeApp({ credential: cert(serviceAccount) });

const db = getFirestore();
const auth = getAuth();

async function seedAdmin() {
    const email = 'admin@prefeitura.gov.br';
    const senha = 'Admin@123';

    try {
        const userRecord = await auth.createUser({
            email,
            password: senha,
            displayName: 'Administrador Geral',
        });

        console.log(`Usuário criado no Auth: ${userRecord.uid}`);

        await db.collection('usuarios').doc(userRecord.uid).set({
            email,
            nome: 'Administrador Geral',
            setor: null,
            tipo: 'gestor',
        });

        console.log('Documento do admin criado no Firestore.');
        console.log('------------------------------------------');
        console.log(`Email de login: ${email}`);
        console.log(`Senha: ${senha}`);
        console.log('------------------------------------------');
        console.log('Seed concluído com sucesso!');
        process.exit(0);
    } catch (error) {
        console.error('Erro ao executar seed:', error);
        process.exit(1);
    }
}

seedAdmin();