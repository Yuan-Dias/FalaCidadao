import { db } from '../config/firebase.js';
import type { Demanda } from "../models/demandaModel.js";
import logger from '../utils/logger.js';

export const salvarDemanda = async (demanda: Demanda): Promise<string> => {
    const docRef = db.collection('demandas').doc();
    const histRef = docRef.collection('historico').doc();
    const batch = db.batch();

    // Mantém exatamente a lógica transacional/batch atômica verificada na Fase 0
    // Na Fase 5 (LGPD), não persistimos o campo cpf em texto plano no Firestore
    const { cpf, ...demandaParaSalvar } = demanda;

    batch.set(docRef, {
        ...demandaParaSalvar,
        data_atualizacao: demanda.data_atualizacao || demanda.data_criacao
    });

    batch.set(histRef, {
        data: demanda.data_criacao,
        acao: 'Demanda registrada',
        autor: 'Cidadão',
        titulo: 'Demanda registrada',
        descricao: 'Abertura de manifestação pelo cidadão',
        autor_tipo: 'cidadao',
        autor_nome: 'Cidadão'
    });

    await batch.commit();
    return docRef.id;
};

export const buscarPorProtocoloECpfHash = async (
    protocolo: string,
    cpfHash: string
): Promise<Demanda | null> => {
    const snapshot = await db.collection('demandas')
        .where('protocolo', '==', protocolo)
        .where('cpf_hash', '==', cpfHash)
        .limit(1)
        .get();

    if (snapshot.empty) return null;

    const doc = snapshot.docs[0];
    if (!doc) return null;

    return { id: doc.id, ...doc.data() } as Demanda;
};

export const buscarPorProtocoloECpf = async (
    protocolo: string,
    cpf: string
): Promise<Demanda | null> => {
    // 1. Tenta buscar pelo protocolo
    const snapshot = await db.collection('demandas')
        .where('protocolo', '==', protocolo)
        .limit(1)
        .get();

    if (snapshot.empty) return null;

    const doc = snapshot.docs[0];
    if (!doc) return null;

    const data = doc.data() as Demanda;
    // Valida se o CPF confere (seja por cpf plaintext ou se cpf conferir)
    if (data.cpf === cpf || data.cpf === cpf.replace(/\D/g, '')) {
        return { id: doc.id, ...data };
    }

    return null;
};

export const listarPorCpfHash = async (cpfHash: string): Promise<Demanda[]> => {
    try {
        const snapshot = await db.collection('demandas')
            .where('cpf_hash', '==', cpfHash)
            .orderBy('data_criacao', 'desc')
            .limit(100)
            .get();

        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Demanda));
    } catch (err: any) {
        logger.warn('Aviso: consulta composta no Firestore falhou (possível ausência de índice). Usando ordenação resiliente em memória:', err?.message);
        const fallback = await db.collection('demandas')
            .where('cpf_hash', '==', cpfHash)
            .limit(100)
            .get();

        const lista = fallback.docs.map(doc => ({ id: doc.id, ...doc.data() } as Demanda));
        return lista.sort((a, b) => new Date(b.data_criacao).getTime() - new Date(a.data_criacao).getTime());
    }
};

export const listarPorCpf = async (cpf: string): Promise<Demanda[]> => {
    try {
        const snapshot = await db.collection('demandas')
            .where('cpf', '==', cpf)
            .orderBy('data_criacao', 'desc')
            .limit(100)
            .get();

        return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Demanda));
    } catch (err: any) {
        logger.warn('Aviso: consulta composta no Firestore falhou (possível ausência de índice). Usando ordenação resiliente em memória:', err?.message);
        const fallback = await db.collection('demandas')
            .where('cpf', '==', cpf)
            .limit(100)
            .get();

        const lista = fallback.docs.map(doc => ({ id: doc.id, ...doc.data() } as Demanda));
        return lista.sort((a, b) => new Date(b.data_criacao).getTime() - new Date(a.data_criacao).getTime());
    }
};

export const listarPorCpfHashPaginado = async (
    cpfHash: string,
    ultimoId?: string,
    limite: number = 20
): Promise<{ demandas: Demanda[]; proximoUltimoId: string | null }> => {
    let query = db.collection('demandas')
        .where('cpf_hash', '==', cpfHash)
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
    const proximoUltimoId = temMais && docs.length > 0 ? docs[docs.length - 1]!.id : null;

    const demandas: Demanda[] = docs.map(doc => ({ id: doc.id, ...doc.data() } as Demanda));
    return { demandas, proximoUltimoId };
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
    const proximoUltimoId = temMais && docs.length > 0 ? docs[docs.length - 1]!.id : null;

    const demandas: Demanda[] = docs.map(doc => ({ id: doc.id, ...doc.data() } as Demanda));
    return { demandas, proximoUltimoId };
};
