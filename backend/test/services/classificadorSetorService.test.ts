import { describe, it, before } from 'node:test';
import assert from 'node:assert';
import {
    classificadorSetorService,
    cosineSimilarity,
    normalizarTextoClassificacao,
    calcularBonusLexico,
    clampScoreExibicao
} from '../../src/services/classificadorSetorService.js';
import { StatusProcessamentoClassificacao, StatusRevisaoClassificacao } from '@falacidadao/shared';

describe('classificadorSetorService - Motor Semântico Inteligente', () => {

    describe('Funções Matemáticas, Pré-Processamento e Clipping', () => {
        it('cosineSimilarity deve calcular similaridade correta entre vetores', () => {
            const v1 = [1, 0, 0];
            const v2 = [1, 0, 0];
            const v3 = [0, 1, 0];
            const v4 = [-1, 0, 0];
            const vZero = [0, 0, 0];

            assert.strictEqual(Math.round(cosineSimilarity(v1, v2) * 1000) / 1000, 1);
            assert.strictEqual(cosineSimilarity(v1, v3), 0);
            assert.strictEqual(Math.round(cosineSimilarity(v1, v4) * 1000) / 1000, -1);
            assert.strictEqual(cosineSimilarity(v1, vZero), 0);
        });

        it('normalizarTextoClassificacao deve limpar quebras e espaços sem perder palavras', () => {
            const entrada = '  Poste   com lâmpada \n\n queimada \t na rua.  ';
            const esperado = 'Poste com lâmpada queimada na rua.';
            assert.strictEqual(normalizarTextoClassificacao(entrada), esperado);
        });

        it('calcularBonusLexico deve somar bônus moderado e respeitar o teto de 0.08', () => {
            const palavrasChave = ['lampada', 'poste', 'iluminacao'];
            
            // 1 palavra-chave -> 0.04
            const bonus1 = calcularBonusLexico('troca de poste na esquina', palavrasChave);
            assert.strictEqual(bonus1, 0.04);

            // 2 palavras-chave -> 0.08 (teto)
            const bonus2 = calcularBonusLexico('troca de poste com lampada quebrada', palavrasChave);
            assert.strictEqual(bonus2, 0.08);

            // 3 palavras-chave -> 0.08 (respeita teto máximo)
            const bonus3 = calcularBonusLexico('lampada de poste sem iluminacao', palavrasChave);
            assert.strictEqual(bonus3, 0.08);

            // Nenhuma palavra-chave -> 0.00
            const bonusZero = calcularBonusLexico('solicito informacao sobre certidao', palavrasChave);
            assert.strictEqual(bonusZero, 0);
        });

        it('calcularBonusLexico deve ser insensível a acentos e maiúsculas', () => {
            const palavrasChave = ['lampada', 'esgoto'];
            const bonus = calcularBonusLexico('LÂMPADA apagada', palavrasChave);
            assert.strictEqual(bonus, 0.04);
        });

        it('clampScoreExibicao deve limitar 1.0142 estritamente a 1.0', () => {
            assert.strictEqual(clampScoreExibicao(1.0142), 1.0);
            assert.strictEqual(clampScoreExibicao(1.08), 1.0);
            assert.strictEqual(clampScoreExibicao(2.5), 1.0);
        });

        it('clampScoreExibicao deve preservar scores válidos no intervalo [0, 1]', () => {
            assert.strictEqual(clampScoreExibicao(0.85), 0.85);
            assert.strictEqual(clampScoreExibicao(0.52), 0.52);
            assert.strictEqual(clampScoreExibicao(0.7123), 0.7123);
        });

        it('clampScoreExibicao deve preservar zero exato', () => {
            assert.strictEqual(clampScoreExibicao(0), 0);
            assert.strictEqual(clampScoreExibicao(0.0), 0);
        });

        it('clampScoreExibicao deve limitar valores negativos a 0', () => {
            assert.strictEqual(clampScoreExibicao(-0.15), 0);
            assert.strictEqual(clampScoreExibicao(-1.0), 0);
        });
    });

    describe('Inicialização e Operação do Modelo Local', () => {
        before(async () => {
            await classificadorSetorService.inicializar();
        });

        it('deve inicializar com sucesso a partir dos artefatos locais em CPU', () => {
            assert.strictEqual(classificadorSetorService.isDisponivel(), true);
            const status = classificadorSetorService.getStatus();
            assert.strictEqual(status.inicializado, true);
            assert.strictEqual(status.disponivel, true);
            assert.strictEqual(status.erro, null);
        });

        it('deve classificar corretamente manifestação clara de Iluminação Pública', async () => {
            const texto = 'A lâmpada do poste em frente ao número 100 queimou e a rua está totalmente escura.';
            const sugestao = await classificadorSetorService.classificar(texto);

            assert.strictEqual(sugestao.statusProcessamento, StatusProcessamentoClassificacao.CONCLUIDA);
            assert.strictEqual(sugestao.setorSugerido, 'Iluminação Pública');
            assert.strictEqual(sugestao.statusRevisao, StatusRevisaoClassificacao.AGUARDANDO_REVISAO);
            assert.ok(sugestao.score !== null && sugestao.score >= 0.52);
            assert.ok(sugestao.score <= 1.0, 'Score de apresentação nunca pode exceder 1.0');
            assert.ok(sugestao.margem !== null && sugestao.margem >= 0.05);
            assert.strictEqual(sugestao.metodo, 'minilm_hibrido');

            // Verifica alternativas
            assert.ok(Array.isArray(sugestao.alternativas));
            sugestao.alternativas.forEach((alt) => {
                assert.ok(alt.score <= 1.0, 'Alternativa não pode exceder 1.0');
                assert.ok(alt.score >= 0, 'Alternativa não pode ser negativa');
            });
        });

        it('deve resolver conflito concorrente de Dengue vs Água Parada apontando Saúde', async () => {
            const texto = 'Tem água parada acumulada no terreno baldio gerando foco do mosquito da dengue e risco de doença.';
            const sugestao = await classificadorSetorService.classificar(texto);

            assert.strictEqual(sugestao.statusProcessamento, StatusProcessamentoClassificacao.CONCLUIDA);
            assert.strictEqual(sugestao.setorSugerido, 'Saúde');
            assert.ok(sugestao.score !== null && sugestao.score >= 0.52);
            assert.ok(sugestao.score <= 1.0);
        });

        it('deve acionar abstenção matemática para relato muito curto ou vago', async () => {
            const textoCurto = 'rua';
            const sugestaoCurto = await classificadorSetorService.classificar(textoCurto);

            assert.strictEqual(sugestaoCurto.statusProcessamento, StatusProcessamentoClassificacao.ABSTENCAO);
            assert.strictEqual(sugestaoCurto.setorSugerido, null);
            assert.strictEqual(sugestaoCurto.statusRevisao, StatusRevisaoClassificacao.ENCAMINHADA_TRIAGEM_MANUAL);

            const textoVago = 'Uma vergonha a situação desse bairro ninguém faz nada.';
            const sugestaoVago = await classificadorSetorService.classificar(textoVago);

            assert.strictEqual(sugestaoVago.statusProcessamento, StatusProcessamentoClassificacao.ABSTENCAO);
            assert.strictEqual(sugestaoVago.setorSugerido, null);
            assert.strictEqual(sugestaoVago.statusRevisao, StatusRevisaoClassificacao.ENCAMINHADA_TRIAGEM_MANUAL);
        });

        it('deve garantir que manifestações com casamento perfeito de termos e cosseno alto sejam limitadas a 1.0 sem alterar decisão e margem', async () => {
            // "Poste com lâmpada apagada" casa com 'poste' e 'lampada' (+0.08 de bônus léxico)
            const textoExato = 'Poste de iluminação pública com lâmpada apagada na rua escura';
            const sugestao = await classificadorSetorService.classificar(textoExato);

            assert.strictEqual(sugestao.statusProcessamento, StatusProcessamentoClassificacao.CONCLUIDA);
            assert.strictEqual(sugestao.setorSugerido, 'Iluminação Pública');
            assert.ok(sugestao.score !== null && sugestao.score <= 1.0, `Score apresentado (${sugestao.score}) deve ser <= 1.0`);
            assert.ok(sugestao.margem !== null && sugestao.margem > 0, 'Margem deve ser preservada estritamente com base nos scores brutos');
        });
    });
});
