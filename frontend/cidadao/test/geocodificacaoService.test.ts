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

  describe('buscarSugestoesEndereco (Autocomplete via Photon)', () => {
    it('deve retornar array vazio para termos com menos de 3 caracteres', async () => {
      const res1 = await geocodificacaoService.buscarSugestoesEndereco('');
      assert.deepStrictEqual(res1, []);

      const res2 = await geocodificacaoService.buscarSugestoesEndereco('ab');
      assert.deepStrictEqual(res2, []);

      const res3 = await geocodificacaoService.buscarSugestoesEndereco('  a  ');
      assert.deepStrictEqual(res3, []);
    });

    it('deve mapear corretamente o formato GeoJSON [longitude, latitude] invertendo para lat/lon', async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async () => {
        return {
          ok: true,
          json: async () => ({
            type: 'FeatureCollection',
            features: [
              {
                type: 'Feature',
                geometry: {
                  type: 'Point',
                  coordinates: [-39.5810, -16.3742], // [lon, lat]
                },
                properties: {
                  street: 'Avenida Porto Seguro',
                  housenumber: '120',
                  district: 'Centro',
                  city: 'Eunápolis',
                  state: 'Bahia',
                },
              },
            ],
          }),
        } as any;
      };

      try {
        const sugestoes = await geocodificacaoService.buscarSugestoesEndereco('Avenida Porto');
        assert.strictEqual(sugestoes.length, 1);
        const item = sugestoes[0];

        assert.strictEqual(item.latitude, -16.3742, 'Latitude deve ser extraída de coordinates[1]');
        assert.strictEqual(item.longitude, -39.5810, 'Longitude deve ser extraída de coordinates[0]');
        assert.strictEqual(item.textoPrincipal, 'Avenida Porto Seguro, nº 120');
        assert.strictEqual(item.textoSecundario, 'Centro - Eunápolis - Bahia');
        assert.strictEqual(item.textoCompleto, 'Avenida Porto Seguro, nº 120, Centro - Eunápolis - Bahia');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('deve descartar features com coordenadas inválidas, NaN ou fora do globo', async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async () => {
        return {
          ok: true,
          json: async () => ({
            type: 'FeatureCollection',
            features: [
              {
                geometry: { coordinates: [200, 10] }, // Longitude inválida (> 180)
                properties: { name: 'Inválido 1' },
              },
              {
                geometry: { coordinates: [-39.5, -95] }, // Latitude inválida (< -90)
                properties: { name: 'Inválido 2' },
              },
              {
                geometry: { coordinates: [-39.58, -16.37] }, // Válido
                properties: { name: 'Rua Válida', city: 'Eunápolis' },
              },
            ],
          }),
        } as any;
      };

      try {
        const sugestoes = await geocodificacaoService.buscarSugestoesEndereco('Rua Teste');
        assert.strictEqual(sugestoes.length, 1);
        assert.strictEqual(sugestoes[0].latitude, -16.37);
        assert.strictEqual(sugestoes[0].longitude, -39.58);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('deve retornar array vazio em caso de falha de rede ou HTTP 500 sem lançar exceção', async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async () => {
        return {
          ok: false,
          status: 500,
        } as any;
      };

      try {
        const sugestoes = await geocodificacaoService.buscarSugestoesEndereco('Rua das Flores');
        assert.deepStrictEqual(sugestoes, []);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('deve utilizar cache para buscas repetidas com o mesmo termo', async () => {
      let chamadas = 0;
      const originalFetch = globalThis.fetch;
      globalThis.fetch = async () => {
        chamadas++;
        return {
          ok: true,
          json: async () => ({
            type: 'FeatureCollection',
            features: [
              {
                geometry: { coordinates: [-39.5, -16.3] },
                properties: { name: 'Praça da Bandeira' },
              },
            ],
          }),
        } as any;
      };

      try {
        const r1 = await geocodificacaoService.buscarSugestoesEndereco('Praça da Bandeira');
        const r2 = await geocodificacaoService.buscarSugestoesEndereco('praça da bandeira'); // case-insensitive

        assert.strictEqual(r1.length, 1);
        assert.strictEqual(r2.length, 1);
        assert.strictEqual(chamadas, 1, 'Deveria buscar apenas uma vez e usar cache na segunda');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });
});
