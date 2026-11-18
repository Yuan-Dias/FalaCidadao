import { Router } from 'express';
import { fazerUploadFoto, servirFotoControlada } from '../controllers/uploadController.js';
import { limitadorIp } from '../middleware/rateLimiter.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Upload
 *   description: Upload e entrega segura de fotografias para manifestações
 */

/**
 * @swagger
 * /api/upload:
 *   post:
 *     summary: Realiza o upload seguro de uma fotografia (com validação binária de Magic Bytes e reprocessamento Sharp)
 *     tags: [Upload]
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required:
 *               - foto
 *             properties:
 *               foto:
 *                 type: string
 *                 format: binary
 *     responses:
 *       201:
 *         description: Upload realizado e token temporário emitido
 *       400:
 *         description: Arquivo inválido ou malicioso
 *       429:
 *         description: Limite de requisições atingido
 */
router.post('/', limitadorIp, fazerUploadFoto);

/**
 * @swagger
 * /api/upload/foto/{nomeArquivo}:
 *   get:
 *     summary: Entrega segura e isolada de fotografia com cabeçalhos anti-XSS
 *     tags: [Upload]
 */
router.get('/foto/:nomeArquivo', servirFotoControlada);

export default router;
