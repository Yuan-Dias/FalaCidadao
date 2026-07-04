import type { Request, Response } from 'express';
import { validarCPF, registrarOuRecuperarCidadao } from '../services/cidadaoService.js';

export const registrarCidadao = async (req: Request, res: Response): Promise<void> => {
    try {
        const { cpf } = req.body;

        if (!cpf || typeof cpf !== 'string' || cpf.trim() === '') {
            res.status(400).json({ erro: 'CPF é obrigatório.' });
            return;
        }

        if (!validarCPF(cpf)) {
            res.status(400).json({ erro: 'CPF inválido.' });
            return;
        }

        const resultado = await registrarOuRecuperarCidadao(cpf);

        res.status(200).json({
            sucesso: true,
            mensagem: resultado.jaCadastrado
                ? 'Cidadão já cadastrado.'
                : 'Cidadão cadastrado com sucesso!',
            uuid: resultado.uuid,
            jaCadastrado: resultado.jaCadastrado,
        });
    } catch (error) {
        console.error('Erro ao registrar cidadão:', error);
        res.status(500).json({ erro: 'Erro interno no servidor.' });
    }
};
