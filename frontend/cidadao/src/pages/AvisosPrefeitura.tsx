import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function AvisosPrefeitura() {
  const navigate = useNavigate();

  const avisos = [
    {
      titulo: "Operação Tapa Buraco",
      descricaoDestaque: "Tem tapa-buraco acontecendo aqui",
      texto: "É trabalho nas ruas para melhorar o tráfego, trazer mais segurança e cuidar da cidade que é de todos nós. Seguimos avançando!",
      corFundo: "from-blue-600 to-sky-400",
      tagCidade: "EUNÁPOLIS"
    },
    {
      titulo: "Minha Casa Minha Vida",
      descricaoDestaque: "Novas moradias e dignidade para as famílias",
      texto: "Início do cadastramento e vistorias para os novos blocos habitacionais. Mais infraestrutura e sonhos realizados para nossa população.",
      corFundo: "from-emerald-600 to-teal-400",
      tagCidade: "EUNÁPOLIS"
    },
    {
      titulo: "Inauguração da Nova Creche",
      descricaoDestaque: "Educação infantil de cara nova",
      texto: "Espaço moderno com salas climatizadas, parquinho e suporte pedagógico completo para atender mais de 150 crianças do município.",
      corFundo: "from-orange-500 to-amber-400",
      tagCidade: "EUNÁPOLIS"
    }
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center font-sans antialiased text-slate-800 pb-28">
      <div className="w-full max-w-[360px] flex flex-col flex-1 mx-auto px-4">
        
        <div className="w-full flex items-center justify-between py-5 bg-[#F8FAFC] sticky top-0 z-10 border-b border-gray-100">
          <button onClick={() => navigate(-1)} className="text-[#288C4E] p-1 -ml-1 cursor-pointer">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
            </svg>
          </button>
          <h2 className="text-[18px] font-bold text-[#0B2341] pr-6 mx-auto">Avisos</h2>
          <div className="w-6"></div>
        </div>

        <div className="w-full bg-[#F4F9F5] border border-[#E8F3EB] rounded-xl p-3 flex gap-2.5 items-center mt-5 mb-5 shadow-3xs">
          <div className="text-[#288C4E] flex-shrink-0">
            <svg className="w-5 h-5 animate-pulse" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z" />
            </svg>
          </div>
          <p className="text-[13px] text-[#288C4E] font-bold tracking-tight">
            Fique por dentro das ações da prefeitura!
          </p>
        </div>

        <div className="flex flex-col gap-5">
          {avisos.map((aviso, index) => (
            <div key={index} className="w-full bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-2xs flex flex-col">
              
              <div className="w-full py-2.5 bg-gray-50 border-b border-gray-100 text-center">
                <span className="text-[14px] font-bold text-[#0B2341]">{aviso.titulo}</span>
              </div>

              <div className={`w-full h-80 bg-gradient-to-br ${aviso.corFundo} p-4 flex flex-col justify-between relative overflow-hidden`}>
                <div className="absolute inset-0 opacity-10 pointer-events-none">
                  <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
                    <path d="M0,50 Q25,30 50,50 T100,50 L100,100 L0,100 Z" fill="white"></path>
                  </svg>
                </div>

                <div className="m-auto text-white opacity-85 flex flex-col items-center gap-2">
                  <svg className="w-16 h-16" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12a.75.75 0 01.75.75V21M4.5 7.5h1.5m-1.5 3h1.5m-1.5 3h1.5m10.5-6h1.5m-1.5 3h1.5m-1.5 3h1.5" />
                  </svg>
                  <span className="text-[12px] font-black tracking-widest bg-white/20 px-3 py-1 rounded-full uppercase">PROJETO OFICIAL</span>
                </div>

                <div className="w-full flex justify-center items-center gap-1 bg-black/20 backdrop-blur-xs py-2 rounded-xl border border-white/10 mt-auto">
                  <svg className="w-4 h-4 text-amber-400 fill-amber-400" viewBox="0 0 24 24">
                    <path d="M12 2L1 21h22L12 2zm0 4l7.5 13h-15L12 6z"/>
                  </svg>
                  <div className="flex flex-col text-left">
                    <span className="text-[9px] font-bold text-white/80 leading-none">PREFEITURA DE</span>
                    <span className="text-[13px] font-black text-white leading-none tracking-wider">{aviso.tagCidade}</span>
                  </div>
                </div>
              </div>

              <div className="p-4 flex flex-col gap-2 bg-white">
                <h4 className="text-[13px] font-bold text-slate-800 leading-snug">
                  {aviso.descricaoDestaque}
                </h4>
                <p className="text-[12px] text-slate-500 font-medium leading-relaxed">
                  {aviso.texto}
                </p>
              </div>

            </div>
          ))}
        </div>

      </div>

      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 h-20 px-6 flex items-center justify-between z-50 shadow-md">
        <button onClick={() => navigate('/')} className="flex flex-col items-center gap-1 text-gray-400 cursor-pointer">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
          </svg>
          <span className="text-[11px] font-bold">Início</span>
        </button>
        
        <button onClick={() => navigate('/HomeDemandas')} className="flex flex-col items-center gap-1 text-gray-400 cursor-pointer">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <span className="text-[11px] font-bold">Minhas demandas</span>
        </button>

        <button onClick={() => navigate('/AvisosPrefeitura')} className="flex flex-col items-center gap-1 text-[#288C4E] relative h-full justify-center px-2 cursor-pointer">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
          </svg>
          <span className="text-[11px] font-bold">Avisos</span>
          <div className="absolute top-0 left-0 right-0 h-[3px] bg-[#288C4E] rounded-b-full"></div>
        </button>
        
        <button className="flex flex-col items-center gap-1 text-gray-400 cursor-pointer">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" />
          </svg>
          <span className="text-[11px] font-bold">Ajuda</span>
        </button>
      </nav>

    </div>
  );
}