import { describe, it } from 'node:test';
import assert from 'node:assert';
import { postagemService } from '../src/services/postagemService.js';

describe('postagemService (Frontend Cidadão)', () => {
  it('obterPorId deve rejeitar se o ID for vazio', async () => {
    await assert.rejects(
      async () => {
        await postagemService.obterPorId('   ');
      },
      /ID da postagem é obrigatório/
    );
  });
});
