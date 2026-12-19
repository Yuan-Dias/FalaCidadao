import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  toastService,
  adicionarToastNaFila,
  removerToastDaFila,
  criarGerenciadorTimersToast,
  MAX_TOASTS,
  TOAST_DURATIONS_MS,
  type ToastMessage,
} from '../src/services/toast.ts';

function criarTimersControlados() {
  const callbacks = new Map<number, { fn: () => void; ms: number }>();
  const cancelados: number[] = [];
  let nextHandle = 1;

  const fakeSetTimeout = ((fn: () => void, ms?: number) => {
    const handle = nextHandle++;
    callbacks.set(handle, { fn, ms: ms ?? 0 });
    return handle as unknown as ReturnType<typeof setTimeout>;
  }) as typeof setTimeout;

  const fakeClearTimeout = ((handle: ReturnType<typeof setTimeout>) => {
    const id = handle as unknown as number;
    cancelados.push(id);
    callbacks.delete(id);
  }) as typeof clearTimeout;

  const disparar = (handle: number) => {
    const item = callbacks.get(handle);
    if (!item) return false;
    callbacks.delete(handle);
    item.fn();
    return true;
  };

  return { fakeSetTimeout, fakeClearTimeout, callbacks, cancelados, disparar };
}

describe('Sistema de Notificações Toast (Portal Prefeitura)', () => {
  it('publica notificações dos quatro tipos com durações padrão corretas', () => {
    const recebidos: ToastMessage[] = [];
    const unsubscribe = toastService.subscribe((t) => recebidos.push(t));

    try {
      toastService.success('Status atualizado.');
      toastService.error('Falha ao encerrar sessão.');
      toastService.warning('Recarregue a página.');
      toastService.info('Informação geral.');

      assert.equal(recebidos.length, 4);
      assert.equal(recebidos[0].type, 'success');
      assert.equal(recebidos[0].durationMs, TOAST_DURATIONS_MS.success);
      assert.equal(recebidos[1].type, 'error');
      assert.equal(recebidos[1].durationMs, TOAST_DURATIONS_MS.error);
      assert.ok(recebidos[1].durationMs > recebidos[0].durationMs);
      assert.equal(recebidos[2].type, 'warning');
      assert.equal(recebidos[2].durationMs, TOAST_DURATIONS_MS.warning);
      assert.equal(recebidos[3].type, 'info');
      assert.equal(recebidos[3].durationMs, TOAST_DURATIONS_MS.info);
    } finally {
      unsubscribe();
    }
  });

  it('ignora mensagens vazias ou compostas apenas por espaços', () => {
    const recebidos: ToastMessage[] = [];
    const unsubscribe = toastService.subscribe((t) => recebidos.push(t));

    try {
      assert.equal(toastService.info(''), null);
      assert.equal(toastService.error('   '), null);
      assert.equal(recebidos.length, 0);
    } finally {
      unsubscribe();
    }
  });

  it('remove listener corretamente após unsubscribe', () => {
    const recebidos: ToastMessage[] = [];
    const unsubscribe = toastService.subscribe((t) => recebidos.push(t));

    toastService.info('Antes de cancelar inscrição');
    unsubscribe();
    toastService.info('Depois de cancelar inscrição');

    assert.equal(recebidos.length, 1);
    assert.equal(recebidos[0].message, 'Antes de cancelar inscrição');
  });

  it('suporta múltiplos listeners simultâneos sem que um unsubscribe interrompa os demais', () => {
    const recebidosA: ToastMessage[] = [];
    const recebidosB: ToastMessage[] = [];
    const unsubA = toastService.subscribe((t) => recebidosA.push(t));
    const unsubB = toastService.subscribe((t) => recebidosB.push(t));

    try {
      toastService.success('Primeiro aviso');
      unsubA();
      toastService.warning('Segundo aviso');

      assert.equal(recebidosA.length, 1);
      assert.equal(recebidosB.length, 2);
      assert.equal(recebidosB[1].message, 'Segundo aviso');
    } finally {
      unsubA();
      unsubB();
    }
  });

  it('deduplica mensagens idênticas do mesmo tipo e retorna substituidoId', () => {
    const t1: ToastMessage = { id: '1', type: 'error', message: 'Erro de rede', durationMs: 8000 };
    const t2: ToastMessage = { id: '2', type: 'success', message: 'Salvo', durationMs: 5000 };
    const t3: ToastMessage = { id: '3', type: 'error', message: '  Erro de rede  ', durationMs: 8000 };

    const res = adicionarToastNaFila([t1, t2], t3);

    assert.equal(res.substituidoId, '1');
    assert.deepEqual(res.descartadosIds, []);
    assert.equal(res.lista.length, 2);
    assert.equal(res.lista[0].id, '2');
    assert.equal(res.lista[1].id, '3');
  });

  it('permite reemissão da mesma mensagem após expiração efetiva da anterior', () => {
    const { fakeSetTimeout, fakeClearTimeout, disparar } = criarTimersControlados();
    const gerenciador = criarGerenciadorTimersToast(fakeSetTimeout, fakeClearTimeout);

    let fila: ToastMessage[] = [];
    const t1: ToastMessage = { id: 't1', type: 'success', message: 'Demanda atualizada.', durationMs: 5000 };

    fila = adicionarToastNaFila(fila, t1).lista;
    gerenciador.agendar(t1.id, t1.durationMs, () => {
      fila = removerToastDaFila(fila, t1.id);
    });

    assert.equal(fila.length, 1);
    assert.equal(disparar(1), true);
    assert.equal(fila.length, 0);
    assert.equal(gerenciador.quantidadeAtivos(), 0);

    // Reemissão após expiração não reporta substituidoId e entra normalmente na fila
    const t2: ToastMessage = { id: 't2', type: 'success', message: 'Demanda atualizada.', durationMs: 5000 };
    const res = adicionarToastNaFila(fila, t2);
    assert.equal(res.substituidoId, undefined);
    assert.equal(res.lista.length, 1);
    assert.equal(res.lista[0].id, 't2');
  });

  it('respeita o limite máximo de 4 notificações simultâneas descartando a mais antiga', () => {
    assert.equal(MAX_TOASTS, 4);
    const iniciais: ToastMessage[] = [
      { id: '1', type: 'info', message: 'Msg 1', durationMs: 5000 },
      { id: '2', type: 'info', message: 'Msg 2', durationMs: 5000 },
      { id: '3', type: 'info', message: 'Msg 3', durationMs: 5000 },
      { id: '4', type: 'info', message: 'Msg 4', durationMs: 5000 },
    ];
    const quinto: ToastMessage = { id: '5', type: 'success', message: 'Msg 5', durationMs: 5000 };

    const res = adicionarToastNaFila(iniciais, quinto);

    assert.equal(res.lista.length, 4);
    assert.deepEqual(res.descartadosIds, ['1']);
    assert.deepEqual(res.lista.map((t) => t.id), ['2', '3', '4', '5']);
  });

  it('remove notificação específica na dispensa manual', () => {
    const iniciais: ToastMessage[] = [
      { id: 'a', type: 'success', message: 'A', durationMs: 5000 },
      { id: 'b', type: 'error', message: 'B', durationMs: 8000 },
    ];

    const restante = removerToastDaFila(iniciais, 'a');
    assert.deepEqual(restante.map((t) => t.id), ['b']);
  });

  it('gerencia timers concorrentes expirando em ordens diferentes sem interferência', () => {
    const { fakeSetTimeout, fakeClearTimeout, disparar } = criarTimersControlados();
    const gerenciador = criarGerenciadorTimersToast(fakeSetTimeout, fakeClearTimeout);

    let fila: ToastMessage[] = [
      { id: 'erro-1', type: 'error', message: 'Erro lento', durationMs: 8000 },
      { id: 'ok-1', type: 'success', message: 'Sucesso rápido', durationMs: 5000 },
    ];

    gerenciador.agendar('erro-1', 8000, () => {
      fila = removerToastDaFila(fila, 'erro-1');
    });
    gerenciador.agendar('ok-1', 5000, () => {
      fila = removerToastDaFila(fila, 'ok-1');
    });

    // Expira primeiro o toast de sucesso (handle 2), mantendo o de erro ativo
    assert.equal(disparar(2), true);
    assert.deepEqual(fila.map((t) => t.id), ['erro-1']);
    assert.equal(gerenciador.quantidadeAtivos(), 1);

    // Expira depois o toast de erro (handle 1)
    assert.equal(disparar(1), true);
    assert.deepEqual(fila, []);
    assert.equal(gerenciador.quantidadeAtivos(), 0);
  });

  it('cancela o timer anterior ao reagendar o mesmo ID evitando disparo duplicado', () => {
    const { fakeSetTimeout, fakeClearTimeout, cancelados, disparar } = criarTimersControlados();
    const gerenciador = criarGerenciadorTimersToast(fakeSetTimeout, fakeClearTimeout);
    const expirados: string[] = [];

    gerenciador.agendar('t1', 5000, () => expirados.push('primeiro'));
    gerenciador.agendar('t1', 5000, () => expirados.push('reagendado'));

    assert.deepEqual(cancelados, [1]);
    assert.equal(gerenciador.quantidadeAtivos(), 1);
    assert.equal(disparar(1), false);
    assert.equal(disparar(2), true);
    assert.deepEqual(expirados, ['reagendado']);
  });

  it('gerencia timers, dispensa individual e cleanup completo no unmount', () => {
    const { fakeSetTimeout, fakeClearTimeout, cancelados } = criarTimersControlados();
    const gerenciador = criarGerenciadorTimersToast(fakeSetTimeout, fakeClearTimeout);
    const expirados: string[] = [];

    gerenciador.agendar('t1', 5000, () => expirados.push('t1'));
    gerenciador.agendar('t2', 8000, () => expirados.push('t2'));
    assert.equal(gerenciador.quantidadeAtivos(), 2);

    // Dispensa manual de t1 cancela apenas o timer 1
    gerenciador.cancelar('t1');
    assert.equal(gerenciador.quantidadeAtivos(), 1);
    assert.deepEqual(cancelados, [1]);

    // Cleanup no unmount cancela todos os restantes
    gerenciador.limparTodos();
    assert.equal(gerenciador.quantidadeAtivos(), 0);
    assert.deepEqual(cancelados, [1, 2]);
    assert.deepEqual(expirados, []);
  });
});
