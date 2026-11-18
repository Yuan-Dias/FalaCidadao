import { Router, type Request, type Response, type NextFunction } from 'express';
import { geocodificarCoordenadas } from '../services/geocodificacaoService.js';
import { limitadorIp } from '../middleware/rateLimiter.js';
import { AppError } from '../utils/AppError.js';
import { ERROS } from '@falacidadao/shared';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Geolocalização
 *   description: Geocodificação reversa oficial com controle de taxa, cache e emissão de evidência temporária
 */

/**
 * @swagger
 * /api/geocodificacao/reversa:
 *   post:
 *     summary: Converte latitude e longitude em endereço oficial e emite evidência temporária (geoToken)
 *     tags: [Geolocalização]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - latitude
 *               - longitude
 *             properties:
 *               latitude:
 *                 type: number
 *               longitude:
 *                 type: number
 *     responses:
 *       200:
 *         description: Endereço obtido com sucesso e geoToken emitido
 *       400:
 *         description: Coordenadas inválidas ou endereço não encontrado
 */
router.post('/reversa', limitadorIp, async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
        const { latitude, longitude } = req.body;

        if (typeof latitude !== 'number' || typeof longitude !== 'number' || Number.isNaN(latitude) || Number.isNaN(longitude)) {
            throw new AppError(ERROS.E_COORDENADAS_OBRIGATORIAS.mensagem, 400, ERROS.E_COORDENADAS_OBRIGATORIAS.codigo);
        }

        const resultado = await geocodificarCoordenadas(latitude, longitude);

        res.status(200).json({
            sucesso: true,
            endereco: resultado.endereco,
            detalhes: resultado.detalhes,
            geoToken: resultado.geoToken,
        });
    } catch (error) {
        next(error);
    }
});

export default router;
