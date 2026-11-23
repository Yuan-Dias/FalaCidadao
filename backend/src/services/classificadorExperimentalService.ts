import fs from 'node:fs';
import path from 'node:path';
import { SetorMunicipal } from '@falacidadao/shared';
import { classificadorSetorService, cosineSimilarity, normalizarTextoClassificacao } from './classificadorSetorService.js';
import { CLASSIFICADOR_CONFIG } from '../config/classificadorConfig.js';
import {
    CATALOGO_SEMANTICO_EXPANDIDO,
    type SetorSemanticoExpandido,
    type SubcategoriaSetorial,
    type TermoChaveMorfologico
} from '../config/catalogoSemanticoExpandido.js';
import logger from '../utils/logger.js';

export interface ExemplarVetorizado {
    texto: string;
    setor: SetorMunicipal;
    subcategoriaId: string;
    subcategoriaNome: string;
    tipoExemplar: 'problema' | 'curto' | 'descritivo' | 'variacao';
    embedding: number[];
}

export interface SetorScoreExperimental {
    setor: SetorMunicipal;
    scoreFinal: number;
    scoreSemantico: number;
    scoreTop3Medio: number;
    bonusLexico: number;
    termosLexicosCasados: string[];
    subcategoriaId: string;
    subcategoriaNome: string;
    melhorExemplar: string;
}

export interface ResultadoExperimental {
    setorSugerido: SetorMunicipal | null;
    score: number;
    scoreSemanticoPuro: number;
    bonusLexico: number;
    margem: number;
    termosLexicosAtivados: string[];
    subcategoriaIdentificada: string;
    melhorExemplar: string;
    statusDecisao: 'RECOMENDADO' | 'ABSTENCAO';
    motivoDecisao: string;
    ranking: SetorScoreExperimental[];
}

export interface ComparativoClassificacao {
    textoOriginal: string;
    producao: {
        setorSugerido: string | null;
        score: number | null;
        margem: number | null;
        statusProcessamento: string;
        metodo: string;
    };
    experimental: ResultadoExperimental;
    houveDivergenciaTop1: boolean;
    houveDivergenciaDecisao: boolean;
    diferencaScore: number;
}

export class ClassificadorExperimentalService {
    private exemplaresVetorizados: ExemplarVetorizado[] = [];
    private inicializado: boolean = false;
    private inicializando: boolean = false;
    private cachePath: string;

    constructor() {
        const cacheDir = fs.existsSync(path.resolve(process.cwd(), 'assets', 'models'))
            ? path.resolve(process.cwd(), 'assets', 'cache')
            : path.resolve(process.cwd(), 'backend', 'assets', 'cache');
        if (!fs.existsSync(cacheDir)) {
            try {
                fs.mkdirSync(cacheDir, { recursive: true });
            } catch {}
        }
        this.cachePath = path.resolve(cacheDir, 'exemplares_embeddings_v2.json');
    }

    /**
     * Inicializa a base de exemplares vetorizados em RAM.
     * Reutiliza o extrator ONNX do serviço de produção (singleton) sem duplicar modelos em memória.
     */
    public async inicializar(): Promise<boolean> {
        if (this.inicializado) return true;
        if (this.inicializando) {
            while (this.inicializando) {
                await new Promise((res) => setTimeout(res, 100));
            }
            return this.inicializado;
        }

        this.inicializando = true;
        const t0 = Date.now();

        try {
            logger.info('[Experimental] Inicializando base semântica expandida dos 15 setores...');
            
            // Garantir que o classificador de produção esteja pronto
            const okProducao = await classificadorSetorService.inicializar();
            if (!okProducao) {
                throw new Error('Serviço de extração de embeddings de produção não está disponível.');
            }

            // Verificar se temos cache em disco válido
            if (fs.existsSync(this.cachePath)) {
                try {
                    const raw = fs.readFileSync(this.cachePath, 'utf8');
                    const data = JSON.parse(raw);
                    if (Array.isArray(data) && data.length > 0) {
                        this.exemplaresVetorizados = data;
                        logger.info(`[Experimental] ${this.exemplaresVetorizados.length} exemplares carregados do cache em ${Date.now() - t0} ms.`);
                        this.inicializado = true;
                        return true;
                    }
                } catch (e: any) {
                    logger.warn(`[Experimental] Falha ao ler cache de embeddings, recalculando tensores: ${e?.message}`);
                }
            }

            // Vetorizar todos os exemplares das 40 subcategorias
            this.exemplaresVetorizados = [];
            const listaTextosParaVetorizar: {
                texto: string;
                setor: SetorMunicipal;
                subcategoriaId: string;
                subcategoriaNome: string;
                tipoExemplar: 'problema' | 'curto' | 'descritivo' | 'variacao';
            }[] = [];

            for (const setorExp of CATALOGO_SEMANTICO_EXPANDIDO) {
                for (const sub of setorExp.subcategorias) {
                    // Adicionar descrição da subcategoria
                    listaTextosParaVetorizar.push({
                        texto: sub.descricao,
                        setor: setorExp.setor,
                        subcategoriaId: sub.id,
                        subcategoriaNome: sub.nomeContexto,
                        tipoExemplar: 'descritivo'
                    });

                    // Adicionar problemas
                    for (const p of sub.exemplosProblemas) {
                        listaTextosParaVetorizar.push({
                            texto: p,
                            setor: setorExp.setor,
                            subcategoriaId: sub.id,
                            subcategoriaNome: sub.nomeContexto,
                            tipoExemplar: 'problema'
                        });
                    }

                    // Adicionar relatos curtos
                    for (const c of sub.relatosCurtos) {
                        listaTextosParaVetorizar.push({
                            texto: c,
                            setor: setorExp.setor,
                            subcategoriaId: sub.id,
                            subcategoriaNome: sub.nomeContexto,
                            tipoExemplar: 'curto'
                        });
                    }

                    // Adicionar relatos descritivos
                    for (const d of sub.relatosDescritivos) {
                        listaTextosParaVetorizar.push({
                            texto: d,
                            setor: setorExp.setor,
                            subcategoriaId: sub.id,
                            subcategoriaNome: sub.nomeContexto,
                            tipoExemplar: 'descritivo'
                        });
                    }

                    // Adicionar variações linguísticas
                    for (const v of sub.variacoesLinguagem) {
                        listaTextosParaVetorizar.push({
                            texto: v,
                            setor: setorExp.setor,
                            subcategoriaId: sub.id,
                            subcategoriaNome: sub.nomeContexto,
                            tipoExemplar: 'variacao'
                        });
                    }
                }
            }

            logger.info(`[Experimental] Vetorizando ${listaTextosParaVetorizar.length} exemplares textuais em lote...`);
            
            for (const item of listaTextosParaVetorizar) {
                const emb = await classificadorSetorService.extrairEmbedding(item.texto);
                if (emb && emb.length > 0) {
                    this.exemplaresVetorizados.push({
                        ...item,
                        embedding: emb
                    });
                }
            }

            logger.info(`[Experimental] ${this.exemplaresVetorizados.length} exemplares vetorizados com sucesso em ${Date.now() - t0} ms.`);

            // Salvar cache em disco para inicialização instantânea nas próximas execuções
            try {
                fs.writeFileSync(this.cachePath, JSON.stringify(this.exemplaresVetorizados), 'utf8');
                logger.info(`[Experimental] Cache persistido em: ${this.cachePath}`);
            } catch (err: any) {
                logger.warn(`[Experimental] Não foi possível gravar cache em disco: ${err?.message}`);
            }

            this.inicializado = true;
            return true;
        } catch (err: any) {
            logger.error(`[Experimental] Erro ao inicializar base semântica expandida: ${err?.message}`);
            this.inicializado = false;
            return false;
        } finally {
            this.inicializando = false;
        }
    }

    /**
     * Calcula o reforço léxico aprimorado com correspondência morfológica (plurais, conjugações e variações).
     * Evita correspondências frouxas que induzem falsos positivos.
     */
    public calcularBonusLexicoAprimorado(texto: string, termosChave: TermoChaveMorfologico[]): { bonus: number; termosCasados: string[] } {
        const textoLimpo = texto
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toLowerCase();

        const termosCasados: string[] = [];

        for (const tc of termosChave) {
            let matched = false;

            // 1. Tentar variações explícitas com word boundary
            for (const v of tc.variacoes) {
                const vNorm = v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
                const regex = new RegExp(`\\b${vNorm}\\b`, 'i');
                if (regex.test(textoLimpo)) {
                    termosCasados.push(v);
                    matched = true;
                    break;
                }
            }

            // 2. Se não casou variação explícita, tentar radical estritamente com sufixos de plural nominal (s, es, ões)
            if (!matched && tc.radical.length >= 3) {
                const radNorm = tc.radical.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
                const regexRadical = new RegExp(`\\b${radNorm}(s|es|oes)?\\b`, 'i');
                const match = textoLimpo.match(regexRadical);
                if (match) {
                    termosCasados.push(match[0]);
                }
            }
        }

        const bonus = Math.min(
            termosCasados.length * CLASSIFICADOR_CONFIG.BONUS_LEXICO_POR_TERMO,
            CLASSIFICADOR_CONFIG.TETO_MAXIMO_BONUS_LEXICO
        );

        return {
            bonus: Number(bonus.toFixed(4)),
            termosCasados
        };
    }

    /**
     * Executa a classificação semântica experimental utilizando o algoritmo MaxSim sobre os 15 setores.
     */
    public async classificar(descricao: string): Promise<ResultadoExperimental> {
        if (!this.inicializado) {
            await this.inicializar();
        }

        const textoLimpo = normalizarTextoClassificacao(descricao);
        if (!textoLimpo || textoLimpo.length < 5) {
            return {
                setorSugerido: null,
                score: 0,
                scoreSemanticoPuro: 0,
                bonusLexico: 0,
                margem: 0,
                termosLexicosAtivados: [],
                subcategoriaIdentificada: 'N/A',
                melhorExemplar: 'N/A',
                statusDecisao: 'ABSTENCAO',
                motivoDecisao: 'Texto insuficiente para classificação',
                ranking: []
            };
        }

        // Extrair vetor da manifestação
        const embDemanda = await classificadorSetorService.extrairEmbedding(textoLimpo);
        if (!embDemanda) {
            throw new Error('Falha ao extrair tensor de embedding para a manifestação.');
        }

        // Agrupar e calcular pontuações por setor
        const scoresPorSetor: Map<SetorMunicipal, {
            melhorCosseno: number;
            top3Cossenos: number[];
            melhorExemplar: ExemplarVetorizado | null;
        }> = new Map();

        // Inicializar mapas
        for (const s of CATALOGO_SEMANTICO_EXPANDIDO) {
            scoresPorSetor.set(s.setor, {
                melhorCosseno: -1,
                top3Cossenos: [],
                melhorExemplar: null
            });
        }

        // Calcular similaridade de cosseno contra todos os exemplares
        for (const ex of this.exemplaresVetorizados) {
            const cosseno = cosineSimilarity(embDemanda, ex.embedding);
            const dadosSetor = scoresPorSetor.get(ex.setor);
            if (dadosSetor) {
                if (cosseno > dadosSetor.melhorCosseno) {
                    dadosSetor.melhorCosseno = cosseno;
                    dadosSetor.melhorExemplar = ex;
                }
                dadosSetor.top3Cossenos.push(cosseno);
            }
        }

        // Construir ranking de setores com bônus léxico e MaxSim
        const ranking: SetorScoreExperimental[] = [];

        for (const s of CATALOGO_SEMANTICO_EXPANDIDO) {
            const dados = scoresPorSetor.get(s.setor)!;
            
            // Ordenar top cossenos para calcular a média dos top 3 exemplares
            dados.top3Cossenos.sort((a, b) => b - a);
            const top3 = dados.top3Cossenos.slice(0, 3);
            const top3Medio = top3.length > 0 ? top3.reduce((acc, v) => acc + v, 0) / top3.length : 0;

            // Coletar todos os termos-chave morfológicos das subcategorias deste setor
            const termosSetor: TermoChaveMorfologico[] = [];
            for (const sub of s.subcategorias) {
                termosSetor.push(...sub.termosChave);
            }

            const { bonus, termosCasados } = this.calcularBonusLexicoAprimorado(textoLimpo, termosSetor);
            
            // MaxSim: a pontuação semântica é o maior cosseno alcançado por qualquer exemplar do setor
            const scoreSemantico = Number(dados.melhorCosseno.toFixed(4));
            const scoreFinal = Number((scoreSemantico + bonus).toFixed(4));

            ranking.push({
                setor: s.setor,
                scoreFinal,
                scoreSemantico,
                scoreTop3Medio: Number(top3Medio.toFixed(4)),
                bonusLexico: bonus,
                termosLexicosCasados: termosCasados,
                subcategoriaId: dados.melhorExemplar?.subcategoriaId || 'N/A',
                subcategoriaNome: dados.melhorExemplar?.subcategoriaNome || 'N/A',
                melhorExemplar: dados.melhorExemplar?.texto || 'N/A'
            });
        }

        // Ordenar por score final decrescente
        ranking.sort((a, b) => b.scoreFinal - a.scoreFinal);

        const top1 = ranking[0];
        const top2 = ranking[1];
        const margem = Number((top1.scoreFinal - top2.scoreFinal).toFixed(4));

        // Aplicação de limiar operacional calibrado para MaxSim
        // No MaxSim com 577 exemplares, o score semântico de pico é mais nítido
        const atendeScore = top1.scoreFinal >= CLASSIFICADOR_CONFIG.SCORE_MINIMO_CONFIANCA;
        const atendeMargem = margem >= CLASSIFICADOR_CONFIG.MARGEM_MINIMA_SEPARACAO;

        let statusDecisao: 'RECOMENDADO' | 'ABSTENCAO' = 'ABSTENCAO';
        let motivoDecisao = '';

        if (atendeScore && atendeMargem) {
            statusDecisao = 'RECOMENDADO';
            motivoDecisao = `Score MaxSim (${top1.scoreFinal}) >= ${CLASSIFICADOR_CONFIG.SCORE_MINIMO_CONFIANCA} E Margem (${margem}) >= ${CLASSIFICADOR_CONFIG.MARGEM_MINIMA_SEPARACAO}`;
        } else {
            statusDecisao = 'ABSTENCAO';
            const motivos: string[] = [];
            if (!atendeScore) motivos.push(`Score insuficiente (${top1.scoreFinal} < ${CLASSIFICADOR_CONFIG.SCORE_MINIMO_CONFIANCA})`);
            if (!atendeMargem) motivos.push(`Margem estreita (${margem} < ${CLASSIFICADOR_CONFIG.MARGEM_MINIMA_SEPARACAO})`);
            motivoDecisao = motivos.join(' E ');
        }

        return {
            setorSugerido: statusDecisao === 'RECOMENDADO' ? top1.setor : null,
            score: top1.scoreFinal,
            scoreSemanticoPuro: top1.scoreSemantico,
            bonusLexico: top1.bonusLexico,
            margem,
            termosLexicosAtivados: top1.termosLexicosCasados,
            subcategoriaIdentificada: top1.subcategoriaNome,
            melhorExemplar: top1.melhorExemplar,
            statusDecisao,
            motivoDecisao,
            ranking
        };
    }

    /**
     * Executa ambos os classificadores (produção atual e experimental com MaxSim)
     * e retorna um comparativo completo com explainability e métricas diferenciais.
     */
    public async classificarComparativo(texto: string): Promise<ComparativoClassificacao> {
        const resProducao = await classificadorSetorService.classificar(texto);
        const resExperimental = await this.classificar(texto);

        const setorProd = resProducao.setorSugerido || resProducao.alternativas?.[0]?.setor || null;
        const setorExp = resExperimental.ranking[0]?.setor || null;

        const houveDivergenciaTop1 = setorProd !== setorExp;
        const houveDivergenciaDecisao = (resProducao.statusProcessamento === 'CONCLUIDA') !== (resExperimental.statusDecisao === 'RECOMENDADO');
        const diferencaScore = Number(((resExperimental.score || 0) - (resProducao.score || 0)).toFixed(4));

        return {
            textoOriginal: texto,
            producao: {
                setorSugerido: resProducao.setorSugerido,
                score: resProducao.score,
                margem: resProducao.margem,
                statusProcessamento: resProducao.statusProcessamento,
                metodo: resProducao.metodo
            },
            experimental: resExperimental,
            houveDivergenciaTop1,
            houveDivergenciaDecisao,
            diferencaScore
        };
    }
}

export const classificadorExperimentalService = new ClassificadorExperimentalService();
