import { Router } from 'express';
import {
    consultarDemandasResumo,
    obterDetalheDemanda
} from '../controllers/cidadaoDemandaController.js';
import { limitadorIp, limitadorCpf } from '../middleware/rateLimiter.js';
import { captchaGuard } from '../middleware/captchaGuard.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Consulta Cidadão
 *   description: Consulta em dois níveis (resumo e detalhe com segurança)
 */

/**
 * @swagger
 * /api/cidadao/demandas/consulta:
 *   post:
 *     summary: Nível 1 - Consulta resumida de demandas por CPF
 *     tags: [Consulta Cidadão]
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
 *     responses:
 *       200:
 *         description: Lista resumida de demandas
 *       400:
 *         description: CPF inválido ou ausente
 *       429:
 *         description: Limite de requisições atingido
 */
router.post('/consulta', limitadorIp, limitadorCpf, consultarDemandasResumo);

/**
 * @swagger
 * /api/cidadao/demandas/detalhe:
 *   post:
 *     summary: Nível 2 - Detalhe completo da demanda com histórico
 *     tags: [Consulta Cidadão]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - protocolo
 *               - cpf
 *             properties:
 *               protocolo:
 *                 type: string
 *               cpf:
 *                 type: string
 *               captcha_token:
 *                 type: string
 *     responses:
 *       200:
 *         description: Detalhes completos da demanda
 *       400:
 *         description: Dados inválidos ou captcha falhou
 *       404:
 *         description: Demanda não encontrada
 *       429:
 *         description: Limite de requisições atingido
 */
router.post('/detalhe', limitadorIp, limitadorCpf, captchaGuard, obterDetalheDemanda);

export default router;
