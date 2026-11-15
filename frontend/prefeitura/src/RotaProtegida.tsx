import { useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { apiFetch, EVENTO_SESSAO_ENCERRADA, limparSessao, obterSessao, SessaoExpiradaError } from './services/sessao';

type Estado = 'verificando' | 'ok' | 'sair' | 'erro';

/**
 * Envolve as páginas administrativas. Ao entrar no painel, confirma no backend
 * (GET /api/admin/perfil) que o token é válido; sem sessão, manda para o login.
 * Montada uma vez para todas as rotas filhas: trocar de página não repete a consulta.
 */
export default function RotaProtegida() {
  const [estado, setEstado] = useState<Estado>(() => (obterSessao() ? 'verificando' : 'sair'));
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    const sair = () => setEstado('sair');
    window.addEventListener(EVENTO_SESSAO_ENCERRADA, sair);
    return () => window.removeEventListener(EVENTO_SESSAO_ENCERRADA, sair);
  }, []);

  useEffect(() => {
    if (!obterSessao()) return;
    let ativo = true;
    apiFetch('/api/admin/perfil')
      .then((r) => {
        if (r.status === 403) {
          // Usuário autenticado, mas sem perfil administrativo: descarta a sessão.
          try { limparSessao(); } catch { /* volta ao login mesmo assim */ }
        }
        if (ativo) setEstado(r.ok ? 'ok' : r.status === 403 ? 'sair' : 'erro');
      })
      .catch((e) => {
        if (ativo) setEstado(e instanceof SessaoExpiradaError ? 'sair' : 'erro');
      });
    return () => {
      ativo = false;
    };
  }, [tentativa]);

  if (estado === 'sair') return <Navigate to="/login" replace />;
  if (estado === 'ok') return <Outlet />;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-slate-50 text-slate-700">
      {estado === 'verificando' ? (
        <p role="status">Verificando sua sessão...</p>
      ) : (
        <>
          <p role="alert">Não foi possível verificar sua sessão. Verifique sua conexão.</p>
          <button
            onClick={() => {
              setEstado('verificando');
              setTentativa((t) => t + 1);
            }}
            className="px-4 py-2 rounded-lg bg-green-700 text-white font-bold"
          >
            Tentar novamente
          </button>
        </>
      )}
    </div>
  );
}
