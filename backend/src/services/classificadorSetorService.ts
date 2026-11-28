import { pipeline, env } from '@xenova/transformers';
import fs from 'node:fs';
import path from 'node:path';
import { CLASSIFICADOR_CONFIG } from '../config/classificadorConfig.js';
import { CATALOGO_SETORES_OFICIAIS, type FichaSetorial } from '../config/catalogoSetores.js';
import {
    StatusProcessamentoClassificacao,
    StatusRevisaoClassificacao,
    type SugestaoClassificacao,
    type AlternativaClassificacao
} from '@falacidadao/shared';
import logger from '../utils/logger.js';

interface SetorVetorizado {
    id: string;
    nome: string;
    palavrasChave: string[];
    embedding: number[];
}

export interface ResultadoClassificacao {
    sucesso: boolean;
    sugestao: SugestaoClassificacao;
}

export function cosineSimilarity(a: number[], b: number[]): number {
    let dotProduct = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < a.length; i++) {
        dotProduct += a[i] * b[i];
        normA += a[i] * a[i];
        normB += b[i] * b[i];
    }
    const denominador = Math.sqrt(normA) * Math.sqrt(normB);
    if (denominador === 0) return 0;
    return dotProduct / denominador;
}


/**
 * Limita numericamente um score para o intervalo seguro de exibição [0, 1].
 * APLICADO EXCLUSIVAMENTE NA CAMADA DE APRESENTAÇÃO/DTO (sem afetar ranking ou decisão).
 */
export function clampScoreExibicao(score: number): number {
    return Math.max(0, Math.min(1, Number(score.toFixed(4))));
}

export function normalizarTextoClassificacao(str: string): string {
    if (!str) return '';
    return str
        .replace(/[\r\n\t]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Calcula o bônus léxico aditivo (Soft Keyword Boosting).
 * Preserva o modelo semântico como termo preponderante (> 80% do peso).
 * Não utiliza cadeia if/else sequencial, evitando o vício de 'first-match wins'.
 */
export function calcularBonusLexico(texto: string, palavrasChave: string[]): number {
    const textoLimpo = texto
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

    let bonus = 0;
    for (const kw of palavrasChave) {
        const kwNorm = kw.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
        const regex = new RegExp(`\\b${kwNorm}\\b`, 'i');
        if (regex.test(textoLimpo)) {
            bonus += CLASSIFICADOR_CONFIG.BONUS_LEXICO_POR_TERMO;
        }
    }
    return Math.min(bonus, CLASSIFICADOR_CONFIG.TETO_MAXIMO_BONUS_LEXICO);
}

class ClassificadorSetorService {
    private extractor: any = null;
    private setoresVetorizados: SetorVetorizado[] = [];
    private inicializado: boolean = false;
    private inicializando: boolean = false;
    private disponivel: boolean = false;
    private erroInicializacao: string | null = null;

    /**
     * Inicializa o classificador: carrega o modelo ONNX em CPU e pré-computa os embeddings dos 15 setores.
     * Idempotente: se já estiver inicializado, retorna imediatamente.
     */
    public async inicializar(): Promise<boolean> {
        if (this.inicializado) {
            return this.disponivel;
        }

        if (this.inicializando) {
            while (this.inicializando) {
                await new Promise((res) => setTimeout(res, 100));
            }
            return this.disponivel;
        }

        this.inicializando = true;
        const t0 = Date.now();

        try {
            logger.info('Iniciando carregamento do modelo inteligente de classificação de setores...');

            // Forçar operação 100% offline (proibir qualquer download remoto)
            env.allowRemoteModels = false;
            env.localModelPath = CLASSIFICADOR_CONFIG.MODELOS_DIR;

            // Validar presença física dos arquivos do modelo local
            const modelDir = path.resolve(CLASSIFICADOR_CONFIG.MODELOS_DIR, CLASSIFICADOR_CONFIG.MODELO_NOME);
            const onnxFile = path.resolve(modelDir, 'onnx', 'model_quantized.onnx');
            const tokenizerFile = path.resolve(modelDir, 'tokenizer.json');

            if (!fs.existsSync(onnxFile) || !fs.existsSync(tokenizerFile)) {
                throw new Error(
                    `Artefatos locais do modelo não encontrados em "${modelDir}". Arquivos esperados: "onnx/model_quantized.onnx" e "tokenizer.json".`
                );
            }

            // Inicializar pipeline feature-extraction via ONNX Runtime em CPU
            this.extractor = await pipeline('feature-extraction', CLASSIFICADOR_CONFIG.MODELO_NOME, {
                quantized: true
            });

            logger.info(`Modelo ONNX quantizado carregado com sucesso em ${Date.now() - t0} ms.`);

            // Pré-vetorizar catálogo dos 15 setores em memória
            const tSetores0 = Date.now();
            this.setoresVetorizados = [];
            for (const s of CATALOGO_SETORES_OFICIAIS) {
                const out = await this.extractor(s.descricao, { pooling: 'mean', normalize: true });
                this.setoresVetorizados.push({
                    id: s.id,
                    nome: s.nome,
                    palavrasChave: s.palavrasChave,
                    embedding: Array.from(out.data)
                });
            }

            logger.info(
                `Catálogo dos 15 setores vetorizado em RAM (${this.setoresVetorizados.length} setores em ${Date.now() - tSetores0} ms).`
            );

            this.disponivel = true;
            this.erroInicializacao = null;
        } catch (err: any) {
            this.disponivel = false;
            this.erroInicializacao = err?.message || String(err);
            logger.warn(
                `Não foi possível inicializar o classificador de IA (o servidor continuará operando normalmente em modo contingência): ${this.erroInicializacao}`
            );
        } finally {
            this.inicializado = true;
            this.inicializando = false;
        }

        return this.disponivel;
    }

    public isDisponivel(): boolean {
        return this.disponivel;
    }

    /**
     * Extrai o vetor de embedding normalizado (L2, mean pooling) reutilizando o pipeline singleton.
     * Permite que serviços experimentais ou de comparação compartilhem a mesma instância em CPU.
     */
    public async extrairEmbedding(texto: string): Promise<number[] | null> {
        if (!this.disponivel || !this.extractor) {
            const ok = await this.inicializar();
            if (!ok || !this.extractor) return null;
        }
        const textoLimpo = normalizarTextoClassificacao(texto);
        if (!textoLimpo) return null;
        const out = await this.extractor(textoLimpo, { pooling: 'mean', normalize: true });
        return Array.from(out.data) as number[];
    }

    public getStatus(): { inicializado: boolean; disponivel: boolean; erro: string | null } {
        return {
            inicializado: this.inicializado,
            disponivel: this.disponivel,
            erro: this.erroInicializacao
        };
    }

    /**
     * Executa a classificação semântica com reforço léxico e limiares calibrados.
     */
    public async classificar(descricao: string): Promise<SugestaoClassificacao> {
        const dataProcessamento = new Date().toISOString();
        const textoLimpo = normalizarTextoClassificacao(descricao);

        // Se o modelo não estiver disponível ou falhar na inicialização
        if (!this.disponivel || !this.extractor || this.setoresVetorizados.length === 0) {
            return {
                setorSugerido: null,
                score: null,
                margem: null,
                statusProcessamento: StatusProcessamentoClassificacao.ERRO,
                statusRevisao: StatusRevisaoClassificacao.ENCAMINHADA_TRIAGEM_MANUAL,
                modeloVersao: CLASSIFICADOR_CONFIG.MODELO_VERSAO,
                catalogoVersao: CLASSIFICADOR_CONFIG.CATALOGO_VERSAO,
                metodo: 'triagem_manual',
                dataProcessamento,
                erroMensagem: this.erroInicializacao || 'Classificador inteligente indisponível no momento'
            };
        }

        // Descrição muito curta ou vazia: abstenção imediata
        if (textoLimpo.length < 5) {
            return {
                setorSugerido: null,
                score: 0,
                margem: 0,
                statusProcessamento: StatusProcessamentoClassificacao.ABSTENCAO,
                statusRevisao: StatusRevisaoClassificacao.ENCAMINHADA_TRIAGEM_MANUAL,
                modeloVersao: CLASSIFICADOR_CONFIG.MODELO_VERSAO,
                catalogoVersao: CLASSIFICADOR_CONFIG.CATALOGO_VERSAO,
                metodo: 'minilm_hibrido',
                dataProcessamento,
                erroMensagem: 'Texto insuficiente para classificação semântica segura'
            };
        }

        try {
            // Gerar embedding da manifestação
            const out = await this.extractor(textoLimpo, { pooling: 'mean', normalize: true });
            const embDemanda = Array.from(out.data) as number[];

            // Calcular similaridade de cosseno e aplicar o reforço léxico
            const ranking = this.setoresVetorizados.map((s) => {
                const scoreCosseno = cosineSimilarity(embDemanda, s.embedding);
                const bonusLexico = calcularBonusLexico(textoLimpo, s.palavrasChave);
                const scoreHibrido = Number((scoreCosseno + bonusLexico).toFixed(4));

                return {
                    setor: s.nome,
                    score: scoreHibrido,
                    scoreCossenoPuro: Number(scoreCosseno.toFixed(4)),
                    bonusLexico: Number(bonusLexico.toFixed(4))
                };
            }).sort((a, b) => {
                if (b.score !== a.score) return b.score - a.score;
                if (b.scoreCossenoPuro !== a.scoreCossenoPuro) return b.scoreCossenoPuro - a.scoreCossenoPuro;
                return a.setor.localeCompare(b.setor);
            });

            const top1 = ranking[0];
            const top2 = ranking[1];
            const margem = Number((top1.score - top2.score).toFixed(4));

            const alternativas: AlternativaClassificacao[] = ranking.slice(0, 3).map((r) => ({
                setor: r.setor,
                score: clampScoreExibicao(r.score)
            }));

            // Aplicação rigorosa dos limiares calibrados (Score >= 0.52 e Margem >= 0.05) sobre scores brutos
            const atendeScore = top1.score >= CLASSIFICADOR_CONFIG.SCORE_MINIMO_CONFIANCA;
            const atendeMargem = margem >= CLASSIFICADOR_CONFIG.MARGEM_MINIMA_SEPARACAO;

            if (atendeScore && atendeMargem) {
                return {
                    setorSugerido: top1.setor,
                    score: clampScoreExibicao(top1.score),
                    margem,
                    alternativas,
                    statusProcessamento: StatusProcessamentoClassificacao.CONCLUIDA,
                    statusRevisao: StatusRevisaoClassificacao.AGUARDANDO_REVISAO,
                    modeloVersao: CLASSIFICADOR_CONFIG.MODELO_VERSAO,
                    catalogoVersao: CLASSIFICADOR_CONFIG.CATALOGO_VERSAO,
                    metodo: 'minilm_hibrido',
                    dataProcessamento
                };
            }

            // Abstenção matemática ativa quando há incerteza ou ambiguidade
            return {
                setorSugerido: null, // Sugestão formal abstida para proteger secretarias de falso positivo
                score: clampScoreExibicao(top1.score),
                margem,
                alternativas,
                statusProcessamento: StatusProcessamentoClassificacao.ABSTENCAO,
                statusRevisao: StatusRevisaoClassificacao.ENCAMINHADA_TRIAGEM_MANUAL,
                modeloVersao: CLASSIFICADOR_CONFIG.MODELO_VERSAO,
                catalogoVersao: CLASSIFICADOR_CONFIG.CATALOGO_VERSAO,
                metodo: 'minilm_hibrido',
                dataProcessamento
            };
        } catch (err: any) {
            logger.error(`Erro durante inferência do classificador inteligente: ${err?.message || err}`);
            return {
                setorSugerido: null,
                score: null,
                margem: null,
                statusProcessamento: StatusProcessamentoClassificacao.ERRO,
                statusRevisao: StatusRevisaoClassificacao.ENCAMINHADA_TRIAGEM_MANUAL,
                modeloVersao: CLASSIFICADOR_CONFIG.MODELO_VERSAO,
                catalogoVersao: CLASSIFICADOR_CONFIG.CATALOGO_VERSAO,
                metodo: 'triagem_manual',
                dataProcessamento,
                erroMensagem: err?.message || 'Falha de processamento de tensores durante a inferência'
            };
        }
    }
}

export const classificadorSetorService = new ClassificadorSetorService();
