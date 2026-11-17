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

dotenv.config({ quiet: true });

const app = express();

// Middlewares globais
app.use(cors());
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