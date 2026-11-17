import { useState, useEffect } from 'react';
import { toastService, type ToastMessage } from '../services/toast.js';

export default function ToastContainer() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const unsubscribe = toastService.subscribe((novoToast) => {
      setToasts((atuais) => [...atuais, novoToast]);

      // Auto-dismiss após 5 segundos
      setTimeout(() => {
        removerToast(novoToast.id);
      }, 5000);
    });

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && toasts.length > 0) {
        // Remove o toast mais recente ao pressionar Escape
        setToasts((atuais) => atuais.slice(0, atuais.length - 1));
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      unsubscribe();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [toasts.length]);

  const removerToast = (id: string) => {
    setToasts((atuais) => atuais.filter((t) => t.id !== id));
  };

  if (toasts.length === 0) return null;

  return (
    <aside 
      aria-label="Notificações do sistema"
      className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-50 flex flex-col gap-2.5 pointer-events-none"
    >
      {toasts.map((toast) => {
        const isError = toast.type === 'error';
        const isWarning = toast.type === 'warning';
        const isSuccess = toast.type === 'success';

        let borderClass = 'border-blue-500 bg-blue-50 text-blue-900';
        let icon = (
          <svg className="w-5 h-5 text-blue-600 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
          </svg>
        );

        if (isSuccess) {
          borderClass = 'border-emerald-500 bg-emerald-50 text-emerald-950';
          icon = (
            <svg className="w-5 h-5 text-emerald-600 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
          );
        } else if (isError) {
          borderClass = 'border-red-500 bg-red-50 text-red-950';
          icon = (
            <svg className="w-5 h-5 text-red-600 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
          );
        } else if (isWarning) {
          borderClass = 'border-amber-500 bg-amber-50 text-amber-950';
          icon = (
            <svg className="w-5 h-5 text-amber-600 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
            </svg>
          );
        }

        return (
          <div
            key={toast.id}
            role={isError || isWarning ? 'alert' : 'status'}
            aria-live={isError || isWarning ? 'assertive' : 'polite'}
            className={`pointer-events-auto flex items-start justify-between gap-3 p-4 rounded-xl border-l-4 shadow-lg transition-all animate-in fade-in slide-in-from-top-2 duration-200 ${borderClass}`}
          >
            <div className="flex items-start gap-2.5 flex-1 min-w-0">
              <div className="mt-0.5">{icon}</div>
              <div className="flex flex-col flex-1">
                <span className="text-[13px] font-medium leading-relaxed break-words">
                  {toast.message}
                </span>
                {toast.code && (
                  <span className="text-[11px] font-mono opacity-70 mt-0.5">
                    Código: {toast.code}
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => removerToast(toast.id)}
              aria-label="Fechar notificação"
              className="text-gray-400 hover:text-gray-700 p-1 -mr-1 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#288C4E] cursor-pointer transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        );
      })}
    </aside>
  );
}
