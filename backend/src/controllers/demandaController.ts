import type { Request, Response, NextFunction } from 'express';
import { registrarDemanda, consultarDemanda, listarDemandasPorCpfPaginado } from '../services/demandaService.js';
import { db } from '../config/firebase.js';
import { buscarCpfPorUuid } from '../repositories/cidadaoRepository.js';
import { validarCPF } from '../services/cidadaoService.js';
import logger from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';

const obterCpfDaRequisicao = async (req: Request): Promise<string> => {
    const cpfQuery = req.query.cpf;
    const uuidQuery = req.query.uuid;

    if (typeof cpfQuery === 'string' && cpfQuery.trim() !== '') {
        return cpfQuery.trim();
    }

    if (typeof uuidQuery === 'string' && uuidQuery.trim() !== '') {
        const cpf = await buscarCpfPorUuid(uuidQuery.trim());
        if (!cpf) {
            throw new AppError('UUID não encontrado.', 404);
        }
        return cpf;
    }

    throw new AppError('CPF ou UUID são obrigatórios.', 400);
};

export const criarDemanda = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { cpf, descricao, latitude, longitude, fotoUrl } = req.body;

        if (!cpf || !descricao) {
            throw new AppError('CPF e Descrição são obrigatórios.', 400);
        }

        if (!validarCPF(cpf)) {
            throw new AppError('CPF inválido.', 400);
        }

        const resultado = await registrarDemanda(
            cpf,
            descricao,
            fotoUrl ?? null,
            latitude,
            longitude
        );

        res.status(201).json({
            sucesso: true,
            mensagem: 'Demanda registrada com sucesso!',
            protocolo: resultado.protocolo,
            dados: resultado.demanda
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
            throw new AppError('Demanda não encontrada ou CPF/UUID não confere.', 404);
        }

        res.status(200).json({
            sucesso: true,
            dados: demanda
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

        res.status(200).json({
            sucesso: true,
            quantidade: demandas.length,
            proximoUltimoId,
            dados: demandas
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
            throw new AppError('Demanda não encontrada.', 404);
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