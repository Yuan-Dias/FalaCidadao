import React from 'react';
import { useNavigate } from 'react-router-dom';

export default function HomeDemandas() {
  const navigate = useNavigate();

  // Dados reais idênticos aos prints fornecidos
  const demandas = [
    {
      protocolo: "2024 0523 0001",
      titulo: "Buraco grande na via está dificultando o trânsito de veículos.",
      data: "23/05/2024 às 14:32",
      status: "Em andamento",
      statusColor: "bg-[#E6F4EA] text-[#137333] border border-[#CEEAD6]",
      bulletColor: "bg-[#137333]"
    },
    {
      protocolo: "2024 0518 0007",
      titulo: "Iluminação pública com lâmpada queimada.",
      data: "18/05/2024 às 09:15",
      status: "Em análise",
      statusColor: "bg-[#FEF7E0] text-[#B06000] border border-[#FEEFC3]",
      bulletColor: "bg-[#FBBC04]"
    },
    {
      protocolo: "2024 0510 0012",
      titulo: "Solicitação de poda de árvore em calçada.",
      data: "10/05/2024 às 16:45",
      status: "Registrada",
      statusColor: "bg-[#E8F0FE] text-[#1A73E8] border border-[#D2E3FC]",
      bulletColor: "bg-[#1A73E8]"
    },
    {
      protocolo: "2024 0502 0003",
      titulo: "Limpeza de lixo e entulho em terreno público.",
      data: "02/05/2024 às 11:20",
      status: "Concluída",
      statusColor: "bg-[#E6F4EA] text-[#137333] border border-[#CEEAD6]",
      bulletColor: "bg-[#137333]"
    },
    {
      protocolo: "2024 0425 0004",
      titulo: "Vazamento de água na rua principal.",
      data: "25/04/2024 às 08:30",
      status: "Concluída",
      statusColor: "bg-[#E6F4EA] text-[#137333] border border-[#CEEAD6]",
      bulletColor: "bg-[#137333]"
    }
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center font-sans antialiased text-slate-800 pb-28">
      <div className="w-full max-w-[360px] flex flex-col flex-1 mx-auto px-4">
        
        {/* Cabeçalho superior fixo */}
        <div className="w-full flex items-center justify-between py-5 bg-[#F8FAFC] sticky top-0 z-10">
          <button onClick={() => navigate('/AcessarDemanda')} className="text-[#288C4E] p-1 -ml-1 cursor-pointer">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
            </svg>
          </button>
          <h2 className="text-[18px] font-bold text-[#0B2341]">Minhas demandas</h2>
          <button className="flex items-center gap-1 text-[#288C4E] font-bold text-[14px] cursor-pointer">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 3c2.755 0 5.455.232 8.083.678.533.09.917.556.917 1.096v1.044a2.25 2.25 0 01-.659 1.591l-5.432 5.432a2.25 2.25 0 00-.659 1.591v2.927a2.25 2.25 0 01-1.244 2.013L9.75 21v-6.568a2.25 2.25 0 00-.659-1.591L3.659 7.409A2.25 2.25 0 013 5.818V4.774c0-.54.384-1.006.917-1.096A48.32 48.32 0 0112 3z" />
            </svg>
            Filtrar
          </button>
        </div>

        {/* Identificação do Cidadão */}
        <div className="mb-5 px-1">
          <h1 className="text-[20px] font-bold text-[#0B2341]">Olá, João da Silva</h1>
          <p className="text-gray-400 text-[13px]">Aqui estão suas solicitações registradas.</p>
        </div>

        {/* Grid de Resumo dos Contadores */}
        <div className="grid grid-cols-2 gap-3 mb-6 bg-white border border-gray-100 rounded-2xl p-4 shadow-3xs">
          <div className="flex items-center gap-3 border-r border-gray-100 pr-2">
            <div className="w-10 h-10 bg-[#E6F4EA] rounded-xl flex items-center justify-center text-[#288C4E] flex-shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
              </svg>
            </div>
            <div className="flex flex-col">
              <span className="text-[11px] text-gray-400 font-bold leading-tight">Total de demandas</span>
              <span className="text-[26px] font-black text-[#288C4E] leading-none mt-1">5</span>
            </div>
          </div>

          <div className="flex items-center gap-3 pl-2">
            <div className="flex flex-col">
              <span className="text-[11px] text-gray-400 font-bold leading-tight">Em andamento</span>
              <span className="text-[26px] font-black text-amber-500 leading-none mt-1">2</span>
            </div>
          </div>
        </div>

        {/* Listagem Dinâmica dos Cards */}
        <div className="flex flex-col gap-3">
          {demandas.map((item, index) => (
            <div 
              key={index} 
              className="w-full bg-white border border-gray-100 rounded-2xl p-4 shadow-3xs flex flex-col gap-2 relative cursor-pointer hover:border-gray-200 hover:shadow-2xs transition-all"
            >
              <div className="flex items-center justify-between">
                <div className="flex flex-col">
                  <span className="text-[11px] text-gray-400">Protocolo</span>
                  <span className="text-[15px] font-extrabold text-[#0B2341] tracking-tight">{item.protocolo}</span>
                </div>
                <span className={`text-[12px] font-bold px-3 py-1 rounded-full flex items-center gap-1.5 ${item.statusColor}`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${item.bulletColor}`}></span>
                  {item.status}
                </span>
              </div>
              
              <p className="text-[13px] text-slate-600 font-medium pr-8 leading-snug">
                {item.titulo}
              </p>

              <div className="text-[11px] text-gray-400 flex items-center gap-1.5 mt-1">
                <svg className="w-3.5 h-3.5 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                </svg>
                {item.data}
              </div>

              {/* Ícone de seta lateral direita estilizada */}
              <div className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-400">
                <svg className="w-5 h-5 text-emerald-600" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
                </svg>
              </div>
            </div>
          ))}
        </div>

        {/* Alerta / Dica inferior */}
        <div className="w-full bg-[#F4F9F5] border border-[#E8F3EB] rounded-2xl p-4 flex gap-3 items-center mt-5 mb-6">
          <div className="w-7 h-7 bg-white rounded-full flex items-center justify-center flex-shrink-0 text-[#288C4E] shadow-3xs">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" />
            </svg>
          </div>
          <p className="text-[12px] text-gray-500 leading-tight">
            <strong>Toque em uma demanda para ver os detalhes.</strong><br />Acompanhe o status e as atualizações da sua solicitação.
          </p>
        </div>

      </div>

      {/* Menu Fixo de Navegação com Aba Ativa */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 h-20 px-6 flex items-center justify-between z-50 shadow-md">
        <button onClick={() => navigate('/')} className="flex flex-col items-center gap-1 text-gray-400 cursor-pointer">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
          </svg>
          <span className="text-[11px] font-bold">Início</span>
        </button>
        
        <button onClick={() => navigate('/HomeDemandas')} className="flex flex-col items-center gap-1 text-[#288C4E] relative h-full justify-center px-2 cursor-pointer">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <span className="text-[11px] font-bold">Minhas demandas</span>
          <div className="absolute top-0 left-0 right-0 h-[3px] bg-[#288C4E] rounded-b-full"></div>
        </button>

        <button className="flex flex-col items-center gap-1 text-gray-400 cursor-pointer">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
          </svg>
          <span className="text-[11px] font-bold">Avisos</span>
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