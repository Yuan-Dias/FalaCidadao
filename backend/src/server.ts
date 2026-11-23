// src/server.ts
import { app } from './app.js';
import { classificadorSetorService } from './services/classificadorSetorService.js';
import { classificadorWorker } from './services/classificadorWorker.js';
import { validarConfiguracaoProducao } from './config/supabase.js';
import logger from './utils/logger.js';

const PORT = process.env.PORT || 3000;

async function iniciarServidor() {
    // 1. Validação estrita de infraestrutura em produção antes de abrir portas (Fail-Fast)
    const validacaoSupabase = validarConfiguracaoProducao();
    if (!validacaoSupabase.valido) {
        logger.error(`[FATAL BOOT] Falha na validação de inicialização do Supabase Storage: ${validacaoSupabase.motivo}`);
        throw new Error(`Inicialização abortada em produção: ${validacaoSupabase.motivo}`);
    }

    // Warm-up controlado do classificador inteligente
    try {
        await classificadorSetorService.inicializar();
    } catch (err: any) {
        logger.warn('Classificador de IA não pôde ser pré-carregado no boot (o servidor iniciará em modo contingência):', err?.message || err);
    }

    app.listen(PORT, () => {
        logger.info(`Servidor Fala Cidadão rodando na porta ${PORT}`);

        // Rotina assíncrona de recuperação de demandas pendentes após subida do servidor
        if (classificadorSetorService.isDisponivel()) {
            classificadorWorker.recuperarDemandasPendentes().catch((err) => {
                logger.warn('Aviso: erro na varredura de recuperação pós-inicialização:', err?.message || err);
            });
            classificadorWorker.iniciarDrenagemPeriodica();
        }
    });
}

iniciarServidor().catch((err) => {
    logger.error('Erro fatal ao iniciar servidor:', err);
    process.exit(1);
});
