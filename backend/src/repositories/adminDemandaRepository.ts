import { db } from '../config/firebase.js';
import type { AdminDemanda } from '../models/adminDemandaModel.js';

export const listarTodasDemandas = async (
    filtros?: {
        status?: string;
        setor?: string;
        dataInicio?: string;
        dataFim?: string;
    },
    ultimoId?: string,
    limite: number = 20
): Promise<{ demandas: AdminDemanda[]; proximoUltimoId: string | null }> => {
    let query: FirebaseFirestore.Query = db.collection('demandas');

    if (filtros?.status) query = query.where('status', '==', filtros.status);
    if (filtros?.setor) query = query.where('setor', '==', filtros.setor);
    if (filtros?.dataInicio) query = query.where('data_criacao', '>=', filtros.dataInicio);
    if (filtros?.dataFim) query = query.where('data_criacao', '<=', filtros.dataFim);

    query = query.orderBy('data_criacao', 'desc').limit(limite + 1);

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

    const demandas: AdminDemanda[] = docs.map(doc => {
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

    return { demandas, proximoUltimoId };
};

export const atualizarDemanda = async (
    id: string,
    dados: { status?: string; setor?: string; descricao?: string; observacoes?: string }
): Promise<void> => {
    const docRef = db.collection('demandas').doc(id);
    await docRef.update(dados);
};