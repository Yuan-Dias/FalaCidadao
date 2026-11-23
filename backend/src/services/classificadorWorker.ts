import { classificadorSetorService } from './classificadorSetorService.js';
import {
    reivindicarDemandaParaClassificacao,
    finalizarClassificacaoDemanda,
    buscarDemandasPendentesPaginadas,
    type ReivindicacaoDemandaResultado
} from '../repositories/demandaRepository.js';
import { salvarRegistroFeedback } from '../repositories/classificacaoFeedbackRepository.js';
import {
    StatusProcessamentoClassificacao,
    StatusRevisaoClassificacao,
    type SugestaoClassificacao
} from '@falacidadao/shared';
import { CLASSIFICADOR_CONFIG } from '../config/classificadorConfig.js';
import logger from '../utils/logger.js';
import { AppError } from '../utils/AppError.js';

export interface TarefaClassificacao {
    demandaId: string;
    descricao: string;
    protocolo: string;
    setorDefinitivo: string | null;
    tentativaAtual: number;
}

export class ClassificadorWorker {
    private demandasEmProcessamento = new Set<string>();
    private filaTarefas: TarefaClassificacao[] = [];
    private concorrenciaAtiva = 0;
    private emDrenagem = false;
    private emEncerramento = false;
    private timerDrenagem: NodeJS.Timeout | null = null;

    /**
     * Retorna se o worker está em processo de encerramento gracioso.
     */
    public get emShutdown(): boolean {
        return this.emEncerramento;
    }

    /**
     * Retorna a quantidade de tarefas aguardando slot na fila em memória.
     */
    public get tamanhoFila(): number {
        return this.filaTarefas.length;
    }

    /**
     * Retorna a quantidade de inferências executando simultaneamente no momento.
     */
    public get inferenciasAtivas(): number {
        return this.concorrenciaAtiva;
    }

    /**
     * RISCO-03: Enfileiramento com backpressure controlado.
     * Se a fila em memória atingir o teto (MAX_FILA_MEMORIA), a demanda permanece
     * salva no Firestore como PENDENTE e será drenada pela rotina periódica.
     * O cidadão NUNCA é bloqueado e seu cadastro SEMPRE é concluído normalmente.
     */
    public enfileirarClassificacao(
        demandaId: string,
        descricao: string,
        protocolo: string,
        setorDefinitivo: string | null,
        tentativaAtual: number = 0
    ): void {
        if (!demandaId) return;

        // Se o worker estiver em processo de encerramento, rejeita novas tarefas em memória
        if (this.emEncerramento) {
            logger.info(
                `[SHUTDOWN] Demanda ${demandaId} não enfileirada (worker em encerramento). Permanece segura no Firestore como PENDENTE.`
            );
            return;
        }

        // Idempotência local: se já estiver em processamento ou na fila, ignora duplicação imediata
        if (this.demandasEmProcessamento.has(demandaId)) {
            logger.info(`Demanda ${demandaId} já está ativa no worker. Ignorando enfileiramento duplicado.`);
            return;
        }

        // Verifica capacidade da fila em memória
        if (this.filaTarefas.length >= CLASSIFICADOR_CONFIG.MAX_FILA_MEMORIA) {
            logger.warn(
                `[BACKPRESSURE] Fila em memória cheia (${this.filaTarefas.length}/${CLASSIFICADOR_CONFIG.MAX_FILA_MEMORIA}). ` +
                `Demanda ${demandaId} permanece segura no Firestore como PENDENTE e será processada pela drenagem periódica.`
            );
            return;
        }

        this.filaTarefas.push({
            demandaId,
            descricao,
            protocolo,
            setorDefinitivo,
            tentativaAtual
        });

        // Agenda despacho para a próxima microtarefa
        setImmediate(() => {
            this.despacharProximaTarefa();
        });
    }

    /**
     * Despachador de tarefas da fila respeitando o semáforo de concorrência.
     */
    private despacharProximaTarefa(): void {
        if (this.emEncerramento) {
            return;
        }

        if (this.concorrenciaAtiva >= CLASSIFICADOR_CONFIG.CONCORRENCIA_MAXIMA_INFERENCIA) {
            return;
        }

        if (this.filaTarefas.length === 0) {
            return;
        }

        const tarefa = this.filaTarefas.shift();
        if (!tarefa) return;

        this.processarDemanda(
            tarefa.demandaId,
            tarefa.descricao,
            tarefa.protocolo,
            tarefa.setorDefinitivo,
            tarefa.tentativaAtual
        ).catch((err) => {
            logger.error(`Erro inesperado no worker para demanda ${tarefa.demandaId}:`, err);
        });
    }

    /**
     * RISCO-01: Processamento com reivindicação atômica via transação Firestore e Fencing Token.
     * Garante que um worker antigo não consiga sobrescrever o resultado de um worker mais recente.
     */
    public async processarDemanda(
        demandaId: string,
        descricao: string,
        protocolo: string,
        setorDefinitivo: string | null,
        tentativaAtual: number = 0
    ): Promise<SugestaoClassificacao | null> {
        if (!demandaId) return null;

        // Guarda de segurança: Se o worker estiver em processo de encerramento, aborta imediatamente
        // antes de abrir qualquer transação no Firestore, preservando a demanda como PENDENTE.
        if (this.emEncerramento) {
            logger.info(
                `[SHUTDOWN] Demanda ${demandaId} não reivindicada: worker em processo de encerramento. Permanece segura como PENDENTE no Firestore.`
            );
            return null;
        }

        // Idempotência em processo único
        if (this.demandasEmProcessamento.has(demandaId)) {
            logger.info(`Demanda ${demandaId} já está em execução neste worker.`);
            return null;
        }

        // 1. Reivindicação atômica no Firestore com geração de fencing token (executionId)
        let reivindicacao: ReivindicacaoDemandaResultado;
        try {
            reivindicacao = await reivindicarDemandaParaClassificacao(
                demandaId,
                CLASSIFICADOR_CONFIG.TIMEOUT_LEASE_PROCESSAMENTO_MS
            );
        } catch (err: any) {
            logger.error(`Falha ao reivindicar demanda ${demandaId} no Firestore:`, err?.message || err);
            return null;
        }

        if (!reivindicacao.reivindicado || !reivindicacao.executionId) {
            logger.info(
                `Demanda ${demandaId} não pôde ser reivindicada (${reivindicacao.motivo}). Outro worker assumiu ou lease ativo.`
            );
            return null;
        }

        const executionId = reivindicacao.executionId;
        this.demandasEmProcessamento.add(demandaId);
        this.concorrenciaAtiva++;

        const agora = new Date().toISOString();

        try {
            // 2. Executa inferência do modelo ONNX INT8 local
            const resultado = await classificadorSetorService.classificar(descricao);

            // 3. Gravação atômica protegida por Fencing Token
            // REGRA OBRIGATÓRIA: o campo 'setor' definitivo NÃO é alterado aqui!
            const gravadoComSucesso = await finalizarClassificacaoDemanda(demandaId, executionId, {
                status_classificacao: resultado.statusProcessamento,
                sugestaoClassificacao: resultado,
                tentativas_classificacao: tentativaAtual + 1,
                erro_classificacao: null,
                data_inicio_processamento: agora,
                lease_expira_em: null
            });

            if (!gravadoComSucesso) {
                logger.warn(
                    `[SOBRESCRITA EVITADA] Demanda ${demandaId}: Worker com executionId=${executionId} foi preterido. Resultado não sobrescrito.`
                );
                return null;
            }

            // 4. Salva auditoria de feedback de forma idempotente (chave única demandaId)
            try {
                await salvarRegistroFeedback({
                    demandaId,
                    protocolo,
                    setorSugeridoOriginal: resultado.setorSugerido,
                    scoreConfianca: resultado.score,
                    margemDelta: resultado.margem,
                    alternativas: resultado.alternativas,
                    modeloVersao: resultado.modeloVersao,
                    catalogoVersao: resultado.catalogoVersao,
                    metodo: resultado.metodo,
                    statusProcessamento: resultado.statusProcessamento,
                    statusRevisao: resultado.statusRevisao,
                    setorDefinitivoOriginal: setorDefinitivo,
                    dataClassificacao: resultado.dataProcessamento || agora
                });
            } catch (errFeedback: any) {
                logger.warn(`Aviso: falha ao persistir histórico na coleção classificacoes_feedback para ${demandaId}:`, errFeedback?.message);
            }

            logger.info(
                `Classificação concluída com sucesso para ${protocolo} (${demandaId}): status=${resultado.statusProcessamento}, sugestao=${resultado.setorSugerido || 'Abstenção'}, score=${resultado.score}`
            );

            return resultado;
        } catch (err: any) {
            // Erro permanente 404
            if (err instanceof AppError && err.statusCode === 404) {
                logger.error(`Demanda ${demandaId} não encontrada. Abortando.`);
                return null;
            }

            const proximaTentativa = tentativaAtual + 1;
            logger.error(`Falha ao classificar demanda ${demandaId} (tentativa ${proximaTentativa}/${CLASSIFICADOR_CONFIG.MAX_TENTATIVAS_CLASSIFICACAO}):`, err?.message || err);

            // Se ainda houver tentativas disponíveis, reagenda com backoff exponencial
            if (proximaTentativa < CLASSIFICADOR_CONFIG.MAX_TENTATIVAS_CLASSIFICACAO) {
                const backoffDelay = CLASSIFICADOR_CONFIG.INTERVALO_BACKOFF_BASE_MS * Math.pow(2, proximaTentativa - 1);

                try {
                    // Libera o lease no Firestore voltando para PENDENTE sob o mesmo executionId
                    await finalizarClassificacaoDemanda(demandaId, executionId, {
                        status_classificacao: StatusProcessamentoClassificacao.PENDENTE,
                        tentativas_classificacao: proximaTentativa,
                        erro_classificacao: err?.message || String(err),
                        data_inicio_processamento: null,
                        lease_expira_em: null
                    });
                } catch (persistErr: any) {
                    logger.warn(`Falha ao atualizar status de retentativa para ${demandaId}:`, persistErr?.message);
                }

                logger.warn(`Demanda ${demandaId} reagendada para retentativa em ${backoffDelay}ms.`);

                setTimeout(() => {
                    this.enfileirarClassificacao(demandaId, descricao, protocolo, setorDefinitivo, proximaTentativa);
                }, backoffDelay);

                return null;
            }

            // Excedeu o número máximo de tentativas: marca definitivamente como ERRO e encaminha para triagem manual
            const sugestaoErro: SugestaoClassificacao = {
                setorSugerido: null,
                score: null,
                margem: null,
                statusProcessamento: StatusProcessamentoClassificacao.ERRO,
                statusRevisao: StatusRevisaoClassificacao.ENCAMINHADA_TRIAGEM_MANUAL,
                modeloVersao: CLASSIFICADOR_CONFIG.MODELO_VERSAO,
                catalogoVersao: CLASSIFICADOR_CONFIG.CATALOGO_VERSAO,
                metodo: 'triagem_manual',
                dataProcessamento: agora,
                erroMensagem: err?.message || 'Falha no worker de classificação após esgotar retentativas'
            };

            try {
                await finalizarClassificacaoDemanda(demandaId, executionId, {
                    status_classificacao: StatusProcessamentoClassificacao.ERRO,
                    sugestaoClassificacao: sugestaoErro,
                    tentativas_classificacao: proximaTentativa,
                    erro_classificacao: err?.message || String(err),
                    data_inicio_processamento: agora,
                    lease_expira_em: null
                });
            } catch (persistErr: any) {
                logger.warn(`Falha ao persistir erro definitivo para ${demandaId}:`, persistErr?.message);
            }

            return sugestaoErro;
        } finally {
            this.concorrenciaAtiva--;
            this.demandasEmProcessamento.delete(demandaId);
            // Despacha a próxima tarefa da fila se houver e NÃO estiver em modo de encerramento
            if (!this.emEncerramento) {
                setImmediate(() => {
                    this.despacharProximaTarefa();
                });
            }
        }
    }

    /**
     * RISCO-02: Drenagem paginada e controlada de demandas pendentes e com lease expirado.
     * Permite processar 50, 100 ou mais demandas pendentes gradualmente sem esgotar memória.
     */
    public async drenarDemandasPendentes(maxParaDrenar: number = 100): Promise<number> {
        if (this.emDrenagem || this.emEncerramento) return 0;
        this.emDrenagem = true;

        try {
            logger.info('Iniciando ciclo de drenagem paginada de pendências de classificação no Firestore...');
            let cursorId: string | null = null;
            let processadas = 0;
            const tamanhoPagina = 20;

            while (processadas < maxParaDrenar) {
                // Se entrou em modo de encerramento durante a drenagem, interrompe imediatamente
                if (this.emEncerramento) {
                    logger.info('[SHUTDOWN] Drenagem interrompida: worker em processo de encerramento.');
                    break;
                }

                // Se a fila em memória estiver cheia, pausa a drenagem para permitir consumo
                if (this.filaTarefas.length >= CLASSIFICADOR_CONFIG.MAX_FILA_MEMORIA) {
                    logger.info(`[DRENAGEM PAUSADA] Fila em memória cheia (${this.filaTarefas.length}). Aguardando processamento.`);
                    break;
                }

                const pagina = await buscarDemandasPendentesPaginadas(
                    tamanhoPagina,
                    cursorId,
                    CLASSIFICADOR_CONFIG.TIMEOUT_LEASE_PROCESSAMENTO_MS
                );

                if (pagina.demandas.length === 0) {
                    break;
                }

                for (const d of pagina.demandas) {
                    if (this.emEncerramento) break;
                    if (d.id && d.descricao) {
                        const tentativasPrevias = typeof d.tentativas_classificacao === 'number' ? d.tentativas_classificacao : 0;
                        this.enfileirarClassificacao(d.id, d.descricao, d.protocolo, d.setor, tentativasPrevias);
                        processadas++;
                    }
                }

                cursorId = pagina.ultimoDocId;
                if (!pagina.temMais || !cursorId) {
                    break;
                }
            }

            logger.info(`Ciclo de drenagem concluído: ${processadas} demandas enfileiradas.`);
            return processadas;
        } catch (err: any) {
            logger.warn('Aviso: falha na rotina de drenagem de pendências:', err?.message || err);
            return 0;
        } finally {
            this.emDrenagem = false;
        }
    }

    /**
     * Alias de compatibilidade com a interface anterior para inicialização no boot.
     */
    public async recuperarDemandasPendentes(): Promise<number> {
        return this.drenarDemandasPendentes(CLASSIFICADOR_CONFIG.LIMITE_VARREDURA_RECUPERACAO * 5);
    }

    /**
     * Inicia a rotina periódica de drenagem em segundo plano.
     */
    public iniciarDrenagemPeriodica(intervaloMs: number = CLASSIFICADOR_CONFIG.INTERVALO_DRENAGEM_MS): void {
        if (this.timerDrenagem) return;

        this.timerDrenagem = setInterval(() => {
            this.drenarDemandasPendentes().catch((err) => {
                logger.warn('Erro na drenagem periódica de pendências:', err?.message || err);
            });
        }, intervaloMs);

        // Em produção/daemon, o temporizador DEVE manter o loop de eventos aberto.
        // unref() é aplicado exclusivamente em ambiente de testes automatizados para permitir a finalização dos runners.
        if (process.env.NODE_ENV === 'test' && this.timerDrenagem.unref) {
            this.timerDrenagem.unref();
        }
    }

    /**
     * Para a rotina periódica de drenagem (útil em testes ou shutdown).
     */
    public pararDrenagemPeriodica(): void {
        if (this.timerDrenagem) {
            clearInterval(this.timerDrenagem);
            this.timerDrenagem = null;
        }
    }

    /**
     * Descarta com segurança as tarefas que aguardavam slot na memória sem terem sido reivindicadas.
     * No Firestore, tais demandas permanecem intocadas com status PENDENTE e serão recuperadas
     * normalmente em execuções subsequentes.
     */
    public cancelarFilaEspera(): number {
        const descartadas = this.filaTarefas.length;
        this.filaTarefas = [];
        if (descartadas > 0) {
            logger.info(
                `[SHUTDOWN] Fila de espera em memória cancelada: ${descartadas} demanda(s) preservada(s) como PENDENTE no Firestore.`
            );
        }
        return descartadas;
    }

    /**
     * Inicia o modo de encerramento gracioso do worker:
     * 1. Interrompe a drenagem periódica de novas pendências do Firestore.
     * 2. Sinaliza a flag de shutdown para impedir novos enfileiramentos ou despachos.
     * 3. Descarta a fila de espera em memória (as demandas continuam seguras no Firestore).
     */
    public iniciarEncerramento(): void {
        this.emEncerramento = true;
        this.pararDrenagemPeriodica();
        this.cancelarFilaEspera();
        logger.info('[SHUTDOWN] Worker colocado em modo de encerramento gracioso. Novos despachos bloqueados.');
    }

    /**
     * Reativa o worker (útil em suites de testes que reutilizam a mesma instância singleton).
     */
    public reativar(): void {
        this.emEncerramento = false;
    }

    /**
     * Aguarda a conclusão das inferências e gravações no Firestore atualmente em voo.
     * Retorna true se todas concluíram dentro do prazo; false se atingiu o timeout.
     */
    public async aguardarConclusao(timeoutMs: number = 15000): Promise<boolean> {
        const inicio = Date.now();
        while (this.concorrenciaAtiva > 0 || this.demandasEmProcessamento.size > 0) {
            if (Date.now() - inicio >= timeoutMs) {
                logger.warn(
                    `[SHUTDOWN] Timeout de ${timeoutMs}ms atingido aguardando conclusão de ${this.concorrenciaAtiva} tarefa(s) ativa(s).`
                );
                return false;
            }
            await new Promise((resolve) => setTimeout(resolve, 100));
        }
        return true;
    }
}

export const classificadorWorker = new ClassificadorWorker();
