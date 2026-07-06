import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import { listarDemandas, editarDemanda } from '../controllers/adminDemandaController.js';
import { dashboard, obterPerfil, alterarSenha } from '../controllers/adminController.js';
import { atualizarPostagem, criarPostagem, listarPostagensAdmin } from "../controllers/postagemController.js";

const router = Router();

router.use(authMiddleware);

// --- Swagger tags e security ---
/**
 * @swagger
 * tags:
 *   name: Administração
 *   description: Painel administrativo (restrito)
 *
 * components:
 *   securitySchemes:
 *     bearerAuth:
 *       type: http
 *       scheme: bearer
 *       bearerFormat: JWT
 *
 * security:
 *   - bearerAuth: []
 */

/**
 * @swagger
 * /api/admin/dashboard:
 *   get:
 *     summary: Dados consolidados para o dashboard do gestor
 *     tags: [Administração]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Objeto com contagens (total, pendentes, em análise, etc.)
 */
router.get('/dashboard', dashboard);

/**
 * @swagger
 * /api/admin/perfil:
 *   get:
 *     summary: Retorna os dados do administrador logado
 *     tags: [Administração]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Dados do perfil (nome, email, setor, tipo)
 */
router.get('/perfil', obterPerfil);

/**
 * @swagger
 * /api/admin/perfil/senha:
 *   put:
 *     summary: Altera a senha do administrador
 *     tags: [Administração]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [senhaAtual, novaSenha]
 *             properties:
 *               senhaAtual:
 *                 type: string
 *               novaSenha:
 *                 type: string
 *     responses:
 *       200:
 *         description: Senha alterada com sucesso
 *       400:
 *         description: Dados inválidos
 */
router.put('/perfil/senha', alterarSenha);

// --- Demandas ---
/**
 * @swagger
 * /api/admin/demandas:
 *   get:
 *     summary: Lista todas as demandas (com filtros opcionais e paginação)
 *     tags: [Administração]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: status
 *         schema:
 *           type: string
 *         description: Filtrar por status
 *       - in: query
 *         name: setor
 *         schema:
 *           type: string
 *         description: Filtrar por setor
 *       - in: query
 *         name: dataInicio
 *         schema:
 *           type: string
 *           format: date
 *       - in: query
 *         name: dataFim
 *         schema:
 *           type: string
 *           format: date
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
 *         description: Lista paginada de demandas (sem CPF)
 */
router.get('/demandas', listarDemandas);

/**
 * @swagger
 * /api/admin/demandas/{id}:
 *   patch:
 *     summary: Atualiza uma demanda (status, setor, descrição)
 *     tags: [Administração]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: ID do documento da demanda
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               status:
 *                 type: string
 *               setor:
 *                 type: string
 *               descricao:
 *                 type: string
 *     responses:
 *       200:
 *         description: Demanda atualizada
 *       404:
 *         description: Demanda não encontrada
 */
router.patch('/demandas/:id', editarDemanda);

// --- Postagens ---
/**
 * @swagger
 * /api/admin/postagens:
 *   get:
 *     summary: Lista todas as postagens (admin, paginado)
 *     tags: [Administração]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: ultimoId
 *         schema:
 *           type: string
 *         description: ID do último item da página anterior
 *       - in: query
 *         name: limite
 *         schema:
 *           type: integer
 *         description: Itens por página (padrão 20)
 *     responses:
 *       200:
 *         description: Lista paginada de postagens
 */
router.get('/postagens', listarPostagensAdmin);

/**
 * @swagger
 * /api/admin/postagens:
 *   post:
 *     summary: Cria uma nova postagem (admin)
 *     tags: [Administração]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [titulo, conteudo]
 *             properties:
 *               titulo:
 *                 type: string
 *               conteudo:
 *                 type: string
 *               protocolo:
 *                 type: string
 *                 description: Protocolo relacionado (opcional)
 *     responses:
 *       201:
 *         description: Postagem criada
 */
router.post('/postagens', criarPostagem);

/**
 * @swagger
 * /api/admin/postagens/{id}:
 *   put:
 *     summary: Atualiza uma postagem existente
 *     tags: [Administração]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 *         description: ID da postagem
 *     requestBody:
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               titulo:
 *                 type: string
 *               conteudo:
 *                 type: string
 *               protocolo:
 *                 type: string
 *     responses:
 *       200:
 *         description: Postagem atualizada
 */
router.put('/postagens/:id', atualizarPostagem);

export default router;