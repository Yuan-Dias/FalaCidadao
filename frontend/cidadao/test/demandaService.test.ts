import { describe, it } from 'node:test';
import assert from 'node:assert';
import { demandaService } from '../src/services/demandaService.js';
import { api } from '../src/services/api.js';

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

    it('deve permitir cadastro com endereço textual e sem GPS', async () => {
      let payloadEnviado: any = null;
      const originalPost = api.post;
      (api as any).post = async (_url: string, data: any) => {
        payloadEnviado = data;
        return {
          data: {
            sucesso: true,
            mensagem: 'Criado',
            protocolo: '2026-0001',
            dados: { protocolo: '2026-0001', ...data, status: 'PENDENTE' },
          },
        };
      };

      try {
        const res = await demandaService.criar({
          cpf: '529.982.247-25',
          descricao: 'Poste apagado na esquina',
          endereco: 'Avenida das Palmeiras, 100',
        });

        assert.strictEqual(res.sucesso, true);
        assert.strictEqual(payloadEnviado.endereco, 'Avenida das Palmeiras, 100');
        assert.strictEqual(payloadEnviado.origem_endereco, 'manual');
        assert.strictEqual(payloadEnviado.latitude, null);
        assert.strictEqual(payloadEnviado.longitude, null);
        assert.strictEqual(payloadEnviado.accuracy, null);
      } finally {
        api.post = originalPost;
      }
    });

    it('deve permitir cadastro com GPS e sem endereço (normalizando para null)', async () => {
      let payloadEnviado: any = null;
      const originalPost = api.post;
      (api as any).post = async (_url: string, data: any) => {
        payloadEnviado = data;
        return {
          data: {
            sucesso: true,
            mensagem: 'Criado',
            protocolo: '2026-0002',
            dados: { protocolo: '2026-0002', ...data, status: 'PENDENTE' },
          },
        };
      };

      try {
        const res = await demandaService.criar({
          cpf: '529.982.247-25',
          descricao: 'Vazamento de água no asfalto',
          latitude: -16.3721,
          longitude: -39.5756,
          accuracy: 12.5,
        });

        assert.strictEqual(res.sucesso, true);
        assert.strictEqual(payloadEnviado.endereco, null);
        assert.strictEqual(payloadEnviado.origem_endereco, null);
        assert.strictEqual(payloadEnviado.latitude, -16.3721);
        assert.strictEqual(payloadEnviado.longitude, -39.5756);
        assert.strictEqual(payloadEnviado.accuracy, 12.5);
      } finally {
        api.post = originalPost;
      }
    });

    it('deve permitir cadastro sem GPS e sem endereço (ambos opcionais)', async () => {
      let payloadEnviado: any = null;
      const originalPost = api.post;
      (api as any).post = async (_url: string, data: any) => {
        payloadEnviado = data;
        return {
          data: {
            sucesso: true,
            mensagem: 'Criado',
            protocolo: '2026-0003',
            dados: { protocolo: '2026-0003', ...data, status: 'PENDENTE' },
          },
        };
      };

      try {
        const res = await demandaService.criar({
          cpf: '529.982.247-25',
          descricao: 'Solicitação geral da ouvidoria',
        });

        assert.strictEqual(res.sucesso, true);
        assert.strictEqual(payloadEnviado.endereco, null);
        assert.strictEqual(payloadEnviado.origem_endereco, null);
        assert.strictEqual(payloadEnviado.latitude, null);
        assert.strictEqual(payloadEnviado.longitude, null);
      } finally {
        api.post = originalPost;
      }
    });

    it('deve preservar origem_endereco "geocodificacao" quando fornecida', async () => {
      let payloadEnviado: any = null;
      const originalPost = api.post;
      (api as any).post = async (_url: string, data: any) => {
        payloadEnviado = data;
        return {
          data: {
            sucesso: true,
            mensagem: 'Criado',
            protocolo: '2026-0004',
            dados: { protocolo: '2026-0004', ...data, status: 'PENDENTE' },
          },
        };
      };

      try {
        await demandaService.criar({
          cpf: '529.982.247-25',
          descricao: 'Bueiro entupido',
          endereco: 'Rua Castro Alves, 50',
          origem_endereco: 'geocodificacao',
          latitude: -16.3721,
          longitude: -39.5756,
          accuracy: 8.2,
          bairro: 'URBIS II',
        });

        assert.strictEqual(payloadEnviado.origem_endereco, 'geocodificacao');
        assert.strictEqual(payloadEnviado.accuracy, 8.2);
        assert.strictEqual(payloadEnviado.bairro, 'URBIS II');
      } finally {
        api.post = originalPost;
      }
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
