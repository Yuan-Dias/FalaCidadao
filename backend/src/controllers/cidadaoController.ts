import type { Request, Response, NextFunction } from 'express';
import { validarCPF, registrarOuRecuperarCidadao } from '../services/cidadaoService.js';
import logger from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';
import { ERROS } from '@falacidadao/shared';

export const registrarCidadao = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { cpf, nome } = req.body;

        if (!cpf || typeof cpf !== 'string' || cpf.trim() === '') {
            throw new AppError(ERROS.E_CPF_OBRIGATORIO.mensagem, 400, ERROS.E_CPF_OBRIGATORIO.codigo);
        }

        if (!validarCPF(cpf)) {
            throw new AppError(ERROS.E_CPF_INVALIDO.mensagem, 400, ERROS.E_CPF_INVALIDO.codigo);
        }

        const resultado = await registrarOuRecuperarCidadao(cpf, nome);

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