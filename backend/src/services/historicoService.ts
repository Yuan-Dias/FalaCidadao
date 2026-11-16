import { db } from '../config/firebase.js';
import logger from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';

/**
 * Registra uma ação no histórico de uma demanda.
 * @param demandaId - ID do documento da demanda no Firestore (ex: "AbC123...").
 * @param acao - Descrição legível da ação (ex: "Status alterado para 'Em execução'").
 * @param autor - E-mail do administrador ou identificação de quem realizou a ação.
 */
export const registrarHistorico = async (
    demandaId: string,
    acao: string,
    autor: string
): Promise<void> => {
    if (!demandaId || !acao || !autor) {
        throw new AppError('Parâmetros insuficientes para registrar histórico.', 400);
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
        logger.error('Erro ao registrar histórico no Firestore:', error);
        throw error;
    }
};
