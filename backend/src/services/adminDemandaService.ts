import { listarTodasDemandas, atualizarDemanda } from '../repositories/adminDemandaRepository.js';
import type { AdminDemanda } from '../models/adminDemandaModel.js';
import { registrarHistorico } from "./historicoService.js";

export const obterTodasDemandas = async (
    filtros?: any,
    ultimoId?: string,
    limite?: number
): Promise<{ demandas: AdminDemanda[]; proximoUltimoId: string | null }> => {
    return listarTodasDemandas(filtros, ultimoId, limite);
};

export const atualizarDemandaAdmin = async (
    id: string,
    atualizacoes: { status?: string; setor?: string; descricao?: string },
    autor: string
): Promise<void> => {
    await atualizarDemanda(id, atualizacoes);

    if (atualizacoes.status) {
        await registrarHistorico(id, `Status alterado para "${atualizacoes.status}"`, autor);
    }
    if (atualizacoes.setor) {
        await registrarHistorico(id, `Setor alterado para "${atualizacoes.setor}"`, autor);
    }
    if (atualizacoes.descricao) {
        await registrarHistorico(id, 'Descrição atualizada', autor);
    }
};