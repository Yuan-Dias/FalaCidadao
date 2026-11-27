import { useEffect, useRef, useState } from 'react';

interface CameraWebcamProps {
  onCapturar: (arquivo: File) => void;
  onFechar: () => void;
}

/**
 * Janela com a webcam (usada no computador). Montada só quando aberta,
 * então o estado começa zerado a cada abertura. Devolve a foto como File JPEG,
 * o mesmo formato que a galeria entrega, para seguir o mesmo upload.
 */
export function CameraWebcam({ onCapturar, onFechar }: CameraWebcamProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pronta, setPronta] = useState(false);
  const [capturando, setCapturando] = useState(false);
  const ativoRef = useRef(true); // false quando a janela fecha
  const semSuporte = !navigator.mediaDevices?.getUserMedia;

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelado = false;
    ativoRef.current = true;

    const fecharComEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFechar();
    };
    window.addEventListener('keydown', fecharComEsc);

    if (!semSuporte) {
      navigator.mediaDevices
        .getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
        .then((s) => {
          // Janela fechada antes de a câmera chegar: desliga na hora.
          if (cancelado) {
            s.getTracks().forEach((t) => t.stop());
            return;
          }
          stream = s;
          if (videoRef.current) videoRef.current.srcObject = s;
        })
        .catch((err: DOMException) => {
          if (cancelado) return;
          if (err.name === 'NotAllowedError') setErro('Permissão da câmera negada. Libere o acesso no navegador ou escolha uma foto da galeria.');
          else if (err.name === 'NotFoundError') setErro('Nenhuma câmera foi encontrada neste dispositivo.');
          else if (err.name === 'NotReadableError') setErro('A câmera está sendo usada por outro aplicativo.');
          else setErro('Não foi possível abrir a câmera.');
        });
    }

    return () => {
      cancelado = true;
      ativoRef.current = false;
      window.removeEventListener('keydown', fecharComEsc);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [semSuporte, onFechar]);

  const fotografar = () => {
    const video = videoRef.current;
    if (capturando || !video || !video.videoWidth) return; // trava o segundo clique
    setCapturando(true);
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!ativoRef.current) return; // janela fechada antes de a foto ficar pronta: descarta
        if (!blob) {
          setCapturando(false);
          setErro('Não foi possível gerar a foto. Tente novamente.');
          return;
        }
        onCapturar(new File([blob], `foto-${Date.now()}.jpg`, { type: 'image/jpeg' }));
      },
      'image/jpeg',
      0.9
    );
  };

  const mensagemErro = semSuporte
    ? 'Este navegador não permite usar a câmera aqui. Use "Escolher da galeria".'
    : erro;

  return (
    <div role="dialog" aria-modal="true" aria-label="Tirar foto" className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-white rounded-2xl overflow-hidden flex flex-col">
        {mensagemErro ? (
          <p role="alert" className="p-6 text-[14px] text-red-600 text-center">{mensagemErro}</p>
        ) : (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            onLoadedData={() => setPronta(true)}
            className="w-full aspect-video bg-black object-contain"
          />
        )}
        <div className="flex gap-2 p-3">
          <button
            type="button"
            onClick={onFechar}
            autoFocus
            className="flex-1 h-11 rounded-xl border border-slate-200 text-[14px] font-bold text-slate-700 cursor-pointer"
          >
            Cancelar
          </button>
          {!mensagemErro && (
            <button
              type="button"
              onClick={fotografar}
              disabled={!pronta || capturando}
              className="flex-1 h-11 rounded-xl bg-[#288C4E] text-white text-[14px] font-bold cursor-pointer disabled:opacity-50"
            >
              {pronta ? 'Fotografar' : 'Abrindo câmera...'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
