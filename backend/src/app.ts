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
import { swaggerSpec } from './swagger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { securityHeaders } from './middlewares/securityHeaders.js';

dotenv.config({ quiet: true });

/**
 * Configura trust proxy de forma condicional e segura.
 * - Na Vercel (process.env.VERCEL): ativa confiança no proxy de borda (hop 1) para leitura de X-Forwarded-For sanitizado.
 * - Fora da Vercel: desativado por padrão (false) para impedir IP spoofing local contra o rate limiter.
 * - Suporta configuração explícita e documentada via variável TRUST_PROXY (ex.: Nginx ou Cloudflare próprio).
 */
export function configurarTrustProxy(aplicacao: express.Application): void {
    if (process.env.VERCEL) {
        aplicacao.set('trust proxy', 1);
    } else if (process.env.TRUST_PROXY) {
        const tp = process.env.TRUST_PROXY.trim();
        if (tp === 'true') {
            aplicacao.set('trust proxy', true);
        } else if (tp === 'false') {
            aplicacao.set('trust proxy', false);
        } else if (!isNaN(Number(tp))) {
            aplicacao.set('trust proxy', Number(tp));
        } else {
            aplicacao.set('trust proxy', tp);
        }
    } else {
        aplicacao.set('trust proxy', false);
    }
}

const app = express();

// Configuração segura de proxy reverso
configurarTrustProxy(app);

// Hardening de segurança
app.disable('x-powered-by');
app.use(securityHeaders);

// Configuração estrita de CORS com suporte a múltiplas origens e limpeza de trailing slashes
const origensPadrao = [
    'http://localhost:5173', // cidadão local
    'http://127.0.0.1:5173',
    'http://localhost:5174', // painel da prefeitura local
    'http://127.0.0.1:5174',
    'http://localhost:3000',
];

const envOrigens = (process.env.ALLOWED_ORIGINS || process.env.CORS_ORIGIN)
    ?.split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

const origensPermitidas = envOrigens && envOrigens.length > 0
    ? [...new Set([...origensPadrao, ...envOrigens])]
    : origensPadrao;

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
app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));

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

// Middleware de erro
app.use(errorHandler);

export { app };
export default app;
