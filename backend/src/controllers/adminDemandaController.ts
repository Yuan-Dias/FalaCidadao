import type { Request, Response } from 'express';
import { obterTodasDemandas, atualizarDemandaAdmin } from '../services/adminDemandaService.js';

export const listarDemandas = async (req: Request, res: Response): Promise<void> => {
    try {
        const status = req.query.status;
        const setor = req.query.setor;
        const dataInicio = req.query.dataInicio;
        const dataFim = req.query.dataFim;

        const filtros: { status?: string; setor?: string; dataInicio?: string; dataFim?: string } = {};

        if (typeof status === 'string') filtros.status = status;
        if (typeof setor === 'string') filtros.setor = setor;
        if (typeof dataInicio === 'string') filtros.dataInicio = dataInicio;
        if (typeof dataFim === 'string') filtros.dataFim = dataFim;

        const demandas = await obterTodasDemandas(filtros);

        res.status(200).json({
            sucesso: true,
            quantidade: demandas.length,
            dados: demandas
        });
    } catch (error) {
        console.error('Erro ao listar demandas:', error);
        res.status(500).json({ erro: 'Erro interno ao listar demandas.' });
    }
};

export const editarDemanda = async (req: Request, res: Response): Promise<void> => {
    try {
        const { id } = req.params;
        if (!id || typeof id !== 'string') {
            res.status(400).json({ erro: 'ID inválido.' });
            return;
        }

        const { status, setor, descricao } = req.body;

        await atualizarDemandaAdmin(id, { status, setor, descricao });

        res.status(200).json({ sucesso: true, mensagem: 'Demanda atualizada.' });
    } catch (error) {
        console.error('Erro ao atualizar demanda:', error);
        res.status(500).json({ erro: 'Erro interno ao atualizar demanda.' });
    }
};