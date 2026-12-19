import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../Layout';
import { descreverPerfil, usePerfil } from '../RotaProtegida';
import { apiFetch, atualizarSessao, criarSessao, limparSessao } from '../services/sessao';
import { toastService } from '../services/toast';

// Fora do componente: criado uma vez só (dentro dele, seria recriado a cada letra digitada).
const IconeOlho = ({ aberto }: { aberto: boolean }) => (
  <svg className="w-4 h-4 text-slate-600 hover:text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
    {aberto ? (
      <>
        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
      </>
    ) : (
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858-5.908a10.02 10.02 0 014.122-.963c4.478 0 8.268 2.943 9.542 7a9.97 9.97 0 01-2.503 3.996M15 12a3 3 0 11-6 0 3 3 0 016 0zm6 6L3 3" />
    )}
  </svg>
);

export const Perfil_gestor: React.FC = () => {
  const navigate = useNavigate();
  const perfil = usePerfil();

  const handleSair = () => {
    try {
      limparSessao();
    } catch {
      toastService.error(
        'Não foi possível encerrar sua sessão. Verifique as configurações de armazenamento do navegador.'
      );
      return;
    }

    navigate('/login', { replace: true });
  };

  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');

  const [verSenhaAtual, setVerSenhaAtual] = useState(false);
  const [verNovaSenha, setVerNovaSenha] = useState(false);
  const [verConfirmarSenha, setVerConfirmarSenha] = useState(false);

  const [feedback, setFeedback] = useState<{ tipo: 'sucesso' | 'erro'; texto: string } | null>(null);
  const [carregando, setCarregando] = useState(false);

  const handleAlterarSenha = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!senhaAtual || !novaSenha || !confirmarSenha) {
      setFeedback({ tipo: 'erro', texto: 'Por favor, preencha todos os campos de senha.' });
      return;
    }

    if (novaSenha !== confirmarSenha) {
      setFeedback({ tipo: 'erro', texto: 'A nova senha e a confirmação não coincidem.' });
      return;
    }

    if (novaSenha.length < 6) {
      setFeedback({ tipo: 'erro', texto: 'A nova senha deve ter no mínimo 6 caracteres.' });
      return;
    }

    setCarregando(true);
    setFeedback(null);

    try {
      const response = await apiFetch('/api/admin/perfil/senha', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ senhaAtual, novaSenha }),
      });
      const dados: unknown = await response.json().catch(() => null);
      const corpo = typeof dados === 'object' && dados !== null ? (dados as Record<string, unknown>) : {};

      if (!response.ok) {
        setFeedback({
          tipo: 'erro',
          texto: typeof corpo.erro === 'string' ? corpo.erro : 'Não foi possível alterar a senha. Tente novamente.',
        });
        return;
      }

      const nova = criarSessao(corpo);
      if (nova) atualizarSessao(nova);

      setFeedback({
        tipo: 'sucesso',
        texto: nova
          ? 'Senha alterada com sucesso!'
          : 'Senha alterada com sucesso! Se for solicitado, entre novamente com a nova senha.',
      });
      setSenhaAtual('');
      setNovaSenha('');
      setConfirmarSenha('');
    } catch (error) {
      setFeedback({
        tipo: 'erro',
        texto: error instanceof Error ? error.message : 'Não foi possível alterar a senha. Tente novamente.',
      });
    } finally {
      setCarregando(false);
      setTimeout(() => setFeedback(null), 4000);
    }
  };

  // Dados reais do perfil (o RotaProtegida já buscou em GET /api/admin/perfil).
  const dadosPessoais = [
    { rotulo: 'Nome', valor: perfil.nome ?? 'Não informado' },
    { rotulo: 'E-mail', valor: perfil.email },
    { rotulo: 'Tipo de acesso', valor: perfil.tipo === 'gestor' ? 'Gestor geral' : 'Secretaria' },
    { rotulo: 'Setor', valor: perfil.setor ?? 'Todos os setores' },
  ];

  // Função comum (não componente): os três campos de senha têm o mesmo desenho.
  const campoSenha = (
    id: string,
    rotulo: string,
    valor: string,
    mudar: (v: string) => void,
    visivel: boolean,
    alternar: () => void,
    autoComplete: string
  ) => (
    <div>
      <label htmlFor={id} className="block text-xs font-extrabold text-slate-800 mb-1">
        {rotulo}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visivel ? 'text' : 'password'}
          autoComplete={autoComplete}
          placeholder="••••••••••••"
          value={valor}
          onChange={(e) => mudar(e.target.value)}
          className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-xs text-slate-900 font-bold outline-none focus:ring-2 focus:ring-[#30a838] pr-10"
        />
        <button
          type="button"
          onClick={alternar}
          aria-label={`${visivel ? 'Ocultar' : 'Mostrar'} ${rotulo.toLowerCase()}`}
          className="absolute right-3 top-3 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-1"
        >
          <IconeOlho aberto={visivel} />
        </button>
      </div>
    </div>
  );

  return (
    <Layout>
      <div className="space-y-5 font-sans">
        {/* CABEÇALHO */}
        <header className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 bg-white p-4 sm:p-5 rounded-xl border border-slate-300 shadow-sm">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 break-words">Perfil do usuário</h1>
            <p className="text-xs font-semibold text-slate-500">Suas informações de acesso e segurança da conta</p>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-6 pt-3 border-t border-slate-100 sm:pt-0 sm:border-t-0 sm:shrink-0 min-w-0 max-w-full">
            <div className="relative cursor-pointer shrink-0" aria-hidden="true">
              <div className="p-2 bg-slate-100 rounded-full text-slate-600 hover:bg-slate-200 transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
              </div>
              <span className="absolute -top-1 -right-1 bg-[#30a838] text-white text-[10px] font-black rounded-full w-4 h-4 flex items-center justify-center border-2 border-white">
                3
              </span>
            </div>

            <button
              type="button"
              onClick={() => navigate('/perfil-gestor')}
              aria-label={`Acessar perfil de ${perfil.nome ?? perfil.email}, ${descreverPerfil(perfil)}`}
              className="flex items-center gap-3 sm:border-l sm:border-slate-200 sm:pl-6 py-1 px-1 rounded-lg min-w-0 max-w-full text-left cursor-pointer hover:opacity-80 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
            >
              <span className="w-9 h-9 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold border border-slate-300 shrink-0">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </span>
              <span className="text-left min-w-0">
                <span className="block text-xs font-bold text-slate-900 truncate">{perfil.nome ?? perfil.email}</span>
                <span className="block text-[11px] font-medium text-slate-500 truncate">{descreverPerfil(perfil)}</span>
              </span>
              <svg className="w-4 h-4 text-slate-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>
        </header>

        {/* AVISO DE SUCESSO / ERRO */}
        {feedback && (
          <div
            role={feedback.tipo === 'erro' ? 'alert' : 'status'}
            className={`p-3 rounded-xl font-bold text-xs flex items-center justify-between border-2 shadow-sm ${
              feedback.tipo === 'sucesso'
                ? 'bg-[#eaf6eb] border-[#30a838] text-[#25822b]'
                : 'bg-rose-50 border-rose-500 text-rose-700'
            }`}
          >
            <span>{feedback.texto}</span>
            <button type="button" onClick={() => setFeedback(null)} aria-label="Fechar aviso" className="text-slate-500 hover:text-black rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-1">
              ✕
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* COLUNA ESQUERDA */}
          <div className="lg:col-span-7 space-y-5">
            {/* INFORMAÇÕES PESSOAIS */}
            <div className="bg-white rounded-xl border border-slate-300 p-6 shadow-sm space-y-5">
              <h2 className="text-xs font-black text-slate-900">Informações pessoais</h2>

              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                <div className="w-24 h-24 rounded-full bg-[#cbd5e1] flex items-center justify-center text-slate-600 border border-slate-300 flex-shrink-0">
                  <svg className="w-12 h-12 text-slate-500" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
                    <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                  </svg>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-6 text-xs w-full pt-1">
                  {dadosPessoais.map((d) => (
                    <div key={d.rotulo}>
                      <dt className="font-bold text-slate-700">{d.rotulo}</dt>
                      <dd className="font-extrabold text-slate-900 text-sm break-words">{d.valor}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            {/* SEGURANÇA DA CONTA */}
            <div className="bg-white rounded-xl border border-slate-300 p-6 shadow-sm space-y-4">
              <h2 className="text-xs font-black text-slate-900">Segurança da conta</h2>

              <form onSubmit={handleAlterarSenha} className="space-y-3.5">
                {campoSenha('senha-atual', 'Senha atual', senhaAtual, setSenhaAtual, verSenhaAtual, () => setVerSenhaAtual(!verSenhaAtual), 'current-password')}
                {campoSenha('senha-nova', 'Nova senha', novaSenha, setNovaSenha, verNovaSenha, () => setVerNovaSenha(!verNovaSenha), 'new-password')}
                {campoSenha('senha-confirmar', 'Confirmar nova senha', confirmarSenha, setConfirmarSenha, verConfirmarSenha, () => setVerConfirmarSenha(!verConfirmarSenha), 'new-password')}

                <button
                  type="submit"
                  disabled={carregando}
                  className="w-full bg-[#30a838] hover:bg-[#25822b] text-white font-black text-xs py-3 rounded-lg transition-colors shadow-sm flex items-center justify-center gap-2 mt-2 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  <span>{carregando ? 'Alterando...' : 'Alterar senha'}</span>
                </button>
              </form>
            </div>
          </div>

          {/* COLUNA DIREITA */}
          <div className="lg:col-span-5 space-y-5">
            {/* AÇÕES DA CONTA */}
            <div className="bg-white rounded-xl border border-slate-300 p-6 shadow-sm space-y-3">
              <h2 className="text-xs font-black text-slate-900">Ações da conta</h2>
              <button
                type="button"
                onClick={handleSair}
                className="w-full flex items-center gap-3 p-2.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors text-left text-xs font-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#15803d] focus-visible:ring-offset-2"
              >
                <svg className="w-4 h-4 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                </svg>
                <span>Sair do Sistema</span>
              </button>
            </div>

            {/* SOBRE O SISTEMA */}
            <div className="bg-white rounded-xl border border-slate-300 p-6 shadow-sm space-y-3">
              <h2 className="text-xs font-black text-slate-900">Sobre o sistema</h2>
              <div className="flex items-start gap-3.5 pt-1">
                <div className="w-10 h-10 rounded-full bg-[#0284c7] text-white font-black flex items-center justify-center flex-shrink-0 text-base shadow-sm">
                  i
                </div>
                <div className="space-y-0.5 text-xs">
                  <h3 className="font-black text-slate-900 text-xs">Sistema Fala Cidadão</h3>
                  <p className="font-bold text-slate-600">Versão 1.0.0</p>
                  <p className="text-[11px] text-slate-500 font-medium leading-tight pt-1">
                    Plataforma para gestão e acompanhamento de demandas da população.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Perfil_gestor;
