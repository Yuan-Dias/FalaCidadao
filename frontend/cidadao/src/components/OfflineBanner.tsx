import { useState, useEffect } from 'react';
import { toastService } from '../services/toast.js';

export default function OfflineBanner() {
  const [isOffline, setIsOffline] = useState(() => {
    return typeof navigator !== 'undefined' ? !navigator.onLine : false;
  });

  useEffect(() => {
    const handleOnline = () => {
      setIsOffline(false);
      toastService.success('Conexão com a internet restabelecida!');
    };

    const handleOffline = () => {
      setIsOffline(true);
      toastService.warning('Você perdeu a conexão com a internet.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <div 
      role="alert" 
      aria-live="assertive"
      className="bg-amber-500 text-white text-[13px] font-bold px-4 py-2 flex items-center justify-center gap-2 sticky top-0 z-50 shadow-md text-center"
    >
      <svg className="w-4 h-4 flex-shrink-0 animate-pulse" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
      </svg>
      <span>Você está offline. Verifique sua conexão com a rede para enviar dados.</span>
    </div>
  );
}
