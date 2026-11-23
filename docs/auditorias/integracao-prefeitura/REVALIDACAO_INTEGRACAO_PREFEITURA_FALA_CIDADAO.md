# REVALIDAÇÃO TÉCNICA DA AUDITORIA DE INTEGRAÇÃO DO FALA CIDADÃO
**Módulo:** Painel Administrativo da Prefeitura (`frontend/prefeitura`) e Backend API (`backend/src`)  
**Papel:** Engenharia de Software e Arquitetura de Soluções Sênior  
**Natureza do Documento:** Revalidação Técnica Pós-Git Pull (Exclusivamente Read-Only)  
**Data:** 19 de Novembro de 2026  
**Documento de Referência Anterior:** `AUDITORIA_COMPLEMENTAR_INTEGRACAO_GESTOR_FALA_CIDADAO.md`  
**Status da Revalidação:** Concluída com Sucesso  

---

## 1. Verificação Inicial do Ambiente

* **Branch Atual:** `main`
* **Commit HEAD:** `65abce78edad8c0075b7b4d39c8e097826cfe5c8` (*"Merge pull request #11 from Yuan-Dias/codex/revisao-login-prefeitura"*)
* **Histórico Recente de Commits do William:**
  * `a266edd` — *Painel da prefeitura: Home e Demandas com dados reais, ações gravando e acesso por setor*
  * `4d44678` — *Recuperar senha: mensagens verdadeiras para sucesso, erro e rede fora*
  * `e2d325a` — *Segurança do login: erros internos não vazam e limite de tentativas*
  * `da7bb6c` — *CORS: liberar o painel da prefeitura (porta 5174) e documentar variáveis de produção*
* **Estado do Git:** Limpo (*working tree clean*). Nenhuma alteração local em arquivos rastreados.
* **Testes Automatizados Executados:**
  * Backend: **123/123 testes passando** com 100% de sucesso (`npx tsx --test test/**/*.test.ts`).
  * Frontend Prefeitura: **35/35 testes passando** com 100% de sucesso (`npx tsx --test frontend/prefeitura/test/**/*.test.ts`).
  * Compilação TypeScript e Bundling Vite: **100% aprovado** em `backend/`, `frontend/prefeitura/` e `frontend/cidadao/`.

---

## 2. Revalidação Detalhada dos Problemas Anteriores

Abaixo apresenta-se a confrontação item a item entre a auditoria anterior (`AUDITORIA_COMPLEMENTAR_INTEGRACAO_GESTOR_FALA_CIDADAO.md`) e a base de código atual:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        QUADRO RESUMO DE STATUS                         │
├────────────────────────────────────────────────┬───────────────────────┤
│ 1. Autenticação e Comunicação                  │                       │
│ • Armazenamento e recuperação do token JWT     │ CORRIGIDO             │
│ • Envio do token no cabeçalho Authorization    │ PARCIALMENTE CORRIGIDO│
│ • Configuração de proxy no Vite da prefeitura  │ CORRIGIDO             │
│ • URL utilizada pelo login (porta 8080)        │ CORRIGIDO             │
│ • Configuração de CORS no backend              │ CORRIGIDO             │
│ • Cliente HTTP compartilhado                   │ PARCIALMENTE CORRIGIDO│
│ • Proteção de rotas administrativas            │ CORRIGIDO             │
├────────────────────────────────────────────────┼───────────────────────┤
│ 2. Dados e Funcionalidades                     │                       │
│ • Eliminação de logins e tokens falsos         │ CORRIGIDO             │
│ • Carregamento real das demandas               │ CORRIGIDO             │
│ • Persistência de alterações de status         │ CORRIGIDO             │
│ • Persistência de comentários livres           │ PENDENTE / REMOVIDO   │
│ • Carregamento real de indicadores da Home     │ CORRIGIDO             │
│ • Persistência de postagens / comunicados      │ PENDENTE              │
│ • Carregamento dos dados reais do perfil       │ PARCIALMENTE CORRIGIDO│
│ • Recuperação de senha                         │ CORRIGIDO             │
│ • Tratamento de erros sem falso sucesso        │ PARCIALMENTE CORRIGIDO│
├────────────────────────────────────────────────┼───────────────────────┤
│ 3. Endereço e Localização                      │                       │
│ • Preservação de endereço em AdminDemanda      │ CORRIGIDO             │
│ • Compatibilidade de campos (removido bairro)  │ CORRIGIDO             │
│ • Disponibilidade de latitude e longitude      │ CORRIGIDO             │
│ • Componente de mapa cartográfico embutido     │ PENDENTE              │
├────────────────────────────────────────────────┼───────────────────────┤
│ 4. Relatórios e Estatísticas                   │                       │
│ • Relatórios com dados reais em vez de SVG fixo│ PENDENTE              │
│ • Endpoint analítico no backend                │ PENDENTE              │
└────────────────────────────────────────────────┴───────────────────────┘
```

---

### GRUPO 1: AUTENTICAÇÃO E COMUNICAÇÃO

#### 1.1. Armazenamento e Recuperação do Token JWT
* **Problema Anterior:** O token JWT era gravado no `localStorage` no login, mas nunca era lido por nenhuma outra tela do sistema.
* **Situação Atual:** **CORRIGIDO**.
* **Evidência no Código:**
  * No arquivo [frontend/prefeitura/src/services/sessao.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/services/sessao.ts#L45-L68): Foi criada uma camada completa de sessão com funções `obterSessao()`, `salvarSessao()`, `atualizarSessao()` e `limparSessao()`.
  * Suporta alternância dinâmica entre `localStorage` (quando "Lembrar de mim" está marcado) e `sessionStorage` (para sessões voláteis de aba única).
  * A chave legada `'token'` é explicitamente limpa na função `limparSessao()` (linha 74).
* **Testes:** 4 testes unitários dedicados em `frontend/prefeitura/test/sessao.test.ts` cobrindo gravação, leitura e descarte.

#### 1.2. Envio do Token no Cabeçalho Authorization
* **Problema Anterior:** Nenhuma requisição anexava `Authorization: Bearer <token>`, gerando invariavelmente `401 Unauthorized`.
* **Situação Atual:** **PARCIALMENTE CORRIGIDO**.
* **Evidência no Código:**
  * O helper `apiFetch` em [sessao.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/services/sessao.ts#L137-L145) injeta automaticamente `Authorization: Bearer ${token}` em todas as chamadas.
  * O `apiFetch` foi adotado com sucesso em:
    * [RotaProtegida.tsx#L42](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/RotaProtegida.tsx#L42) (`/api/admin/perfil`);
    * [Home_gestor.tsx#L92](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Home_gestor.tsx#L92) (`/api/admin/dashboard` e `/api/admin/demandas`);
    * [Demandas_gestor.tsx#L96-L196](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L96-L196) (listagem, detalhe, histórico e atualização de status);
    * [Perfil_gestor.tsx#L82](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Perfil_gestor.tsx#L82) (alteração de senha).
  * **Onde AINDA NÃO é utilizado:** [Postagens_gestor.tsx#L125](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Postagens_gestor.tsx#L125) continua disparando `fetch('/api/postagens')` cru sem token; [Relatorios_gestor.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Relatorios_gestor.tsx) não realiza requisições.
* **O que falta fazer:** Migrar `Postagens_gestor.tsx` e `Relatorios_gestor.tsx` para utilizarem `apiFetch`.

#### 1.3. Configuração de Proxy no Vite da Prefeitura
* **Problema Anterior:** `frontend/prefeitura/vite.config.ts` não possuía bloco `server.proxy`, enviando `/api` para a porta do Vite (`5174`).
* **Situação Atual:** **CORRIGIDO**.
* **Evidência no Código:**
  * Em [frontend/prefeitura/vite.config.ts#L9-L16](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/vite.config.ts#L9-L16):
    ```typescript
    server: {
      proxy: {
        '/api': {
          target: env.API_PROXY_TARGET || 'http://127.0.0.1:3000',
          changeOrigin: true,
        },
      },
    }
    ```
  * Permite sobrescrita por variável de ambiente `API_PROXY_TARGET` com fallback seguro para `http://127.0.0.1:3000`.

#### 1.4. URL Utilizada pelo Login (Porta 8080)
* **Problema Anterior:** `Login_gestao.tsx` apontava para `http://localhost:8080/api/auth/login`, gerando `ECONNREFUSED` imediato.
* **Situação Atual:** **CORRIGIDO**.
* **Evidência no Código:**
  * Em [frontend/prefeitura/src/services/authService.ts#L31](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/services/authService.ts#L31), a chamada é feita para a rota relativa `enviar(request, '/api/auth/login', ...)`.
  * O proxy do Vite redireciona transparentemente para a porta `3000` do backend.

#### 1.5. Configuração de CORS no Backend
* **Problema Anterior:** `backend/src/app.ts` liberava apenas a porta `5173` (cidadão) e `3000`, bloqueando a prefeitura (`5174`).
* **Situação Atual:** **CORRIGIDO**.
* **Evidência no Código:**
  * Em [backend/src/app.ts#L28-L37](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/app.ts#L28-L37):
    ```typescript
    const origensPermitidas = process.env.ALLOWED_ORIGINS
        ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
        : [
            'http://localhost:5173',
            'http://127.0.0.1:5173',
            'http://localhost:5174', // painel da prefeitura
            'http://127.0.0.1:5174',
            'http://localhost:3000',
        ];
    ```
  * As origens `5174` foram incorporadas na lista padrão e `ALLOWED_ORIGINS` foi documentado em `backend/.env.example`.

#### 1.6. Existência e Utilização de Cliente HTTP Compartilhado
* **Problema Anterior:** Código fragmentado com `fetch` nativo duplicado e sem interceptors.
* **Situação Atual:** **PARCIALMENTE CORRIGIDO**.
* **Evidência no Código:**
  * Foi construído o cliente compartilhado `apiFetch` em [frontend/prefeitura/src/services/sessao.ts#L126-L155](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/services/sessao.ts#L126-L155).
  * O cliente intercepta requisições, anexa o cabeçalho Bearer, verifica se o token está a menos de 60 segundos de expirar (`MARGEM_RENOVACAO_MS`), executa renovação atômica via `POST /api/auth/renovar` e repete a requisição se receber 401.
  * **O que falta fazer:** Padronizar seu uso nas telas restantes (`Postagens_gestor.tsx` e futuras rotas de relatórios).

#### 1.7. Proteção das Rotas Administrativas
* **Problema Anterior:** `App.tsx` não possuía guardas de rota; URLs diretas abriam telas com mocks para qualquer usuário não autenticado.
* **Situação Atual:** **CORRIGIDO**.
* **Evidência no Código:**
  * Em [frontend/prefeitura/src/App.tsx#L22-L28](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/App.tsx#L22-L28):
    ```tsx
    <Route element={<RotaProtegida />}>
      <Route path="/home-gestor" element={<HomeGestor />} />
      <Route path="/demandas-gestor" element={<DemandasGestor />} />
      <Route path="/postagens-gestor" element={<PostagensGestor />} />
      <Route path="/relatorios-gestor" element={<RelatoriosGestor />} />
      <Route path="/perfil-gestor" element={<PerfilGestor />} />
    </Route>
    ```
  * O componente [RotaProtegida.tsx#L28-L84](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/RotaProtegida.tsx#L28-L84) valida a sessão ativa no carregamento e invoca `GET /api/admin/perfil`. Se não houver sessão ou o servidor responder `401/403`, redireciona imediatamente para `/login`.

---

### GRUPO 2: DADOS E FUNCIONALIDADES

#### 2.1. Eliminação dos Logins Simulados e Tokens Falsos
* **Problema Anterior:** Bloco `catch` em `Login_gestao.tsx` capturava qualquer erro de rede e autenticava credenciais fixas `user@example.com` com token `'mock-jwt-token-123456'`.
* **Situação Atual:** **CORRIGIDO**.
* **Evidência no Código:**
  * [Login_gestao.tsx#L46-L74](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Login_gestao.tsx#L46-L74) delega inteiramente para `autenticarPrefeitura(email, senha)`.
  * Em [authService.ts#L37-L81](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/services/authService.ts#L37-L81), o fluxo exige validação estrita do backend e consulta confirmatória ao perfil. Se falhar, lança erro com mensagem clara ("Credenciais inválidas", "Muitas tentativas (429)", etc.). Mocks foram 100% expurgados do login.

#### 2.2. Carregamento Real das Demandas
* **Problema Anterior:** `Demandas_gestor.tsx` descartava a resposta da API por causa de `if (Array.isArray(data))` e exibia 5 demandas fictícias em `useState`.
* **Situação Atual:** **CORRIGIDO**.
* **Evidência no Código:**
  * O arquivo [Demandas_gestor.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L78-L110) foi reescrito:
    * Lê diretamente `corpo.dados` (resolvendo a incompatibilidade de envelope da API);
    * Faz paginação real com cursor `proximoUltimoId` e botão "Carregar mais";
    * Filtra por status canônico (`PENDENTE`, `EM_ANALISE`, `EM_ANDAMENTO`, `CONCLUIDA`, `CANCELADA`);
    * Filtra por período e setor respeitando o RBAC (gestor escolhe setor; secretaria recebe apenas demandas do próprio setor impostas pelo backend);
    * Exibe indicador de carregamento e estado vazio real caso não haja demandas.

#### 2.3. Persistência de Alterações de Status e Comentários
* **Problema Anterior:** Alterar status apenas modificava variáveis na memória volátil do navegador.
* **Situação Atual:** **PARCIALMENTE CORRIGIDO**.
* **Evidência no Código:**
  * **Alteração de Status e Encaminhamento:** **CORRIGIDO**. Em [Demandas_gestor.tsx#L183-L210](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L183-L210), a função `atualizar` dispara `PATCH /api/admin/demandas/:id` via `apiFetch`. O backend valida o status, grava no Firestore e gera entrada de histórico com `autor_nome` e `titulo`. A tela recarrega a demanda e o histórico do banco.
  * **Comentários Livres:** **PENDENTE / REMOVIDO**. O backend municipal **não possui** coleção ou contrato para comentários livres de texto. A aba fictícia de comentários foi removida da tela de Demandas, sendo substituída pelo histórico de auditoria real.

#### 2.4. Carregamento Real dos Indicadores da Página Inicial (Home)
* **Problema Anterior:** Cards de KPI cravados em 128/34/72/22 e tabela de recentes com 4 itens fixos em JSX.
* **Situação Atual:** **CORRIGIDO**.
* **Evidência no Código:**
  * [Home_gestor.tsx#L92-L111](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Home_gestor.tsx#L92-L111) consulta simultaneamente `GET /api/admin/dashboard` e `GET /api/admin/demandas`.
  * Os dados alimentam os cards reais (`total`, `pendentes`, `emAnalise`, `emAndamento`, `resolvidas`, `canceladas`), os gráficos de rosca dinâmicos e a lista de recentes com botão de navegação direta para `/demandas-gestor?id=:id`.
  * Estado inicial exibe `—` e trata falhas de rede com mensagem e botão "Tentar novamente".

#### 2.5. Persistência de Comunicados (Postagens)
* **Problema Anterior:** `Postagens_gestor.tsx` rejeitava resposta da API e salvava postagens apenas no array do `useState`.
* **Situação Atual:** **PENDENTE**.
* **Evidência no Código:**
  * Em [Postagens_gestor.tsx#L125-L134](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Postagens_gestor.tsx#L125-L134), a consulta ainda é feita via `fetch('/api/postagens')` e mantém o teste quebrado `if (Array.isArray(data) && data.length > 0)`. Como o backend responde `{ sucesso: true, dados: [...] }`, a condição é falsa e a tela cai no mock do `catch`.
  * As funções `handleSalvarRascunho` e `handlePublicarPostagem` ([linhas 215-255](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Postagens_gestor.tsx#L215-L255)) continuam operando exclusivamente em memória com `setPostagens(...)`. Nenhuma requisição `POST /api/admin/postagens` é realizada.
* **O que falta fazer:** Integrar `Postagens_gestor.tsx` com `apiFetch`, ler `corpo.dados` e implementar chamadas `POST` e `PUT` para `/api/admin/postagens`.

#### 2.6. Carregamento dos Dados Reais do Perfil
* **Problema Anterior:** Dados do servidor cravados em "João da Silva", sem consumir dados reais.
* **Situação Atual:** **PARCIALMENTE CORRIGIDO**.
* **Evidência no Código:**
  * O cabeçalho global das telas agora consome os dados reais do usuário autenticado via `usePerfil()` ([RotaProtegida.tsx#L17](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/RotaProtegida.tsx#L17)).
  * A alteração de senha foi conectada à rota real `PUT /api/admin/perfil/senha` via `apiFetch` ([Perfil_gestor.tsx#L82](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Perfil_gestor.tsx#L82)), renovando a sessão ao receber a nova credencial.
  * **Pendente:** O formulário central de `Perfil_gestor.tsx` continua com estados hardcoded ([linhas 25-30](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Perfil_gestor.tsx#L25-L30)): `nome = 'João da Silva'`, `email = 'joao.silva@saude.gov.br'`, `matricula = 'SAU-2024-00125'`, `setor = 'Saúde'`. O botão "Salvar Informações Pessoais" ([linha 122](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Perfil_gestor.tsx#L122)) apenas fecha o modal com `setTimeout` sem chamada de API.
* **O que falta fazer:** Popular os campos do formulário com os dados de `usePerfil()` e desabilitar/remover o botão de editar informações que não possui endpoint correspondente no backend.

#### 2.7. Funcionamento da Recuperação de Senha
* **Problema Anterior:** `Recup_senha.tsx` capturava erros no `catch` e exibia mensagem de sucesso fictícia.
* **Situação Atual:** **CORRIGIDO**.
* **Evidência no Código:**
  * O serviço [authService.ts#L84-L99](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/services/authService.ts#L84-L99) dispara `POST /api/auth/recuperar-senha` e valida o retorno.
  * Em [Recup_senha.tsx#L29-L43](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Recup_senha.tsx#L29-L43), erros 400 (e-mail inválido), 429 (muitas tentativas) e quedas de rede agora geram mensagens de erro explícitas na interface. Sucesso real exibe a mensagem genérica anti-enumeração do backend.

#### 2.8. Tratamento Correto de Erros sem Falsos Sucessos
* **Problema Anterior:** Cultura generalizada de mascaramento de falhas em blocos `catch`.
* **Situação Atual:** **PARCIALMENTE CORRIGIDO**.
* **Evidência no Código:**
  * Corrigido com sucesso em Login, Recuperação de Senha, Home e Demandas (ações de status exibem alerta de erro se o PATCH falhar e recarregam o estado real).
  * **Permanece Pendente:** Em [Perfil_gestor.tsx#L122-L127](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Perfil_gestor.tsx#L122-L127), `handleSalvarPerfil` exibe `"Informações pessoais atualizadas com sucesso!"` sem disparar nenhuma requisição. Em `Postagens_gestor.tsx`, publicar exibe `"Postagem publicada com sucesso!"` gravando apenas na memória da sessão.

---

### GRUPO 3: ENDEREÇO E LOCALIZAÇÃO

#### 3.1. Preservação do Endereço no Repositório Administrativo
* **Problema Anterior:** O repositório administrativo descartava o campo `endereco` do Firestore.
* **Situação Atual:** **CORRIGIDO**.
* **Evidência no Código:**
  * Em [backend/src/models/adminDemandaModel.ts#L7](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/models/adminDemandaModel.ts#L7): O atributo `endereco: string | null` foi incluído no contrato.
  * Em [backend/src/repositories/adminDemandaRepository.ts#L14](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/adminDemandaRepository.ts#L14): O método `paraAdminDemanda` mapeia `endereco: data.endereco ?? null`.

#### 3.2. Compatibilidade entre os Campos do Backend e Frontend
* **Problema Anterior:** O frontend esperava `bairro` (inexistente no Firestore) e `categoria`, enquanto o backend enviava `endereco` e `setor`.
* **Situação Atual:** **CORRIGIDO em Demandas e Home**.
* **Evidência no Código:**
  * As interfaces de [Demandas_gestor.tsx#L9-L21](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L9-L21) e [Home_gestor.tsx#L19-L27](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Home_gestor.tsx#L19-L27) foram alinhadas com o backend (`endereco: string | null`, `setor: string | null`, `status: DemandaStatus`).
  * O campo fictício `bairro` foi eliminado dessas duas telas.
  * **Onde `bairro` ainda persiste:** Em `Postagens_gestor.tsx` e `Relatorios_gestor.tsx`.

#### 3.3. Disponibilidade e Uso de Coordenadas Geográficas (Latitude e Longitude)
* **Problema Anterior:** Coordenadas existiam no banco, mas não eram exibidas nem utilizadas no painel da prefeitura.
* **Situação Atual:** **PARCIALMENTE CORRIGIDO**.
* **Evidência no Código:**
  * Em [Demandas_gestor.tsx#L490-L499](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L490-L499), se `latitude !== null && longitude !== null`, é renderizado um link externo:
    ```tsx
    <a
      href={`https://www.google.com/maps?q=${selecionada.latitude},${selecionada.longitude}`}
      target="_blank"
      rel="noopener noreferrer"
      className="text-[#1d4ed8] font-bold underline"
    >
      Abrir no mapa
    </a>
    ```
  * **O que falta fazer:** Não foi implementado componente de mapa cartográfico interativo embutido (Leaflet/OpenStreetMap). O link abre o Google Maps em uma nova aba do navegador.

---

### GRUPO 4: RELATÓRIOS E INDICADORES

#### 4.1. Consumo de Dados Reais em Relatórios
* **Problema Anterior:** `Relatorios_gestor.tsx` era 100% estático em JSX com números cravados nos gráficos SVG.
* **Situação Atual:** **PENDENTE**.
* **Evidência no Código:**
  * O arquivo [Relatorios_gestor.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Relatorios_gestor.tsx) permanece inalterado. Não contém `useEffect`, não importa `apiFetch` e os gráficos SVG continuam com dados estáticos de maio de 2024 ("Saúde", "284 demandas", "Centro", "Jardim América").
  * O filtro de "Bairro" (inexistente no banco) continua presente no formulário.

#### 4.2. Endpoint Administrativo de Relatórios no Backend
* **Problema Anterior:** Inexistência de rota agregada para relatórios temporais avançados.
* **Situação Atual:** **PENDENTE**.
* **Evidência no Código:**
  * O backend possui unicamente `GET /api/admin/dashboard` (que atende os totais da Home).
  * Não foi criado endpoint `GET /api/admin/relatorios` com agregação por bairros, séries temporais por dia/semana ou exportação de relatórios.

---

## 3. Novos Problemas e Riscos de Regressão Identificados

Durante a análise técnica aprofundada dos commits recentes, identificamos os seguintes pontos de atenção:

### 3.1. Gargalo de Desempenho e Custo no Dashboard do Firestore
* **Arquivo:** [backend/src/controllers/adminController.ts#L47-L58](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/adminController.ts#L47-L58)
* **Código Identificado:**
  ```typescript
  // Agregações nativas com count() ...
  // shortcut: lê o campo setor de cada demanda do filtro (1 leitura por documento)
  query.select('setor').get(),
  ...
  const porSetor = contarPorSetor(setoresSnap.docs.map((d) => d.get('setor')));
  ```
* **Diagnóstico:** Para contagens de status, o código utiliza agregação nativa `count().get()` (ótimo, custo de 1 leitura por query). Porém, para calcular `porSetor`, ele executa `query.select('setor').get()`, o que baixa **todos os documentos do filtro**. Se o município possuir 10.000 demandas, essa chamada executará 10.000 leituras no Firestore a cada abertura da Home.
* **Risco:** Degradação de latência e explosão na fatura do Google Cloud Firestore quando a base de dados crescer.

### 3.2. Fotos de Teste Quebradas Apontando para `/api/upload/foto/...`
* **Arquivo:** [frontend/prefeitura/src/pages/Demandas_gestor.tsx#L535-L547](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L535-L547)
* **Diagnóstico:** As demandas de teste cadastradas anteriormente contêm URLs relativas como `/api/upload/foto/...`. Essa rota foi desenvolvida em branch separada e os arquivos estão nos discos locais de desenvolvimento. O William tratou graciosamente no frontend com evento `onError` para exibir a mensagem *"Foto indisponível no servidor no momento"*, impedindo a quebra visual da página, mas o armazenamento de anexos em produção exigirá bucket compartilhado (Firebase Storage).

### 3.3. Inconsistência nos Índices Compostos do Firestore
* **Diagnóstico do Registro GB-015:** Consultas administrativas que combinam `where('setor', '==', ...)` ou `where('status', 'in', ...)` com `orderBy('data_criacao', 'desc')` exigem índices compostos no Firestore. Se um desenvolvedor rodar o projeto localmente contra um projeto novo do Firebase sem executar `npm --prefix backend run deploy:indexes`, as rotas `/api/admin/demandas` e `/api/admin/dashboard` responderão com erro `500 FAILED_PRECONDITION`.

---

## 4. Síntese Comparativa da Evolução

### 4.1. O que William Já Resolveu com Sucesso
1. **Infraestrutura e Conectividade:** Proxy Vite configurado, portas inválidas (8080) erradicadas e CORS liberado para o painel em `localhost:5174`.
2. **Autenticação Real e Resiliente:** Sessão unificada (`sessao.ts`), renovação atômica via refresh token, eliminação de tokens falsos e proteção de todas as rotas com `RotaProtegida`.
3. **Segurança de Entrada e Anti-Enumeração:** Recuperação de senha e login com rate limit (30 req/min por IP), validação de payload e mascaramento de erros internos do servidor.
4. **Demandas e Dashboard com Dados Reais:**
   * `Home_gestor.tsx` e `Demandas_gestor.tsx` totalmente funcionais com dados do Firestore;
   * Ações de mudar status e concluir salvando no banco via `PATCH /api/admin/demandas/:id`;
   * Histórico de auditoria real gravando nome do servidor;
   * Preservação do `endereco` e coordenadas em `AdminDemanda`;
   * Isolamento estrito por setor no RBAC para secretarias.

### 4.2. O que Continua Pendente
1. **Postagens Públicas (`Postagens_gestor.tsx`):** Ainda usa `fetch` sem token, rejeita o envelope da API por causa de `Array.isArray` e publica apenas em memória local.
2. **Relatórios (`Relatorios_gestor.tsx`):** Permanece 100% estático em JSX com dados fictícios de maio de 2024 e filtro de bairro; inexiste rota agregada de relatórios no backend.
3. **Formulário de Perfil (`Perfil_gestor.tsx`):** Cards centrais continuam com dados hardcoded ("João da Silva") e o botão de salvar perfil apenas fecha o modal com falso sucesso.
4. **Mapa Cartográfico Interativo:** A tela de demandas utiliza link externo do Google Maps; falta componente de mapa interativo embutido na aplicação.
5. **Comentários Livres na Demanda:** Funcionalidade não suportada pelo modelo de dados do backend.

---

## 5. Próximas Prioridades Recomendadas

1. **Prioridade 1 (Imediata): Conectar `Postagens_gestor.tsx` à API Real**
   * Migrar para `apiFetch`, desempacotar `corpo.dados` e integrar os métodos de criar/editar comunicados com as rotas `GET /api/postagens` e `POST /api/admin/postagens`.
2. **Prioridade 2: Saneamento da Tela de Perfil (`Perfil_gestor.tsx`)**
   * Preencher os dados do gestor a partir de `usePerfil()`, eliminando o estado hardcoded "João da Silva", e desabilitar o botão de salvar perfil até a existência de rota backend para atualização de cadastro.
3. **Prioridade 3: Modelagem da Rota e Tela de Relatórios (`Relatorios_gestor.tsx`)**
   * Criar endpoint `GET /api/admin/relatorios` no backend com agregações eficientes e conectar aos gráficos da tela, removendo o seletor de "Bairro".
4. **Prioridade 4: Otimização de Leitura no Firestore (`contarPorSetor`)**
   * Substituir o `select('setor').get()` por contagens agregadas ou armazenar estatísticas sumarizadas, preparando o backend para suportar escala sem explosão de custos de I/O.
5. **Prioridade 5: Integração da Nova Classificação Inteligente de Setores**
   * Aproveitar que o William implementou o isolamento de secretarias e o dashboard por setor para plugar a nova classificação de setores (baseada no plano ONNX e Fichas de Competência), eliminando as limitações do Regex atual.
