import test from 'node:test';
import assert from 'node:assert/strict';
import {
  criarConfirmacaoDemanda,
  criarConfirmacaoPostagem,
  criarTravaExecucao,
} from '../src/utils/confirmacoes.ts';

test('CONF-01: setor sugerido pela IA usa variante primaria, role dialog e rotulos especificos', () => {
  const cfg = criarConfirmacaoDemanda({
    tipo: 'setor_sugerido',
    protocolo: '2026-000123',
    setor: 'Iluminação Pública',
  });

  assert.equal(cfg.role, 'dialog');
  assert.equal(cfg.variante, 'primario');
  assert.equal(cfg.textoCancelar, 'Cancelar');
  assert.equal(cfg.textoConfirmar, 'Confirmar encaminhamento');
  assert.equal(cfg.textoCarregando, 'Encaminhando...');
  assert.match(cfg.descricao, /2026-000123/);
  assert.match(cfg.descricao, /Iluminação Pública/);
});

test('CONF-01: encaminhamento manual usa variante primaria e role dialog', () => {
  const cfg = criarConfirmacaoDemanda({
    tipo: 'encaminhar_setor',
    protocolo: '2026-000456',
    setor: 'Obras e Pavimentação',
  });

  assert.equal(cfg.role, 'dialog');
  assert.equal(cfg.variante, 'primario');
  assert.equal(cfg.textoCancelar, 'Cancelar');
  assert.equal(cfg.textoConfirmar, 'Encaminhar demanda');
  assert.equal(cfg.textoCarregando, 'Encaminhando...');
  assert.match(cfg.descricao, /2026-000456/);
  assert.match(cfg.descricao, /Obras e Pavimentação/);
});

test('CONF-01: concluir demanda (atalho e seletor CONCLUIDA) gera configuracao consistente', () => {
  const viaAtalho = criarConfirmacaoDemanda({
    tipo: 'concluir_demanda',
    protocolo: '2026-000789',
  });
  const viaSeletor = criarConfirmacaoDemanda({
    tipo: 'alterar_status',
    protocolo: '2026-000789',
    status: 'CONCLUIDA',
    rotuloStatus: 'Concluída',
  });

  assert.deepEqual(viaAtalho, viaSeletor);
  assert.equal(viaAtalho.role, 'dialog');
  assert.equal(viaAtalho.variante, 'primario');
  assert.equal(viaAtalho.textoConfirmar, 'Concluir demanda');
  assert.equal(viaAtalho.textoCancelar, 'Cancelar');
});

test('CONF-01: alteracao para CANCELADA usa variante atencao (nao destrutivo), role dialog e botao seguro Voltar', () => {
  const cfg = criarConfirmacaoDemanda({
    tipo: 'alterar_status',
    protocolo: '2026-000999',
    status: ' cancelada ',
    rotuloStatus: 'Cancelada',
  });

  assert.equal(cfg.role, 'dialog');
  assert.equal(cfg.variante, 'atencao');
  assert.notEqual(cfg.variante, 'destrutivo');
  assert.equal(cfg.textoCancelar, 'Voltar');
  assert.equal(cfg.textoConfirmar, 'Confirmar cancelamento');
  assert.equal(cfg.textoCarregando, 'Salvando...');
  assert.match(cfg.descricao, /2026-000999/);
  assert.match(cfg.descricao, /alterado novamente depois/i);
});

test('CONF-01: alteracao para status intermediario usa variante primaria e rotulo informado', () => {
  const cfg = criarConfirmacaoDemanda({
    tipo: 'alterar_status',
    protocolo: '2026-001111',
    status: 'EM_ANDAMENTO',
    rotuloStatus: 'Em andamento',
  });

  assert.equal(cfg.role, 'dialog');
  assert.equal(cfg.variante, 'primario');
  assert.equal(cfg.textoConfirmar, 'Confirmar alteração');
  assert.equal(cfg.textoCancelar, 'Cancelar');
  assert.match(cfg.descricao, /Em andamento/);
});

test('CONF-01: entradas vazias ou espacos utilizam fallbacks seguros sem quebrar', () => {
  const cfgSetor = criarConfirmacaoDemanda({
    tipo: 'encaminhar_setor',
    protocolo: '   ',
    setor: '   ',
  });
  const cfgStatus = criarConfirmacaoDemanda({
    tipo: 'alterar_status',
    protocolo: '',
    status: '   ',
    rotuloStatus: '',
  });

  assert.match(cfgSetor.descricao, /selecionada/);
  assert.match(cfgSetor.descricao, /"selecionado"/);
  assert.match(cfgStatus.descricao, /selecionada/);
  assert.match(cfgStatus.descricao, /"selecionado"/);
});

test('CONF-02: configuracoes de criar e editar postagem preservam textos distintos e independentes', () => {
  const criar = criarConfirmacaoPostagem({ modo: 'criar' });
  const editar = criarConfirmacaoPostagem({ modo: 'editar' });

  assert.equal(criar.role, 'dialog');
  assert.equal(criar.variante, 'primario');
  assert.equal(criar.textoConfirmar, 'Publicar postagem');
  assert.equal(criar.textoCarregando, 'Publicando...');
  assert.equal(criar.textoCancelar, 'Cancelar');

  assert.equal(editar.role, 'dialog');
  assert.equal(editar.variante, 'primario');
  assert.equal(editar.textoConfirmar, 'Salvar alterações');
  assert.equal(editar.textoCarregando, 'Salvando...');
  assert.equal(editar.textoCancelar, 'Cancelar');

  assert.notEqual(criar.titulo, editar.titulo);
  assert.notEqual(criar.descricao, editar.descricao);
});

test('trava sincrona bloqueia execucao duplicada concorrente e libera apos sucesso', async () => {
  const trava = criarTravaExecucao();
  let execucoes = 0;
  let resolver!: (valor: string) => void;

  assert.equal(trava.executando(), false);

  const primeira = trava.executar(
    () =>
      new Promise<string>((resolve) => {
        execucoes += 1;
        resolver = resolve;
      })
  );

  assert.equal(trava.executando(), true);

  const duplicada = await trava.executar(async () => {
    execucoes += 1;
    return 'nao-deve-executar';
  });

  assert.deepEqual(duplicada, { executada: false });
  assert.equal(execucoes, 1);

  resolver('ok');
  const resultadoPrimeira = await primeira;
  assert.deepEqual(resultadoPrimeira, { executada: true, resultado: 'ok' });
  assert.equal(trava.executando(), false);

  // Apos liberar, nova execucao e aceita normalmente
  const segunda = await trava.executar(async () => {
    execucoes += 1;
    return 'segunda-ok';
  });
  assert.deepEqual(segunda, { executada: true, resultado: 'segunda-ok' });
  assert.equal(execucoes, 2);
});

test('trava sincrona libera imediatamente apos erro e permite nova tentativa', async () => {
  const trava = criarTravaExecucao();
  let tentativas = 0;

  await assert.rejects(
    () =>
      trava.executar(async () => {
        tentativas += 1;
        throw new Error('falha simulada de rede');
      }),
    /falha simulada de rede/
  );

  assert.equal(trava.executando(), false);
  assert.equal(tentativas, 1);

  const novaTentativa = await trava.executar(async () => {
    tentativas += 1;
    return 'recuperado';
  });

  assert.deepEqual(novaTentativa, { executada: true, resultado: 'recuperado' });
  assert.equal(tentativas, 2);
  assert.equal(trava.executando(), false);
});

test('cancelamento nao adquire trava nem executa operacao', async () => {
  const trava = criarTravaExecucao();
  let confirmacaoAberta: ReturnType<typeof criarConfirmacaoPostagem> | null =
    criarConfirmacaoPostagem({ modo: 'criar' });
  let operacoesExecutadas = 0;

  const confirmar = async () => {
    if (!confirmacaoAberta) return;
    await trava.executar(async () => {
      operacoesExecutadas += 1;
    });
  };

  const cancelar = () => {
    confirmacaoAberta = null;
  };

  cancelar();
  await confirmar();

  assert.equal(confirmacaoAberta, null);
  assert.equal(trava.executando(), false);
  assert.equal(operacoesExecutadas, 0);
});
