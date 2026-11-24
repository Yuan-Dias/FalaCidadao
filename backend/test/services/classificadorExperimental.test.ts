import { describe, it, before } from 'node:test';
import assert from 'node:assert';
import { classificadorExperimentalService } from '../../src/services/classificadorExperimentalService.js';
import { SetorMunicipal } from '@falacidadao/shared';

describe('classificadorExperimentalService - Base Expandida e MaxSim', () => {

    before(async () => {
        const ok = await classificadorExperimentalService.inicializar();
        assert.strictEqual(ok, true, 'O classificador experimental deve inicializar com sucesso.');
    });

    describe('Mecanismo de Bônus Léxico Morfológico', () => {
        it('deve casar termos no plural sem erro de fronteira de palavra', () => {
            const termos = [
                { radical: 'galh', variacoes: ['galho', 'galhos'] },
                { radical: 'arvor', variacoes: ['arvore', 'arvores'] }
            ];

            const resPlural = classificadorExperimentalService.calcularBonusLexicoAprimorado(
                'Os galhos das árvores estão caindo',
                termos
            );
            assert.strictEqual(resPlural.bonus, 0.08, 'Deve atingir teto de 0.08 com 2 termos casados no plural');
            assert.ok(resPlural.termosCasados.length >= 2);
        });

        it('não deve casar falsos cognatos por sufixação indevida de verbos em substantivos', () => {
            const termos = [
                { radical: 'encost', variacoes: ['encosta', 'encostas'] }
            ];

            const res = classificadorExperimentalService.calcularBonusLexicoAprimorado(
                'O galho está encostando no fio',
                termos
            );
            assert.strictEqual(res.bonus, 0, 'Não deve casar encostando com encosta');
            assert.strictEqual(res.termosCasados.length, 0);
        });

        it('deve casar variações verbais explícitas cadastradas', () => {
            const termos = [
                { radical: 'vazam', variacoes: ['vazamento', 'vazamentos', 'vazando', 'vaza'] }
            ];

            const res = classificadorExperimentalService.calcularBonusLexicoAprimorado(
                'Tá vazando água na calçada',
                termos
            );
            assert.strictEqual(res.bonus, 0.04);
            assert.ok(res.termosCasados.includes('vazando'));
        });
    });

    describe('Classificação com MaxSim em Casos Críticos', () => {
        it('deve classificar com sucesso "Queda de árvore" para Meio Ambiente', async () => {
            const res = await classificadorExperimentalService.classificar('Queda de árvore.');
            assert.strictEqual(res.statusDecisao, 'RECOMENDADO');
            assert.strictEqual(res.setorSugerido, SetorMunicipal.MEIO_AMBIENTE);
            assert.ok(res.score >= 0.52, `Score deve ser >= 0.52 (obtido: ${res.score})`);
            assert.ok(res.margem >= 0.05, `Margem deve ser >= 0.05 (obtido: ${res.margem})`);
        });

        it('deve classificar com sucesso "A árvore caiu" para Meio Ambiente', async () => {
            const res = await classificadorExperimentalService.classificar('A árvore caiu.');
            assert.strictEqual(res.statusDecisao, 'RECOMENDADO');
            assert.strictEqual(res.setorSugerido, SetorMunicipal.MEIO_AMBIENTE);
        });

        it('deve classificar com sucesso "Tá vazando água" para Saneamento', async () => {
            const res = await classificadorExperimentalService.classificar('Tá vazando água.');
            assert.strictEqual(res.statusDecisao, 'RECOMENDADO');
            assert.strictEqual(res.setorSugerido, SetorMunicipal.SANEAMENTO);
        });

        it('deve classificar com sucesso "O poste apagou" para Iluminação Pública', async () => {
            const res = await classificadorExperimentalService.classificar('O poste apagou.');
            assert.strictEqual(res.statusDecisao, 'RECOMENDADO');
            assert.strictEqual(res.setorSugerido, SetorMunicipal.ILUMINACAO_PUBLICA);
        });

        it('deve classificar com sucesso "O bueiro está entupido" para Saneamento', async () => {
            const res = await classificadorExperimentalService.classificar('O bueiro está entupido.');
            assert.strictEqual(res.statusDecisao, 'RECOMENDADO');
            assert.strictEqual(res.setorSugerido, SetorMunicipal.SANEAMENTO);
        });

        it('deve se abster em textos muito curtos ou sem sentido', async () => {
            const res = await classificadorExperimentalService.classificar('olá');
            assert.strictEqual(res.statusDecisao, 'ABSTENCAO');
            assert.strictEqual(res.setorSugerido, null);
        });
    });

    describe('Classificação Comparativa entre Produção e Experimental', () => {
        it('deve retornar comparativo estruturado sem alterar estado de produção', async () => {
            const comp = await classificadorExperimentalService.classificarComparativo('Queda de árvore.');
            assert.ok(comp.producao, 'Deve conter resultado de produção');
            assert.ok(comp.experimental, 'Deve conter resultado experimental');
            assert.strictEqual(comp.experimental.setorSugerido, SetorMunicipal.MEIO_AMBIENTE);
            assert.ok(comp.diferencaScore > 0, 'Experimental deve ter score superior ao de produção em relato curto');
        });
    });
});
