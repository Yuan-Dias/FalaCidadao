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

// Contas de teste (somente desenvolvimento). Conta já existente é pulada: a senha dela não é alterada.
const contas = [
    { email: 'admin@prefeitura.gov.br', senha: 'Admin@123', nome: 'Administrador Geral', setor: null, tipo: 'gestor' },
    { email: 'secretaria.infraestrutura@prefeitura.gov.br', senha: 'Secretaria@123', nome: 'Secretaria de Infraestrutura', setor: 'Infraestrutura', tipo: 'secretaria' },
];

async function seed() {
    try {
        for (const { email, senha, nome, setor, tipo } of contas) {
            try {
                const userRecord = await auth.createUser({ email, password: senha, displayName: nome });
                await db.collection('usuarios').doc(userRecord.uid).set({ email, nome, setor, tipo });
                console.log(`Criada: ${email} (${tipo}${setor ? ' - ' + setor : ''}) | senha: ${senha}`);
            } catch (error: any) {
                if (error?.code !== 'auth/email-already-exists') throw error;
                console.log(`Já existe, pulada: ${email}`);
            }
        }
        console.log('Seed concluído com sucesso!');
        process.exit(0);
    } catch (error) {
        console.error('Erro ao executar seed:', error);
        process.exit(1);
    }
}

seed();