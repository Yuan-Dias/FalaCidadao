import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function ConfirmacaoProtocolo() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-white flex flex-col items-center font-sans antialiased text-slate-800 pb-12">
      
      <div className="w-full max-w-[360px] flex flex-col flex-1 mx-auto px-6">
        
        <div className="w-full flex items-center justify-center mb-10 py-4">
          <h2 className="text-[18px] font-bold text-[#0B2341]">Protocolo gerado</h2>
        </div>

        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-20 h-20 bg-[#F4F9F5] rounded-full flex items-center justify-center mb-5 border-4 border-white shadow-sm">
            <svg className="w-10 h-10 text-[#288C4E]" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
          </div>
          <h1 className="text-[22px] font-extrabold text-[#0B2341] leading-tight mb-2">
            Demanda registrada com sucesso!
          </h1>
          <p className="text-gray-500 text-[14px] leading-relaxed max-w-[280px]">
            Sua solicitação foi recebida e será analisada pela equipe responsável.
          </p>
        </div>

        <div className="w-full bg-[#F4F9F5] rounded-3xl p-6 flex flex-col items-center mb-10 border border-[#E8F3EB]">
          <span className="text-[13px] text-gray-500 font-medium mb-3">Seu número de protocolo é:</span>
          <div className="text-[30px] font-black text-[#288C4E] tracking-tight leading-none mb-2">
            2024 0523 0001
          </div>
          <span className="text-[13px] text-gray-400 mb-5">23/05/2024 às 14:32</span>
          
          <button className="flex items-center gap-2 bg-white border border-[#E2E8F0] px-5 py-2 rounded-xl text-[13px] font-bold text-[#0B2341] shadow-xs active:bg-gray-50 transition-colors cursor-pointer">
            <svg className="w-4 h-4 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 17.25v3.375c0 .621-.504 1.125-1.125 1.125h-9.75a1.125 1.125 0 01-1.125-1.125V7.875c0-.621.504-1.125 1.125-1.125H6.75a9.06 9.06 0 011.5.124m7.5 10.376h3.375c.621 0 1.125-.504 1.125-1.125V11.25c0-4.46-3.243-8.161-7.5-8.876a9.06 9.06 0 00-1.5-.124H9.375c-.621 0-1.125.504-1.125 1.125v3.5m7.5 10.375H9.375a1.125 1.125 0 01-1.125-1.125v-9.25m12 6.625v-1.875a3.375 3.375 0 00-3.375-3.375h-1.5a1.125 1.125 0 01-1.125-1.125v-1.5a3.375 3.375 0 00-3.375-3.375H9.75" />
            </svg>
            Copiar protocolo
          </button>
        </div>

        <div className="w-full flex flex-col gap-6 mb-8">
          <h3 className="text-[16px] font-bold text-[#0B2341] -mb-2">Resumo da solicitação</h3>
          
          <div className="flex gap-4">
            <div className="p-2.5 bg-gray-50 rounded-xl text-[#288C4E] flex-shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
              </svg>
            </div>
            <div className="flex flex-col">
              <span className="text-[14px] font-bold text-[#0B2341]">Descrição</span>
              <p className="text-gray-500 text-[13px]">Buraco grande na via está dificultando o trânsito de veículos.</p>
            </div>
          </div>

          <div className="flex gap-4">
            <div className="p-2.5 bg-gray-50 rounded-xl text-[#288C4E] flex-shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
              </svg>
            </div>
            <div className="flex flex-col">
              <span className="text-[14px] font-bold text-[#0B2341]">Endereço</span>
              <p className="text-gray-500 text-[13px]">Rua das Flores, 123 - Centro, Cidade/UF</p>
            </div>
          </div>
        </div>

        <div className="w-full bg-[#F4F9F5] rounded-2xl p-4 flex gap-3 items-center mb-10">
          <div className="w-8 h-8 bg-white rounded-full flex items-center justify-center flex-shrink-0 text-[#288C4E]">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
            </svg>
          </div>
          <p className="text-[12px] text-gray-500 leading-tight">
            Acompanhe o andamento da sua demanda na seção "Minhas demandas".
          </p>
        </div>

        <div className="w-full flex flex-col gap-3">
          <button 
            onClick={() => navigate('/HomeDemandas')}
            className="w-full bg-[#288C4E] text-white font-bold h-[54px] rounded-xl shadow-sm active:bg-[#1f6d3d] transition-colors cursor-pointer"
          >
            Ver minhas demandas
          </button>
          
          <button 
            onClick={() => navigate('/RegistrarDemanda')}
            className="w-full bg-white border border-gray-200 text-[#0B2341] font-bold h-[54px] rounded-xl active:bg-gray-50 transition-colors cursor-pointer"
          >
            Registrar nova demanda
          </button>

          <button 
            onClick={() => navigate('/AcessarDemanda')}
            className="w-full text-gray-400 font-bold h-[44px] rounded-xl hover:text-gray-600 active:bg-gray-50 transition-colors cursor-pointer mt-1 text-[14px]"
          >
            Voltar ao início
          </button>
        </div>
      </div>
    </div>
  );
}