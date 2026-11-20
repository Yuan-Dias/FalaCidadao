import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isCoordenadaValida,
  filtrarDemandasComCoordenadas,
  calcularMetricasLocalizacao,
  CONFIG_MAPA,
} from '../src/utils/geometriaDemandas.ts';

describe('Geometria e Validação de Coordenadas de Demandas', () => {
  describe('isCoordenadaValida', () => {
    it('aceita coordenadas normais válidas no Brasil e no mundo', () => {
      assert.equal(isCoordenadaValida(-23.55052, -46.633308), true);
      assert.equal(isCoordenadaValida(0, 0), true);
      assert.equal(isCoordenadaValida(-15.793889, -47.882778), true); // Brasília
      assert.equal(isCoordenadaValida(48.8566, 2.3522), true); // Paris
    });

    it('aceita os limites máximos e mínimos globais (-90/+90 e -180/+180)', () => {
      assert.equal(isCoordenadaValida(-90, -180), true);
      assert.equal(isCoordenadaValida(90, 180), true);
      assert.equal(isCoordenadaValida(90, -180), true);
      assert.equal(isCoordenadaValida(-90, 180), true);
    });

    it('rejeita valores fora dos limites de latitude (-90 a 90)', () => {
      assert.equal(isCoordenadaValida(-90.0001, 0), false);
      assert.equal(isCoordenadaValida(90.0001, 0), false);
      assert.equal(isCoordenadaValida(-120, -45), false);
      assert.equal(isCoordenadaValida(100, -45), false);
    });

    it('rejeita valores fora dos limites de longitude (-180 a 180)', () => {
      assert.equal(isCoordenadaValida(0, -180.0001), false);
      assert.equal(isCoordenadaValida(0, 180.0001), false);
      assert.equal(isCoordenadaValida(-23, -181), false);
      assert.equal(isCoordenadaValida(-23, 181), false);
    });

    it('rejeita valores nulos, indefinidos, NaN e infinitos', () => {
      assert.equal(isCoordenadaValida(null, -46.63), false);
      assert.equal(isCoordenadaValida(-23.55, null), false);
      assert.equal(isCoordenadaValida(null, null), false);
      assert.equal(isCoordenadaValida(undefined, undefined), false);
      assert.equal(isCoordenadaValida(NaN, -46.63), false);
      assert.equal(isCoordenadaValida(-23.55, NaN), false);
      assert.equal(isCoordenadaValida(Infinity, -46.63), false);
      assert.equal(isCoordenadaValida(-23.55, -Infinity), false);
    });

    it('rejeita tipos não-numéricos como strings, booleanos ou objetos', () => {
      // Casts para simular payload malformado recebido da API em tempo de execução
      assert.equal(isCoordenadaValida('-23.55' as unknown as number, -46.63), false);
      assert.equal(isCoordenadaValida(-23.55, '-46.63' as unknown as number), false);
      assert.equal(isCoordenadaValida(true as unknown as number, false as unknown as number), false);
      assert.equal(isCoordenadaValida({} as unknown as number, [] as unknown as number), false);
    });
  });

  describe('filtrarDemandasComCoordenadas', () => {
    it('filtra apenas demandas com latitude e longitude numéricas e válidas', () => {
      const demandas = [
        { id: '1', latitude: -23.55, longitude: -46.63, descricao: 'Com GPS' },
        { id: '2', latitude: null, longitude: null, descricao: 'Sem localização' },
        { id: '3', latitude: -23.55, longitude: null, descricao: 'GPS incompleto' },
        { id: '4', latitude: null, longitude: -46.63, descricao: 'GPS incompleto 2' },
        { id: '5', latitude: 120, longitude: -46.63, descricao: 'Latitude absurda' },
        { id: '6', latitude: -23.56, longitude: -46.64, descricao: 'Outra com GPS' },
      ];

      const filtradas = filtrarDemandasComCoordenadas(demandas);

      assert.equal(filtradas.length, 2);
      assert.deepEqual(filtradas.map((d) => d.id), ['1', '6']);
    });

    it('retorna array vazio quando recebe array vazio', () => {
      const filtradas = filtrarDemandasComCoordenadas([]);
      assert.deepEqual(filtradas, []);
    });

    it('retorna array vazio quando nenhuma demanda possui coordenadas válidas', () => {
      const demandas = [
        { id: '1', latitude: null, longitude: null },
        { id: '2', latitude: undefined as unknown as null, longitude: undefined as unknown as null },
        { id: '3', latitude: NaN, longitude: -46.63 },
      ];
      const filtradas = filtrarDemandasComCoordenadas(demandas);
      assert.deepEqual(filtradas, []);
    });
  });

  describe('calcularMetricasLocalizacao', () => {
    it('calcula métricas transparentes com total, comLocalizacao e semLocalizacao', () => {
      const demandas = [
        { id: '1', latitude: -23.55, longitude: -46.63 },
        { id: '2', latitude: -23.56, longitude: -46.64 },
        { id: '3', latitude: null, longitude: null },
        { id: '4', latitude: -23.57, longitude: -46.65 },
        { id: '5', latitude: null, longitude: -46.65 }, // inválido
      ];

      const metricas = calcularMetricasLocalizacao(demandas);

      assert.equal(metricas.total, 5);
      assert.equal(metricas.comLocalizacao, 3);
      assert.equal(metricas.semLocalizacao, 2);
    });

    it('retorna zeros para lista vazia', () => {
      const metricas = calcularMetricasLocalizacao([]);

      assert.equal(metricas.total, 0);
      assert.equal(metricas.comLocalizacao, 0);
      assert.equal(metricas.semLocalizacao, 0);
    });
  });

  describe('CONFIG_MAPA', () => {
    it('fornece configurações seguras e coordenadas de fallback padrão', () => {
      assert.ok(isCoordenadaValida(CONFIG_MAPA.centroPadrao[0], CONFIG_MAPA.centroPadrao[1]));
      assert.ok(CONFIG_MAPA.zoomPadrao >= 1 && CONFIG_MAPA.zoomPadrao <= 18);
      assert.ok(CONFIG_MAPA.tileUrl.includes('{z}'));
      assert.ok(CONFIG_MAPA.tileUrl.includes('{x}'));
      assert.ok(CONFIG_MAPA.tileUrl.includes('{y}'));
    });
  });
});
