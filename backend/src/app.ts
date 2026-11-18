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

dotenv.config({ quiet: true });

const app = express();

// Hardening de segurança
app.disable('x-powered-by');
app.use(securityHeaders);

// Configuração estrita de CORS
const origensPermitidas = process.env.ALLOWED_ORIGINS
    ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
    : ['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173'];

app.use(
    cors({
        origin: (origin, callback) => {
            if (!origin || origensPermitidas.includes(origin)) {
                callback(null, true);
            } else {
                callback(new Error('Origem não permitida por CORS'));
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
