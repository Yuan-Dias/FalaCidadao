import React from 'react';
import logoBranca from './assets/logo_branca.png';

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  return (
    <div className="flex min-h-screen bg-gray-100 font-sans">
      {/* Menu Lateral Fixo da Prefeitura */}
      <aside className="w-64 bg-[#0b172a] text-white hidden md:flex flex-col justify-between p-4 flex-shrink-0">
        <div>
          {/* Logo Centralizada e Maior */}
          <div className="flex flex-col items-center justify-center my-6">
            <img 
              src={logoBranca} 
              alt="FalaCidadão" 
              className="h-20 w-auto object-contain"
            />
          </div>

          {/* Navegação Principal */}
          <nav className="space-y-2 mt-6">
            <a 
              href="/home-gestor" 
              className="flex items-center gap-3.5 px-4 py-3 rounded-xl bg-[#22c55e] text-white font-bold text-base shadow-sm transition-all"
            >
              <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                <path d="M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z" />
              </svg>
              <span>Início</span>
            </a>

            <a 
              href="/demandas-gestor" 
              className="flex items-center gap-3.5 px-4 py-3 rounded-xl text-white font-bold text-base hover:bg-slate-800/60 transition-colors"
            >
              <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zm-2 10H7v-2h10v2zm0-4H7V7h10v2z" />
              </svg>
              <span>Demandas</span>
            </a>

            <a 
              href="/postagens-gestor" 
              className="flex items-center gap-3.5 px-4 py-3 rounded-xl text-white font-bold text-base hover:bg-slate-800/60 transition-colors"
            >
              <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                <path d="M4 6H2v14c0 1.1.9 2 2 2h14v-2H4V6zm16-4H8c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm0 14H8V4h12v12z" />
              </svg>
              <span>Postagens</span>
            </a>

            <a 
              href="/relatorios-gestor" 
              className="flex items-center gap-3.5 px-4 py-3 rounded-xl text-white font-bold text-base hover:bg-slate-800/60 transition-colors"
            >
              <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                <path d="M19 3H5c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2zM9 17H7v-7h2v7zm4 0h-2V7h2v10zm4 0h-2v-4h2v4z" />
              </svg>
              <span>Relatórios</span>
            </a>

            <a 
              href="/perfil-gestor" 
              className="flex items-center gap-3.5 px-4 py-3 rounded-xl text-white font-bold text-base hover:bg-slate-800/60 transition-colors"
            >
              <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
                <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />
              </svg>
              <span>Perfil</span>
            </a>
          </nav>
        </div>

        {/* Botão Sair Rodapé */}
        <div className="pt-4 border-t border-slate-800/80">
          <a 
            href="/login" 
            className="flex items-center gap-3.5 px-4 py-3 rounded-xl text-white font-bold text-base hover:bg-slate-800/60 w-full transition-colors"
          >
            <svg className="w-5 h-5 fill-current" viewBox="0 0 24 24">
              <path d="M10.09 15.59L11.5 17l5-5-5-5-1.41 1.41L12.67 11H3v2h9.67l-2.58 2.59zM19 3H5c-1.11 0-2 .9-2 2v4h2V5h14v14H5v-4H3v4c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V5c0-1.1-.9-2-2-2z" />
            </svg>
            <span>Sair</span>
          </a>
        </div>
      </aside>

      {/* Conteúdo Principal da Página */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          <div className="max-w-7xl mx-auto w-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}