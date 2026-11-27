# AUDITORIA TÉCNICA DE PRÉ-DEPLOY — FALA CIDADÃO
**Data:** 23 de novembro de 2026  
**Responsável:** Engenheiro de Software Sênior & Arquiteto de Soluções  
**Objetivo:** Avaliação técnica de prontidão e viabilidade de disponibilização integral na internet (Vercel / Firebase / Node.js) para apresentação acadêmica  
**Status do Repositório:** Investigação pura (nenhum arquivo de código ou configuração foi modificado)

---

## 1. RESUMO EXECUTIVO

A auditoria de pré-deploy realizada no monorepo do **Fala Cidadão** revelou uma arquitetura robusta e bem concebida para execução local (com forte separação de domínios, tipagem estrita com TypeScript, validações de segurança LGPD para CPF, controle de concorrência com OCC em transações Firestore e um classificador semântico ONNX calibrado).

Contudo, **o sistema NÃO está pronto para deploy imediato em produção e é TECNICAMENTE INCOMPATÍVEL com a hospedagem integral em Vercel Functions (Arquitetura A)**, devido a impedimentos arquiteturais e de runtime intransponíveis sem a mutilação do sistema:

1. **Incompatibilidade Crítica do Backend com Vercel Functions:**
   - **Tamanho do Bundle:** O modelo ONNX quantizado (`112,83 MB`), tokenizer (`16,29 MB`), base de embeddings (`4,92 MB`) e a pasta `node_modules` com runtime nativo (`387,6 MB`) somam mais de **520 MB**, violando o limite rígido e irrevogável de **250 MB descompactado** (ou 50 MB zipado) imposto pelo runtime Serverless da AWS/Vercel.
   - **Ciclo de Vida Serverless vs. Tarefas Assíncronas:** O classificador inteligente depende de um worker em segundo plano (`classificadorWorker.ts`) baseado em fila em memória (`Set`, `Array`), `setImmediate` e drenagem contínua via `setInterval`. Em ambientes Serverless/Vercel Functions, a execução da CPU é congelada (*freeze*) imediatamente após o encerramento da resposta HTTP, abortando ou descartando silenciosamente a classificação das demandas.
   - **Cold Start e Timeout:** A inicialização do pipeline ONNX e a vetorização dos 15 setores oficiais consomem entre 6 e 10 segundos em CPU, o que provocaria estouro do timeout padrão de 10-15s da Vercel (Hobby Tier) gerando erros `504 Gateway Timeout`.
   - **Armazenamento de Arquivos Local (Uploads):** O módulo de uploads (`storageService.ts`) grava arquivos diretamente em `uploads/` no sistema de arquivos local (`fs.writeFile`) e os serve via `express.static`. Na Vercel, o sistema de arquivos é de somente leitura (`EROFS`), tornando os uploads inoperantes.

2. **Bloqueador Fatal de Execução em Produção (`npm start`):**
   - O comando de inicialização do backend em produção (`node dist/server.js`) falha instantaneamente com `ERR_MODULE_NOT_FOUND`. O pacote `@falacidadao/shared` exporta referências a arquivos `.js` que só existem como `.ts` não transpilados, funcionando apenas em ambiente de desenvolvimento com `tsx`.

3. **Artefatos de Inteligência Artificial Ignorados pelo Git:**
   - As pastas `backend/assets/models/` e `backend/assets/cache/` estão no `.gitignore`. Um deploy via Git (Vercel ou similar) não encontrará os modelos de IA, fazendo o classificador inicializar eternamente em modo de contingência/erro.

4. **Vulnerabilidades e Referências a `localhost` nos Frontends:**
   - No frontend da prefeitura, o arquivo `Login_gestao.tsx` possui um redirecionamento codificado de forma fixa para `window.location.href = 'http://localhost:5173'`.
   - Nenhum dos frontends possui configuração de redirecionamento SPA (`vercel.json`), o que gerará erros HTTP 404 em acessos diretos a rotas como `/registrar`, `/demandas`, `/home-gestor`.

**Recomendação Estratégica:** A **Arquitetura B (Híbrida)** é a única solução viável e segura para a apresentação acadêmica: hospedar os dois frontends estáticos na Vercel (com rewrites e proxies devidamente configurados) e o backend Express em uma plataforma conteinerizada persistente para Node.js (como Render, Railway, Fly.io ou Google Cloud Run com instância mínima), conectado ao Firebase Cloud real (`falacidadao-7d70e`).

---

## 2. ARQUITETURA ATUAL E IDENTIFICAÇÃO DO PROJETO

### 2.1 Identificação do Repositório
- **Branch Atual:** `feature/configuracao-ambientes-firebase`
- **Commit HEAD:** `286dd5c` (*feat(infra): centralizar configuracao dos ambientes Firebase*)
- **Estado do Git (`git status`):**
  - Modificados não commitados: `.gitignore`, `backend/src/services/classificadorSetorService.ts`
  - Arquivos não rastreados (*untracked*): scripts de avaliação semântica, relatórios de auditoria e testes experimentais em `docs/auditorias/` e `backend/scripts/`.
- **Node.js Local:** `v24.11.0`
- **NPM Local:** `11.6.1`

### 2.2 Estrutura do Monorepo
O projeto é organizado como um monorepo com pacotes isolados, mas **sem o uso de npm/yarn workspaces nativos**:
```
FalaCidadao/
├── .env / .env.example              # Configurações raiz unificadas
├── firebase.json                    # Configuração de portas dos emuladores locais
├── package.json                     # Scripts utilitários e orquestração do monorepo
├── backend/                         # API Express em TypeScript
│   ├── assets/                      # Modelos ONNX e cache de tensores (gitignored)
│   ├── firestore.indexes.json       # Definição de índices compostos
│   ├── package.json                 # Dependências e scripts do backend
│   ├── src/                         # Código-fonte da API
│   └── test/                        # Testes unitários e de integração
├── frontend/
│   ├── cidadao/                     # SPA Cidadão (Vite + React 19 + Tailwind v4 + PWA)
│   │   ├── package.json
│   │   └── src/
│   └── prefeitura/                  # SPA Prefeitura (Vite + React 19 + Tailwind v3)
│       ├── package.json
│       └── src/
├── shared/                          # Contratos TypeScript compartilhados
│   ├── contracts/                   # Enums, DTOs e catálogo de erros
│   └── package.json                 # "@falacidadao/shared" (não transpilado)
└── scripts/                         # Scripts de diagnóstico e inicialização (Node.js)
```

### 2.3 Scripts dos `package.json`

| Módulo | Script | Comando Real | Finalidade |
| :--- | :--- | :--- | :--- |
| **Raiz** | `dev` | `node scripts/start-dev.js` | Inicializa sistema completo com launcher central |
| | `dev:emulator` | `node scripts/start-dev.js --env=emulator` | Força inicialização com emuladores locais |
| | `dev:cloud` | `node scripts/start-dev.js --env=cloud` | Inicialização conectada ao Firebase Cloud |
| | `env:check` | `node scripts/check-env.js` | Diagnóstico e auditoria de portas/ambientes |
| | `test:env` | `node --test scripts/test/envManager.test.js` | Testes do gerenciador de ambiente |
| | `emulators` | `npx firebase-tools emulators:start --only firestore,auth` | Inicia emuladores locais |
| | `install:all` | `cd backend && npm i && cd ../frontend/cidadao && ...` | Instala dependências em cascata |
| **Backend** | `dev` | `nodemon --watch src -e ts --exec tsx src/server.ts` | Servidor de desenvolvimento com reload |
| | `build` | `tsc` | Compilação TypeScript para `dist/` |
| | `start` | `node dist/server.js` | Inicialização de produção (atualmente quebrada) |
| | `test` | `tsx --test test/**/*.test.ts` | Execução de testes automatizados |
| | `setup:models` | `tsx scripts/setupModels.ts` | Download e preparação dos modelos ONNX |
| **Cidadão** | `dev` | `vite` | Servidor local Vite na porta 5173 |
| | `build` | `tsc -b && vite build` | Type-check e build de produção para `dist/` |
| | `test` | `npx tsx --test test/**/*.test.ts` | Testes unitários do frontend |
| **Prefeitura** | `dev` | `vite --port 5174` | Servidor local Vite na porta 5174 |
| | `build` | `tsc -b && vite build` | Type-check e build de produção para `dist/` |
| | *test* | *(Ausente no package.json)* | Testes existem em `test/`, mas sem script |

---

## 3. SITUAÇÃO DOS DOIS FRONTENDS

### 3.1 Portal do Cidadão (`frontend/cidadao`)
- **Framework & Versão:** React 19.2.5, Vite 8.0.10, Tailwind CSS 4.3.2 (`@tailwindcss/vite`), `react-router-dom` 7.18.1, PWA (`vite-plugin-pwa` 1.3.0).
- **Comando de Build:** `tsc -b && vite build` -> **Sucesso comprovado** (gera pasta `dist/` em ~400ms, com chunks de 372 KB JS e 37 KB CSS).
- **Consumo de API:** Centralizado em `src/services/api.ts` utilizando Axios. Configurado com fallback dinâmico:
  ```typescript
  baseURL: (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) || '/api'
  ```
- **Auditoria de `localhost`:** Nenhuma referência estática a `localhost` ou `127.0.0.1` encontrada no código-fonte.
- **Roteamento & Fallback SPA:** Utiliza `BrowserRouter` do React Router. **Não há `vercel.json`** na pasta. Em um deploy na Vercel, o acesso direto a `/registrar`, `/confirmacao`, `/acessar`, `/demandas` e `/avisos` resultará em erro **HTTP 404** ao recarregar a página.
- **Uploads:** O serviço `uploadService.ts` envia a foto via `POST /upload` como `multipart/form-data` e recebe a URL final do backend.
- **Dependência de `@falacidadao/shared`:** Configurada via Vite alias em `vite.config.ts`:
  ```typescript
  alias: { '@falacidadao/shared': path.resolve(__dirname, '../../shared/contracts') }
  ```
  Isso funciona durante o build local, mas em monorepos na Vercel exige que a raiz do repositório esteja acessível durante o deploy.

### 3.2 Painel da Prefeitura (`frontend/prefeitura`)
- **Framework & Versão:** React 19.2.5, Vite 8.0.10, Tailwind CSS 3.4.19 (PostCSS/Autoprefixer), `react-router-dom` 7.18.3.
- **Comando de Build:** `tsc -b && vite build` -> **Sucesso comprovado** (gera pasta `dist/` em ~2.3s).
- **Consumo de API:** Implementação baseada em `fetch` nativo com interceptor customizado de token (`apiFetch` em `sessao.ts`). Utiliza rotas relativas (`/api/auth/login`, `/api/admin/perfil`, `/api/admin/demandas`, etc.).
- **Auditoria de `localhost` — PROBLEMA GRAVE ENCONTRADO:**
  - No arquivo `frontend/prefeitura/src/pages/Login_gestao.tsx`, linha 77:
    ```typescript
    const handleVoltarCidadao = () => {
      window.location.href = 'http://localhost:5173';
    };
    ```
    Em ambiente de produção na internet, o clique no botão "Voltar ao Cidadão" redirecionará o usuário para a máquina local dele, rompendo a navegação da apresentação.
- **Autenticação & Sessão Administrativa:**
  - O fluxo autentica via `POST /api/auth/login` e valida a autorização via `GET /api/admin/perfil`.
  - Exige perfis `gestor` ou `secretaria` gravados no Firestore.
  - Implementa renovação automática de token (`POST /api/auth/renovar`) e proteção de rotas com `RotaProtegida.tsx`.
- **Roteamento & Fallback SPA:** Utiliza `BrowserRouter`. Também **não possui `vercel.json`**. Qualquer recarregamento de página em `/home-gestor`, `/demandas-gestor`, `/relatorios-gestor` responderá **HTTP 404** na Vercel.

---

## 4. SITUAÇÃO DO BACKEND (EXPRESS / TYPESCRIPT)

### 4.1 Estrutura e Ponto de Entrada
- **Separação Arquitetural:** Existe correta separação entre o app Express (`src/app.ts`) e a inicialização de rede (`src/server.ts`). O arquivo `app.ts` exporta a instância `app`.
- **Rotas e Middlewares:**
  - Middlewares ativos: `securityHeaders` (Helmet-like customizado), CORS estrito, `express.json()`, `express.static('/uploads')`, rate limiting por IP e por CPF, proteção contra bots (`captchaGuard`) e controle de idempotência (`idempotencyGuard`).
  - Tratamento global de erros: `src/middleware/errorHandler.ts` converte `AppError` e exceções não mapeadas em respostas padronizadas com catálogo de erros da pasta `shared`.
  - Documentação Swagger: Ativa em `/api-docs` (`swagger-ui-express`).

### 4.2 Falha Fatal de Build e Inicialização de Produção
Ao executar o comando de produção `npm start` (`node dist/server.js`), o processo aborta imediatamente com o seguinte erro:
```
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '.../shared/contracts/demandaStatus.js' 
imported from .../shared/contracts/index.ts
```
**Causa Raiz:** O backend compila via `tsc` gerando código JavaScript em `dist/`. Contudo, as importações de `@falacidadao/shared` apontam para o arquivo de entrada `shared/contracts/index.ts`. O pacote `shared` contém apenas arquivos TypeScript puros e nunca foi compilado. O Node.js padrão em modo ESM não consegue resolver os imports `.js` gerados apontando para fontes `.ts`.

### 4.3 Incompatibilidade com Vercel Functions
O backend **não pode ser executado como uma Vercel Function** pelos seguintes motivos fundamentais:

1. **Processos Persistentes e Timers de Fundo:**
   Em `server.ts`:
   ```typescript
   classificadorWorker.iniciarDrenagemPeriodica(); // setInterval a cada 30 segundos
   ```
   E em `demandaService.ts`:
   ```typescript
   classificadorWorker.enfileirarClassificacao(id, descricao, protocolo, setorSugerido);
   ```
   Vercel Functions são efêmeras e *stateless*. Ao retornar a resposta HTTP `res.status(201).json(...)`, o contêiner congela a CPU imediatamente. A fila em memória (`filaTarefas`) é interrompida ou destruída antes que a inferência ONNX seja concluída.
2. **Dependência do Sistema de Arquivos Local (Uploads):**
   `storageService.ts` grava fotos em `path.resolve(process.cwd(), 'uploads')`. O ambiente Serverless da Vercel possui sistema de arquivos de **somente leitura** (exceto `/tmp`, que é volátil e isolado por invocação). Uploads de fotos falharão com erro `EROFS`.
3. **Falta de Rota de Health Check Oficial:**
   Existe apenas uma rota raiz de teste (`app.get('/', ...)` que devolve uma string pura). Não há endpoint estruturado `/health` ou `/api/health` para monitoramento de liveness/readiness.
4. **Dependência de Arquivos TypeScript no Swagger:**
   Em `swagger.ts`, as APIs são lidas dinamicamente com glob: `apis: ['./src/routes/*.ts', './src/controllers/*.ts']`. Em uma imagem de produção ou contêiner onde apenas `dist/` é implantado, a documentação Swagger quebra ou fica em branco.

---

## 5. SITUAÇÃO DO FIREBASE

### 5.1 Inicialização e Isolamento de Ambientes
A inicialização em `src/config/firebase.ts` adota um controle de segurança defensivo excelente:
- **Modo Emulator:** Ativado via `FIREBASE_ENV=emulator` ou pelas variáveis de host. Requer obrigatoriamente prefixo `demo-` no `FIREBASE_PROJECT_ID` (garantindo que o Google Cloud rejeite qualquer conexão de rede acidental) e remove chaves de service account da memória.
- **Modo Cloud:** Requer credenciais explícitas (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_API_KEY`).
- **Trava de Produção:** Caso o projeto seja identificado como produção (`falacidadao-7d70e` ou `NODE_ENV=production`), o backend recusa iniciar a menos que a flag `CONFIRM_FIREBASE_CLOUD=true` esteja presente no ambiente.

### 5.2 Segurança de Dados e Criptografia
- O CPF do cidadão não é armazenado em texto plano. É gerado um hash determinístico (`cpf_hash`) utilizando algoritmo HMAC com segredo criptográfico (`CPF_PEPPER`), e os dados sensíveis são cifrados via AES-256-GCM com chave simétrica (`CPF_CIPHER_KEY`).
- As rotas públicas mascaram o CPF (apenas os últimos 2 dígitos são exibidos).

### 5.3 Regras de Segurança do Firestore (`firestore.rules`)
- **PROBLEMA CRÍTICO:** **Não existe arquivo `firestore.rules` no repositório.**
- Como o backend utiliza o Firebase Admin SDK, ele ignora as regras de segurança e tem acesso total irrestrito (privilegiado). No entanto, caso as regras padrão no console do Firebase estejam configuradas em modo de teste (`allow read, write: if true;`) ou expiradas, o banco de dados na nuvem pode estar exposto a qualquer cliente web que utilize o `FIREBASE_PROJECT_ID`.

### 5.4 Índices Compostos do Firestore
- O arquivo `backend/firestore.indexes.json` define 8 índices compostos essenciais para ordenação cronológica de demandas por setor, status e CPF hash.
- **Risco:** Antes de ligar o sistema ao Firebase Cloud de produção, esses índices **precisam ser implantados via `firebase deploy --only firestore:indexes`**, caso contrário as consultas de filtro do painel da prefeitura retornarão erro `FAILED_PRECONDITION (no matching index found)`.

### 5.5 Autenticação Administrativa e Usuários
- A autenticação administrativa consome a API REST do Identity Toolkit (`accounts:signInWithPassword`) e exige que o usuário exista tanto no Firebase Authentication quanto na coleção `usuarios` do Firestore.
- O script `backend/scripts/seedEmulator.ts` possui uma trava de segurança que **proíbe sua execução fora do modo Emulator** (`if (!isEmulatorMode) process.exit(1)`). Portanto, no Firebase Cloud de produção, os usuários administrativos (`gestor@prefeitura.gov.br`, etc.) devem ser criados manualmente no console ou via script administrativo dedicado.

---

## 6. AUDITORIA DO CLASSIFICADOR INTELIGENTE (ONNX & TRANSFORMERS)

O classificador inteligente é um componente central do projeto, responsável por sugerir a secretaria competente para cada demanda com base em processamento de linguagem natural (NLP).

### 6.1 Análise dos Artefatos do Modelo

| Arquivo | Localização | Tamanho | Finalidade |
| :--- | :--- | :--- | :--- |
| `model_quantized.onnx` | `backend/assets/models/Xenova/.../onnx/` | **112,83 MB** | Modelo MiniLM L12 v2 quantizado em int8 |
| `tokenizer.json` | `backend/assets/models/Xenova/.../` | **16,29 MB** | Vocabulário e regras do tokenizador |
| `config.json` | `backend/assets/models/Xenova/.../` | **0,67 KB** | Configuração da arquitetura Transformer |
| `tokenizer_config.json` | `backend/assets/models/Xenova/.../` | **0,50 KB** | Configuração dos tokens especiais |
| `exemplares_embeddings_v2.json` | `backend/assets/cache/` | **4,92 MB** | Tensores pré-computados de frases de treino |
| **Total de Artefatos de IA** | | **134,04 MB** | |

### 6.2 Avaliação Técnica de Viabilidade na Vercel

1. **Exclusão no Controle de Versão (`.gitignore`):**
   No `.gitignore` raiz, as linhas 23-24 declaram:
   ```gitignore
   backend/assets/models/
   backend/assets/cache/
   ```
   Esses arquivos **não sobem para o GitHub**. Durante um deploy automático na Vercel a partir do Git, o diretório de modelos estará vazio. O código possui a seguinte proteção em `classificadorSetorService.ts`:
   ```typescript
   env.allowRemoteModels = false; // Proíbe download remoto em runtime
   if (!fs.existsSync(onnxFile) || !fs.existsSync(tokenizerFile)) {
       throw new Error('Artefatos locais do modelo não encontrados...');
   }
   ```
   Resultado na Vercel: o classificador falhará sempre na inicialização e o backend operará permanentemente em modo de contingência (`triagem_manual`), perdendo toda a capacidade inteligente da apresentação.

2. **Estouro do Limite de Tamanho da Vercel Function:**
   - Limite máximo da Vercel / AWS Lambda: **250 MB descompactado**.
   - Tamanho real do backend: `node_modules` (`387,6 MB`) + modelos ONNX (`134,0 MB`) = **521,6 MB**.
   - O deploy como Vercel Function será rejeitado com erro de limite de tamanho de pacote excedido.

3. **Consumo de Memória e Tempo de CPU (Cold Start):**
   - O carregamento da biblioteca `@xenova/transformers`, carregamento do arquivo ONNX de 112 MB para a memória RAM e a vetorização dos 15 setores oficiais consome cerca de **6.440 ms** (6,4 segundos) na CPU local e exige entre **450 MB e 650 MB de memória RAM**.
   - No plano Hobby da Vercel, o timeout de uma função é de 10 a 15 segundos. Se uma requisição disparar o *cold start*, a combinação do carregamento do modelo com a consulta externa ao Firebase estourará o timeout da plataforma.

4. **Conclusão sobre o Classificador:**
   O classificador inteligente **NÃO PODE** rodar em Vercel Functions. Ele foi projetado e otimizado para um processo Node.js persistente, onde o modelo é carregado uma única vez na subida do servidor (*warm-up* de boot) e permanece aquecido em memória RAM para responder inferências subsequentes em menos de 50 milissegundos.

---

## 7. PROBLEMAS ENCONTRADOS E RISCOS DE SEGURANÇA

A tabela abaixo sintetiza todos os problemas identificados, com classificação estrita de gravidade e impacto.

| ID | Arquivo / Localização | Evidência Encontrada | Impacto | Gravidade | Correção Recomendada |
| :---: | :--- | :--- | :--- | :---: | :--- |
| **PB-01** | `shared/contracts/index.ts` e `backend/dist/server.js` | `node dist/server.js` falha com `Cannot find module ... demandaStatus.js` | O backend não inicia em produção (`npm start` inutilizável) | **CRÍTICA** | Criar script de build para o pacote `shared` compilando TS para JS ou integrar bundle no build do backend |
| **PB-02** | `backend/assets/models/` e `.gitignore` | Pastas de modelos ignoradas no Git; dependências somam > 520 MB | Impossível implantar o backend inteligente na Vercel | **CRÍTICA** | Manter o backend em hospedagem conteinerizada persistente (Render/Railway/Docker) com os artefatos presentes |
| **PB-03** | `backend/src/services/storageService.ts` | Upload de fotos gravado no disco local `uploads/` | Em ambiente serverless ou containers efêmeros as fotos somem ou o upload dá `EROFS` | **CRÍTICA** | Para apresentação rápida, usar container persistente com volume; idealmente migrar para Firebase Cloud Storage |
| **PB-04** | `backend/src/services/classificadorWorker.ts` | Uso de `setInterval` e fila em memória `Set`/`Array` | Em serverless a execução é congelada e o processamento assíncrono é descartado | **ALTA** | Exige processo Node.js de longa duração (execução contínua) |
| **PB-05** | `frontend/prefeitura/src/pages/Login_gestao.tsx:77` | `window.location.href = 'http://localhost:5173'` | Clique em "Voltar ao Cidadão" redireciona para a máquina local do usuário | **ALTA** | Substituir URL hardcoded por variável de ambiente `VITE_CIDADAO_URL` com fallback relativo |
| **PB-06** | `frontend/cidadao` e `frontend/prefeitura` | Ausência de `vercel.json` com regras de rewrite | Qualquer F5/refresh em rotas que não sejam `/` retornará HTTP 404 | **ALTA** | Adicionar `vercel.json` em ambos os frontends com rewrite para `/index.html` |
| **PB-07** | `backend/src/app.ts:29-37` | CORS padrão inclui apenas origens `localhost` se `ALLOWED_ORIGINS` faltar | Se implantado sem variável explícita, o backend bloqueia chamadas dos frontends na web | **ALTA** | Configurar `ALLOWED_ORIGINS` em produção contendo os domínios reais da Vercel |
| **PB-08** | Raiz e backend | Ausência do arquivo `firestore.rules` | O banco de dados Cloud pode estar vulnerável ou desprotegido para acessos diretos | **MÉDIA** | Definir regras no console Firebase bloqueando leituras/escritas públicas diretas via client SDK |
| **PB-09** | `backend/src/swagger.ts:18` | `apis: ['./src/routes/*.ts']` aponta para arquivos `.ts` e host `localhost:3000` | Swagger UI fica indisponível ou vazio quando executado a partir do código compilado `dist/` | **MÉDIA** | Ajustar `swagger.ts` para ler `./dist/routes/*.js` ou compilar documentação estática |
| **PB-10** | `frontend/prefeitura/package.json` | Ausência de script `"test"` | Dificulta a validação contínua automatizada do painel da prefeitura | **BAIXA** | Adicionar `"test": "tsx --test test/**/*.test.ts"` ao `package.json` da prefeitura |

---

## 8. COMPATIBILIDADE COM A VERCEL E COMPARAÇÃO DE ARQUITETURAS

### 8.1 Matriz de Compatibilidade Técnica

| Componente | Hospedagem na Vercel | Limitações / Bloqueios Encontrados |
| :--- | :---: | :--- |
| **Frontend Cidadão** | **100% Compatível** | Requer `vercel.json` para fallback SPA e apontamento da API para a URL de produção |
| **Frontend Prefeitura** | **100% Compatível** | Requer `vercel.json`, correção do link para o Cidadão e apontamento da API |
| **Backend Express (Core)** | **Parcialmente Compatível** | Exige adaptação para handler serverless (`export default app`) e remoção de `app.listen()` |
| **Upload de Fotos** | **INCOMPATÍVEL** | Sistema de arquivos da Vercel é *read-only*. Gravação em disco local falha |
| **Classificador ONNX** | **INCOMPATÍVEL** | Bundle excede 520 MB (limite Vercel: 250 MB); Cold start excede 6-10s; Fila assíncrona é congelada |

### 8.2 Comparação Técnica das Duas Arquiteturas

```
┌─────────────────────────────────────────────────────────────────────────────────┐
│ ARQUITETURA A: 100% Vercel (Functions + SPAs)                                   │
│                                                                                 │
│  [Cidadão SPA] ──┐                                                              │
│  (Vercel Edge)   │                                                              │
│                  ├──> [Vercel Functions (Express)] ──> [Firebase Cloud]         │
│  [Prefeitura]  ──┘    ❌ Bundle > 520 MB (Rejeitado)                            │
│  (Vercel Edge)        ❌ Cold Start > 10s (Timeout)                             │
│                       ❌ Worker congela (Sem IA assíncrona)                     │
│                       ❌ Uploads em disco local quebram                         │
└─────────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────────┐
│ ARQUITETURA B: Híbrida Recomendada (SPAs na Vercel + Node.js Persistente)       │
│                                                                                 │
│  [Cidadão SPA] ──┐ (HTTPS / CDN Global)                                         │
│  (Vercel CDN)    │                                                              │
│                  ├──> [Backend Node.js Persistente] ──> [Firebase Cloud]        │
│  [Prefeitura]  ──┘    (Render / Railway / VPS)           • Firestore real       │
│  (Vercel CDN)         ✔ Modelo ONNX aquecido em RAM      • Auth real            │
│                       ✔ Worker assíncrono ativo          • Índices construídos  │
│                       ✔ Zero Cold Start nas demandas                            │
└─────────────────────────────────────────────────────────────────────────────────┘
```

| Critério de Avaliação | Arquitetura A (100% Vercel) | Arquitetura B (Vercel + Node.js Persistente) |
| :--- | :--- | :--- |
| **Viabilidade Técnica** | **Inviável** sem mutilar o classificador de IA e os uploads | **Totalmente Viável** mantendo 100% das funções do projeto |
| **Classificador de IA** | Inoperante (falha de bundle, timeout ou falta de modelos) | **Opera com alto desempenho** (< 50ms por inferência) |
| **Integridade dos Uploads** | Falha com erro `EROFS` (sistema de arquivos read-only) | Funciona normalmente com armazenamento persistente |
| **Complexidade de Deploy** | Altíssima (exigiria reescrever arquitetura para serverless) | **Baixa** (frontends em Vite padrão + contêiner Node padrão) |
| **Risco na Apresentação** | **Crítico:** alta probabilidade de erro 504 Gateway Timeout | **Mínimo:** ambiente aquecido e idêntico ao de homologação |
| **Custo para Apresentação** | Gratuito (Plano Hobby Vercel) | **Gratuito ou desprezível** (Free tiers do Render/Railway) |

---

## 9. LISTA DE AJUSTES NECESSÁRIOS (PRÉ-DEPLOY)

Para tornar o sistema pronto para publicação, os seguintes passos técnicos devem ser executados (em etapa posterior à presente auditoria):

### Ajustes no Backend e Shared:
1. **Compilação do `@falacidadao/shared`:**
   - Adicionar configuração de build no pacote `shared` (gerando arquivos `.js` e `.d.ts` na pasta `shared/dist`) e atualizar `shared/package.json` para apontar `main` e `exports` para os arquivos transpilados.
2. **Correção do Swagger em Produção:**
   - Em `swagger.ts`, ajustar a resolução de arquivos para incluir `./dist/routes/*.js` e `./dist/controllers/*.js`.
3. **Criação de Endpoint de Health Check:**
   - Adicionar rota `GET /api/health` respondendo status `200 OK`, uptime e estado do classificador em JSON.
4. **Variáveis de Ambiente do Backend:**
   - Configurar no provedor de hospedagem:
     - `NODE_ENV=production`
     - `FIREBASE_ENV=cloud`
     - `CONFIRM_FIREBASE_CLOUD=true`
     - `FIREBASE_PROJECT_ID=falacidadao-7d70e`
     - `FIREBASE_CLIENT_EMAIL=...`
     - `FIREBASE_PRIVATE_KEY=...`
     - `FIREBASE_API_KEY=...`
     - `CPF_PEPPER=...` (chave forte de produção)
     - `CPF_CIPHER_KEY=...` (64 caracteres hex)
     - `ALLOWED_ORIGINS=https://falacidadao.vercel.app,https://prefeitura-falacidadao.vercel.app`
     - `API_BASE_URL=https://api-falacidadao...` (URL real para servir os uploads)

### Ajustes nos Frontends:
1. **Configuração de `vercel.json` (Ambos os frontends):**
   - Criar arquivo `vercel.json` em `frontend/cidadao` e `frontend/prefeitura` com a diretiva de rewrite:
     ```json
     {
       "rewrites": [
         { "source": "/(.*)", "destination": "/index.html" }
       ]
     }
     ```
2. **Correção do Redirecionamento na Prefeitura:**
   - Em `frontend/prefeitura/src/pages/Login_gestao.tsx`, substituir `http://localhost:5173` pelo consumo da variável de ambiente `import.meta.env.VITE_CIDADAO_URL`.
3. **Variáveis de Ambiente na Vercel:**
   - Frontend Cidadão: `VITE_API_URL=https://api-falacidadao.../api`, `VITE_FIREBASE_PROJECT_ID=falacidadao-7d70e`.
   - Frontend Prefeitura: `VITE_API_URL=https://api-falacidadao.../api`, `VITE_CIDADAO_URL=https://falacidadao.vercel.app`.

### Ajustes no Firebase Cloud:
1. **Deploy de Índices:**
   - Executar `firebase deploy --only firestore:indexes` para construir os 8 índices compostos no projeto `falacidadao-7d70e`.
2. **Criação de Usuários Administrativos Iniciais:**
   - Criar no console Firebase Auth o usuário `gestor@prefeitura.gov.br` e provisionar o documento na coleção `usuarios` do Firestore com `{ tipo: "gestor", nome: "Gestor Geral", email: "..." }`.
3. **Definição de Regras de Segurança Básicas:**
   - No console do Firestore, aplicar regra bloqueando leituras diretas via cliente (`allow read, write: if false;`), garantindo que apenas a API via Admin SDK tenha acesso aos dados.

---

## 10. PLANO DE IMPLANTAÇÃO RECOMENDADO

Para garantir estabilidade absoluta durante a apresentação acadêmica, siga este roteiro de implantação em fases:

```
┌────────────────────────────────────────────────────────────────────────┐
│ ETAPA 1: Preparação do Firebase Cloud                                  │
│ 1. Ativar Authentication (Email/Password) no projeto falacidadao-7d70e │
│ 2. Fazer deploy dos índices: firebase deploy --only firestore:indexes  │
│ 3. Criar usuário gestor no Auth e na coleção usuarios do Firestore    │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
┌───────────────────────────────────▼────────────────────────────────────┐
│ ETAPA 2: Deploy do Backend (Render / Railway / Cloud Run)              │
│ 1. Gerar build do pacote shared                                        │
│ 2. Subir imagem/código com pasta backend/assets/models presente        │
│ 3. Configurar variáveis de produção (CONFIRM_FIREBASE_CLOUD=true, etc) │
│ 4. Validar boot e warm-up do modelo ONNX nos logs                      │
│ 5. Validar rota de health check e conectividade com Firestore          │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
┌───────────────────────────────────▼────────────────────────────────────┐
│ ETAPA 3: Deploy dos Frontends na Vercel                                │
│ 1. Criar projeto "falacidadao-cidadao" apontando root para frontend/   │
│ 2. Criar projeto "falacidadao-prefeitura"                              │
│ 3. Configurar variáveis VITE_API_URL apontando para o backend da Etapa 2│
│ 4. Adicionar vercel.json para suporte a rotas SPA                     │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
┌───────────────────────────────────▼────────────────────────────────────┐
│ ETAPA 4: Validação Integrada E2E                                       │
│ 1. Executar checklist pós-deploy                                       │
│ 2. Simular fluxo completo: Cidadão cadastra -> IA classifica ->        │
│    Gestor aprova/revisa no painel da prefeitura                        │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 11. CHECKLIST DE VALIDAÇÃO PÓS-DEPLOY

Antes de iniciar a apresentação oficial da banca acadêmica, realize esta verificação ponta a ponta:

- [ ] **Health Check da API:** Acessar a URL do backend e receber status online sem erros.
- [ ] **Acesso ao Portal Cidadão (HTTPS):** Abrir a URL da Vercel; recarregar a página em `/registrar` e constatar que a rota carrega sem erro 404.
- [ ] **Criação de Ocorrência com Foto e GPS:**
  - Registrar uma demanda teste com anexo de foto e captura de localização.
  - Verificar se o protocolo de 10 dígitos (ex: `2026000001`) é gerado na tela de confirmação.
- [ ] **Classificação Automática por IA:**
  - Aguardar 5 segundos após o envio da demanda.
  - Verificar no painel de logs do backend se a inferência do classificador ONNX foi executada e se o setor foi sugerido com score e margem calculados.
- [ ] **Consulta pelo Cidadão:**
  - Acessar `/acessar` no portal do cidadão com CPF e protocolo gerados.
  - Verificar se a demanda é retornada com histórico inicial e status `PENDENTE`.
- [ ] **Login Administrativo no Painel da Prefeitura:**
  - Acessar a URL da prefeitura na Vercel; testar F5 em `/login`.
  - Efetuar login com as credenciais administrativas criadas.
  - Confirmar redirecionamento bem-sucedido para `/home-gestor`.
- [ ] **Painel de Demandas e Sugestão da IA:**
  - Abrir a demanda recém-criada em `/demandas-gestor`.
  - Constatar que a foto enviada pelo cidadão é exibida corretamente.
  - Verificar se o card de sugestão inteligente exibe o setor sugerido pela IA e o nível de confiança.
- [ ] **Fluxo de Triagem e Feedback:**
  - Alterar o status da demanda (ex: para `EM_ANDAMENTO`) ou alterar o setor.
  - Confirmar que a atualização persiste no Firestore e gera registro no histórico.
- [ ] **Teste de Redirecionamento:**
  - Clicar no botão de navegação para o Portal do Cidadão no login da prefeitura e verificar se o destino é a URL real de produção da Vercel (e não `localhost`).

---

## 12. PARECER TÉCNICO FINAL

Respondendo de forma objetiva e direta às questões formuladas para a auditoria:

1. **Os dois frontends estão prontos para produção?**  
   **Quase prontos.** Ambos compilam perfeitamente e funcionam bem, mas exigem a inclusão do arquivo `vercel.json` para evitar erros 404 de SPA ao recarregar rotas, além da remoção de uma referência fixa a `localhost:5173` no botão de navegação do painel da prefeitura.

2. **O backend pode funcionar na Vercel?**  
   **Não.** O backend Express atual possui dependência de workers em segundo plano (`setInterval`, fila em memória), dependência de sistema de arquivos local para gravação de fotos (`uploads/`) e um pipeline de IA cujo bundle e consumo de CPU violam os limites da Vercel Functions.

3. **É possível hospedar o sistema inteiro na Vercel?**  
   **Não, sem desfigurar o projeto.** Hospedar o sistema inteiro na Vercel exigiria desativar o classificador inteligente ONNX, desativar o processamento assíncrono em segundo plano e reescrever o armazenamento de fotos para um bucket externo de nuvem.

4. **O classificador ONNX é compatível com a Vercel?**  
   **Incompatível.** O modelo quantizado, tokenizador e pesos somam mais de 130 MB, que junto ao runtime Node nativo ultrapassam o teto de 250 MB da AWS/Vercel. Além disso, os modelos estão no `.gitignore` (não sobem pelo Git) e o tempo de inicialização (6 a 10s) provocaria estouro de timeout (*cold start* excessivo).

5. **O Firebase está preparado para produção?**  
   **Parcialmente.** A lógica de código no backend está muito bem protegida (diferenciação estrita de emulador, travas de produção e criptografia de CPF). No entanto, o banco de dados de nuvem real (`falacidadao-7d70e`) necessita do deploy prévio dos índices compostos (`firestore.indexes.json`) e do provisionamento dos usuários administrativos.

6. **Quais alterações são obrigatórias?**  
   - Corrigir a compilação do pacote `@falacidadao/shared` para destravar `node dist/server.js`.
   - Adicionar `vercel.json` em ambos os frontends.
   - Corrigir a URL estática `http://localhost:5173` em `Login_gestao.tsx`.
   - Garantir a presença dos modelos ONNX no ambiente onde o backend for executado.
   - Configurar as variáveis de ambiente de produção (CORS, URLs dos frontends e chaves Firebase).
   - Fazer o deploy dos índices compostos no Firestore.

7. **Qual arquitetura você recomenda para a apresentação?**  
   **Recomendação Categórica: Arquitetura B (Híbrida).** Frontends na Vercel (aproveitando sua excelente CDN e performance estática) e o backend Express em uma plataforma conteinerizada de processo persistente (Render, Railway, Fly.io ou VM dedicada), conectado ao Firebase Cloud.

8. **Qual seria o caminho mais seguro para disponibilizar o sistema online?**  
   Manter a integridade de todas as funcionalidades apresentadas no projeto acadêmico adotando a Arquitetura B: construir uma imagem Docker padrão do backend (com os modelos ONNX pré-carregados e volume de disco para fotos) ou implantá-lo no Render/Railway configurado como serviço web contínuo, enquanto os frontends são publicados na Vercel apontando para essa API através de HTTPS. Essa estratégia elimina o risco de timeouts, preserva o classificador inteligente em memória e garante uma demonstração estável e fluida para a banca avaliadora.
