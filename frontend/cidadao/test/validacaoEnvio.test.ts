import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  possuiLocalizacaoPendente,
  selecionarAlvoFocoLocalizacao,
  extrairProtocoloValido,
  type AlvoFocoLocalizacao,
} from '../src/utils/validacaoEnvio.js';

describe('Lote 2.1 — UX-CID-01: Confirmação explícita de localização', () => {
  it('detecta pendência em localização manual digitada sem confirmação', () => {
    assert.equal(
      possuiLocalizacaoPendente({
        modoEdicao: true,
        buscaTexto: 'Rua das Flores, 123',
        pontoAtivo: null,
      }),
      true
    );
  });

  it('libera envio quando localização manual foi confirmada (modoEdicao = false)', () => {
    assert.equal(
      possuiLocalizacaoPendente({
        modoEdicao: false,
        buscaTexto: 'Rua das Flores, 123',
        pontoAtivo: null,
      }),
      false
    );
  });

  it('detecta pendência em sugestão de autocomplete selecionada sem confirmação', () => {
    assert.equal(
      possuiLocalizacaoPendente({
        modoEdicao: true,
        buscaTexto: 'Avenida Porto Seguro, 120 - Centro',
        pontoAtivo: { lat: -16.3742, lon: -39.581 },
      }),
      true
    );
  });

  it('libera envio quando localização do autocomplete foi confirmada', () => {
    assert.equal(
      possuiLocalizacaoPendente({
        modoEdicao: false,
        buscaTexto: 'Avenida Porto Seguro, 120 - Centro',
        pontoAtivo: { lat: -16.3742, lon: -39.581 },
      }),
      false
    );
  });

  it('detecta pendência em GPS capturado sem confirmação (mesmo sem endereço textual)', () => {
    assert.equal(
      possuiLocalizacaoPendente({
        modoEdicao: true,
        buscaTexto: '',
        pontoAtivo: { lat: -16.3725, lon: -39.576 },
      }),
      true
    );
  });

  it('libera envio quando localização de GPS foi confirmada', () => {
    assert.equal(
      possuiLocalizacaoPendente({
        modoEdicao: false,
        buscaTexto: 'Rua Castro Alves, 45',
        pontoAtivo: { lat: -16.3725, lon: -39.576 },
      }),
      false
    );
  });

  it('permite envio sem localização quando nada foi informado ou apenas espaços', () => {
    assert.equal(
      possuiLocalizacaoPendente({
        modoEdicao: true,
        buscaTexto: '',
        pontoAtivo: null,
      }),
      false
    );
    assert.equal(
      possuiLocalizacaoPendente({
        modoEdicao: true,
        buscaTexto: '   ',
        pontoAtivo: null,
      }),
      false
    );
  });

  describe('UX-CID-01-R1: Direcionamento de foco durante geocodificação reversa', () => {
    const criarControle = (opcoes?: { disabled?: boolean; hidden?: boolean }): AlvoFocoLocalizacao => ({
      disabled: opcoes?.disabled ?? false,
      hidden: opcoes?.hidden ?? false,
      focus: () => {},
    });

    it('seleciona o botão de confirmação quando disponível e habilitado', () => {
      const botaoConfirmar = criarControle({ disabled: false });
      const campoBusca = criarControle({ disabled: false });
      assert.equal(selecionarAlvoFocoLocalizacao(botaoConfirmar, campoBusca), botaoConfirmar);
    });

    it('faz fallback para o campo de busca quando o botão de confirmação está desabilitado (geocodificação reversa)', () => {
      const botaoConfirmar = criarControle({ disabled: true });
      const campoBusca = criarControle({ disabled: false });
      assert.equal(selecionarAlvoFocoLocalizacao(botaoConfirmar, campoBusca), campoBusca);
    });

    it('faz fallback para o campo de busca quando o botão de confirmação está ausente ou oculto', () => {
      const campoBusca = criarControle({ disabled: false });
      assert.equal(selecionarAlvoFocoLocalizacao(null, campoBusca), campoBusca);
      assert.equal(
        selecionarAlvoFocoLocalizacao(criarControle({ hidden: true }), campoBusca),
        campoBusca
      );
    });

    it('retorna null quando nenhum controle está disponível/focável', () => {
      assert.equal(
        selecionarAlvoFocoLocalizacao(
          criarControle({ disabled: true }),
          criarControle({ disabled: true })
        ),
        null
      );
      assert.equal(selecionarAlvoFocoLocalizacao(null, null), null);
    });
  });
});

describe('Lote 2.1 — UX-CID-02: Validação de formato e fallback do protocolo', () => {
  it('aceita protocolo válido no formato real gerado pelo backend (AAAANNNNNN)', () => {
    assert.equal(extrairProtocoloValido({ protocolo: '2026000001' }), '2026000001');
    assert.equal(extrairProtocoloValido({ protocolo: ' 2026000456 ' }), '2026000456');
  });

  it('aceita formato legado de 12 dígitos previsto em format.ts (AAAAMMDDNNNN)', () => {
    assert.equal(extrairProtocoloValido({ protocolo: '202605230001' }), '202605230001');
  });

  it('rejeita protocolo vazio, malformado, com hífen ou fictício com sequência zerada', () => {
    assert.equal(extrairProtocoloValido({ protocolo: '' }), null);
    assert.equal(extrairProtocoloValido({ protocolo: '   ' }), null);
    assert.equal(extrairProtocoloValido({ protocolo: 'abc' }), null);
    assert.equal(extrairProtocoloValido({ protocolo: '12345' }), null);
    assert.equal(extrairProtocoloValido({ protocolo: '2026-000123' }), null);
    assert.equal(extrairProtocoloValido({ protocolo: '2026-000000' }), null);
    assert.equal(extrairProtocoloValido({ protocolo: '2026000000' }), null);
  });

  it('aproveita state.demanda.protocolo quando state.protocolo está vazio ou inválido', () => {
    assert.equal(
      extrairProtocoloValido({
        protocolo: '',
        demanda: { protocolo: '2026000123' },
      }),
      '2026000123'
    );
    assert.equal(
      extrairProtocoloValido({
        protocolo: '2026-000123',
        demanda: { protocolo: ' 2026000789 ' },
      }),
      '2026000789'
    );
  });

  it('retorna null quando ambos os campos são inválidos ou quando state está ausente', () => {
    assert.equal(
      extrairProtocoloValido({
        protocolo: 'invalido',
        demanda: { protocolo: '2026-000000' },
      }),
      null
    );
    assert.equal(extrairProtocoloValido(null), null);
    assert.equal(extrairProtocoloValido(undefined), null);
    assert.equal(extrairProtocoloValido({}), null);
  });
});
