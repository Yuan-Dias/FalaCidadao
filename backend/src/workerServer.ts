import logger from './utils/logger.js';
import { db } from './config/firebase.js';
import { classificadorSetorService } from './services/classificadorSetorService.js';
import { classificadorWorker } from './services/classificadorWorker.js';
import { CLASSIFICADOR_CONFIG } from './config/classificadorConfig.js';

let isShuttingDown = false;
let shutdownPromise: Promise<{ concluiuSemTimeout: boolean; exitCode: number }> | null = null;

const TIMEOUT_GRACEFUL_SHUTDOWN_MS = 15000;

/**
 * Reseta o estado interno de encerramento exclusivamente para suites de teste automatizadas.
 */
export function resetarEstadoShutdownParaTestes(): void {
    isShuttingDown = false;
    shutdownPromise = null;
}

/**
 * Função de encerramento gracioso ativada por sinais do SO (SIGINT, SIGTERM).
 * 1. Sinaliza parada e bloqueia novas coletas.
 * 2. Esvazia a fila de tarefas em memória (as demandas permanecem seguras como PENDENTE no Firestore).
 * 3. Aguarda inferências e gravações no Firestore atualmente em andamento.
 * 4. Finaliza o processo: exit(0) em caso de conclusão normal; exit(1) se timeout atingido ou erro.
 */
export async function executarGracefulShutdown(
    signal: string,
    exitProcess: boolean = true,
    timeoutMs: number = TIMEOUT_GRACEFUL_SHUTDOWN_MS
): Promise<{ concluiuSemTimeout: boolean; exitCode: number }> {
    if (isShuttingDown) {
        logger.warn(`[WORKER] Sinal ${signal} recebido enquanto encerramento já estava em andamento. Ignorando.`);
        return shutdownPromise || Promise.resolve({ concluiuSemTimeout: false, exitCode: 1 });
    }

    isShuttingDown = true;
    logger.info(`[WORKER] Sinal ${signal} recebido. Iniciando encerramento gracioso (timeout: ${timeoutMs}ms)...`);

    shutdownPromise = (async () => {
        try {
            // 1. Coloca o worker em modo de encerramento e descarta fila em memória
            classificadorWorker.iniciarEncerramento();

            // 2. Aguarda inferências e gravações pendentes
            const concluiuSemTimeout = await classificadorWorker.aguardarConclusao(timeoutMs);

            if (concluiuSemTimeout) {
                logger.info('[WORKER] Todas as inferências e gravações em andamento foram concluídas com sucesso.');
                logger.info('[WORKER] Encerramento gracioso finalizado normalmente (exit code 0).');
                if (exitProcess) {
                    process.exit(0);
                }
                return { concluiuSemTimeout: true, exitCode: 0 };
            } else {
                logger.warn(
                    `[WORKER] Prazo de encerramento (${timeoutMs}ms) atingido com operações ativas pendentes. ` +
                    'Eventuais tarefas não finalizadas terão seus leases expirados em 5 minutos e serão recuperadas pelo próximo ciclo.'
                );
                logger.warn('[WORKER] Encerramento forçado por timeout (exit code 1).');
                if (exitProcess) {
                    process.exit(1);
                }
                return { concluiuSemTimeout: false, exitCode: 1 };
            }
        } catch (err) {
            logger.error('[WORKER] Erro durante o encerramento gracioso:', err);
            if (exitProcess) {
                process.exit(1);
            }
            return { concluiuSemTimeout: false, exitCode: 1 };
        }
    })();

    return shutdownPromise;
}

/**
 * Ponto de entrada do Worker Independente do Fala Cidadão.
 */
export async function iniciarWorker(): Promise<void> {
    logger.info('===============================================================');
    logger.info('  FALA CIDADÃO — WORKER DE CLASSIFICAÇÃO SEMÂNTICA (MINILM/ONNX)  ');
    logger.info('  Modo: Firestore Direto (Processo Independente sem Servidor HTTP)  ');
    logger.info('===============================================================');

    // 1. Confirma inicialização do Firestore
    if (!db) {
        throw new Error('Falha fatal: Instância do Firestore não pôde ser inicializada.');
    }
    logger.info('[WORKER] Conexão com Cloud Firestore estabelecida com sucesso.');

    // 2. Pré-aquecimento do modelo ONNX INT8 e catálogo de setores
    logger.info('[WORKER] Carregando modelo MiniLM/ONNX e vetorizando catálogo de setores...');
    const inicioModelo = Date.now();
    await classificadorSetorService.inicializar();
    const duracaoModelo = Date.now() - inicioModelo;
    logger.info(`[WORKER] Modelo carregado com sucesso em ${duracaoModelo}ms. Sessão ONNX pronta.`);

    // 3. Recuperação de pendências acumuladas enquanto o processo esteve offline
    logger.info('[WORKER] Verificando demandas pendentes acumuladas no Firestore...');
    const demandasRecuperadas = await classificadorWorker.recuperarDemandasPendentes();
    logger.info(`[WORKER] Recuperação inicial concluída: ${demandasRecuperadas} demanda(s) recuperada(s).`);

    // 4. Inicia drenagem periódica contínua
    const intervaloMs = CLASSIFICADOR_CONFIG.INTERVALO_DRENAGEM_MS;
    classificadorWorker.iniciarDrenagemPeriodica(intervaloMs);
    logger.info(`[WORKER] Drenagem periódica ativa a cada ${intervaloMs / 1000}s. Worker aguardando novas demandas...`);

    // 5. Registro de sinais do SO para encerramento gracioso
    process.on('SIGINT', () => {
        executarGracefulShutdown('SIGINT', true).catch(() => {});
    });

    process.on('SIGTERM', () => {
        executarGracefulShutdown('SIGTERM', true).catch(() => {});
    });
}

// Executa o bootstrap caso este arquivo seja o módulo principal invocado diretamente
const isMainModule = process.argv[1] && (
    process.argv[1].endsWith('workerServer.js') ||
    process.argv[1].endsWith('workerServer.ts')
);

if (isMainModule) {
    iniciarWorker().catch((err) => {
        logger.error('[WORKER] Falha fatal no bootstrap do worker:', err);
        process.exit(1);
    });
}
