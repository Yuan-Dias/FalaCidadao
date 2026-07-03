
import { db } from '../config/firebase.js';

/**
 * Registra uma ação no histórico de uma demanda.
 * @param demandaId - ID do documento da demanda no Firestore (ex: "AbC123...").
 * @param acao - Descrição legível da ação (ex: "Status alterado para 'Em execução'").
 * @param autor - E-mail do administrador que realizou a ação.
 */
export const registrarHistorico = async (
    demandaId: string,
    acao: string,
    autor: string
): Promise<void> => {
    if (!demandaId || !acao || !autor) {
        console.warn('registrarHistorico: parâmetros insuficientes.');
        return;
    }

    try {
        await db
            .collection('demandas')
            .doc(demandaId)
            .collection('historico')
            .add({
                data: new Date().toISOString(),
                acao,
                autor
            });
    } catch (error) {
        console.error('Erro ao registrar histórico:', error);
    }
};