import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layout } from '../Layout';
import { apiFetch } from '../services/sessao';
import { descreverPerfil, usePerfil } from '../RotaProtegida';

// Formato devolvido por GET /api/admin/postagens.
interface Postagem {
  id: string;
  titulo: string;
  conteudo: string;
  protocolo: string | null;
  data_publicacao: string;
  autor_nome: string;
  fotoUrl: string | null;
}

// Campos usados de GET /api/admin/demandas?status=CONCLUIDA (a secretaria só recebe as do setor dela).
interface DemandaConcluida {
  id: string;
  protocolo: string;
  descricao: string;
  setor: string | null;
}

const encurtar = (texto: string, max = 60) => (texto.length > max ? `${texto.slice(0, max).trimEnd()}…` : texto);

const LIMITE_TITULO = 150;
const LIMITE_CONTEUDO = 5000;
const formatarData = (iso: string) => {
  const d = new Date(iso);
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('pt-BR');
};

export const Postagens_gestor: React.FC = () => {
  const navigate = useNavigate();
  const perfil = usePerfil();

  // Lista (esquerda)
  const [postagens, setPostagens] = useState<Postagem[]>([]);
  const [proximo, setProximo] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(false);
  const [erro, setErro] = useState('');
  const [busca, setBusca] = useState('');

  // Formulário (direita)
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [titulo, setTitulo] = useState('');
  const [protocolo, setProtocolo] = useState('');
  const [conteudo, setConteudo] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<{ tipo: 'ok' | 'erro'; texto: string } | null>(null);
  // Foto: undefined = não mexeu (mantém a atual), null = remover, texto = caminho da foto nova.
  const [fotoNova, setFotoNova] = useState<string | null | undefined>(undefined);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const [enviandoFoto, setEnviandoFoto] = useState(false);

  // Número da busca mais recente: resposta de busca antiga é descartada.
  const ultimaBusca = useRef(0);

  const carregar = async (cursor: string | null) => {
    const minha = ++ultimaBusca.current;
    setCarregando(true);
    setErro('');
    try {
      const q = new URLSearchParams({ limite: '20' });
      if (cursor) q.set('ultimoId', cursor);
      const r = await apiFetch(`/api/admin/postagens?${q}`);
      const c = await r.json().catch(() => null);
      if (minha !== ultimaBusca.current) return;
      if (!r.ok || !Array.isArray(c?.dados)) throw new Error(c?.erro ?? 'Não foi possível carregar as postagens.');
      setPostagens((lista) => (cursor ? [...lista, ...c.dados] : c.dados));
      setProximo(c.proximoUltimoId ?? null);
    } catch (e) {
      if (minha === ultimaBusca.current) setErro(e instanceof Error ? e.message : 'Não foi possível carregar as postagens.');
    } finally {
      if (minha === ultimaBusca.current) setCarregando(false);
    }
  };

  useEffect(() => {
    // Buscar ao abrir a tela é o uso previsto de um efeito.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    carregar(null);
  }, []);

  // Demandas concluídas para a lista "Demanda relacionada".
  const [concluidas, setConcluidas] = useState<DemandaConcluida[] | null>(null);
  const [erroConcluidas, setErroConcluidas] = useState('');
  useEffect(() => {
    // shortcut: só as 50 concluídas mais recentes; trocar por busca no servidor quando houver mais que isso.
    apiFetch('/api/admin/demandas?status=CONCLUIDA&limite=50')
      .then(async (r) => {
        const c = await r.json().catch(() => null);
        if (!r.ok || !Array.isArray(c?.dados)) throw new Error(c?.erro);
        setConcluidas(c.dados);
      })
      .catch(() => {
        setConcluidas([]);
        setErroConcluidas('Não foi possível carregar as demandas concluídas. Você ainda pode publicar um aviso geral.');
      });
  }, []);

  const limpar = () => {
    setEditandoId(null);
    setTitulo('');
    setProtocolo('');
    setConteudo('');
    setFotoPreview(null);
    setFotoNova(undefined);
    setMensagem(null);
  };

  const editar = (p: Postagem) => {
    if (salvando || enviandoFoto) return; // trocar durante o envio apagaria o formulário da nova postagem
    setEditandoId(p.id);
    setTitulo(p.titulo);
    setProtocolo(p.protocolo ?? '');
    setConteudo(p.conteudo);
    setFotoPreview(p.fotoUrl ?? null);
    setFotoNova(undefined);
    setMensagem(null);
  };

  // Envia a foto na hora da escolha; o caminho devolvido vai junto ao salvar a postagem.
  const escolherFoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const arquivo = e.target.files?.[0];
    e.target.value = ''; // permite escolher o mesmo arquivo de novo
    if (!arquivo) return;
    setEnviandoFoto(true);
    setMensagem(null);
    try {
      const form = new FormData();
      form.append('foto', arquivo);
      const r = await apiFetch('/api/admin/postagens/foto', { method: 'POST', body: form });
      const c = await r.json().catch(() => null);
      if (!r.ok || typeof c?.foto !== 'string') throw new Error(c?.erro ?? 'Não foi possível enviar a foto.');
      setFotoNova(c.foto);
      setFotoPreview(c.previewUrl ?? null);
    } catch (erro) {
      setMensagem({ tipo: 'erro', texto: erro instanceof Error ? erro.message : 'Não foi possível enviar a foto.' });
    } finally {
      setEnviandoFoto(false);
    }
  };

  const removerFoto = () => {
    setFotoPreview(null);
    setFotoNova(null);
  };

  const salvar = async () => {
    if (!titulo.trim() || !conteudo.trim()) {
      setMensagem({ tipo: 'erro', texto: 'Preencha o título e o conteúdo.' });
      return;
    }
    const acao = editandoId ? 'salvar as alterações desta postagem' : 'publicar esta postagem para todos os cidadãos';
    if (!window.confirm(`Deseja ${acao}?`)) return;
    setSalvando(true);
    setMensagem(null);
    try {
      const r = await apiFetch(editandoId ? `/api/admin/postagens/${editandoId}` : '/api/admin/postagens', {
        method: editandoId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          titulo: titulo.trim(),
          conteudo: conteudo.trim(),
          protocolo: protocolo.trim() || null,
          // undefined some do JSON: a foto atual é mantida.
          foto: fotoNova,
        }),
      });
      const c = await r.json().catch(() => null);
      if (!r.ok) throw new Error(c?.erro ?? 'Não foi possível salvar a postagem.');
      limpar();
      setMensagem({ tipo: 'ok', texto: editandoId ? 'Postagem atualizada.' : 'Postagem publicada.' });
      carregar(null);
    } catch (e) {
      setMensagem({ tipo: 'erro', texto: e instanceof Error ? e.message : 'Não foi possível salvar a postagem.' });
    } finally {
      setSalvando(false);
    }
  };

  // Postagem antiga ligada a demanda que não está (ou não está mais) concluída: mantém a opção visível.
  const vinculadaForaDaLista = !!protocolo && !concluidas?.some((d) => d.protocolo === protocolo);
  const demandaEscolhida = concluidas?.find((d) => d.protocolo === protocolo) ?? null;

  const termo = busca.trim().toLowerCase();
  const filtradas = postagens.filter(
    (p) => !termo || [p.titulo, p.conteudo, p.protocolo ?? ''].some((t) => t.toLowerCase().includes(termo))
  );

  const campo =
    'w-full bg-white border border-slate-300 rounded-lg p-2.5 text-xs text-slate-900 font-bold outline-none focus:ring-2 focus:ring-[#30a838]';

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

        {/* AVISO DE SUCESSO / ERRO */}
        {mensagem && (
          <div
            role={mensagem.tipo === 'erro' ? 'alert' : 'status'}
            className={`p-3 rounded-xl font-bold text-xs flex items-center justify-between shadow-sm border-2 ${
              mensagem.tipo === 'erro'
                ? 'bg-rose-50 border-rose-300 text-rose-700'
                : 'bg-[#eaf6eb] border-[#30a838] text-[#25822b]'
            }`}
          >
            <span>{mensagem.texto}</span>
            <button onClick={() => setMensagem(null)} aria-label="Fechar aviso" className="text-slate-500 hover:text-black">
              ✕
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* COLUNA ESQUERDA: LISTA DE POSTAGENS */}
          <div className="lg:col-span-5 space-y-3">
            <button
              onClick={limpar}
              className="w-full bg-[#30a838] hover:bg-[#25822b] text-white font-black text-sm py-3 rounded-xl transition-colors shadow-sm flex items-center justify-center gap-2"
            >
              <span>+ Nova postagem</span>
            </button>

            <div className="relative">
              <input
                type="text"
                aria-label="Buscar postagem"
                placeholder="Buscar por título, conteúdo ou protocolo..."
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-xl px-4 py-2 text-xs text-slate-900 placeholder-slate-400 outline-none focus:ring-2 focus:ring-[#30a838] pr-9 font-bold"
              />
              <svg className="w-4 h-4 text-slate-500 absolute right-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>

            <div className="text-xs text-slate-700 font-bold px-1">
              Exibindo: <strong className="text-slate-900">{filtradas.length}</strong>
            </div>

            <div className="space-y-3 max-h-[780px] overflow-y-auto pr-1">
              {filtradas.map((item) => {
                const isSelected = editandoId === item.id;
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    onClick={() => editar(item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        editar(item);
                      }
                    }}
                    className={`p-3 rounded-xl border transition-all cursor-pointer shadow-sm focus:outline-none focus:ring-2 focus:ring-[#30a838] ${
                      isSelected ? 'bg-[#f0fbf2] border-2 border-[#30a838]' : 'bg-white border-slate-300 hover:border-slate-400'
                    }`}
                  >
                    {item.fotoUrl && (
                      <img src={item.fotoUrl} alt="" loading="lazy" className="w-full h-24 object-cover rounded-lg mb-2 border border-slate-200" />
                    )}
                    <div className="flex justify-between items-center mb-1">
                      {item.protocolo ? (
                        <span className="font-extrabold text-[#30a838] text-xs">{item.protocolo}</span>
                      ) : (
                        <span className="text-[10px] uppercase font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded">
                          Aviso geral
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400 font-semibold flex items-center gap-1">
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        {formatarData(item.data_publicacao)}
                      </span>
                    </div>
                    <p className="font-black text-slate-900 text-xs line-clamp-1 leading-snug mb-1">{item.titulo}</p>
                    <p className="text-[11px] text-slate-600 line-clamp-2 leading-tight font-medium">{item.conteudo}</p>
                  </div>
                );
              })}

              {carregando && <p role="status" className="text-center text-xs text-slate-500 font-medium py-4">Carregando postagens...</p>}
              {!carregando && !erro && filtradas.length === 0 && (
                <p className="text-center text-xs text-slate-500 font-medium py-4">Nenhuma postagem encontrada.</p>
              )}
              {erro && (
                <div role="alert" className="text-center text-xs text-rose-700 font-bold py-4 space-y-1">
                  <p>{erro}</p>
                  <button onClick={() => carregar(postagens.length ? proximo : null)} className="underline">
                    Tentar novamente
                  </button>
                </div>
              )}
            </div>

            {proximo && !carregando && !erro && (
              <button
                onClick={() => carregar(proximo)}
                className="w-full border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 font-bold text-xs py-2 rounded-xl"
              >
                Carregar mais
              </button>
            )}
          </div>

          {/* COLUNA DIREITA: FORMULÁRIO */}
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-300 p-6 shadow-sm space-y-6">
            <h2 className="text-xl font-black text-slate-900 text-center tracking-tight">
              {editandoId ? 'Editar postagem' : 'Nova postagem'}
            </h2>

            <div className="space-y-4">
              <h3 className="font-extrabold text-xs text-slate-900">Informações da postagem</h3>

              <div>
                <label htmlFor="post-titulo" className="block text-xs font-extrabold text-slate-800 mb-1">
                  Título da postagem
                </label>
                <input
                  id="post-titulo"
                  type="text"
                  maxLength={LIMITE_TITULO}
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  className={campo}
                />
                <span className="block text-right text-[10px] text-slate-400 font-bold mt-0.5">
                  {titulo.length}/{LIMITE_TITULO}
                </span>
              </div>

              <div>
                <label htmlFor="post-protocolo" className="block text-xs font-extrabold text-slate-800 mb-1">
                  Demanda relacionada (opcional)
                </label>
                <select
                  id="post-protocolo"
                  aria-describedby="post-protocolo-dica"
                  value={protocolo}
                  onChange={(e) => setProtocolo(e.target.value)}
                  disabled={concluidas === null}
                  className={`${campo} cursor-pointer disabled:opacity-60`}
                >
                  <option value="">Nenhuma: aviso geral para todos os cidadãos</option>
                  {vinculadaForaDaLista && <option value={protocolo}>{protocolo} (já vinculada a esta postagem)</option>}
                  {(concluidas ?? []).map((d) => (
                    <option key={d.id} value={d.protocolo}>
                      {d.protocolo} · {encurtar(d.descricao ?? '')}{d.setor ? ` (${d.setor})` : ''}
                    </option>
                  ))}
                </select>
                <span id="post-protocolo-dica" className="block text-[10px] text-slate-500 font-bold mt-0.5">
                  {concluidas === null
                    ? 'Carregando as demandas concluídas...'
                    : erroConcluidas ||
                      (concluidas.length
                        ? 'Só aparecem demandas concluídas: vincule para o cidadão ver a solução do pedido dele.'
                        : 'Ainda não há demandas concluídas. Publique como aviso geral.')}
                </span>

                {demandaEscolhida && (
                  <div className="mt-2 bg-[#eaf6eb] border border-[#a2e0a7] rounded-lg p-3 text-xs space-y-1">
                    <div className="flex flex-wrap gap-x-6 gap-y-1">
                      <span><span className="text-slate-600 font-bold">Protocolo </span><strong className="text-[#2e9d36]">{demandaEscolhida.protocolo}</strong></span>
                      <span><span className="text-slate-600 font-bold">Setor </span><strong className="text-slate-900">{demandaEscolhida.setor ?? 'Sem setor'}</strong></span>
                      <span className="text-emerald-700 font-black">✓ Concluída</span>
                    </div>
                    <p className="text-slate-700 font-medium line-clamp-3">{demandaEscolhida.descricao}</p>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="post-conteudo" className="block text-xs font-extrabold text-slate-800 mb-1">
                  Conteúdo da postagem
                </label>
                <textarea
                  id="post-conteudo"
                  rows={8}
                  maxLength={LIMITE_CONTEUDO}
                  value={conteudo}
                  onChange={(e) => setConteudo(e.target.value)}
                  className={`${campo} resize-y font-semibold`}
                />
                <span className="block text-right text-[10px] text-slate-400 font-bold mt-0.5">
                  {conteudo.length}/{LIMITE_CONTEUDO}
                </span>
              </div>
            </div>

            {/* FOTO */}
            <div className="space-y-2">
              <span id="post-foto-rotulo" className="block text-xs font-extrabold text-slate-800">Foto (opcional)</span>
              {fotoPreview ? (
                <div className="space-y-2">
                  <img src={fotoPreview} alt="Prévia da foto da postagem" className="w-full max-h-64 object-cover rounded-lg border border-slate-300" />
                  <div className="flex gap-2">
                    <label className="border border-slate-400 hover:bg-slate-50 text-slate-900 font-extrabold text-xs px-4 py-2 rounded-lg cursor-pointer">
                      Trocar foto
                      <input type="file" accept="image/jpeg,image/png,image/webp" onChange={escolherFoto} disabled={enviandoFoto || salvando} className="sr-only" />
                    </label>
                    <button
                      type="button"
                      onClick={removerFoto}
                      disabled={enviandoFoto || salvando}
                      className="border border-rose-300 text-rose-600 hover:bg-rose-50 font-extrabold text-xs px-4 py-2 rounded-lg disabled:opacity-50"
                    >
                      Remover foto
                    </button>
                  </div>
                </div>
              ) : (
                <label className="border-2 border-dashed border-[#a2e0a7] bg-[#eaf6eb] hover:bg-[#e1f3e3] p-5 rounded-xl flex flex-col items-center justify-center cursor-pointer transition-colors text-center">
                  <span className="text-xs font-black text-[#2e9d36]">{enviandoFoto ? 'Enviando foto...' : 'Escolher foto'}</span>
                  <span className="text-[10px] text-slate-500 font-bold mt-1">JPG, PNG ou WEBP, até 10 MB. Ex.: a foto da obra concluída.</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    aria-labelledby="post-foto-rotulo"
                    onChange={escolherFoto}
                    disabled={enviandoFoto || salvando}
                    className="sr-only"
                  />
                </label>
              )}
            </div>

            {/* DICAS */}
            <div className="bg-[#e0f2fe] border border-[#93c5fd] rounded-xl p-4 flex gap-3.5 items-start">
              <div className="w-8 h-8 rounded-full bg-[#0284c7] text-white font-black flex items-center justify-center flex-shrink-0 text-sm">
                i
              </div>
              <div className="text-xs text-slate-800 space-y-1 font-bold">
                <p>• Use um título claro e objetivo para sua postagem.</p>
                <p>• Descreva com detalhes as informações mais importantes.</p>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-3 text-xs">
              <button
                type="button"
                onClick={limpar}
                disabled={salvando || enviandoFoto}
                className="border border-slate-400 hover:bg-slate-50 text-slate-900 font-extrabold px-5 py-2.5 rounded-lg transition-colors shadow-sm disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={salvar}
                disabled={salvando || enviandoFoto}
                className="bg-[#30a838] hover:bg-[#25822b] text-white font-black px-6 py-2.5 rounded-lg transition-colors shadow-sm flex items-center gap-2 disabled:opacity-50"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="2.5">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
                <span>{salvando ? 'Salvando...' : editandoId ? 'Salvar alterações' : 'Publicar postagem'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default Postagens_gestor;
