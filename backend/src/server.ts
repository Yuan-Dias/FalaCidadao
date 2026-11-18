// src/server.ts
import { app } from './app.js';
import { iniciarRotinaLimpezaUploads } from './services/storageService.js';
import logger from './utils/logger.js';

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    logger.info(`Servidor rodando na porta ${PORT}`);
    // Ativação da rotina periódica de expurgo de uploads órfãos (NC-06)
    iniciarRotinaLimpezaUploads();
});
