import React, { useEffect, useId, useRef } from 'react';
import type { RoleDialogoConfirmacao, VarianteConfirmacao } from '../utils/confirmacoes';

export interface ConfirmDialogProps {
  aberto: boolean;
  titulo: string;
  descricao: string;
  textoConfirmar: string;
  textoCancelar?: string;
  textoCarregando?: string;
  variante?: VarianteConfirmacao;
  role?: RoleDialogoConfirmacao;
  carregando?: boolean;
  restaurarFocoAoFechar?: boolean;
  fallbackFocoRef?: React.RefObject<HTMLElement | null>;
  onConfirmar: () => void | Promise<void>;
  onCancelar: () => void;
}

const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const ESTILO_VARIANTE: Record<
  VarianteConfirmacao,
  { iconeContainer: string; botaoConfirmar: string }
> = {
  primario: {
    iconeContainer: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    botaoConfirmar:
      'bg-[#15803d] hover:bg-[#166534] text-white focus-visible:ring-[#15803d]',
  },
  atencao: {
    iconeContainer: 'bg-amber-50 text-amber-800 border border-amber-200',
    botaoConfirmar:
      'bg-amber-700 hover:bg-amber-800 text-white focus-visible:ring-amber-700',
  },
  destrutivo: {
    iconeContainer: 'bg-rose-50 text-rose-700 border border-rose-200',
    botaoConfirmar:
      'bg-rose-700 hover:bg-rose-800 text-white focus-visible:ring-rose-700',
  },
};

const elementoPodeReceberFoco = (el: HTMLElement | null): el is HTMLElement => {
  if (!el || !el.isConnected) return false;
  if (el.offsetParent === null) return false;
  if (el.getAttribute('aria-hidden') === 'true') return false;
  if (el.hasAttribute('disabled')) return false;
  if ('disabled' in el && Boolean((el as HTMLButtonElement).disabled)) return false;
  return true;
};

function IconeVariante({ variante }: { variante: VarianteConfirmacao }) {
  if (variante === 'atencao' || variante === 'destrutivo') {
    return (
      <svg
        className="w-5 h-5"
        fill="none"
        stroke="currentColor"
        viewBox="0 0 24 24"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
        />
      </svg>
    );
  }

  return (
    <svg
      className="w-5 h-5"
      fill="none"
      stroke="currentColor"
      viewBox="0 0 24 24"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
      />
    </svg>
  );
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  aberto,
  titulo,
  descricao,
  textoConfirmar,
  textoCancelar = 'Cancelar',
  textoCarregando = 'Salvando...',
  variante = 'primario',
  role = 'dialog',
  carregando = false,
  restaurarFocoAoFechar = true,
  fallbackFocoRef,
  onConfirmar,
  onCancelar,
}) => {
  const tituloId = useId();
  const descricaoId = useId();

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const cancelarRef = useRef<HTMLButtonElement | null>(null);
  const elementoAnteriorRef = useRef<HTMLElement | null>(null);
  const estavaAbertoRef = useRef(false);

  const carregandoRef = useRef(carregando);
  const onCancelarRef = useRef(onCancelar);
  const restaurarFocoRef = useRef(restaurarFocoAoFechar);
  const fallbackFocoRefAtual = useRef(fallbackFocoRef);

  useEffect(() => {
    carregandoRef.current = carregando;
  }, [carregando]);

  useEffect(() => {
    onCancelarRef.current = onCancelar;
  }, [onCancelar]);

  useEffect(() => {
    restaurarFocoRef.current = restaurarFocoAoFechar;
  }, [restaurarFocoAoFechar]);

  useEffect(() => {
    fallbackFocoRefAtual.current = fallbackFocoRef;
  }, [fallbackFocoRef]);

  // Captura o elemento disparador na abertura e restaura o foco no fechamento
  useEffect(() => {
    if (aberto) {
      if (!estavaAbertoRef.current) {
        elementoAnteriorRef.current =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
        estavaAbertoRef.current = true;
      }
      return;
    }

    if (estavaAbertoRef.current) {
      estavaAbertoRef.current = false;
      const anterior = elementoAnteriorRef.current;
      elementoAnteriorRef.current = null;

      if (!restaurarFocoRef.current) return;

      if (elementoPodeReceberFoco(anterior)) {
        anterior.focus();
      } else {
        const fallback = fallbackFocoRefAtual.current?.current ?? null;
        if (fallback && fallback.isConnected && fallback.offsetParent !== null) {
          fallback.focus();
        }
      }
    }
  }, [aberto]);

  // Foco inicial na ação segura, focus trap e Escape
  useEffect(() => {
    if (!aberto) return;

    const frame = window.requestAnimationFrame(() => {
      if (elementoPodeReceberFoco(cancelarRef.current)) {
        cancelarRef.current.focus();
        return;
      }

      const dialogo = dialogRef.current;
      if (!dialogo) return;

      const primeiroFocavel = Array.from(
        dialogo.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).find(elementoPodeReceberFoco);

      if (primeiroFocavel) {
        primeiroFocavel.focus();
      } else {
        dialogo.focus();
      }
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        if (!carregandoRef.current) {
          onCancelarRef.current();
        }
        return;
      }

      if (event.key !== 'Tab' || !dialogRef.current) return;

      const focaveis = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter(elementoPodeReceberFoco);

      if (focaveis.length === 0) {
        event.preventDefault();
        dialogRef.current.focus();
        return;
      }

      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];
      const focoDentro = dialogRef.current.contains(document.activeElement);

      if (!focoDentro) {
        event.preventDefault();
        (event.shiftKey ? ultimo : primeiro).focus();
      } else if (event.shiftKey && document.activeElement === primeiro) {
        event.preventDefault();
        ultimo.focus();
      } else if (!event.shiftKey && document.activeElement === ultimo) {
        event.preventDefault();
        primeiro.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [aberto]);

  // Scroll lock no body enquanto o diálogo estiver aberto, restaurando o valor anterior
  useEffect(() => {
    if (!aberto) return;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflowAnterior;
    };
  }, [aberto]);

  // Garante limpeza da referência caso o componente seja desmontado aberto
  useEffect(() => {
    return () => {
      estavaAbertoRef.current = false;
      elementoAnteriorRef.current = null;
    };
  }, []);

  if (!aberto) return null;

  const estilo = ESTILO_VARIANTE[variante];

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 print:hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget && !carregando) {
          onCancelar();
        }
      }}
    >
      <div
        ref={dialogRef}
        role={role}
        aria-modal="true"
        aria-labelledby={tituloId}
        aria-describedby={descricaoId}
        aria-busy={carregando || undefined}
        tabIndex={-1}
        className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl p-5 sm:p-6 space-y-5 max-h-[calc(100vh-2rem)] overflow-y-auto outline-none font-sans"
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${estilo.iconeContainer}`}
          >
            <IconeVariante variante={variante} />
          </div>

          <div className="min-w-0 flex-1 space-y-1.5">
            <h2
              id={tituloId}
              className="text-base font-black text-slate-900 leading-snug break-words"
            >
              {titulo}
            </h2>
            <p
              id={descricaoId}
              className="text-xs sm:text-sm font-medium text-slate-600 leading-relaxed break-words"
            >
              {descricao}
            </p>
          </div>
        </div>

        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2.5 pt-1">
          <button
            ref={cancelarRef}
            type="button"
            disabled={carregando}
            onClick={() => {
              if (!carregando) onCancelar();
            }}
            className="w-full sm:w-auto min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
          >
            {textoCancelar}
          </button>

          <button
            type="button"
            disabled={carregando}
            onClick={() => {
              if (!carregando) void onConfirmar();
            }}
            className={`w-full sm:w-auto min-h-[44px] sm:min-h-[38px] px-4 py-2 rounded-lg font-extrabold text-xs inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${estilo.botaoConfirmar}`}
          >
            {carregando && (
              <svg
                className="w-4 h-4 animate-spin flex-shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                />
              </svg>
            )}
            <span>{carregando ? textoCarregando : textoConfirmar}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialog;
