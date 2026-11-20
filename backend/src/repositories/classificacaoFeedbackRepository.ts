import { db } from '../config/firebase.js';
import type { SugestaoClassificacao, StatusRevisaoClassificacao } from '@falacidadao/shared';
import logger from '../utils/logger.js';

export interface RegistroClassificacaoFeedback {
    id?: string;
    demandaId: string;
    protocolo: string;
    descricaoHash?: string; // Hash opcional para integridade sem expor PII
    setorSugeridoOriginal: string | null;
    scoreConfianca: number | null;
    margemDelta: number | null;
    alternativas?: Array<{ setor: string; score: number }>;
    modeloVersao: string;
    catalogoVersao: string;
    metodo: string;
    statusProcessamento: string;
    statusRevisao: StatusRevisaoClassificacao;
    setorDefinitivoOriginal: string | null;
    setorDefinitivoAposRevisao?: string | null;
    revisadoPor?: string | null;
    dataClassificacao: string;
    dataRevisao?: string | null;
    justificativaRevisao?: string | null;
}

const COLECAO = 'classificacoes_feedback';

export const salvarRegistroFeedback = async (
    registro: Omit<RegistroClassificacaoFeedback, 'id'>
): Promise<string> => {
    try {
        // Utiliza demandaId como ID determinístico para idempotência e participação em WriteBatch
        const docRef = db.collection(COLECAO).doc(registro.demandaId);
        await docRef.set(registro, { merge: true });
        return docRef.id;
    } catch (err: any) {
        logger.error(`Erro ao salvar registro em ${COLECAO}: ${err?.message || err}`);
        throw err;
    }
};

export const buscarFeedbackPorDemandaId = async (
    demandaId: string
): Promise<RegistroClassificacaoFeedback | null> => {
    // 1. Busca direta determinística por ID
    const docSnap = await db.collection(COLECAO).doc(demandaId).get();
    if (docSnap.exists) {
        return { id: docSnap.id, ...docSnap.data() } as RegistroClassificacaoFeedback;
    }

    // 2. Fallback resiliente para eventuais documentos legados criados com auto-ID
    const snapshot = await db.collection(COLECAO)
        .where('demandaId', '==', demandaId)
        .limit(1)
        .get();

    if (snapshot.empty) return null;
    const doc = snapshot.docs[0]!;
    return { id: doc.id, ...doc.data() } as RegistroClassificacaoFeedback;
};

export const atualizarDecisaoFeedback = async (
    demandaId: string,
    decisao: {
        statusRevisao: StatusRevisaoClassificacao;
        setorDefinitivo: string;
        revisadoPor: string;
        justificativa?: string;
    }
): Promise<void> => {
    const docRef = db.collection(COLECAO).doc(demandaId);
    const snap = await docRef.get();
    const agora = new Date().toISOString();

    if (snap.exists) {
        await docRef.update({
            statusRevisao: decisao.statusRevisao,
            setorDefinitivoAposRevisao: decisao.setorDefinitivo,
            revisadoPor: decisao.revisadoPor,
            dataRevisao: agora,
            justificativaRevisao: decisao.justificativa || null
        });
    } else {
        // Fallback para auto-ID legado
        const snapshot = await db.collection(COLECAO)
            .where('demandaId', '==', demandaId)
            .limit(1)
            .get();

        if (!snapshot.empty) {
            const legadoRef = snapshot.docs[0]!.ref;
            await legadoRef.update({
                statusRevisao: decisao.statusRevisao,
                setorDefinitivoAposRevisao: decisao.setorDefinitivo,
                revisadoPor: decisao.revisadoPor,
                dataRevisao: agora,
                justificativaRevisao: decisao.justificativa || null
            });
        }
    }
};
