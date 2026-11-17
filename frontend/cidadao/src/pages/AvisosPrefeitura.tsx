import { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { postagemService, type Postagem } from '../services/postagemService.js';
import { formataData, formataProtocolo } from '../utils/format.js';
import { AvisoCardSkeleton } from '../components/Skeleton.js';

const GRADIENTES = [
  'from-emerald-600 to-teal-500',
  'from-blue-600 to-indigo-500',
  'from-amber-600 to-orange-500',
  'from-violet-600 to-purple-500',
  'from-rose-600 to-pink-500',
];

export default function AvisosPrefeitura() {
  const navigate = useNavigate();
  const [postagens, setPostagens] = useState<Postagem[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [recarregando, setRecarregando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [termoBusca, setTermoBusca] = useState('');
  const [selectedPostagem, setSelectedPostagem] = useState<Postagem | null>(null);

  const carregarAvisos = useCallback(async (silencioso = false) => {
    if (!silencioso) setCarregando(true);
    setRecarregando(true);
    setErro(null);

    try {
      const res = await postagemService.listar();
      setPostagens(res.postagens);
    } catch {
      setErro('Não foi possível carregar os avisos oficiais da prefeitura.');
    } finally {
      setCarregando(false);
      setRecarregando(false);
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

  const postagensFiltradas = useMemo(() => {
    if (!termoBusca.trim()) return postagens;
    const b = termoBusca.trim().toLowerCase();
    return postagens.filter(
      (p) =>
        (p.titulo || '').toLowerCase().includes(b) ||
        (p.conteudo || '').toLowerCase().includes(b)
    );
  }, [postagens, termoBusca]);

  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-[#F8FAFC] to-[#F1F5F9] flex flex-col items-center font-sans antialiased text-slate-800 pb-12">
      <div className="w-full max-w-[390px] flex flex-col flex-1 mx-auto px-4 animate-fade-in">
        
        {/* Header */}
        <div className="w-full flex items-center justify-between py-4 bg-white/80 backdrop-blur-md sticky top-0 z-20 border-b border-slate-100">
          <button 
            type="button"
            onClick={() => navigate(-1)} 
            className="text-slate-700 p-2 -ml-2 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer active:scale-95"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
            </svg>
          </button>
          <h2 className="text-[18px] font-black text-[#0B2341]">Avisos Oficiais</h2>
          <button
            type="button"
            onClick={() => carregarAvisos(true)}
            disabled={recarregando}
            title="Atualizar avisos"
            className="p-2 text-slate-500 hover:text-[#288C4E] rounded-xl hover:bg-emerald-50 transition-colors cursor-pointer"
          >
            <svg className={`w-5 h-5 ${recarregando ? 'animate-spin text-[#288C4E]' : ''}`} fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
            </svg>
          </button>
        </div>

        {/* Banner Informativo */}
        <div className="w-full bg-gradient-to-r from-emerald-50 to-teal-50/70 border border-emerald-100/80 rounded-2xl p-3.5 flex gap-3 items-center my-4 shadow-2xs">
          <div className="w-9 h-9 rounded-xl bg-[#288C4E] text-white flex items-center justify-center flex-shrink-0 shadow-xs">
            📢
          </div>
          <div className="flex flex-col">
            <span className="text-[12px] font-black text-[#0B2341]">Mural da Prefeitura</span>
            <p className="text-[11px] text-slate-600 leading-tight">
              Acompanhe obras, alertas meteorológicos e intervenções públicas.
            </p>
          </div>
        </div>

        {/* Campo de Busca de Avisos */}
        <div className="relative mb-4">
          <input
            type="text"
            value={termoBusca}
            onChange={(e) => setTermoBusca(e.target.value)}
            placeholder="Buscar por assunto ou palavra..."
            className="w-full h-[44px] bg-white border border-slate-200/90 rounded-xl pl-10 pr-9 text-[13px] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:border-[#288C4E] shadow-2xs transition-all"
          />
          <svg className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
          </svg>
          {termoBusca && (
            <button
              type="button"
              onClick={() => setTermoBusca('')}
              className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 p-0.5 rounded-full"
            >
              ✕
            </button>
          )}
        </div>

        {/* Lista de Avisos */}
        {carregando ? (
          <div className="flex flex-col gap-4 py-1" aria-busy="true" aria-label="Carregando avisos">
            <AvisoCardSkeleton />
            <AvisoCardSkeleton />
          </div>
        ) : erro ? (
          <div className="bg-red-50 border border-red-200 rounded-2xl p-6 text-center flex flex-col items-center gap-3">
            <span className="text-[13px] text-red-600 font-medium">{erro}</span>
            <button
              type="button"
              onClick={() => carregarAvisos()}
              className="text-[12px] font-bold text-white bg-red-600 px-4 py-2 rounded-xl hover:bg-red-700 transition-all cursor-pointer"
            >
              Tentar novamente
            </button>
          </div>
        ) : postagensFiltradas.length > 0 ? (
          <div className="flex flex-col gap-4">
            {postagensFiltradas.map((post, index) => {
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
                  className="w-full bg-white border border-slate-200/80 rounded-2xl overflow-hidden shadow-2xs flex flex-col cursor-pointer hover:border-emerald-300 hover:shadow-md transition-all active:scale-[0.99] group"
                >
                  <div className="w-full py-2.5 bg-slate-50 border-b border-slate-100 px-4 flex items-center justify-between">
                    <span className="text-[13px] font-black text-[#0B2341] truncate max-w-[220px]">
                      {post.titulo}
                    </span>
                    {post.data_publicacao && (
                      <span className="text-[10px] text-gray-400 font-medium">
                        {formataData(post.data_publicacao)}
                      </span>
                    )}
                  </div>

                  <div className={`w-full h-36 bg-gradient-to-br ${corFundo} p-4 flex flex-col justify-between relative overflow-hidden`}>
                    <div className="m-auto text-white opacity-95 flex flex-col items-center gap-1.5">
                      <span className="text-3xl">🏛️</span>
                      <span className="text-[10px] font-black tracking-widest bg-white/25 backdrop-blur-xs px-3 py-0.5 rounded-full uppercase">
                        COMUNICADO OFICIAL
                      </span>
                    </div>

                    <div className="w-full flex justify-between items-center bg-black/25 backdrop-blur-xs px-3 py-1 rounded-xl border border-white/10 mt-auto text-[10px] font-bold text-white">
                      <span>FALA CIDADÃO</span>
                      <span>Toque para ler →</span>
                    </div>
                  </div>

                  <div className="p-4 flex flex-col gap-1.5 bg-white">
                    <p className="text-[13px] text-slate-600 font-medium leading-relaxed line-clamp-2">
                      {post.conteudo}
                    </p>
                    <span className="text-[12px] font-bold text-[#288C4E] flex items-center gap-1 mt-1 group-hover:underline">
                      Ler comunicado completo
                    </span>
                  </div>

                </div>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-12 bg-white border border-slate-200/80 rounded-2xl p-6 flex flex-col items-center gap-3 shadow-2xs">
            <div className="w-12 h-12 bg-slate-100 rounded-2xl flex items-center justify-center text-gray-400 text-xl">
              📢
            </div>
            <span className="text-[#0B2341] font-bold text-[14px]">Nenhum comunicado encontrado</span>
            <p className="text-gray-400 text-[12px] max-w-[220px]">
              {termoBusca ? `Nenhum resultado para "${termoBusca}".` : 'Nenhum aviso ativo da prefeitura no momento.'}
            </p>
          </div>
        )}

      </div>

      {/* Modal / Bottom Sheet de Detalhe do Aviso */}
      {selectedPostagem && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-end justify-center z-50 animate-fade-in">
          <div 
            role="dialog"
            aria-modal="true"
            aria-labelledby="aviso-modal-titulo"
            className="bg-white w-full max-w-[400px] rounded-t-3xl p-6 flex flex-col max-h-[85vh] shadow-2xl overflow-y-auto overflow-x-hidden animate-slide-up"
          >
            <div className="flex items-center justify-between mb-4 sticky top-0 bg-white pb-2 z-10 border-b border-slate-100">
              <span id="aviso-modal-titulo" className="text-[16px] font-black text-[#0B2341] pr-2">
                {selectedPostagem.titulo}
              </span>
              <button 
                type="button"
                aria-label="Fechar aviso"
                onClick={() => setSelectedPostagem(null)} 
                className="w-8 h-8 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-bold text-[14px] cursor-pointer hover:bg-slate-200 transition-colors"
              >
                ✕
              </button>
            </div>

            <div className="flex flex-col gap-4">
              {selectedPostagem.data_publicacao && (
                <span className="text-[11px] text-gray-400 font-medium">
                  Publicado oficialmente em {formataData(selectedPostagem.data_publicacao)}
                </span>
              )}

              <p className="text-[14px] text-slate-700 leading-relaxed whitespace-pre-line bg-slate-50/70 p-4 rounded-2xl border border-slate-100 font-normal">
                {selectedPostagem.conteudo}
              </p>

              {selectedPostagem.protocolo && (
                <div className="flex items-center justify-between bg-emerald-50/70 p-3.5 rounded-2xl border border-emerald-100">
                  <span className="text-[12px] font-bold text-[#0B2341]">Demanda Vinculada:</span>
                  <span className="text-[12px] font-black text-[#288C4E] font-mono">
                    {formataProtocolo(selectedPostagem.protocolo)}
                  </span>
                </div>
              )}

              <button 
                type="button"
                onClick={() => setSelectedPostagem(null)} 
                className="w-full bg-[#288C4E] hover:bg-[#1f6d3d] text-white font-bold h-[48px] rounded-xl shadow-sm mt-2 active:scale-[0.98] transition-all cursor-pointer"
              >
                Fechar Comunicado
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
