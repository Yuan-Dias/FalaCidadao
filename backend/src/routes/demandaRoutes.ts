import { Router, type Request, type Response, type NextFunction } from 'express';
import { criarDemanda, buscarDemanda, listarDemandas, obterHistoricoDemanda } from '../controllers/demandaController.js';
import { idempotencyGuard } from '../middleware/idempotencyGuard.js';
import { limitadorIp } from '../middleware/rateLimiter.js';
import logger from '../utils/logger.js';

const router = Router();

const deprecationMiddleware = (req: Request, res: Response, next: NextFunction): void => {
    res.setHeader('Deprecation', 'true');
    res.setHeader('Sunset', 'Wed, 31 Dec 2026 23:59:59 GMT');
    res.setHeader('Link', '</api/cidadao/demandas/consulta>; rel="successor-version"');
    logger.warn(`[DEPRECATED] Rota legada ${req.method} ${req.originalUrl} acessada. Recomenda-se migrar para POST /api/cidadao/demandas/consulta.`);
    next();
};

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
 *     parameters:
 *       - in: header
 *         name: Idempotency-Key
 *         schema:
 *           type: string
 *         description: Chave única de idempotência (UUIDv4)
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
 *               descricao:
 *                 type: string
 *               endereco:
 *                 type: string
 *               origem_endereco:
 *                 type: string
 *                 enum: [manual, geocodificacao]
 *               bairro:
 *                 type: string
 *                 maxLength: 80
 *                 description: Bairro vindo da geocodificação (opcional)
 *               fotoUrl:
 *                 type: string
 *               latitude:
 *                 type: number
 *               longitude:
 *                 type: number
 *               accuracy:
 *                 type: number
 *     responses:
 *       201:
 *         description: Demanda criada com sucesso
 *       400:
 *         description: Dados inválidos
 *       409:
 *         description: Conflito de idempotência
 */
router.post('/', limitadorIp, idempotencyGuard, criarDemanda);

/**
 * @swagger
 * /api/demandas/cidadao:
 *   get:
 *     summary: Lista todas as demandas de um cidadão (legado)
 *     deprecated: true
 *     tags: [Demandas]
 */
router.get('/cidadao', deprecationMiddleware, listarDemandas);

/**
 * @swagger
 * /api/demandas/{protocolo}:
 *   get:
 *     summary: Busca uma demanda específica por protocolo (legado)
 *     deprecated: true
 *     tags: [Demandas]
 */
router.get('/:protocolo', deprecationMiddleware, buscarDemanda);

/**
 * @swagger
 * /api/demandas/{id}/historico:
 *   get:
 *     summary: Obtém o histórico de atualizações de uma demanda (legado)
 *     deprecated: true
 *     tags: [Demandas]
 */
router.get('/:id/historico', deprecationMiddleware, obterHistoricoDemanda);

export default router;
