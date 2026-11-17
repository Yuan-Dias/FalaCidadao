export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: string;
  type: ToastType;
  message: string;
  code?: string;
}

type ToastListener = (toast: ToastMessage) => void;
const listeners: ToastListener[] = [];

export const toastService = {
  subscribe(listener: ToastListener) {
    listeners.push(listener);
    return () => {
      const idx = listeners.indexOf(listener);
      if (idx !== -1) listeners.splice(idx, 1);
    };
  },
  show(message: string, type: ToastType = 'info', code?: string) {
    const toast: ToastMessage = {
      id: Math.random().toString(36).substring(2, 9),
      type,
      message,
      code
    };
    listeners.forEach((fn) => fn(toast));
  },
  error(message: string, code?: string) {
    this.show(message, 'error', code);
  },
  success(message: string) {
    this.show(message, 'success');
  },
  warning(message: string) {
    this.show(message, 'warning');
  },
  info(message: string) {
    this.show(message, 'info');
  }
};
