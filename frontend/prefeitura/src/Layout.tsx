import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { limparSessao } from './services/sessao';
import { toastService } from './services/toast';
import logoBranca from './assets/logo_branca.png';

interface LayoutProps {
  children: React.ReactNode;
}

const DESKTOP_MEDIA_QUERY = '(min-width: 1024px)';
const FOCUSABLE_SELECTOR =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const handleSair = () => {
    try {
      limparSessao();
    } catch {
      toastService.error(
        'Não foi possível encerrar sua sessão. Verifique as configurações de armazenamento do navegador.'
      );
      return;
    }

    navigate('/login', { replace: true });
  };

  // Estado para controlar se o menu lateral está recolhido/compacto no desktop
  const [menuRecolhido, setMenuRecolhido] = useState(false);

  // Estado do drawer lateral em mobile/tablet (< 1024px)
  const [ehDesktop, setEhDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia(DESKTOP_MEDIA_QUERY).matches : true
  );
  const [drawerAberto, setDrawerAberto] = useState(false);

  const asideRef = useRef<HTMLElement | null>(null);
  const botaoAbrirRef = useRef<HTMLButtonElement | null>(null);
  const botaoFecharRef = useRef<HTMLButtonElement | null>(null);
  const devolverFocoAoFecharRef = useRef(false);

  const drawerModalAtivo = !ehDesktop && drawerAberto;
  const drawerOculto = !ehDesktop && !drawerAberto;
  const compactoDesktop = ehDesktop && menuRecolhido;

  const fecharDrawer = useCallback((devolverFoco: boolean) => {
    devolverFocoAoFecharRef.current = devolverFoco;
    setDrawerAberto(false);
  }, []);

  // Acompanha cruzamento do breakpoint lg (1024px) e fecha o drawer ao entrar em desktop
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mql = window.matchMedia(DESKTOP_MEDIA_QUERY);
    const atualizarViewport = (event: MediaQueryListEvent) => {
      setEhDesktop(event.matches);
      if (event.matches) {
        devolverFocoAoFecharRef.current = false;
        setDrawerAberto(false);
      }
    };

    mql.addEventListener('change', atualizarViewport);
    return () => mql.removeEventListener('change', atualizarViewport);
  }, []);

  // Impede foco via Tab e leitura por tecnologias assistivas quando o drawer está fechado em mobile/tablet
  useEffect(() => {
    const aside = asideRef.current;
    if (!aside) return;
    aside.inert = drawerOculto;
  }, [drawerOculto]);

  // Gerenciamento de foco (inicial, retorno ao fechar, focus trap e Escape) apenas no drawer mobile/tablet aberto
  useEffect(() => {
    if (!drawerModalAtivo) {
      if (devolverFocoAoFecharRef.current) {
        devolverFocoAoFecharRef.current = false;
        botaoAbrirRef.current?.focus();
      }
      return;
    }

    const frame = window.requestAnimationFrame(() => {
      botaoFecharRef.current?.focus();
    });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        fecharDrawer(true);
        return;
      }

      if (event.key !== 'Tab' || !asideRef.current) return;

      const focaveis = Array.from(
        asideRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
      ).filter((el) => el.offsetParent !== null);

      if (focaveis.length === 0) return;

      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];

      const focoDentroDoDrawer = asideRef.current.contains(document.activeElement);

      if (!focoDentroDoDrawer) {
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
  }, [drawerModalAtivo, fecharDrawer]);

  // Scroll lock no body enquanto o drawer mobile/tablet estiver aberto, restaurando o valor anterior
  useEffect(() => {
    if (!drawerModalAtivo) return;
    const overflowAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = overflowAnterior;
    };
  }, [drawerModalAtivo]);

  // Lista de itens do menu lateral com ícones em vetor SVG nítidos
  const menuItems = [
    {
      label: 'Início',
      path: '/home-gestor',
      icon: (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 00-1-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      )
    },
    {
      label: 'Demandas',
      path: '/demandas-gestor',
      icon: (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      )
    },
    {
      label: 'Postagens',
      path: '/postagens-gestor',
      icon: (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
        </svg>
      )
    },
    {
      label: 'Relatórios',
      path: '/relatorios-gestor',
      icon: (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      )
    },
    {
      label: 'Perfil',
      path: '/perfil-gestor',
      icon: (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      )
    }
  ];

  return (
    <div className="min-h-screen bg-[#f1f5f9] flex flex-col lg:flex-row font-sans overflow-x-clip">
      {/* BARRA SUPERIOR MOBILE/TABLET (< 1024px) */}
      <div className="lg:hidden print:hidden sticky top-0 z-30 bg-[#0b192c] text-white px-4 py-2.5 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3 min-w-0">
          <button
            ref={botaoAbrirRef}
            type="button"
            onClick={() => setDrawerAberto(true)}
            aria-label="Abrir menu de navegação"
            aria-expanded={drawerModalAtivo}
            aria-controls="sidebar-navegacao"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#30a838] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b192c]"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>

          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={logoBranca}
              alt="Fala Cidadão"
              className="h-9 object-contain flex-shrink-0"
            />
            <span className="font-black text-base tracking-tight text-white truncate">
              FalaCidadão
            </span>
          </div>
        </div>
      </div>

      {/* BACKDROP DO DRAWER MOBILE/TABLET */}
      {drawerModalAtivo && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/50 lg:hidden print:hidden"
          aria-hidden="true"
          onClick={() => fecharDrawer(true)}
        />
      )}

      {/* MENU LATERAL (DRAWER EM < 1024px, SIDEBAR FIXA RECOLHÍVEL EM >= 1024px) */}
      <aside
        id="sidebar-navegacao"
        ref={asideRef}
        role={drawerModalAtivo ? 'dialog' : undefined}
        aria-modal={drawerModalAtivo ? true : undefined}
        aria-label="Menu de navegação"
        className={`bg-[#0b192c] text-white flex flex-col justify-between transition-all duration-300 ease-in-out print:hidden fixed inset-y-0 left-0 z-50 w-64 p-5 overflow-y-auto transform ${
          drawerAberto ? 'translate-x-0 shadow-xl' : '-translate-x-full'
        } lg:static lg:inset-auto lg:z-20 lg:translate-x-0 lg:shadow-none lg:overflow-visible ${
          menuRecolhido ? 'lg:w-20 lg:p-3' : 'lg:w-64 lg:p-5'
        }`}
      >
        <div className="space-y-6">
          {/* TOPO: LOGO E CONTROLES DE FECHAR (MOBILE) / RECOLHER (DESKTOP) */}
          <div className="flex items-center justify-between gap-2">
            {!compactoDesktop ? (
              <div className="flex items-center gap-2 lg:gap-3 min-w-0">
                <img
                  src={logoBranca}
                  alt="Fala Cidadão"
                  className="h-8 lg:h-10 object-contain flex-shrink-0"
                />
                <span className="font-black text-base lg:text-lg tracking-tight text-white whitespace-nowrap">
                  FalaCidadão
                </span>
              </div>
            ) : (
              <div className="mx-auto font-black text-[#30a838] text-xl">FC</div>
            )}

            {/* Botão para fechar drawer em mobile/tablet */}
            <button
              ref={botaoFecharRef}
              type="button"
              onClick={() => fecharDrawer(true)}
              aria-label="Fechar menu de navegação"
              className="lg:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-200 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#30a838] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b192c]"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            {/* Botão para alternar recolhimento do menu no desktop */}
            <button
              type="button"
              onClick={() => setMenuRecolhido(!menuRecolhido)}
              title={menuRecolhido ? 'Expandir Menu' : 'Recolher Menu'}
              aria-label={menuRecolhido ? 'Expandir menu lateral' : 'Recolher menu lateral'}
              aria-expanded={!menuRecolhido}
              className="hidden lg:inline-flex items-center justify-center p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#30a838] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b192c]"
            >
              <svg
                className={`w-5 h-5 transform transition-transform duration-300 ${
                  menuRecolhido ? 'rotate-180' : 'rotate-0'
                }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                strokeWidth="2.5"
                aria-hidden="true"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
              </svg>
            </button>
          </div>

          {/* NAVEGAÇÃO LATERAL DINÂMICA */}
          <nav aria-label="Navegação principal" className="space-y-2 pt-4">
            {menuItems.map((item) => {
              // Verifica dinamicamente se a rota atual do navegador corresponde ao item
              const isActive =
                location.pathname === item.path ||
                (item.path !== '/home-gestor' && location.pathname.startsWith(item.path));

              return (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => {
                    fecharDrawer(false);
                    navigate(item.path);
                  }}
                  title={compactoDesktop ? item.label : undefined}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-3 rounded-xl font-extrabold text-xs transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#30a838] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b192c] ${
                    isActive
                      ? 'bg-[#30a838] text-white shadow-md'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                  } ${compactoDesktop ? 'justify-center' : 'justify-start'}`}
                >
                  {item.icon}
                  {!compactoDesktop && <span>{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        {/* BOTÃO SAIR */}
        <div className="pt-6 border-t border-slate-800">
          <button
            type="button"
            onClick={handleSair}
            title={compactoDesktop ? 'Sair' : undefined}
            className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-3 rounded-xl font-bold text-xs text-slate-300 hover:bg-rose-600/20 hover:text-rose-400 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b192c] ${
              compactoDesktop ? 'justify-center' : 'justify-start'
            }`}
          >
            <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            {!compactoDesktop && <span>Sair</span>}
          </button>
        </div>
      </aside>

      {/* ÁREA PRINCIPAL DO CONTEÚDO */}
      <main className="flex-1 p-4 lg:p-6 overflow-y-auto min-w-0 transition-all duration-300">
        {children}
      </main>
    </div>
  );
};

export default Layout;
