import { Router } from 'express';
import { listarPostagens } from '../controllers/postagemController.js';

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
 *     summary: Lista as últimas postagens (público)
 *     tags: [Postagens]
 *     parameters:
 *       - in: query
 *         name: limite
 *         schema:
 *           type: integer
 *         description: Número máximo de postagens (padrão 20)
 *     responses:
 *       200:
 *         description: Lista de postagens
 */
router.get('/', listarPostagens);

export default router;