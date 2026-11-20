import { describe, it } from 'node:test';
import assert from 'node:assert';
import { montarUsuarioAdmin } from '../../src/middleware/authMiddleware.js';
import { podeAcessarSetor } from '../../src/services/adminDemandaService.js';
import { contarPorSetor } from '../../src/controllers/adminController.js';

describe('montarUsuarioAdmin (na dúvida, nega)', () => {
    const montar = (dados: Record<string, unknown>) => montarUsuarioAdmin('uid-1', 'a@x.gov.br', dados);

    it('gestor sem setor é permitido', () => {
        assert.deepStrictEqual(montar({ tipo: 'gestor', setor: null }), {
            uid: 'uid-1', email: 'a@x.gov.br', nome: null, setor: null, tipo: 'gestor',
        });
    });

    it('nome e setor chegam aparados', () => {
        const u = montar({ tipo: 'secretaria', setor: ' Saúde ', nome: '  Ana Lima ' });
        assert.strictEqual(u?.setor, 'Saúde');
        assert.strictEqual(u?.nome, 'Ana Lima');
    });

    it('secretaria sem setor é recusada', () => {
        assert.strictEqual(montar({ tipo: 'secretaria' }), null);
        assert.strictEqual(montar({ tipo: 'secretaria', setor: null }), null);
        assert.strictEqual(montar({ tipo: 'secretaria', setor: '   ' }), null);
        assert.strictEqual(montar({ tipo: 'secretaria', setor: 42 }), null);
    });

    it('tipo vazio não vira mais secretaria', () => {
        assert.strictEqual(montar({ setor: 'Saúde' }), null);
        assert.strictEqual(montar({ tipo: '', setor: 'Saúde' }), null);
        assert.strictEqual(montar({ tipo: null, setor: 'Saúde' }), null);
    });

    it('tipo desconhecido é recusado', () => {
        assert.strictEqual(montar({ tipo: 'admin' }), null);
        assert.strictEqual(montar({ tipo: 'Gestor' }), null);
    });
});

describe('podeAcessarSetor', () => {
    const gestor = { tipo: 'gestor', setor: null };
    const saude = { tipo: 'secretaria', setor: 'Saúde' };

    it('gestor acessa qualquer setor e demanda sem setor', () => {
        assert.strictEqual(podeAcessarSetor(gestor, 'Educação'), true);
        assert.strictEqual(podeAcessarSetor(gestor, null), true);
    });

    it('secretaria acessa só o próprio setor', () => {
        assert.strictEqual(podeAcessarSetor(saude, 'Saúde'), true);
        assert.strictEqual(podeAcessarSetor(saude, 'Educação'), false);
    });

    it('secretaria não acessa demanda sem setor', () => {
        assert.strictEqual(podeAcessarSetor(saude, null), false);
        assert.strictEqual(podeAcessarSetor(saude, undefined), false);
        assert.strictEqual(podeAcessarSetor(saude, ''), false);
    });

    it('tipo desconhecido nunca acessa, mesmo com setor igual', () => {
        assert.strictEqual(podeAcessarSetor({ tipo: 'outro', setor: null }, null), false);
    });
});


describe('contarPorSetor (gráfico "Demandas por setor")', () => {
    it('conta por setor e agrupa demanda sem setor', () => {
        assert.deepStrictEqual(contarPorSetor(['Geral', 'Infraestrutura', 'Geral', null, undefined, '']), {
            Geral: 2,
            Infraestrutura: 1,
            'Sem setor': 3,
        });
    });
    it('lista vazia → objeto vazio', () => {
        assert.deepStrictEqual(contarPorSetor([]), {});
    });
});
