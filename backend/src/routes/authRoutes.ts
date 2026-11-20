import { Router } from 'express';
import { login, recuperarSenha, renovarSessao } from '../controllers/authController.js';
import { limitadorIp } from '../middleware/rateLimiter.js';

const router = Router();

/**
 * @swagger
 * tags:
 *   name: Autenticação
 *   description: Login, renovação de sessão e recuperação de senha de administradores
 */

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Autentica um usuário administrativo
 *     tags: [Autenticação]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *               - senha
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *               senha:
 *                 type: string
 *                 format: password
 *     responses:
 *       200:
 *         description: Login bem-sucedido, retorna credenciais de sessão
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [sucesso, token, refreshToken, expiresIn]
 *               properties:
 *                 sucesso:
 *                   type: boolean
 *                 token:
 *                   type: string
 *                 refreshToken:
 *                   type: string
 *                   description: Credencial sensível de renovação
 *                 expiresIn:
 *                   type: number
 *                   description: Validade do token em segundos
 *       400:
 *         description: E-mail ou senha ausentes
 *       401:
 *         description: Credenciais inválidas
 *       429:
 *         description: Limite de tentativas por IP (30/min) ou conta bloqueada temporariamente pelo provedor
 *       500:
 *         description: Configuração ausente ou falha interna
 *       502:
 *         description: Credenciais de sessão incompletas ou inválidas na resposta do provedor
 */
router.post('/login', limitadorIp, login);

/**
 * @swagger
 * /api/auth/renovar:
 *   post:
 *     summary: Renova o token usando a credencial de renovação do Firebase
 *     tags: [Autenticação]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [refreshToken]
 *             properties:
 *               refreshToken:
 *                 type: string
 *                 description: Credencial sensível; não registrar em logs
 *     responses:
 *       200:
 *         description: Sessão renovada
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [sucesso, token, refreshToken, expiresIn]
 *               properties:
 *                 sucesso:
 *                   type: boolean
 *                 token:
 *                   type: string
 *                 refreshToken:
 *                   type: string
 *                 expiresIn:
 *                   type: number
 *                   description: Validade do token em segundos
 *       400:
 *         description: Credencial ausente ou com tipo inválido
 *       401:
 *         description: Credencial recusada; novo login necessário
 *       429:
 *         description: Limite de tentativas do provedor
 *       500:
 *         description: Configuração ausente
 *       502:
 *         description: Resposta inesperada do provedor
 *       503:
 *         description: Provedor indisponível ou tempo esgotado
 */
router.post('/renovar', renovarSessao);

/**
 * @swagger
 * /api/auth/recuperar-senha:
 *   post:
 *     summary: Solicita link/código para redefinição de senha
 *     tags: [Autenticação]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required:
 *               - email
 *             properties:
 *               email:
 *                 type: string
 *                 format: email
 *     responses:
 *       200:
 *         description: Instruções enviadas (resposta genérica para prevenir enumeração)
 *       400:
 *         description: E-mail inválido ou não informado
 *       429:
 *         description: Limite de tentativas por IP (30/min) ou do provedor
 */
router.post('/recuperar-senha', limitadorIp, recuperarSenha);

export default router;
