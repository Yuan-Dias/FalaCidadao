import { describe, it } from 'node:test';
import assert from 'node:assert';
import { sugerirSetor } from '../../src/services/sugestaoSetorService.js';

describe('sugestaoSetorService - Heurística de Triagem por Setores', () => {
    it('deve classificar relatos de Iluminação Pública', () => {
        assert.strictEqual(sugerirSetor('Tem um poste com lampada apagada na rua'), 'Iluminação Pública');
        assert.strictEqual(sugerirSetor('Luminária piscando e falta de luz no poste'), 'Iluminação Pública');
    });

    it('deve classificar relatos de Infraestrutura', () => {
        assert.strictEqual(sugerirSetor('Rua com buraco enorme no asfalto e calçada quebrada'), 'Infraestrutura');
        assert.strictEqual(sugerirSetor('Necessário recapeamento e tapa buraco na avenida'), 'Infraestrutura');
    });

    it('deve classificar relatos de Limpeza Urbana', () => {
        assert.strictEqual(sugerirSetor('Lixo acumulado na esquina e sem coleta de lixo há dias'), 'Limpeza Urbana');
        assert.strictEqual(sugerirSetor('Muitos entulhos e necessidade de varricao'), 'Limpeza Urbana');
    });

    it('deve classificar relatos de Saneamento', () => {
        assert.strictEqual(sugerirSetor('Esgoto a ceu aberto vazando na porta da minha casa'), 'Saneamento');
        assert.strictEqual(sugerirSetor('Vazamento de agua por tubulacao rompida na rua'), 'Saneamento');
    });

    it('deve classificar relatos de Mobilidade Urbana', () => {
        assert.strictEqual(sugerirSetor('Semaforo apagado no cruzamento gerando congestionamento'), 'Mobilidade Urbana');
        assert.strictEqual(sugerirSetor('Falta de sinalizacao na faixa de pedestre'), 'Mobilidade Urbana');
    });

    it('deve classificar relatos de Meio Ambiente', () => {
        assert.strictEqual(sugerirSetor('Poda de arvore e conservacao do jardim na praca'), 'Meio Ambiente');
        assert.strictEqual(sugerirSetor('Animal silvestre abandonado e preservacao da mata'), 'Meio Ambiente');
    });

    it('deve classificar relatos de Saúde', () => {
        assert.strictEqual(sugerirSetor('Surto de dengue e mosquitos atacando moradores'), 'Saúde');
        assert.strictEqual(sugerirSetor('Falta de atendimento e medicamento no posto de saude'), 'Saúde');
    });

    it('deve classificar relatos de Educação', () => {
        assert.strictEqual(sugerirSetor('Falta de professor e merenda estragada na creche municipal'), 'Educação');
    });

    it('deve classificar relatos de Defesa Civil', () => {
        assert.strictEqual(sugerirSetor('Risco iminente de desmoronamento e deslizamento de terra no morro'), 'Defesa Civil');
    });

    it('deve demonstrar a precedência sequencial da cadeia if quando há termos múltiplos', () => {
        // "descarte" aciona Limpeza Urbana antes de Meio Ambiente ser avaliado
        assert.strictEqual(sugerirSetor('Poluicao com descarte no lago'), 'Limpeza Urbana');
        // "agua parada" aciona Saneamento antes de Saúde ser avaliado
        assert.strictEqual(sugerirSetor('Agua parada com dengue no quintal'), 'Saneamento');
    });

    it('deve retornar "Geral" para manifestações sem palavras-chave mapeadas', () => {
        assert.strictEqual(sugerirSetor('Gostaria de parabenizar o prefeito pela reunião de ontem'), 'Geral');
        assert.strictEqual(sugerirSetor('Solicito informações sobre o expediente do dia 15'), 'Geral');
    });

    it('deve ser insensível a maiúsculas, minúsculas e acentuação gráfica', () => {
        assert.strictEqual(sugerirSetor('LÂMPADA QUEIMADA E POSTE APAGADO'), 'Iluminação Pública');
        assert.strictEqual(sugerirSetor('bUrAcO nO aSfAlTo'), 'Infraestrutura');
    });
});
