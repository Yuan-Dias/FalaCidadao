import { db } from '../config/firebase.js';
import type {Demanda} from "../models/demandaModel.js";

export const salvarDemanda = async (demanda: Demanda): Promise<void> => {
    await db.collection('demandas').add(demanda);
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

    const data = doc.data() as Demanda;
    return data;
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