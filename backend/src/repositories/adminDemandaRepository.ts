import { db } from '../config/firebase.js';
import type { AdminDemanda } from '../models/adminDemandaModel.js';
import { AppError } from '../utils/AppError.js';
import { normalizarStatus, VARIACOES_STATUS } from '../utils/statusDemanda.js';
import type { DemandaStatus, SugestaoClassificacao } from '@falacidadao/shared';

// Status antigo ('Pendente') sai no formato do contrato ('PENDENTE'); desconhecido sai como está.
const paraAdminDemanda = (doc: FirebaseFirestore.DocumentSnapshot): AdminDemanda => {
    const data = doc.data()!;
    return {
        id: doc.id,
        protocolo: data.protocolo,
        descricao: data.descricao,
        endereco: data.endereco ?? null,
        origem_endereco: data.origem_endereco ?? null,
        bairro: data.bairro ?? null,
        fotoUrl: data.fotoUrl ?? null,
        latitude: typeof data.latitude === 'number' ? data.latitude : null,
        longitude: typeof data.longitude === 'number' ? data.longitude : null,
        accuracy: typeof data.accuracy === 'number' ? data.accuracy : null,
        setor: data.setor ?? null,
        status: normalizarStatus(String(data.status ?? '')) ?? data.status,
        data_criacao: data.data_criacao,
        data_atualizacao: data.data_atualizacao ?? null,
        status_classificacao: data.status_classificacao,
        sugestaoClassificacao: data.sugestaoClassificacao
    };
};

export const listarTodasDemandas = async (
    filtros?: {
        status?: DemandaStatus;
        setor?: string | null;
        bairro?: string;
        dataInicio?: string;
        dataFim?: string;
    },
    ultimoId?: string,
    limite: number = 20
): Promise<{ demandas: AdminDemanda[]; proximoUltimoId: string | null }> => {
    let query: FirebaseFirestore.Query = db.collection('demandas');

    if (filtros?.status) query = query.where('status', 'in', VARIACOES_STATUS[filtros.status]);
    if (filtros?.setor !== undefined) query = query.where('setor', '==', filtros.setor);
    if (filtros?.bairro) query = query.where('bairro', '==', filtros.bairro);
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

    return { demandas: docs.map(paraAdminDemanda), proximoUltimoId };
};

export const buscarDemandaPorIdAdmin = async (id: string): Promise<AdminDemanda | null> => {
    const doc = await db.collection('demandas').doc(id).get();
    return doc.exists ? paraAdminDemanda(doc) : null;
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

export interface FeedbackDecisaoBatch {
    statusRevisao: string;
    setorDefinitivo: string;
    revisadoPor: string;
    justificativa?: string;
}

export const atualizarDemandaComHistorico = async (
    id: string,
    atualizacoes: {
        status?: string;
        setor?: string;
        descricao?: string;
        observacoes?: string;
        sugestaoClassificacao?: SugestaoClassificacao;
    },
    historicoAcoes: string[],
    autor: string,
    feedback?: FeedbackDecisaoBatch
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
    if (atualizacoes.sugestaoClassificacao !== undefined) dadosLimpos.sugestaoClassificacao = atualizacoes.sugestaoClassificacao;

    const agora = new Date().toISOString();
    if (Object.keys(dadosLimpos).length > 0) {
        batch.update(docRef, { ...dadosLimpos, data_atualizacao: agora });
    }

    for (const acao of historicoAcoes) {
        const histRef = docRef.collection('historico').doc();
        // Formato antigo (acao/autor) + o que o app do cidadão lê (titulo, autor_tipo, autor_nome).
        batch.set(histRef, {
            data: agora,
            acao,
            autor,
            titulo: acao,
            descricao: acao,
            autor_tipo: 'atendente',
            autor_nome: autor
        });
    }

    // RISCO-04: Sincronização estritamente atômica da auditoria de feedback no mesmo WriteBatch
    if (feedback) {
        const feedbackRef = db.collection('classificacoes_feedback').doc(id);
        batch.set(feedbackRef, {
            demandaId: id,
            statusRevisao: feedback.statusRevisao,
            setorDefinitivoAposRevisao: feedback.setorDefinitivo,
            revisadoPor: feedback.revisadoPor,
            dataRevisao: agora,
            justificativaRevisao: feedback.justificativa || null
        }, { merge: true });
    }

    await batch.commit();
};

/** Só confere se existe: 1 leitura, sem trazer campos (nem CPF). */
export const existeDemandaComProtocolo = async (protocolo: string): Promise<boolean> => {
    const snap = await db.collection('demandas').where('protocolo', '==', protocolo).limit(1).select().get();
    return !snap.empty;
};
