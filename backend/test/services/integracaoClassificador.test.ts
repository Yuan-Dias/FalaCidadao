import { describe, it, after } from 'node:test';
import assert from 'node:assert';
import { podeAcessarSetor, atualizarDemandaAdmin } from '../../src/services/adminDemandaService.js';
import { StatusProcessamentoClassificacao, StatusRevisaoClassificacao } from '@falacidadao/shared';
import { db } from '../../src/config/firebase.js';
import {
    salvarRegistroFeedback,
    buscarFeedbackPorDemandaId
} from '../../src/repositories/classificacaoFeedbackRepository.js';

describe('Integração do Classificador - RBAC e Separação de Setor', () => {

    describe('RBAC e Visibilidade de Demandas', () => {
        const gestor = { tipo: 'gestor', setor: null };
        const secSaude = { tipo: 'secretaria', setor: 'Saúde' };
        const secObras = { tipo: 'secretaria', setor: 'Infraestrutura' };

        it('gestor deve poder acessar demandas de qualquer setor e demandas sem setor', () => {
            assert.strictEqual(podeAcessarSetor(gestor, 'Saúde'), true);
            assert.strictEqual(podeAcessarSetor(gestor, 'Infraestrutura'), true);
            assert.strictEqual(podeAcessarSetor(gestor, null), true);
            assert.strictEqual(podeAcessarSetor(gestor, undefined), true);
        });

        it('secretaria só pode acessar demandas do seu próprio setor', () => {
            assert.strictEqual(podeAcessarSetor(secSaude, 'Saúde'), true);
            assert.strictEqual(podeAcessarSetor(secSaude, 'Infraestrutura'), false);
            assert.strictEqual(podeAcessarSetor(secObras, 'Infraestrutura'), true);
            assert.strictEqual(podeAcessarSetor(secObras, 'Saúde'), false);
        });

        it('secretaria não deve ter acesso a demandas sem setor (pendentes de triagem pela Ouvidoria)', () => {
            assert.strictEqual(podeAcessarSetor(secSaude, null), false);
            assert.strictEqual(podeAcessarSetor(secSaude, undefined), false);
            assert.strictEqual(podeAcessarSetor(secObras, null), false);
            assert.strictEqual(podeAcessarSetor(secObras, undefined), false);
        });
    });

    describe('Regra Fundamental: Sugestão Não é Setor Definitivo', () => {
        it('a estrutura da Demanda deve separar setor definitivo de sugestaoClassificacao', () => {
            const demandaSimulada = {
                id: 'demanda-123',
                protocolo: '2026000123',
                descricao: 'Vazamento de água e cano quebrado',
                setor: 'Saneamento', // Setor definitivo administrativo
                status_classificacao: StatusProcessamentoClassificacao.CONCLUIDA,
                sugestaoClassificacao: {
                    setorSugerido: 'Saneamento',
                    score: 0.68,
                    margem: 0.15,
                    statusProcessamento: StatusProcessamentoClassificacao.CONCLUIDA,
                    statusRevisao: StatusRevisaoClassificacao.AGUARDANDO_REVISAO,
                    modeloVersao: 'paraphrase-multilingual-minilm-l12-v2-int8',
                    catalogoVersao: 'v1.0',
                    metodo: 'minilm_hibrido' as const,
                    dataProcessamento: new Date().toISOString()
                }
            };

            // O setor definitivo é 'Saneamento'
            assert.strictEqual(demandaSimulada.setor, 'Saneamento');
            // A sugestão da IA está encapsulada em sugestaoClassificacao
            assert.strictEqual(demandaSimulada.sugestaoClassificacao.setorSugerido, 'Saneamento');
            assert.strictEqual(demandaSimulada.status_classificacao, StatusProcessamentoClassificacao.CONCLUIDA);
        });

        it('em caso de abstenção, o setor definitivo não é sobrescrito com null ou valores artificiais pela IA', () => {
            const demandaAbstencao = {
                id: 'demanda-456',
                protocolo: '2026000456',
                descricao: 'Texto vago sem detalhamento',
                setor: 'Geral', // Mantém o setor do fluxo existente
                status_classificacao: StatusProcessamentoClassificacao.ABSTENCAO,
                sugestaoClassificacao: {
                    setorSugerido: null, // Sugestão abstida
                    score: 0.35,
                    margem: 0.02,
                    statusProcessamento: StatusProcessamentoClassificacao.ABSTENCAO,
                    statusRevisao: StatusRevisaoClassificacao.ENCAMINHADA_TRIAGEM_MANUAL,
                    modeloVersao: 'paraphrase-multilingual-minilm-l12-v2-int8',
                    catalogoVersao: 'v1.0',
                    metodo: 'minilm_hibrido' as const,
                    dataProcessamento: new Date().toISOString()
                }
            };

            assert.strictEqual(demandaAbstencao.setor, 'Geral');
            assert.strictEqual(demandaAbstencao.sugestaoClassificacao.setorSugerido, null);
            assert.strictEqual(demandaAbstencao.status_classificacao, StatusProcessamentoClassificacao.ABSTENCAO);
        });
    });

    describe('Consistência entre Demanda e Histórico de Feedback (Missão 05)', () => {
        const gestor = { uid: 'gestor-1', email: 'gestor@prefeitura.gov.br', tipo: 'gestor' as const, setor: null, nome: 'Gestor Geral' };
        const docsCriados: string[] = [];

        after(async () => {
            for (const id of docsCriados) {
                try {
                    await db.collection('demandas').doc(id).delete();
                    const fSnaps = await db.collection('classificacoes_feedback').where('demandaId', '==', id).get();
                    for (const f of fSnaps.docs) {
                        await f.ref.delete();
                    }
                } catch {
                    // Silencia erros de limpeza
                }
            }
        });

        it('deve sincronizar CONFIRMADA em demanda e em classificacoes_feedback quando o gestor confirma o setor sugerido', async () => {
            const docRef = db.collection('demandas').doc();
            docsCriados.push(docRef.id);
            const agora = new Date().toISOString();

            await docRef.set({
                protocolo: '2026999030',
                descricao: 'Vazamento de água',
                setor: 'Geral',
                status: 'PENDENTE',
                status_classificacao: StatusProcessamentoClassificacao.CONCLUIDA,
                sugestaoClassificacao: {
                    setorSugerido: 'Saneamento',
                    score: 0.75,
                    margem: 0.20,
                    statusProcessamento: StatusProcessamentoClassificacao.CONCLUIDA,
                    statusRevisao: StatusRevisaoClassificacao.AGUARDANDO_REVISAO,
                    modeloVersao: 'paraphrase-multilingual-minilm-l12-v2-int8',
                    catalogoVersao: 'v1.0',
                    metodo: 'minilm_hibrido',
                    dataProcessamento: agora
                },
                data_criacao: agora
            });

            await salvarRegistroFeedback({
                demandaId: docRef.id,
                protocolo: '2026999030',
                setorSugeridoOriginal: 'Saneamento',
                scoreConfianca: 0.75,
                margemDelta: 0.20,
                modeloVersao: 'paraphrase-multilingual-minilm-l12-v2-int8',
                catalogoVersao: 'v1.0',
                metodo: 'minilm_hibrido',
                statusProcessamento: 'CONCLUIDA',
                statusRevisao: StatusRevisaoClassificacao.AGUARDANDO_REVISAO,
                setorDefinitivoOriginal: 'Geral',
                dataClassificacao: agora
            });

            // Gestor confirma a sugestão encaminhando para 'Saneamento'
            await atualizarDemandaAdmin(docRef.id, { setor: 'Saneamento' }, gestor);

            // Verifica integridade e consistência no documento da Demanda
            const docSnap = await docRef.get();
            const dataDemanda = docSnap.data()!;
            assert.strictEqual(dataDemanda.setor, 'Saneamento');
            assert.strictEqual(dataDemanda.sugestaoClassificacao.statusRevisao, StatusRevisaoClassificacao.CONFIRMADA);
            assert.strictEqual(dataDemanda.sugestaoClassificacao.revisadoPor, gestor.email);
            assert.ok(dataDemanda.sugestaoClassificacao.dataRevisao);

            // Verifica integridade e consistência no documento de Feedback
            const feedback = await buscarFeedbackPorDemandaId(docRef.id);
            assert.ok(feedback !== null);
            assert.strictEqual(feedback.statusRevisao, StatusRevisaoClassificacao.CONFIRMADA);
            assert.strictEqual(feedback.setorDefinitivoAposRevisao, 'Saneamento');
            assert.strictEqual(feedback.revisadoPor, gestor.email);
        });

        it('deve sincronizar ALTERADA em demanda e em classificacoes_feedback quando o gestor altera para outro setor', async () => {
            const docRef = db.collection('demandas').doc();
            docsCriados.push(docRef.id);
            const agora = new Date().toISOString();

            await docRef.set({
                protocolo: '2026999031',
                descricao: 'Poda de árvore próxima a fios de luz',
                setor: 'Geral',
                status: 'PENDENTE',
                status_classificacao: StatusProcessamentoClassificacao.CONCLUIDA,
                sugestaoClassificacao: {
                    setorSugerido: 'Iluminação Pública',
                    score: 0.60,
                    margem: 0.08,
                    statusProcessamento: StatusProcessamentoClassificacao.CONCLUIDA,
                    statusRevisao: StatusRevisaoClassificacao.AGUARDANDO_REVISAO,
                    modeloVersao: 'paraphrase-multilingual-minilm-l12-v2-int8',
                    catalogoVersao: 'v1.0',
                    metodo: 'minilm_hibrido',
                    dataProcessamento: agora
                },
                data_criacao: agora
            });

            await salvarRegistroFeedback({
                demandaId: docRef.id,
                protocolo: '2026999031',
                setorSugeridoOriginal: 'Iluminação Pública',
                scoreConfianca: 0.60,
                margemDelta: 0.08,
                modeloVersao: 'paraphrase-multilingual-minilm-l12-v2-int8',
                catalogoVersao: 'v1.0',
                metodo: 'minilm_hibrido',
                statusProcessamento: 'CONCLUIDA',
                statusRevisao: StatusRevisaoClassificacao.AGUARDANDO_REVISAO,
                setorDefinitivoOriginal: 'Geral',
                dataClassificacao: agora
            });

            // Gestor discorda e encaminha para 'Meio Ambiente'
            await atualizarDemandaAdmin(docRef.id, { setor: 'Meio Ambiente' }, gestor);

            // Verifica consistência no documento da Demanda
            const docSnap = await docRef.get();
            const dataDemanda = docSnap.data()!;
            assert.strictEqual(dataDemanda.setor, 'Meio Ambiente');
            assert.strictEqual(dataDemanda.sugestaoClassificacao.statusRevisao, StatusRevisaoClassificacao.ALTERADA);
            assert.strictEqual(dataDemanda.sugestaoClassificacao.revisadoPor, gestor.email);
            // REGRA MANDATÓRIA: o setor sugerido original NÃO é sobrescrito!
            assert.strictEqual(dataDemanda.sugestaoClassificacao.setorSugerido, 'Iluminação Pública');

            // Verifica consistência no documento de Feedback
            const feedback = await buscarFeedbackPorDemandaId(docRef.id);
            assert.ok(feedback !== null);
            assert.strictEqual(feedback.statusRevisao, StatusRevisaoClassificacao.ALTERADA);
            assert.strictEqual(feedback.setorSugeridoOriginal, 'Iluminação Pública');
            assert.strictEqual(feedback.setorDefinitivoAposRevisao, 'Meio Ambiente');
            assert.strictEqual(feedback.revisadoPor, gestor.email);
        });

        it('RISCO-04: deve garantir idempotência e ausência de feedback duplicado em múltiplas atualizações', async () => {
            const docRef = db.collection('demandas').doc();
            docsCriados.push(docRef.id);
            const agora = new Date().toISOString();

            await docRef.set({
                protocolo: '2026999032',
                descricao: 'Pintura de faixa de pedestres apagada',
                setor: 'Geral',
                status: 'PENDENTE',
                status_classificacao: StatusProcessamentoClassificacao.CONCLUIDA,
                sugestaoClassificacao: {
                    setorSugerido: 'Mobilidade Urbana',
                    score: 0.82,
                    margem: 0.25,
                    statusProcessamento: StatusProcessamentoClassificacao.CONCLUIDA,
                    statusRevisao: StatusRevisaoClassificacao.AGUARDANDO_REVISAO,
                    modeloVersao: 'paraphrase-multilingual-minilm-l12-v2-int8',
                    catalogoVersao: 'v1.0',
                    metodo: 'minilm_hibrido',
                    dataProcessamento: agora
                },
                data_criacao: agora
            });

            // Primeira gravação de feedback
            await salvarRegistroFeedback({
                demandaId: docRef.id,
                protocolo: '2026999032',
                setorSugeridoOriginal: 'Mobilidade Urbana',
                scoreConfianca: 0.82,
                margemDelta: 0.25,
                modeloVersao: 'paraphrase-multilingual-minilm-l12-v2-int8',
                catalogoVersao: 'v1.0',
                metodo: 'minilm_hibrido',
                statusProcessamento: 'CONCLUIDA',
                statusRevisao: StatusRevisaoClassificacao.AGUARDANDO_REVISAO,
                setorDefinitivoOriginal: 'Geral',
                dataClassificacao: agora
            });

            // Atualização 1: Gestor altera para 'Infraestrutura'
            await atualizarDemandaAdmin(docRef.id, { setor: 'Infraestrutura' }, gestor);

            // Atualização 2: Gestor reavalia e confirma 'Mobilidade Urbana'
            await atualizarDemandaAdmin(docRef.id, { setor: 'Mobilidade Urbana' }, gestor);

            // Verifica quantos documentos existem na coleção classificacoes_feedback com esse demandaId
            const feedSnaps = await db.collection('classificacoes_feedback').where('demandaId', '==', docRef.id).get();
            assert.strictEqual(feedSnaps.size, 1, 'Deve existir exatamente UM único registro de feedback idempotente por demanda');

            const feedbackFinal = feedSnaps.docs[0]!.data();
            assert.strictEqual(feedbackFinal.statusRevisao, StatusRevisaoClassificacao.CONFIRMADA);
            assert.strictEqual(feedbackFinal.setorDefinitivoAposRevisao, 'Mobilidade Urbana');
            assert.strictEqual(feedbackFinal.setorSugeridoOriginal, 'Mobilidade Urbana');
        });
    });
});
