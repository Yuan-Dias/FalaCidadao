import { useEffect, useState } from 'react';
import { Navigate, Outlet, useOutletContext } from 'react-router-dom';
import { apiFetch, EVENTO_SESSAO_ENCERRADA, limparSessao, obterSessao, SessaoExpiradaError } from './services/sessao';

type Estado = 'verificando' | 'ok' | 'sair' | 'erro';

export interface PerfilAdmin {
  uid: string;
  email: string;
  nome: string | null;
  setor: string | null;
  tipo: 'gestor' | 'secretaria';
}

/** Perfil de quem entrou; disponível em qualquer tela dentro de RotaProtegida. */
// eslint-disable-next-line react-refresh/only-export-components
export const usePerfil = () => useOutletContext<PerfilAdmin>();

/** Texto curto para o cabeçalho: "Gestor geral" ou "Setor de Infraestrutura". */
// eslint-disable-next-line react-refresh/only-export-components
export const descreverPerfil = (p: PerfilAdmin) => (p.tipo === 'gestor' ? 'Gestor geral' : `Setor de ${p.setor}`);

/**
 * Envolve as páginas administrativas. Ao entrar no painel, confirma no backend
 * (GET /api/admin/perfil) que o token é válido; sem sessão, manda para o login.
 * Montada uma vez para todas as rotas filhas: trocar de página não repete a consulta.
 */
export default function RotaProtegida() {
  const [estado, setEstado] = useState<Estado>(() => (obterSessao() ? 'verificando' : 'sair'));
  const [tentativa, setTentativa] = useState(0);
  const [perfil, setPerfil] = useState<PerfilAdmin | null>(null);

  useEffect(() => {
    const sair = () => setEstado('sair');
    window.addEventListener(EVENTO_SESSAO_ENCERRADA, sair);
    return () => window.removeEventListener(EVENTO_SESSAO_ENCERRADA, sair);
  }, []);

  useEffect(() => {
    if (!obterSessao()) return;
    let ativo = true;
    apiFetch('/api/admin/perfil')
      .then(async (r) => {
        if (r.status === 403) {
          // Usuário autenticado, mas sem perfil administrativo: descarta a sessão.
          try { limparSessao(); } catch { /* volta ao login mesmo assim */ }
        }
        const corpo = r.ok ? await r.json().catch(() => null) : null;
        if (!ativo) return;
        if (corpo?.dados) setPerfil(corpo.dados);
        setEstado(r.ok && corpo?.dados ? 'ok' : r.status === 403 ? 'sair' : 'erro');
      })
      .catch((e) => {
        if (ativo) setEstado(e instanceof SessaoExpiradaError ? 'sair' : 'erro');
      });
    return () => {
      ativo = false;
    };
  }, [tentativa]);

  if (estado === 'sair') return <Navigate to="/login" replace />;
  if (estado === 'ok' && perfil) return <Outlet context={perfil} />;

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
