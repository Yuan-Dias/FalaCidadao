import {
    listarTodasDemandas,
    atualizarDemandaComHistorico,
    buscarDemandaPorIdAdmin,
    buscarHistoricoDemandaAdmin
} from '../repositories/adminDemandaRepository.js';
import type { AdminDemanda } from '../models/adminDemandaModel.js';
import { AppError } from '../utils/AppError.js';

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
    atualizacoes: { status?: string; setor?: string; descricao?: string },
    autor: string
): Promise<void> => {
    const historicoAcoes: string[] = [];

    if (atualizacoes.status) {
        historicoAcoes.push(`Status alterado para "${atualizacoes.status}"`);
    }
    if (atualizacoes.setor) {
        historicoAcoes.push(`Setor alterado para "${atualizacoes.setor}"`);
    }
    if (atualizacoes.descricao) {
        historicoAcoes.push('Descrição atualizada');
    }

    await atualizarDemandaComHistorico(id, atualizacoes, historicoAcoes, autor);
};
