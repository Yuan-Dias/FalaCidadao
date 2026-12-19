import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  toastService,
  adicionarToastNaFila,
  removerToastDaFila,
  criarGerenciadorTimersToast,
  type ToastMessage,
  type ToastType,
} from '../services/toast';

const ESTILO_POR_TIPO: Record<
  ToastType,
  { container: string; icone: string; rotulo: string }
> = {
  success: {
    container: 'bg-emerald-50 border-emerald-200 border-l-emerald-600 text-emerald-950',
    icone: 'text-emerald-700',
    rotulo: 'Sucesso',
  },
  error: {
    container: 'bg-rose-50 border-rose-200 border-l-rose-600 text-rose-950',
    icone: 'text-rose-700',
    rotulo: 'Erro',
  },
  warning: {
    container: 'bg-amber-50 border-amber-200 border-l-amber-600 text-amber-950',
    icone: 'text-amber-700',
    rotulo: 'Aviso',
  },
  info: {
    container: 'bg-sky-50 border-sky-200 border-l-sky-600 text-sky-950',
    icone: 'text-sky-700',
    rotulo: 'Informação',
  },
};

function IconeToast({ tipo, className }: { tipo: ToastType; className: string }) {
  if (tipo === 'success') {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
      </svg>
    );
  }
  if (tipo === 'error') {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
      </svg>
    );
  }
  if (tipo === 'warning') {
    return (
      <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
      </svg>
    );
  }
  return (
    <svg className={className} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
    </svg>
  );
}

function ItemToast({
  toast,
  onDispensar,
}: {
  toast: ToastMessage;
  onDispensar: (id: string) => void;
}) {
  const estilo = ESTILO_POR_TIPO[toast.type];

  return (
    <div
      className={`pointer-events-auto flex items-start justify-between gap-2.5 p-3.5 rounded-xl border border-l-4 shadow-lg transition-opacity duration-200 motion-reduce:transition-none ${estilo.container}`}
    >
      <div className="flex items-start gap-2.5 flex-1 min-w-0">
        <div className="mt-0.5 flex-shrink-0">
          <IconeToast tipo={toast.type} className={`w-5 h-5 ${estilo.icone}`} />
        </div>
        <div className="flex flex-col flex-1 min-w-0">
          <span className="sr-only">{estilo.rotulo}: </span>
          <p className="text-xs font-semibold leading-relaxed break-words">
            {toast.message}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onDispensar(toast.id)}
        aria-label="Fechar notificação"
        className="flex-shrink-0 min-h-[36px] min-w-[36px] -my-1 -mr-1 inline-flex items-center justify-center rounded-lg text-slate-600 hover:text-slate-900 hover:bg-black/5 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-1 cursor-pointer"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </div>
  );
}

export const ToastContainer: React.FC = () => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastsRef = useRef<ToastMessage[]>([]);
  const timersRef = useRef(criarGerenciadorTimersToast());
  const montadoRef = useRef(false);

  const dispensarToast = useCallback((id: string) => {
    timersRef.current.cancelar(id);
    if (!montadoRef.current) return;
    const proxima = removerToastDaFila(toastsRef.current, id);
    toastsRef.current = proxima;
    setToasts(proxima);
  }, []);

  useEffect(() => {
    montadoRef.current = true;
    const gerenciadorTimers = timersRef.current;

    const unsubscribe = toastService.subscribe((novoToast) => {
      if (!montadoRef.current) return;

      const resultado = adicionarToastNaFila(toastsRef.current, novoToast);
      if (resultado.substituidoId) {
        gerenciadorTimers.cancelar(resultado.substituidoId);
      }
      resultado.descartadosIds.forEach((idDescartado) => {
        gerenciadorTimers.cancelar(idDescartado);
      });

      toastsRef.current = resultado.lista;
      setToasts(resultado.lista);

      gerenciadorTimers.agendar(novoToast.id, novoToast.durationMs, () => {
        if (!montadoRef.current) return;
        const proxima = removerToastDaFila(toastsRef.current, novoToast.id);
        toastsRef.current = proxima;
        setToasts(proxima);
      });
    });

    return () => {
      montadoRef.current = false;
      unsubscribe();
      gerenciadorTimers.limparTodos();
    };
  }, []);

  const temToasts = toasts.length > 0;

  useEffect(() => {
    if (!temToasts) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Não interfere quando há diálogo/drawer modal aberto na tela
      if (
        document.querySelector(
          '[role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]'
        )
      ) {
        return;
      }
      const atuais = toastsRef.current;
      const maisRecente = atuais[atuais.length - 1];
      if (maisRecente) {
        dispensarToast(maisRecente.id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [temToasts, dispensarToast]);

  const toastsUrgentes = toasts.filter((t) => t.type === 'error' || t.type === 'warning');
  const toastsInformativos = toasts.filter((t) => t.type === 'success' || t.type === 'info');

  return (
    <aside
      aria-label="Notificações do sistema"
      className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-[70] flex flex-col gap-2.5 pointer-events-none print:hidden"
    >
      <div
        role="alert"
        aria-live="assertive"
        aria-atomic="false"
        className={toastsUrgentes.length > 0 ? 'flex flex-col gap-2.5' : 'contents'}
      >
        {toastsUrgentes.map((toast) => (
          <ItemToast key={toast.id} toast={toast} onDispensar={dispensarToast} />
        ))}
      </div>

      <div
        role="status"
        aria-live="polite"
        aria-atomic="false"
        className={toastsInformativos.length > 0 ? 'flex flex-col gap-2.5' : 'contents'}
      >
        {toastsInformativos.map((toast) => (
          <ItemToast key={toast.id} toast={toast} onDispensar={dispensarToast} />
        ))}
      </div>
    </aside>
  );
};

export default ToastContainer;
