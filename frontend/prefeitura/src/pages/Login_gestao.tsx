import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { autenticarPrefeitura } from '../services/authService';
import { limparSessao, salvarSessao } from '../services/sessao';
import { guardarLogin, lerLoginLembrado } from '../services/lembrarLogin';

import fundoLogin from '../assets/fundo_login.png';
import logoImg from '../assets/logo.png';

export default function LoginGestao() {
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [lembrar, setLembrar] = useState(false);
  const [loading, setLoading] = useState(false);
  const [erro, setErro] = useState('');

  // Preenche com o último login lembrado, sem apagar o que o usuário já começou a digitar.
  useEffect(() => {
    let ativo = true;
    lerLoginLembrado().then((lembrado) => {
      if (!ativo || !lembrado) return;
      setEmail((atual) => atual || lembrado.email);
      setSenha((atual) => atual || lembrado.senha);
      setLembrar(true);
    });
    return () => {
      ativo = false;
    };
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setErro('');
    setLoading(true);

    try {
      try {
        limparSessao();
      } catch {
        throw new Error('O navegador não permitiu acessar sua sessão. Verifique as configurações de armazenamento.');
      }

      const sessao = await autenticarPrefeitura(email, senha);

      try {
        salvarSessao(sessao, lembrar);
      } catch {
        throw new Error('O navegador não permitiu salvar sua sessão. Verifique as configurações de armazenamento.');
      }

      void guardarLogin(email, senha, lembrar);
      navigate('/home-gestor', { replace: true });
    } catch (error) {
      setErro(error instanceof Error ? error.message : 'Não foi possível realizar o login. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col lg:flex-row bg-cover bg-bottom bg-no-repeat font-sans overflow-x-hidden"
      style={{ backgroundImage: `url(${fundoLogin})` }}
    >
      <div className="w-full lg:flex-1 flex flex-col items-center justify-center lg:justify-start px-4 pt-5 pb-2 sm:px-6 lg:px-10 lg:pt-10">
        <div className="w-full max-w-[420px] flex flex-col items-center text-center">
          {/* No computador, logo e cartão compactos para caberem no céu, acima do prédio do fundo. */}
          <img
            src={logoImg}
            alt="FalaCidadão"
            className="w-28 sm:w-36 lg:w-48 h-auto mb-2 lg:mb-3"
          />

          <div className="hidden lg:block w-full text-left bg-white/90 backdrop-blur-sm border-l-[5px] border-[#30a838] rounded-2xl px-4 py-3.5 shadow-lg">
            <p className="text-[22px] font-extrabold text-[#0e5a0e] tracking-tight mb-1.5">
              Gestão Pública
            </p>
            <p className="text-sm font-medium text-slate-700 leading-relaxed">
              Acesse o painel de gestão para acompanhar analise e responder as demandas da população
            </p>
          </div>
        </div>
      </div>

      <main className="w-full lg:flex-[1.2] flex items-center justify-center px-4 py-4 sm:px-6 lg:py-10 lg:pr-16 lg:pl-8">
        <div className="w-full max-w-[560px] bg-white rounded-3xl px-6 py-7 sm:px-10 sm:py-10 lg:px-12 lg:py-12 shadow-xl flex flex-col">
          <h1 className="text-2xl sm:text-[32px] font-bold text-[#0e5a0e] text-center leading-tight mb-2">
            Entrar na plataforma
          </h1>
          <p className="text-sm sm:text-base text-slate-600 text-center mb-6 sm:mb-8">
            Use seu e-mail e senha para acessar
          </p>

          {erro && (
            <div
              role="alert"
              className="bg-[#ffebe9] text-[#a93226] border border-red-200 px-3.5 py-3 rounded-[10px] text-sm font-medium mb-5 text-center"
            >
              {erro}
            </div>
          )}

          <form onSubmit={handleLogin} className="flex flex-col">
            <div className="flex flex-col mb-4 sm:mb-5">
              <label
                htmlFor="login-email"
                className="text-[#0e5a0e] font-bold text-sm sm:text-base mb-1.5"
              >
                E-mail:
              </label>
              <input
                id="login-email"
                type="email"
                name="email"
                autoComplete="username"
                placeholder="Digite seu e-mail..."
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full bg-white text-slate-800 placeholder:text-slate-500 px-4 py-3.5 rounded-[10px] border border-[#82b981] text-base transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0e5a0e] focus-visible:ring-offset-1 focus-visible:border-[#0e5a0e] disabled:opacity-60 disabled:cursor-not-allowed"
              />
            </div>

            <div className="flex flex-col mb-3 sm:mb-4">
              <label
                htmlFor="login-senha"
                className="text-[#0e5a0e] font-bold text-sm sm:text-base mb-1.5"
              >
                Senha:
              </label>
              <input
                id="login-senha"
                type="password"
                name="senha"
                autoComplete="current-password"
                placeholder="Digite sua senha..."
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                required
                className="w-full bg-white text-slate-800 placeholder:text-slate-500 px-4 py-3.5 rounded-[10px] border border-[#82b981] text-base transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0e5a0e] focus-visible:ring-offset-1 focus-visible:border-[#0e5a0e] disabled:opacity-60 disabled:cursor-not-allowed"
              />
            </div>

            <div className="flex items-center justify-start mb-5 sm:mb-6">
              <label
                htmlFor="login-lembrar"
                className="inline-flex items-center gap-2.5 min-h-[44px] text-sm font-bold text-[#0e5a0e] cursor-pointer select-none"
              >
                <input
                  id="login-lembrar"
                  type="checkbox"
                  checked={lembrar}
                  onChange={(e) => setLembrar(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#0e5a0e] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0e5a0e] focus-visible:ring-offset-2"
                />
                Lembrar de mim
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full min-h-[48px] bg-[#044d00] hover:bg-[#033a00] active:bg-[#022b00] text-white rounded-[10px] px-4 py-3.5 text-base sm:text-lg font-bold transition-colors cursor-pointer mb-4 sm:mb-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0e5a0e] focus-visible:ring-offset-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? 'Entrando...' : 'Entrar'}
            </button>
          </form>

          <div className="text-center text-sm sm:text-[15px] text-[#0e5a0e]">
            <span>Esqueceu a senha? </span>
            <button
              type="button"
              onClick={() => navigate('/recuperar-senha')}
              className="inline-flex items-center min-h-[44px] px-1 text-[#0e5a0e] hover:text-[#044d00] font-bold underline rounded cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0e5a0e] focus-visible:ring-offset-2"
            >
              Redefinir Senha
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
