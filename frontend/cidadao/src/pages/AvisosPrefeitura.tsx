import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { postagemService, type Postagem } from '../services/postagemService.js';
import { formataData } from '../utils/format.js';
import { AvisoCardSkeleton } from '../components/Skeleton.js';

const GRADIENTES = [
  'from-blue-600 to-sky-400',
  'from-emerald-600 to-teal-400',
  'from-orange-500 to-amber-400',
  'from-purple-600 to-indigo-400',
  'from-rose-600 to-pink-400',
];

export default function AvisosPrefeitura() {
  const navigate = useNavigate();
  const [postagens, setPostagens] = useState<Postagem[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [selectedPostagem, setSelectedPostagem] = useState<Postagem | null>(null);

  const carregarAvisos = useCallback(async () => {
    setCarregando(true);
    setErro(null);

    try {
      const res = await postagemService.listar();
      setPostagens(res.postagens);
    } catch {
      setErro('Não foi possível carregar os avisos oficiais da prefeitura.');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    carregarAvisos();
  }, [carregarAvisos]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedPostagem) {
        setSelectedPostagem(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedPostagem]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center font-sans antialiased text-slate-800 pb-28">
      <div className="w-full max-w-[360px] flex flex-col flex-1 mx-auto px-4">
        
        {/* Header */}
        <div className="w-full flex items-center justify-between py-5 bg-[#F8FAFC] sticky top-0 z-10 border-b border-gray-100">
          <button 
            type="button"
            onClick={() => navigate(-1)} 
            className="text-[#288C4E] p-1 -ml-1 cursor-pointer hover:bg-gray-100 rounded-lg transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
            </svg>
          </button>
          <h2 className="text-[18px] font-bold text-[#0B2341] pr-6 mx-auto">Avisos da Prefeitura</h2>
          <div className="w-6"></div>
        </div>

        {/* Banner Informativo */}
        <div className="w-full bg-[#F4F9F5] border border-[#E8F3EB] rounded-xl p-3 flex gap-2.5 items-center mt-5 mb-5 shadow-3xs">
          <div className="text-[#288C4E] flex-shrink-0">
            <svg className="w-5 h-5 animate-pulse" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z" />
            </svg>
          </div>
          <p className="text-[13px] text-[#288C4E] font-bold tracking-tight">
            Fique por dentro das ações e comunicados oficiais!
          </p>
        </div>

        {/* Lista de Avisos */}
        {carregando ? (
          <div className="flex flex-col gap-5 py-2" aria-busy="true" aria-label="Carregando avisos">
            <AvisoCardSkeleton />
            <AvisoCardSkeleton />
          </div>
        ) : erro ? (
          <div className="bg-red-50 border border-red-100 rounded-2xl p-6 text-center flex flex-col items-center gap-3">
            <span className="text-[13px] text-red-600 font-medium">{erro}</span>
            <button
              type="button"
              onClick={carregarAvisos}
              className="text-[12px] font-bold text-white bg-red-600 px-4 py-2 rounded-xl hover:bg-red-700 focus:outline-none focus:ring-2 focus:ring-red-500 transition-colors cursor-pointer"
            >
              Tentar novamente
            </button>
          </div>
        ) : postagens.length > 0 ? (
          <div className="flex flex-col gap-5">
            {postagens.map((post, index) => {
              const corFundo = GRADIENTES[index % GRADIENTES.length];
              return (
                <div 
                  key={post.id || index} 
                  role="button"
                  tabIndex={0}
                  aria-label={`Ver aviso: ${post.titulo}`}
                  onClick={() => setSelectedPostagem(post)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedPostagem(post);
                    }
                  }}
                  className="w-full bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-2xs flex flex-col cursor-pointer hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-2 transition-all active:scale-[0.99]"
                >
                  <div className="w-full py-2.5 bg-gray-50 border-b border-gray-100 px-4 flex items-center justify-between">
                    <span className="text-[14px] font-bold text-[#0B2341] truncate max-w-[200px]">
                      {post.titulo}
                    </span>
                    {post.data_publicacao && (
                      <span className="text-[11px] text-gray-400">
                        {formataData(post.data_publicacao)}
                      </span>
                    )}
                  </div>

                  <div className={`w-full h-48 bg-gradient-to-br ${corFundo} p-4 flex flex-col justify-between relative overflow-hidden`}>
                    <div className="absolute inset-0 opacity-10 pointer-events-none">
                      <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                        <path d="M0,50 Q25,30 50,50 T100,50 L100,100 L0,100 Z" fill="white"></path>
                      </svg>
                    </div>

                    <div className="m-auto text-white opacity-90 flex flex-col items-center gap-2">
                      <svg className="w-12 h-12" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418" />
                      </svg>
                      <span className="text-[11px] font-black tracking-widest bg-white/20 px-3 py-0.5 rounded-full uppercase">
                        COMUNICADO OFICIAL
                      </span>
                    </div>

                    <div className="w-full flex justify-center items-center gap-1.5 bg-black/25 backdrop-blur-xs py-1.5 rounded-xl border border-white/10 mt-auto">
                      <svg className="w-3.5 h-3.5 text-amber-400 fill-amber-400" viewBox="0 0 24 24">
                        <path d="M12 2L1 21h22L12 2zm0 4l7.5 13h-15L12 6z"/>
                      </svg>
                      <span className="text-[11px] font-black text-white leading-none tracking-wider uppercase">
                        FALA CIDADÃO
                      </span>
                    </div>
                  </div>

                  <div className="p-4 flex flex-col gap-2 bg-white">
                    <p className="text-[13px] text-slate-600 font-medium leading-relaxed line-clamp-3">
                      {post.conteudo}
                    </p>
                    <span className="text-[12px] font-bold text-[#288C4E] flex items-center gap-1 mt-1">
                      Ler aviso completo
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                      </svg>
                    </span>
                  </div>

                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-16 bg-white border border-slate-100 rounded-2xl p-6 flex flex-col items-center gap-3">
            <div className="w-12 h-12 bg-slate-50 rounded-full flex items-center justify-center text-gray-300">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
              </svg>
            </div>
            <span className="text-gray-500 font-bold text-[14px]">Nenhum aviso no momento</span>
            <p className="text-gray-400 text-[12px] max-w-[240px]">
              A prefeitura ainda não publicou comunicados ou intervenções públicas recentes.
            </p>
          </div>
        )}

      </div>

      {/* Modal / Bottom Sheet de Detalhe do Aviso */}
      {selectedPostagem && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-xs flex items-end justify-center z-50">
          <div 
            role="dialog"
            aria-modal="true"
            aria-labelledby="aviso-modal-titulo"
            className="bg-white w-full max-w-[360px] rounded-t-3xl p-6 flex flex-col max-h-[85vh] shadow-xl overflow-y-auto overflow-x-hidden"
          >
            <div className="flex items-center justify-between mb-4 sticky top-0 bg-white pb-2 z-10 border-b border-slate-100">
              <span id="aviso-modal-titulo" className="text-[16px] font-extrabold text-[#0B2341] pr-2">
                {selectedPostagem.titulo}
              </span>
              <button 
                type="button"
                aria-label="Fechar aviso"
                onClick={() => setSelectedPostagem(null)} 
                className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500 font-bold text-[14px] cursor-pointer hover:bg-gray-200 focus:outline-none focus:ring-2 focus:ring-[#288C4E]"
              >
                ✕
              </button>
            </div>

            <div className="flex flex-col gap-4">
              {selectedPostagem.data_publicacao && (
                <span className="text-[12px] text-gray-400">
                  Publicado em {formataData(selectedPostagem.data_publicacao)}
                </span>
              )}

              <p className="text-[14px] text-slate-700 leading-relaxed whitespace-pre-line bg-slate-50 p-4 rounded-xl border border-slate-100">
                {selectedPostagem.conteudo}
              </p>

              {selectedPostagem.protocolo && (
                <div className="flex items-center justify-between bg-emerald-50 p-3 rounded-xl border border-emerald-100">
                  <span className="text-[12px] font-bold text-[#0B2341]">Demanda Vinculada:</span>
                  <span className="text-[12px] font-bold text-[#288C4E]">
                    {selectedPostagem.protocolo}
                  </span>
                </div>
              )}

              <button 
                type="button"
                onClick={() => setSelectedPostagem(null)} 
                className="w-full bg-[#288C4E] text-white font-bold h-[48px] rounded-xl shadow-sm mt-2 active:bg-[#1f6d3d] transition-colors cursor-pointer"
              >
                Fechar aviso
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 h-20 px-6 flex items-center justify-between z-40 shadow-md">
        <button 
          type="button"
          onClick={() => navigate('/')} 
          className="flex flex-col items-center gap-1 text-gray-400 cursor-pointer hover:text-slate-700"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
          </svg>
          <span className="text-[11px] font-bold">Início</span>
        </button>
        
        <button 
          type="button"
          onClick={() => navigate('/HomeDemandas')} 
          className="flex flex-col items-center gap-1 text-gray-400 cursor-pointer hover:text-slate-700"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <span className="text-[11px] font-bold">Minhas demandas</span>
        </button>

        <button 
          type="button"
          onClick={() => {}} 
          className="flex flex-col items-center gap-1 text-[#288C4E] relative h-full justify-center px-2 cursor-pointer"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
          </svg>
          <span className="text-[11px] font-bold">Avisos</span>
          <div className="absolute top-0 left-0 right-0 h-[3px] bg-[#288C4E] rounded-b-full"></div>
        </button>
        
        <button 
          type="button"
          onClick={() => navigate('/AcessarDemanda')}
          className="flex flex-col items-center gap-1 text-gray-400 cursor-pointer hover:text-slate-700"
        >
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
          </svg>
          <span className="text-[11px] font-bold">Perfil</span>
        </button>
      </nav>

    </div>
  );
}
