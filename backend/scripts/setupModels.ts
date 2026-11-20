/**
 * SCRIPT DE PROVISIONAMENTO DOS MODELOS DO CLASSIFICADOR INTELIGENTE
 * 
 * PROJETO: Fala Cidadão
 * MODELO: Xenova/paraphrase-multilingual-MiniLM-L12-v2
 * LICENÇA: Apache-2.0 (Permissiva para uso institucional e comercial)
 * ORIGEM OFICIAL: Hugging Face Hub
 * 
 * RISCO-06 (FIXAÇÃO DE VERSÃO):
 * O modelo está fixado estritamente no commit SHA imutável:
 * 2c4055b12046f11709e9df2c122e59ffbdc2f900
 * 
 * PROCEDIMENTO DE ATUALIZAÇÃO INTENCIONAL:
 * Qualquer alteração de versão do modelo exige:
 * 1. Validação estatística independente em hold-out set (mínimo 75 amostras);
 * 2. Atualização dos hashes SHA-256 e tamanhos mínimos na constante ARQUIVOS_ESPERADOS;
 * 3. Atualização do COMMIT_SHA abaixo e em classificadorConfig.ts.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';

export interface ArquivoModelo {
    relPath: string;
    sha256: string;
    tamanhoMinimo: number;
    urlHuggingFace: string;
}

export const MODELO_COMMIT_SHA = '2c4055b12046f11709e9df2c122e59ffbdc2f900';
const HF_BASE_URL = `https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/resolve/${MODELO_COMMIT_SHA}`;

export const ARQUIVOS_ESPERADOS: ArquivoModelo[] = [
    {
        relPath: 'config.json',
        sha256: '05b570bff786faa5c4604152aa16f19f77ed6dfc31e47dd0f3dd987078693ac7',
        tamanhoMinimo: 600,
        urlHuggingFace: `${HF_BASE_URL}/config.json`
    },
    {
        relPath: 'tokenizer.json',
        sha256: 'b60b6b43406a48bf3638526314f3d232d97058bc93472ff2de930d43686fa441',
        tamanhoMinimo: 16_000_000,
        urlHuggingFace: `${HF_BASE_URL}/tokenizer.json`
    },
    {
        relPath: 'tokenizer_config.json',
        sha256: '3f5961b9ac86288cccdb97f32fb848d6187c78e1603958c53f3ea1f296b7d8a2',
        tamanhoMinimo: 400,
        urlHuggingFace: `${HF_BASE_URL}/tokenizer_config.json`
    },
    {
        relPath: path.join('onnx', 'model_quantized.onnx'),
        sha256: '66fc00f5f29afcaff34092e1bdd20008ca3918265a82fb9695a551e510cc4ebc',
        tamanhoMinimo: 110_000_000,
        urlHuggingFace: `${HF_BASE_URL}/onnx/model_quantized.onnx`
    }
];

export function calcularSha256(filePath: string): Promise<string> {
    return new Promise((resolve, reject) => {
        const hash = crypto.createHash('sha256');
        const stream = fs.createReadStream(filePath);
        stream.on('data', data => hash.update(data));
        stream.on('end', () => resolve(hash.digest('hex').toLowerCase()));
        stream.on('error', reject);
    });
}

export async function verificarArquivo(filePath: string, esperado: ArquivoModelo): Promise<boolean> {
    if (!fs.existsSync(filePath)) return false;
    const stat = fs.statSync(filePath);
    if (stat.size < esperado.tamanhoMinimo) return false;

    const hashCalculado = await calcularSha256(filePath);
    return hashCalculado === esperado.sha256.toLowerCase();
}

export async function buscarEmCacheLocal(relPath: string): Promise<string | null> {
    const locaisPossiveis = [
        path.resolve(process.cwd(), '..', 'scratch', 'poc', 'models', 'Xenova', 'paraphrase-multilingual-MiniLM-L12-v2', relPath),
        path.resolve(process.cwd(), '..', 'scratch', 'poc', relPath)
    ];

    for (const local of locaisPossiveis) {
        if (fs.existsSync(local)) {
            return local;
        }
    }
    return null;
}

/**
 * RISCO-05: Download seguro utilizando arquivo temporário (.tmp) no mesmo diretório,
 * verificação de integridade (tamanho + SHA-256) antes da renomeação atômica.
 * Em caso de falha ou interrupção, o arquivo temporário é removido e o arquivo definitivo
 * existente permanece intacto.
 */
export async function baixarArquivoSeguro(url: string, destino: string, esperado: ArquivoModelo): Promise<void> {
    const dirDestino = path.dirname(destino);
    fs.mkdirSync(dirDestino, { recursive: true });

    const arquivoTemp = `${destino}.tmp`;

    // Limpa eventual arquivo temporário pré-existente de tentativa interrompida
    if (fs.existsSync(arquivoTemp)) {
        try { fs.unlinkSync(arquivoTemp); } catch {}
    }

    console.log(`Baixando via stream de ${url} -> ${arquivoTemp}...`);

    let downloadSucesso = false;
    try {
        const response = await fetch(url, {
            headers: { 'User-Agent': 'FalaCidadao-ModelSetup/1.0' }
        });

        if (!response.ok || !response.body) {
            throw new Error(`Falha HTTP ao baixar ${url}: status ${response.status} ${response.statusText}`);
        }

        const fileStream = fs.createWriteStream(arquivoTemp);
        // @ts-ignore
        await pipeline(Readable.fromWeb(response.body), fileStream);
        downloadSucesso = true;

        // Validação estrita de tamanho e SHA-256 no arquivo temporário
        const valido = await verificarArquivo(arquivoTemp, esperado);
        if (!valido) {
            throw new Error(`Arquivo temporário falhou na validação de integridade SHA-256/tamanho: ${arquivoTemp}`);
        }

        // Substituição atômica: somente ocorre se a validação foi 100% aprovada
        fs.renameSync(arquivoTemp, destino);
        console.log(`  -> Validado com sucesso e promovido para definitivo: ${destino}`);
    } catch (err) {
        // Remove arquivo temporário incompleto/corrompido
        if (fs.existsSync(arquivoTemp)) {
            try { fs.unlinkSync(arquivoTemp); } catch {}
        }
        throw err;
    }
}

export async function provisionarModelos(baseDir?: string): Promise<void> {
    const targetDir = baseDir || path.resolve(process.cwd(), 'assets', 'models', 'Xenova', 'paraphrase-multilingual-MiniLM-L12-v2');
    console.log('================================================================');
    console.log('   PROVISIONAMENTO DO CLASSIFICADOR INTELIGENTE FALA CIDADÃO   ');
    console.log('================================================================');
    console.log(`Diretório alvo: ${targetDir}`);
    console.log(`Commit SHA Hugging Face: ${MODELO_COMMIT_SHA}\n`);

    fs.mkdirSync(path.join(targetDir, 'onnx'), { recursive: true });

    for (const item of ARQUIVOS_ESPERADOS) {
        const destino = path.join(targetDir, item.relPath);
        process.stdout.write(`- Verificando [${item.relPath}]... `);

        const valido = await verificarArquivo(destino, item);
        if (valido) {
            console.log('OK (Integridade SHA-256 e tamanho validados)');
            continue;
        }

        console.log('AUSENTE OU CORROMPIDO.');

        // 1. Tenta copiar de cache local se existir e for íntegro
        const cacheLocal = await buscarEmCacheLocal(item.relPath);
        if (cacheLocal && await verificarArquivo(cacheLocal, item)) {
            console.log(`  -> Copiando do cache local: ${cacheLocal}`);
            const tempDestino = `${destino}.tmp`;
            fs.copyFileSync(cacheLocal, tempDestino);
            if (await verificarArquivo(tempDestino, item)) {
                fs.renameSync(tempDestino, destino);
                console.log(`  -> Copiado e promovido com sucesso.`);
                continue;
            } else {
                if (fs.existsSync(tempDestino)) fs.unlinkSync(tempDestino);
            }
        }

        // 2. Download seguro do Hugging Face fixado no commit SHA
        console.log(`  -> Iniciando download seguro...`);
        try {
            await baixarArquivoSeguro(item.urlHuggingFace, destino, item);
        } catch (err: any) {
            console.error(`  ERRO CRÍTICO no provisionamento de ${item.relPath}:`, err?.message || err);
            throw err;
        }
    }

    console.log('\nTodos os artefatos do modelo estão íntegros e prontos para inferência local offline.');
    console.log('Ambiente provisionado com sucesso!\n');
}

// Executa se chamado diretamente via CLI
if (process.argv[1] && (process.argv[1].endsWith('setupModels.ts') || process.argv[1].endsWith('setupModels.js'))) {
    provisionarModelos()
        .then(() => process.exit(0))
        .catch((err) => {
            console.error('Falha no provisionamento dos modelos:', err);
            process.exit(1);
        });
}
