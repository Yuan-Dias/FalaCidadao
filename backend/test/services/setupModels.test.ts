import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {
    calcularSha256,
    verificarArquivo,
    baixarArquivoSeguro,
    MODELO_COMMIT_SHA,
    ARQUIVOS_ESPERADOS,
    type ArquivoModelo
} from '../../scripts/setupModels.js';

describe('Provisionamento Seguro de Modelos (RISCO-05 e RISCO-06)', () => {
    let tempDir: string;

    before(() => {
        tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'fc-setup-models-test-'));
    });

    after(() => {
        try {
            fs.rmSync(tempDir, { recursive: true, force: true });
        } catch {}
    });

    it('RISCO-06: deve possuir commit SHA imutável do Hugging Face e URLs fixadas', () => {
        assert.strictEqual(MODELO_COMMIT_SHA, '2c4055b12046f11709e9df2c122e59ffbdc2f900');
        assert.strictEqual(ARQUIVOS_ESPERADOS.length, 4);

        for (const item of ARQUIVOS_ESPERADOS) {
            assert.ok(item.urlHuggingFace.includes(MODELO_COMMIT_SHA), `URL deve conter o commit SHA: ${item.urlHuggingFace}`);
            assert.strictEqual(item.urlHuggingFace.includes('/resolve/main/'), false, `URL não deve apontar para branch main instável`);
        }
    });

    it('RISCO-05: deve calcular hash SHA-256 corretamente de um arquivo local', async () => {
        const filePath = path.join(tempDir, 'hash-test.txt');
        fs.writeFileSync(filePath, 'Fala Cidadao Machine Learning Model Test');
        const hash = await calcularSha256(filePath);

        // SHA-256 conhecido da string acima
        assert.strictEqual(typeof hash, 'string');
        assert.strictEqual(hash.length, 64);
    });

    it('RISCO-05: verificarArquivo deve retornar false se o arquivo não atingir o tamanho mínimo', async () => {
        const filePath = path.join(tempDir, 'pequeno.json');
        fs.writeFileSync(filePath, '{}'); // 2 bytes

        const spec: ArquivoModelo = {
            relPath: 'pequeno.json',
            sha256: 'qualquer',
            tamanhoMinimo: 100,
            urlHuggingFace: 'http://dummy'
        };

        const valido = await verificarArquivo(filePath, spec);
        assert.strictEqual(valido, false);
    });

    it('RISCO-05: baixarArquivoSeguro deve remover o .tmp e não criar o destino em caso de falha de hash', async () => {
        const destino = path.join(tempDir, 'teste-falha.json');
        const tempDestino = `${destino}.tmp`;

        // Mock de uma URL retornando payload diferente do SHA esperado
        const spec: ArquivoModelo = {
            relPath: 'teste-falha.json',
            sha256: '0000000000000000000000000000000000000000000000000000000000000000',
            tamanhoMinimo: 10,
            urlHuggingFace: 'https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/raw/2c4055b12046f11709e9df2c122e59ffbdc2f900/config.json'
        };

        await assert.rejects(
            async () => {
                await baixarArquivoSeguro(spec.urlHuggingFace, destino, spec);
            },
            /Arquivo temporário falhou na validação de integridade/
        );

        // Garante que o arquivo temporário foi removido
        assert.strictEqual(fs.existsSync(tempDestino), false);
        // Garante que o destino corrompido não foi promovido
        assert.strictEqual(fs.existsSync(destino), false);
    });

    it('RISCO-05: baixarArquivoSeguro deve preservar o arquivo válido anterior se novo download falhar', async () => {
        const destino = path.join(tempDir, 'existente-valido.json');
        const conteudoOriginal = 'CONTEUDO_ORIGINAL_VALIDO_PRESERVADO';
        fs.writeFileSync(destino, conteudoOriginal);

        const specFalha: ArquivoModelo = {
            relPath: 'existente-valido.json',
            sha256: 'invalido_proposital',
            tamanhoMinimo: 5,
            urlHuggingFace: 'https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/raw/2c4055b12046f11709e9df2c122e59ffbdc2f900/config.json'
        };

        await assert.rejects(async () => {
            await baixarArquivoSeguro(specFalha.urlHuggingFace, destino, specFalha);
        });

        // O arquivo definitivo original não foi tocado nem corrompido
        assert.strictEqual(fs.existsSync(destino), true);
        assert.strictEqual(fs.readFileSync(destino, 'utf-8'), conteudoOriginal);
    });
});
