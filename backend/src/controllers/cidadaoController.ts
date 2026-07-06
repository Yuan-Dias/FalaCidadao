import type { Request, Response, NextFunction } from 'express';
import { validarCPF, registrarOuRecuperarCidadao } from '../services/cidadaoService.js';
import logger from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';

export const registrarCidadao = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { cpf } = req.body;

        if (!cpf || typeof cpf !== 'string' || cpf.trim() === '') {
            throw new AppError('CPF é obrigatório.', 400);
        }

        if (!validarCPF(cpf)) {
            throw new AppError('CPF inválido.', 400);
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
        logger.error('Erro ao registrar cidadão:', error);
        next(error);
    }
};