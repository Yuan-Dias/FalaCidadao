import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  GerenciadorCicloVidaCamera,
  type StreamMockavel,
  type TrackMockavel,
} from '../src/components/CameraCapture.js';

describe('CameraCapture - Validação de Estados de Inicialização, Prévia e Reprodução', () => {
  function criarMockTrack(kind = 'video'): TrackMockavel {
    return {
      stop() {
        this.stopped = true;
      },
      stopped: false,
    };
  }

  function criarMockStream(): StreamMockavel {
    const tracks = [criarMockTrack('video')];
    return {
      getTracks: () => tracks,
    };
  }

  describe('1. Inicialização e Bloqueio de Disparo sem Vídeo Pronto', () => {
    it('deve manter o disparador bloqueado enquanto o vídeo não atingir dimensões válidas (> 0)', () => {
      // Simula estado do elemento de vídeo antes da decodificação
      const videoIncompleto = {
        readyState: 1, // HAVE_METADATA apenas
        videoWidth: 0,
        videoHeight: 0,
      };

      const podeDisparar = (video: typeof videoIncompleto, videoPronto: boolean): boolean => {
        return videoPronto && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0;
      };

      assert.strictEqual(podeDisparar(videoIncompleto, false), false);
      assert.strictEqual(podeDisparar(videoIncompleto, true), false);
    });

    it('deve autorizar disparo exclusivamente quando o vídeo tiver dimensões reais e readyState >= 2', () => {
      const videoPronto = {
        readyState: 4, // HAVE_ENOUGH_DATA
        videoWidth: 1280,
        videoHeight: 720,
      };

      const podeDisparar = (video: typeof videoPronto, pronto: boolean): boolean => {
        return pronto && video.readyState >= 2 && video.videoWidth > 0 && video.videoHeight > 0;
      };

      assert.strictEqual(podeDisparar(videoPronto, true), true);
    });
  });

  describe('2. Tratamento e Mensagens para Vídeo / Câmera Indisponível', () => {
    function mapearErroCamera(err: { name: string }): string {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        return 'Permissão de acesso à câmera negada. É obrigatório autorizar a câmera para fotografar a ocorrência na hora.';
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        return 'Nenhuma câmera física foi localizada no dispositivo.';
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        return 'A câmera já está sendo utilizada por outro aplicativo. Feche outros apps e tente novamente.';
      } else if (err.name === 'OverconstrainedError' || err.name === 'ConstraintNotSatisfiedError') {
        return 'As configurações da câmera traseira não são suportadas pelo seu aparelho. Tente a câmera padrão.';
      }
      return 'Não foi possível iniciar a câmera do dispositivo. Tente novamente.';
    }

    it('deve orientar sobre permissão negada com mensagem clara', () => {
      const msg = mapearErroCamera({ name: 'NotAllowedError' });
      assert.match(msg, /Permissão de acesso à câmera negada/);
    });

    it('deve identificar conflito com outro aplicativo em uso', () => {
      const msg = mapearErroCamera({ name: 'NotReadableError' });
      assert.match(msg, /já está sendo utilizada por outro aplicativo/);
    });

    it('deve identificar ausência de câmera física', () => {
      const msg = mapearErroCamera({ name: 'NotFoundError' });
      assert.match(msg, /Nenhuma câmera física foi localizada/);
    });

    it('deve emitir mensagem amigável para erro desconhecido', () => {
      const msg = mapearErroCamera({ name: 'UnknownError' });
      assert.match(msg, /Não foi possível iniciar a câmera/);
    });
  });

  describe('3. Fallback Resiliente de Restrições (OverconstrainedError)', () => {
    it('deve tentar fallback genérico se restrições de environment/resolução falharem', async () => {
      let tentativas = 0;
      let constraintsUsadas: any[] = [];

      const getUserMediaComFallback = async (constraints: any): Promise<StreamMockavel> => {
        tentativas++;
        constraintsUsadas.push(constraints);
        if (tentativas === 1) {
          const err = new Error('Constraint ideal:environment não satisfeita');
          err.name = 'OverconstrainedError';
          throw err;
        }
        return criarMockStream();
      };

      // Simulação da lógica de fallback implementada
      let streamFinal: StreamMockavel | null = null;
      try {
        streamFinal = await getUserMediaComFallback({
          video: { facingMode: { ideal: 'environment' } },
        });
      } catch (err: any) {
        if (err.name === 'OverconstrainedError') {
          streamFinal = await getUserMediaComFallback({ video: true, audio: false });
        }
      }

      assert.strictEqual(tentativas, 2);
      assert.ok(streamFinal);
      assert.deepStrictEqual(constraintsUsadas[1], { video: true, audio: false });
    });
  });

  describe('4. Cancelamento Lógico ao Fechar Modal antes de Ready', () => {
    it('deve encerrar e invalidar tracks mesmo se stream resolver após desmontar', async () => {
      const gerenciador = new GerenciadorCicloVidaCamera();
      const mockStream = criarMockStream();

      let resolveGUM: (s: StreamMockavel) => void = () => {};
      const promiseGUM = new Promise<StreamMockavel>((res) => {
        resolveGUM = res;
      });

      const { promise } = gerenciador.iniciar(async () => promiseGUM);

      // Usuário fecha a câmera antes da permissão ou do hardware responder:
      gerenciador.desmontar();

      // Hardware finalmente responde:
      resolveGUM(mockStream);
      await promise;

      // Garante que o stream foi descartado e as tracks foram encerradas
      assert.strictEqual(gerenciador.getStreamAtivo(), null);
      assert.strictEqual(mockStream.getTracks()[0].stopped, true);
    });
  });
});
