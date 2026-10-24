import type { Request, Response, NextFunction } from 'express';
import {
    obterTodasDemandas,
    obterDemandaPorIdAdmin,
    obterHistoricoAdmin,
    atualizarDemandaAdmin
} from '../services/adminDemandaService.js';
import logger from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';

export const normalizarStatus = (status: string): string => {
    const s = status.trim().toLowerCase();
    if (s === 'em andamento' || s === 'em execução' || s === 'em execucao') return 'Em execução';
    if (s === 'resolvida' || s === 'resolvido' || s === 'concluída' || s === 'concluida') return 'Resolvido';
    if (s === 'pendente' || s === 'registrada') return 'Pendente';
    if (s === 'em análise' || s === 'em analise') return 'Em análise';
    return status;
};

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
        } else if (typeof setorQuery === 'string' && setorQuery !== 'Todos' && setorQuery.trim() !== '') {
            filtros.setor = setorQuery.trim();
        }

        if (typeof status === 'string' && status.trim() !== '') {
            filtros.status = normalizarStatus(status);
        }
        if (typeof dataInicio === 'string' && dataInicio.trim() !== '') {
            filtros.dataInicio = dataInicio.trim();
        }
        if (typeof dataFim === 'string' && dataFim.trim() !== '') {
            filtros.dataFim = dataFim.trim();
        }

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

        const { status, setor, descricao } = req.body;
        if (!status && !setor && !descricao) {
            throw new AppError('Informe ao menos um campo para atualização (status, setor ou descrição).', 400);
        }

        const statusNormalizado = status ? normalizarStatus(status) : undefined;
        const autor = (req as any).user?.email || 'Sistema';

        await atualizarDemandaAdmin(id, { status: statusNormalizado, setor, descricao }, autor);

        res.status(200).json({ sucesso: true, mensagem: 'Demanda atualizada.' });
    } catch (error) {
        logger.error('Erro ao atualizar demanda:', error);
        next(error);
    }
};
