import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../Layout';
import { descreverPerfil, usePerfil } from '../RotaProtegida';
import { obterUrlApi } from '../services/apiConfig.ts';

export interface Postagem {
  id: string;
  protocolo?: string;
  titulo: string;
  resumo: string;
  conteudo: string;
  data: string;
  imagemUrl: string;
  tipo: 'protocolo' | 'geral';
  status: 'publicado' | 'rascunho' | 'agendado';
  categoriaProtocolo?: string;
  bairroProtocolo?: string;
}

export interface ProtocoloDetalhamento {
  numero: string;
  categoria: string;
  bairro: string;
}

export const Postagens_gestor: React.FC = () => {
  const navigate = useNavigate();
  const perfil = usePerfil();

  // Estados da Lista de Postagens (Esquerda)
  const [busca, setBusca] = useState('');
  const [ordenacao, setOrdenacao] = useState<'mais_recentes' | 'mais_antigos'>('mais_recentes');
  const [paginaAtual, setPaginaAtual] = useState(1);
  const [mostrarFiltros, setMostrarFiltros] = useState(false);
  const [filtroStatus, setFiltroStatus] = useState<string>('todos');

  // Base de dados de Mock
  const [postagens, setPostagens] = useState<Postagem[]>([
    {
      id: '1',
      protocolo: '#2024-1262',
      titulo: 'Asfaltamento da rua Pedro Álvares Cabral',
      resumo: 'O asfalto chegou na rua Pedro Álvares Cabral...',
      conteudo: 'Informamos a toda a comunidade que as obras de pavimentação asfáltica foram concluídas com sucesso na Rua Pedro Álvares Cabral.',
      data: '20/05/2024',
      imagemUrl: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?w=400&auto=format&fit=crop&q=60',
      tipo: 'protocolo',
      status: 'publicado',
      categoriaProtocolo: 'Infraestrutura',
      bairroProtocolo: 'Centro'
    },
    {
      id: '2',
      protocolo: '#2024-1241',
      titulo: 'Instalação de poste na Avenida Beija-Flor',
      resumo: 'Mais um poste adicionado na av. Beija-Flor...',
      conteudo: 'A equipe de iluminação pública finalizou a instalação de novas luminárias LED de alta eficiência.',
      data: '10/05/2024',
      imagemUrl: 'https://images.unsplash.com/photo-1509391365360-2e959784a276?w=400&auto=format&fit=crop&q=60',
      tipo: 'protocolo',
      status: 'publicado',
      categoriaProtocolo: 'Iluminação',
      bairroProtocolo: 'São Pedro'
    },
    {
      id: '3',
      protocolo: '#2024-1212',
      titulo: 'Revitalização da praça do Centro',
      resumo: 'A praça do centro foi revitalizada e agora está de...',
      conteudo: 'Nova iluminação, bancos reformados e paisagismo completo entregues para a população.',
      data: '01/05/2024',
      imagemUrl: 'https://images.unsplash.com/photo-1519331379826-f10be5486c6f?w=400&auto=format&fit=crop&q=60',
      tipo: 'protocolo',
      status: 'publicado',
      categoriaProtocolo: 'Lazer',
      bairroProtocolo: 'Centro'
    },
    {
      id: '4',
      protocolo: '#2024-1160',
      titulo: 'Contratação de novos professores para a rede básica...',
      resumo: 'Com a chegada de novos professores na rede...',
      conteudo: 'Secretaria de Educação homologa posse de novos educadores concursados.',
      data: '25/04/2024',
      imagemUrl: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=400&auto=format&fit=crop&q=60',
      tipo: 'protocolo',
      status: 'publicado',
      categoriaProtocolo: 'Educação',
      bairroProtocolo: 'Vila Nova'
    }
  ]);

  // Estados do Formulário (Direita - Exatamente igual ao Figma)
  const [postagemIdSelecionada, setPostagemIdSelecionada] = useState<string | null>(null);
  const [titulo, setTitulo] = useState('Árvore removida da Rua Central');
  const [tipoPostagem, setTipoPostagem] = useState<'protocolo' | 'geral'>('protocolo');
  const [numeroProtocolo, setNumeroProtocolo] = useState('20241260');
  const [protocoloEncontrado, setProtocoloEncontrado] = useState<ProtocoloDetalhamento | null>({
    numero: '#20241260',
    categoria: 'Infraestrutura',
    bairro: 'Centro'
  });

  const [resumo, setResumo] = useState('Árvore caída na Rua Central foi removida pela equipe da Prefeitura.');
  const [conteudo, setConteudo] = useState(
    'A Secretaria de Infraestrutura informa que a árvore que havia caído na Rua Central foi removida pela equipe responsável.\n\nA via encontra-se liberada para circulação.'
  );

  const [statusPostagem, setStatusPostagem] = useState<'agora' | 'agendar'>('agora');
  const [dataPublicacao, setDataPublicacao] = useState('2024-11-24T14:35');

  // Galeria de Fotos
  const [imagensUpload, setImagensUpload] = useState<string[]>([
    'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?w=300&auto=format&fit=crop&q=60',
    'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?w=300&auto=format&fit=crop&q=60',
    'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?w=300&auto=format&fit=crop&q=60'
  ]);

  const [mensagemFeedback, setMensagemFeedback] = useState<string | null>(null);

  // GET /api/postagens
  useEffect(() => {
    const fetchPostagens = async () => {
      try {
        const response = await fetch(obterUrlApi('/api/postagens'));
        if (response.ok) {
          const data = await response.json();
          if (Array.isArray(data) && data.length > 0) {
            setPostagens(data);
          }
        }
      } catch (error) {
        console.log('Utilizando mock de postagens.');
      }
    };
    fetchPostagens();
  }, []);

  // Ação ao clicar em um item da lista -> Carrega os dados no formulário da direita
  const handleSelecionarPostagem = (item: Postagem) => {
    setPostagemIdSelecionada(item.id);
    setTitulo(item.titulo);
    setResumo(item.resumo);
    setConteudo(item.conteudo);
    setTipoPostagem(item.tipo);

    if (item.protocolo) {
      const numLimpo = item.protocolo.replace('#', '');
      setNumeroProtocolo(numLimpo);
      setProtocoloEncontrado({
        numero: item.protocolo,
        categoria: item.categoriaProtocolo || 'Infraestrutura',
        bairro: item.bairroProtocolo || 'Centro'
      });
    } else {
      setNumeroProtocolo('');
      setProtocoloEncontrado(null);
    }

    if (item.imagemUrl) {
      setImagensUpload([item.imagemUrl]);
    }
  };

  // Funcionalidade: Buscar Protocolo
  const handleBuscarProtocolo = () => {
    if (!numeroProtocolo.trim()) {
      setMensagemFeedback('Digite o número do protocolo para buscar.');
      return;
    }
    setProtocoloEncontrado({
      numero: `#${numeroProtocolo.replace('#', '')}`,
      categoria: 'Infraestrutura',
      bairro: 'Centro'
    });
    setMensagemFeedback('Protocolo localizado e vinculado!');
    setTimeout(() => setMensagemFeedback(null), 3000);
  };

  // Funcionalidade: Limpar/Cancelar Formulário
  const handleLimparFormulario = () => {
    setPostagemIdSelecionada(null);
    setTitulo('');
    setTipoPostagem('protocolo');
    setNumeroProtocolo('');
    setProtocoloEncontrado(null);
    setResumo('');
    setConteudo('');
    setImagensUpload([]);
  };

  // Funcionalidade: Salvar Rascunho
  const handleSalvarRascunho = () => {
    if (!titulo.trim()) {
      alert('Preencha ao menos o título para salvar como rascunho.');
      return;
    }

    const rascunhoObj: Postagem = {
      id: postagemIdSelecionada || Date.now().toString(),
      protocolo: protocoloEncontrado ? protocoloEncontrado.numero : undefined,
      titulo,
      resumo: resumo || 'Sem resumo',
      conteudo,
      data: new Date().toLocaleDateString('pt-BR'),
      imagemUrl:
        imagensUpload[0] ||
        'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?w=400&auto=format&fit=crop&q=60',
      tipo: tipoPostagem,
      status: 'rascunho',
      categoriaProtocolo: protocoloEncontrado?.categoria,
      bairroProtocolo: protocoloEncontrado?.bairro
    };

    if (postagemIdSelecionada) {
      setPostagens((prev) => prev.map((p) => (p.id === postagemIdSelecionada ? rascunhoObj : p)));
    } else {
      setPostagens((prev) => [rascunhoObj, ...prev]);
    }

    setMensagemFeedback('Rascunho salvo com sucesso!');
    setTimeout(() => setMensagemFeedback(null), 3000);
  };

  // Funcionalidade: Publicar Postagem
  const handlePublicarPostagem = () => {
    if (!titulo.trim()) {
      alert('Por favor, informe o título da postagem.');
      return;
    }

    const novaPostagem: Postagem = {
      id: postagemIdSelecionada || Date.now().toString(),
      protocolo: protocoloEncontrado ? protocoloEncontrado.numero : undefined,
      titulo,
      resumo,
      conteudo,
      data: new Date().toLocaleDateString('pt-BR'),
      imagemUrl:
        imagensUpload[0] ||
        'https://images.unsplash.com/photo-1542601906990-b4d3fb778b09?w=400&auto=format&fit=crop&q=60',
      tipo: tipoPostagem,
      status: 'publicado',
      categoriaProtocolo: protocoloEncontrado?.categoria,
      bairroProtocolo: protocoloEncontrado?.bairro
    };

    if (postagemIdSelecionada) {
      setPostagens((prev) => prev.map((p) => (p.id === postagemIdSelecionada ? novaPostagem : p)));
    } else {
      setPostagens((prev) => [novaPostagem, ...prev]);
    }

    setMensagemFeedback('Postagem publicada com sucesso!');
    setTimeout(() => setMensagemFeedback(null), 3000);
  };

  // Upload simulado
  const handleSimularUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const newUrl = URL.createObjectURL(file);
      if (imagensUpload.length < 10) {
        setImagensUpload((prev) => [...prev, newUrl]);
      }
    }
  };

  const handleRemoverImagem = (index: number) => {
    setImagensUpload((prev) => prev.filter((_, i) => i !== index));
  };

  // Filtragem da lista
  const postagensFiltradas = postagens.filter((p) => {
    const matchBusca =
      p.titulo.toLowerCase().includes(busca.toLowerCase()) ||
      p.resumo.toLowerCase().includes(busca.toLowerCase()) ||
      (p.protocolo && p.protocolo.toLowerCase().includes(busca.toLowerCase()));

    const matchStatus = filtroStatus === 'todos' || p.status === filtroStatus;

    return matchBusca && matchStatus;
  });

  return (
    <Layout>
      <div className="space-y-5 font-sans">
        {/* CABEÇALHO DA PÁGINA */}
        <header className="flex justify-between items-center bg-white p-5 rounded-xl border border-slate-300 shadow-sm">
          <div>
            <h1 className="text-2xl font-black text-slate-900">Postagens</h1>
            <p className="text-xs font-semibold text-slate-500">
              Crie uma nova postagem para compartilhar com a população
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
              <div className="w-9 h-9 rounded-full bg-slate-200 flex items-center justify-center text-slate-600 font-bold">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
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
        {mensagemFeedback && (
          <div className="bg-[#eaf6eb] border-2 border-[#30a838] text-[#25822b] p-3 rounded-xl font-bold text-xs flex items-center justify-between shadow-sm">
            <span>{mensagemFeedback}</span>
            <button onClick={() => setMensagemFeedback(null)} className="text-slate-500 hover:text-black">
              ✕
            </button>
          </div>
        )}

        {/* ESTRUTURA PRINCIPAL (GRID 2 COLUNAS DO FIGMA) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* COLUNA ESQUERDA: LISTA DE POSTAGENS (5/12) */}
          <div className="lg:col-span-5 space-y-3">
            {/* Botão + Nova Postagem */}
            <button
              onClick={handleLimparFormulario}
              className="w-full bg-[#30a838] hover:bg-[#25822b] text-white font-black text-sm py-3 rounded-xl transition-colors shadow-sm flex items-center justify-center gap-2"
            >
              <span>+ Nova postagem</span>
            </button>

            {/* Pesquisa e Botão Filtros */}
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <input
                  type="text"
                  placeholder="Buscar postagem..."
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-xl px-4 py-2 text-xs text-slate-900 placeholder-slate-400 outline-none focus:ring-2 focus:ring-[#30a838] pr-9 font-bold"
                />
                <svg className="w-4 h-4 text-slate-500 absolute right-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>

              <button
                onClick={() => setMostrarFiltros(!mostrarFiltros)}
                className="bg-white border border-slate-300 hover:bg-slate-50 text-slate-900 px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors shadow-sm"
              >
                <svg className="w-4 h-4 text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
                </svg>
                <span>Filtros</span>
              </button>
            </div>

            {/* Painel Expansível do Botão Filtros */}
            {mostrarFiltros && (
              <div className="bg-white p-3 rounded-xl border border-slate-300 shadow-sm space-y-2 text-xs">
                <label className="block text-slate-800 font-bold">Filtrar por Status:</label>
                <select
                  value={filtroStatus}
                  onChange={(e) => setFiltroStatus(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-800 font-bold outline-none"
                >
                  <option value="todos">Todos os status</option>
                  <option value="publicado">Publicados</option>
                  <option value="rascunho">Rascunhos</option>
                  <option value="agendado">Agendados</option>
                </select>
              </div>
            )}

            {/* Contador e Ordenação */}
            <div className="flex items-center justify-between text-xs text-slate-700 font-bold px-1">
              <span>Total de {postagensFiltradas.length} postagens</span>
              <div className="flex items-center gap-1">
                <span className="text-slate-500 font-medium">Ordenar por:</span>
                <select
                  value={ordenacao}
                  onChange={(e) => setOrdenacao(e.target.value as any)}
                  className="bg-transparent font-black text-slate-900 outline-none cursor-pointer"
                >
                  <option value="mais_recentes">Mais recentes</option>
                  <option value="mais_antigos">Mais antigos</option>
                </select>
              </div>
            </div>

            {/* Lista de Cards da Esquerda */}
            <div className="space-y-3 max-h-[780px] overflow-y-auto pr-1">
              {postagensFiltradas.map((item) => {
                const isSelected = postagemIdSelecionada === item.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => handleSelecionarPostagem(item)}
                    className={`p-3 rounded-xl border transition-all cursor-pointer flex gap-3.5 shadow-sm ${
                      isSelected
                        ? 'bg-[#f0fbf2] border-2 border-[#30a838]'
                        : 'bg-white border-slate-300 hover:border-slate-400'
                    }`}
                  >
                    <img
                      src={item.imagemUrl}
                      alt={item.titulo}
                      className="w-28 h-24 object-cover rounded-lg flex-shrink-0 border border-slate-200"
                    />
                    <div className="flex-1 flex flex-col justify-between min-w-0">
                      <div>
                        <div className="flex justify-between items-center mb-1">
                          {item.protocolo ? (
                            <span className="font-extrabold text-[#30a838] text-xs">
                              {item.protocolo}
                            </span>
                          ) : (
                            <span className="text-[10px] uppercase font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                              {item.status}
                            </span>
                          )}
                          <span className="text-[10px] text-slate-400 font-semibold ml-auto flex items-center gap-1">
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                            {item.data}
                          </span>
                        </div>
                        <h4 className="font-black text-slate-900 text-xs leading-snug">
                          Titulo:
                        </h4>
                        <p className="font-extrabold text-slate-800 text-xs line-clamp-1 leading-snug mb-1">
                          {item.titulo}
                        </p>
                      </div>

                      <div>
                        <span className="font-black text-slate-900 text-[11px]">Descrição:</span>
                        <p className="text-[11px] text-slate-600 line-clamp-2 leading-tight font-medium">
                          {item.resumo}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Paginação */}
            <div className="flex items-center justify-center gap-1 pt-1">
              <button
                onClick={() => setPaginaAtual((p) => Math.max(p - 1, 1))}
                className="w-7 h-7 flex items-center justify-center border border-slate-300 rounded text-xs text-slate-700 hover:bg-slate-50 font-bold"
              >
                &lt;
              </button>
              {[1, 2, 3, 4, 5].map((num) => (
                <button
                  key={num}
                  onClick={() => setPaginaAtual(num)}
                  className={`w-7 h-7 flex items-center justify-center rounded text-xs font-black ${
                    paginaAtual === num
                      ? 'bg-[#30a838] text-white'
                      : 'border border-slate-300 text-slate-800 hover:bg-slate-50'
                  }`}
                >
                  {num}
                </button>
              ))}
              <button
                onClick={() => setPaginaAtual((p) => Math.min(p + 1, 5))}
                className="w-7 h-7 flex items-center justify-center border border-slate-300 rounded text-xs text-slate-700 hover:bg-slate-50 font-bold"
              >
                &gt;
              </button>
            </div>
          </div>

          {/* COLUNA DIREITA: FORMULÁRIO "NOVA POSTAGEM" (7/12) */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-300 p-6 shadow-sm space-y-6">
            <h2 className="text-xl font-black text-slate-900 text-center tracking-tight">
              Nova Postagem
            </h2>

            {/* SEÇÃO 1: INFORMAÇÕES DA POSTAGEM */}
            <div className="space-y-4">
              <h3 className="font-extrabold text-xs text-slate-900">Informações da postagem</h3>

              {/* Título */}
              <div>
                <label className="block text-xs font-extrabold text-slate-800 mb-1">
                  Título da postagem
                </label>
                <input
                  type="text"
                  maxLength={150}
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-xs text-slate-900 font-bold outline-none focus:ring-2 focus:ring-[#30a838]"
                />
                <span className="block text-right text-[10px] text-slate-400 font-bold mt-0.5">
                  {titulo.length}/150
                </span>
              </div>

              {/* Tipo de Postagem */}
              <div>
                <label className="block text-xs font-extrabold text-slate-800 mb-1.5">
                  Tipo de postagem
                </label>
                <div className="flex items-center gap-6 text-xs text-slate-800 font-bold">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="tipo"
                      checked={tipoPostagem === 'protocolo'}
                      onChange={() => setTipoPostagem('protocolo')}
                      className="accent-[#30a838] w-4 h-4 cursor-pointer"
                    />
                    <span>Relacionado a protocolo</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="tipo"
                      checked={tipoPostagem === 'geral'}
                      onChange={() => setTipoPostagem('geral')}
                      className="accent-[#30a838] w-4 h-4 cursor-pointer"
                    />
                    <span>Publicação geral</span>
                  </label>
                </div>
              </div>

              {/* Busca de Protocolo */}
              {tipoPostagem === 'protocolo' && (
                <div className="space-y-2">
                  <label className="block text-xs font-extrabold text-slate-800">
                    Tipo de postagem
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="20241260"
                      value={numeroProtocolo}
                      onChange={(e) => setNumeroProtocolo(e.target.value)}
                      className="flex-1 bg-white border border-slate-300 rounded-lg p-2 text-xs text-slate-900 font-bold outline-none focus:ring-2 focus:ring-[#30a838]"
                    />
                    <button
                      type="button"
                      onClick={handleBuscarProtocolo}
                      className="border border-slate-400 hover:bg-slate-50 text-slate-900 px-4 py-2 rounded-lg text-xs font-extrabold transition-colors shadow-sm"
                    >
                      Buscar protocolo
                    </button>
                  </div>

                  {/* Card do Protocolo Encontrado (Figma Exact) */}
                  {protocoloEncontrado && (
                    <div className="bg-[#eaf6eb] border border-[#a2e0a7] rounded-lg p-3 flex justify-between items-center text-xs">
                      <div>
                        <span className="block text-[10px] text-slate-600 font-bold">Protocolo</span>
                        <span className="font-black text-[#2e9d36]">
                          {protocoloEncontrado.numero}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-600 font-bold">Categoria</span>
                        <span className="font-extrabold text-slate-900">
                          {protocoloEncontrado.categoria}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-slate-600 font-bold">Bairro</span>
                        <span className="font-extrabold text-slate-900">
                          {protocoloEncontrado.bairro}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Resumo */}
              <div>
                <label className="block text-xs font-extrabold text-slate-800 mb-1">Resumo</label>
                <input
                  type="text"
                  maxLength={200}
                  value={resumo}
                  onChange={(e) => setResumo(e.target.value)}
                  className="w-full bg-white border border-slate-300 rounded-lg p-2.5 text-xs text-slate-900 font-bold outline-none focus:ring-2 focus:ring-[#30a838]"
                />
                <span className="block text-right text-[10px] text-slate-400 font-bold mt-0.5">
                  {resumo.length}/200
                </span>
              </div>

              {/* Conteúdo da Postagem com Barra Editor Formatador */}
              <div>
                <label className="block text-xs font-extrabold text-slate-800 mb-1">
                  Conteúdo da postagem
                </label>
                <div className="border border-slate-300 rounded-lg overflow-hidden">
                  <div className="bg-slate-100 p-2 border-b border-slate-300 flex flex-wrap items-center gap-3 text-xs text-slate-700 font-bold">
                    <select className="bg-transparent outline-none cursor-pointer text-xs font-bold">
                      <option>Normal</option>
                      <option>Título 1</option>
                      <option>Título 2</option>
                    </select>
                    <span className="text-slate-300">|</span>
                    <button type="button" className="hover:text-black font-black">B</button>
                    <button type="button" className="hover:text-black italic">I</button>
                    <button type="button" className="hover:text-black underline">U</button>
                    <span className="text-slate-300">|</span>
                    <button type="button" className="hover:text-black">≡</button>
                    <button type="button" className="hover:text-black">≣</button>
                    <button type="button" className="hover:text-black">≡</button>
                    <button type="button" className="hover:text-black">🔗</button>
                  </div>
                  <textarea
                    rows={4}
                    value={conteudo}
                    onChange={(e) => setConteudo(e.target.value)}
                    className="w-full p-3 text-xs text-slate-900 font-semibold outline-none resize-none"
                  />
                </div>
              </div>
            </div>

            {/* SEÇÃO 2: CONFIGURAÇÕES */}
            <div className="space-y-3 pt-2">
              <h3 className="font-extrabold text-xs text-slate-900">Configurações</h3>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <label className="block text-xs font-extrabold text-slate-800 mb-1">
                    Status da postagem
                  </label>
                  <div className="flex items-center gap-4 text-xs font-bold text-slate-800">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="statusPostagem"
                        checked={statusPostagem === 'agora'}
                        onChange={() => setStatusPostagem('agora')}
                        className="accent-[#30a838] w-4 h-4 cursor-pointer"
                      />
                      <span>Publicar agora</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="radio"
                        name="statusPostagem"
                        checked={statusPostagem === 'agendar'}
                        onChange={() => setStatusPostagem('agendar')}
                        className="accent-[#30a838] w-4 h-4 cursor-pointer"
                      />
                      <span>Agendar</span>
                    </label>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-800 mb-1">
                    Data de publicação
                  </label>
                  <input
                    type="datetime-local"
                    value={dataPublicacao}
                    onChange={(e) => setDataPublicacao(e.target.value)}
                    className="bg-white border border-slate-300 rounded-lg p-2 text-xs text-slate-900 font-bold outline-none focus:ring-2 focus:ring-[#30a838] cursor-pointer"
                  />
                </div>
              </div>
            </div>

            {/* SEÇÃO 3: FOTOS DA POSTAGEM */}
            <div className="space-y-3 pt-2">
              <div className="flex justify-between items-center">
                <h3 className="font-extrabold text-xs text-slate-900">Fotos da postagem</h3>
                <span className="text-[10px] text-slate-500 font-bold">
                  Máximo de 10 imagens (JPG, JPEG ou PNG)
                </span>
              </div>

              {/* Área Dropzone de Upload */}
              <label className="border-2 border-dashed border-[#a2e0a7] bg-[#eaf6eb] hover:bg-[#e1f3e3] p-6 rounded-xl flex flex-col items-center justify-center cursor-pointer transition-colors">
                <input type="file" accept="image/*" onChange={handleSimularUpload} className="hidden" />
                <svg className="w-8 h-8 text-[#30a838] mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
                <span className="text-xs font-black text-[#2e9d36]">
                  Arraste imagens aqui ou clique para enviar
                </span>
                <span className="text-[10px] text-slate-500 font-bold mt-1">
                  {imagensUpload.length} de 10 imagens selecionadas
                </span>
              </label>

              {/* Grid de Imagens com Botão Olho e Lixeira (Igual ao Figma) */}
              {imagensUpload.length > 0 && (
                <div className="space-y-2">
                  <h4 className="text-xs font-extrabold text-slate-800">
                    Imagens adicionadas ({imagensUpload.length}/10)
                  </h4>
                  <div className="grid grid-cols-3 gap-3">
                    {imagensUpload.map((img, index) => (
                      <div
                        key={index}
                        className="border border-slate-300 rounded-lg p-2 bg-white flex flex-col justify-between space-y-2 shadow-sm"
                      >
                        <img
                          src={img}
                          alt="Foto da postagem"
                          className="w-full h-28 object-cover rounded-md"
                        />
                        <div className="flex justify-center gap-2">
                          <button
                            type="button"
                            className="p-1.5 border border-slate-300 rounded hover:bg-slate-50 text-slate-700"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoverImagem(index)}
                            className="p-1.5 border border-slate-300 rounded hover:bg-rose-50 text-rose-600"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                              <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* SEÇÃO 4: DICAS (Figma Exact) */}
            <div className="bg-[#e0f2fe] border border-[#93c5fd] rounded-xl p-4 flex gap-3.5 items-start">
              <div className="w-8 h-8 rounded-full bg-[#0284c7] text-white font-black flex items-center justify-center flex-shrink-0 text-sm">
                i
              </div>
              <div className="text-xs text-slate-800 space-y-1 font-bold">
                <p>• Use um título claro e objetivo para sua postagem.</p>
                <p>• Descreva com detalhes as informações mais importantes.</p>
                <p>• Adicione fotos para ilustrar melhor sua mensagem.</p>
              </div>
            </div>

            {/* BOTÕES DE AÇÃO INFERIORES */}
            <div className="pt-2 flex items-center justify-end gap-3 text-xs">
              <button
                type="button"
                onClick={handleLimparFormulario}
                className="border border-slate-400 hover:bg-slate-50 text-slate-900 font-extrabold px-5 py-2.5 rounded-lg transition-colors shadow-sm"
              >
                Cancelar
              </button>

              <button
                type="button"
                onClick={handleSalvarRascunho}
                className="border border-slate-400 hover:bg-slate-50 text-slate-900 font-extrabold px-5 py-2.5 rounded-lg transition-colors shadow-sm flex items-center gap-2"
              >
                <svg className="w-4 h-4 text-slate-700" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" />
                </svg>
                <span>Salvar rascunho</span>
              </button>

              <button
                type="button"
                onClick={handlePublicarPostagem}
                className="bg-[#30a838] hover:bg-[#25822b] text-white font-black px-6 py-2.5 rounded-lg transition-colors shadow-sm flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                <span>Publicar postagem</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Postagens_gestor;