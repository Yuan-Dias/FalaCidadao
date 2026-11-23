import {
    salvarDemanda,
    salvarDemandaComReserva,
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
import { extrairReferenciaEstavel } from './storageService.js';
import { extrairTokenDeEntrada } from './reservaUploadService.js';
import { AppError } from '../utils/AppError.js';

export const registrarDemanda = async (
    cpf: string,
    descricao: string,
    endereco?: string | null,
    fotoUrl?: string | null,
    latitude?: number | null,
    longitude?: number | null,
    accuracy?: number | null,
    origem_endereco?: 'manual' | 'geocodificacao' | null,
    uploadToken?: string | null
): Promise<{ protocolo: string; demanda: Demanda }> => {
    const protocolo = await obterProximoProtocolo();
    const setorSugerido = sugerirSetor(descricao);
    const cpfLimpo = normalizarCpf(cpf);
    const cpfHash = gerarCpfHash(cpfLimpo);
    const cpfCifrado = cifrarCpf(cpfLimpo);
    const dataAtual = new Date().toISOString();

    const enderecoNormalizado = (typeof endereco === 'string' && endereco.trim() !== '') ? endereco.trim() : null;
    const latNormalizada = (typeof latitude === 'number' && !isNaN(latitude)) ? latitude : null;
    const lonNormalizada = (typeof longitude === 'number' && !isNaN(longitude)) ? longitude : null;
    const accNormalizada = (typeof accuracy === 'number' && !isNaN(accuracy) && accuracy >= 0) ? accuracy : null;
    const origemNormalizada = enderecoNormalizado ? (origem_endereco ?? 'manual') : null;

    // Determina se há intenção de associar anexo fotográfico à demanda
    const temFoto = (typeof fotoUrl === 'string' && fotoUrl.trim() !== '') ||
                    (typeof uploadToken === 'string' && uploadToken.trim() !== '');

    let id: string;
    let fotoUrlPersistida: string | null = null;

    const novaDemanda: Demanda = {
        protocolo,
        cpf: cpfLimpo,
        cpf_hash: cpfHash,
        cpf_cifrado: cpfCifrado,
        descricao,
        endereco: enderecoNormalizado,
        origem_endereco: origemNormalizada,
        fotoUrl: null, // Definido após validação atômica da reserva
        latitude: latNormalizada,
        longitude: lonNormalizada,
        accuracy: accNormalizada,
        setor: setorSugerido,
        status: DemandaStatus.PENDENTE,
        status_classificacao: StatusProcessamentoClassificacao.PENDENTE,
        data_criacao: dataAtual,
        data_atualizacao: dataAtual
    };

    if (temFoto) {
        const tokenEfetivo = (typeof uploadToken === 'string' && uploadToken.trim() !== '')
            ? uploadToken.trim()
            : extrairTokenDeEntrada(fotoUrl);

        if (!tokenEfetivo || !/^upl_tok_[a-fA-F0-9]{64}$/.test(tokenEfetivo)) {
            throw new AppError(
                'Para associar uma fotografia à demanda é obrigatório fornecer um token de reserva de upload válido.',
                400,
                'E_UPLOAD_TOKEN_OBRIGATORIO'
            );
        }

        const resultadoReserva = await salvarDemandaComReserva(novaDemanda, tokenEfetivo);
        id = resultadoReserva.id;
        fotoUrlPersistida = resultadoReserva.storagePath;
    } else {
        id = await salvarDemanda(novaDemanda);
    }

    novaDemanda.fotoUrl = fotoUrlPersistida;

    // A demanda é persistida com status_classificacao = PENDENTE no Firestore.
    // O worker de classificação semântica (processo independente) drena e processa
    // a demanda de forma desacoplada, preservando a API Express ultraleve na Vercel.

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
