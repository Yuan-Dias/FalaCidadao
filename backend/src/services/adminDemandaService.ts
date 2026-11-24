import {
    listarTodasDemandas,
    atualizarDemandaComHistorico,
    buscarDemandaPorIdAdmin,
    buscarHistoricoDemandaAdmin,
    type FeedbackDecisaoBatch
} from '../repositories/adminDemandaRepository.js';
import type { AdminDemanda } from '../models/adminDemandaModel.js';
import { AppError } from '../utils/AppError.js';
import logger from '../utils/logger.js';
import { STATUS_LABEL, type DemandaStatus, StatusRevisaoClassificacao, type SugestaoClassificacao } from '@falacidadao/shared';
import type { UsuarioAutenticado } from '../middleware/authMiddleware.js';
import {
    buscarFeedbackPorDemandaId,
    atualizarDecisaoFeedback
} from '../repositories/classificacaoFeedbackRepository.js';
import { resolverUrlFotoParaLeitura } from './storageService.js';

/** Gestor acessa tudo; secretaria só demandas do próprio setor (demanda sem setor: só gestor). */
export const podeAcessarSetor = (
    user: { tipo: string; setor: string | null },
    setorDemanda: string | null | undefined
): boolean => user.tipo === 'gestor' || (!!setorDemanda && setorDemanda === user.setor);

/**
 * Remove metadados internos da classificação inteligente para usuários que não são gestores (ex.: secretaria).
 * Garante que secretarias vejam apenas o setor definitivo e dados operacionais, sem dados de IA.
 */
export const sanitizarDemandaParaSecretaria = (demanda: AdminDemanda): AdminDemanda => {
    const { status_classificacao, sugestaoClassificacao, ...resto } = demanda;
    return resto;
};

export const obterTodasDemandas = async (
    filtros?: any,
    ultimoId?: string,
    limite?: number,
    user?: { tipo: string; setor: string | null }
): Promise<{ demandas: AdminDemanda[]; proximoUltimoId: string | null }> => {
    const resultado = await listarTodasDemandas(filtros, ultimoId, limite);
    let demandas = resultado.demandas;
    if (user && user.tipo !== 'gestor') {
        demandas = demandas.map(sanitizarDemandaParaSecretaria);
    }
    const demandasComFoto = await Promise.all(
        demandas.map(async (d) => ({
            ...d,
            fotoUrl: await resolverUrlFotoParaLeitura(d.fotoUrl)
        }))
    );
    return {
        ...resultado,
        demandas: demandasComFoto
    };
};

export const obterDemandaPorIdAdmin = async (
    id: string,
    user: { tipo: string; setor: string | null }
): Promise<AdminDemanda> => {
    const demanda = await buscarDemandaPorIdAdmin(id);
    if (!demanda) {
        throw new AppError('Demanda não encontrada.', 404);
    }
    if (!podeAcessarSetor(user, demanda.setor)) {
        throw new AppError('Acesso não autorizado para demandas de outro setor.', 403);
    }
    const demandaBase = user.tipo !== 'gestor' ? sanitizarDemandaParaSecretaria(demanda) : demanda;
    return {
        ...demandaBase,
        fotoUrl: await resolverUrlFotoParaLeitura(demandaBase.fotoUrl)
    };
};

export const obterHistoricoAdmin = async (
    id: string,
    user: { tipo: string; setor: string | null }
): Promise<any[]> => {
    const demanda = await buscarDemandaPorIdAdmin(id);
    if (!demanda) {
        throw new AppError('Demanda não encontrada.', 404);
    }
    if (!podeAcessarSetor(user, demanda.setor)) {
        throw new AppError('Acesso não autorizado para demandas de outro setor.', 403);
    }
    return buscarHistoricoDemandaAdmin(id);
};

export const atualizarDemandaAdmin = async (
    id: string,
    atualizacoes: { status?: DemandaStatus; setor?: string },
    user: UsuarioAutenticado
): Promise<void> => {
    const demandaAtual = await obterDemandaPorIdAdmin(id, user); // 404 / 403 de outro setor
    if (atualizacoes.setor !== undefined && user.tipo !== 'gestor') {
        throw new AppError('Somente o gestor pode encaminhar demandas para outro setor.', 403);
    }

    const historicoAcoes: string[] = [];
    if (atualizacoes.status) historicoAcoes.push(`Status alterado para "${STATUS_LABEL[atualizacoes.status]}"`);
    if (atualizacoes.setor) historicoAcoes.push(`Encaminhada para o setor "${atualizacoes.setor}"`);

    // Sincronização atômica da decisão administrativa e da auditoria de feedback
    let sugestaoAtualizada: SugestaoClassificacao | undefined = undefined;
    let feedbackBatchPayload: FeedbackDecisaoBatch | undefined = undefined;

    if (atualizacoes.setor !== undefined) {
        let setorSugeridoOrig = demandaAtual.sugestaoClassificacao?.setorSugerido;
        if (!setorSugeridoOrig) {
            const fbExistente = await buscarFeedbackPorDemandaId(id);
            setorSugeridoOrig = fbExistente?.setorSugeridoOriginal ?? null;
        }

        const statusRevisao = setorSugeridoOrig === atualizacoes.setor
            ? StatusRevisaoClassificacao.CONFIRMADA
            : StatusRevisaoClassificacao.ALTERADA;

        feedbackBatchPayload = {
            statusRevisao,
            setorDefinitivo: atualizacoes.setor,
            revisadoPor: user.email
        };

        if (demandaAtual.sugestaoClassificacao) {
            sugestaoAtualizada = {
                ...demandaAtual.sugestaoClassificacao,
                statusRevisao,
                revisadoPor: user.email,
                dataRevisao: new Date().toISOString()
            };
        }
    }

    // O histórico é visto pelo cidadão: e-mail do gestor só no log.
    logger.info(`Demanda ${id} atualizada por ${user.email}: ${historicoAcoes.join('; ')}`);

    // RISCO-04: Gravação atômica via WriteBatch (demanda + subcoleção histórico + classificacoes_feedback)
    await atualizarDemandaComHistorico(
        id,
        {
            ...atualizacoes,
            ...(sugestaoAtualizada ? { sugestaoClassificacao: sugestaoAtualizada } : {})
        },
        historicoAcoes,
        user.nome ?? 'Prefeitura',
        feedbackBatchPayload
    );
};
