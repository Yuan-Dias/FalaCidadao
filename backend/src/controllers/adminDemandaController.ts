import type { Request, Response, NextFunction } from 'express';
import { obterTodasDemandas, atualizarDemandaAdmin } from '../services/adminDemandaService.js';
import logger from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';

export const listarDemandas = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const user = (req as any).user;
        const status = req.query.status;
        const setorQuery = req.query.setor;
        const dataInicio = req.query.dataInicio;
        const dataFim = req.query.dataFim;
        const ultimoId = req.query.ultimoId as string | undefined;
        const limite = parseInt(req.query.limite as string) || 20;

        const filtros: any = {};

        if (user.tipo === 'secretaria' && user.setor) {
            filtros.setor = user.setor;
        } else if (typeof setorQuery === 'string') {
            filtros.setor = setorQuery;
        }

        if (typeof status === 'string') filtros.status = status;
        if (typeof dataInicio === 'string') filtros.dataInicio = dataInicio;
        if (typeof dataFim === 'string') filtros.dataFim = dataFim;

        const { demandas, proximoUltimoId } = await obterTodasDemandas(filtros, ultimoId, limite);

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

export const editarDemanda = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const idRaw = req.params.id;
        if (typeof idRaw !== 'string' || idRaw.trim() === '') {
            throw new AppError('ID inválido.', 400);
        }
        const id = idRaw;

        const { status, setor, descricao } = req.body;
        const autor = (req as any).user.email;

        await atualizarDemandaAdmin(id, { status, setor, descricao }, autor);

        res.status(200).json({ sucesso: true, mensagem: 'Demanda atualizada.' });
    } catch (error) {
        logger.error('Erro ao atualizar demanda:', error);
        next(error);
    }
};