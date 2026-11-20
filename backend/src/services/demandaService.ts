import {
    salvarDemanda,
    buscarPorProtocoloECpf,
    buscarPorProtocoloECpfHash,
    listarPorCpf,
    listarPorCpfHash,
    listarPorCpfPaginado,
    listarPorCpfHashPaginado
} from '../repositories/demandaRepository.js';
import type { Demanda } from '../models/demandaModel.js';
import { DemandaStatus, StatusProcessamentoClassificacao } from '@falacidadao/shared';
import { obterProximoProtocolo } from './protocoloService.js';
import { sugerirSetor } from "./sugestaoSetorService.js";
import { gerarCpfHash, normalizarCpf } from '../utils/cpfHash.js';
import { cifrarCpf } from '../utils/cpfCifra.js';
import { classificadorWorker } from './classificadorWorker.js';

export const registrarDemanda = async (
    cpf: string,
    descricao: string,
    endereco: string,
    fotoUrl: string | null,
    latitude?: number,
    longitude?: number
): Promise<{ protocolo: string; demanda: Demanda }> => {
    const protocolo = await obterProximoProtocolo();
    const setorSugerido = sugerirSetor(descricao);
    const cpfLimpo = normalizarCpf(cpf);
    const cpfHash = gerarCpfHash(cpfLimpo);
    const cpfCifrado = cifrarCpf(cpfLimpo);
    const dataAtual = new Date().toISOString();

    const novaDemanda: Demanda = {
        protocolo,
        cpf: cpfLimpo,
        cpf_hash: cpfHash,
        cpf_cifrado: cpfCifrado,
        descricao,
        endereco,
        fotoUrl,
        latitude: latitude ?? null,
        longitude: longitude ?? null,
        setor: setorSugerido,
        status: DemandaStatus.PENDENTE,
        status_classificacao: StatusProcessamentoClassificacao.PENDENTE,
        data_criacao: dataAtual,
        data_atualizacao: dataAtual
    };

    const id = await salvarDemanda(novaDemanda);

    // Dispara a classificação inteligente assíncrona em segundo plano sem bloquear a resposta HTTP
    classificadorWorker.enfileirarClassificacao(id, descricao, protocolo, setorSugerido);

    return { protocolo, demanda: { id, ...novaDemanda } };
};

export const consultarDemanda = async (
    protocolo: string,
    cpf: string
): Promise<Demanda | null> => {
    const cpfLimpo = normalizarCpf(cpf);
    const cpfHash = gerarCpfHash(cpfLimpo);

    const porHash = await buscarPorProtocoloECpfHash(protocolo, cpfHash);
    if (porHash) return porHash;

    return buscarPorProtocoloECpf(protocolo, cpfLimpo);
};

export const listarDemandasPorCpf = async (cpf: string): Promise<Demanda[]> => {
    const cpfLimpo = normalizarCpf(cpf);
    const cpfHash = gerarCpfHash(cpfLimpo);

    const demandasHash = await listarPorCpfHash(cpfHash);
    if (demandasHash.length > 0) return demandasHash;

    return listarPorCpf(cpfLimpo);
};

export const listarDemandasPorCpfPaginado = async (
    cpf: string,
    ultimoId?: string,
    limite?: number
): Promise<{ demandas: Demanda[]; proximoUltimoId: string | null }> => {
    const cpfLimpo = normalizarCpf(cpf);
    const cpfHash = gerarCpfHash(cpfLimpo);

    const resultadoHash = await listarPorCpfHashPaginado(cpfHash, ultimoId, limite);
    if (resultadoHash.demandas.length > 0) return resultadoHash;

    return listarPorCpfPaginado(cpfLimpo, ultimoId, limite);
};
