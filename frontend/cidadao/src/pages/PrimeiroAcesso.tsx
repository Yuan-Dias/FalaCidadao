import { useNavigate } from 'react-router-dom';

export default function PrimeiroAcesso() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-white flex flex-col items-center justify-between px-6 py-8 font-sans antialiased text-slate-800">
      
      <div className="w-full max-w-[360px] flex flex-col items-center flex-1 justify-between mx-auto relative">
        
        <div className="absolute top-2 right-2 text-slate-300">
          <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 21v-8.25M15.75 21v-8.25M8.25 21v-8.25M3 9l9-6 9 6m-1.5 12V10.332A48.36 48.36 0 0012 9.75c-2.551 0-5.056.2-7.5.582V21M3 21h18M12 6.75h.008v.008H12V6.75z" />
          </svg>
        </div>

        <div className="flex flex-col items-center w-full mt-8">
          
          <div className="flex items-center gap-3 mb-12">
            <svg className="w-12 h-12 flex-shrink-0" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M38 21C38 12.1634 30.8366 5 22 5C13.1634 5 6 12.1634 6 21C6 25.1033 7.5453 28.8472 10.093 31.6963L8.15002 39.5L16.2736 37.3195C18.0664 38.4116 20.143 39 22 39C24.312 39 26.5414 38.1638 28.4552 36.6963" stroke="#0B2341" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M26 39L27 43L35 41L42 42.5L40.5 35.5L42 32L38 31" stroke="#21844C" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round"/>
              <circle cx="15" cy="21" r="2.5" fill="#21844C" />
              <circle cx="22" cy="21" r="2.5" fill="#21844C" />
              <circle cx="29" cy="21" r="2.5" fill="#21844C" />
            </svg>
            <div className="flex flex-col font-bold text-[26px] leading-none tracking-tight">
              <span className="text-[#0B2341]">Fala</span>
              <span className="text-[#21844C]">Cidadão</span>
            </div>
          </div>

          <h1 className="text-[36px] font-extrabold text-[#0B2341] text-center tracking-tight leading-tight mb-4">
            Comunique <span className="text-[#21844C]">aqui.</span>
          </h1>

          <p className="text-gray-500 text-center text-[15px] font-normal leading-relaxed max-w-[300px] mb-[40px]">
            O Fala Cidadão é o canal direto entre você e a prefeitura. Sua participação ajuda a construir uma cidade melhor para todos.
          </p>

          <div className="w-full px-1 flex flex-col gap-3">
            <button 
              type="button"
              onClick={() => navigate('/RegistrarDemanda')}
              className="w-full bg-[#288C4E] hover:bg-[#1f6d3d] active:bg-[#18532f] active:scale-[0.99] text-white font-semibold h-[60px] px-5 rounded-2xl flex items-center justify-between shadow-sm focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-2 transition-all cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                </svg>
                <span className="text-[16px]">Registrar demanda</span>
              </div>
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
              </svg>
            </button>

            <button 
              type="button"
              onClick={() => navigate('/AcessarDemanda')}
              className="w-full bg-white border border-slate-200 text-[#0B2341] hover:bg-slate-50 active:bg-slate-100 active:scale-[0.99] font-semibold h-[52px] px-5 rounded-2xl flex items-center justify-between shadow-3xs focus:outline-none focus:ring-2 focus:ring-[#288C4E] focus:ring-offset-2 transition-all cursor-pointer text-[14px]"
            >
              <div className="flex items-center gap-2.5">
                <svg className="w-5 h-5 text-[#288C4E]" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
                </svg>
                <span>Acompanhar minhas demandas</span>
              </div>
              <svg className="w-4 h-4 flex-shrink-0 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
              </svg>
            </button>
          </div>
        </div>

        <div className="w-full bg-[#F8FAFC] border border-[#EDF2F7] rounded-2xl p-5 mt-12 shadow-3xs">
          <div className="flex gap-4 items-start mb-5">
            <div className="text-[#288C4E] mt-1 flex-shrink-0">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19.114 5.636a9 9 0 010 12.728M16.463 8.288a5.25 5.25 0 010 7.424M6.75 8.25l4.72-4.72a.75.75 0 011.28.53v15.88a.75.75 0 01-1.28.53l-4.72-4.72H4.51c-.88 0-1.704-.507-1.938-1.354A9.01 9.01 0 012.25 12c0-.83.112-1.633.322-2.396C2.806 8.756 3.63 8.25 4.51 8.25H6.75z" />
              </svg>
            </div>
            <div className="flex flex-col gap-0.5">
              <h3 className="font-bold text-[#0B2341] text-[15px]">Avisos importantes</h3>
              <p className="text-gray-500 text-[13px] font-normal leading-relaxed">
                Fique por dentro das ações e comunicados da prefeitura.
              </p>
            </div>
          </div>
          
          <div className="w-full h-[1px] bg-[#EDF2F7] mb-4"></div>

          <button 
            onClick={() => navigate('/AvisosPrefeitura')}
            className="w-full flex items-center justify-between text-[#288C4E] font-bold text-[14px] px-1 py-1 rounded-lg group cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#288C4E]"
          >
            <span className="group-hover:underline">Ver todos os avisos</span>
            <svg className="w-4 h-4 flex-shrink-0 transition-transform group-hover:translate-x-0.5" fill="none" stroke="currentColor" strokeWidth="3" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
            </svg>
          </button>
        </div>

      </div>
    </div>
  );
}