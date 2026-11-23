# AUDITORIA DE INTEGRAÇÃO DO CLASSIFICADOR INTELIGENTE AO FRONTEND DA PREFEITURA

**Data:** 20/11/2026  
**Responsável:** Engenheiro de Software Sênior (Integração Fullstack, Arquitetura e Segurança)  
**Modo de Execução:** READ-ONLY (Auditoria e Análise Técnica Sem Modificação de Código de Produção)  
**Repositório:** `C:\Users\Yuan\Desktop\Projetos\FalaCidadao`  
**Branch Auditada:** `feature/classificador-inteligente`  
**Commit Base:** `0a78e4c957b00d615b30d4ef53f94e9e34f6edb1`  

---

## 1. RESUMO EXECUTIVO

Esta auditoria técnica analisou a viabilidade, a arquitetura e os requisitos para integrar a **Classificação Inteligente de Setores** ao módulo administrativo da Prefeitura (`frontend/prefeitura`).

O backend da classificação inteligente foi completamente implementado, testado e registrado no commit `0a78e4c`. O pipeline assíncrono em segundo plano gera e persiste a sugestão da IA (`sugestaoClassificacao`), contendo setor sugerido, score de similaridade, margem delta, alternativas e status do processamento (`PENDENTE`, `PROCESSANDO`, `CONCLUIDA`, `ABSTENCAO`, `ERRO`).

No frontend da Prefeitura, os trabalhos recentes conduzidos pelo William (commit `a266edd`) consolidaram com sucesso a fundação operacional da tela de Demandas (`Demandas_gestor.tsx`), incluindo busca textual, filtros por status e data, paginação por cursor, visualização de fotos, histórico de atualizações e o encaminhamento administrativo de setor via `PATCH /api/admin/demandas/:id`.

**Principais Conclusões da Auditoria:**
1. **Prontidão do Backend:** Os endpoints `GET /api/admin/demandas` e `GET /api/admin/demandas/:id` **já entregam** os campos `status_classificacao` e `sugestaoClassificacao` no payload JSON de resposta, graças ao mapeamento `paraAdminDemanda` em `adminDemandaRepository.ts`.
2. **Prontidão da Mutação Atômica:** O endpoint existente `PATCH /api/admin/demandas/:id` **já implementa** a lógica de negócio necessária para comparar a decisão com a sugestão original, definir `CONFIRMADA` ou `ALTERADA` e gravar atomicamente no Firestore a Demanda, a subcoleção de histórico e a coleção `classificacoes_feedback`.
3. **Lacunas no Frontend:**
   - O contrato TypeScript local `interface Demanda` em `Demandas_gestor.tsx` **não declara** os campos da IA, descartando-os estaticamente.
   - O pacote `@falacidadao/shared` **não está configurado** no `package.json` de `frontend/prefeitura`, forçando imports relativos frágeis.
   - O seletor de encaminhamento atual utiliza uma lista dinâmica derivada do dashboard (`setoresVistos`), em vez do catálogo canônico oficial dos 15 setores municipais (`SETORES_MUNICIPAIS`), e filtra o setor atual, impedindo a confirmação da sugestão quando ela coincide com a triagem inicial.
   - Não há nenhum componente visual para exibir a sugestão, os scores de similaridade ou as alternativas semânticas.
4. **Segurança e Governança:** O RBAC do backend restringe com sucesso a alteração de setor exclusivamente ao `gestor` (`403 Forbidden` para `secretaria`). A interface precisa refletir essa barreira, ocultando controles de triagem para perfis de secretaria.

---

## 2. ESTADO ATUAL DO REPOSITÓRIO

### 2.1. Branch, HEAD e Histórico
- **Branch atual:** `feature/classificador-inteligente`
- **HEAD Commit:** `0a78e4c957b00d615b30d4ef53f94e9e34f6edb1` (`feat(classificador): implementa classificação inteligente resiliente por setor`)
- **Commit anterior incorporado:** `65abce7` (Merge de `codex/revisao-login-prefeitura`) e `a266edd` (Commit do William: `Painel da prefeitura: Home e Demandas com dados reais, ações gravando e acesso por setor`).

### 2.2. Status do Git (`git status --short`)
```text
?? ANALISE_ARQUITETURAL_GEOLOCALIZACAO_ENDERECO_FALA_CIDADAO.md
?? AUDITORIA_COMPLEMENTAR_INTEGRACAO_GESTOR_FALA_CIDADAO.md
?? REVALIDACAO_INTEGRACAO_PREFEITURA_FALA_CIDADAO.md
```
- A árvore de trabalho está limpa em relação ao classificador.
- Apenas 3 documentos de auditoria de outros módulos permanecem não rastreados e preservados.
- Nenhuma alteração foi sobrescrita, descartada ou perdida.

---

## 3. AUDITORIA DO FRONTEND ADMINISTRATIVO

### 3.1. Localização e Fluxo de Apresentação das Demandas
As demandas são exibidas em duas páginas principais no módulo da Prefeitura:

1. **`frontend/prefeitura/src/pages/Demandas_gestor.tsx` (Página Principal):**
   - **Estrutura de Duas Colunas:**
     - **Coluna da Esquerda (Listagem):** Lista rolável (`max-h-[610px]`) com busca local por protocolo, descrição e endereço, filtros de status, setor (para gestor), período de datas e ordenação (`mais_recentes` vs `mais_antigos`). Paginação por cursor via botão "Carregar mais".
     - **Coluna da Direita (Painel de Detalhes):** Exibe a demanda ativa (`selecionada`), link para Google Maps, descrição, bloco de "Informações gerais" (setor, status, última atualização), foto do cidadão, histórico de tramitação e painel de ações.
2. **`frontend/prefeitura/src/pages/Home_gestor.tsx` (Dashboard):**
   - Exibe gráficos e a tabela de "Demandas recentes" (5 itens mais recentes). Ao clicar em uma linha, executa `navigate('/demandas-gestor?id=' + encodeURIComponent(d.id))`.

### 3.2. Exibição e Alteração do Setor Definitivo
No código atual de `Demandas_gestor.tsx`:
- **Exibição do Setor (Linhas 517–520):**
  ```tsx
  <div className="flex justify-between py-0.5">
    <span className="text-slate-500 font-medium">Setor responsável</span>
    <span className="font-bold text-slate-900">{selecionada.setor ?? 'Não definido'}</span>
  </div>
  ```
- **Alteração do Setor (Linhas 622–652):**
  ```tsx
  {perfil.tipo === 'gestor' && (
    <div className="flex flex-wrap items-center justify-end gap-2">
      <select
        id="acao-setor"
        value={setorDestino}
        onChange={(e) => setSetorDestino(e.target.value)}
        disabled={salvando}
        className="bg-slate-50 border border-slate-300 rounded-lg p-2 text-slate-800 font-medium"
      >
        <option value="">Encaminhar para o setor...</option>
        {setoresVistos
          .filter((s) => s !== selecionada.setor)
          .map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
      </select>
      <button
        disabled={salvando || !setorDestino}
        onClick={() => atualizar({ setor: setorDestino }, ...)}
      >
        Encaminhar
      </button>
    </div>
  )}
  ```

### 3.3. Análise dos Atalhos Técnicos e Comentários Deixados por William
O código do frontend e do controller contém notas técnicas explícitas deixadas pelo William indicando onde a triagem oficial deve entrar:
- Em `Demandas_gestor.tsx` (linhas 60–61):
  `// shortcut: setores que já existem no banco (dashboard.porSetor); trocar pela lista oficial da triagem quando o Yuan concluir a correção dela.`
- Em `backend/src/controllers/adminDemandaController.ts` (linha 102):
  `// shortcut: aceita qualquer setor não vazio; validar contra a lista da triagem quando o Yuan concluir a correção dela.`

### 3.4. Melhor Ponto de Extensão na Interface
O ponto ideal de extensão para a interface do Gestor situa-se em `Demandas_gestor.tsx`:
1. **No Painel de Detalhes (Coluna da Direita):** Inserir um card dedicado denominado **"Triagem e Classificação Semântica (IA)"**, posicionado entre a descrição da demanda e a seção de "Informações gerais" (ou imediatamente acima de "Histórico de atualizações").
2. **Na Listagem (Coluna da Esquerda):** Inserir um badge sutil no card da lista (ex.: pill "IA: [Setor Sugerido]" ou "Aguardando Revisão") para que o Gestor identifique visualmente quais demandas estão pendentes de decisão de triagem.
3. **No Bloco de Ações:** Oferecer um botão rápido de um clique: **"Confirmar Sugestão da IA ([Setor])"**, evitando que o gestor precise abrir o dropdown e procurar o nome do setor sugerido.

---

## 4. AUDITORIA DO BACKEND DO CLASSIFICADOR

### 4.1. Contratos Compartilhados (`shared/contracts/`)
Auditados em `shared/contracts/classificacaoSetor.ts` e `shared/contracts/setores.ts`:

1. **`StatusProcessamentoClassificacao`:**
   - `PENDENTE`: Demanda cadastrada no banco, aguardando início da execução do worker.
   - `PROCESSANDO`: Worker reivindicou a demanda via transação com leasing e está processando o embedding/similaridade.
   - `CONCLUIDA`: Inferência finalizada com sucesso, score e margem atingiram os limiares mínimos (`score >= 0.52`, `margem >= 0.05`).
   - `ABSTENCAO`: Inferência finalizada, mas a confiança matemática ficou abaixo do limiar (texto ambíguo, muito curto ou vago).
   - `ERRO`: Falha de infraestrutura após esgotamento de retentativas.
2. **`StatusRevisaoClassificacao`:**
   - `AGUARDANDO_REVISAO`: Sugestão disponível aguardando validação do gestor.
   - `CONFIRMADA`: Gestor acatou a sugestão da IA.
   - `ALTERADA`: Gestor discordou e encaminhou para outro setor.
   - `ENCAMINHADA_TRIAGEM_MANUAL`: Usado em abstenções e erros para indicar necessidade de triagem manual humana.
3. **`SugestaoClassificacao`:**
   - `setorSugerido`: Nome canônico da secretaria (`string | null`).
   - `score`: Similaridade de cosseno com reforço léxico (`number | null`).
   - `margem`: Delta para o segundo colocado (`number | null`).
   - `alternativas`: Array `{ setor: string, score: number }[]` (segundo e terceiro colocados).
   - `modeloVersao`: `paraphrase-multilingual-minilm-l12-v2-int8`.
   - `catalogoVersao`: `v1.0`.
   - `metodo`: `minilm_hibrido`.
   - `dataProcessamento`: Timestamp ISO.
4. **`SETORES_MUNICIPAIS`:** Array canônico com os 15 setores oficiais da prefeitura definidos em `setores.ts`.

### 4.2. Persistência e Caminho de Dados no Backend
- **Na Demanda:** A entidade `demandas/{id}` armazena `status_classificacao` (raiz) e o objeto embutido `sugestaoClassificacao`.
- **Na Coleção de Auditoria:** `classificacoes_feedback/{id}` mantém o espelho da sugestão e o histórico da decisão administrativa.
- **Nos Endpoints Administrativos:**
  Em `backend/src/repositories/adminDemandaRepository.ts` (linhas 10–25), a função conversora `paraAdminDemanda` é utilizada tanto por `listarTodasDemandas` quanto por `buscarDemandaPorIdAdmin`:
  ```typescript
  const paraAdminDemanda = (doc: FirebaseFirestore.DocumentSnapshot): AdminDemanda => {
      const data = doc.data() || {};
      return {
          id: doc.id,
          protocolo: data.protocolo,
          descricao: data.descricao,
          endereco: data.endereco ?? null,
          fotoUrl: data.fotoUrl ?? null,
          latitude: data.latitude ?? null,
          longitude: data.longitude ?? null,
          setor: data.setor ?? null,
          status: normalizarStatus(String(data.status ?? '')) ?? data.status,
          data_criacao: data.data_criacao,
          data_atualizacao: data.data_atualizacao ?? null,
          status_classificacao: data.status_classificacao,
          sugestaoClassificacao: data.sugestaoClassificacao
      };
  };
  ```
  **Conclusão Crítica:** O backend **já expõe** `status_classificacao` e `sugestaoClassificacao` em todas as rotas administrativas de demandas. Não há perda de dados no backend!

### 4.3. Operação de Registro da Decisão Administrativa
Em `backend/src/services/adminDemandaService.ts` (linhas 62–119), a função `atualizarDemandaAdmin` intercepta qualquer alteração de setor:
1. Compara `atualizacoes.setor` com `sugestaoClassificacao.setorSugerido` (ou `setorSugeridoOriginal`).
2. Se forem iguais, calcula `statusRevisao = StatusRevisaoClassificacao.CONFIRMADA`.
3. Se forem diferentes, calcula `statusRevisao = StatusRevisaoClassificacao.ALTERADA`.
4. Dispara `atualizarDemandaComHistorico` que, em um único `WriteBatch` atômico:
   - Atualiza `setor` e `sugestaoClassificacao` na demanda;
   - Registra o evento na subcoleção `historico`;
   - Registra a decisão na coleção `classificacoes_feedback`.

---

## 5. COMPATIBILIDADE ENTRE FRONTEND E BACKEND

| Elemento Avaliado | Estado Atual | Diagnóstico / Incompatibilidade |
| :--- | :---: | :--- |
| **Contrato `Demanda` no Frontend** | ❌ Incompleto | A `interface Demanda` em `Demandas_gestor.tsx` omite `status_classificacao` e `sugestaoClassificacao`. O TypeScript do frontend ignora esses campos, mesmo que o backend os envie. |
| **Dependência `@falacidadao/shared`** | ❌ Ausente | `frontend/prefeitura/package.json` não inclui `@falacidadao/shared`. Utiliza caminhos relativos longos (`../../../../shared/contracts/demandaStatus`). Não importa `classificacaoSetor` nem `setores`. |
| **Lista de Setores para Encaminhar** | ⚠️ Instável | O frontend faz requisição a `/api/admin/dashboard` e usa as chaves existentes de `porSetor`. Se um setor não tiver demandas cadastradas, ele desaparece do dropdown. Deve utilizar `SETORES_MUNICIPAIS`. |
| **Filtro de Exclusão no Dropdown** | ❌ Restritivo | O dropdown filtra `.filter((s) => s !== selecionada.setor)`. Se a demanda já foi criada com o setor sugerido, o gestor não consegue selecionar o mesmo setor para confirmar a revisão via dropdown. |
| **Distinção Visual: IA vs. Setor Real** | ❌ Ausente | A tela exibe apenas "Setor responsável: [setor]". O gestor não sabe se aquele setor foi atribuído por regra preliminar, pela IA ou por outro operador. |
| **Filtros por Status da Classificação** | ⚠️ Limitado no Backend | `GET /api/admin/demandas` aceita apenas filtros de status da demanda (`PENDENTE`, `EM_ANDAMENTO`, etc.), setor e data. Não suporta filtrar por `status_classificacao` ou `statusRevisao`. |

---

## 6. FLUXO DE REVISÃO PROPOSTO (EXPERIÊNCIA DO GESTOR)

A experiência de revisão pelo gestor municipal deve seguir rigorosamente as melhores práticas de **Human-in-the-Loop** e transparência algorítmica:

```
┌────────────────────────────────────────────────────────────────────────┐
│ CASO 1: Classificação Concluída (Sugestão Emitida com Alta Confiança) │
├────────────────────────────────────────────────────────────────────────┤
│  [Ícone IA] Sugestão da Classificação Inteligente                      │
│  Setor Recomendado: ILUMINAÇÃO PÚBLICA                                 │
│  Indicador de Afinidade: Similaridade Semântica 0.74 (Alta)            │
│  Margem de Segurança: +0.22 em relação ao 2º colocado                  │
│                                                                        │
│  Alternativas Próximas:                                                │
│  • Infraestrutura (Similaridade: 0.52)                                 │
│  • Defesa Civil   (Similaridade: 0.41)                                 │
│                                                                        │
│  Status da Revisão: AGUARDANDO REVISÃO                                 │
│                                                                        │
│  [ AÇÕES DO GESTOR ]                                                   │
│  [ Botão: Confirmar Sugestão ]  ou  [ Dropdown: Escolher Outro Setor ]│
└────────────────────────────────────────────────────────────────────────┘
```

```
┌────────────────────────────────────────────────────────────────────────┐
│ CASO 2: Abstenção Matemática (Relato Vago ou Ambíguo)                  │
├────────────────────────────────────────────────────────────────────────┤
│  [Ícone Neutro] Classificação Não Conclusiva                           │
│  O modelo avaliou o relato, mas os indicadores de similaridade ficaram │
│  abaixo do limiar de segurança (Score: 0.46, Margem: 0.02).            │
│  Para garantir a precisão, a IA absteve-se de sugerir um setor.        │
│                                                                        │
│  [ AÇÃO DO GESTOR ]                                                    │
│  [ Dropdown dos 15 Setores Oficiais ] -> [ Botão: Definir Setor ]      │
└────────────────────────────────────────────────────────────────────────┘
```

```
┌────────────────────────────────────────────────────────────────────────┐
│ CASO 3: Decisão Concluída (Histórico de Validação Preservado)          │
├────────────────────────────────────────────────────────────────────────┤
│  [Badge Verde] Sugestão Confirmada                                     │
│  Aprovado por gestor@prefeitura.gov.br em 20/11/2026 às 10:15          │
│  Setor Sugerido Original: Iluminação Pública                           │
│  Setor Definitivo: Iluminação Pública                                  │
└────────────────────────────────────────────────────────────────────────┘
```

### 6.1. Regra Fundamental sobre Métricas: Sem Falsas Probabilidades
- **Proibição Estrita:** Nunca exibir "92% de probabilidade" ou "certeza de 88%".
- **Justificativa Técnica:** Similaridade de cosseno de embeddings sentence-transformers quantizados mede proximidade angular vetorial e distância semântica, **não** uma distribuição probabilística de probabilidade bayesiana ou softmax.
- **Apresentação Recomendada:**
  - "Similaridade Semântica: 0.74" (com badge de afinidade: *Alta* para $\ge 0.70$, *Moderada* para $0.52 \dots 0.69$).
  - "Margem de Clareza: +0.22" (indicando a separação para o segundo candidato mais próximo).

---

## 7. MATRIZ DE RISCOS E INCONSISTÊNCIAS IDENTIFICADAS

### RISCO-F01: Quebra de Tipagem Estática no Frontend
- **Arquivo:** `frontend/prefeitura/src/pages/Demandas_gestor.tsx` (linhas 9–21).
- **Causa:** `interface Demanda` não possui `status_classificacao` nem `sugestaoClassificacao`.
- **Consequência:** Qualquer tentativa de acessar `selecionada.sugestaoClassificacao` causará erro no build do TypeScript (`Property 'sugestaoClassificacao' does not exist on type 'Demanda'`).
- **Solução Recomendada:** Atualizar a interface importando os contratos oficiais de `@falacidadao/shared`.

### RISCO-F02: Falta de Vinculação do Pacote `@falacidadao/shared` no Módulo Prefeitura
- **Arquivo:** `frontend/prefeitura/package.json` (linhas 12–16).
- **Causa:** O pacote `@falacidadao/shared` está configurado no backend e no cidadão, mas não no `package.json` da prefeitura.
- **Consequência:** O frontend da prefeitura depende de caminhos relativos frágeis (`../../../../shared/...`) e não consegue importar cleanly os novos contratos de classificação de setores.
- **Solução Recomendada:** Adicionar `"@falacidadao/shared": "file:../../shared"` em `dependencies` de `frontend/prefeitura/package.json`.

### RISCO-F03: Impossibilidade de Confirmar Sugestão Idêntica pelo Dropdown
- **Arquivo:** `frontend/prefeitura/src/pages/Demandas_gestor.tsx` (linha 634).
- **Causa:** O dropdown filtra `.filter((s) => s !== selecionada.setor)`.
- **Consequência:** Se o cidadão relatar uma lâmpada queimada e a triagem legada tiver atribuído "Iluminação Pública", e a IA sugerir "Iluminação Pública", o gestor não consegue selecionar "Iluminação Pública" no dropdown para validar/confirmar a sugestão da IA.
- **Solução Recomendada:** Adicionar um botão explícito de "Confirmar Sugestão da IA" que envia diretamente `{ setor: selecionada.sugestaoClassificacao.setorSugerido }`, e manter o dropdown com todos os 15 setores oficiais.

### RISCO-F04: Setores Faltantes no Dropdown por Dependência de Dashboard
- **Arquivo:** `frontend/prefeitura/src/pages/Demandas_gestor.tsx` (linhas 122–126).
- **Causa:** `setoresVistos` é preenchido com as chaves de `dashboard.porSetor`.
- **Consequência:** Se um setor (ex.: "Defesa Civil" ou "Cultura e Turismo") não possuir nenhuma demanda cadastrada no banco, ele nunca aparecerá como opção de encaminhamento no dropdown.
- **Solução Recomendada:** Substituir `setoresVistos` pela constante canônica `SETORES_MUNICIPAIS` importada do `@falacidadao/shared`.

### RISCO-F05: Exposição Indevida de Controles para Secretaria (RBAC de Interface)
- **Arquivo:** `frontend/prefeitura/src/pages/Demandas_gestor.tsx`.
- **Causa:** Embora o backend barre no controller (`403`), se os novos componentes de sugestão da IA não verificarem `perfil.tipo === 'gestor'`, operadores de secretaria verão botões de ação que resultarão em erros 403.
- **Solução Recomendada:** Renderizar o painel da IA em modo exclusivamente de **visualização** para secretaria (se aplicável) e restringir todos os botões de ação a `perfil.tipo === 'gestor'`.

---

## 8. PLANO DE IMPLEMENTAÇÃO RECOMENDADO

A futura implementação (a ser executada em missão posterior) deve ser dividida em passos cirúrgicos e incrementais:

### Fase 1: Fundação de Contratos no Frontend da Prefeitura
1. **Atualizar `frontend/prefeitura/package.json`:** Adicionar dependência `"@falacidadao/shared": "file:../../shared"`.
2. **Atualizar `Demandas_gestor.tsx`:** Substituir a `interface Demanda` local pela interface importada de `@falacidadao/shared` ou estendê-la com:
   ```typescript
   status_classificacao?: StatusProcessamentoClassificacao;
   sugestaoClassificacao?: SugestaoClassificacao;
   ```
3. **Substituir `setoresVistos`:** Adotar `SETORES_MUNICIPAIS` de `@falacidadao/shared` no dropdown de encaminhamento e no filtro de setores.

### Fase 2: Componente Visual da Classificação Inteligente
1. **Criar Componente `CardSugestaoClassificador.tsx`:**
   - Componente isolado e desacoplado em `frontend/prefeitura/src/components/CardSugestaoClassificador.tsx` (ou seção dedicada em `Demandas_gestor.tsx`).
   - Apresenta os estados:
     - `AGUARDANDO_REVISAO`: Destaque para o setor sugerido, badges de similaridade/margem, lista de alternativas e botão "Confirmar Sugestão".
     - `CONFIRMADA`: Badge de confirmação com dados do gestor e data.
     - `ALTERADA`: Badge informativo de reclassificação manual.
     - `ABSTENCAO`: Alerta informativo de baixa similaridade orientando triagem manual.
     - `ERRO` / `PROCESSANDO`: Estados transitórios elegantes.

### Fase 3: Conexão das Ações no Painel do Gestor
1. **Ação de Confirmação:** Função `confirmarSugestaoIA(demandaId, setorSugerido)` chamando `PATCH /api/admin/demandas/:id` com `{ setor: setorSugerido }`.
2. **Ação de Alteração:** Ajuste no formulário de encaminhamento para permitir selecionar qualquer um dos 15 setores municipais oficiais.
3. **Atualização da Lista:** Badges informativos nos cards da lista à esquerda para sinalizar demandas que requerem triagem.

---

## 9. CONCLUSÃO DA AUDITORIA

A integração da Classificação Inteligente de Setores ao Frontend da Prefeitura é **plenamente viável e de baixo risco estrutural**, pois:
1. O backend já realiza toda a orquestração assíncrona, persistência, controle de concorrência e auditoria de feedback.
2. Os endpoints administrativos já trafegam os dados completos da IA.
3. O trabalho recente do William preparou a base ideal da página `Demandas_gestor.tsx`, necessitando apenas do acoplamento dos contratos compartilhados e da interface de decisão humana.

Nenhuma alteração de código foi realizada nesta missão, respeitando integralmente a diretriz READ-ONLY. O projeto está pronto para a fase de implementação assim que autorizado.
