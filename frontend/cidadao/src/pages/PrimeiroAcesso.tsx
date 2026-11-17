import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { demandaService } from '../services/demandaService.js';
import { mascararCpf } from '../utils/cpf.js';

export default function PrimeiroAcesso() {
  const navigate = useNavigate();
  const [cpfSalvo, setCpfSalvo] = useState<string | null>(null);

  useEffect(() => {
    const salvo = demandaService.getCpfArmazenado();
    if (salvo) {
      setCpfSalvo(salvo);
    }
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-b from-white via-[#F8FAFC] to-[#F1F5F9] flex flex-col items-center justify-between px-5 py-6 font-sans antialiased text-slate-800">
      
      <div className="w-full max-w-[380px] flex flex-col items-center flex-1 justify-between mx-auto relative animate-fade-in">
        
        {/* Top Tag Institucional */}
        <div className="w-full flex items-center justify-between pt-1 pb-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-100 text-[#137333] text-[11px] font-semibold tracking-wide shadow-2xs">
            <span className="w-2 h-2 rounded-full bg-[#288C4E] animate-pulse"></span>
            Canal Oficial da Cidade
          </div>
          <div className="text-slate-300">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V10.332A48.36 48.36 0 0012 9.75c-2.551 0-5.056.2-7.5.582V21M3 21h18M12 6.75h.008v.008H12V6.75z" />
            </svg>
          </div>
        </div>

        {/* Hero Central */}
        <div className="flex flex-col items-center w-full my-auto py-4">
          
          {/* Logo Fala Cidadão */}
          <div className="flex items-center gap-3 mb-6 transition-transform hover:scale-105 duration-300">
            <div className="w-14 h-14 rounded-2xl bg-white shadow-md border border-slate-100 flex items-center justify-center p-2.5">
              <svg className="w-full h-full flex-shrink-0" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M38 21C38 12.1634 30.8366 5 22 5C13.1634 5 6 12.1634 6 21C6 25.1033 7.5453 28.8472 10.093 31.6963L8.15002 39.5L16.2736 37.3195C18.0664 38.4116 20.143 39 22 39C24.312 39 26.5414 38.1638 28.4552 36.6963" stroke="#0B2341" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M26 39L27 43L35 41L42 42.5L40.5 35.5L42 32L38 31" stroke="#21844C" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round"/>
                <circle cx="15" cy="21" r="2.5" fill="#21844C" />
                <circle cx="22" cy="21" r="2.5" fill="#21844C" />
                <circle cx="29" cy="21" r="2.5" fill="#21844C" />
              </svg>
            </div>
            <div className="flex flex-col font-black text-[28px] leading-none tracking-tight">
              <span className="text-[#0B2341]">Fala</span>
              <span className="text-[#21844C]">Cidadão</span>
            </div>
          </div>

          <h1 className="text-[32px] font-black text-[#0B2341] text-center tracking-tight leading-[1.15] mb-3">
            Sua voz constrói <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#21844C] to-[#288C4E]">nossa cidade.</span>
          </h1>

          <p className="text-slate-500 text-center text-[14px] leading-relaxed max-w-[320px] mb-6">
            Comunique problemas na sua rua, envie fotos com localização automática e acompanhe cada etapa da resolução.
          </p>

          {/* Atalho de CPF Salvo se houver */}
          {cpfSalvo && (
            <div className="w-full mb-4 bg-emerald-50/80 border border-emerald-200/70 rounded-2xl p-3 flex items-center justify-between gap-2 shadow-2xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[#288C4E] text-white flex items-center justify-center text-[12px] font-bold flex-shrink-0">
                  ✓
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="text-[11px] text-emerald-800 font-bold uppercase tracking-wider">Sessão ativa</span>
                  <span className="text-[13px] font-bold text-slate-800 font-mono truncate">{mascararCpf(cpfSalvo)}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/HomeDemandas', { state: { cpf: cpfSalvo } })}
                className="bg-[#288C4E] hover:bg-[#1f6d3d] active:scale-95 text-white text-[12px] font-bold px-3 py-1.5 rounded-xl transition-all cursor-pointer shadow-xs flex-shrink-0"
              >
                Minhas demandas →
              </button>
            </div>
          )}

          {/* Botões Principais de Ação */}
          <div className="w-full flex flex-col gap-3">
            <button 
              type="button"
              onClick={() => navigate('/RegistrarDemanda')}
              className="w-full bg-gradient-to-r from-[#21844C] to-[#288C4E] hover:from-[#1b6b3e] hover:to-[#21844C] active:scale-[0.98] text-white font-bold h-[58px] px-5 rounded-2xl flex items-center justify-between shadow-md hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-2 transition-all cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                  </svg>
                </div>
                <div className="flex flex-col text-left">
                  <span className="text-[15px] font-extrabold leading-tight">Registrar demanda</span>
                  <span className="text-[11px] text-white/80 font-normal">Tire uma foto e envie em segundos</span>
                </div>
              </div>
              <svg className="w-5 h-5 flex-shrink-0 transition-transform group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
              </svg>
            </button>

            <button 
              type="button"
              onClick={() => navigate('/AcessarDemanda')}
              className="w-full bg-white border border-slate-200/80 text-[#0B2341] hover:bg-slate-50 hover:border-slate-300 active:scale-[0.98] font-bold h-[54px] px-5 rounded-2xl flex items-center justify-between shadow-xs focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-1 transition-all cursor-pointer group"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-xl bg-slate-100 text-[#0B2341] flex items-center justify-center flex-shrink-0 group-hover:bg-[#288C4E] group-hover:text-white transition-colors">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                  </svg>
                </div>
                <span className="text-[14px]">Consultar minhas demandas</span>
              </div>
              <svg className="w-4 h-4 flex-shrink-0 text-gray-400 group-hover:text-slate-700 transition-colors" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
              </svg>
            </button>
          </div>

          {/* Destaque: Como Funciona em 3 Passos */}
          <div className="w-full mt-6 bg-white/70 backdrop-blur-xs border border-slate-200/60 rounded-2xl p-4 shadow-2xs">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block mb-3 text-center">
              Como funciona o atendimento
            </span>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="flex flex-col items-center">
                <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#288C4E] flex items-center justify-center font-black text-[13px] mb-1.5 border border-emerald-100 shadow-3xs">
                  📸
                </div>
                <span className="text-[11px] font-bold text-slate-700 leading-tight">1. Tire a foto</span>
                <span className="text-[9px] text-gray-400 mt-0.5">Do problema</span>
              </div>
              <div className="flex flex-col items-center">
                <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-black text-[13px] mb-1.5 border border-blue-100 shadow-3xs">
                  📍
                </div>
                <span className="text-[11px] font-bold text-slate-700 leading-tight">2. Local GPS</span>
                <span className="text-[9px] text-gray-400 mt-0.5">Automático</span>
              </div>
              <div className="flex flex-col items-center">
                <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center font-black text-[13px] mb-1.5 border border-amber-100 shadow-3xs">
                  ⚡
                </div>
                <span className="text-[11px] font-bold text-slate-700 leading-tight">3. Solução</span>
                <span className="text-[9px] text-gray-400 mt-0.5">Pela prefeitura</span>
              </div>
            </div>
          </div>

        </div>

        {/* Card de Avisos da Prefeitura */}
        <div className="w-full bg-white border border-slate-200/80 rounded-2xl p-4 shadow-sm mt-3 hover:border-emerald-300 transition-all">
          <div className="flex gap-3 items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#F4F9F5] text-[#288C4E] flex items-center justify-center flex-shrink-0 border border-[#E8F3EB]">
                <svg className="w-5 h-5 animate-pulse" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z" />
                </svg>
              </div>
              <div className="flex flex-col">
                <h3 className="font-bold text-[#0B2341] text-[13px]">Mural Oficial de Avisos</h3>
                <p className="text-gray-400 text-[11px]">Comunicados e alertas da sua cidade</p>
              </div>
            </div>

            <button 
              type="button"
              onClick={() => navigate('/AvisosPrefeitura')}
              className="text-[#288C4E] hover:text-[#1b6b3e] text-[12px] font-bold px-2 py-1 rounded-lg flex items-center gap-1 cursor-pointer transition-colors"
            >
              <span>Ver avisos</span>
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
              </svg>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
