import type {Request, Response} from 'express';
import express from 'express';

import cors from 'cors';
import dotenv from 'dotenv';
import demandaRoutes from './routes/demandaRoutes.js';

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

// Rota base de teste
app.get('/', (req: Request, res: Response) => {
    res.send('API Fala Cidadão (TypeScript) está online!');
});

app.use('/api/demandas', demandaRoutes);

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Servidor rodando na porta ${PORT}`);
});