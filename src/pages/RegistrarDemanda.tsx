import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function RegistrarDemanda() {
  const navigate = useNavigate();

  const handleEnviar = (e: React.FormEvent) => {
    e.preventDefault();
    navigate('/ConfirmacaoProtocolo');
  };

  return (
    <div className="min-h-screen bg-white flex flex-col items-center px-4 py-4 font-sans antialiased text-slate-800 pb-24">
      <div className="w-full max-w-[360px] flex flex-col flex-1 mx-auto">
        
        {/* Top Header */}
        <div className="w-full flex items-center mb-6 py-2">
          <button onClick={() => navigate('/')} className="text-slate-800 p-1 -ml-1 cursor-pointer">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
            </svg>
          </button>
          <h2 className="text-[17px] font-bold text-[#0B2341] mx-auto pr-6">
            Registrar demanda
          </h2>
        </div>

        {/* Progress Bar Line */}
        <div className="w-full bg-gray-100 h-[3px] rounded-full mb-6">
          <div className="bg-[#288C4E] h-[3px] w-1/2 rounded-full"></div>
        </div>

        <div className="mb-6">
          <h1 className="text-[18px] font-bold text-[#0B2341] mb-1">Descreva o problema ou solicitação</h1>
          <p className="text-gray-400 text-[13px]">Preencha os campos abaixo para registrar sua demanda.</p>
        </div>

        <form onSubmit={handleEnviar} className="w-full flex flex-col flex-1 gap-5">
          
          {/* Campo CPF */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[13px] font-bold text-[#0B2341]">CPF <span className="text-red-500">*</span></label>
            <input type="text" placeholder="000.000.000-00" className="w-full h-[50px] border border-gray-200 rounded-xl px-4 text-[15px] focus:outline-none focus:border-[#288C4E]" required />
            <span className="text-[11px] text-gray-400 flex items-center gap-1.5 px-1 mt-0.5">
              <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
              </svg>
              Seu CPF é utilizado apenas para identificar e acompanhar sua demanda.
            </span>
          </div>

          {/* Campo Descrição */}
          <div className="flex flex-col gap-1.5 relative">
            <label className="text-[13px] font-bold text-[#0B2341]">Descrição da demanda <span className="text-red-500">*</span></label>
            <textarea placeholder="Descreva aqui o problema ou solicitação de forma detalhada..." className="w-full h-[120px] border border-gray-200 rounded-xl p-4 text-[15px] focus:outline-none focus:border-[#288C4E] resize-none" maxLength={1000} required />
            <span className="absolute bottom-2 right-3 text-[11px] text-gray-400">0/1000</span>
          </div>

          {/* Campo Upload de Foto */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[13px] font-bold text-[#0B2341]">Foto <span className="text-gray-400 font-normal">(opcional)</span></label>
            <p className="text-gray-400 text-[12px] -mt-1">Envie fotos que ajudem a entender melhor o problema.</p>
            <button type="button" className="w-full h-[85px] border-2 border-dashed border-gray-200 bg-white rounded-xl flex flex-col items-center justify-center gap-1.5 text-slate-700 hover:bg-slate-50 transition-colors">
              <svg className="w-6 h-6 text-[#288C4E]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z" />
              </svg>
              <span className="text-[13px] font-bold">Adicionar foto</span>
              <span className="text-[10px] text-gray-400">Formatos: JPG, PNG (máx. 10MB)</span>
            </button>
          </div>

          {/* Campo Endereço */}
          <div className="flex flex-col gap-1.5">
            <label className="text-[13px] font-bold text-[#0B2341]">Endereço <span className="text-red-500">*</span></label>
            <div className="w-full relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                </svg>
              </span>
              <input type="text" placeholder="Digite o endereço do local" className="w-full h-[50px] border border-gray-200 rounded-xl pl-10 pr-10 text-[15px] focus:outline-none focus:border-[#288C4E]" required />
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[#288C4E] cursor-pointer">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.514 11.24a8.25 8.25 0 0114.972 0M11.999 3v1.5m0 15V21m6.75-9h1.5m-16.5 0h1.5" />
                </svg>
              </span>
            </div>
            <span className="text-[11px] text-gray-400 px-1 mt-0.5">Informe o endereço completo do local ou ponto de referência.</span>
          </div>

          {/* Card Setor Sugerido */}
          <div className="w-full bg-[#F4F9F5] border border-gray-100 rounded-xl p-3 flex gap-3 items-center">
            <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center flex-shrink-0 text-[#288C4E] shadow-2xs">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 21l8.954-8.955c.44-.439.115-1.285-.514-1.285H14.25V3L5.293 11.954c-.452.453-.131 1.296.514 1.296h4.006z" />
              </svg>
            </div>
            <div className="flex flex-col">
              <span className="text-[13px] font-bold text-[#0B2341]">Setor sugerido automaticamente</span>
              <p className="text-gray-400 text-[11px] leading-tight">O setor responsável será identificado automaticamente com base na descrição da sua demanda.</p>
            </div>
          </div>

          {/* Botão Enviar */}
          <button type="submit" className="w-full bg-[#288C4E] text-white font-bold h-[50px] rounded-xl shadow-sm mt-4 hover:bg-[#1f6d3d] transition-colors cursor-pointer">
            Enviar demanda
          </button>

        </form>
      </div>

      {/* Menu Fixo Inferior */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 h-20 px-6 flex items-center justify-between z-50 shadow-md">
        <button onClick={() => navigate('/')} className="flex flex-col items-center gap-1 text-gray-400">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
          </svg>
          <span className="text-[11px] font-bold">Início</span>
        </button>
        <button onClick={() => navigate('/HomeDemandas')} className="flex flex-col items-center gap-1 text-gray-400">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <span className="text-[11px] font-bold">Minhas demandas</span>
        </button>
        <button className="flex flex-col items-center gap-1 text-gray-400">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
          </svg>
          <span className="text-[11px] font-bold">Avisos</span>
        </button>
        <button className="flex flex-col items-center gap-1 text-gray-400">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z" />
          </svg>
          <span className="text-[11px] font-bold">Ajuda</span>
        </button>
      </nav>
    </div>
  );
}