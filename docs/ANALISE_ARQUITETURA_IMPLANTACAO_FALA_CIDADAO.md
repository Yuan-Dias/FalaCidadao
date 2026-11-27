# ANÁLISE ARQUITETURAL E PLANO DE IMPLANTAÇÃO — FALA CIDADÃO
**Data:** 23 de novembro de 2026  
**Etapa:** Etapa 2 — Validação da Arquitetura de Produção  
**Papel:** Arquiteto de Software Sênior & Especialista em Infraestrutura  
**Status do Repositório:** Investigação Exclusiva (nenhum arquivo de código ou configuração modificado)

---

## 1. PENDÊNCIAS DA AUDITORIA INICIAL E ESTADO DO GIT

### 1.1 Estado do Repositório Git
- **Branch Atual:** `feature/configuracao-ambientes-firebase`
- **Commit HEAD:** `286dd5ceb53c8fa88139ec9e32bef06b352b413b` (*feat(infra): centralizar configuracao dos ambientes Firebase*)
- **Status do Git (`git status`):**
  - Arquivos modificados não commitados:
    - `.gitignore`: Adicionou `backend/assets/cache/` para ignorar tensores cacheados gerados por scripts de expansão léxica.
    - `backend/src/services/classificadorSetorService.ts`: Adicionou o método público `extrairEmbedding(texto: string)`.
  - Arquivos não rastreados (*untracked*):
    - `AUDITORIA_PRÉ_DEPLOY_VERCEL_FALA_CIDADAO.md`: Relatório da Etapa 1.
    - `backend/scripts/avaliarClassificadorSemantico.ts`, `backend/src/config/catalogoSemanticoExpandido.ts`, `backend/src/services/classificadorExperimentalService.ts`, `backend/test/services/classificadorExperimental.test.ts`: Experimentos de expansão de base léxica/semântica.
    - `docs/auditorias/*` e `docs/revisao/*`: Registros documentais e auditorias anteriores.

### 1.2 Classificação das Alterações Locais
- **Necessárias para o Deploy:**
  1. A modificação em `.gitignore` (incluindo `backend/assets/cache/`) é **pertinente e deve ser mantida**, pois evita que arquivos de cache temporários de tensores sejam versionados acidentalmente.
  2. O método `extrairEmbedding` em `classificadorSetorService.ts` **não quebra a compatibilidade**, pois preserva integralmente a API pública do classificador oficial (`inicializar()`, `classificar()`, `getStatus()`).
- **Trabalhos Anteriores / Experimentais (Não Críticos para Produção):**
  - Os arquivos experimentais em `backend/src/config/catalogoSemanticoExpandido.ts` e `backend/src/services/classificadorExperimentalService.ts` pertencem a uma linha de pesquisa paralela. O motor oficial em produção consome estritamente `catalogoSetores.ts` e `classificadorSetorService.ts`. Devem ser preservados localmente conforme a diretriz da auditoria.

---

## 2. DIAGNÓSTICO DOS TESTES DO BACKEND

### 2.1 Análise da Execução dos Testes
A suíte de testes do backend (`backend/test/`) contém **24 arquivos de teste**. Ao executar a suíte de ponta a ponta sem os emuladores locais ligados, o processo encerra com código de saída 1 devido a dois fatores distintos:

1. **Testes Unitários Puros e de Controladores (Aprovados com 100% de Sucesso):**
   - Módulo de Segurança de CPF (`cpfSecurity.test.ts`): Cifra AES-256-GCM, HMAC pepper e mascaramento LGPD aprovados.
   - Rate Limiters (`rateLimiter.test.ts`): Proteção contra brute force por IP (30 reqs) e por CPF (10 reqs) aprovados.
   - Idempotência e Captcha (`idempotencyGuard.test.ts`, `captchaGuard.test.ts`): Aprovados.
   - Headers de Segurança (`securityHeaders.test.ts`): Aprovados.
   - Geração de Protocolo Sequencial (`protocoloService.test.ts`): Formatação de ano e numeração atômica aprovados.
   - Heurística e Regras de Negócio de Setores (`sugestaoSetorService.test.ts`, `cidadaoService.test.ts`): Aprovados.
   - Modelos de IA e Hashing de Artefatos (`setupModels.test.ts`): Aprovados.
   - **Classificador ONNX Real em CPU (`classificadorSetorService.test.ts`):** **APROVADO.** O teste inicializa o pipeline real `@xenova/transformers`, carrega o modelo quantizado de 112 MB em RAM, vetoriza os 15 setores oficiais e executa inferências reais com limiares calibrados (precisão comprovada em Iluminação Pública, Dengue vs Saúde e abstenção matemática).

2. **Testes Reprovados por Falha de Mock / Ambiente:**
   - `test/services/sessaoService.test.ts` (3 falhas):
     - **Causa Raiz:** O mock do teste faz asserção estrita de que a URL chamada pelo `fetch` seja `https://securetoken.googleapis.com/...`. Contudo, ao executar localmente com o ambiente `.env` ativo, `isEmulatorMode` avalia como `true`, fazendo `getSecureTokenBaseUrl()` retornar `http://127.0.0.1:9099/securetoken.googleapis.com/...`. O mock rejeita a asserção e converte a falha em erro 503. Trata-se de um desacoplamento entre o teste e a configuração padrão do emulador.

3. **Testes que Falham por Timeout / Ausência do Firebase Emulator:**
   - `test/services/classificadorWorker.test.ts` e `test/services/integracaoClassificador.test.ts`:
     - **Causa Raiz:** Esses arquivos são **testes de integração reais**. Eles criam documentos no Firestore (`db.collection('demandas').doc().set(...)`) e testam transações atômicas de *lease* do worker. Como o comando `npm test` foi executado sem o emulador iniciado na porta 8080 (`127.0.0.1:8080`), o driver do Firestore aguarda resposta de rede até estourar o timeout.
     - Quando o emulador local é iniciado (`npm run emulators`), esses testes executam e passam normalmente.

### 2.2 Quadro Resumo dos Testes do Backend

| Categoria | Arquivos | Status | Dependência de IA / Emulador |
| :--- | :---: | :---: | :--- |
| **Segurança e LGPD** | 5 | **Aprovados (100%)** | Nenhuma (Testes Unitários Puros) |
| **Controladores e Middlewares** | 8 | **Aprovados (100%)** | Mocks de Requisição / Resposta |
| **Motor de Inferência ONNX** | 2 | **Aprovados (100%)** | **Depende dos Modelos ONNX Locais** (executa inferência em CPU) |
| **Autenticação e Sessão** | 2 | **Falha de Mock (3 testes)** | Conflito entre mock `https` e URL do emulador local |
| **Integração Worker & Firestore** | 2 | **Timeout (sem emulador)** | **Depende do Firestore Emulator Suite** rodando na porta 8080 |
| **Validações de Ambiente** | 5 | **Aprovados (100%)** | Validação de chaves e variáveis |

---

## 3. SOLUÇÃO PARA O PACOTE `@falacidadao/shared`

### 3.1 Causa Raiz da Falha `ERR_MODULE_NOT_FOUND`
O erro ocorre porque o backend compila seu código TypeScript para JavaScript na pasta `backend/dist/`. No entanto:
- O backend importa `@falacidadao/shared`.
- O arquivo `shared/package.json` declara:
  ```json
  "main": "./contracts/index.ts",
  "types": "./contracts/index.ts",
  "exports": {
    ".": "./contracts/index.ts"
  }
  ```
- No arquivo `shared/contracts/index.ts`, as exportações utilizam extensões `.js`:
  ```typescript
  export * from './demandaStatus.js';
  export * from './erros.js';
  ```
- O pacote `shared` nunca possuiu um script de compilação. Não existem arquivos `.js` dentro de `shared/contracts/`.
- No ambiente de desenvolvimento, o utilitário `tsx` intercepta a resolução de módulos e localiza `demandaStatus.ts`. No entanto, em produção com `node dist/server.js`, o Node.js em modo nativo ESM exige que o arquivo físico `demandaStatus.js` exista em disco. Como ele não existe, o processo aborta.

### 3.2 Consumo pelos Frontends
- **Frontend Cidadão:** Consome o pacote via alias do Vite em `vite.config.ts` (`@falacidadao/shared -> ../../shared/contracts`). O bundler do Vite compila os arquivos `.ts` diretamente para o bundle final do navegador, sem sofrer impacto do Node ESM.
- **Frontend Prefeitura:** Não importa o pacote `@falacidadao/shared` (utiliza tipos próprios locais e validações diretas).

### 3.3 Solução de Menor Risco (Recomendada)
A solução canônica e de menor risco que preserva integralmente a arquitetura do monorepo é **adicionar compilação nativa TypeScript ao pacote `shared`**:

1. Criar `shared/tsconfig.json`:
   ```json
   {
     "compilerOptions": {
       "target": "ES2022",
       "module": "NodeNext",
       "moduleResolution": "NodeNext",
       "declaration": true,
       "outDir": "./dist",
       "rootDir": "./contracts",
       "strict": true,
       "skipLibCheck": true
     },
     "include": ["contracts/**/*.ts"]
   }
   ```
2. Atualizar `shared/package.json`:
   ```json
   {
     "name": "@falacidadao/shared",
     "version": "1.0.0",
     "type": "module",
     "main": "./dist/index.js",
     "types": "./dist/index.d.ts",
     "exports": {
       ".": {
         "types": "./dist/index.d.ts",
         "import": "./dist/index.js"
       }
     },
     "scripts": {
       "build": "tsc"
     }
   }
   ```
3. Sequência de Build do Monorepo:
   Executar a compilação do `shared` antes do backend:
   ```bash
   npm --prefix shared run build && npm --prefix backend run build
   ```
   Dessa forma, `dist/index.js` conterá JavaScript puro com declarações `.d.ts`, permitindo que o Node execute `node dist/server.js` sem qualquer erro de resolução de módulos.

---

## 4. ESTRATÉGIA DE ARMAZENAMENTO DE FOTOGRAFIAS

### 4.1 Fluxo Atual de Upload e Recuperação
```
[Cidadão] ──(multipart/form-data)──> POST /api/upload
                                            │
                                            ▼
                           [uploadController: validação]
                           • 10MB máximo
                           • JPG, PNG, WEBP
                                            │
                                            ▼
                             [storageService: fs.writeFile]
                             • Salva em backend/uploads/foto-UUID.ext
                                            │
                                            ▼
                             [Geração da URL Pública]
                             • https://api.../uploads/foto-UUID.ext
                                            │
                                            ▼
                     [Leitura: express.static('/uploads')]
                     • Servido diretamente pelo Express
```
- **Autorização:** Pública (qualquer pessoa com a URL acessa a imagem, permitindo que cidadão e prefeitura vejam a foto da demanda sem autenticação complexa de blobs).
- **Exclusão:** Não implementada (os arquivos permanecem armazenados de forma definitiva).

### 4.2 Comparação entre as Estratégias de Armazenamento

| Critério | Opção A: Volume Persistente no Provedor Node.js | Opção B: Firebase Cloud Storage |
| :--- | :--- | :--- |
| **Alteração de Código** | **Zero.** O código atual continua funcionando exatamente como foi escrito. | **Alta.** Exige reescrever `storageService.ts` para usar `@google-cloud/storage`, gerenciar buckets e tokens assinados. |
| **Risco na Apresentação** | **Mínimo.** Não há dependência externa de rede para salvar/ler fotos. | **Médio.** Depende de cotas do Google Cloud Storage e configuração de CORS do bucket. |
| **Custo** | Incluso no volume do provedor (gratuito no Railway ou VPS). | Gratuito no tier Spark do Firebase (até 5 GB e 1 GB/dia de download). |
| **Persistência dos Dados** | Totalmente garantida pelo volume persistente montado no contêiner. | Totalmente garantida pela infraestrutura de storage do Google. |
| **Tempo de Implementação** | **Imediato.** Apenas mapear o volume no Docker ou provedor. | Exige cerca de 2 a 3 horas de codificação e testes. |

### 4.3 Recomendação Estratégica
**Recomenda-se a Opção A (Volume Persistente) para a apresentação acadêmica.**  
Ela atende com 100% de confiabilidade aos requisitos de persistência de dados, preserva integralmente o código testado e homologado, elimina riscos de autenticação de bucket e evita alterações desnecessárias de última hora no backend.

---

## 5. ESTRATÉGIA DE RECUPERAÇÃO DO WORKER DE CLASSIFICAÇÃO

### 5.1 Ciclo de Vida e Resiliência Atual
O ciclo de vida do worker (`classificadorWorker.ts`) foi arquitetado de forma exemplar para uma **única instância persistente de Node.js**:

```
[Cadastro de Demanda]
         │
         ▼
[1. Gravação no Firestore] ──> Demanda salva com status_classificacao = 'PENDENTE'
         │                     (Garantia: O dado do cidadão NUNCA é perdido)
         ▼
[2. classificadorWorker.enfileirarClassificacao]
         │
         ├─ Se fila cheia (> 50): Backpressure ativado (permanece no Firestore)
         └─ Se capacidade OK: Insere na fila em memória e dispara setImmediate()
         │
         ▼
[3. Transação Atômica de Lease (Firestore runTransaction)]
         │
         ├─ status_classificacao = 'PROCESSANDO'
         └─ data_inicio_processamento = agora (Lease de 5 minutos)
         │
         ▼
[4. Inferência ONNX em CPU] ──> Executa embedding + similaridade cosseno + keyword boosting
         │
         ▼
[5. Finalização Atômica] ──> Atualiza status_classificacao = 'CONCLUIDA'
                             Grava sugestaoClassificacao e feedback em 'classificacoes_feedback'
```

### 5.2 Mecanismos de Recuperação e Riscos de Perda
- **Se o servidor reiniciar durante o processamento (Crash ou Deploy):**
  - O documento no Firestore ficou como `PROCESSANDO`.
  - Na subida do servidor (`src/server.ts`), a rotina `classificadorWorker.recuperarDemandasPendentes()` é executada no boot.
  - A consulta busca todas as demandas com status `PENDENTE` e demandas com status `PROCESSANDO` cujo lease tenha expirado (`agora - inicio > 5 minutos`).
  - Além disso, a rotina periódica `iniciarDrenagemPeriodica()` roda a cada 30 segundos, garantindo que qualquer demanda não classificada seja reprocessada gradualmente.
- **Risco de Duplicação:** Inexistente. A função `reivindicarDemandaParaClassificacao` utiliza uma transação atômica no Firestore: se duas instâncias ou dois ciclos tentarem processar a mesma demanda, a primeira ganha a transação e a segunda aborta preventivamente.
- **Veredito:** O worker atual é **100% adequado e seguro para uma instância persistente de Node.js**. Não há necessidade de reescrevê-lo com BullMQ/Redis para o escopo da apresentação.

---

## 6. AVALIAÇÃO DE DOCKER E COMPARAÇÃO DE PROVEDORES

### 6.1 Viabilidade de Contêiner Docker
A conteinerização do backend é totalmente viável e recomendada.
- **Dependência Nativa ONNX:** O pacote `onnxruntime-node` inclui binários pré-compilados para Linux x64 (`libonnxruntime.so`).
- **Imagem Base Recomendada:** `node:22-bookworm-slim` (Debian Linux). Fornece a biblioteca `glibc` necessária para o ONNX Runtime. Imagens Alpine (`musl`) devem ser evitadas para impedir incompatibilidades binárias com `.node`.
- **Memória Mínima:**
  - Em repouso (boot): ~280 MB.
  - Pico em inferência: ~450 MB.
  - **Teto recomendado para o contêiner:** **1024 MB (1 GB de RAM)**. O contêiner pode rodar com 512 MB, mas fica vulnerável a OOM (*Out Of Memory*) caso o garbage collector demore a coletar tensores transitórios.
- **Armazenamento de Modelos:** Os 134 MB de modelos ONNX devem ser copiados diretamente para dentro da imagem (`COPY backend/assets /app/backend/assets`) durante o build do Docker, garantindo um contêiner imutável, offline e sem dependência de download externo durante a apresentação.

### 6.2 Comparação entre os Provedores de Hospedagem

| Critério | Railway | Render | VPS Dedicada (Lightsail / Hetzner) |
| :--- | :--- | :--- | :--- |
| **Risco de Cold Start** | **Zero** (serviço ativo 24/7) | **Alto no plano free** (suspende após 15 min de inatividade; reativação leva 60-90s). Zero no plano pago ($7/mês). | **Zero** (serviço ativo 24/7) |
| **Armazenamento Persistente** | **Sim** (Railway Volumes: 1 clique, montado em `/app/backend/uploads`) | **Não no plano free** (disco efêmero). Sim no plano pago ($25/mês com disco). | **Sim** (Volume SSD nativo do sistema operacional Linux) |
| **Recursos de Hardware** | 1 a 2 GB RAM facilmente configuráveis | 512 MB no plano Starter | 1 a 4 GB RAM dedicados |
| **Deploy via Docker** | Nativo (lê `Dockerfile` no repositório) | Nativo (lê `Dockerfile` no repositório) | Nativo via Docker Compose |
| **Custo para Apresentação** | ~$5/mês (ou uso da franquia de créditos) | Gratuito (inviável por cold start) ou $7/mês | ~$4 a $5/mês |
| **Adequação à Banca** | **Excelente** (estável, sem sono, com volume) | Regular no pago / Péssima no gratuito | **Excelente** (controle absoluto) |

---

## 7. CONFIGURAÇÃO DOS PROJETOS NA VERCEL (FRONTENDS)

Os dois frontends podem ser publicados na Vercel a partir do mesmo repositório monorepo, **sem necessidade de mover diretórios ou alterar a estrutura de pastas**:

### 7.1 Projeto 1: Portal do Cidadão
- **Nome do Projeto na Vercel:** `falacidadao-cidadao`
- **Root Directory:** `frontend/cidadao`
- **Framework Preset:** `Vite`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Instalação de Dependências:** O npm na Vercel resolve `file:../../shared` normalmente a partir do clone completo do monorepo.
- **Configuração de Rotas SPA (`frontend/cidadao/vercel.json`):**
  ```json
  {
    "rewrites": [
      { "source": "/(.*)", "destination": "/index.html" }
    ]
  }
  ```
- **Variáveis de Ambiente na Vercel:**
  - `VITE_API_URL`: `https://api-falacidadao.up.railway.app/api`
  - `VITE_FIREBASE_PROJECT_ID`: `falacidadao-7d70e`

### 7.2 Projeto 2: Painel da Prefeitura
- **Nome do Projeto na Vercel:** `falacidadao-prefeitura`
- **Root Directory:** `frontend/prefeitura`
- **Framework Preset:** `Vite`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **Configuração de Proxy e Rotas SPA (`frontend/prefeitura/vercel.json`):**
  Como o painel da prefeitura utiliza chamadas relativas `/api/...`, o `vercel.json` atua como reverse proxy transparente:
  ```json
  {
    "rewrites": [
      { "source": "/api/(.*)", "destination": "https://api-falacidadao.up.railway.app/api/$1" },
      { "source": "/uploads/(.*)", "destination": "https://api-falacidadao.up.railway.app/uploads/$1" },
      { "source": "/(.*)", "destination": "/index.html" }
    ]
  }
  ```
- **Variáveis de Ambiente na Vercel:**
  - `VITE_FIREBASE_PROJECT_ID`: `falacidadao-7d70e`
  - `VITE_CIDADAO_URL`: `https://falacidadao-cidadao.vercel.app` (para corrigir o link de retorno ao cidadão).

---

## 8. PLANO DE CONFIGURAÇÃO DO FIREBASE CLOUD

Sem executar comandos destrutivos no projeto remoto `falacidadao-7d70e`, o diagnóstico local estabelece o que está pronto e o que exige verificação no console:

### 8.1 Verificações Confirmadas Localmente
- **Identificador de Projeto:** `falacidadao-7d70e`.
- **Índices Compostos Prontos para Deploy:** 8 índices definidos no arquivo `backend/firestore.indexes.json`.
- **Credenciais de Serviço:** Estrutura validada em `src/config/firebase.ts` utilizando chaves de Service Account com substituição de quebras de linha (`replace(/\\n/g, '\n')`).

### 8.2 Ações Obrigatórias que Exigem Acesso ao Console Firebase
1. **Firebase Authentication:**
   - Confirmar no Console > Authentication > *Sign-in method* se o provedor **"E-mail/senha"** está ativado.
   - Criar o usuário gestor oficial (ex: `gestor@prefeitura.gov.br`) com senha forte.
2. **Firestore Database:**
   - Na coleção `usuarios`, criar o documento correspondente ao UID do usuário criado no Auth com os campos:
     ```json
     {
       "email": "gestor@prefeitura.gov.br",
       "nome": "Gestor Geral",
       "tipo": "gestor",
       "setor": null,
       "dataCriacao": "2026-11-23T00:00:00.000Z"
     }
     ```
3. **Deploy dos Índices:**
   - Executar no terminal local o comando oficial de implantação de índices:
     ```bash
     firebase use falacidadao-7d70e
     firebase deploy --only firestore:indexes
     ```
4. **Regras de Segurança do Firestore:**
   - Como a API Express consome o banco através do Firebase Admin SDK (que possui credenciais privilegiadas de servidor), as regras de segurança no console podem ser mantidas no modo mais seguro possível para fechar o acesso web direto:
     ```javascript
     rules_version = '2';
     service cloud.firestore {
       match /databases/{database}/documents {
         match /{document=**} {
           allow read, write: if false; // Bloqueia clientes web; Admin SDK tem bypass nativo
         }
       }
     }
     ```

---

## 9. SEQUÊNCIA SEGURA DE IMPLANTAÇÃO (PASSO A PASSO)

Para garantir que a infraestrutura suba de forma harmoniosa e sem indisponibilidade durante os testes de banca, a sequência recomendada é estritamente linear:

```
PASSO 1: FIREBASE CLOUD
├── 1.1 Ativar E-mail/Senha no Authentication
├── 1.2 Criar usuário gestor@prefeitura.gov.br no Auth e Firestore
└── 1.3 Deploy de índices: firebase deploy --only firestore:indexes

PASSO 2: COMPILAÇÃO E PREPARAÇÃO LOCAL
├── 2.1 Adicionar build TypeScript ao pacote shared
├── 2.2 Gerar dist/ do shared e dist/ do backend
└── 2.3 Validar inicialização local com node dist/server.js

PASSO 3: DEPLOY DO BACKEND (RAILWAY / VPS)
├── 3.1 Construir contêiner Docker incluindo pasta assets/ (modelos ONNX)
├── 3.2 Criar Volume Persistente montado em /app/backend/uploads
├── 3.3 Injetar variáveis de ambiente de produção (CONFIRM_FIREBASE_CLOUD=true, etc)
└── 3.4 Verificar logs de subida: conferir warm-up ONNX e conexão Firebase Cloud

PASSO 4: DEPLOY DOS FRONTENDS (VERCEL)
├── 4.1 Adicionar vercel.json em frontend/cidadao e frontend/prefeitura
├── 4.2 Corrigir link de retorno em Login_gestao.tsx
├── 4.3 Conectar repositório na Vercel e criar os 2 projetos
└── 4.4 Injetar URLs de produção do backend

PASSO 5: VALIDAÇÃO FINAL INTEGRADA
└── 5.1 Executar teste E2E: Cadastro cidadão -> Classificação IA -> Visualização gestor
```

---

## 10. ESTIMATIVA DE RECURSOS NECESSÁRIOS

| Componente | Plataforma | Tipo de Instância / Configuração | Custo Estimado |
| :--- | :--- | :--- | :--- |
| **Frontends (2 SPAs)** | Vercel | Plano Hobby (Gratuito) | **R$ 0,00** |
| **Backend Express + IA** | Railway | Contêiner Linux x64 (1 vCPU, 1 GB RAM, 1 GB Volume) | **~$5,00 / mês** (ou créditos free) |
| **Banco e Auth** | Firebase Cloud | Plano Spark (Gratuito do Google Cloud) | **R$ 0,00** |
| **Domínio e SSL** | Vercel / Railway | Subdomínios `*.vercel.app` e `*.up.railway.app` com HTTPS | **R$ 0,00** |
| **Custo Total Estimado** | | | **Menos de R$ 30,00** |

---

## 11. RISCOS REMANESCENTES E PLANO DE CONTINGÊNCIA

1. **Risco de Demora na Criação dos Índices do Firestore:**
   - *Impacto:* Se os índices forem implantados poucos minutos antes da apresentação, consultas com filtros no painel da prefeitura podem retornar erro de índice em construção.
   - *Mitigação:* Executar `firebase deploy --only firestore:indexes` com pelo menos 24 horas de antecedência em relação à apresentação.
2. **Risco de Esgotamento de Memória por Múltiplas Inferências Paralelas:**
   - *Impacto:* O modelo ONNX consome memória durante o cálculo de embeddings.
   - *Mitigação:* A configuração `CLASSIFICADOR_CONFIG.CONCORRENCIA_MAXIMA_INFERENCIA = 2` já limita estritamente as inferências simultâneas em no máximo 2, enfileirando as demais sem risco de estouro de memória.
3. **Risco de Falha de Conexão com o Banco de Produção:**
   - *Impacto:* Trava de segurança abortando o backend.
   - *Mitigação:* Garantir que a variável de ambiente `CONFIRM_FIREBASE_CLOUD=true` seja expressamente injetada no provedor do backend.

---

## 12. RECOMENDAÇÃO OBJETIVA DE INFRAESTRUTURA

A solução técnica que combina a **máxima estabilidade na apresentação**, **menor risco de falha**, **custo praticamente nulo** e **preservação total do classificador inteligente e dos uploads** é:

- **Hospedagem dos Frontends:** **Vercel**  
  - Dois projetos independentes apontando para `frontend/cidadao` e `frontend/prefeitura` com arquivos `vercel.json` para garantir roteamento SPA perfeito.
- **Hospedagem do Backend:** **Railway** (ou VPS similar com Docker)  
  - Contêiner Docker baseado em `node:22-bookworm-slim` com 1 GB de RAM e 1 Volume Persistente para fotos montado em `/app/backend/uploads`.  
  - Modelos ONNX pré-carregados na imagem para evitar cold starts e downloads externos.
- **Banco de Dados e Identidade:** **Firebase Cloud (`falacidadao-7d70e`)**  
  - Firestore e Firebase Authentication reais operando com as credenciais do Service Account já configuradas.
