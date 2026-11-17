import { Router } from 'express';
import { fazerUploadFoto } from '../controllers/uploadController.js';
import { limitadorIp } from '../middleware/rateLimiter.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Upload
 *   description: Upload de anexos e imagens para manifestações
 */

/**
 * @swagger
 * /api/upload:
 *   post:
 *     summary: Realiza o upload de uma imagem (JPG, PNG, WEBP até 10MB)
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
 *         description: Upload realizado com sucesso
 *       400:
 *         description: Arquivo inválido ou formato incompatível
 *       429:
 *         description: Limite de requisições atingido
 */
router.post('/', limitadorIp, fazerUploadFoto);

export default router;
