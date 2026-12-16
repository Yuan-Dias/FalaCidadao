import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert';
import { geocodificacaoService, normalizarConsulta } from '../src/services/geocodificacaoService.js';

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
      assert.deepStrictEqual(endereco, { endereco: 'Avenida Brasil, nº 500 - Centro, Porto Seguro', bairro: 'Centro' });
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('usa neighbourhood como bairro antes de suburb (mesmo nome que o Photon devolve)', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      ({
        ok: true,
        json: async () => ({
          address: { road: 'Caminho 09', neighbourhood: 'URBIS II', suburb: 'Zona Sul', city_district: 'Eunápolis', city: 'Eunápolis' },
        }),
      }) as unknown as Response) as typeof fetch;
    try {
      const r = await geocodificacaoService.obterEnderecoPorCoordenadas(-16.386, -39.583);
      assert.deepStrictEqual(r, { endereco: 'Caminho 09 - URBIS II, Eunápolis', bairro: 'URBIS II' });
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

      assert.deepStrictEqual(end1, { endereco: 'Rua do Sol, Eunápolis', bairro: null });
      assert.deepStrictEqual(end2, end1);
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

  describe('normalizarConsulta', () => {
    it('separa o número da casa e busca o caminho com e sem zero', () => {
      assert.deepStrictEqual(normalizarConsulta('Urbis II, caminho 9 casa 19'), {
        variantes: ['Urbis II, caminho 09', 'Urbis II, caminho 9'],
        complemento: 'casa 19',
      });
    });

    it('aceita nº, lote e quadra como complemento', () => {
      assert.deepStrictEqual(normalizarConsulta('Rua Cuba nº 45'), { variantes: ['Rua Cuba'], complemento: 'nº 45' });
      assert.deepStrictEqual(normalizarConsulta('Caminho 12 quadra 3 lote 7'), {
        variantes: ['Caminho 12'],
        complemento: 'quadra 3, lote 7',
      });
    });

    it('não estraga "Rua N", "no" nem números que não são de via', () => {
      assert.deepStrictEqual(normalizarConsulta('Rua N 5'), { variantes: ['Rua N 5'], complemento: '' });
      assert.deepStrictEqual(normalizarConsulta('buraco no caminho 12'), { variantes: ['buraco no caminho 12'], complemento: '' });
      assert.deepStrictEqual(normalizarConsulta('urbis 2'), { variantes: ['urbis 2'], complemento: '' });
    });

    it('não põe zero em datas ("1 de Maio", "Av. 7 de Setembro")', () => {
      assert.deepStrictEqual(normalizarConsulta('Rua 1 de Maio 230'), { variantes: ['Rua 1 de Maio 230'], complemento: '' });
      assert.deepStrictEqual(normalizarConsulta('Av. 7 de Setembro nº 12'), { variantes: ['Av. 7 de Setembro'], complemento: 'nº 12' });
      assert.deepStrictEqual(normalizarConsulta('Av. 7'), { variantes: ['Av. 07', 'Av. 7'], complemento: '' });
    });

    it('"Rua Quadra 10" continua sendo o nome da via', () => {
      assert.deepStrictEqual(normalizarConsulta('Rua Quadra 10'), { variantes: ['Rua Quadra 10'], complemento: '' });
    });
  });

  describe('buscarSugestoesEndereco (variantes, município e bairro)', () => {
    const feature = (nome: string, props: Record<string, string>, coords = [-39.58, -16.38]) => ({
      geometry: { coordinates: coords },
      properties: { name: nome, city: 'Eunápolis', state: 'Bahia', ...props },
    });

    it('consulta as duas variantes dentro do município e junta sem repetir', async () => {
      const urls: string[] = [];
      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async (url: string | URL | Request) => {
        url = String(url);
        urls.push(url);
        const comZero = url.includes(encodeURIComponent('caminho 09'));
        const features = comZero
          ? [feature('Caminho 09', { locality: 'URBIS II', district: 'Eunápolis' })]
          : [
              feature('Caminho 09', { locality: 'URBIS II', district: 'Eunápolis' }), // repetido
              feature('Caminho 9', { locality: 'URBIS III', district: 'Eunápolis' }, [-39.56, -16.36]),
            ];
        return { ok: true, json: async () => ({ features }) } as unknown as Response;
      }) as typeof fetch;

      try {
        const sugestoes = await geocodificacaoService.buscarSugestoesEndereco('Urbis II, caminho 9 casa 19');
        assert.strictEqual(urls.length, 2);
        assert.ok(urls.every((u) => u.includes('bbox=-39.8646,-16.5479,-39.3824,-16.0768')), 'busca restrita a Eunápolis');
        assert.ok(urls.every((u) => !u.includes('casa')), 'o número da casa não vai para o buscador');
        assert.deepStrictEqual(
          sugestoes.map((s) => s.textoCompleto),
          ['Caminho 09, URBIS II - Eunápolis - Bahia', 'Caminho 9, URBIS III - Eunápolis - Bahia']
        );
        assert.deepStrictEqual(sugestoes.map((s) => s.bairro), ['URBIS II', 'URBIS III']);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('se uma das consultas falhar, mostra o que a outra trouxe', async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async (url: string | URL | Request) => {
        if (String(url).includes(encodeURIComponent('caminho 09'))) {
          return { ok: false, status: 429, json: async () => ({}) } as unknown as Response;
        }
        return {
          ok: true,
          json: async () => ({ features: [feature('Caminho 9', { locality: 'URBIS III' })] }),
        } as unknown as Response;
      }) as typeof fetch;
      try {
        const sugestoes = await geocodificacaoService.buscarSugestoesEndereco('caminho 9');
        assert.deepStrictEqual(sugestoes.map((s) => s.textoPrincipal), ['Caminho 9']);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it('não mostra a cidade como se fosse o bairro', async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async () =>
        ({ ok: true, json: async () => ({ features: [feature('Rua Cuba', { district: 'Eunápolis' })] }) }) as unknown as Response) as typeof fetch;
      try {
        const [s] = await geocodificacaoService.buscarSugestoesEndereco('Rua Cuba');
        assert.strictEqual(s.textoSecundario, 'Eunápolis - Bahia');
        assert.strictEqual(s.bairro, '');
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });
});
