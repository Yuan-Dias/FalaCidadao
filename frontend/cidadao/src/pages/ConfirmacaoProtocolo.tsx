import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { formataProtocolo, formataData } from '../utils/format.js';
import { toastService } from '../services/toast.js';

interface LocationState {
  protocolo?: string;
  demanda?: {
    protocolo?: string;
    descricao?: string;
    endereco?: string;
    data_criacao?: string;
    setor?: string;
  };
}

export default function ConfirmacaoProtocolo() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as LocationState) || {};

  const [copiado, setCopiado] = useState(false);

  const protocolo = state.protocolo || state.demanda?.protocolo || '2026-000000';
  const dataCriacao = state.demanda?.data_criacao || new Date().toISOString();
  const descricao = state.demanda?.descricao || 'Solicitação registrada no Fala Cidadão.';
  const endereco = state.demanda?.endereco || 'Endereço registrado na demanda.';

  const handleCopiarProtocolo = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(protocolo);
      } else {
        const textArea = document.createElement('textarea');
        textArea.value = protocolo;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand('copy');
        document.body.removeChild(textArea);
      }

      setCopiado(true);
      toastService.success('Protocolo copiado para a área de transferência!');
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      toastService.warning('Não foi possível copiar automaticamente.');
    }
  };

  const handleCompartilhar = async () => {
    const texto = `Minha demanda no Fala Cidadão: Protocolo ${formataProtocolo(protocolo)} - ${descricao.slice(0, 60)}...`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: 'Fala Cidadão - Protocolo',
          text: texto,
          url: window.location.origin,
        });
        toastService.success('Compartilhado com sucesso!');
        return;
      } catch {
        // Fallback para cópia
      }
    }
    handleCopiarProtocolo();
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-[#F8FAFC] to-[#F1F5F9] flex flex-col items-center font-sans antialiased text-slate-800 pb-16">
      
      <div className="w-full max-w-[390px] flex flex-col flex-1 mx-auto px-5 animate-fade-in">
        
        {/* Header Superior */}
        <div className="w-full flex items-center justify-between py-4 mb-2">
          <button 
            type="button"
            onClick={() => navigate('/HomeDemandas')}
            className="text-slate-500 hover:text-slate-800 p-2 -ml-2 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
            title="Ir para o painel"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
            </svg>
          </button>
          <span className="text-[14px] font-black uppercase tracking-wider text-slate-400">Comprovante Oficial</span>
          <div className="w-8"></div>
        </div>

        {/* Card Central de Celebração */}
        <div className="flex flex-col items-center text-center my-3">
          <div className="w-20 h-20 bg-gradient-to-tr from-emerald-100 to-emerald-50 rounded-full flex items-center justify-center mb-4 border-4 border-white shadow-md animate-scale-in">
            <div className="w-12 h-12 bg-[#288C4E] rounded-full flex items-center justify-center text-white shadow-xs">
              <svg className="w-7 h-7" fill="none" stroke="currentColor" strokeWidth="3.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
              </svg>
            </div>
          </div>
          <h1 className="text-[24px] font-black text-[#0B2341] leading-tight mb-2">
            Demanda Registrada!
          </h1>
          <p className="text-slate-500 text-[13px] leading-relaxed max-w-[300px]">
            Sua solicitação foi gravada com sucesso e encaminhada aos setores competentes.
          </p>
        </div>

        {/* Card do Protocolo em Destaque */}
        <div className="w-full bg-white rounded-3xl p-6 flex flex-col items-center mb-5 border border-slate-200/80 shadow-md">
          <span className="text-[11px] text-gray-400 font-bold uppercase tracking-wider mb-2">Número do Protocolo</span>
          <div className="text-[28px] font-black text-[#288C4E] tracking-tight leading-none mb-1 select-all font-mono">
            {formataProtocolo(protocolo)}
          </div>
          <span className="text-[11px] text-gray-400 mb-5">{formataData(dataCriacao)}</span>
          
          <div className="flex items-center gap-2 w-full">
            <button 
              type="button"
              onClick={handleCopiarProtocolo}
              aria-label="Copiar número de protocolo"
              className={`flex-1 flex items-center justify-center gap-2 h-[44px] rounded-xl text-[13px] font-bold shadow-xs transition-all cursor-pointer active:scale-95 ${
                copiado 
                  ? 'bg-[#288C4E] text-white border border-[#288C4E]' 
                  : 'bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              {copiado ? (
                <>
                  <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                  <span>Copiado!</span>
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.666 3.888A2.25 2.25 0 0013.5 2.25h-3c-1.03 0-1.9.693-2.166 1.638m7.332 0c.055.194.084.4.084.612v0a.75.75 0 01-.75.75H9a.75.75 0 01-.75-.75v0c0-.212.03-.418.084-.612m7.332 0c.646.049 1.288.11 1.927.184 1.1.128 1.907 1.077 1.907 2.185V19.5a2.25 2.25 0 01-2.25 2.25H6.75A2.25 2.25 0 014.5 19.5V6.257c0-1.108.806-2.057 1.907-2.185a48.208 48.208 0 011.927-.184" />
                  </svg>
                  <span>Copiar</span>
                </>
              )}
            </button>

            <button 
              type="button"
              onClick={handleCompartilhar}
              className="flex-1 flex items-center justify-center gap-2 h-[44px] rounded-xl text-[13px] font-bold bg-slate-50 border border-slate-200 text-slate-700 hover:bg-slate-100 shadow-xs transition-all cursor-pointer active:scale-95"
            >
              <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z" />
              </svg>
              <span>Compartilhar</span>
            </button>
          </div>

          {/* Resumo da Ocorrência */}
          <div className="w-full mt-4 pt-4 border-t border-slate-100 flex flex-col gap-1.5 text-left text-[12px] text-slate-600">
            <div className="flex items-start gap-1.5">
              <span className="font-bold text-slate-700 flex-shrink-0">📍 Local:</span>
              <span className="truncate">{endereco}</span>
            </div>
            <div className="flex items-start gap-1.5">
              <span className="font-bold text-slate-700 flex-shrink-0">📝 Relato:</span>
              <span className="truncate">{descricao}</span>
            </div>
          </div>
        </div>

        {/* Linha do Tempo: Próximas Etapas */}
        <div className="w-full bg-white border border-slate-200/80 rounded-2xl p-4 mb-6 shadow-2xs">
          <span className="text-[11px] font-black uppercase tracking-wider text-slate-400 block mb-3">
            O que acontece agora?
          </span>

          <div className="flex flex-col gap-3 relative pl-4 before:content-[''] before:absolute before:left-[7px] before:top-2 before:bottom-2 before:w-[2px] before:bg-slate-100">
            <div className="flex items-start gap-2.5 relative">
              <span className="absolute -left-[14px] top-1 w-2.5 h-2.5 rounded-full bg-[#288C4E] ring-2 ring-emerald-100"></span>
              <div className="flex flex-col">
                <span className="text-[12px] font-bold text-slate-800">1. Demanda recebida e protocolada</span>
                <span className="text-[11px] text-gray-400">Gravada oficialmente com GPS e foto</span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 relative">
              <span className="absolute -left-[14px] top-1 w-2.5 h-2.5 rounded-full bg-amber-400 ring-2 ring-amber-100"></span>
              <div className="flex flex-col">
                <span className="text-[12px] font-bold text-slate-800">2. Triagem e direcionamento de equipe</span>
                <span className="text-[11px] text-gray-400">Secretaria responsável notificada</span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 relative">
              <span className="absolute -left-[14px] top-1 w-2.5 h-2.5 rounded-full bg-slate-300"></span>
              <div className="flex flex-col">
                <span className="text-[12px] font-bold text-slate-800">3. Execução e resposta oficial</span>
                <span className="text-[11px] text-gray-400">Você acompanha o progresso pelo CPF</span>
              </div>
            </div>
          </div>
        </div>

        {/* Botões de Navegação Final */}
        <div className="w-full flex flex-col gap-2.5">
          <button 
            type="button"
            onClick={() => navigate('/HomeDemandas')}
            className="w-full bg-gradient-to-r from-[#21844C] to-[#288C4E] hover:from-[#1b6b3e] hover:to-[#21844C] text-white font-black h-[52px] rounded-2xl shadow-md hover:shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-[0.98]"
          >
            <span>Acompanhar minhas demandas</span>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
            </svg>
          </button>

          <button 
            type="button"
            onClick={() => navigate('/RegistrarDemanda')}
            className="w-full bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-bold h-[48px] rounded-2xl transition-all cursor-pointer flex items-center justify-center text-[13px] active:scale-[0.98]"
          >
            Registrar outra demanda +
          </button>
        </div>

      </div>
    </div>
  );
}
