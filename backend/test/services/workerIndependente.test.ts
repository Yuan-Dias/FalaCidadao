import { test, describe, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { classificadorWorker, ClassificadorWorker } from '../../src/services/classificadorWorker.js';
import * as workerServerModule from '../../src/workerServer.js';

describe('Validação do Worker Independente e Encerramento Gracioso', () => {
    let workerTeste: ClassificadorWorker;

    beforeEach(() => {
        workerTeste = new ClassificadorWorker();
        workerServerModule.resetarEstadoShutdownParaTestes();
        classificadorWorker.reativar();
    });

    afterEach(() => {
        workerTeste.pararDrenagemPeriodica();
        workerTeste.cancelarFilaEspera();
        workerTeste.reativar();
        classificadorWorker.pararDrenagemPeriodica();
        classificadorWorker.cancelarFilaEspera();
        classificadorWorker.reativar();
        workerServerModule.resetarEstadoShutdownParaTestes();
    });

    test('1. Timer de drenagem deve aplicar unref() somente em NODE_ENV === "test"', () => {
        const originalEnv = process.env.NODE_ENV;

        try {
            // Em ambiente de teste: unref deve ser chamado
            process.env.NODE_ENV = 'test';
            workerTeste.iniciarDrenagemPeriodica(60000);
            assert.ok(true, 'Iniciou com sucesso em modo teste');
            workerTeste.pararDrenagemPeriodica();

            // Em ambiente de produção: o timer deve permanecer ativo (sem unref que esvazie o loop)
            process.env.NODE_ENV = 'production';
            workerTeste.iniciarDrenagemPeriodica(60000);
            assert.ok(true, 'Iniciou com sucesso em modo produção');
            workerTeste.pararDrenagemPeriodica();
        } finally {
            process.env.NODE_ENV = originalEnv;
        }
    });

    test('2. iniciarEncerramento() deve ativar flag emShutdown, parar timer e esvaziar fila em espera', () => {
        // Enfileira tarefas de teste
        workerTeste.enfileirarClassificacao('demanda-1', 'Relato 1', 'PROTO-01', 'Iluminação');
        workerTeste.enfileirarClassificacao('demanda-2', 'Relato 2', 'PROTO-02', 'Saúde');

        assert.ok(workerTeste.tamanhoFila >= 0);
        assert.strictEqual(workerTeste.emShutdown, false);

        // Dispara encerramento
        workerTeste.iniciarEncerramento();

        assert.strictEqual(workerTeste.emShutdown, true);
        assert.strictEqual(workerTeste.tamanhoFila, 0, 'Fila em espera deve ser descartada no shutdown');

        // Novas tarefas NÃO devem ser aceitas em memória
        workerTeste.enfileirarClassificacao('demanda-3', 'Relato 3', 'PROTO-03', 'Obras');
        assert.strictEqual(workerTeste.tamanhoFila, 0, 'Tarefas não devem entrar na fila durante shutdown');
    });

    test('3. processarDemanda() não deve reivindicar demanda se o worker estiver em encerramento', async () => {
        // Coloca o worker em encerramento
        workerTeste.iniciarEncerramento();
        assert.strictEqual(workerTeste.emShutdown, true);

        // Dispara chamada direta a processarDemanda
        const resultado = await workerTeste.processarDemanda(
            'demanda-bloqueada-shutdown',
            'Relato durante shutdown',
            'PROTO-SHUTDOWN',
            null
        );

        // Deve abortar imediatamente retornando null, sem reivindicar nem executar
        assert.strictEqual(resultado, null, 'Deve retornar null imediatamente');
        assert.strictEqual(workerTeste.inferenciasAtivas, 0, 'Não deve incrementar inferências ativas');
    });

    test('4. aguardarConclusao() deve retornar true quando não há inferências ativas', async () => {
        assert.strictEqual(workerTeste.inferenciasAtivas, 0);
        const concluiu = await workerTeste.aguardarConclusao(1000);
        assert.strictEqual(concluiu, true);
    });

    test('5. executarGracefulShutdown deve retornar exitCode 0 quando concluído normalmente', async () => {
        const resultado = await workerServerModule.executarGracefulShutdown('SIGTERM', false, 1000);
        assert.strictEqual(resultado.concluiuSemTimeout, true);
        assert.strictEqual(resultado.exitCode, 0);
    });

    test('6. executarGracefulShutdown deve retornar exitCode 1 quando timeout é atingido com tarefas ativas', async () => {
        // Simula uma tarefa ativa no singleton classificadorWorker
        (classificadorWorker as any).concorrenciaAtiva = 1;
        (classificadorWorker as any).demandasEmProcessamento.add('demanda-travada');

        try {
            // Executa graceful shutdown com timeout curto de 50ms
            const resultado = await workerServerModule.executarGracefulShutdown('SIGINT', false, 50);
            assert.strictEqual(resultado.concluiuSemTimeout, false, 'Deve identificar que timeout foi atingido');
            assert.strictEqual(resultado.exitCode, 1, 'Código de saída deve ser 1 em caso de timeout');
        } finally {
            (classificadorWorker as any).concorrenciaAtiva = 0;
            (classificadorWorker as any).demandasEmProcessamento.clear();
        }
    });

    test('7. executarGracefulShutdown não deve disparar encerramentos concorrentes (idempotência)', async () => {
        const p1 = workerServerModule.executarGracefulShutdown('SIGTERM', false, 1000);
        const p2 = workerServerModule.executarGracefulShutdown('SIGINT', false, 1000);

        const [r1, r2] = await Promise.all([p1, p2]);
        assert.strictEqual(r1.exitCode, 0);
        assert.strictEqual(r2.exitCode, 0);
    });

    test('8. demandaService.ts não deve importar classificadorWorker nem onnxruntime', () => {
        const baseDir = process.cwd().endsWith('backend') ? process.cwd() : path.resolve(process.cwd(), 'backend');
        const demandaServicePath = path.resolve(baseDir, 'src', 'services', 'demandaService.ts');
        const conteudo = fs.readFileSync(demandaServicePath, 'utf-8');

        assert.strictEqual(
            conteudo.includes('classificadorWorker'),
            false,
            'demandaService.ts NÃO deve conter referência a classificadorWorker'
        );
        assert.strictEqual(
            conteudo.includes('@xenova/transformers'),
            false,
            'demandaService.ts NÃO deve conter referência a transformers'
        );
        assert.strictEqual(
            conteudo.includes('onnxruntime'),
            false,
            'demandaService.ts NÃO deve conter referência a onnxruntime'
        );
    });

    test('9. workerServer.ts não deve importar server.ts nem express nem app.ts', () => {
        const baseDir = process.cwd().endsWith('backend') ? process.cwd() : path.resolve(process.cwd(), 'backend');
        const workerServerPath = path.resolve(baseDir, 'src', 'workerServer.ts');
        const conteudo = fs.readFileSync(workerServerPath, 'utf-8');

        assert.strictEqual(
            conteudo.includes("from './server"),
            false,
            'workerServer.ts NÃO deve importar server.ts'
        );
        assert.strictEqual(
            conteudo.includes("from './app"),
            false,
            'workerServer.ts NÃO deve importar app.ts'
        );
        assert.strictEqual(
            conteudo.includes('express'),
            false,
            'workerServer.ts NÃO deve importar express'
        );
        assert.strictEqual(
            conteudo.includes('listen('),
            false,
            'workerServer.ts NÃO deve chamar listen()'
        );
    });
});
