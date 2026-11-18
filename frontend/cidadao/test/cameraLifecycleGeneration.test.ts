import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  GerenciadorCicloVidaCamera,
  type StreamMockavel,
  type TrackMockavel,
} from '../src/components/CameraCapture.js';

function criarMockStream(id = 'stream-1'): { stream: StreamMockavel; tracks: TrackMockavel[] } {
  const tracks: TrackMockavel[] = [
    {
      stop() {
        this.stopped = true;
      },
      stopped: false,
    },
    {
      stop() {
        this.stopped = true;
      },
      stopped: false,
    },
  ];

  const stream: StreamMockavel = {
    getTracks: () => tracks,
  };

  return { stream, tracks };
}

describe('GerenciadorCicloVidaCamera - Controle de Gerações e Concorrência de Tracks (NC-05 / StrictMode)', () => {
  it('1. Inicialização normal: instala o stream e mantém tracks ativas', async () => {
    const gerenciador = new GerenciadorCicloVidaCamera();
    const { stream, tracks } = criarMockStream('normal');

    let streamInstalado: any = null;
    const { promise } = gerenciador.iniciar(
      async () => stream,
      (s) => {
        streamInstalado = s;
      }
    );

    await promise;

    assert.strictEqual(streamInstalado, stream);
    assert.strictEqual(gerenciador.getStreamAtivo(), stream);
    assert.strictEqual(tracks[0].stopped, false);
    assert.strictEqual(tracks[1].stopped, false);
  });

  it('2. Fechamento durante getUserMedia() pendente: encerra stream quando resolver e não instala', async () => {
    const gerenciador = new GerenciadorCicloVidaCamera();
    const { stream, tracks } = criarMockStream('pendente');

    let resolvePromise: (s: StreamMockavel) => void = () => {};
    const getUserMediaPromise = new Promise<StreamMockavel>((resolve) => {
      resolvePromise = resolve;
    });

    let streamInstalado = false;
    const { promise } = gerenciador.iniciar(
      () => getUserMediaPromise,
      () => {
        streamInstalado = true;
      }
    );

    // O usuário fecha o modal enquanto getUserMedia() ainda não retornou
    gerenciador.encerrar();

    // getUserMedia() finalmente resolve após o fechamento
    resolvePromise(stream);
    await promise;

    assert.strictEqual(streamInstalado, false);
    assert.strictEqual(gerenciador.getStreamAtivo(), null);
    assert.strictEqual(tracks[0].stopped, true, 'Track 0 deve ter sido interrompida imediatamente');
    assert.strictEqual(tracks[1].stopped, true, 'Track 1 deve ter sido interrompida imediatamente');
  });

  it('3. Reabertura antes da resolução da Promise anterior: invalida a anterior e instala apenas a nova', async () => {
    const gerenciador = new GerenciadorCicloVidaCamera();
    const { stream: streamAntigo, tracks: tracksAntigas } = criarMockStream('antigo');
    const { stream: streamNovo, tracks: tracksNovas } = criarMockStream('novo');

    let resolveAntigo: (s: StreamMockavel) => void = () => {};
    const promiseAntigaGUM = new Promise<StreamMockavel>((resolve) => {
      resolveAntigo = resolve;
    });

    let streamInstalado: any = null;

    // Dispara 1ª inicialização
    const call1 = gerenciador.iniciar(
      () => promiseAntigaGUM,
      (s) => {
        streamInstalado = s;
      }
    );

    // Reabertura rápida (dispara 2ª inicialização)
    const call2 = gerenciador.iniciar(
      async () => streamNovo,
      (s) => {
        streamInstalado = s;
      }
    );

    await call2.promise;

    // Stream novo foi instalado
    assert.strictEqual(streamInstalado, streamNovo);
    assert.strictEqual(gerenciador.getStreamAtivo(), streamNovo);

    // Agora resolve a chamada antiga pendente
    resolveAntigo(streamAntigo);
    await call1.promise;

    // Tracks antigas devem ter sido interrompidas
    assert.strictEqual(tracksAntigas[0].stopped, true, 'Track antiga 0 deve ser parada');
    assert.strictEqual(tracksAntigas[1].stopped, true, 'Track antiga 1 deve ser parada');

    // Stream ativo permanece sendo o novo
    assert.strictEqual(gerenciador.getStreamAtivo(), streamNovo);
    assert.strictEqual(tracksNovas[0].stopped, false);
  });

  it('4. Duas inicializações com resoluções fora de ordem: Promise antiga que resolve tarde não sobrescreve a nova', async () => {
    const gerenciador = new GerenciadorCicloVidaCamera();
    const { stream: streamLento, tracks: tracksLentas } = criarMockStream('lento');
    const { stream: streamRapido, tracks: tracksRapidas } = criarMockStream('rapido');

    let resolveLento: (s: StreamMockavel) => void = () => {};
    const promiseLenta = new Promise<StreamMockavel>((resolve) => {
      resolveLento = resolve;
    });

    let streamInstalado: any = null;

    // Geração 1: chamada lenta
    const call1 = gerenciador.iniciar(
      () => promiseLenta,
      (s) => {
        streamInstalado = s;
      }
    );

    // Geração 2: chamada rápida
    const call2 = gerenciador.iniciar(
      async () => streamRapido,
      (s) => {
        streamInstalado = s;
      }
    );

    // Chamada 2 resolve primeiro
    await call2.promise;
    assert.strictEqual(streamInstalado, streamRapido);

    // Chamada 1 resolve posteriormente (fora de ordem)
    resolveLento(streamLento);
    await call1.promise;

    // Verifica que o stream lento foi cancelado e tracks paradas
    assert.strictEqual(tracksLentas[0].stopped, true, 'Track lenta deve receber stop');
    assert.strictEqual(tracksLentas[1].stopped, true, 'Track lenta deve receber stop');

    // O stream rápido permanece instalado
    assert.strictEqual(gerenciador.getStreamAtivo(), streamRapido);
    assert.strictEqual(streamInstalado, streamRapido);
  });

  it('5. Resolução tardia de uma Promise invalidada: garante interrupção de todas as tracks', async () => {
    const gerenciador = new GerenciadorCicloVidaCamera();
    const { stream, tracks } = criarMockStream('tardia');

    let resolver: any;
    const promiseGUM = new Promise<StreamMockavel>((res) => {
      resolver = res;
    });

    const { promise } = gerenciador.iniciar(
      () => promiseGUM,
      () => {}
    );

    // Invalida a geração chamando encerrar
    gerenciador.encerrar();

    // Passam-se milissegundos e a promise finalmente entrega as tracks
    resolver(stream);
    await promise;

    assert.strictEqual(tracks[0].stopped, true);
    assert.strictEqual(tracks[1].stopped, true);
    assert.strictEqual(gerenciador.getStreamAtivo(), null);
  });

  it('6. Desmontagem durante inicialização: tracks são paradas assim que o hardware responder', async () => {
    const gerenciador = new GerenciadorCicloVidaCamera();
    const { stream, tracks } = criarMockStream('desmontagem');

    let resolver: any;
    const promiseGUM = new Promise<StreamMockavel>((res) => {
      resolver = res;
    });

    let instalado = false;
    const { promise } = gerenciador.iniciar(
      () => promiseGUM,
      () => {
        instalado = true;
      }
    );

    // Componente é desmontado
    gerenciador.desmontar();
    assert.strictEqual(gerenciador.isMontado(), false);

    // Browser responde
    resolver(stream);
    await promise;

    assert.strictEqual(instalado, false);
    assert.strictEqual(tracks[0].stopped, true);
    assert.strictEqual(tracks[1].stopped, true);
  });

  it('7. Ciclo React StrictMode (monta -> desmonta -> remonta): stream da 1ª montagem é cancelado e somente a 2ª instala', async () => {
    const gerenciador = new GerenciadorCicloVidaCamera();
    const { stream: stream1, tracks: tracks1 } = criarMockStream('strict-1');
    const { stream: stream2, tracks: tracks2 } = criarMockStream('strict-2');

    let resolve1: any;
    const promise1 = new Promise<StreamMockavel>((res) => {
      resolve1 = res;
    });

    // 1ª Montagem
    gerenciador.montar();
    let streamInstalado: any = null;
    const call1 = gerenciador.iniciar(
      () => promise1,
      (s) => {
        streamInstalado = s;
      }
    );

    // StrictMode desmontagem simulada imediata
    gerenciador.desmontar();

    // StrictMode 2ª montagem
    gerenciador.montar();
    const call2 = gerenciador.iniciar(
      async () => stream2,
      (s) => {
        streamInstalado = s;
      }
    );

    await call2.promise;
    assert.strictEqual(streamInstalado, stream2);

    // Promise da 1ª montagem resolve depois que o componente já foi remontado
    resolve1(stream1);
    await call1.promise;

    // Como pertencia à geração antiga (call1), deve ter sido completamente parada
    assert.strictEqual(tracks1[0].stopped, true, 'Track da 1ª montagem do StrictMode deve ser parada');
    assert.strictEqual(tracks1[1].stopped, true, 'Track da 1ª montagem do StrictMode deve ser parada');

    // A 2ª continua ativa
    assert.strictEqual(tracks2[0].stopped, false);
    assert.strictEqual(gerenciador.getStreamAtivo(), stream2);
  });

  it('8. Verificação de que todas as tracks obsoletas recebem stop()', async () => {
    const gerenciador = new GerenciadorCicloVidaCamera();
    const { stream, tracks } = criarMockStream('multi-track');

    let resolver: any;
    const p = new Promise<StreamMockavel>((res) => {
      resolver = res;
    });

    const { promise } = gerenciador.iniciar(
      () => p,
      () => {}
    );

    gerenciador.encerrar();
    resolver(stream);
    await promise;

    assert.ok(tracks.length >= 2);
    for (const track of tracks) {
      assert.strictEqual(track.stopped, true, 'Cada uma das tracks deve ter recebido stop()');
    }
  });

  it('9. Verificação de que somente o stream da geração atual é instalado', async () => {
    const gerenciador = new GerenciadorCicloVidaCamera();
    const streams = [criarMockStream('g1'), criarMockStream('g2'), criarMockStream('g3')];

    let streamFinal: any = null;

    // Dispara 3 inicializações sucessivas
    const c1 = gerenciador.iniciar(
      async () => streams[0].stream,
      (s) => {
        streamFinal = s;
      }
    );
    const c2 = gerenciador.iniciar(
      async () => streams[1].stream,
      (s) => {
        streamFinal = s;
      }
    );
    const c3 = gerenciador.iniciar(
      async () => streams[2].stream,
      (s) => {
        streamFinal = s;
      }
    );

    await Promise.all([c1.promise, c2.promise, c3.promise]);

    assert.strictEqual(streamFinal, streams[2].stream);
    assert.strictEqual(gerenciador.getStreamAtivo(), streams[2].stream);

    // Streams 0 e 1 tiveram suas tracks paradas
    assert.strictEqual(streams[0].tracks[0].stopped, true);
    assert.strictEqual(streams[1].tracks[0].stopped, true);
    // Stream 2 ativo
    assert.strictEqual(streams[2].tracks[0].stopped, false);
  });
});
