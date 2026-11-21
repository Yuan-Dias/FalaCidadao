import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { limparSessao } from './services/sessao';

interface LayoutProps {
  children: React.ReactNode;
}

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const handleSair = () => {
    try {
      limparSessao();
    } catch {
      window.alert(
        'Não foi possível encerrar sua sessão. Verifique as configurações de armazenamento do navegador.'
      );
      return;
    }

    navigate('/login', { replace: true });
  };

  // Estado para controlar se o menu lateral está recolhido/compacto
  const [menuRecolhido, setMenuRecolhido] = useState(false);

  // Lista de itens do menu lateral com ícones em vetor SVG nítidos
  const menuItems = [
    {
      label: 'Início',
      path: '/home-gestor',
      icon: (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 00-1-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      )
    },
    {
      label: 'Demandas',
      path: '/demandas-gestor',
      icon: (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      )
    },
    {
      label: 'Postagens',
      path: '/postagens-gestor',
      icon: (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
        </svg>
      )
    },
    {
      label: 'Relatórios',
      path: '/relatorios-gestor',
      icon: (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      )
    },
    {
      label: 'Perfil',
      path: '/perfil-gestor',
      icon: (
        <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      )
    }
  ];

  return (
    <div className="min-h-screen bg-[#f1f5f9] flex font-sans">
      
      {/* MENU LATERAL COM ANIMAÇÃO E LARGURA DINÂMICA */}
      <aside
        className={`bg-[#0b192c] text-white flex flex-col justify-between transition-all duration-300 ease-in-out relative z-20 print:hidden ${
          menuRecolhido ? 'w-20 p-3' : 'w-64 p-5'
        }`}
      >
        <div className="space-y-6">
          
          {/* TOPO: LOGO E BOTÃO DE RECOLHER/EXPANDIR */}
          <div className="flex items-center justify-between">
            {!menuRecolhido ? (
              <div className="flex items-center gap-3">
                <img
                  src="/logo_branca.png"
                  alt="Fala Cidadão"
                  className="h-10 object-contain"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
                <span className="font-black text-lg tracking-tight text-white">
                  FalaCidadão
                </span>
              </div>
            ) : (
              <div className="mx-auto font-black text-[#30a838] text-xl">FC</div>
            )}

            {/* Botão para alternar recolhimento do menu */}
            <button
              onClick={() => setMenuRecolhido(!menuRecolhido)}
              title={menuRecolhido ? 'Expandir Menu' : 'Recolher Menu'}
              className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
            >
              <svg
                className={`w-5 h-5 transform transition-transform duration-300 ${
                  menuRecolhido ? 'rotate-180' : 'rotate-0'
                }`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                strokeWidth="2.5"
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
              </svg>
            </button>
          </div>

          {/* NAVEGAÇÃO LATERAL DINÂMICA */}
          <nav className="space-y-2 pt-4">
            {menuItems.map((item) => {
              // Verifica dinamicamente se a rota atual do navegador corresponde ao item
              const isActive =
                location.pathname === item.path ||
                (item.path !== '/home-gestor' && location.pathname.startsWith(item.path));

              return (
                <button
                  key={item.path}
                  onClick={() => navigate(item.path)}
                  title={menuRecolhido ? item.label : undefined}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl font-extrabold text-xs transition-all ${
                    isActive
                      ? 'bg-[#30a838] text-white shadow-md'
                      : 'text-slate-300 hover:bg-slate-800/60 hover:text-white'
                  } ${menuRecolhido ? 'justify-center' : 'justify-start'}`}
                >
                  {item.icon}
                  {!menuRecolhido && <span>{item.label}</span>}
                </button>
              );
            })}
          </nav>
        </div>

        {/* BOTÃO SAIR */}
        <div className="pt-6 border-t border-slate-800">
          <button
            onClick={handleSair}
            title={menuRecolhido ? 'Sair' : undefined}
            className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl font-bold text-xs text-slate-300 hover:bg-rose-600/20 hover:text-rose-400 transition-colors ${
              menuRecolhido ? 'justify-center' : 'justify-start'
            }`}
          >
            <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
              <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            {!menuRecolhido && <span>Sair</span>}
          </button>
        </div>
      </aside>

      {/* ÁREA PRINCIPAL DO CONTEÚDO */}
      <main className="flex-1 p-6 overflow-y-auto min-w-0 transition-all duration-300">
        {children}
      </main>
    </div>
  );
};

export default Layout;
