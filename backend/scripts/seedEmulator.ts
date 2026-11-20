/**
 * SCRIPT DE SEED PARA O FIREBASE EMULATOR SUITE
 * 
 * Cria usuários administrativos de teste no Firebase Auth e Firestore,
 * além de demandas iniciais para homologação do classificador inteligente.
 * 
 * Execução:
 *   npx tsx --env-file=.env.emulator scripts/seedEmulator.ts
 */

import { auth, db, isEmulatorMode } from '../src/config/firebase.js';
import { StatusProcessamentoClassificacao, StatusRevisaoClassificacao } from '@falacidadao/shared';

async function seed() {
    if (!isEmulatorMode) {
        console.error('ERRO CRÍTICO DE SEGURANÇA: O script de seed só pode ser executado em modo Emulator!');
        process.exit(1);
    }

    console.log('================================================================');
    console.log('       SEEDING FIREBASE EMULATOR - AMBIENTE DE HOMOLOGAÇÃO      ');
    console.log('================================================================');
    console.log(`Firestore: ${process.env.FIRESTORE_EMULATOR_HOST}`);
    console.log(`Auth:      ${process.env.FIREBASE_AUTH_EMULATOR_HOST}`);
    console.log(`Project:   ${process.env.FIREBASE_PROJECT_ID}\n`);

    const usuarios = [
        {
            email: 'gestor@prefeitura.gov.br',
            senha: 'senha123',
            nome: 'Gestor Geral',
            tipo: 'gestor' as const,
            setor: null
        },
        {
            email: 'saude@prefeitura.gov.br',
            senha: 'senha123',
            nome: 'Atendente de Saúde',
            tipo: 'secretaria' as const,
            setor: 'Saúde'
        },
        {
            email: 'obras@prefeitura.gov.br',
            senha: 'senha123',
            nome: 'Atendente de Infraestrutura',
            tipo: 'secretaria' as const,
            setor: 'Infraestrutura'
        }
    ];

    console.log('1. Criando usuários no Firebase Auth e Firestore...');
    for (const u of usuarios) {
        let uid = '';
        try {
            const userRecord = await auth.getUserByEmail(u.email);
            uid = userRecord.uid;
            console.log(`  - Usuário [${u.email}] já existe no Auth (uid: ${uid}). Atualizando senha...`);
            await auth.updateUser(uid, { password: u.senha, displayName: u.nome });
        } catch {
            const novo = await auth.createUser({
                email: u.email,
                password: u.senha,
                displayName: u.nome
            });
            uid = novo.uid;
            console.log(`  - Usuário [${u.email}] criado no Auth com sucesso (uid: ${uid}).`);
        }

        // Grava / atualiza documento na collection 'usuarios'
        const userQuery = await db.collection('usuarios').where('email', '==', u.email).limit(1).get();
        if (userQuery.empty) {
            await db.collection('usuarios').doc(uid).set({
                uid,
                email: u.email,
                nome: u.nome,
                tipo: u.tipo,
                setor: u.setor,
                dataCriacao: new Date().toISOString()
            });
            console.log(`  - Registro Firestore [usuarios/${uid}] criado.`);
        } else {
            await userQuery.docs[0].ref.update({
                nome: u.nome,
                tipo: u.tipo,
                setor: u.setor
            });
            console.log(`  - Registro Firestore [usuarios/${userQuery.docs[0].id}] atualizado.`);
        }
    }

    console.log('\n2. Criando demandas de exemplo para teste do classificador...');
    const demandasExemplo = [
        {
            protocolo: '2026000001',
            titulo: 'Lâmpada queimada na Praça Central',
            descricao: 'O poste em frente à quadra de esportes está com a lâmpada apagada há três dias. A rua fica muito escura à noite.',
            setor: 'Iluminação Pública',
            status: 'PENDENTE',
            status_classificacao: StatusProcessamentoClassificacao.CONCLUIDA,
            sugestaoClassificacao: {
                setorSugerido: 'Iluminação Pública',
                score: 0.72,
                margem: 0.35,
                statusProcessamento: StatusProcessamentoClassificacao.CONCLUIDA,
                statusRevisao: StatusRevisaoClassificacao.AGUARDANDO_REVISAO,
                modeloVersao: 'paraphrase-multilingual-minilm-l12-v2-int8',
                catalogoVersao: 'v1.0',
                metodo: 'minilm_hibrido',
                dataProcessamento: new Date().toISOString()
            },
            data_criacao: new Date().toISOString()
        },
        {
            protocolo: '2026000002',
            titulo: 'Cano estourado e vazamento de água',
            descricao: 'Vazamento enorme de água limpa jorrando no meio da calçada, alagando a rua inteira há mais de 12 horas.',
            setor: 'Saneamento',
            status: 'PENDENTE',
            status_classificacao: StatusProcessamentoClassificacao.CONCLUIDA,
            sugestaoClassificacao: {
                setorSugerido: 'Saneamento',
                score: 0.69,
                margem: 0.28,
                statusProcessamento: StatusProcessamentoClassificacao.CONCLUIDA,
                statusRevisao: StatusRevisaoClassificacao.AGUARDANDO_REVISAO,
                modeloVersao: 'paraphrase-multilingual-minilm-l12-v2-int8',
                catalogoVersao: 'v1.0',
                metodo: 'minilm_hibrido',
                dataProcessamento: new Date().toISOString()
            },
            data_criacao: new Date().toISOString()
        },
        {
            protocolo: '2026000003',
            titulo: 'Foco de mosquitos e água parada',
            descricao: 'Terreno abandonado acumulando lixo e pneus cheios de água, com forte proliferação de mosquitos da dengue.',
            setor: 'Saúde',
            status: 'PENDENTE',
            status_classificacao: StatusProcessamentoClassificacao.CONCLUIDA,
            sugestaoClassificacao: {
                setorSugerido: 'Saúde',
                score: 0.65,
                margem: 0.22,
                statusProcessamento: StatusProcessamentoClassificacao.CONCLUIDA,
                statusRevisao: StatusRevisaoClassificacao.AGUARDANDO_REVISAO,
                modeloVersao: 'paraphrase-multilingual-minilm-l12-v2-int8',
                catalogoVersao: 'v1.0',
                metodo: 'minilm_hibrido',
                dataProcessamento: new Date().toISOString()
            },
            data_criacao: new Date().toISOString()
        }
    ];

    for (const d of demandasExemplo) {
        const query = await db.collection('demandas').where('protocolo', '==', d.protocolo).limit(1).get();
        if (query.empty) {
            const ref = await db.collection('demandas').add(d);
            console.log(`  - Demanda de teste criada [protocolo ${d.protocolo}] id: ${ref.id}`);
        } else {
            console.log(`  - Demanda [protocolo ${d.protocolo}] já existe no Firestore Emulator.`);
        }
    }

    console.log('\n================================================================');
    console.log('        SEED FINALIZADO COM SUCESSO NO EMULATOR LOCAL           ');
    console.log('================================================================');
    console.log('Credenciais para login na Prefeitura (http://localhost:5174):');
    console.log('  • Gestor:      gestor@prefeitura.gov.br / senha123');
    console.log('  • Saúde:       saude@prefeitura.gov.br / senha123');
    console.log('  • Obras:       obras@prefeitura.gov.br / senha123\n');
}

seed()
    .then(() => process.exit(0))
    .catch((err) => {
        console.error('Falha ao executar seed no emulador:', err);
        process.exit(1);
    });
