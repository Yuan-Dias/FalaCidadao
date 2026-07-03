import type { Request, Response } from 'express';
import { registrarDemanda, consultarDemanda } from '../services/demandaService.js';

export const criarDemanda = async (req: Request, res: Response): Promise<void> => {
    try {
        const { cpf, descricao, latitude, longitude } = req.body;

        if (!cpf || !descricao) {
            res.status(400).json({ erro: 'CPF e Descrição são obrigatórios.' });
            return;
        }

        const resultado = await registrarDemanda(cpf, descricao, latitude, longitude);

        res.status(201).json({
            sucesso: true,
            mensagem: 'Demanda registrada com sucesso!',
            protocolo: resultado.protocolo,
            dados: resultado.demanda
        });
    } catch (error) {
        console.error('Erro ao criar demanda:', error);
        res.status(500).json({ erro: 'Erro interno no servidor ao tentar salvar a demanda.' });
    }
};

export const buscarDemanda = async (req: Request, res: Response): Promise<void> => {
    try {
        const protocoloRaw = req.params.protocolo;

        if (typeof protocoloRaw !== 'string' || protocoloRaw.trim() === '') {
            res.status(400).json({ erro: 'Protocolo é obrigatório e deve ser uma string.' });
            return;
        }

        const protocolo = protocoloRaw;

        const cpfQuery = req.query.cpf;

        if (typeof cpfQuery !== 'string' || cpfQuery.trim() === '') {
            res.status(400).json({ erro: 'CPF deve ser uma string não vazia.' });
            return;
        }

        const cpf = cpfQuery;

        const demanda = await consultarDemanda(protocolo, cpf);

        if (!demanda) {
            res.status(404).json({ erro: 'Demanda não encontrada ou CPF não confere.' });
            return;
        }

        res.status(200).json({
            sucesso: true,
            dados: demanda
        });
    } catch (error) {
        console.error('Erro ao buscar demanda:', error);
        res.status(500).json({ erro: 'Erro interno ao tentar buscar a demanda.' });
    }
};