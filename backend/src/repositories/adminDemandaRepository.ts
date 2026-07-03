import { db } from '../config/firebase.js';
import type { AdminDemanda } from '../models/adminDemandaModel.js';

export const listarTodasDemandas = async (filtros?: {
    status?: string;
    setor?: string;
    dataInicio?: string;
    dataFim?: string;
}): Promise<AdminDemanda[]> => {
    let query: FirebaseFirestore.Query = db.collection('demandas');

    if (filtros?.status) query = query.where('status', '==', filtros.status);
    if (filtros?.setor) query = query.where('setor', '==', filtros.setor);
    if (filtros?.dataInicio) query = query.where('data_criacao', '>=', filtros.dataInicio);
    if (filtros?.dataFim) query = query.where('data_criacao', '<=', filtros.dataFim);

    query = query.orderBy('data_criacao', 'desc').limit(200);
    const snapshot = await query.get();

    return snapshot.docs.map(doc => {
        const data = doc.data();
        return {
            id: doc.id,
            protocolo: data.protocolo,
            descricao: data.descricao,
            fotoUrl: data.fotoUrl ?? null,
            latitude: data.latitude ?? null,
            longitude: data.longitude ?? null,
            setor: data.setor ?? null,
            status: data.status,
            data_criacao: data.data_criacao,
        };
    });
};

export const atualizarDemanda = async (
    id: string,
    dados: { status?: string; setor?: string; descricao?: string; observacoes?: string }
): Promise<void> => {
    const docRef = db.collection('demandas').doc(id);
    await docRef.update(dados);
};