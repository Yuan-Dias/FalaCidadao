import { db } from '../config/firebase.js';

export interface CriarDemandaData {
    protocolo: string;
    cpf: string;
    descricao: string;
    latitude: number | null;
    longitude: number | null;
    status: string;
    data_criacao: string;
}

export const salvarDemanda = async (demanda: CriarDemandaData): Promise<void> => {
    await db.collection('demandas').add(demanda);
};

export const buscarPorProtocoloECpf = async (
    protocolo: string,
    cpf: string
): Promise<CriarDemandaData | null> => {
    const snapshot = await db.collection('demandas')
        .where('protocolo', '==', protocolo)
        .where('cpf', '==', cpf)
        .limit(1)
        .get();

    if (snapshot.empty) return null;

    const doc = snapshot.docs[0];
    if (!doc) return null;

    const data = doc.data() as CriarDemandaData;
    return data;
};