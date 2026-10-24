import { Router } from 'express';
import { listarPostagens, obterPostagemPorId } from '../controllers/postagemController.js';

/**
 * @swagger
 * tags:
 *   name: Postagens
 *   description: Avisos e publicações da prefeitura
 */
const router = Router();

/**
 * @swagger
 * /api/postagens:
 *   get:
 *     summary: Lista as últimas postagens (público, paginado)
 *     tags: [Postagens]
 *     parameters:
 *       - in: query
 *         name: limite
 *         schema:
 *           type: integer
 *         description: Número máximo de postagens (padrão 20)
 *       - in: query
 *         name: ultimoId
 *         schema:
 *           type: string
 *         description: ID do último item da página anterior
 *     responses:
 *       200:
 *         description: Lista de postagens com paginação
 */
router.get('/', listarPostagens);

/**
 * @swagger
 * /api/postagens/{id}:
 *   get:
 *     summary: Obtém os detalhes de uma postagem específica
 *     tags: [Postagens]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: ID da postagem
 *     responses:
 *       200:
 *         description: Dados detalhados da postagem
 *       404:
 *         description: Postagem não encontrada
 */
router.get('/:id', obterPostagemPorId);

export default router;
