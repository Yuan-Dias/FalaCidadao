import { db } from '../config/firebase.js';
import type { Cidadao } from '../models/cidadaoModel.js';

export const buscarPorCpf = async (cpf: string): Promise<Cidadao | null> => {
    const snapshot = await db
        .collection('cidadaos')
        .where('cpf', '==', cpf)
        .limit(1)
        .get();

    if (snapshot.empty) return null;

    const doc = snapshot.docs[0];
    if (!doc) return null;

    return { uuid: doc.id, ...doc.data() } as Cidadao;
};

export const buscarCpfPorUuid = async (uuid: string): Promise<string | null> => {
    const doc = await db.collection('cidadaos').doc(uuid).get();
    if (!doc.exists) return null;
    return doc.data()?.cpf ?? null;
};

export const salvarCidadao = async (uuid: string, cpf: string): Promise<void> => {
    await db.collection('cidadaos').doc(uuid).set({
        cpf,
        uuid,
        data_criacao: new Date().toISOString(),
    });
};