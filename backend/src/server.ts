// src/server.ts
import { app } from './app.js';
import { iniciarRotinaLimpezaUploads } from './services/storageService.js';
import { verificarConexaoFirebase } from './config/firebase.js';
import logger from './utils/logger.js';

const PORT = process.env.PORT || 3000;

async function iniciarServidor() {
    await verificarConexaoFirebase();
    app.listen(PORT, () => {
        logger.info(`Servidor rodando na porta ${PORT}`);
        // Ativação da rotina periódica de expurgo de uploads órfãos (NC-06)
        iniciarRotinaLimpezaUploads();
    });
}

iniciarServidor().catch((err) => {
    logger.error('Falha crítica na inicialização do servidor:', err);
    process.exit(1);
});
