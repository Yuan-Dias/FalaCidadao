import type { Request, Response, NextFunction } from 'express';
import {
    obterTodasDemandas,
    obterDemandaPorIdAdmin,
    obterHistoricoAdmin,
    atualizarDemandaAdmin
} from '../services/adminDemandaService.js';
import logger from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';
import { normalizarStatus } from '../utils/statusDemanda.js';
import { SETORES_MUNICIPAIS } from '@falacidadao/shared';

export const listarDemandas = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const user = (req as any).user;
        const status = req.query.status;
        const setorQuery = req.query.setor;
        const bairroQuery = req.query.bairro;
        const dataInicio = req.query.dataInicio;
        const dataFim = req.query.dataFim;
        const ultimoId = req.query.ultimoId as string | undefined;
        const limite = parseInt(req.query.limite as string) || 20;

        const filtros: any = {};

        if (user.tipo !== 'gestor') {
            filtros.setor = user.setor;
        } else if (setorQuery === 'SEM_SETOR' || setorQuery === 'sem_setor') {
            filtros.setor = null;
        } else if (typeof setorQuery === 'string' && setorQuery !== 'Todos' && setorQuery.trim() !== '') {
            filtros.setor = setorQuery.trim();
        }

        if (typeof bairroQuery === 'string' && bairroQuery.trim() !== '') {
            filtros.bairro = bairroQuery.trim();
        }

        if (typeof status === 'string' && status.trim() !== '') {
            filtros.status = normalizarStatus(status);
            if (!filtros.status) throw new AppError('Status inválido.', 400);
        }
        if (typeof dataInicio === 'string' && dataInicio.trim() !== '') {
            filtros.dataInicio = dataInicio.trim();
        }
        if (typeof dataFim === 'string' && dataFim.trim() !== '') {
            filtros.dataFim = dataFim.trim();
        }

        const { demandas, proximoUltimoId } = await obterTodasDemandas(filtros, ultimoId, limite, user);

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

export const obterDemanda = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const idRaw = req.params.id;
        if (!idRaw || typeof idRaw !== 'string' || idRaw.trim() === '') {
            throw new AppError('ID inválido.', 400);
        }
        const user = (req as any).user;
        const demanda = await obterDemandaPorIdAdmin(idRaw.trim(), user);
        res.status(200).json({ sucesso: true, dados: demanda });
    } catch (error) {
        logger.error('Erro ao obter demanda por ID para admin:', error);
        next(error);
    }
};

export const obterHistoricoDemandaAdmin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const idRaw = req.params.id;
        if (!idRaw || typeof idRaw !== 'string' || idRaw.trim() === '') {
            throw new AppError('ID inválido.', 400);
        }
        const user = (req as any).user;
        const historico = await obterHistoricoAdmin(idRaw.trim(), user);
        res.status(200).json({ sucesso: true, dados: historico });
    } catch (error) {
        logger.error('Erro ao obter histórico da demanda para admin:', error);
        next(error);
    }
};

export const editarDemanda = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const idRaw = req.params.id;
        if (typeof idRaw !== 'string' || idRaw.trim() === '') {
            throw new AppError('ID inválido.', 400);
        }
        const id = idRaw.trim();

        const { status, setor } = req.body ?? {};
        if (status === undefined && setor === undefined) {
            throw new AppError('Informe o status ou o setor.', 400);
        }

        const statusCanonico = typeof status === 'string' ? normalizarStatus(status) ?? undefined : undefined;
        if (status !== undefined && !statusCanonico) {
            throw new AppError('Status inválido.', 400);
        }
        // Valida contra o catálogo oficial dos 15 setores municipais
        if (setor !== undefined && (typeof setor !== 'string' || !setor.trim() || !SETORES_MUNICIPAIS.includes(setor.trim() as any))) {
            throw new AppError('Setor inválido.', 400);
        }

        await atualizarDemandaAdmin(id, { status: statusCanonico, setor: setor?.trim() }, (req as any).user);

        res.status(200).json({ sucesso: true, mensagem: 'Demanda atualizada.' });
    } catch (error) {
        logger.error('Erro ao atualizar demanda:', error);
        next(error);
    }
};
