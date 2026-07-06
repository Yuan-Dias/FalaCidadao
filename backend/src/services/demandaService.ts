import { salvarDemanda, buscarPorProtocoloECpf, listarPorCpf, listarPorCpfPaginado } from '../repositories/demandaRepository.js';
import type { Demanda } from '../models/demandaModel.js';
import { obterProximoProtocolo } from './protocoloService.js';
import { sugerirSetor } from "./sugestaoSetorService.js";

export const registrarDemanda = async (
    cpf: string,
    descricao: string,
    fotoUrl: string | null,
    latitude?: number,
    longitude?: number
): Promise<{ protocolo: string; demanda: Demanda }> => {
    const protocolo = await obterProximoProtocolo();
    const setorSugerido = sugerirSetor(descricao);

    const novaDemanda: Demanda = {
        protocolo,
        cpf,
        descricao,
        fotoUrl,
        latitude: latitude ?? null,
        longitude: longitude ?? null,
        setor: setorSugerido,
        status: 'Pendente',
        data_criacao: new Date().toISOString()
    };

    await salvarDemanda(novaDemanda);
    return { protocolo, demanda: novaDemanda };
};

export const consultarDemanda = async (
    protocolo: string,
    cpf: string
): Promise<Demanda | null> => {
    return buscarPorProtocoloECpf(protocolo, cpf);
};

export const listarDemandasPorCpf = async (cpf: string): Promise<Demanda[]> => {
    return listarPorCpf(cpf);
};

export const listarDemandasPorCpfPaginado = async (
    cpf: string,
    ultimoId?: string,
    limite?: number
): Promise<{ demandas: Demanda[]; proximoUltimoId: string | null }> => {
    return listarPorCpfPaginado(cpf, ultimoId, limite);
};