# FALA CIDADÃO — AUDITORIA FINAL DO BACKEND PARA VERCEL

**Data da Auditoria:** 23 de Novembro de 2026  
**Auditor:** Engenheiro de Software Sênior & Especialista em Arquitetura Serverless  
**Modo:** Estritamente READ-ONLY (nenhum arquivo de código foi alterado, nenhum comando destrutivo executado)  
**Branch:** `feature/configuracao-ambientes-firebase`  
**Commit HEAD:** `286dd5ceb53c8fa88139ec9e32bef06b352b413b`

---

## 1. Estado Atual do Git e Rastreabilidade do Código

A auditoria inspecionou diretamente a árvore de trabalho Git (`git status`, `git diff`, `git rev-parse`). O estado confirma que as correções da etapa anterior foram consolidadas e que nenhum artefato espúrio foi introduzido.

### 1.1. Arquivos Modificados no Backend
* [backend/src/app.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/app.ts):
  - **Eliminação Total de `x-matched-path`:** O middleware que interceptava e reescrevia `req.url` a partir do cabeçalho de telemetria da Vercel foi completamente removido.
  - **Função `configurarTrustProxy(app)`:** Implementada e exportada. Parametriza o `trust proxy` de forma estrita: ativa `trust proxy: 1` apenas quando `process.env.VERCEL` estiver presente, aceita `TRUST_PROXY` explícito para proxies customizados e mantém `trust proxy: false` no ambiente local.
  - **Exportação do Express:** Exporta tanto `export default app;` (exigido pela Vercel) quanto `export { app, configurarTrustProxy };` (utilizado por `src/server.ts` e testes).
  - **Tratamento de CORS:** Higienização de *trailing slashes*, suporte a `ALLOWED_ORIGINS` e `CORS_ORIGIN`, e união com origens locais de desenvolvimento.
* [backend/.env.example](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/.env.example):
  - Documentação atualizada para `ALLOWED_ORIGINS`, `CORS_ORIGIN` e `TRUST_PROXY`.

### 1.2. Arquivos Removidos
* `backend/api/index.ts` e `backend/vercel.json`: Ambos foram removidos com sucesso. A pasta `backend/api/` não existe mais na árvore de trabalho, permitindo que a Vercel adote o modo *Zero-Configuration*.

### 1.3. Integridade dos Demais Componentes
* `backend/src/server.ts`: Permanece 100% inalterado.
* `frontend/cidadao` e `frontend/prefeitura`: Nenhuma alteração foi realizada nos frontends.

---

## 2. Validação do Ponto de Entrada Express na Vercel

Conforme a [documentação oficial da Vercel para frameworks Express](https://vercel.com/docs/frameworks/backend/express):

1. **Reconhecimento Automático:**
   - A Vercel suporta Express nativamente no modelo *Zero-Configuration*. Ao configurar o **Root Directory** do projeto como `backend`, a plataforma inspeciona os caminhos padrão, incluindo `src/app.ts`, `src/index.ts`, `src/server.ts`, `app.ts`, etc.
2. **Requisito de Exportação Default:**
   - Para que o Express seja empacotado como uma Serverless Function (Fluid Compute) sem iniciar um listener TCP local, a Vercel exige que a instância seja exportada como default (`export default app;`). Isso foi cumprido rigorosamente em `backend/src/app.ts`.
3. **Ausência de `app.listen()` no Boot Serverless:**
   - `src/app.ts` **não** invoca `app.listen()`. A inicialização com porta TCP fixa reside exclusivamente em `src/server.ts`.
4. **Preservação de Rotas e Parâmetros:**
   - Como não há mais regras de rewrite universais (`vercel.json`) nem manipulação de `req.url`, todas as requisições (`/api/demandas`, `/api/auth/...`, `/api/upload`, etc.) chegam ao roteador do Express de forma 100% canônica, preservando query strings e parâmetros codificados.

---

## 3. Validação de Segurança do `trust proxy`

A implementação em `backend/src/app.ts` foi auditada detalhadamente:

```typescript
export function configurarTrustProxy(aplicacao: express.Application): void {
    if (process.env.VERCEL) {
        aplicacao.set('trust proxy', 1);
    } else if (process.env.TRUST_PROXY) {
        const tp = process.env.TRUST_PROXY.trim();
        if (tp === 'true') {
            aplicacao.set('trust proxy', true);
        } else if (tp === 'false') {
            aplicacao.set('trust proxy', false);
        } else if (!isNaN(Number(tp))) {
            aplicacao.set('trust proxy', Number(tp));
        } else {
            aplicacao.set('trust proxy', tp);
        }
    } else {
        aplicacao.set('trust proxy', false);
    }
}
```

### 3.1. Achados de Segurança:
1. **Comportamento em Ambiente Local (Anti-Spoofing Validado):**
   - Fora da Vercel (onde `process.env.VERCEL` não existe) e sem a definição explícita de `TRUST_PROXY`, o `trust proxy` é configurado como `false`.
   - Se um cliente externo enviar um cabeçalho `X-Forwarded-For: 203.0.113.195`, o Express **descarta** o cabeçalho e obtém o IP direto do socket TCP (`127.0.0.1`). O middleware de rate limiting (`limitadorIp`) está blindado contra contorno de limite por rotação de IP falso em testes e ambientes locais.
2. **Comportamento na Vercel:**
   - Na Vercel, o proxy reverso de borda gerencia o cabeçalho `X-Forwarded-For` e insere o IP público real verificado. Com `trust proxy: 1`, o Express confia exatamente no primeiro salto (a borda da Vercel), lendo o IP legítimo do usuário.
3. **Ponto de Atenção Operacional no Painel da Vercel:**
   - A variável de sistema `VERCEL` (com valor `"1"`) é injetada automaticamente pela Vercel. Contudo, em alguns tipos de projeto, as variáveis de sistema exigem que a opção **"Automatically expose System Environment Variables"** esteja marcada em *Project Settings $\rightarrow$ Environment Variables*.
   - **Recomendação:** Recomenda-se adicionar explicitamente no painel da Vercel a variável de ambiente `TRUST_PROXY=1` ou garantir que as variáveis de sistema estejam habilitadas.

---

## 4. Compatibilidade do Monorepo com a Vercel

O Fala Cidadão é estruturado como um monorepo (`frontend/cidadao`, `frontend/prefeitura`, `backend`, `shared`).

1. **Dependência Crítica de Caminho Relativo:**
   - O `backend/package.json` declara: `"@falacidadao/shared": "file:../shared"`.
   - Os arquivos TypeScript compilam importando contratos tipados de `@falacidadao/shared`.
2. **Requisito Obrigatório no Painel da Vercel:**
   - Ao criar o projeto do backend na Vercel com **Root Directory** definido como `backend`, a opção **"Include source files outside of the Root Directory in the Build Step"** DEVE permanecer **HABILITADA (Checked)**.
   - Caso essa opção seja desmarcada, o container de build da Vercel isolará a pasta `backend/` e não terá acesso a `../shared`, resultando em falha imediata no comando `npm run build` (`tsc`).

---

## 5. Diagnóstico Crítico: Fila de Demandas e Classificador Inteligente (IA)

Esta seção investigou minuciosamente o ciclo de vida de uma demanda criada em ambiente serverless:

### 5.1. O Fluxo Real de Criação da Demanda
1. O cidadão envia `POST /api/demandas`.
2. O controller `demandaController.criarDemanda` valida os dados e invoca `demandaService.registrarDemanda`.
3. A demanda é gravada atomicamente no Cloud Firestore com `status: 'pendente'` e `status_classificacao: 'pendente'`.
4. Em seguida, a linha 95 de `demandaService.ts` executa:
   ```typescript
   classificadorWorker.enfileirarClassificacao(id, descricao, protocolo, setorSugerido);
   ```
5. O controller responde imediatamente com `HTTP 201 Created` e entrega o protocolo ao cidadão.

### 5.2. O Comportamento Real em Vercel Functions (Diagnóstico Serverless)
1. **Congelamento do Container (*Execution Freeze*):**
   - O método `enfileirarClassificacao` adiciona a tarefa em um array em memória RAM (`this.filaTarefas.push(...)`) e agenda a execução via `setImmediate(() => this.despacharProximaTarefa())`.
   - No modelo de execução serverless (Vercel Functions / AWS Lambda), **assim que a resposta HTTP 201 é finalizada, o runtime congela imediatamente o ciclo de CPU e o event loop do container**.
   - As microtarefas agendadas via `setImmediate` ou Promises não aguardadas (*unawaited*) **são congeladas ou abortadas**.
2. **Perda da Fila em Memória:**
   - A fila de tarefas do `classificadorWorker` reside puramente na memória volátil da instância (`private filaTarefas: TarefaClassificacao[] = []`).
   - Quando a instância sofre reciclagem ou encerramento após o período de ociosidade, **todas as tarefas na memória são destruídas**.
3. **Ausência da Rotina de Drenagem Periódica:**
   - A rotina de varredura periódica de recuperação (`iniciarDrenagemPeriodica`), que executa `setInterval` a cada 15 segundos para buscar demandas pendentes no Firestore, **só é iniciada em `backend/src/server.ts`**.
   - Como a Vercel executa `src/app.ts` e **nunca executa `server.ts`**, a rotina de drenagem **NUNCA é iniciada na Vercel**.
4. **Artefatos Físicos do Modelo ONNX:**
   - Os arquivos do modelo em `backend/assets/models/` somam **135.39 MB**.
   - As dependências `@xenova/transformers` e `onnxruntime-node` somam **142.98 MB**.
   - O tamanho total descompactado é de **~278.37 MB**, o que **ultrapassa o limite padrão de 250 MB** de Serverless Functions da Vercel.
   - Além disso, a busca física dos arquivos é feita dinamicamente via `fs.existsSync(onnxFile)`. Sem a diretiva `includeFiles` no Vercel Functions, esses binários não são incluídos no pacote de deploy da função.

### 5.3. Impacto Funcional Real:
- **A demanda NUNCA é perdida:** O registro da demanda no Firestore e a associação de fotografias no Supabase Storage ocorrem antes do enfileiramento, com total sucesso e segurança.
- **A classificação inteligente por IA NÃO rodará em segundo plano na Vercel sob a arquitetura atual:** A demanda permanecerá indefinidamente no Firestore com `status_classificacao = 'pendente'`, a menos que haja um worker externo ou gatilho programado para drená-la.

---

## 6. Diagnóstico de Firebase e Supabase

### 6.1. Firebase Admin & Firestore
* **Configuração:** `backend/src/config/firebase.ts`.
* **Trava de Segurança Obrigatória em Produção:** Quando `NODE_ENV=production`, o código exige explicitamente a variável `CONFIRM_FIREBASE_CLOUD=true`. Caso não seja configurada no painel da Vercel, o backend abortará o boot preventivamente para proteger o Firestore.
* **Chave Privada:** Suporte a quebra de linha `\n` via `.replace(/\\n/g, '\n')` implementado corretamente.

### 6.2. Supabase Storage
* **Configuração:** `backend/src/config/supabase.ts`.
* **Chaves e Segurança:** Utiliza `SUPABASE_SECRET_KEY` (com fallback para `SUPABASE_SERVICE_ROLE_KEY`), utilizada estritamente no backend e nunca exposta aos clientes.
* **Operações:** Realizadas via chamadas REST HTTP stateless com `@supabase/supabase-js`, perfeitamente compatíveis com o ciclo de vida de Serverless Functions.

---

## 7. Testes e Evidências

### 7.1. Testes Executados com Sucesso Comprovado (87 Testes):
1. **Suíte Serverless & Segurança ([backend/test/api/serverlessEntry.test.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/test/api/serverlessEntry.test.ts)):**
   - 9 testes aprovados cobrindo: exportação default, ausência de `app.listen()`, ausência de worker no boot, validação do `trust proxy` em 5 cenários, bloqueio de IP spoofing em ambiente local, leitura correta de IP sob proxy, imunidade contra cabeçalho `x-matched-path` malicioso, preservação de query parameters e integridade da inicialização local.
2. **Suíte Unitária do Storage ([backend/test/services/storageService.test.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/test/services/storageService.test.ts)):**
   - 32 testes aprovados.
3. **Suíte de Validação de Imagens ([backend/test/utils/validacaoImagem.test.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/test/utils/validacaoImagem.test.ts)):**
   - 12 testes aprovados.
4. **Suíte de Controllers ([backend/test/controllers/controllers.test.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/test/controllers/controllers.test.ts)):**
   - 34 testes aprovados.
5. **Compilação TypeScript:** `npm --prefix backend run build` (`tsc`) executado com **0 erros**.

### 7.2. Testes Não Executados Nesta Auditoria:
* `integracaoUploadDemanda.test.ts` e `integracaoClassificador.test.ts`: Não foram executados porque dependem do Firebase Emulator Suite ativo nas portas locais `8080` e `9099`. Na ausência dos emuladores locais, o SDK do Google Cloud retém a execução por ~120s tentando atingir o endpoint de metadados (`169.254.169.254`).

---

## 8. Bloqueadores Reais para Publicação

Não existem bloqueadores de código para a camada HTTP do Express na Vercel. Contudo, existe **1 Bloqueador Arquitetural Operacional**:

> [!CAUTION]
> **Bloqueador da Fila de IA:**  
> A arquitetura atual de processamento do classificador de setores depende de um worker em memória (`setInterval` e `setImmediate`) acoplado ao processo Node.js. Em Serverless Functions, esse processamento em segundo plano não é durável e não executará após o retorno do HTTP 201.  
> As demandas serão salvas normalmente, mas a sugestão inteligente de setores ficará estagnada em `pendente` na nuvem.

---

## 9. Pendências que Podem ser Resolvidas Posteriormente

1. **Estratégia Serverless para o Classificador de IA:**
   - **Opção A (Vercel Cron Job):** Criar uma rota administrativa protegida por token (ex.: `GET /api/cron/processar-demandas`) acionada a cada 1 ou 5 minutos pelo Vercel Cron para drenar as demandas pendentes no Firestore.
   - **Opção B (Classificador Léxico / Heurístico Rápido no Request):** Como demonstrado na auditoria léxica, executar a classificação rápida durante a própria requisição ou via fallback sem carregar o ONNX de 135 MB.
   - **Opção C (Worker Dedicado em Nuvem):** Manter o `classificadorWorker` rodando em um container perpétuo (ex.: Google Cloud Run Jobs, Railway ou VM) apenas para drenar a coleção do Firestore, enquanto a Vercel atende os frontends e a API HTTP.
2. **Configuração de Variáveis de Ambiente no Painel Vercel:**
   - Inserir as credenciais de produção do Firebase, Supabase, `CONFIRM_FIREBASE_CLOUD=true` e `ALLOWED_ORIGINS`.

---

## 10. Recomendação Final da Auditoria

| Dimensão Auditada | Avaliação | Parecer |
| :--- | :--- | :--- |
| **Camada HTTP / Roteamento Express** | Totalmente compatível com o suporte nativo da Vercel | **APROVADO** |
| **Segurança de Rede & Headers** | `x-matched-path` eliminado; `trust proxy` blindado contra spoofing | **APROVADO** |
| **Compatibilidade do Monorepo** | Requer flag "Include files outside root" na Vercel | **APROVADO (Operacional)** |
| **Autenticação e Armazenamento** | Firebase e Supabase operam perfeitamente stateless | **APROVADO** |
| **Classificador ONNX / Fila em Segundo Plano** | Incompatível com o modelo de congelamento serverless | **REPROVADO / RESSALVA CRÍTICA** |

---

### **PARECER FINAL: APROVADO COM RESSALVAS**

**Síntese:**  
A camada de backend Express, autenticação, upload de fotografias no Supabase Storage e gravação de demandas no Firestore está **100% pronta, segura e aprovada para publicação na Vercel**.

Entretanto, **a funcionalidade de classificação automática por IA não executará em segundo plano dentro da Vercel Function sem uma solução de agendamento (Cron) ou desacoplamento do worker**. A aplicação continuará operando com segurança, registrando todas as demandas dos cidadãos normalmente, com as classificações permanecendo como pendentes até a definição da arquitetura de IA.
