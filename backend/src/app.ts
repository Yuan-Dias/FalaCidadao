// src/app.ts
import type { Request, Response } from 'express';
import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import swaggerUi from 'swagger-ui-express';

import path from 'node:path';
import uploadRoutes from './routes/uploadRoutes.js';
import demandaRoutes from './routes/demandaRoutes.js';
import authRoutes from './routes/authRoutes.js';
import adminRoutes from './routes/adminRoutes.js';
import postagemRoutes from './routes/postagemRoutes.js';
import cidadaoRoutes from './routes/cidadaoRoutes.js';
import cidadaoDemandaRoutes from './routes/cidadaoDemandaRoutes.js';
import geocodificacaoRoutes from './routes/geocodificacaoRoutes.js';
import { servirFotoControlada } from './controllers/uploadController.js';
import { swaggerSpec } from './swagger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { securityHeaders } from './middlewares/securityHeaders.js';
import { AppError } from './utils/AppError.js';
import logger from './utils/logger.js';

dotenv.config({ quiet: true });

const app = express();

// Hardening de segurança
app.disable('x-powered-by');
app.use(securityHeaders);

/**
 * Obtém a lista autorizada de origens para CORS.
 * Em desenvolvimento/emulador, permite a origem específica configurada em ALLOWED_ORIGINS ou TUNNEL_ORIGIN.
 * Em produção, aceita estritamente o que foi configurado em ALLOWED_ORIGINS.
 */
export const obterOrigensPermitidas = (): string[] => {
    const origensPadrao = ['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173'];
    const configuradas = process.env.ALLOWED_ORIGINS
        ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim()).filter(Boolean)
        : origensPadrao;

    const origens = [...configuradas];

    // Se estiver em ambiente de desenvolvimento/emulador e houver uma origem de túnel específica configurada
    if (process.env.NODE_ENV !== 'production' && process.env.TUNNEL_ORIGIN) {
        const tunnelOrigin = process.env.TUNNEL_ORIGIN.trim().replace(/\/+$/, '');
        if (tunnelOrigin && !origens.includes(tunnelOrigin)) {
            origens.push(tunnelOrigin);
        }
    }

    return Array.from(new Set(origens));
};

// Configuração estrita de CORS com rejeição controlada em 403 Forbidden
app.use(
    cors({
        origin: (origin, callback) => {
            const origensPermitidas = obterOrigensPermitidas();
            if (!origin || origensPermitidas.includes(origin)) {
                callback(null, true);
            } else {
                logger.warn(`[CORS] Requisição bloqueada para origem não autorizada: '${origin}'. Origens permitidas: ${origensPermitidas.join(', ')}`);
                callback(new AppError('Origem não permitida por CORS.', 403, 'E_ORIGEM_NAO_PERMITIDA'));
            }
        },
        credentials: true,
    })
);

app.use(express.json());
// Servimento seguro e controlado de fotos com cabeçalhos anti-XSS
app.get('/uploads/:nomeArquivo', servirFotoControlada);

// Documentação Swagger
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Rota de teste
app.get('/', (req: Request, res: Response) => {
    res.send('API Fala Cidadão (TypeScript) está online!');
});

// Rotas da aplicação
app.use('/api/demandas', demandaRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/postagens', postagemRoutes);
app.use('/api/cidadaos', cidadaoRoutes);
app.use('/api/cidadao/demandas', cidadaoDemandaRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/geocodificacao', geocodificacaoRoutes);

// Middleware de erro
app.use(errorHandler);

export { app };
