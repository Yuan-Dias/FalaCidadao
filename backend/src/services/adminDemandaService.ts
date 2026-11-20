import {
    listarTodasDemandas,
    atualizarDemandaComHistorico,
    buscarDemandaPorIdAdmin,
    buscarHistoricoDemandaAdmin
} from '../repositories/adminDemandaRepository.js';
import type { AdminDemanda } from '../models/adminDemandaModel.js';
import { AppError } from '../utils/AppError.js';
import logger from '../utils/logger.js';
import { STATUS_LABEL, type DemandaStatus } from '@falacidadao/shared';
import type { UsuarioAutenticado } from '../middleware/authMiddleware.js';

/** Gestor acessa tudo; secretaria só demandas do próprio setor (demanda sem setor: só gestor). */
export const podeAcessarSetor = (
    user: { tipo: string; setor: string | null },
    setorDemanda: string | null | undefined
): boolean => user.tipo === 'gestor' || (!!setorDemanda && setorDemanda === user.setor);

export const obterTodasDemandas = async (
    filtros?: any,
    ultimoId?: string,
    limite?: number
): Promise<{ demandas: AdminDemanda[]; proximoUltimoId: string | null }> => {
    return listarTodasDemandas(filtros, ultimoId, limite);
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
    return demanda;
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
    await obterDemandaPorIdAdmin(id, user); // 404 / 403 de outro setor
    if (atualizacoes.setor !== undefined && user.tipo !== 'gestor') {
        throw new AppError('Somente o gestor pode encaminhar demandas para outro setor.', 403);
    }

    const historicoAcoes: string[] = [];
    if (atualizacoes.status) historicoAcoes.push(`Status alterado para "${STATUS_LABEL[atualizacoes.status]}"`);
    if (atualizacoes.setor) historicoAcoes.push(`Encaminhada para o setor "${atualizacoes.setor}"`);

    // O histórico é visto pelo cidadão: e-mail do gestor só no log.
    logger.info(`Demanda ${id} atualizada por ${user.email}: ${historicoAcoes.join('; ')}`);
    await atualizarDemandaComHistorico(id, atualizacoes, historicoAcoes, user.nome ?? 'Prefeitura');
};
