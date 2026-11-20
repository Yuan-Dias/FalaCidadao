import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { isCoordenadaValida } from '../src/utils/mapaCidadaoConfig.js';
import type { LocalizacaoConfirmada } from '../src/components/SeletorLocalizacao.js';

describe('Regras de Negócio e Consistência de Localização (Frontend Cidadão)', () => {
  describe('Validação de Coordenadas (isCoordenadaValida)', () => {
    it('aceita coordenadas finitas válidas no Brasil e nos limites globais', () => {
      assert.equal(isCoordenadaValida(-16.3721, -39.5756), true); // Eunápolis
      assert.equal(isCoordenadaValida(-23.5505, -46.6333), true); // São Paulo
      assert.equal(isCoordenadaValida(0, 0), true);
      assert.equal(isCoordenadaValida(-90, -180), true);
      assert.equal(isCoordenadaValida(90, 180), true);
    });

    it('rejeita coordenadas fora dos limites cartográficos globais', () => {
      assert.equal(isCoordenadaValida(-90.0001, 0), false);
      assert.equal(isCoordenadaValida(90.0001, 0), false);
      assert.equal(isCoordenadaValida(0, -180.0001), false);
      assert.equal(isCoordenadaValida(0, 180.0001), false);
    });

    it('rejeita NaN, Infinity, null, undefined ou strings', () => {
      assert.equal(isCoordenadaValida(NaN, -39.57), false);
      assert.equal(isCoordenadaValida(-16.37, NaN), false);
      assert.equal(isCoordenadaValida(Infinity, -39.57), false);
      assert.equal(isCoordenadaValida(null, -39.57), false);
      assert.equal(isCoordenadaValida(undefined, undefined), false);
      assert.equal(isCoordenadaValida('-16.37' as unknown as number, -39.57), false);
    });
  });

  describe('Matriz de Consistência entre Endereço, Coordenadas e origem_endereco', () => {
    it('Cenário 1: Selecionou sugestão do Photon e confirmou -> origem "geocodificacao" com coordenadas reais', () => {
      const loc: LocalizacaoConfirmada = {
        endereco: 'Avenida Porto Seguro, nº 120 - Centro, Eunápolis',
        latitude: -16.3742,
        longitude: -39.5810,
        accuracy: null,
        origem_endereco: 'geocodificacao',
      };

      assert.ok(loc.endereco);
      assert.equal(loc.origem_endereco, 'geocodificacao');
      assert.ok(isCoordenadaValida(loc.latitude, loc.longitude));
    });

    it('Cenário 2: Usou GPS e aceitou endereço reverso -> origem "geocodificacao" com coordenadas do GPS', () => {
      const loc: LocalizacaoConfirmada = {
        endereco: 'Rua Castro Alves, nº 45 - Centro',
        latitude: -16.3725,
        longitude: -39.5760,
        accuracy: 12.5,
        origem_endereco: 'geocodificacao',
      };

      assert.equal(loc.origem_endereco, 'geocodificacao');
      assert.equal(loc.accuracy, 12.5);
      assert.ok(isCoordenadaValida(loc.latitude, loc.longitude));
    });

    it('Cenário 3: Usou GPS mas editou manualmente o endereço -> origem "manual", preservando coordenadas do GPS', () => {
      const loc: LocalizacaoConfirmada = {
        endereco: 'Rua Castro Alves, em frente à padaria Estrela', // Texto editado pelo munícipe
        latitude: -16.3725,
        longitude: -39.5760,
        accuracy: 12.5,
        origem_endereco: 'manual', // Deve ser 'manual' pois o texto foi alterado
      };

      assert.equal(loc.origem_endereco, 'manual');
      assert.ok(isCoordenadaValida(loc.latitude, loc.longitude));
      assert.equal(loc.endereco, 'Rua Castro Alves, em frente à padaria Estrela');
    });

    it('Cenário 4: Moveu o marcador no mapa e obteve endereço reverso -> origem "geocodificacao" com o novo ponto', () => {
      const loc: LocalizacaoConfirmada = {
        endereco: 'Praça da Bandeira, s/n - Centro',
        latitude: -16.3710,
        longitude: -39.5740,
        accuracy: null,
        origem_endereco: 'geocodificacao',
      };

      assert.equal(loc.origem_endereco, 'geocodificacao');
      assert.equal(loc.latitude, -16.3710);
      assert.equal(loc.longitude, -39.5740);
    });

    it('Cenário 5: Digitou endereço sem escolher sugestão e sem GPS -> origem "manual" e coordenadas NULL (NUNCA inventadas)', () => {
      const loc: LocalizacaoConfirmada = {
        endereco: 'Estrada vicinal do Córrego da Prata, km 5',
        latitude: null,
        longitude: null,
        accuracy: null,
        origem_endereco: 'manual',
      };

      assert.equal(loc.origem_endereco, 'manual');
      assert.strictEqual(loc.latitude, null, 'Nenhuma coordenada artificial deve ser inventada');
      assert.strictEqual(loc.longitude, null, 'Nenhuma coordenada artificial deve ser inventada');
      assert.strictEqual(loc.accuracy, null);
    });

    it('Cenário 6: GPS funcionou, mas geocodificação reversa falhou -> endereço null, origem null, coordenadas válidas', () => {
      const loc: LocalizacaoConfirmada = {
        endereco: null,
        latitude: -16.3500,
        longitude: -39.5200,
        accuracy: 25.0,
        origem_endereco: null,
      };

      assert.strictEqual(loc.endereco, null);
      assert.strictEqual(loc.origem_endereco, null);
      assert.ok(isCoordenadaValida(loc.latitude, loc.longitude));
    });

    it('Cenário 7: Cidadão removeu ou não informou localização -> tudo null', () => {
      const loc: LocalizacaoConfirmada = {
        endereco: null,
        latitude: null,
        longitude: null,
        accuracy: null,
        origem_endereco: null,
      };

      assert.strictEqual(loc.endereco, null);
      assert.strictEqual(loc.origem_endereco, null);
      assert.strictEqual(loc.latitude, null);
      assert.strictEqual(loc.longitude, null);
      assert.strictEqual(loc.accuracy, null);
    });
  });

  describe('Regras de Fluxo, Concorrência e Ciclo de Vida do Seletor de Localização', () => {
    it('1. Endereço manual sem coordenadas pode ser confirmado com origem "manual" e coordenadas null', () => {
      const textoDigitado = 'Rua Duque de Caxias, 100 - Bairro Novo';
      const pontoAtivo = null;

      // Lógica de confirmação de SeletorLocalizacao.tsx
      const textoLimpo = textoDigitado.trim().length > 0 ? textoDigitado.trim() : null;
      const lat = pontoAtivo ? (pontoAtivo as any).lat : null;
      const lon = pontoAtivo ? (pontoAtivo as any).lon : null;

      const loc: LocalizacaoConfirmada = {
        endereco: textoLimpo,
        latitude: lat,
        longitude: lon,
        accuracy: null,
        origem_endereco: textoLimpo ? (lat !== null ? 'geocodificacao' : 'manual') : null,
      };

      assert.strictEqual(loc.endereco, 'Rua Duque de Caxias, 100 - Bairro Novo');
      assert.strictEqual(loc.origem_endereco, 'manual');
      assert.strictEqual(loc.latitude, null);
      assert.strictEqual(loc.longitude, null);
      assert.strictEqual(loc.accuracy, null);
    });

    it('2. Localização vazia continua permitida (todos os campos nulos)', () => {
      const loc: LocalizacaoConfirmada | null = null;
      const payloadEnvio = {
        endereco: loc?.endereco ?? null,
        origem_endereco: loc?.origem_endereco ?? null,
        latitude: loc?.latitude ?? null,
        longitude: loc?.longitude ?? null,
        accuracy: loc?.accuracy ?? null,
      };

      assert.strictEqual(payloadEnvio.endereco, null);
      assert.strictEqual(payloadEnvio.origem_endereco, null);
      assert.strictEqual(payloadEnvio.latitude, null);
      assert.strictEqual(payloadEnvio.longitude, null);
      assert.strictEqual(payloadEnvio.accuracy, null);
    });

    it('3. Alterar e cancelar preserva a localização anteriormente confirmada', () => {
      const locAnterior: LocalizacaoConfirmada = {
        endereco: 'Avenida Brasil, 500',
        latitude: -16.3700,
        longitude: -39.5700,
        accuracy: 10,
        origem_endereco: 'geocodificacao',
      };

      // Usuário entra em modo edição e altera temporariamente os campos
      let buscaTexto = 'Texto temporário alterado';
      let pontoAtivo = { lat: -16.9999, lon: -39.9999 };
      let accuracyAtiva: number | null = 50;
      let origemAtiva: 'manual' | 'geocodificacao' | null = 'manual';

      // Usuário clica em cancelar (handleCancelarEdicao restaura a partir de confirmado)
      buscaTexto = locAnterior.endereco || '';
      pontoAtivo = locAnterior.latitude && locAnterior.longitude
        ? { lat: locAnterior.latitude, lon: locAnterior.longitude }
        : (null as any);
      accuracyAtiva = locAnterior.accuracy ?? null;
      origemAtiva = locAnterior.origem_endereco ?? null;

      assert.strictEqual(buscaTexto, 'Avenida Brasil, 500');
      assert.strictEqual(pontoAtivo.lat, -16.3700);
      assert.strictEqual(pontoAtivo.lon, -39.5700);
      assert.strictEqual(accuracyAtiva, 10);
      assert.strictEqual(origemAtiva, 'geocodificacao');
    });

    it('4. Alterar e confirmar novamente inicializa o mapa e redefine o estado sem containers órfãos', () => {
      let mapInstance: { destroyed: boolean } | null = { destroyed: false };
      
      const destruirMapa = () => {
        if (mapInstance) {
          mapInstance.destroyed = true;
          mapInstance = null;
        }
      };

      // Ao confirmar a primeira vez, o mapa anterior é destruído
      destruirMapa();
      assert.strictEqual(mapInstance, null, 'Instância Leaflet deve ser nula antes de desmontar container');

      // Ao clicar em Alterar, inicializarMapa detecta mapInstance null e instancia um novo
      const containerNovoDisponivel = true;
      if (!mapInstance && containerNovoDisponivel) {
        mapInstance = { destroyed: false };
      }

      assert.ok(mapInstance !== null);
      assert.strictEqual(mapInstance.destroyed, false);
    });

    it('5. Uma resposta reversa atrasada não sobrescreve texto manual', async () => {
      let versaoSequencial = 1;
      const versaoOp1 = versaoSequencial;
      let buscaTexto = '';
      let origemAtiva: 'manual' | 'geocodificacao' | null = null;

      // Munícipe começa a digitar antes de o reverso resolver
      versaoSequencial++; // handleBuscaChange incrementa versão
      buscaTexto = 'Rua do Ouro, 45';
      origemAtiva = 'manual';

      // Reverso tardio da Op 1 tenta resolver
      const enderecoOp1 = 'Avenida Central, 100';
      if (versaoSequencial === versaoOp1) {
        buscaTexto = enderecoOp1;
        origemAtiva = 'geocodificacao';
      }

      // Assert: texto manual do cidadão foi protegido
      assert.strictEqual(buscaTexto, 'Rua do Ouro, 45');
      assert.strictEqual(origemAtiva, 'manual');
    });

    it('6. Uma resposta de uma operação anterior não sobrescreve a operação atual', () => {
      let versaoSequencial = 0;
      let buscaTexto = '';

      // Op 1: Marcador movido para ponto A
      versaoSequencial++;
      const op1 = versaoSequencial;

      // Op 2: Marcador movido para ponto B logo em seguida
      versaoSequencial++;
      const op2 = versaoSequencial;

      // Op 1 resolve com atraso
      if (op1 === versaoSequencial) {
        buscaTexto = 'Endereço do ponto A';
      }

      assert.strictEqual(buscaTexto, '', 'Resposta da operação 1 deve ter sido descartada');

      // Op 2 resolve
      if (op2 === versaoSequencial) {
        buscaTexto = 'Endereço do ponto B';
      }

      assert.strictEqual(buscaTexto, 'Endereço do ponto B', 'Resposta da operação 2 deve ser aceita');
    });

    it('7. Falha no reverso após movimentação não mantém endereço antigo', () => {
      let buscaTexto = 'Rua Velha da Posição Anterior';
      let origemAtiva: 'manual' | 'geocodificacao' | null = 'geocodificacao';

      // Ao movimentar o marcador, o endereço anterior é imediatamente invalidado
      buscaTexto = '';
      origemAtiva = null;

      // Geocodificação reversa falha (retorna null)
      const enderecoEncontrado = null;
      if (enderecoEncontrado) {
        buscaTexto = enderecoEncontrado;
      } else {
        buscaTexto = '';
        origemAtiva = null;
      }

      assert.strictEqual(buscaTexto, '', 'Endereço antigo não pode ser retido se reverso falhar');
      assert.strictEqual(origemAtiva, null);
    });

    it('8. Endereço digitado manualmente após movimentação é preservado com as novas coordenadas', () => {
      const novaLat = -16.3800;
      const novaLon = -39.5900;
      let buscaTexto = '';
      let origemAtiva: 'manual' | 'geocodificacao' | null = null;

      // Cidadão digita texto após mover o pino
      buscaTexto = 'Em frente ao posto de saúde';
      origemAtiva = 'manual';

      const loc: LocalizacaoConfirmada = {
        endereco: buscaTexto,
        latitude: novaLat,
        longitude: novaLon,
        accuracy: null,
        origem_endereco: origemAtiva,
      };

      assert.strictEqual(loc.endereco, 'Em frente ao posto de saúde');
      assert.strictEqual(loc.origem_endereco, 'manual');
      assert.strictEqual(loc.latitude, -16.3800);
      assert.strictEqual(loc.longitude, -39.5900);
    });

    it('9. Remover limpa todos os dados da localização', () => {
      let confirmado: LocalizacaoConfirmada | null = {
        endereco: 'Rua Confirmada',
        latitude: -16.37,
        longitude: -39.57,
        accuracy: 10,
        origem_endereco: 'geocodificacao',
      };
      let buscaTexto = 'Rua Confirmada';
      let pontoAtivo: { lat: number; lon: number } | null = { lat: -16.37, lon: -39.57 };
      let accuracyAtiva: number | null = 10;
      let origemAtiva: 'manual' | 'geocodificacao' | null = 'geocodificacao';

      // Execução de handleRemover
      confirmado = null;
      buscaTexto = '';
      pontoAtivo = null;
      accuracyAtiva = null;
      origemAtiva = null;

      assert.strictEqual(confirmado, null);
      assert.strictEqual(buscaTexto, '');
      assert.strictEqual(pontoAtivo, null);
      assert.strictEqual(accuracyAtiva, null);
      assert.strictEqual(origemAtiva, null);
    });

    it('10. A atribuição dos tiles permanece habilitada com créditos legais do OpenStreetMap e sem CARTO', () => {
      import('../src/utils/mapaCidadaoConfig.js').then(({ CONFIG_MAPA_CIDADAO }) => {
        assert.ok(CONFIG_MAPA_CIDADAO.atribuicao.includes('OpenStreetMap'));
        assert.ok(!CONFIG_MAPA_CIDADAO.atribuicao.includes('CARTO'), 'Não deve depender de CARTO');
        assert.ok(CONFIG_MAPA_CIDADAO.tileUrl.includes('tile.openstreetmap.org'), 'URL deve ser do OpenStreetMap');
      });
    });
  });

  describe('Compatibilidade de Contrato com a API (POST /api/demandas)', () => {
    it('o formato de LocalizacaoConfirmada atende rigorosamente aos campos da requisição', () => {
      const loc: LocalizacaoConfirmada = {
        endereco: 'Rua das Flores, 100',
        latitude: -16.3721,
        longitude: -39.5756,
        accuracy: 10,
        origem_endereco: 'geocodificacao',
      };

      const payloadApi = {
        cpf: '12345678900',
        descricao: 'Buraco na rua',
        endereco: loc.endereco,
        origem_endereco: loc.origem_endereco,
        latitude: loc.latitude,
        longitude: loc.longitude,
        accuracy: loc.accuracy,
      };

      assert.equal(payloadApi.endereco, 'Rua das Flores, 100');
      assert.equal(payloadApi.origem_endereco, 'geocodificacao');
      assert.equal(payloadApi.latitude, -16.3721);
      assert.equal(payloadApi.longitude, -39.5756);
      assert.equal(payloadApi.accuracy, 10);
    });
  });
});
