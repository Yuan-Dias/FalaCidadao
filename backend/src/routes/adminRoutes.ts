import { Router } from 'express';
import { authMiddleware } from '../middleware/authMiddleware.js';
import {
    listarDemandas,
    obterDemanda,
    obterHistoricoDemandaAdmin,
    editarDemanda
} from '../controllers/adminDemandaController.js';
import { dashboard, obterPerfil, alterarSenha } from '../controllers/adminController.js';
import { atualizarPostagem, criarPostagem, listarPostagensAdmin, enviarFotoPostagem } from "../controllers/postagemController.js";
import { limitadorIp } from "../middleware/rateLimiter.js";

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
 *     parameters:
 *       - in: query
 *         name: setor
 *         schema:
 *           type: string
 *         description: Filtrar por setor (apenas para gestores)
 *       - in: query
 *         name: bairro
 *         schema:
 *           type: string
 *         description: Filtrar por bairro (exato, como gravado na demanda)
 *       - in: query
 *         name: dataInicio
 *         schema:
 *           type: string
 *           format: date
 *         description: Data inicial do período
 *       - in: query
 *         name: dataFim
 *         schema:
 *           type: string
 *           format: date
 *         description: Data final do período
 *     responses:
 *       200:
 *         description: "Contagens em dados: total, pendentes, emAnalise, emAndamento, resolvidas, canceladas e porSetor ({ setor: quantidade }; secretaria recebe só o próprio setor)"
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
 *         description: Dados do perfil (uid, nome, email, setor, tipo)
 *       401:
 *         description: Token ausente ou inválido
 *       403:
 *         description: Usuário sem cadastro administrativo, tipo inválido ou secretaria sem setor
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
 *         description: Senha alterada; retorna nova sessão (o refreshToken anterior é invalidado pelo Firebase)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               required: [sucesso, mensagem, token, refreshToken, expiresIn]
 *               properties:
 *                 sucesso:
 *                   type: boolean
 *                 mensagem:
 *                   type: string
 *                 token:
 *                   type: string
 *                 refreshToken:
 *                   type: string
 *                 expiresIn:
 *                   type: number
 *       400:
 *         description: Campos ausentes/inválidos, senha atual incorreta ou nova senha fraca
 *       401:
 *         description: Token ausente ou inválido
 *       429:
 *         description: Muitas tentativas no provedor
 *       502:
 *         description: Falha do provedor ao alterar a senha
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
 *         description: Filtrar por status (ex. Pendente, Em andamento, Resolvida)
 *       - in: query
 *         name: setor
 *         schema:
 *           type: string
 *         description: Filtrar por setor
 *       - in: query
 *         name: bairro
 *         schema:
 *           type: string
 *         description: Filtrar por bairro (exato, como gravado na demanda)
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
 * /api/admin/demandas/{id}/historico:
 *   get:
 *     summary: Obtém a linha do tempo e histórico de atualizações de uma demanda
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
 *     responses:
 *       200:
 *         description: Lista cronológica de atualizações da demanda
 *       404:
 *         description: Demanda não encontrada
 */
router.get('/demandas/:id/historico', obterHistoricoDemandaAdmin);

/**
 * @swagger
 * /api/admin/demandas/{id}:
 *   get:
 *     summary: Obtém os detalhes completos de uma demanda específica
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
 *     responses:
 *       200:
 *         description: Dados detalhados da demanda
 *       404:
 *         description: Demanda não encontrada
 */
router.get('/demandas/:id', obterDemanda);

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
 *                 description: Novo status (Pendente, Em andamento/Em execução, Resolvida/Resolvido)
 *               setor:
 *                 type: string
 *                 description: Setor responsável
 *               descricao:
 *                 type: string
 *                 description: Descrição ajustada
 *     responses:
 *       200:
 *         description: Demanda atualizada com registro em histórico
 *       400:
 *         description: Nenhum campo informado ou dados inválidos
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
 *             description: "titulo até 150 e conteudo até 5000 caracteres"
 *             properties:
 *               titulo:
 *                 type: string
 *               conteudo:
 *                 type: string
 *               protocolo:
 *                 type: string
 *                 description: "Protocolo relacionado (opcional, 10 dígitos e precisa existir; vazio ou null = aviso geral)"
 *     responses:
 *       201:
 *         description: Postagem criada
 */
router.post('/postagens', criarPostagem);

/**
 * @swagger
 * /api/admin/postagens/foto:
 *   post:
 *     summary: Envia a foto de uma postagem (Supabase Storage, pasta postagens/)
 *     tags: [Administração]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             properties:
 *               foto:
 *                 type: string
 *                 format: binary
 *                 description: JPG, PNG ou WEBP até 10MB
 *     responses:
 *       201:
 *         description: "foto (caminho a enviar no POST/PUT da postagem) e previewUrl (link assinado temporário)"
 *       400:
 *         description: Arquivo ausente, grande demais ou formato não aceito
 */
router.post('/postagens/foto', limitadorIp, enviarFotoPostagem);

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
