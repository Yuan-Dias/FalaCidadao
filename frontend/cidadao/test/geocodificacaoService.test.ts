import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import { geocodificacaoService } from '../src/services/geocodificacaoService.js';

describe('geocodificacaoService (Frontend Cidadão)', () => {
  beforeEach(() => {
    geocodificacaoService.limparCache();
  });

  it('deve retornar null para coordenadas inválidas ou NaN', async () => {
    const res1 = await geocodificacaoService.obterEnderecoPorCoordenadas(NaN, -39.5756);
    assert.strictEqual(res1, null);

    const res2 = await geocodificacaoService.obterEnderecoPorCoordenadas(-16.3721, NaN);
    assert.strictEqual(res2, null);
  });

  it('deve formatar endereço completo com logradouro, número, bairro e cidade', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => {
      return {
        ok: true,
        json: async () => ({
          address: {
            road: 'Avenida Brasil',
            house_number: '500',
            suburb: 'Centro',
            city: 'Porto Seguro',
          },
          display_name: 'Avenida Brasil, 500, Centro, Porto Seguro',
        }),
      } as any;
    };

    try {
      const endereco = await geocodificacaoService.obterEnderecoPorCoordenadas(-16.442, -39.064);
      assert.strictEqual(endereco, 'Avenida Brasil, nº 500 - Centro, Porto Seguro');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('deve retornar null em caso de falha de rede ou HTTP 500 sem expor erro técnico', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => {
      return {
        ok: false,
        status: 500,
      } as any;
    };

    try {
      const endereco = await geocodificacaoService.obterEnderecoPorCoordenadas(-16.123, -39.456);
      assert.strictEqual(endereco, null);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('deve retornar null quando fetch rejeita com timeout/erro de rede', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => {
      throw new Error('Network timeout');
    };

    try {
      const endereco = await geocodificacaoService.obterEnderecoPorCoordenadas(-16.999, -39.111);
      assert.strictEqual(endereco, null);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('deve utilizar cache em memória para chamadas subsequentes com as mesmas coordenadas', async () => {
    let fetchCount = 0;
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => {
      fetchCount++;
      return {
        ok: true,
        json: async () => ({
          address: {
            road: 'Rua do Sol',
            city: 'Eunápolis',
          },
        }),
      } as any;
    };

    try {
      const end1 = await geocodificacaoService.obterEnderecoPorCoordenadas(-16.3721, -39.5756);
      const end2 = await geocodificacaoService.obterEnderecoPorCoordenadas(-16.3721, -39.5756);

      assert.strictEqual(end1, 'Rua do Sol, Eunápolis');
      assert.strictEqual(end2, 'Rua do Sol, Eunápolis');
      assert.strictEqual(fetchCount, 1, 'Fetch deveria ter sido chamado apenas uma vez devido ao cache');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
