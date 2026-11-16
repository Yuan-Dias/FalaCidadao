// backend/inspect-firestore.mjs
import { db } from './src/config/firebase.js';
import fetch from 'node-fetch';

async function inspect() {
    console.log('--- INSPECIONANDO FIRESTORE DIRETAMENTE ---');

    // 1. Inspecionar /demandas
    const demandasSnap = await db.collection('demandas').limit(5).get();
    console.log(`Total de demandas amostradas: ${demandasSnap.docs.length}`);
    const amostraDemandas = [];
    let docIdValido = null;
    let cpfDono = null;

    for (const doc of demandasSnap.docs) {
        const data = doc.data();
        if (!docIdValido) {
            docIdValido = doc.id;
            cpfDono = data.cpf;
        }
        amostraDemandas.push({
            id: doc.id,
            cpf_is_plain: typeof data.cpf === 'string' && data.cpf.length === 11,
            cpf_sample: data.cpf,
            has_endereco: 'endereco' in data,
            endereco_val: data.endereco,
            status_exato: data.status,
            setor: data.setor,
            data_criacao: data.data_criacao,
            protocolo: data.protocolo
        });
    }

    // 2. Inspecionar subcoleção /demandas/{id}/historico
    let historicoAmostra = [];
    if (docIdValido) {
        const histSnap = await db.collection('demandas').doc(docIdValido).collection('historico').get();
        histSnap.forEach(h => {
            historicoAmostra.push({
                id: h.id,
                ...h.data()
            });
        });
    }

    // 3. Inspecionar /cidadaos
    const cidadaosSnap = await db.collection('cidadaos').limit(5).get();
    const amostraCidadaos = [];
    for (const doc of cidadaosSnap.docs) {
        const data = doc.data();
        amostraCidadaos.push({
            id: doc.id,
            cpf: data.cpf,
            has_nome: 'nome' in data,
            data_criacao: data.data_criacao
        });
    }

    // 4. Inspecionar /config/sequences/contadores/demandas
    const contadorDoc = await db.collection('config').doc('sequences').collection('contadores').doc('demandas').get();
    const contadorVal = contadorDoc.exists ? contadorDoc.data() : null;

    // 5. Testar Caso B de histórico via HTTP com o docId real
    let testeHistoricoCasoB = null;
    if (docIdValido && cpfDono) {
        const res = await fetch(`http://localhost:3000/api/demandas/${docIdValido}/historico?cpf=${cpfDono}`);
        testeHistoricoCasoB = {
            docId: docIdValido,
            status: res.status,
            body: await res.json()
        };
    }

    const output = {
        amostraDemandas,
        historicoAmostra,
        amostraCidadaos,
        contadorVal,
        testeHistoricoCasoB
    };

    console.log(JSON.stringify(output, null, 2));
}

inspect().catch(console.error);
