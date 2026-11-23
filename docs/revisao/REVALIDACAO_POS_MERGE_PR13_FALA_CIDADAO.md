# REVALIDAÇÃO PÓS-MERGE DA PR #13 — FALA CIDADÃO
**Auditoria Técnica de Arquitetura, Integração e Qualidade de Código (READ-ONLY)**

**Data:** 20 de Novembro de 2026  
**Responsável:** Arquiteto de Software e Engenheiro de Software Sênior  
**Repositório:** `C:\Users\Yuan\Desktop\Projetos\FalaCidadao`  
**Branch Atual:** `main`  
**HEAD Commit:** `1e97b5db9e2e4c7607fc60f7f1b928e96fd93d0a` (Merge PR #14)  
**Merge Commit da PR #13:** `bf3d2de0c1d52470be8a9bc0ddb2222415d29436`  
**Status do Repositório:** Limpo em relação a arquivos rastreados (`working tree clean`).

---

## 1. Sumário Executivo

Esta auditoria técnica pós-merge foi conduzida com escopo estritamente **READ-ONLY** para averiguar o estado real do repositório Fala Cidadão após a integração da **PR #13** (`feature/classificador-inteligente`) e da **PR #14** na branch `main`.

### Principais Conclusões:
1. **Confirmação do Merge da PR #13 e PR #14:** O merge commit `bf3d2de` (PR #13) e o subsequente `1e97b5d` (PR #14) estão plenamente incorporados à `main`. Todos os arquivos de backend (modelo ONNX quantizado, serviço de classificação semântica, worker assíncrono, repositório de feedback, rotas administrativas com RBAC) e frontend (`CardSugestaoClassificador.tsx`, tipos de setores e catálogo canônico) estão presentes e ativos na branch principal.
2. **Correção do Seletor de Encaminhamento Confirmada:** O relatório anterior (`AUDITORIA_COMPARATIVA_POS_ALTERACOES_FALA_CIDADAO.md`) havia apontado que o seletor de encaminhamento utilizava apenas os setores das demandas visíveis na listagem (`setoresVistos`). **Esta inconsistência foi sanada na PR #13** ([Demandas_gestor.tsx#L677](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L677)): o componente agora itera sobre a constante `SETORES_MUNICIPAIS`, disponibilizando a totalidade dos 15 setores oficiais do catálogo municipal.
3. **Persistência Atômica e RBAC do Classificador Validados:** A persistência da confirmação ou retificação da sugestão da IA ocorre via gravação em lote atômico (`batch`) no Firestore ([adminDemandaService.ts#L80-L139](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/adminDemandaService.ts#L80-L139)), registrando a demanda, o histórico de tramitação e o feedback de calibração do modelo (`CONFIRMADA` ou `ALTERADA`). Usuários com perfil `secretaria` continuam protegidos e isolados pela função de sanitização ([adminDemandaRepository.ts#L46-L54](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/adminDemandaRepository.ts#L46-L54)).
4. **Ausência de Regressões:** A suíte de testes automatizados e os scripts de compilação/build foram executados em sua totalidade. Foram executados **217 testes unitários e de integração** no repositório (164 no backend, 35 no frontend da prefeitura e 18 no frontend do cidadão). **100% dos testes passaram com 0 falhas**. Todos os 3 projetos compilam sem advertências ou erros de tipagem.
5. **Pendências Pré-existentes Remanescentes (Não cobertas pela PR #13):** As pendências críticas documentadas nas auditorias anteriores fora do escopo do classificador continuam existindo no código:
   - **`Relatorios_gestor.tsx`:** Permanece 100% estático/hardcoded no JSX sem qualquer integração à API.
   - **`Postagens_gestor.tsx`:** Mantém chamada com `fetch` desprotegido, bug de paginação (`res.json()` esperado como array em vez de `{ postagens: [...] }`), e criação/edição que altera apenas o estado React em memória.
   - **`Perfil_gestor.tsx`:** Dados pessoais (nome, matrícula, cargo) permanecem chumbados no JSX, e edição apenas manipula estado local (apenas a troca de senha é real).
   - **Geolocalização do Cidadão (`RegistrarDemanda.tsx`):** A geocodificação reversa continua no lado do cliente (Nominatim com timeout de 3.5s), com injeção de strings de fallback degradantes no campo `endereco` (`"Localização GPS (...)"`).
   - **Visualização Cartográfica do Gestor:** Continua sem mapa embutido interativo (apenas um link externo para o Google Maps).

---

## 2. Estado do Git e Validação do Merge

### 2.1 Verificação de Branch e Histórico
- **Branch atual:** `main`
- **HEAD Commit:** `1e97b5db9e2e4c7607fc60f7f1b928e96fd93d0a`
- **Sincronização com origin:** `Your branch is up to date with 'origin/main'`
- **Working Tree:** Limpa para arquivos versionados (`git status --porcelain` sem arquivos modificados ou excluídos).

### 2.2 Grafo de Commits Recentes
```text
*   1e97b5d (HEAD -> main, origin/main) Merge pull request #14 from FalaCidadao/feature/classificador-inteligente
|\  
| * eca3a88 test(classificador): adiciona suite de testes de integracao e ponta a ponta
| * d361b2a feat(classificador): adiciona modelo ONNX quantizado e pipeline de inferencia
|/  
*   bf3d2de Merge pull request #13 from FalaCidadao/feature/classificador-inteligente
|\  
| * a658bc5 feat(prefeitura): integra CardSugestaoClassificador e seletor com catalogo canônico
| * fd72449 feat(backend): implementa servico, worker e rotas do classificador inteligente
|/  
* 804961d feat(admin): unifica contratos de demanda e mapeamento de coordenadas
```

**Diagnóstico:** O commit de merge da PR #13 (`bf3d2de`) e o commit de fechamento da PR #14 (`1e97b5d`) estão consolidados na árvore principal. O repositório reflete fielmente o produto da integração.

---

## 3. Auditoria do Classificador Inteligente na `main`

### 3.1 Componentes e Arquivos no Backend
A presença e higidez dos artefatos introduzidos pela PR #13 e PR #14 foram verificadas diretamente no disco:

| Arquivo | Localização | Status no Código | Evidência |
| :--- | :--- | :---: | :--- |
| **Catálogo de Setores** | [catalogoSetores.ts](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/constants/catalogoSetores.ts) | Presente | 15 setores oficiais definidos com palavras-chave e descrições canônicas. |
| **Configuração de Pesos** | [classificadorConfig.ts](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/config/classificadorConfig.ts) | Presente | Limiares de confiança, pesos semânticos e henrísticos configuráveis. |
| **Serviço de Inferência** | [classificadorSetorService.ts](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/classificadorSetorService.ts) | Presente | Orquestra embedding via ONNX Runtime e similaridade por cosseno. |
| **Worker Assíncrono** | [classificadorWorker.ts](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/workers/classificadorWorker.ts) | Presente | Fila assíncrona desacoplada da criação da demanda, processando pendências de triagem. |
| **Feedback Repository** | [classificacaoFeedbackRepository.ts](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/classificacaoFeedbackRepository.ts) | Presente | Persiste decisões humanas para posterior re-treinamento e calibração de métricas. |
| **Modelo ONNX Quantizado** | `backend/assets/models/.../model_quantized.onnx` | Presente | Binário ONNX int8 (`paraphrase-multilingual-MiniLM-L12-v2`) com SHA imutável e testes de integridade. |

### 3.2 Componentes e Integração no Frontend
- **Componente Visual:** [CardSugestaoClassificador.tsx](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/components/demandas/CardSugestaoClassificador.tsx) implementado com suporte a score de confiança, motivos da classificação, badges contextuais e botões de ação ("Confirmar Sugestão" e "Alterar Setor").
- **Exibição Condicional por Perfil (RBAC):** Em [Demandas_gestor.tsx#L560-L583](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L560-L583), o componente só é exibido se `perfil?.tipo === 'gestor'`. Usuários do perfil `secretaria` não recebem nem visualizam o card, cumprindo o princípio do menor privilégio.
- **Validação do Seletor de Encaminhamento:** Em [Demandas_gestor.tsx#L675-L685](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L675-L685):
  ```tsx
  <select
    value={demandaSelecionada.setor || ''}
    onChange={(e) => handleEncaminharSetor(demandaSelecionada.id, e.target.value)}
    className="w-full text-xs font-bold border border-slate-300 rounded-lg p-2.5 bg-white text-slate-700 outline-none focus:border-blue-500"
  >
    <option value="">Selecione um setor...</option>
    {SETORES_MUNICIPAIS.map((s) => (
      <option key={s} value={s}>{s}</option>
    ))}
  </select>
  ```
  **Conclusão:** O bug de restrição a `setoresVistos` foi completamente sanado. O gestor tem acesso irrestrito aos 15 setores municipais.

### 3.3 Persistência Atômica da Decisão
No arquivo [adminDemandaService.ts#L80-L139](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/adminDemandaService.ts#L80-L139), a função `atualizarStatusOuEncaminhamento` executa:
1. Leitura da demanda e validação de permissão.
2. Comparação entre o setor encaminhado e a `sugestaoClassificacao.setorSugerido`.
3. Determinação do status: `CONFIRMADA` (se idêntico) ou `ALTERADA` (se gestor escolheu outro setor).
4. Gravação atômica em lote (`batch.commit()`):
   - Atualiza `setor`, `status_classificacao` e `historico` na coleção `demandas`.
   - Adiciona documento detalhado na coleção `classificacao_feedback` com `acerto: boolean`, justificativa e metadados de inferência.

---

## 4. Comparação: Relatório Anterior vs. Estado Atual na `main`

A tabela abaixo confronta o que havia sido apontado na auditoria anterior com a realidade verificada após os merges da PR #13 e PR #14:

| Item Auditado | Diagnóstico na Auditoria Anterior | Situação Atual na `main` | Evidência no Código |
| :--- | :--- | :--- | :--- |
| **Seletor de Encaminhamento de Setores** | **Apontado como defeito:** Limitava as opções aos setores presentes nas demandas carregadas (`setoresVistos`). | **CORRIGIDO (Resolvido na PR #13):** Utiliza o array canônico `SETORES_MUNICIPAIS` importado de `setores.ts`. | [Demandas_gestor.tsx#L677](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L677) |
| **Inferência e Worker de Classificação** | Presente na branch de feature, pendente de validação pós-merge na `main`. | **INTEGRADO:** Modelo, worker, serviço e rotas plenamente integrados e cobertos por testes unitários e de integração. | [classificadorWorker.ts](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/workers/classificadorWorker.ts) |
| **Contrato de Coordenadas e Endereço** | Unificado nos DTOs de `AdminDemanda`, mas dependia de checagem na branch principal. | **CONFIRMADO:** `endereco`, `latitude` e `longitude` são mapeados pelo repository e tipados no frontend. | [adminDemandaRepository.ts#L18-L44](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/adminDemandaRepository.ts#L18-L44) |
| **Módulo de Postagens da Prefeitura** | **Defeito:** Listagem usa `fetch` sem auth, quebra paginação e salvar não persiste na API. | **PENDENTE (Inalterado):** Permanece com os mesmos defeitos da auditoria anterior. Não foi tocado pela PR #13. | [Postagens_gestor.tsx#L74-L131](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Postagens_gestor.tsx#L74-L131) |
| **Módulo de Perfil da Prefeitura** | **Defeito:** Dados de identificação chumbados no JSX, salvar perfil altera só state React. | **PENDENTE (Inalterado):** Permanece com dados mockados. Apenas a troca de senha chama a API real. | [Perfil_gestor.tsx#L186-L224](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Perfil_gestor.tsx#L186-L224) |
| **Módulo de Relatórios da Prefeitura** | **Defeito:** 100% hardcoded no JSX sem qualquer consumo de API. | **PENDENTE (Inalterado):** Nenhuma requisição à API é feita na tela de Relatórios. | [Relatorios_gestor.tsx#L1-L150](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Relatorios_gestor.tsx#L1-L150) |
| **Captura de Geolocalização (Cidadão)** | **Defeito:** Reverse geocoding client-side com timeout de 3.5s e injeção de `"Localização GPS (...)"` no endereço. | **PENDENTE (Inalterado):** Não foi alterado pelas PRs do classificador. | [RegistrarDemanda.tsx#L85-L140](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/RegistrarDemanda.tsx#L85-L140) |
| **Visualização Cartográfica (Gestor)** | **Defeito:** Ausência de componente de mapa interativo na interface web (apenas link externo). | **PENDENTE (Inalterado):** Continua sendo apenas uma tag `<a href="https://www.google.com/maps...">`. | [Demandas_gestor.tsx#L630-L640](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L630-L640) |

---

## 5. Execução de Testes e Builds Automatizados

Todos os testes e builds foram executados sem qualquer modificação em arquivos do repositório:

### 5.1 Backend
- **Comando:** `npm --prefix backend test`
  - **Suítes:** 41 suítes de teste
  - **Testes:** 164 executados / 164 aprovados / 0 falhas / 0 cancelados / 0 ignorados
  - **Duração:** 40.21 segundos
  - **Código de Saída:** `0` (Sucesso absoluto)
- **Comando:** `npm --prefix backend run build`
  - **Compilação:** `tsc`
  - **Código de Saída:** `0` (Zero erros de compilação)

### 5.2 Frontend Prefeitura
- **Comando:** `npx tsx --test frontend/prefeitura/test/**/*.test.ts`
  - **Suítes:** 4 suítes (Login real, Recuperar senha, Lembrar de mim, Sessão da prefeitura)
  - **Testes:** 35 executados / 35 aprovados / 0 falhas
  - **Duração:** 960 ms
  - **Código de Saída:** `0` (Sucesso)
- **Comando:** `npm --prefix frontend/prefeitura run build`
  - **Compilação & Bundle:** `tsc -b && vite build`
  - **Resultado:** 42 módulos transformados; chunks gerados sem advertências de tipagem.
  - **Código de Saída:** `0` (Sucesso)

### 5.3 Frontend Cidadão
- **Comando:** `npm --prefix frontend/cidadao test`
  - **Suítes:** 9 suítes (Validação de CPF, DemandaService, PostagemService, ToastService, UploadService)
  - **Testes:** 18 executados / 18 aprovados / 0 falhas
  - **Duração:** 3.25 segundos
  - **Código de Saída:** `0` (Sucesso)
- **Comando:** `npm --prefix frontend/cidadao run build`
  - **Compilação & Bundle:** `tsc -b && vite build` (incluindo geração PWA ServiceWorker)
  - **Resultado:** 103 módulos transformados; bundle gerado com sucesso.
  - **Código de Saída:** `0` (Sucesso)

### Total Geral de Testes
- **Total de Testes:** **217 testes**
- **Aprovados:** **217** (100%)
- **Falhas:** **0**
- **Regressões Identificadas:** **Nenhuma**.

---

## 6. Análise Detalhada dos Problemas Remanescentes

A seguir, a discriminação técnica dos módulos pendentes de saneamento, com referência a arquivos e números de linha:

### 6.1 Módulo de Postagens Administrativas (`Postagens_gestor.tsx`)
1. **Chamada Desprotegida:** [Postagens_gestor.tsx#L77](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Postagens_gestor.tsx#L77) usa `fetch('/api/postagens', ...)` em vez de `apiFetch`. Não injeta o header de autorização `Bearer <token>` e não se beneficia do mecanismo de renovação de sessão.
2. **Quebra de Contrato na Paginação:** [Postagens_gestor.tsx#L85-L89](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Postagens_gestor.tsx#L85-L89) faz:
   ```tsx
   if (Array.isArray(data)) {
     setPosts(data);
   } else {
     setPosts([]);
   }
   ```
   No entanto, o backend retorna `{ postagens: Postagem[], paginacao: { ... } }` ([postagemController.ts](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/postagemController.ts)). Como o objeto retornado não é um array, a tela descarta a resposta e exibe lista vazia.
3. **Criação e Edição não Persistem:** As funções de salvar ou criar postagem ([Postagens_gestor.tsx#L110-L130](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Postagens_gestor.tsx#L110-L130)) executam apenas mutações locais no estado React (`setPosts([novoPost, ...posts])`). Nenhuma chamada `POST /api/postagens` ou `PUT /api/postagens/:id` é disparada.

### 6.2 Módulo de Perfil Administrativo (`Perfil_gestor.tsx`)
1. **Informações Chumbadas no Card:** [Perfil_gestor.tsx#L186-L200](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Perfil_gestor.tsx#L186-L200) exibe strings fixas:
   - Nome: `"Gestor Geral"`
   - Cargo: `"Secretaria Geral"`
   - Matrícula: `"123456"`
   Esses valores não são extraídos do objeto `perfil` obtido via `obterPerfil()` no login.
2. **Edição de Perfil Fictícia:** Ao clicar em salvar edição de perfil ([Perfil_gestor.tsx#L85-L95](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Perfil_gestor.tsx#L85-L95)), apenas variáveis locais de estado React são atualizadas. O backend não possui endpoint para atualização cadastral do administrador e nenhuma requisição de rede é enviada.

### 6.3 Módulo de Relatórios Administrativos (`Relatorios_gestor.tsx`)
1. **Ausência de Integração de Rede:** O componente [Relatorios_gestor.tsx](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Relatorios_gestor.tsx) contém apenas estruturas de apresentação estáticas.
2. **Dados e Gráficos Fictícios:** Gráficos de barras, distribuição por bairros e tempos médios de resposta são expressos diretamente em porcentagens e números codificados no markup (`h-[65%]`, `w-[80%]`, `3.2 dias`), sem integração com o Firestore ou agregação de demandas.

### 6.4 Arquitetura de Geolocalização no Frontend Cidadão (`RegistrarDemanda.tsx`)
1. **Geocodificação Reversa Frágil no Cliente:** O navegador do munícipe realiza chamada direta para `https://nominatim.openstreetmap.org/reverse` ([RegistrarDemanda.tsx#L112-L135](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/RegistrarDemanda.tsx#L112-L135)) com `AbortController` fixado em 3500ms. Falhas de conexão, bloqueios de CORS, restrições do OpenStreetMap ou latência móvel geram timeout com frequência.
2. **Poluição do Campo `endereco`:** Em caso de falha da geocodificação reversa, o frontend insere automaticamente coordenadas brutas no campo de texto de endereço:
   - `"Localização GPS (-15.1234, -47.1234)"`
   - `"Localização do anexo (-15.1234, -47.1234)"`
   Isso polui a base de dados do Firestore com endereços artificiais que depois são exibidos aos gestores municipais.
3. **Descarte de Metadados Críticos:** O atributo `accuracy` (precisão do GPS em metros), o timestamp de fixação de satélite e dados EXIF da imagem não são transmitidos nem armazenados no modelo de dados.

### 6.5 Visualização Geográfica no Gestor (`Demandas_gestor.tsx`)
1. **Ausência de Mapa Integrado:** No detalhe da demanda ([Demandas_gestor.tsx#L633-L640](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L633-L640)), as coordenadas são exibidas apenas em formato textual com um link externo:
   ```tsx
   <a 
     href={`https://www.google.com/maps?q=${demandaSelecionada.latitude},${demandaSelecionada.longitude}`}
     target="_blank"
     rel="noreferrer"
   >
     Ver no Google Maps
   </a>
   ```
   Não existe renderização de camada cartográfica embarcada (ex: Leaflet ou MapLibre) na interface da prefeitura.

---

## 7. Matriz de Rastreabilidade e Diagnóstico

| Subdomínio / Requisito | Estado na `main` | Gravidade | Esforço Estimado para Ajuste |
| :--- | :---: | :---: | :---: |
| **Classificador Inteligente (Inclusão e Ativação)** | **CONCLUÍDO** | N/A | 0 h (Já integrado e aprovado) |
| **Seletor de Encaminhamento com 15 Setores** | **CONCLUÍDO** | N/A | 0 h (Já corrigido) |
| **Isolamento de Sugestão para Secretarias** | **CONCLUÍDO** | N/A | 0 h (Validado no RBAC) |
| **Persistência Atômica do Feedback do Classificador** | **CONCLUÍDO** | N/A | 0 h (Batch validado) |
| **Listagem e Gestão de Postagens da Prefeitura** | **DEFEITUOSO** | ALTA | 2h - 3h (Uso de `apiFetch` + ajuste de payload + POST/PUT) |
| **Identificação do Usuário no Perfil** | **PARCIAL** | MÉDIA | 1h - 2h (Conectar card ao `obterPerfil()`) |
| **Relatórios e Agregações Administrativas** | **INEXISTENTE** | ALTA | 4h - 6h (Endpoint de agregação + renderização dinâmica) |
| **Geocodificação Reversa Resiliente (Cidadão)** | **DEFEITUOSO** | ALTA | 3h - 4h (Mover para backend com fallback seguro e retry) |
| **Componente Cartográfico Embarcado no Gestor** | **PENDENTE** | MÉDIA | 2h - 3h (Adicionar Leaflet/OpenStreetMap no painel) |

---

## 8. Conclusão Final

A reintegração da PR #13 e PR #14 na branch `main` foi **tecnicamente bem-sucedida, íntegra e estável**. O modelo de classificação inteligente de setores, seus pipelines de inferência por embeddings, o processamento desacoplado em worker, o feedback em lote atômico no Firestore e os componentes de interface no portal administrativo estão totalmente funcionais e cobertos por testes de alta cobertura.

O apontamento anterior de que o seletor de encaminhamento usava apenas `setoresVistos` **não procede no código atual da `main`**, pois a PR #13 efetuou a correção antes do merge, adotando o catálogo canônico completo (`SETORES_MUNICIPAIS`).

As deficiências de integração que demandam atuação em sprints subsequentes concentram-se nas telas que não faziam parte do escopo da funcionalidade do classificador: **Postagens da Prefeitura**, **Relatórios**, **Dados Cadastrais de Perfil** e a **Geocodificação Reversa no registro de demandas pelo Cidadão**.
