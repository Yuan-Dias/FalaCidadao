import { salvarDemanda, buscarPorProtocoloECpf } from '../repositories/demandaRepository.js';
import type { CriarDemandaData } from '../repositories/demandaRepository.js';
import { obterProximoProtocolo } from './protocoloService.js';

export const registrarDemanda = async (
    cpf: string,
    descricao: string,
    latitude?: number,
    longitude?: number
): Promise<{ protocolo: string; demanda: CriarDemandaData }> => {
    const protocolo = await obterProximoProtocolo();

    const novaDemanda: CriarDemandaData = {
        protocolo,
        cpf,
        descricao,
        latitude: latitude ?? null,
        longitude: longitude ?? null,
        status: 'Pendente',
        data_criacao: new Date().toISOString()
    };

    await salvarDemanda(novaDemanda);
    return { protocolo, demanda: novaDemanda };
};

export const consultarDemanda = async (
    protocolo: string,
    cpf: string
): Promise<CriarDemandaData | null> => {
    return buscarPorProtocoloECpf(protocolo, cpf);
};