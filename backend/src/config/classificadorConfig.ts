import path from 'node:path';
import fs from 'node:fs';

function resolverDiretorioModelos(): string {
    const dirLocal = path.resolve(process.cwd(), 'assets', 'models');
    if (fs.existsSync(dirLocal)) return dirLocal;
    const dirBackend = path.resolve(process.cwd(), 'backend', 'assets', 'models');
    if (fs.existsSync(dirBackend)) return dirBackend;
    return dirLocal;
}

/**
 * Configurações tipadas do classificador inteligente de setores.
 * 
 * NOTA METODOLÓGICA:
 * A similaridade de cosseno calculada pelo modelo MiniLM multilíngue representa
 * a proximidade geométrica vetorial no espaço latente R^384, NÃO a probabilidade
 * bayesiana ou estatística de acerto.
 * Por isso, a decisão é baseada no par (Score Mínimo, Margem de Separação Mínima).
 */
export const CLASSIFICADOR_CONFIG = {
    // Versões para rastreabilidade e governança
    MODELO_NOME: 'Xenova/paraphrase-multilingual-MiniLM-L12-v2',
    MODELO_VERSAO: 'paraphrase-multilingual-minilm-l12-v2-int8',
    MODELO_COMMIT_SHA: '2c4055b12046f11709e9df2c122e59ffbdc2f900', // Commit SHA imutável HuggingFace
    CATALOGO_VERSAO: 'v1.0',

    // Limiares calibrados na validação independente (Hold-Out Test)
    // Score >= 0.52 e Margem >= 0.05 garantiram 100% de precisão nas sugestões emitidas
    SCORE_MINIMO_CONFIANCA: 0.52,
    MARGEM_MINIMA_SEPARACAO: 0.05,

    // Parâmetros da Camada Híbrida de Reforço Léxico (Soft Keyword Boosting)
    // O bônus máximo é de 0.08 para garantir que a similaridade semântica vetorial
    // permaneça como o componente preponderante (> 80% do peso da decisão)
    BONUS_LEXICO_POR_TERMO: 0.04,
    TETO_MAXIMO_BONUS_LEXICO: 0.08,

    // Caminho dos artefatos locais do modelo (resolvido a partir de backend/ ou da raiz)
    MODELOS_DIR: resolverDiretorioModelos(),

    // Timeout máximo para execução de inferência em ms
    TIMEOUT_INFERENCIA_MS: 10000,

    // Controle de resiliência e processamento assíncrono
    MAX_TENTATIVAS_CLASSIFICACAO: 3,
    LIMITE_VARREDURA_RECUPERACAO: 20,
    TIMEOUT_LEASE_PROCESSAMENTO_MS: 5 * 60 * 1000, // 5 minutos de lease para recuperação de PROCESSANDO órfão
    CONCORRENCIA_MAXIMA_INFERENCIA: 2, // Limite de concorrência paralela de inferências ONNX
    INTERVALO_BACKOFF_BASE_MS: 1000, // Intervalo base para backoff exponencial de retentativas
    MAX_FILA_MEMORIA: 50, // Limite máximo de tarefas em espera na memória antes de aplicar backpressure
    INTERVALO_DRENAGEM_MS: 30000 // Intervalo periódico para drenagem contínua de pendências do Firestore
} as const;

export type ClassificadorConfig = typeof CLASSIFICADOR_CONFIG;
