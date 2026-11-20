import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../Layout';
import { descreverPerfil, usePerfil } from '../RotaProtegida';
import { apiFetch, atualizarSessao, criarSessao, limparSessao } from '../services/sessao';

export const Perfil_gestor: React.FC = () => {
  const navigate = useNavigate();
  const perfil = usePerfil();

  const handleSair = () => {
    try {
      limparSessao();
    } catch {
      window.alert(
        'Não foi possível encerrar sua sessão. Verifique as configurações de armazenamento do navegador.'
      );
      return;
    }

    navigate('/login', { replace: true });
  };

 
  const [nome, setNome] = useState('João da Silva');
  const [email, setEmail] = useState('joao.silva@saude.gov.br');
  const [cargo, setCargo] = useState('Gestor de Demandas');
  const [matricula] = useState('SAU-2024-00125');
  const [setor] = useState('Saúde');
  const [fotoPerfil, setFotoPerfil] = useState<string | null>(null);

  
  const [senhaAtual, setSenhaAtual] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarSenha, setConfirmarSenha] = useState('');

  const [verSenhaAtual, setVerSenhaAtual] = useState(false);
  const [verNovaSenha, setVerNovaSenha] = useState(false);
  const [verConfirmarSenha, setVerConfirmarSenha] = useState(false);

 
  const [modalEditarAberto, setModalEditarAberto] = useState(false);

 
  const [feedback, setFeedback] = useState<{ tipo: 'sucesso' | 'erro'; texto: string } | null>(null);
  const [carregando, setCarregando] = useState(false);

 
  const handleTrocarFoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const novaUrl = URL.createObjectURL(file);
      setFotoPerfil(novaUrl);
      setFeedback({ tipo: 'sucesso', texto: 'Foto de perfil atualizada!' });
      setTimeout(() => setFeedback(null), 3000);
    }
  };

  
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

  // Salvar Edição de Perfil
  const handleSalvarPerfil = (e: React.FormEvent) => {
    e.preventDefault();
    setModalEditarAberto(false);
    setFeedback({ tipo: 'sucesso', texto: 'Informações pessoais atualizadas com sucesso!' });
    setTimeout(() => setFeedback(null), 3000);
  };

  // Ícone Vetorial de Olho ABERTO
  const IconeOlhoAberto = () => (
    <svg className="w-4 h-4 text-slate-400 hover:text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
    </svg>
  );

  // Ícone Vetorial de Olho FECHADO / RISCADO (Figma Style)
  const IconeOlhoFechado = () => (
    <svg className="w-4 h-4 text-slate-400 hover:text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858-5.908a10.02 10.02 0 014.122-.963c4.478 0 8.268 2.943 9.542 7a9.97 9.97 0 01-2.503 3.996M15 12a3 3 0 11-6 0 3 3 0 016 0zm6 6L3 3" />
    </svg>
  );

  return (
    <Layout>
      <div className="space-y-5 font-sans">
        {/* CABEÇALHO */}
        <header className="flex justify-between items-center bg-white p-5 rounded-xl border border-slate-300 shadow-sm">
          <div>
            <h1 className="text-2xl font-black text-slate-900">Perfil do usuário</h1>
            <p className="text-xs font-semibold text-slate-500">
              Gerencie suas informações e preferências
            </p>
          </div>

          <div className="flex items-center gap-6">
            <div className="relative cursor-pointer">
              <div className="p-2 bg-slate-100 rounded-full text-slate-600 hover:bg-slate-200 transition-colors">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                </svg>
              </div>
              <span className="absolute -top-1 -right-1 bg-[#30a838] text-white text-[10px] font-black rounded-full w-4 h-4 flex items-center justify-center border-2 border-white">
                3
              </span>
            </div>

            <div
              onClick={() => navigate('/perfil-gestor')}
              className="flex items-center gap-3 border-l border-slate-200 pl-6 cursor-pointer hover:opacity-80 transition-opacity"
            >
              <div className="w-9 h-9 rounded-full bg-slate-200 overflow-hidden flex items-center justify-center text-slate-600 font-bold border border-slate-300">
                {fotoPerfil ? (
                  <img src={fotoPerfil} alt="Avatar" className="w-full h-full object-cover" />
                ) : (
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                )}
              </div>
              <div className="text-left">
                <p className="text-xs font-bold text-slate-900">{perfil.nome ?? perfil.email}</p>
                <p className="text-[11px] font-medium text-slate-500">{descreverPerfil(perfil)}</p>
              </div>
              <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </div>
          </div>
        </header>

        {/* FEEDBACK TOAST */}
        {feedback && (
          <div
            className={`p-3 rounded-xl font-bold text-xs flex items-center justify-between border-2 shadow-sm ${
              feedback.tipo === 'sucesso'
                ? 'bg-[#eaf6eb] border-[#30a838] text-[#25822b]'
                : 'bg-rose-50 border-rose-500 text-rose-700'
            }`}
          >
            <span>{feedback.texto}</span>
            <button onClick={() => setFeedback(null)} className="text-slate-500 hover:text-black">
              ✕
            </button>
          </div>
        )}

        {/* ESTRUTURA PRINCIPAL (GRID 2 COLUNAS DO FIGMA) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          
          {/* COLUNA ESQUERDA (7/12) */}
          <div className="lg:col-span-7 space-y-5">
            
            {/* CARD 1: INFORMAÇÕES PESSOAIS */}
            <div className="bg-white rounded-xl border border-slate-300 p-6 shadow-sm space-y-5">
              <h2 className="text-xs font-black text-slate-900">Informações pessoais</h2>

              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                {/* Avatar */}
                <div className="flex flex-col items-center gap-2">
                  <div className="w-24 h-24 rounded-full bg-[#cbd5e1] overflow-hidden flex items-center justify-center text-slate-600 border border-slate-300">
                    {fotoPerfil ? (
                      <img src={fotoPerfil} alt="Perfil" className="w-full h-full object-cover" />
                    ) : (
                      <svg className="w-12 h-12 text-slate-500" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z" clipRule="evenodd" />
                      </svg>
                    )}
                  </div>

                  <label className="border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-bold px-3 py-1.5 rounded-lg cursor-pointer flex items-center gap-1.5 transition-colors shadow-sm">
                    <svg className="w-3.5 h-3.5 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <span>Alterar foto</span>
                    <input type="file" accept="image/*" onChange={handleTrocarFoto} className="hidden" />
                  </label>
                </div>

                {/* Dados Pessoais */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-6 text-xs w-full pt-1">
                  <div>
                    <span className="block font-bold text-slate-700">Nome completo</span>
                    <span className="font-extrabold text-slate-900 text-sm">{nome}</span>
                  </div>

                  <div>
                    <span className="block font-bold text-slate-700">E-mail</span>
                    <span className="font-extrabold text-slate-900 text-sm">{email}</span>
                  </div>

                  <div>
                    <span className="block font-bold text-slate-700">Cargo/Função</span>
                    <span className="font-extrabold text-slate-900 text-sm">{cargo}</span>
                  </div>

                  <div>
                    <span className="block font-bold text-slate-700">Matrícula/ID</span>
                    <span className="font-extrabold text-slate-900 text-sm">{matricula}</span>
                  </div>

                  <div>
                    <span className="block font-bold text-slate-700">Setor</span>
                    <span className="font-extrabold text-slate-900 text-sm">{setor}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* CARD 2: SEGURANÇA DA CONTA (COM ÍCONES SVG DE OLHO DO FIGMA) */}
            <div className="bg-white rounded-xl border border-slate-300 p-6 shadow-sm space-y-4">
              <h2 className="text-xs font-black text-slate-900">Segurança da conta</h2>

              <form onSubmit={handleAlterarSenha} className="space-y-3.5">
                {/* Senha Atual */}
                <div>
                  <label className="block text-xs font-extrabold text-slate-800 mb-1">
                    Senha atual
                  </label>
                  <div className="relative">
                    <input
                      type={verSenhaAtual ? 'text' : 'password'}
                      placeholder="••••••••••••"
                      value={senhaAtual}
                      onChange={(e) => setSenhaAtual(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-xs text-slate-900 font-bold outline-none focus:ring-2 focus:ring-[#30a838] pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setVerSenhaAtual(!verSenhaAtual)}
                      className="absolute right-3 top-3"
                    >
                      {verSenhaAtual ? <IconeOlhoAberto /> : <IconeOlhoFechado />}
                    </button>
                  </div>
                </div>

                {/* Nova Senha */}
                <div>
                  <label className="block text-xs font-extrabold text-slate-800 mb-1">
                    Nova senha
                  </label>
                  <div className="relative">
                    <input
                      type={verNovaSenha ? 'text' : 'password'}
                      placeholder="••••••••••••"
                      value={novaSenha}
                      onChange={(e) => setNovaSenha(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-xs text-slate-900 font-bold outline-none focus:ring-2 focus:ring-[#30a838] pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setVerNovaSenha(!verNovaSenha)}
                      className="absolute right-3 top-3"
                    >
                      {verNovaSenha ? <IconeOlhoAberto /> : <IconeOlhoFechado />}
                    </button>
                  </div>
                </div>

                {/* Confirmar Nova Senha */}
                <div>
                  <label className="block text-xs font-extrabold text-slate-800 mb-1">
                    Confirmar nova senha
                  </label>
                  <div className="relative">
                    <input
                      type={verConfirmarSenha ? 'text' : 'password'}
                      placeholder="••••••••••••"
                      value={confirmarSenha}
                      onChange={(e) => setConfirmarSenha(e.target.value)}
                      className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-xs text-slate-900 font-bold outline-none focus:ring-2 focus:ring-[#30a838] pr-10"
                    />
                    <button
                      type="button"
                      onClick={() => setVerConfirmarSenha(!verConfirmarSenha)}
                      className="absolute right-3 top-3"
                    >
                      {verConfirmarSenha ? <IconeOlhoAberto /> : <IconeOlhoFechado />}
                    </button>
                  </div>
                </div>

                {/* Botão Alterar Senha Verde Figma */}
                <button
                  type="submit"
                  disabled={carregando}
                  className="w-full bg-[#30a838] hover:bg-[#25822b] text-white font-black text-xs py-3 rounded-lg transition-colors shadow-sm flex items-center justify-center gap-2 mt-2"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  <span>{carregando ? 'Alterando...' : 'Alterar senha'}</span>
                </button>
              </form>
            </div>

          </div>

          {/* COLUNA DIREITA (5/12) */}
          <div className="lg:col-span-5 space-y-5">
            
            {/* CARD 3: INFORMAÇÕES INSTITUCIONAIS (VETOR DE PRÉDIO DO FIGMA) */}
            <div className="bg-white rounded-xl border border-slate-300 p-6 shadow-sm space-y-4 text-center">
              <h2 className="text-xs font-black text-slate-900 text-left">Informações institucionais</h2>

              <div className="flex flex-col items-center space-y-2 py-2">
                {/* Ícone Governamental do Figma em Círculo Verde Suave */}
                <div className="w-16 h-16 rounded-full bg-[#eaf6eb] border border-[#a2e0a7] flex items-center justify-center text-[#30a838] mb-1">
                  <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M8 14v3m4-3v3m4-3v3M3 21h18M3 10h18M3 7l9-4 9 4M4 10v11m16-11v11" />
                  </svg>
                </div>

                <h3 className="font-black text-slate-900 text-sm">
                  Prefeitura Municipal de Exemplo
                </h3>
                <p className="font-extrabold text-slate-800 text-xs">
                  Secretaria Municipal de Saúde
                </p>
                <p className="text-xs text-slate-600 font-bold">
                  CNPJ: 12.345.678/0001-90
                </p>
                <p className="text-xs text-slate-600 font-semibold leading-relaxed">
                  Endereço: Rua das Flores, 123<br />
                  Centro, Exemplo - BA
                </p>
              </div>
            </div>

            {/* CARD 4: AÇÕES DA CONTA */}
            <div className="bg-white rounded-xl border border-slate-300 p-6 shadow-sm space-y-3">
              <h2 className="text-xs font-black text-slate-900">Ações da conta</h2>

              <div className="space-y-1 text-xs font-bold text-slate-800">
                <button
                  onClick={() => setModalEditarAberto(true)}
                  className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-50 transition-colors text-left"
                >
                  <svg className="w-4 h-4 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <span>Editar perfil</span>
                </button>

                <button
                  onClick={() => {
                    setFeedback({ tipo: 'sucesso', texto: 'Configurações de notificações atualizadas.' });
                    setTimeout(() => setFeedback(null), 3000);
                  }}
                  className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-50 transition-colors text-left"
                >
                  <svg className="w-4 h-4 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                  </svg>
                  <span>Configurações de notificações</span>
                </button>

                <button
                  onClick={() => {
                    setFeedback({ tipo: 'sucesso', texto: 'Privacidade e segurança revisadas.' });
                    setTimeout(() => setFeedback(null), 3000);
                  }}
                  className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-slate-50 transition-colors text-left"
                >
                  <svg className="w-4 h-4 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  <span>Privacidade e segurança</span>
                </button>

                <div className="pt-2 border-t border-slate-100">
                  <button
                    onClick={handleSair}
                    className="w-full flex items-center gap-3 p-2.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors text-left font-black"
                  >
                    <svg className="w-4 h-4 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                    <span>Sair do Sistema</span>
                  </button>
                </div>
              </div>
            </div>

            {/* CARD 5: SOBRE O SISTEMA */}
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

      {/* MODAL EDITAR PERFIL */}
      {modalEditarAberto && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-300 p-6 w-full max-w-md space-y-4 shadow-xl">
            <h3 className="text-base font-black text-slate-900">Editar Informações Pessoais</h3>

            <form onSubmit={handleSalvarPerfil} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Nome completo</label>
                <input
                  type="text"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2.5 font-bold outline-none focus:ring-2 focus:ring-[#30a838]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">E-mail</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2.5 font-bold outline-none focus:ring-2 focus:ring-[#30a838]"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Cargo/Função</label>
                <input
                  type="text"
                  value={cargo}
                  onChange={(e) => setCargo(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg p-2.5 font-bold outline-none focus:ring-2 focus:ring-[#30a838]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalEditarAberto(false)}
                  className="px-4 py-2 border border-slate-300 rounded-lg font-bold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#30a838] hover:bg-[#25822b] text-white font-black rounded-lg"
                >
                  Salvar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
};

export default Perfil_gestor;
