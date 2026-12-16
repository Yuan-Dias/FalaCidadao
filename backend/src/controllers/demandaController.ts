import type { Request, Response, NextFunction } from 'express';
import { registrarDemanda, consultarDemanda, listarDemandasPorCpfPaginado } from '../services/demandaService.js';
import { db } from '../config/firebase.js';
import { buscarCpfPorUuid } from '../repositories/cidadaoRepository.js';
import { validarCPF } from '../services/cidadaoService.js';
import { mascararCpf } from '../utils/cpfHash.js';
import logger from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';
import { ERROS } from '@falacidadao/shared';
import type { Demanda } from '../models/demandaModel.js';
import { resolverUrlFotoParaLeitura } from '../services/storageService.js';

/**
 * Sanitiza o retorno da demanda para o cidadão, removendo dados internos
 * do classificador inteligente, chaves criptográficas e infraestrutura.
 */
export const sanitizarDemandaParaCidadao = (demanda: Demanda, cpfInformado?: string, fotoUrlResolvida?: string | null) => {
    return {
        id: demanda.id,
        protocolo: demanda.protocolo,
        descricao: demanda.descricao,
        endereco: demanda.endereco ?? null,
        origem_endereco: demanda.origem_endereco ?? null,
        fotoUrl: fotoUrlResolvida !== undefined ? fotoUrlResolvida : (demanda.fotoUrl ?? null),
        latitude: demanda.latitude ?? null,
        longitude: demanda.longitude ?? null,
        accuracy: demanda.accuracy ?? null,
        setor: demanda.setor ?? null,
        status: demanda.status,
        data_criacao: demanda.data_criacao,
        data_atualizacao: demanda.data_atualizacao || demanda.data_criacao,
        cpf: cpfInformado ? mascararCpf(cpfInformado) : (demanda.cpf ? mascararCpf(demanda.cpf) : undefined)
    };
};

export const formatarDemandaParaCidadao = async (demanda: Demanda, cpfInformado?: string) => {
    const fotoUrl = await resolverUrlFotoParaLeitura(demanda.fotoUrl);
    return sanitizarDemandaParaCidadao(demanda, cpfInformado, fotoUrl);
};

const obterCpfDaRequisicao = async (req: Request): Promise<string> => {
    const cpfQuery = req.query.cpf;
    const uuidQuery = req.query.uuid;

    if (typeof cpfQuery === 'string' && cpfQuery.trim() !== '') {
        return cpfQuery.trim();
    }

    if (typeof uuidQuery === 'string' && uuidQuery.trim() !== '') {
        const cpf = await buscarCpfPorUuid(uuidQuery.trim());
        if (!cpf) {
            throw new AppError('UUID não encontrado.', 404, ERROS.E_CIDADAO_NAO_ENCONTRADO.codigo);
        }
        return cpf;
    }

    throw new AppError('CPF ou UUID são obrigatórios.', 400, ERROS.E_CPF_OBRIGATORIO.codigo);
};

/** Bairro opcional: texto, espaços juntados, no máximo 80 caracteres; vazio vira null. */
export const tratarBairro = (bairro: unknown): string | null => {
    if (bairro === undefined || bairro === null) return null;
    if (typeof bairro !== 'string') {
        throw new AppError('Bairro deve ser um texto.', 400, 'E_REQUISICAO_INVALIDA');
    }
    return bairro.replace(/\s+/g, ' ').trim().slice(0, 80) || null;
};

export const criarDemanda = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { cpf, descricao, endereco, bairro, latitude, longitude, accuracy, origem_endereco, fotoUrl, uploadToken } = req.body;

        if (!cpf || !descricao) {
            throw new AppError('CPF e Descrição são obrigatórios.', 400, 'E_CPF_OBRIGATORIO');
        }

        if (!validarCPF(cpf)) {
            throw new AppError('CPF inválido.', 400, 'E_CPF_INVALIDO');
        }

        // Validação de coordenadas (opcionais, mas se informadas devem ser válidas e em par)
        const temLat = latitude !== undefined && latitude !== null && latitude !== '';
        const temLon = longitude !== undefined && longitude !== null && longitude !== '';

        if (temLat !== temLon) {
            throw new AppError('Latitude e longitude devem ser informadas juntas.', 400, 'E_COORDENADAS_INVALIDAS');
        }

        let latNum: number | null = null;
        let lonNum: number | null = null;

        if (temLat && temLon) {
            latNum = Number(latitude);
            lonNum = Number(longitude);

            if (isNaN(latNum) || latNum < -90 || latNum > 90 || isNaN(lonNum) || lonNum < -180 || lonNum > 180) {
                throw new AppError('Coordenadas geográficas inválidas.', 400, 'E_COORDENADAS_INVALIDAS');
            }
        }

        // Validação de precisão estimada (accuracy)
        let accNum: number | null = null;
        if (accuracy !== undefined && accuracy !== null && accuracy !== '') {
            accNum = Number(accuracy);
            if (isNaN(accNum) || accNum < 0) {
                throw new AppError('Precisão da localização deve ser um número positivo.', 400, 'E_COORDENADAS_INVALIDAS');
            }
        }

        // Validação de endereço (opcional)
        let enderecoTratado: string | null = null;
        if (endereco !== undefined && endereco !== null) {
            if (typeof endereco !== 'string') {
                throw new AppError('Endereço deve ser um texto.', 400, 'E_REQUISICAO_INVALIDA');
            }
            const limpo = endereco.trim();
            enderecoTratado = limpo.length > 0 ? limpo : null;
        }

        const bairroTratado = tratarBairro(bairro);

        // Validação de origem do endereço
        let origemTratada: 'manual' | 'geocodificacao' | null = null;
        if (enderecoTratado) {
            if (origem_endereco === 'geocodificacao' || origem_endereco === 'manual') {
                origemTratada = origem_endereco;
            } else {
                origemTratada = 'manual';
            }
        }

        const resultado = await registrarDemanda(
            cpf,
            descricao.trim(),
            enderecoTratado,
            fotoUrl ?? null,
            latNum,
            lonNum,
            accNum,
            origemTratada,
            uploadToken ?? null,
            bairroTratado
        );

        const dadosRetorno = await formatarDemandaParaCidadao(resultado.demanda, cpf);

        res.status(201).json({
            sucesso: true,
            mensagem: 'Demanda registrada com sucesso!',
            protocolo: resultado.protocolo,
            dados: dadosRetorno
        });
    } catch (error) {
        logger.error('Erro ao criar demanda:', error);
        next(error);
    }
};

export const buscarDemanda = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const protocoloRaw = req.params.protocolo;

        if (typeof protocoloRaw !== 'string' || protocoloRaw.trim() === '') {
            throw new AppError('Protocolo é obrigatório e deve ser uma string.', 400);
        }

        const protocolo = protocoloRaw;
        const cpf = await obterCpfDaRequisicao(req);

        const demanda = await consultarDemanda(protocolo, cpf);

        if (!demanda) {
            throw new AppError('Demanda não encontrada ou CPF/UUID não confere.', 404, ERROS.E_DEMANDA_NAO_ENCONTRADA.codigo);
        }

        const dadosRetorno = await formatarDemandaParaCidadao(demanda, cpf);

        res.status(200).json({
            sucesso: true,
            dados: dadosRetorno
        });
    } catch (error) {
        logger.error('Erro ao buscar demanda:', error);
        next(error);
    }
};

export const listarDemandas = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const cpf = await obterCpfDaRequisicao(req);
        const ultimoId = req.query.ultimoId as string | undefined;
        const limite = parseInt(req.query.limite as string) || 20;

        const { demandas, proximoUltimoId } = await listarDemandasPorCpfPaginado(cpf, ultimoId, limite);

        const dadosFormatados = await Promise.all(
            demandas.map((d) => formatarDemandaParaCidadao(d, cpf))
        );

        res.status(200).json({
            sucesso: true,
            quantidade: demandas.length,
            proximoUltimoId,
            dados: dadosFormatados
        });
    } catch (error) {
        logger.error('Erro ao listar demandas:', error);
        next(error);
    }
};

export const obterHistoricoDemanda = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const idRaw = req.params.id;
        if (!idRaw || typeof idRaw !== 'string') {
            throw new AppError('ID da demanda é obrigatório e deve ser uma string.', 400);
        }
        const id = idRaw;

        const cpf = await obterCpfDaRequisicao(req);

        const demandaDoc = await db.collection('demandas').doc(id).get();
        if (!demandaDoc.exists || demandaDoc.data()?.cpf !== cpf) {
            throw new AppError('Demanda não encontrada.', 404, ERROS.E_DEMANDA_NAO_ENCONTRADA.codigo);
        }

        const historicoSnapshot = await db
            .collection('demandas')
            .doc(id)
            .collection('historico')
            .orderBy('data', 'asc')
            .get();

        const historico = historicoSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        res.status(200).json({ sucesso: true, dados: historico });
    } catch (error) {
        logger.error('Erro ao obter histórico:', error);
        next(error);
    }
};