import { Router } from 'express';
import { registrarCidadao } from '../controllers/cidadaoController.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Cidadãos
 *   description: Cadastro e autenticação de cidadãos via CPF
 */

/**
 * @swagger
 * /api/cidadaos/registrar:
 *   post:
 *     summary: Cadastra ou recupera um cidadão pelo CPF
 *     tags: [Cidadãos]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - cpf
 *             properties:
 *               cpf:
 *                 type: string
 *                 description: CPF do cidadão (com ou sem pontuação)
 *     responses:
 *       200:
 *         description: Cidadão encontrado ou cadastrado
 *       400:
 *         description: CPF inválido ou não informado
 */
router.post('/registrar', registrarCidadao);

export default router;
