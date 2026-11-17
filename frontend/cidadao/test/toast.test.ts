import { describe, it } from 'node:test';
import assert from 'node:assert';
import { toastService, type ToastMessage } from '../src/services/toast.js';

describe('toastService (Frontend Cidadão)', () => {
  it('deve emitir notificações para listeners inscritos', () => {
    const mensagens: ToastMessage[] = [];
    const unsubscribe = toastService.subscribe((t) => mensagens.push(t));

    toastService.success('Operação realizada com sucesso!');
    toastService.error('Erro ao comunicar com o servidor.', 'E_CONEXAO');
    toastService.warning('Atenção aos dados informados.');
    toastService.info('Informação útil.');

    assert.strictEqual(mensagens.length, 4);
    assert.strictEqual(mensagens[0]?.type, 'success');
    assert.strictEqual(mensagens[0]?.message, 'Operação realizada com sucesso!');
    assert.strictEqual(mensagens[1]?.type, 'error');
    assert.strictEqual(mensagens[1]?.code, 'E_CONEXAO');
    assert.strictEqual(mensagens[2]?.type, 'warning');
    assert.strictEqual(mensagens[3]?.type, 'info');

    unsubscribe();

    toastService.info('Depois de desinscrever não deve receber');
    assert.strictEqual(mensagens.length, 4);
  });
});
