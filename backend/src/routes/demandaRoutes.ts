import { Router } from 'express';
import { criarDemanda, buscarDemanda, listarDemandas, obterHistoricoDemanda } from '../controllers/demandaController.js';

const router = Router();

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
 *               fotoUrl:
 *                 type: string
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
 *     summary: Lista todas as demandas de um cidadão (por CPF ou UUID), com paginação
 *     tags: [Demandas]
 *     parameters:
 *       - in: query
 *         name: cpf
 *         schema:
 *           type: string
 *         description: CPF do cidadão (opcional se UUID for enviado)
 *       - in: query
 *         name: uuid
 *         schema:
 *           type: string
 *         description: UUID do cidadão (opcional se CPF for enviado)
 *       - in: query
 *         name: ultimoId
 *         schema:
 *           type: string
 *         description: ID do último documento da página anterior
 *       - in: query
 *         name: limite
 *         schema:
 *           type: integer
 *         description: Itens por página (padrão 20)
 *     responses:
 *       200:
 *         description: Lista de demandas
 *       400:
 *         description: CPF ou UUID não informado
 */
router.get('/cidadao', listarDemandas);

/**
 * @swagger
 * /api/demandas/{protocolo}:
 *   get:
 *     summary: Busca uma demanda específica por protocolo e identificação do cidadão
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
 *         schema:
 *           type: string
 *         description: CPF do solicitante (opcional se UUID for enviado)
 *       - in: query
 *         name: uuid
 *         schema:
 *           type: string
 *         description: UUID do solicitante (opcional se CPF for enviado)
 *     responses:
 *       200:
 *         description: Demanda encontrada
 *       404:
 *         description: Demanda não encontrada
 */
router.get('/:protocolo', buscarDemanda);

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
 *         schema:
 *           type: string
 *         description: CPF do solicitante (opcional se UUID for enviado)
 *       - in: query
 *         name: uuid
 *         schema:
 *           type: string
 *         description: UUID do solicitante (opcional se CPF for enviado)
 *     responses:
 *       200:
 *         description: Lista de entradas do histórico
 *       404:
 *         description: Demanda não encontrada
 */
router.get('/:id/historico', obterHistoricoDemanda);

export default router;