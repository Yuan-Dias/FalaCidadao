import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function AcessarDemanda() {
  const navigate = useNavigate();

  const handleAcessar = (e: React.FormEvent) => {
    e.preventDefault();
    // Navega para o painel interno de demandas do usuário
    navigate('/HomeDemandas');
  };

  return (
    <div className="min-h-screen bg-white flex flex-col items-center px-6 py-6 font-sans antialiased text-slate-800">
      <div className="w-full max-w-[360px] flex flex-col flex-1 mx-auto">
        
        <div className="w-full flex items-center mb-10 relative py-2">
          <button 
            onClick={() => navigate('/')}
            className="text-[#288C4E] p-1 -ml-1 cursor-pointer"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
            </svg>
          </button>
          <h2 className="text-[17px] font-bold text-[#0B2341] absolute left-1/2 -translate-x-1/2 whitespace-nowrap">
            Acessar minhas demandas
          </h2>
        </div>

        <div className="flex flex-col items-center text-center mb-8">
          <div className="w-16 h-16 bg-[#F4F9F5] rounded-2xl flex items-center justify-center mb-6">
            <svg className="w-8 h-8 text-[#288C4E]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
            </svg>
          </div>
          <h1 className="text-[20px] font-extrabold text-[#0B2341] mb-2 tracking-tight">
            Acompanhe suas demandas
          </h1>
          <p className="text-gray-400 text-[14px] leading-relaxed max-w-[250px]">
            Informe o CPF utilizado no registro para acessar suas solicitações.
          </p>
        </div>

        <form onSubmit={handleAcessar} className="w-full flex flex-col flex-1">
          <div className="w-full bg-[#F8FAFC] border border-gray-100 rounded-3xl p-6 mb-6 shadow-xs">
            <div className="flex flex-col gap-2">
              <label className="text-[14px] font-bold text-[#0B2341]">CPF</label>
              <input 
                type="text" 
                placeholder="000.000.000-00" 
                className="w-full h-[54px] bg-white border border-gray-200 rounded-xl px-4 text-[16px] focus:outline-none focus:border-[#288C4E] placeholder-gray-300"
                required
              />
              <div className="flex items-center gap-2 mt-2">
                <svg className="w-4 h-4 text-[#288C4E]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
                </svg>
                <span className="text-[11px] text-gray-400 font-medium">
                  Seus dados estão protegidos.
                </span>
              </div>
            </div>
          </div>

          <button type="submit" className="w-full bg-[#288C4E] hover:bg-[#1f6d3d] text-white font-bold h-[56px] rounded-xl flex items-center justify-center gap-3 shadow-sm transition-colors cursor-pointer mb-6">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 10.5V6.75a4.5 4.5 0 119 0v3.75M3.75 21.75h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H3.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
            </svg>
            <span className="text-[16px]">Acessar minhas demandas</span>
          </button>
        </form>

        <div className="w-full flex flex-col items-center gap-4 mt-auto">
          <span className="text-[13px] text-gray-400 font-medium">Ainda não registrou nenhuma demanda?</span>
          <button 
            onClick={() => navigate('/RegistrarDemanda')}
            className="w-full border-2 border-[#288C4E] text-[#288C4E] font-bold h-[54px] rounded-xl flex items-center justify-center gap-2 hover:bg-green-50 transition-colors cursor-pointer"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
            </svg>
            Registrar nova demanda
          </button>
        </div>

      </div>
    </div>
  );
}