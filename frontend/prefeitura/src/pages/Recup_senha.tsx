import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { solicitarRecuperacaoSenha } from '../services/authService';

import fundoLogin from '../assets/fundo_login.png';
import logoImg from '../assets/logo.png';

export default function RecuperarSenha() {
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [mensagemSucesso, setMensagemSucesso] = useState('');
  const [erro, setErro] = useState('');

  const handleRecuperarSenha = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setErro('');
    setMensagemSucesso('');
    setLoading(true);

    try {
      setMensagemSucesso(await solicitarRecuperacaoSenha(email));
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível enviar a solicitação. Tente novamente mais tarde.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col lg:flex-row bg-cover bg-bottom bg-no-repeat font-sans overflow-x-hidden"
      style={{ backgroundImage: `url(${fundoLogin})` }}
    >
      <div className="w-full lg:flex-1 flex flex-col items-center lg:items-start justify-center lg:justify-start px-4 pt-5 pb-2 sm:px-6 lg:pl-16 lg:pr-6 lg:pt-10">
        <div className="w-full max-w-[380px] flex flex-col items-center lg:items-start text-center lg:text-left">
          {/* No computador, logo e cartão compactos para caberem no céu, acima do prédio do fundo. */}
          <img
            src={logoImg}
            alt="FalaCidadão"
            className="w-28 sm:w-36 lg:w-48 h-auto mb-2 lg:mb-3"
          />

          <div className="hidden lg:block w-full text-left bg-white/90 backdrop-blur-sm border-l-[5px] border-[#30a838] rounded-2xl px-4 py-3.5 shadow-lg">
            <p className="text-[22px] font-extrabold text-[#0e5a0e] tracking-tight leading-snug mb-1.5">
              Recupere o seu acesso ao seu painel
            </p>
            <p className="text-sm font-medium text-slate-700 leading-relaxed">
              Informe seu e-mail institucional e enviaremos um link para redefinir senha
            </p>
          </div>
        </div>
      </div>

      <main className="w-full lg:flex-[1.2] flex items-center justify-center px-4 py-4 sm:px-6 lg:py-8 lg:pr-16 lg:pl-8">
        <div className="w-full max-w-[560px] bg-white rounded-3xl px-6 py-7 sm:px-10 sm:py-9 lg:px-12 lg:py-10 shadow-xl flex flex-col items-center">
          <div
            className="w-16 h-16 sm:w-[76px] sm:h-[76px] rounded-full bg-[#d6ead6] flex items-center justify-center mb-4"
            aria-hidden="true"
          >
            <svg
              width="36"
              height="36"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#0e5a0e"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <rect x="2" y="4" width="20" height="16" rx="2" />
              <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              <rect x="14" y="12" width="6" height="5" rx="1" fill="#ffffff" />
              <path d="M16 12v-1.5a1.5 1.5 0 0 1 3 0V12" />
            </svg>
          </div>

          <h1 className="text-2xl sm:text-[30px] font-bold text-[#0e5a0e] text-center leading-tight mb-2">
            Redefinir Senha
          </h1>
          <p className="text-sm sm:text-[15px] text-slate-600 text-center leading-relaxed mb-6">
            Digite o e-mail da sua conta institucional
            <br />
            Enviaremos um link para você redefinir sua senha
          </p>

          {erro && (
            <div
              role="alert"
              className="w-full bg-[#ffebe9] text-[#a93226] border border-red-200 px-3.5 py-3 rounded-[10px] text-sm font-medium mb-4 text-center"
            >
              {erro}
            </div>
          )}
          {mensagemSucesso && (
            <div
              role="status"
              className="w-full bg-[#eaf5ea] text-[#0e5a0e] border border-[#a3d3a2] px-3.5 py-3 rounded-[10px] text-sm font-medium mb-4 text-center"
            >
              {mensagemSucesso}
            </div>
          )}

          <form onSubmit={handleRecuperarSenha} className="w-full flex flex-col">
            <div className="w-full flex flex-col mb-5">
              <label
                htmlFor="recup-email"
                className="text-[#0e5a0e] font-bold text-sm sm:text-base mb-1.5"
              >
                E-mail institucional:
              </label>
              <div className="relative flex items-center w-full">
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#0e5a0e"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="absolute left-4 pointer-events-none"
                  aria-hidden="true"
                >
                  <rect x="2" y="4" width="20" height="16" rx="2" />
                  <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                </svg>
                <input
                  id="recup-email"
                  type="email"
                  placeholder="Digite seu e-mail..."
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full bg-white text-slate-800 placeholder:text-slate-500 pl-12 pr-4 py-3.5 rounded-[10px] border border-[#82b981] text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0e5a0e] focus-visible:ring-offset-1 focus-visible:border-[#0e5a0e] disabled:opacity-60 disabled:cursor-not-allowed"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] bg-[#044d00] hover:bg-[#033a00] active:bg-[#022b00] text-white rounded-[10px] px-4 py-3.5 text-base font-bold flex items-center justify-center gap-2.5 mb-5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0e5a0e] focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="22" y1="2" x2="11" y2="13" />
                <polygon points="22 2 15 22 11 13 2 9 22 2" />
              </svg>
              {loading ? 'Enviando...' : 'Enviar link de redefinição'}
            </button>
          </form>

          <div className="w-full flex items-center mb-5" aria-hidden="true">
            <div className="flex-1 h-px bg-slate-300" />
            <span className="px-4 text-slate-600 text-sm font-medium">ou</span>
            <div className="flex-1 h-px bg-slate-300" />
          </div>

          <button
            type="button"
            onClick={() => navigate('/login')}
            className="w-full min-h-[48px] bg-white hover:bg-[#edf6ed] text-[#0e5a0e] border border-[#0e5a0e] rounded-[10px] px-4 py-3 text-[15px] font-bold flex items-center justify-center gap-2 mb-5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0e5a0e] focus-visible:ring-offset-2"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            Voltar para o login
          </button>

          <div className="w-full bg-[#edf6ed] border border-[#a3d3a2] rounded-[14px] px-4 py-3.5 sm:px-5 sm:py-4 flex items-start gap-3.5">
            <div className="mt-0.5 flex-shrink-0" aria-hidden="true">
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#0e5a0e"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                <polyline points="9 12 11 14 15 10" />
              </svg>
            </div>
            <div className="flex flex-col">
              <h2 className="text-[15px] font-bold text-[#0e5a0e] mb-1">
                Não recebeu o e-mail?
              </h2>
              <p className="text-[13px] text-slate-700 leading-relaxed">
                Verifique sua caixa de spam ou lixo eletrônico.
                <br />
                O link é válido por 1 hora.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
