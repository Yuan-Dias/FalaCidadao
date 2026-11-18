import { useState, useEffect, useRef } from 'react';
import { REGRAS_DEMANDA } from '@falacidadao/shared';

export interface DadosCapturaGps {
  latitude: number;
  longitude: number;
  precisao: number;
  timestampGps: number;
  timestampFoto: number;
  deltaTemporalMs: number;
}

interface CameraCaptureProps {
  isOpen: boolean;
  onCapture: (fotoBlob: Blob, dadosGps: DadosCapturaGps) => void;
  onClose: () => void;
}

export interface TrackMockavel {
  stop: () => void;
  stopped?: boolean;
}

export interface StreamMockavel {
  getTracks: () => TrackMockavel[];
}

/**
 * Gerenciador de Ciclo de Vida e Cancelamento Lógico por Geração da Câmera (NC-05 / StrictMode).
 * Garante que nenhuma Promise obsoleta ou fora de ordem consiga instalar ou manter tracks ativas.
 */
export class GerenciadorCicloVidaCamera {
  private geracaoAtual: number = 0;
  private montado: boolean = true;
  private streamAtivo: StreamMockavel | null = null;

  public iniciar(
    getUserMediaFn: () => Promise<StreamMockavel>,
    onInstalarStream?: (stream: StreamMockavel) => void,
    onErro?: (err: any) => void
  ): { geracao: number; promise: Promise<void> } {
    this.encerrar();
    const geracao = ++this.geracaoAtual;

    const promise = (async () => {
      try {
        const stream = await getUserMediaFn();
        // Se o componente foi desmontado ou uma nova geração foi disparada:
        if (!this.montado || geracao !== this.geracaoAtual) {
          stream.getTracks().forEach((t) => {
            try {
              t.stop();
            } catch {}
          });
          return;
        }
        this.streamAtivo = stream;
        if (onInstalarStream) {
          onInstalarStream(stream);
        }
      } catch (err) {
        if (!this.montado || geracao !== this.geracaoAtual) {
          return;
        }
        if (onErro) {
          onErro(err);
        }
      }
    })();

    return { geracao, promise };
  }

  public encerrar(): void {
    this.geracaoAtual++;
    if (this.streamAtivo) {
      this.streamAtivo.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
      this.streamAtivo = null;
    }
  }

  public desmontar(): void {
    this.montado = false;
    this.encerrar();
  }

  public montar(): void {
    this.montado = true;
  }

  public getGeracaoAtual(): number {
    return this.geracaoAtual;
  }

  public getStreamAtivo(): StreamMockavel | null {
    return this.streamAtivo;
  }

  public isMontado(): boolean {
    return this.montado;
  }
}

export default function CameraCapture({ isOpen, onCapture, onClose }: CameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const montadoRef = useRef(true);
  const geracaoIdRef = useRef<number>(0);

  const [stream, setStream] = useState<MediaStream | null>(null);
  const [inicializando, setInicializando] = useState(false);
  const [videoPronto, setVideoPronto] = useState(false);
  const [erroCamera, setErroCamera] = useState<string | null>(null);
  const [obtendoGps, setObtendoGps] = useState(false);
  const [etapaGps, setEtapaGps] = useState<string>('');

  // Gerenciamento seguro de ciclo de vida com controle de gerações (NC-05 / StrictMode)
  useEffect(() => {
    montadoRef.current = true;

    if (isOpen) {
      iniciarCamera();
    } else {
      encerrarStream();
    }

    return () => {
      montadoRef.current = false;
      encerrarStream();
    };
  }, [isOpen]);

  const encerrarStream = () => {
    // Invalida a geração em andamento
    geracaoIdRef.current++;

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Track já finalizada pelo navegador
        }
      });
      streamRef.current = null;
    }

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    if (montadoRef.current) {
      setStream(null);
      setVideoPronto(false);
    }
  };

  const iniciarCamera = async () => {
    encerrarStream();
    const geracaoAtual = ++geracaoIdRef.current;
    setInicializando(true);
    setVideoPronto(false);
    setErroCamera(null);

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      if (montadoRef.current && geracaoAtual === geracaoIdRef.current) {
        setErroCamera(
          'Seu navegador ou dispositivo não oferece suporte à captura direta por câmera. Utilize um navegador moderno com suporte a WebRTC.'
        );
        setInicializando(false);
      }
      return;
    }

    try {
      let mediaStream: MediaStream;
      try {
        mediaStream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });
      } catch (errConstraint: any) {
        // Fallback resiliente se o dispositivo rejeitar constraints de resolução/facingMode
        if (
          errConstraint.name === 'OverconstrainedError' ||
          errConstraint.name === 'ConstraintNotSatisfiedError'
        ) {
          mediaStream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        } else {
          throw errConstraint;
        }
      }

      // Validação de geração e estado de montagem:
      if (!montadoRef.current || geracaoAtual !== geracaoIdRef.current) {
        mediaStream.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {}
        });
        return;
      }

      streamRef.current = mediaStream;
      setStream(mediaStream);
      setInicializando(false);
    } catch (err: any) {
      if (!montadoRef.current || geracaoAtual !== geracaoIdRef.current) return;
      setInicializando(false);
      setVideoPronto(false);

      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setErroCamera(
          'Permissão de acesso à câmera negada. É obrigatório autorizar a câmera para fotografar a ocorrência na hora.'
        );
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setErroCamera('Nenhuma câmera física foi localizada no dispositivo.');
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        setErroCamera(
          'A câmera já está sendo utilizada por outro aplicativo. Feche outros apps e tente novamente.'
        );
      } else {
        setErroCamera('Não foi possível iniciar a câmera do dispositivo. Tente novamente.');
      }
    }
  };

  // Efeito dedicado à vinculação de srcObject, play() explícito e validação de frames reais
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !stream) {
      setVideoPronto(false);
      return;
    }

    let cancelado = false;
    video.srcObject = stream;

    const checarEConfirmarPronto = () => {
      if (!cancelado && video.videoWidth > 0 && video.videoHeight > 0) {
        setVideoPronto(true);
      }
    };

    const tentarReproduzir = async () => {
      try {
        await video.play();
        checarEConfirmarPronto();
      } catch (err) {
        // No Android Chrome, video.play() pode aguardar interação ou metadados
        console.warn('Reprodução da câmera aguardando decodificação de frame:', err);
      }
    };

    video.addEventListener('loadedmetadata', checarEConfirmarPronto);
    video.addEventListener('canplay', checarEConfirmarPronto);
    video.addEventListener('playing', checarEConfirmarPronto);

    tentarReproduzir();

    // Timeout de segurança (10s): se o stream foi obtido mas a renderização de frames travou
    const timeoutId = setTimeout(() => {
      if (!cancelado && (!video.videoWidth || video.videoWidth === 0)) {
        setErroCamera(
          'A câmera foi conectada, mas o fluxo de vídeo não gerou imagem. Verifique as permissões de vídeo do seu navegador e tente novamente.'
        );
      }
    }, 10000);

    return () => {
      cancelado = true;
      clearTimeout(timeoutId);
      video.removeEventListener('loadedmetadata', checarEConfirmarPronto);
      video.removeEventListener('canplay', checarEConfirmarPronto);
      video.removeEventListener('playing', checarEConfirmarPronto);
    };
  }, [stream]);

  /**
   * Sequência Coerente e Sincronizada Foto + GPS (Seção 7):
   * 1. Solicita e obtém posição GPS fresca com maximumAge: 0.
   * 2. Valida atualidade da leitura (<= 15s) e precisão efetiva (<= 200m).
   * 3. Imediatamente após a fixação do GPS, congela o frame da câmera.
   * 4. Valida a diferença temporal entre GPS e captura da foto (<= 15s).
   * 5. Emite a foto e os metadados validados de localização.
   */
  const handleDispararFoto = () => {
    if (obtendoGps || !videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    if (!videoPronto || video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
      setErroCamera('Aguarde a imagem da câmera carregar antes de disparar a fotografia.');
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setErroCamera('Seu dispositivo ou navegador não possui suporte à geolocalização GPS.');
      return;
    }

    setObtendoGps(true);
    setEtapaGps('Fixando sinal GPS de alta precisão no local...');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (!montadoRef.current) return;

        const tGps = pos.timestamp;
        const agora = Date.now();
        const idadeGpsMs = agora - tGps;

        // Validação de frescor do sinal GPS (máximo 15 segundos)
        if (idadeGpsMs > REGRAS_DEMANDA.GPS_FRESCO_MAX_IDADE_MS) {
          setObtendoGps(false);
          setErroCamera('Sinal GPS desatualizado. Vá para local aberto e tente novamente.');
          return;
        }

        // Validação de precisão efetiva do GPS (máximo 200 metros)
        const precisao = pos.coords.accuracy;
        if (precisao > REGRAS_DEMANDA.GPS_PRECISAO_MAXIMA_METROS) {
          setObtendoGps(false);
          setErroCamera(
            `Precisão GPS insuficiente (${Math.round(precisao)}m > ${REGRAS_DEMANDA.GPS_PRECISAO_MAXIMA_METROS}m). Aguarde melhor fixação do sinal em local aberto.`
          );
          return;
        }

        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        if (isNaN(lat) || isNaN(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
          setObtendoGps(false);
          setErroCamera('Coordenadas GPS inválidas recebidas do dispositivo.');
          return;
        }

        // Captura o frame de vídeo no exato instante após a validação do GPS
        const canvas = canvasRef.current;
        if (!canvas) {
          setObtendoGps(false);
          return;
        }

        const tFoto = Date.now();
        const deltaTemporalMs = Math.abs(tFoto - tGps);

        // Validação da diferença temporal entre o GPS e o frame fotografado
        if (deltaTemporalMs > REGRAS_DEMANDA.DELTA_TEMPORAL_FOTO_GPS_MAX_MS) {
          setObtendoGps(false);
          setErroCamera('A diferença temporal entre a leitura GPS e a fotografia excedeu o limite seguro.');
          return;
        }

        const width = video.videoWidth || 640;
        const height = video.videoHeight || 480;

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setObtendoGps(false);
          return;
        }

        ctx.drawImage(video, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (blob && montadoRef.current) {
              encerrarStream();
              setObtendoGps(false);
              onCapture(blob, {
                latitude: lat,
                longitude: lon,
                precisao,
                timestampGps: tGps,
                timestampFoto: tFoto,
                deltaTemporalMs,
              });
            }
          },
          'image/jpeg',
          0.88
        );
      },
      (err) => {
        if (!montadoRef.current) return;
        setObtendoGps(false);

        if (err.code === 1) {
          setErroCamera('Permissão de GPS negada. É indispensável autorizar a localização para vincular à foto.');
        } else if (err.code === 2) {
          setErroCamera('Sinal GPS indisponível no dispositivo. Certifique-se de que a localização está ativada.');
        } else {
          setErroCamera('Tempo limite esgotado para obter coordenadas GPS precisas. Tente novamente em local aberto.');
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0, // Força sinal fresco do chip GPS
      }
    );
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/85 backdrop-blur-xs flex flex-col items-center justify-between z-50 p-4 font-sans antialiased text-white">
      {/* Header */}
      <div className="w-full max-w-[420px] flex items-center justify-between py-3">
        <span className="text-[15px] font-bold text-white flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-pulse"></span>
          Câmera ao Vivo
        </span>
        <button
          type="button"
          onClick={() => {
            encerrarStream();
            onClose();
          }}
          className="text-gray-300 hover:text-white p-2 rounded-full bg-white/10 active:bg-white/20 transition-colors cursor-pointer"
          title="Fechar câmera"
          aria-label="Fechar câmera"
          disabled={obtendoGps}
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Viewfinder da Câmera (O elemento <video> permanece SEMPRE montado) */}
      <div className="w-full max-w-[420px] flex-1 flex flex-col items-center justify-center relative my-2 overflow-hidden rounded-3xl bg-black border border-white/10 shadow-2xl">
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="w-full h-full object-cover rounded-3xl"
        />

        {/* Linhas guia do Viewfinder */}
        {videoPronto && !erroCamera && (
          <div className="absolute inset-8 border border-white/25 rounded-2xl pointer-events-none flex flex-col justify-between p-3">
            <div className="flex justify-between">
              <div className="w-4 h-4 border-t-2 border-l-2 border-emerald-400"></div>
              <div className="w-4 h-4 border-t-2 border-r-2 border-emerald-400"></div>
            </div>
            <div className="flex justify-between">
              <div className="w-4 h-4 border-b-2 border-l-2 border-emerald-400"></div>
              <div className="w-4 h-4 border-b-2 border-r-2 border-emerald-400"></div>
            </div>
          </div>
        )}

        {/* Overlay 1: Inicializando ou aguardando decodificação de frame */}
        {(inicializando || (!videoPronto && !erroCamera)) && (
          <div className="absolute inset-0 bg-black/85 flex flex-col items-center justify-center gap-3 text-center p-6 z-10">
            <svg className="w-8 h-8 text-[#288C4E] animate-spin" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
            </svg>
            <span className="text-[14px] text-gray-300 font-medium">Iniciando câmera e ajustando imagem...</span>
          </div>
        )}

        {/* Overlay 2: Erro na Câmera com tentativa de reconexão */}
        {erroCamera && (
          <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center gap-4 text-center p-6 z-20">
            <div className="w-12 h-12 rounded-full bg-red-500/20 text-red-400 flex items-center justify-center">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
              </svg>
            </div>
            <span className="text-[13px] text-red-300 font-medium leading-relaxed">{erroCamera}</span>
            <button
              type="button"
              onClick={iniciarCamera}
              className="bg-[#288C4E] hover:bg-[#1f6d3d] text-white font-bold text-[13px] px-5 py-2.5 rounded-xl cursor-pointer transition-colors shadow-md active:scale-95"
            >
              Tentar novamente
            </button>
          </div>
        )}

        {/* Overlay 3: Fixação do sinal GPS durante o disparo */}
        {obtendoGps && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center gap-3 p-6 text-center z-30">
            <svg className="w-8 h-8 text-emerald-400 animate-spin" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z"></path>
            </svg>
            <span className="text-[14px] font-bold text-white">{etapaGps}</span>
            <span className="text-[12px] text-gray-300">Mantenha o celular apontado para o local</span>
          </div>
        )}

        {/* Dica inferior quando pronta */}
        {videoPronto && !obtendoGps && !erroCamera && (
          <div className="absolute bottom-4 bg-black/60 backdrop-blur-xs px-3.5 py-1.5 rounded-full text-[11px] text-gray-200 font-medium z-10">
            Enquadre a ocorrência e pressione o disparador
          </div>
        )}
      </div>

      {/* Controles de Disparo */}
      <div className="w-full max-w-[420px] flex items-center justify-center py-4">
        {!erroCamera && (
          <button
            type="button"
            onClick={handleDispararFoto}
            disabled={obtendoGps || !videoPronto || inicializando}
            className="w-18 h-18 rounded-full bg-white flex items-center justify-center shadow-lg active:scale-90 transition-transform cursor-pointer border-4 border-emerald-500/80 hover:bg-emerald-50 disabled:opacity-40 disabled:cursor-not-allowed"
            title={videoPronto ? "Fotografar e vincular GPS" : "Aguardando câmera..."}
            aria-label="Fotografar ocorrência e vincular GPS"
          >
            <div className={`w-13 h-13 rounded-full ${videoPronto ? 'bg-[#288C4E]' : 'bg-slate-400'}`}></div>
          </button>
        )}
      </div>

      {/* Canvas invisível para captura do frame */}
      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
}
