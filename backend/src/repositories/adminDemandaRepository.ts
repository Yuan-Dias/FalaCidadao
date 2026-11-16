import { db } from '../config/firebase.js';
import type { AdminDemanda } from '../models/adminDemandaModel.js';
import { AppError } from '../utils/AppError.js';

export const obterVariacoesStatus = (status: string): string[] => {
    const s = status.trim().toLowerCase();
    if (s === 'em andamento' || s === 'em execução' || s === 'em execucao') {
        return ['Em execução', 'Em andamento', 'em andamento', 'em execucao', 'Em Execução'];
    }
    if (s === 'resolvido' || s === 'resolvida' || s === 'concluída' || s === 'concluida') {
        return ['Resolvido', 'Resolvida', 'resolvido', 'resolvida', 'Concluída', 'concluida', 'Concluido', 'concluido'];
    }
    if (s === 'pendente' || s === 'registrada' || s === 'aberta') {
        return ['Pendente', 'Registrada', 'pendente', 'registrada', 'Aberta', 'aberta'];
    }
    if (s === 'em análise' || s === 'em analise') {
        return ['Em análise', 'Em analise', 'em análise', 'em analise'];
    }
    return [status];
};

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

    if (filtros?.status) {
        const variacoes = obterVariacoesStatus(filtros.status);
        if (variacoes.length === 1) {
            query = query.where('status', '==', variacoes[0]);
        } else {
            query = query.where('status', 'in', variacoes);
        }
    }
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

export const buscarDemandaPorIdAdmin = async (id: string): Promise<AdminDemanda | null> => {
    const doc = await db.collection('demandas').doc(id).get();
    if (!doc.exists) return null;
    const data = doc.data()!;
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
};

export const buscarHistoricoDemandaAdmin = async (id: string): Promise<any[]> => {
    const snapshot = await db
        .collection('demandas')
        .doc(id)
        .collection('historico')
        .orderBy('data', 'asc')
        .get();

    return snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
    }));
};

export const atualizarDemanda = async (
    id: string,
    dados: { status?: string; setor?: string; descricao?: string; observacoes?: string }
): Promise<void> => {
    const docRef = db.collection('demandas').doc(id);
    await docRef.update(dados);
};

export const atualizarDemandaComHistorico = async (
    id: string,
    atualizacoes: { status?: string; setor?: string; descricao?: string; observacoes?: string },
    historicoAcoes: string[],
    autor: string
): Promise<void> => {
    const docRef = db.collection('demandas').doc(id);
    const docSnap = await docRef.get();
    if (!docSnap.exists) {
        throw new AppError('Demanda não encontrada.', 404);
    }

    const batch = db.batch();

    const dadosLimpos: Record<string, any> = {};
    if (atualizacoes.status !== undefined) dadosLimpos.status = atualizacoes.status;
    if (atualizacoes.setor !== undefined) dadosLimpos.setor = atualizacoes.setor;
    if (atualizacoes.descricao !== undefined) dadosLimpos.descricao = atualizacoes.descricao;
    if (atualizacoes.observacoes !== undefined) dadosLimpos.observacoes = atualizacoes.observacoes;

    if (Object.keys(dadosLimpos).length > 0) {
        batch.update(docRef, dadosLimpos);
    }

    const agora = new Date().toISOString();
    for (const acao of historicoAcoes) {
        const histRef = docRef.collection('historico').doc();
        batch.set(histRef, {
            data: agora,
            acao,
            autor
        });
    }

    await batch.commit();
};
