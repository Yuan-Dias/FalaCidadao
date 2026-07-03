import { Router } from 'express';
import {criarDemanda, buscarDemanda, listarDemandas, obterHistoricoDemanda} from '../controllers/demandaController.js';

const router = Router();

/**
 * @swagger
 * /api/demandas/{id}/historico:
 *   get:
 *     summary: Obtém o histórico de atualizações de uma demanda
 *     tags: [Demandas]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: ID do documento da demanda no Firestore
 *       - in: query
 *         name: cpf
 *         required: true
 *         schema:
 *           type: string
 *         description: CPF do solicitante (para autorização)
 *     responses:
 *       200:
 *         description: Lista de entradas do histórico
 *       403:
 *         description: CPF não autorizado para esta demanda
 *       404:
 *         description: Demanda não encontrada
 */
router.get('/:id/historico', obterHistoricoDemanda);

/**
 * @swagger
 * tags:
 *   name: Demandas
 *   description: Gerenciamento de demandas do cidadão
 */

/**
 * @swagger
 * /api/demandas:
 *   post:
 *     summary: Cria uma nova demanda
 *     tags: [Demandas]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - cpf
 *               - descricao
 *             properties:
 *               cpf:
 *                 type: string
 *                 description: CPF do cidadão
 *               descricao:
 *                 type: string
 *                 description: Descrição do problema
 *               fotoUrl:
 *                 type: string
 *                 description: URL da foto (opcional)
 *               latitude:
 *                 type: number
 *               longitude:
 *                 type: number
 *     responses:
 *       201:
 *         description: Demanda criada com sucesso
 *       400:
 *         description: Dados inválidos
 */
router.post('/', criarDemanda);

/**
 * @swagger
 * /api/demandas/cidadao:
 *   get:
 *     summary: Lista todas as demandas de um cidadão (por CPF)
 *     tags: [Demandas]
 *     parameters:
 *       - in: query
 *         name: cpf
 *         required: true
 *         schema:
 *           type: string
 *         description: CPF do cidadão
 *     responses:
 *       200:
 *         description: Lista de demandas
 *       400:
 *         description: CPF não informado
 */
router.get('/cidadao', listarDemandas);

/**
 * @swagger
 * /api/demandas/{protocolo}:
 *   get:
 *     summary: Busca uma demanda específica por protocolo e CPF
 *     tags: [Demandas]
 *     parameters:
 *       - in: path
 *         name: protocolo
 *         required: true
 *         schema:
 *           type: string
 *         description: Número do protocolo
 *       - in: query
 *         name: cpf
 *         required: true
 *         schema:
 *           type: string
 *         description: CPF do solicitante
 *     responses:
 *       200:
 *         description: Demanda encontrada
 *       404:
 *         description: Demanda não encontrada
 */
router.get('/:protocolo', buscarDemanda);

export default router;