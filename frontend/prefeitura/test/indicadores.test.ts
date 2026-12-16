import { describe, it } from 'node:test';
import assert from 'node:assert';
import { periodoAnterior, variacao, porcento, paramsPeriodo, bairrosDoDashboard, barrasPorBairro, type Dashboard } from '../src/utils/indicadores';

describe('periodoAnterior', () => {
  it('mês de 31 dias compara com os 31 dias anteriores', () => {
    assert.deepStrictEqual(periodoAnterior('2026-05-01', '2026-05-31', 'periodo'), { inicio: '2026-03-31', fim: '2026-04-30' });
  });

  it('período de 1 dia compara com o dia anterior', () => {
    assert.deepStrictEqual(periodoAnterior('2026-11-21', '2026-11-21', 'periodo'), { inicio: '2026-11-20', fim: '2026-11-20' });
  });

  it('atravessa a virada de ano', () => {
    assert.deepStrictEqual(periodoAnterior('2026-01-01', '2026-01-10', 'periodo'), { inicio: '2025-12-22', fim: '2025-12-31' });
  });

  it('atravessa o horário de verão sem perder dia', () => {
    assert.deepStrictEqual(periodoAnterior('2026-11-01', '2026-11-30', 'periodo'), { inicio: '2026-10-02', fim: '2026-10-31' });
  });

  it('modo ano: mesmas datas no ano anterior', () => {
    assert.deepStrictEqual(periodoAnterior('2026-05-01', '2026-05-31', 'ano'), { inicio: '2025-05-01', fim: '2025-05-31' });
  });
});

describe('variacao', () => {
  it('aumento, queda e sem mudança', () => {
    assert.strictEqual(variacao(118, 100), 18);
    assert.strictEqual(variacao(92, 100), -8);
    assert.strictEqual(variacao(5, 5), 0);
  });

  it('sem base (anterior zero) devolve null', () => {
    assert.strictEqual(variacao(5, 0), null);
    assert.strictEqual(variacao(0, 0), null);
  });
});

describe('porcento', () => {
  it('arredonda e evita divisão por zero', () => {
    assert.strictEqual(porcento(1, 3), 33);
    assert.strictEqual(porcento(3, 0), 0);
  });
});

describe('filtro e gráfico por bairro', () => {
  it('paramsPeriodo leva o bairro só quando informado (chamada antiga, com 3 argumentos, continua igual)', () => {
    assert.strictEqual(paramsPeriodo('Saúde', '', '').toString(), 'setor=Sa%C3%BAde');
    assert.strictEqual(paramsPeriodo('', '', '', 'URBIS II').toString(), 'bairro=URBIS+II');
  });

  it('bairrosDoDashboard tira "Não informado", ordena e aceita API antiga sem porBairro', () => {
    const d = { porBairro: { 'URBIS II': 3, 'Não informado': 9, Centro: 1 } } as unknown as Dashboard;
    assert.deepStrictEqual(bairrosDoDashboard(d), ['Centro', 'URBIS II']);
    assert.deepStrictEqual(bairrosDoDashboard({} as Dashboard), []);
    assert.deepStrictEqual(bairrosDoDashboard(null), []);
  });

  it('barrasPorBairro ordena do maior para o menor e junta o resto em "Outros bairros"', () => {
    const barras = barrasPorBairro({ A: 1, B: 5, C: 3, D: 2 }, 2);
    assert.deepStrictEqual(barras.map((b) => [b.rotulo, b.valor]), [['B', 5], ['C', 3], ['Outros bairros', 3]]);
    assert.strictEqual(barrasPorBairro(undefined).length, 0);
    assert.strictEqual(barrasPorBairro({ A: 1, B: 2 }).length, 2, 'sem limite mostra todos');
  });
});
