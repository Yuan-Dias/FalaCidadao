import { describe, it } from 'node:test';
import assert from 'node:assert';
import { demandaService } from '../src/services/demandaService.js';

describe('demandaService (Frontend Cidadão)', () => {
  describe('criar demanda', () => {
    it('deve rejeitar se o CPF for inválido', async () => {
      await assert.rejects(
        async () => {
          await demandaService.criar({
            cpf: '111.111.111-11',
            descricao: 'Buraco na rua',
            endereco: 'Rua Central, 100',
          });
        },
        /CPF inválido/
      );
    });

    it('deve rejeitar se a descrição for vazia', async () => {
      await assert.rejects(
        async () => {
          await demandaService.criar({
            cpf: '529.982.247-25',
            descricao: '',
            endereco: 'Rua Central, 100',
          });
        },
        /descrição da demanda é obrigatória/
      );
    });

    it('deve rejeitar se o endereço for vazio', async () => {
      await assert.rejects(
        async () => {
          await demandaService.criar({
            cpf: '529.982.247-25',
            descricao: 'Poste apagado',
            endereco: '   ',
          });
        },
        /endereço da demanda é obrigatório/
      );
    });
  });

  describe('consultarPorCpf', () => {
    it('deve rejeitar se o CPF for inválido', async () => {
      await assert.rejects(
        async () => {
          await demandaService.consultarPorCpf('000.000.000-00');
        },
        /CPF inválido/
      );
    });
  });

  describe('obterDetalhes', () => {
    it('deve rejeitar se o protocolo estiver vazio', async () => {
      await assert.rejects(
        async () => {
          await demandaService.obterDetalhes('   ', '529.982.247-25');
        },
        /Protocolo é obrigatório/
      );
    });

    it('deve rejeitar se o CPF for inválido', async () => {
      await assert.rejects(
        async () => {
          await demandaService.obterDetalhes('2026-000001', '12345678900');
        },
        /CPF inválido/
      );
    });
  });

  describe('registrarCidadao', () => {
    it('deve rejeitar se o CPF for inválido', async () => {
      await assert.rejects(
        async () => {
          await demandaService.registrarCidadao('12345678900');
        },
        /CPF inválido/
      );
    });
  });
});
