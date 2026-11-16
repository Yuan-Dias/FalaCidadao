import { describe, it } from 'node:test';
import assert from 'node:assert';
import { demandaService } from '../src/services/demandaService.js';

describe('demandaService (Frontend Cidadão)', () => {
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
