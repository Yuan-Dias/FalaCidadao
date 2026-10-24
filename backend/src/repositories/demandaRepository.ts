import { db } from '../config/firebase.js';
import type { Demanda } from "../models/demandaModel.js";

export const salvarDemanda = async (demanda: Demanda): Promise<string> => {
    const docRef = db.collection('demandas').doc();
    const histRef = docRef.collection('historico').doc();
    const batch = db.batch();

    batch.set(docRef, demanda);
    batch.set(histRef, {
        data: demanda.data_criacao,
        acao: 'Demanda registrada',
        autor: 'Cidadão'
    });

    await batch.commit();
    return docRef.id;
};

export const buscarPorProtocoloECpf = async (
    protocolo: string,
    cpf: string
): Promise<Demanda | null> => {
    const snapshot = await db.collection('demandas')
        .where('protocolo', '==', protocolo)
        .where('cpf', '==', cpf)
        .limit(1)
        .get();

    if (snapshot.empty) return null;

    const doc = snapshot.docs[0];
    if (!doc) return null;

    return doc.data() as Demanda;
};

export const listarPorCpf = async (cpf: string): Promise<Demanda[]> => {
    const snapshot = await db.collection('demandas')
        .where('cpf', '==', cpf)
        .orderBy('data_criacao', 'desc')
        .limit(100)
        .get();

    const demandas: Demanda[] = [];
    snapshot.forEach(doc => demandas.push(doc.data() as Demanda));
    return demandas;
};

export const listarPorCpfPaginado = async (
    cpf: string,
    ultimoId?: string,
    limite: number = 20
): Promise<{ demandas: Demanda[]; proximoUltimoId: string | null }> => {
    let query = db.collection('demandas')
        .where('cpf', '==', cpf)
        .orderBy('data_criacao', 'desc')
        .limit(limite + 1);

    if (ultimoId) {
        const ultimoDoc = await db.collection('demandas').doc(ultimoId).get();
        if (ultimoDoc.exists) {
            query = query.startAfter(ultimoDoc);
        }
    }

    const snapshot = await query.get();
    const docs = snapshot.docs.slice(0, limite);
    const temMais = snapshot.docs.length > limite;
    const proximoUltimoId = temMais ? docs[docs.length - 1].id : null;

    const demandas: Demanda[] = docs.map(doc => doc.data() as Demanda);
    return { demandas, proximoUltimoId };
};