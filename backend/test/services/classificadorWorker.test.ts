import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import { classificadorWorker, ClassificadorWorker } from '../../src/services/classificadorWorker.js';
import { classificadorSetorService } from '../../src/services/classificadorSetorService.js';
import { StatusProcessamentoClassificacao, StatusRevisaoClassificacao } from '@falacidadao/shared';
import { db } from '../../src/config/firebase.js';
import {
    atualizarClassificacaoDemanda,
    buscarDemandasPendentesClassificacao,
    reivindicarDemandaParaClassificacao,
    finalizarClassificacaoDemanda,
    buscarDemandasPendentesPaginadas
} from '../../src/repositories/demandaRepository.js';
import { CLASSIFICADOR_CONFIG } from '../../src/config/classificadorConfig.js';
import { AppError } from '../../src/utils/AppError.js';

describe('classificadorWorker - Processamento Assíncrono e Resiliência', () => {
    const docsCriados: string[] = [];

    before(async () => {
        await classificadorSetorService.inicializar();
    });

    after(async () => {
        classificadorWorker.pararDrenagemPeriodica();
        // Limpeza dos documentos de teste gerados
        for (const id of docsCriados) {
            try {
                await db.collection('demandas').doc(id).delete();
                // Limpa também eventuais registros em classificacoes_feedback
                const feedSnaps = await db.collection('classificacoes_feedback').where('demandaId', '==', id).get();
                for (const f of feedSnaps.docs) {
                    await f.ref.delete();
                }
            } catch {
                // Silencia erros de limpeza
            }
        }
    });

    it('deve processar uma demanda assincronamente e persistir no Firestore', async () => {
        const descricao = 'Poste com lâmpada queimada na rua principal em frente ao mercado';
        const protocolo = '2026999001';
        const setorDefinitivo = 'Iluminação Pública';

        const docRef = db.collection('demandas').doc();
        docsCriados.push(docRef.id);
        await docRef.set({
            protocolo,
            descricao,
            setor: setorDefinitivo,
            status: 'PENDENTE',
            status_classificacao: StatusProcessamentoClassificacao.PENDENTE,
            data_criacao: new Date().toISOString()
        });

        const sugestao = await classificadorWorker.processarDemanda(
            docRef.id,
            descricao,
            protocolo,
            setorDefinitivo
        );

        assert.ok(sugestao !== null);
        assert.strictEqual(sugestao.statusProcessamento, StatusProcessamentoClassificacao.CONCLUIDA);
        assert.strictEqual(sugestao.setorSugerido, 'Iluminação Pública');
        assert.strictEqual(sugestao.statusRevisao, StatusRevisaoClassificacao.AGUARDANDO_REVISAO);
        assert.ok(sugestao.score !== null && sugestao.score >= 0.52);

        // Verifica no Firestore se foi persistido corretamente
        const docSnap = await docRef.get();
        assert.ok(docSnap.exists);
        const data = docSnap.data()!;
        assert.strictEqual(data.status_classificacao, StatusProcessamentoClassificacao.CONCLUIDA);
        assert.strictEqual(data.sugestaoClassificacao.setorSugerido, 'Iluminação Pública');
        // REGRA MANDATÓRIA: o campo 'setor' definitivo permanece 'Iluminação Pública'
        assert.strictEqual(data.setor, setorDefinitivo);
    });

    it('deve aplicar controle de concorrência e ignorar chamada duplicada simultânea', async () => {
        const descricao = 'Cano de esgoto estourado vazando na calçada';
        const protocolo = '2026999002';
        const setorDefinitivo = 'Saneamento';

        const docRef = db.collection('demandas').doc();
        docsCriados.push(docRef.id);
        await docRef.set({
            protocolo,
            descricao,
            setor: setorDefinitivo,
            status: 'PENDENTE',
            status_classificacao: StatusProcessamentoClassificacao.PENDENTE,
            data_criacao: new Date().toISOString()
        });

        // Dispara duas chamadas concorrentes com o mesmo ID
        const p1 = classificadorWorker.processarDemanda(docRef.id, descricao, protocolo, setorDefinitivo);
        const p2 = classificadorWorker.processarDemanda(docRef.id, descricao, protocolo, setorDefinitivo);

        const [r1, r2] = await Promise.all([p1, p2]);

        // Uma processou e a outra foi barrada pelo controle de concorrência
        assert.ok((r1 !== null && r2 === null) || (r1 === null && r2 !== null));
    });

    it('deve realizar abstenção ativa em demandas vagas sem corromper o setor definitivo', async () => {
        const descricao = 'Socorro prefeitura precisamos de ajuda urgente no bairro';
        const protocolo = '2026999003';
        const setorDefinitivo = 'Geral';

        const docRef = db.collection('demandas').doc();
        docsCriados.push(docRef.id);
        await docRef.set({
            protocolo,
            descricao,
            setor: setorDefinitivo,
            status: 'PENDENTE',
            status_classificacao: StatusProcessamentoClassificacao.PENDENTE,
            data_criacao: new Date().toISOString()
        });

        const sugestao = await classificadorWorker.processarDemanda(
            docRef.id,
            descricao,
            protocolo,
            setorDefinitivo
        );

        assert.ok(sugestao !== null);
        assert.strictEqual(sugestao.statusProcessamento, StatusProcessamentoClassificacao.ABSTENCAO);
        assert.strictEqual(sugestao.setorSugerido, null);
        assert.strictEqual(sugestao.statusRevisao, StatusRevisaoClassificacao.ENCAMINHADA_TRIAGEM_MANUAL);

        const docSnap = await docRef.get();
        const data = docSnap.data()!;
        // REGRA MANDATÓRIA: o campo 'setor' definitivo NÃO é alterado para null ou artificial
        assert.strictEqual(data.setor, 'Geral');
        assert.strictEqual(data.status_classificacao, StatusProcessamentoClassificacao.ABSTENCAO);
    });

    it('deve lidar graciosamente com demandaId vazio ou nulo', async () => {
        const resultado = await classificadorWorker.processarDemanda(
            '',
            'descricao qualquer',
            '2026999004',
            'Geral'
        );
        assert.strictEqual(resultado, null);
    });

    it('atualizarClassificacaoDemanda deve falhar com 404 para ID inexistente e não criar documento órfão', async () => {
        const idInexistente = 'demanda_fantasma_inexistente_99999';

        await assert.rejects(
            async () => {
                await atualizarClassificacaoDemanda(idInexistente, {
                    status_classificacao: StatusProcessamentoClassificacao.PROCESSANDO
                });
            },
            (err: any) => {
                assert.ok(err instanceof AppError);
                assert.strictEqual(err.statusCode, 404);
                return true;
            }
        );

        // Garante que nenhum documento fantasma foi criado no Firestore
        const docSnap = await db.collection('demandas').doc(idInexistente).get();
        assert.strictEqual(docSnap.exists, false);
    });

    it('buscarDemandasPendentesClassificacao deve recuperar demandas em PROCESSANDO com lease expirado e ignorar lease ativo', async () => {
        const agora = Date.now();
        const dezMinutosAtras = new Date(agora - 10 * 60 * 1000).toISOString();
        const umMinutoAtras = new Date(agora - 1 * 60 * 1000).toISOString();

        // Demanda 1: Lease expirado (10 minutos atrás, timeout lease é 5 minutos)
        const docRefExpirado = db.collection('demandas').doc();
        docsCriados.push(docRefExpirado.id);
        await docRefExpirado.set({
            protocolo: '2026999010',
            descricao: 'Buraco gigante na avenida',
            setor: 'Infraestrutura',
            status: 'PENDENTE',
            status_classificacao: StatusProcessamentoClassificacao.PROCESSANDO,
            data_inicio_processamento: dezMinutosAtras,
            data_criacao: dezMinutosAtras
        });

        // Demanda 2: Lease ativo (1 minuto atrás, não deve ser recuperada)
        const docRefAtivo = db.collection('demandas').doc();
        docsCriados.push(docRefAtivo.id);
        await docRefAtivo.set({
            protocolo: '2026999011',
            descricao: 'Lâmpada acesa de dia no poste',
            setor: 'Iluminação Pública',
            status: 'PENDENTE',
            status_classificacao: StatusProcessamentoClassificacao.PROCESSANDO,
            data_inicio_processamento: umMinutoAtras,
            data_criacao: umMinutoAtras
        });

        // Demanda 3: Pendente legítima
        const docRefPendente = db.collection('demandas').doc();
        docsCriados.push(docRefPendente.id);
        await docRefPendente.set({
            protocolo: '2026999012',
            descricao: 'Entulho na calçada',
            setor: 'Limpeza Urbana',
            status: 'PENDENTE',
            status_classificacao: StatusProcessamentoClassificacao.PENDENTE,
            data_criacao: new Date().toISOString()
        });

        const recuperaveis = await buscarDemandasPendentesClassificacao(50, 5 * 60 * 1000);
        const idsRecuperados = recuperaveis.map(d => d.id);

        assert.ok(idsRecuperados.includes(docRefExpirado.id), 'Demanda com lease expirado deve ser recuperada');
        assert.ok(idsRecuperados.includes(docRefPendente.id), 'Demanda PENDENTE deve ser recuperada');
        assert.strictEqual(idsRecuperados.includes(docRefAtivo.id), false, 'Demanda com lease ativo NÃO deve ser recuperada');
    });

    it('RISCO-01: dois workers tentando reivindicar simultaneamente a mesma demanda via transação', async () => {
        const docRef = db.collection('demandas').doc();
        docsCriados.push(docRef.id);
        await docRef.set({
            protocolo: '2026999040',
            descricao: 'Poste quebrado na esquina',
            setor: 'Iluminação Pública',
            status: 'PENDENTE',
            status_classificacao: StatusProcessamentoClassificacao.PENDENTE,
            data_criacao: new Date().toISOString()
        });

        // Dispara duas reivindicações concorrentes reais via transação Firestore
        const r1Promise = reivindicarDemandaParaClassificacao(docRef.id);
        const r2Promise = reivindicarDemandaParaClassificacao(docRef.id);

        const [r1, r2] = await Promise.all([r1Promise, r2Promise]);

        // Exatamente um deve obter sucesso na reivindicação e o outro deve falhar
        assert.strictEqual(r1.reivindicado !== r2.reivindicado, true, 'Apenas um worker pode reivindicar a tarefa atomicamente');
        const vencedor = r1.reivindicado ? r1 : r2;
        const perdedor = r1.reivindicado ? r2 : r1;

        assert.ok(vencedor.executionId, 'Worker vencedor recebe executionId único');
        assert.strictEqual(perdedor.reivindicado, false);
    });

    it('RISCO-01: worker antigo tentando gravar após perder o lease é barrado pelo fencing token', async () => {
        const docRef = db.collection('demandas').doc();
        docsCriados.push(docRef.id);
        await docRef.set({
            protocolo: '2026999041',
            descricao: 'Bueiro entupido',
            setor: 'Saneamento',
            status: 'PENDENTE',
            status_classificacao: StatusProcessamentoClassificacao.PENDENTE,
            data_criacao: new Date().toISOString()
        });

        // 1. Worker A reivindica a demanda e recebe executionId_A
        const claimA = await reivindicarDemandaParaClassificacao(docRef.id, 100); // lease curtíssimo para teste
        assert.strictEqual(claimA.reivindicado, true);
        const executionId_A = claimA.executionId!;

        // Simula expiração do lease no Firestore
        await db.collection('demandas').doc(docRef.id).update({
            data_inicio_processamento: new Date(Date.now() - 10000).toISOString()
        });

        // 2. Worker B assume a demanda após o lease de A expirar e recebe executionId_B
        const claimB = await reivindicarDemandaParaClassificacao(docRef.id, 5000);
        assert.strictEqual(claimB.reivindicado, true);
        const executionId_B = claimB.executionId!;
        assert.notStrictEqual(executionId_A, executionId_B, 'Novo worker recebe novo executionId');

        // 3. Worker B conclui com sucesso e grava resultado
        const gravouB = await finalizarClassificacaoDemanda(docRef.id, executionId_B, {
            status_classificacao: StatusProcessamentoClassificacao.CONCLUIDA,
            sugestaoClassificacao: {
                setorSugerido: 'Saneamento',
                score: 0.85,
                margem: 0.20,
                statusProcessamento: StatusProcessamentoClassificacao.CONCLUIDA,
                statusRevisao: StatusRevisaoClassificacao.AGUARDANDO_REVISAO,
                modeloVersao: CLASSIFICADOR_CONFIG.MODELO_VERSAO,
                catalogoVersao: CLASSIFICADOR_CONFIG.CATALOGO_VERSAO,
                metodo: 'minilm_hibrido',
                dataProcessamento: new Date().toISOString()
            }
        });
        assert.strictEqual(gravouB, true, 'Worker B deve gravar seu resultado com sucesso');

        // 4. Worker A (lento) tenta gravar com seu token obsoleto executionId_A
        const gravouA = await finalizarClassificacaoDemanda(docRef.id, executionId_A, {
            status_classificacao: StatusProcessamentoClassificacao.CONCLUIDA,
            sugestaoClassificacao: {
                setorSugerido: 'Infraestrutura', // resultado incorreto do worker A
                score: 0.60,
                margem: 0.05,
                statusProcessamento: StatusProcessamentoClassificacao.CONCLUIDA,
                statusRevisao: StatusRevisaoClassificacao.AGUARDANDO_REVISAO,
                modeloVersao: CLASSIFICADOR_CONFIG.MODELO_VERSAO,
                catalogoVersao: CLASSIFICADOR_CONFIG.CATALOGO_VERSAO,
                metodo: 'minilm_hibrido',
                dataProcessamento: new Date().toISOString()
            }
        });

        // O resultado de B está protegido! A tentativa de gravação de A deve ser rejeitada!
        assert.strictEqual(gravouA, false, 'Worker A obsoleto deve ter sua gravação rejeitada pelo fencing token');

        // Verifica no Firestore: o resultado gravado permanece o de B ('Saneamento')
        const docSnap = await docRef.get();
        const data = docSnap.data()!;
        assert.strictEqual(data.execution_id, executionId_B);
        assert.strictEqual(data.sugestaoClassificacao.setorSugerido, 'Saneamento');
    });

    it('RISCO-02: drenarDemandasPendentes deve processar em páginas quando existem mais de 20 pendentes', async () => {
        // Cria 22 demandas para testar paginação além do limite de 20
        const loteIds: string[] = [];
        const agora = new Date().toISOString();
        const batch = db.batch();

        for (let i = 1; i <= 22; i++) {
            const ref = db.collection('demandas').doc();
            loteIds.push(ref.id);
            docsCriados.push(ref.id);
            batch.set(ref, {
                protocolo: `20269995${String(i).padStart(2, '0')}`,
                descricao: `Demanda de teste em lote ${i}`,
                setor: 'Geral',
                status: 'PENDENTE',
                status_classificacao: StatusProcessamentoClassificacao.PENDENTE,
                data_criacao: agora
            });
        }
        await batch.commit();

        const pagina1 = await buscarDemandasPendentesPaginadas(10, null);
        assert.ok(pagina1.demandas.length >= 8, 'Primeira página deve conter demandas elegíveis');
        assert.strictEqual(pagina1.temMais, true);
        assert.ok(pagina1.ultimoDocId !== null);

        const pagina2 = await buscarDemandasPendentesPaginadas(10, pagina1.ultimoDocId);
        assert.ok(pagina2.demandas.length >= 8, 'Segunda página deve conter demandas elegíveis');
        assert.strictEqual(pagina2.temMais, true);

        const pagina3 = await buscarDemandasPendentesPaginadas(10, pagina2.ultimoDocId);
        assert.ok(pagina3.demandas.length >= 1, 'Terceira página deve conter o restante das demandas');
    });

    it('RISCO-03: enfileirarClassificacao deve aplicar backpressure seguro quando fila estiver cheia sem perder demanda', () => {
        const workerTeste = new ClassificadorWorker();

        // Enche a fila artificialmente até o limite
        for (let i = 0; i < CLASSIFICADOR_CONFIG.MAX_FILA_MEMORIA; i++) {
            workerTeste.enfileirarClassificacao(
                `demanda_fila_${i}`,
                'Descricao teste',
                `PROTO_${i}`,
                'Geral'
            );
        }

        assert.strictEqual(workerTeste.tamanhoFila, CLASSIFICADOR_CONFIG.MAX_FILA_MEMORIA);

        // Tenta enfileirar além do limite: deve aplicar backpressure sem estourar exceção
        workerTeste.enfileirarClassificacao(
            'demanda_excedente_999',
            'Descricao teste excedente',
            'PROTO_EXCEDENTE',
            'Geral'
        );

        // Fila não ultrapassa o limite seguro em memória
        assert.strictEqual(workerTeste.tamanhoFila, CLASSIFICADOR_CONFIG.MAX_FILA_MEMORIA);
    });

    it('processarDemanda deve transicionar para ERRO quando atinge o limite máximo de tentativas', async () => {
        const docRef = db.collection('demandas').doc();
        docsCriados.push(docRef.id);
        await docRef.set({
            protocolo: '2026999020',
            descricao: 'Teste de exaustão de retentativas',
            setor: 'Geral',
            status: 'PENDENTE',
            status_classificacao: StatusProcessamentoClassificacao.PENDENTE,
            data_criacao: new Date().toISOString()
        });

        const workerTeste = new ClassificadorWorker();
        const metodoOriginal = classificadorSetorService.classificar;
        try {
            classificadorSetorService.classificar = async () => {
                throw new Error('Falha simulada de hardware/ONNX');
            };

            const resultado = await workerTeste.processarDemanda(
                docRef.id,
                'Texto qualquer',
                '2026999020',
                'Geral',
                2 // tentativaAtual = 2 => proximaTentativa = 3 (MAX)
            );

            assert.ok(resultado !== null);
            assert.strictEqual(resultado.statusProcessamento, StatusProcessamentoClassificacao.ERRO);
            assert.strictEqual(resultado.statusRevisao, StatusRevisaoClassificacao.ENCAMINHADA_TRIAGEM_MANUAL);

            const docSnap = await docRef.get();
            const data = docSnap.data()!;
            assert.strictEqual(data.status_classificacao, StatusProcessamentoClassificacao.ERRO);
            assert.strictEqual(data.tentativas_classificacao, 3);
            assert.strictEqual(data.sugestaoClassificacao.statusProcessamento, StatusProcessamentoClassificacao.ERRO);
        } finally {
            classificadorSetorService.classificar = metodoOriginal;
        }
    });

    it('processarDemanda deve reagendar retentativa com backoff se tentativas < MAX_TENTATIVAS_CLASSIFICACAO', async () => {
        const docRef = db.collection('demandas').doc();
        docsCriados.push(docRef.id);
        await docRef.set({
            protocolo: '2026999021',
            descricao: 'Teste de reagendamento de retentativa',
            setor: 'Geral',
            status: 'PENDENTE',
            status_classificacao: StatusProcessamentoClassificacao.PENDENTE,
            data_criacao: new Date().toISOString()
        });

        const workerTeste = new ClassificadorWorker();
        const metodoOriginal = classificadorSetorService.classificar;
        try {
            classificadorSetorService.classificar = async () => {
                throw new Error('Erro temporário de timeout');
            };

            // Primeira tentativa (tentativaAtual = 0)
            const resultado = await workerTeste.processarDemanda(
                docRef.id,
                'Texto de teste',
                '2026999021',
                'Geral',
                0
            );

            // Retorna null indicando que a tarefa foi reagendada
            assert.strictEqual(resultado, null);

            // Verifica no Firestore: deve estar como PENDENTE com tentativas_classificacao = 1
            const docSnap = await docRef.get();
            const data = docSnap.data()!;
            assert.strictEqual(data.status_classificacao, StatusProcessamentoClassificacao.PENDENTE);
            assert.strictEqual(data.tentativas_classificacao, 1);
            assert.ok(data.erro_classificacao?.includes('Erro temporário de timeout'));
        } finally {
            classificadorSetorService.classificar = metodoOriginal;
        }
    });
});
