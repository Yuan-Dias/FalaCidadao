export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
  durationMs: number;
}

export const MAX_TOASTS = 4;

export const TOAST_DURATIONS_MS: Record<ToastType, number> = {
  success: 5000,
  info: 5000,
  warning: 6500,
  error: 8000,
};

type ToastListener = (toast: ToastMessage) => void;

const listeners = new Set<ToastListener>();
let contadorId = 0;

function gerarIdToast(): string {
  contadorId += 1;
  return `toast-${Date.now()}-${contadorId}`;
}

export function adicionarToastNaFila(
  atuais: ToastMessage[],
  novo: ToastMessage,
  limite = MAX_TOASTS
): { lista: ToastMessage[]; substituidoId?: string; descartadosIds: string[] } {
  const chaveNova = `${novo.type}:${novo.message.trim()}`;
  const existente = atuais.find(
    (item) => `${item.type}:${item.message.trim()}` === chaveNova
  );

  const semDuplicado = existente
    ? atuais.filter((item) => item.id !== existente.id)
    : atuais;

  const combinada = [...semDuplicado, novo];
  const excedente = Math.max(0, combinada.length - limite);
  const descartadosIds = combinada.slice(0, excedente).map((item) => item.id);
  const lista = excedente > 0 ? combinada.slice(excedente) : combinada;

  return {
    lista,
    substituidoId: existente?.id,
    descartadosIds,
  };
}

export function removerToastDaFila(atuais: ToastMessage[], id: string): ToastMessage[] {
  return atuais.filter((item) => item.id !== id);
}

export interface GerenciadorTimersToast {
  agendar: (id: string, durationMs: number, aoExpirar: () => void) => void;
  cancelar: (id: string) => void;
  limparTodos: () => void;
  quantidadeAtivos: () => number;
}

export function criarGerenciadorTimersToast(
  agendarTimer: typeof setTimeout = setTimeout,
  cancelarTimer: typeof clearTimeout = clearTimeout
): GerenciadorTimersToast {
  const timers = new Map<string, ReturnType<typeof setTimeout>>();

  const cancelar = (id: string) => {
    const atual = timers.get(id);
    if (atual !== undefined) {
      cancelarTimer(atual);
      timers.delete(id);
    }
  };

  return {
    agendar(id: string, durationMs: number, aoExpirar: () => void) {
      cancelar(id);
      if (durationMs <= 0) return;
      const handle = agendarTimer(() => {
        timers.delete(id);
        aoExpirar();
      }, durationMs);
      timers.set(id, handle);
    },
    cancelar,
    limparTodos() {
      timers.forEach((handle) => cancelarTimer(handle));
      timers.clear();
    },
    quantidadeAtivos() {
      return timers.size;
    },
  };
}

export const toastService = {
  subscribe(listener: ToastListener): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  show(message: string, type: ToastType = 'info', durationMs?: number): ToastMessage | null {
    const textoLimpo = message.trim();
    if (!textoLimpo) return null;

    const toast: ToastMessage = {
      id: gerarIdToast(),
      type,
      message: textoLimpo,
      durationMs: durationMs ?? TOAST_DURATIONS_MS[type],
    };

    listeners.forEach((listener) => listener(toast));
    return toast;
  },

  success(message: string, durationMs?: number): ToastMessage | null {
    return this.show(message, 'success', durationMs);
  },

  error(message: string, durationMs?: number): ToastMessage | null {
    return this.show(message, 'error', durationMs);
  },

  warning(message: string, durationMs?: number): ToastMessage | null {
    return this.show(message, 'warning', durationMs);
  },

  info(message: string, durationMs?: number): ToastMessage | null {
    return this.show(message, 'info', durationMs);
  },
};
