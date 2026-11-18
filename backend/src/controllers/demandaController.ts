import type { Request, Response, NextFunction } from 'express';
import { registrarDemanda, consultarDemanda, listarDemandasPorCpfPaginado } from '../services/demandaService.js';
import { db } from '../config/firebase.js';
import { buscarCpfPorUuid } from '../repositories/cidadaoRepository.js';
import { validarCPF } from '../services/cidadaoService.js';
import { mascararCpf } from '../utils/cpfHash.js';
import logger from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';
import { ERROS, REGRAS_DEMANDA } from '@falacidadao/shared';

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

export const criarDemanda = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const {
            cpf,
            descricao,
            endereco,
            latitude,
            longitude,
            precisao,
            fotoUrl,
            uploadToken,
            geoToken,
            idempotencyKey,
        } = req.body;

        if (!cpf || !descricao) {
            throw new AppError('CPF e Descrição são obrigatórios.', 400, 'E_CPF_OBRIGATORIO');
        }

        if (!validarCPF(cpf)) {
            throw new AppError('CPF inválido.', 400, 'E_CPF_INVALIDO');
        }

        // Validação de descrição alinhada com frontend (NC-08): mínimo 5, máximo 500 caracteres
        if (typeof descricao !== 'string' || descricao.trim().length < REGRAS_DEMANDA.DESCRICAO_MIN_CHARS) {
            throw new AppError(
                `A descrição da demanda deve ter no mínimo ${REGRAS_DEMANDA.DESCRICAO_MIN_CHARS} caracteres.`,
                400,
                ERROS.E_DESCRICAO_OBRIGATORIA.codigo
            );
        }

        if (descricao.trim().length > REGRAS_DEMANDA.DESCRICAO_MAX_CHARS) {
            throw new AppError(
                `A descrição da demanda excede o limite máximo de ${REGRAS_DEMANDA.DESCRICAO_MAX_CHARS} caracteres.`,
                400,
                ERROS.E_DESCRICAO_OBRIGATORIA.codigo
            );
        }

        // Validação estrita de coordenadas geográficas obrigatórias
        if (
            typeof latitude !== 'number' ||
            typeof longitude !== 'number' ||
            Number.isNaN(latitude) ||
            Number.isNaN(longitude)
        ) {
            throw new AppError(ERROS.E_COORDENADAS_OBRIGATORIAS.mensagem, 400, ERROS.E_COORDENADAS_OBRIGATORIAS.codigo);
        }

        if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
            throw new AppError(ERROS.E_COORDENADAS_INVALIDAS.mensagem, 400, ERROS.E_COORDENADAS_INVALIDAS.codigo);
        }

        // Validação efetiva de precisão do GPS (Seção 7 / NC-01)
        if (typeof precisao !== 'undefined' && precisao !== null) {
            if (
                typeof precisao !== 'number' ||
                Number.isNaN(precisao) ||
                precisao <= 0 ||
                !Number.isFinite(precisao)
            ) {
                throw new AppError('Valor de precisão GPS inválido.', 400, ERROS.E_COORDENADAS_INVALIDAS.codigo);
            }

            if (precisao > REGRAS_DEMANDA.GPS_PRECISAO_MAXIMA_METROS) {
                throw new AppError(
                    `Precisão GPS insuficiente (${Math.round(precisao)}m). O limite aceitável é de até ${REGRAS_DEMANDA.GPS_PRECISAO_MAXIMA_METROS} metros.`,
                    400,
                    ERROS.E_PRECISAO_INSUFICIENTE.codigo
                );
            }
        }

        // Validação de fotografia obrigatória (via uploadToken seguro ou fotoUrl controlada)
        if (!uploadToken && !fotoUrl) {
            throw new AppError(ERROS.E_FOTO_OBRIGATORIA.mensagem, 400, ERROS.E_FOTO_OBRIGATORIA.codigo);
        }

        if (fotoUrl && typeof fotoUrl === 'string') {
            if (fotoUrl.startsWith('http')) {
                const ehLocal = fotoUrl.includes('/api/upload/foto/') || fotoUrl.includes('/uploads/');
                if (!ehLocal) {
                    throw new AppError('URL de fotografia externa não autorizada.', 400, ERROS.E_ARQUIVO_INVALIDO.codigo);
                }
            } else if (!fotoUrl.startsWith('/api/upload/foto/') && !fotoUrl.startsWith('/uploads/')) {
                throw new AppError('Caminho de fotografia não autorizado.', 400, ERROS.E_ARQUIVO_INVALIDO.codigo);
            }
        }

        // Validação obrigatória da evidência de geocodificação temporária (NC-01)
        if (typeof geoToken !== 'string' || geoToken.trim() === '') {
            throw new AppError(
                'Evidência de geocodificação (geoToken) é obrigatória para o registro.',
                400,
                ERROS.E_GEOCODIFICACAO_FALHOU.codigo
            );
        }

        // Rejeita endereços com placeholders fictícios quando enviados diretamente
        if (endereco && (/^localização gps/i.test(endereco) || /permissão gps não concedida/i.test(endereco))) {
            throw new AppError(
                'Endereço inválido. É obrigatório obter um endereço estruturado válido via geocodificação.',
                400,
                ERROS.E_GEOCODIFICACAO_FALHOU.codigo
            );
        }

        const resultado = await registrarDemanda({
            cpf,
            descricao: descricao.trim(),
            latitude,
            longitude,
            precisao: typeof precisao === 'number' ? precisao : undefined,
            uploadToken: uploadToken ?? null,
            geoToken: geoToken.trim(),
            fotoUrl: fotoUrl ?? null,
            enderecoInformado: endereco ?? null,
            idempotencyKey: idempotencyKey ?? null,
        });

        res.status(201).json({
            sucesso: true,
            mensagem: 'Demanda registrada com sucesso!',
            protocolo: resultado.protocolo,
            dados: {
                ...resultado.demanda,
                cpf: mascararCpf(cpf),
            },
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

        const protocolo = protocoloRaw.trim();
        const cpf = await obterCpfDaRequisicao(req);

        const demanda = await consultarDemanda(protocolo, cpf);

        if (!demanda) {
            throw new AppError('Demanda não encontrada.', 404, ERROS.E_DEMANDA_NAO_ENCONTRADA.codigo);
        }

        res.status(200).json({
            sucesso: true,
            dados: {
                ...demanda,
                cpf: mascararCpf(cpf),
            },
        });
    } catch (error) {
        logger.error('Erro ao buscar demanda:', error);
        next(error);
    }
};

export const listarDemandas = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const cpf = await obterCpfDaRequisicao(req);
        const ultimoId = typeof req.query.ultimoId === 'string' ? req.query.ultimoId : undefined;
        const limite = typeof req.query.limite === 'string' ? parseInt(req.query.limite, 10) : undefined;

        const resultado = await listarDemandasPorCpfPaginado(cpf, ultimoId, limite);

        res.status(200).json({
            sucesso: true,
            dados: resultado.demandas.map((d) => ({
                ...d,
                cpf: mascararCpf(cpf),
            })),
            proximoUltimoId: resultado.proximoUltimoId,
        });
    } catch (error) {
        logger.error('Erro ao listar demandas:', error);
        next(error);
    }
};

export const obterHistoricoDemanda = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const id = req.params.id;

        if (typeof id !== 'string' || id.trim() === '') {
            throw new AppError('ID é obrigatório e deve ser uma string.', 400);
        }

        const cpf = await obterCpfDaRequisicao(req);

        // Reversão exata da alteração fora de escopo identificada na auditoria (Seção 9)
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

        const historico = historicoSnapshot.docs.map((doc) => ({
            id: doc.id,
            ...doc.data(),
        }));

        res.status(200).json({
            sucesso: true,
            dados: historico,
        });
    } catch (error) {
        logger.error('Erro ao obter histórico:', error);
        next(error);
    }
};
