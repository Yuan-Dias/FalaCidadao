import { describe, it } from 'node:test';
import assert from 'node:assert';
import { periodoAnterior, variacao, porcento } from '../src/utils/indicadores';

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
