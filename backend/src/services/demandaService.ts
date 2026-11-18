import { db } from '../config/firebase.js';
import {
    buscarPorProtocoloECpf,
    buscarPorProtocoloECpfHash,
    listarPorCpf,
    listarPorCpfHash,
    listarPorCpfPaginado,
    listarPorCpfHashPaginado
} from '../repositories/demandaRepository.js';
import type { Demanda } from '../models/demandaModel.js';
import { DemandaStatus, ERROS, REGRAS_DEMANDA } from '@falacidadao/shared';
import { obterProximoProtocolo } from './protocoloService.js';
import { sugerirSetor } from './sugestaoSetorService.js';
import { gerarCpfHash, normalizarCpf } from '../utils/cpfHash.js';
import { cifrarCpf } from '../utils/cpfCifra.js';
import {
    obterEValidarUploadDocTx,
    consumirUploadDocTx,
    type UploadTemporarioDoc
} from './storageService.js';
import {
    obterEValidarGeoDocTx,
    consumirGeoDocTx,
    type GeocodificacaoTemporariaDoc
} from './geocodificacaoService.js';
import { AppError } from '../utils/AppError.js';
import logger from '../utils/logger.js';

export interface RegistrarDemandaParams {
    cpf: string;
    descricao: string;
    latitude: number;
    longitude: number;
    precisao?: number;
    uploadToken?: string | null;
    geoToken: string;
    fotoUrl?: string | null;
    enderecoInformado?: string | null;
    idempotencyKey?: string | null;
}

/**
 * Criação transacional e atômica de demandas do cidadão (NC-01, NC-02, NC-03).
 * Respeita rigorosamente a regra do Firestore: todas as leituras são executadas antes de qualquer escrita.
 */
export const registrarDemanda = async (
    params: RegistrarDemandaParams
): Promise<{ protocolo: string; demanda: Demanda }> => {
    const {
        cpf,
        descricao,
        latitude,
        longitude,
        precisao,
        uploadToken,
        geoToken,
        fotoUrl,
        enderecoInformado
    } = params;

    // Validação obrigatória da evidência geográfica (NC-01) no backend
    if (!geoToken || typeof geoToken !== 'string' || geoToken.trim() === '') {
        throw new AppError(
            'Evidência de geocodificação (geoToken) é obrigatória para o registro.',
            400,
            ERROS.E_GEOCODIFICACAO_FALHOU.codigo
        );
    }

    const cpfLimpo = normalizarCpf(cpf);
    const cpfHash = gerarCpfHash(cpfLimpo);
    const cpfCifrado = cifrarCpf(cpfLimpo);
    const setorSugerido = sugerirSetor(descricao);

    // 1. Verificação prévia de idempotência / repetição com o mesmo uploadToken
    if (uploadToken) {
        const uploadDocSnap = await db.collection('uploads_temporarios').doc(uploadToken).get();
        if (uploadDocSnap.exists) {
            const dataUpload = uploadDocSnap.data() as UploadTemporarioDoc;
            if (dataUpload.consumido && dataUpload.demanda_protocolo) {
                const protocoloExistente = dataUpload.demanda_protocolo;
                const snapExistente = await db.collection('demandas')
                    .where('protocolo', '==', protocoloExistente)
                    .limit(1)
                    .get();

                if (!snapExistente.empty) {
                    const docExistente = snapExistente.docs[0];
                    const dadosExistentes = docExistente.data() as Demanda;
                    if (dadosExistentes.cpf_hash === cpfHash) {
                        logger.info(`Replay idempotente acionado para protocolo ${protocoloExistente}`);
                        return {
                            protocolo: protocoloExistente,
                            demanda: { id: docExistente.id, ...dadosExistentes }
                        };
                    }
                }
                throw new AppError(ERROS.E_UPLOAD_EXPIRADO.mensagem, 400, ERROS.E_UPLOAD_EXPIRADO.codigo);
            }
        }
    }

    // 2. Obtenção do próximo protocolo sequencial
    const protocolo = await obterProximoProtocolo();
    const dataAtual = new Date().toISOString();

    // 3. Execução transacional atômica no Firestore
    const demandaCriada = await db.runTransaction(async (transaction) => {
        // --- FASE 1: TODAS AS LEITURAS E VALIDAÇÕES (READS) ---
        let uploadData: UploadTemporarioDoc | null = null;
        let uploadDocRef: FirebaseFirestore.DocumentReference | null = null;

        if (uploadToken && uploadToken.trim() !== '') {
            const resUpload = await obterEValidarUploadDocTx(transaction, uploadToken.trim());
            uploadData = resUpload.data;
            uploadDocRef = resUpload.docRef;
        }

        // Obtenção e validação transacional estrita da evidência geográfica (NC-01)
        const resGeo = await obterEValidarGeoDocTx(transaction, geoToken.trim(), latitude, longitude);
        const geoData = resGeo.data;
        const geoDocRef = resGeo.docRef;

        const urlFinal = uploadData ? uploadData.url : (fotoUrl ?? null);
        const enderecoFinal = geoData.endereco;

        if (!enderecoFinal || typeof enderecoFinal !== 'string' || enderecoFinal.trim().length < 5) {
            throw new AppError('Endereço estruturado válido é obrigatório.', 400, ERROS.E_ENDERECO_OBRIGATORIO.codigo);
        }

        // --- FASE 2: TODAS AS GRAVAÇÕES (WRITES) ---
        if (uploadDocRef) {
            consumirUploadDocTx(transaction, uploadDocRef, protocolo);
        }

        consumirGeoDocTx(transaction, geoDocRef, protocolo);

        const novaDemandaRef = db.collection('demandas').doc();
        const historicoRef = novaDemandaRef.collection('historico').doc();

        const novaDemanda: Demanda = {
            id: novaDemandaRef.id,
            protocolo,
            cpf_hash: cpfHash,
            cpf_cifrado: cpfCifrado,
            descricao,
            endereco: enderecoFinal,
            fotoUrl: urlFinal,
            latitude: typeof latitude === 'number' ? latitude : null,
            longitude: typeof longitude === 'number' ? longitude : null,
            setor: setorSugerido,
            status: DemandaStatus.PENDENTE,
            data_criacao: dataAtual,
            data_atualizacao: dataAtual
        };

        const { cpf: _, ...demandaParaSalvar } = novaDemanda;

        // Gravação da demanda
        transaction.set(novaDemandaRef, {
            ...demandaParaSalvar,
            data_atualizacao: dataAtual
        });

        // Gravação do histórico inicial de auditoria
        transaction.set(historicoRef, {
            data: dataAtual,
            acao: 'Demanda registrada',
            autor: 'Cidadão',
            titulo: 'Demanda registrada',
            descricao: 'Abertura de manifestação pelo cidadão',
            autor_tipo: 'cidadao',
            autor_nome: 'Cidadão'
        });

        return novaDemanda;
    });

    logger.info(`Demanda ${protocolo} registrada com sucesso (ID: ${demandaCriada.id})`);
    return { protocolo, demanda: demandaCriada };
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
