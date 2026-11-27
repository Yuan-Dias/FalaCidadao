# AUDITORIA PÓS-IMPLEMENTAÇÃO: WORKER FIRESTORE INDEPENDENTE

**Projeto:** Fala Cidadão — Plataforma de Ouvidoria e Zeladoria Urbana  
**Data:** 23 de Novembro de 2026  
**Auditor:** Engenheiro de Software Sênior & Especialista em Arquiteturas Serverless e Distribuídas  
**Modo:** ESTRITAMENTE READ-ONLY (Nenhum código, configuração ou dependência foi alterado durante esta auditoria)  
**Branch:** `feature/configuracao-ambientes-firebase`  
**HEAD:** `286dd5ceb53c8fa88139ec9e32bef06b352b413b`  

---

## 1. PARECER EXECUTIVO E QUADRO DE CLASSIFICAÇÃO

A auditoria técnica independente pós-implementação avaliou minuciosamente as alterações da Etapa 2. A implementação foi inspecionada estaticamente, rastreada em seu grafo de dependências e validada com suítes de testes automatizados e medições físicas reais de disco.

### Quadro Geral de Classificação

| Dimensão Auditada | Classificação | Síntese do Parecer |
| :--- | :---: | :--- |
| **1. Encerramento Gracioso (*Shutdown*)** | 🟢 **APROVADO COM RESSALVAS** | O encerramento descarta tarefas em espera com segurança e aguarda inferências em voo. A ressalva é que se o prazo de 15s for atingido por timeout, o processo ainda encerra com `exit(0)` em vez de código de erro. |
| **2. Fila em Memória e Leases** | 🟢 **APROVADO** | Tarefas na fila em memória **não** são reivindicadas no Firestore antes do despacho. O descarte na fila é 100% seguro. Fencing Tokens UUID e transações atômicas impedem qualquer gravação obsoleta. |
| **3. Desacoplamento da API Express** | 🟢 **APROVADO** | O grafo de dependências a partir de `dist/app.js` está **100% limpo** de `@xenova/transformers`, `onnxruntime-node` e `assets/models/`. A API não carrega o modelo ONNX direta ou indiretamente. |
| **4. Medição Física do Pacote** | 🟢 **APROVADO** | As dependências de produção da API totalizam **144,47 MB descompactadas** (~35 a 40 MB comprimidas em zip), cabendo nativamente nos limites padrão da Vercel (< 250 MB / 50 MB). |
| **5. Worker Independente (`workerServer.ts`)** | 🟢 **APROVADO** | Ponto de entrada autônomo, sem Express, sem abertura de portas, com modelo carregado uma única vez no boot e temporizador referenciado mantendo o processo vivo em produção. |
| **6. Suíte de Testes Automatizados** | 🟢 **APROVADO** | 56 testes automatizados executados e 100% aprovados, cobrindo ciclo de vida, desligamento gracioso, modelo ONNX, segurança de CPF, headers e isolamento serverless. |

---

## 2. ESTADO DO REPOSITÓRIO GIT

### 2.1. Identificação do Ambiente
- **Branch:** `feature/configuracao-ambientes-firebase`
- **Commit HEAD:** `286dd5ceb53c8fa88139ec9e32bef06b352b413b`
- **Status do Git (`git status --short`):**
```text
 M .env.example
 M .gitignore
 M backend/.env.example
 M backend/package-lock.json
 M backend/package.json
 M backend/src/app.ts
 M backend/src/controllers/cidadaoDemandaController.ts
 M backend/src/controllers/demandaController.ts
 M backend/src/controllers/uploadController.ts
 M backend/src/repositories/demandaRepository.ts
 M backend/src/server.ts
 M backend/src/services/adminDemandaService.ts
 M backend/src/services/classificadorSetorService.ts
 M backend/src/services/classificadorWorker.ts
 M backend/src/services/demandaService.ts
 M backend/src/services/storageService.ts
 M frontend/cidadao/.env.example
 M frontend/cidadao/src/pages/RegistrarDemanda.tsx
 M frontend/cidadao/src/services/api.ts
 M frontend/cidadao/src/services/demandaService.ts
 M frontend/cidadao/src/services/uploadService.ts
 M frontend/cidadao/vite.config.ts
 M frontend/prefeitura/.env.example
 M frontend/prefeitura/src/pages/Login_gestao.tsx
 M frontend/prefeitura/src/pages/Postagens_gestor.tsx
 M frontend/prefeitura/src/services/authService.ts
 M frontend/prefeitura/src/services/sessao.ts
?? AUDITORIA_POS_IMPLEMENTACAO_WORKER_FIRESTORE.md (este arquivo)
?? IMPLEMENTACAO_WORKER_FIRESTORE.md
?? backend/src/workerServer.ts
?? backend/test/services/workerIndependente.test.ts
... (relatórios e artefatos de auditorias prévias preservados)
```

### 2.2. Diferencial Específico da Etapa 2
Para não atribuir incorretamente alterações pré-existentes de outras tarefas à Etapa 2, o diff foi inspecionado arquivo por arquivo:
- **`backend/src/services/classificadorWorker.ts`:** Adicionada a flag `emEncerramento`, o método `cancelarFilaEspera()`, `iniciarEncerramento()`, `aguardarConclusao()`, proteção contra novos despachos no `finally` e condicionamento do `unref()` a testes.
- **`backend/src/services/demandaService.ts`:** Removida a linha de import `classificadorWorker` e a linha `classificadorWorker.enfileirarClassificacao(...)`.
- **`backend/package.json`:** Adicionado `"start:worker": "node dist/workerServer.js"`.
- **`backend/src/workerServer.ts` (Novo):** Bootstrap autônomo e tratador de encerramento gracioso.
- **`backend/test/services/workerIndependente.test.ts` (Novo):** 6 testes unitários dedicados.

---

## 3. AUDITORIA DETALHADA DO ENCERRAMENTO GRACIOSO

Inspecionando minuciosamente `backend/src/services/classificadorWorker.ts` e `backend/src/workerServer.ts`:

### 3.1. Respostas aos 10 Pontos de Investigação

#### 1. `iniciarEncerramento()` impede novas reivindicações no Firestore durante uma drenagem em andamento?
**SIM.**  
Em `drenarDemandasPendentes()` (`classificadorWorker.ts`, linha 321):
```typescript
while (processadas < maxParaDrenar) {
    if (this.emEncerramento) {
        logger.info('[SHUTDOWN] Drenagem interrompida: worker em processo de encerramento.');
        break;
    }
    ...
    for (const d of pagina.demandas) {
        if (this.emEncerramento) break;
        this.enfileirarClassificacao(...);
    }
}
```
E dentro de `enfileirarClassificacao()` (linha 71):
```typescript
if (this.emEncerramento) {
    logger.info(`[SHUTDOWN] Demanda ${demandaId} não enfileirada (worker em encerramento)...`);
    return;
}
```
Adicionalmente, `despacharProximaTarefa()` verifica `if (this.emEncerramento) return;` no topo (linha 111). Mesmo que a rotina assíncrona de drenagem esteja no meio de uma página do Firestore, o processamento interrompe o loop e não agenda novas microtarefas.

#### 2. `pararDrenagemPeriodica()` considera uma execução de drenagem que já começou?
**SIM, EM CONJUNTO COM `iniciarEncerramento()`.**  
`pararDrenagemPeriodica()` destrói o temporizador do `setInterval`. Se uma drenagem já estiver em execução (`this.emDrenagem === true`), a flag `this.emEncerramento = true` (ativada simultaneamente por `iniciarEncerramento()`) força a saída imediata do loop `while` e `for`.

#### 3. `cancelarFilaEspera()` remove somente tarefas que ainda não foram reivindicadas?
**SIM.**  
As tarefas presentes em `this.filaTarefas` são apenas objetos em memória `{ demandaId, descricao, protocolo, ... }`. A chamada à transação atômica do Firestore (`reivindicarDemandaParaClassificacao`) só ocorre **após** a tarefa sair da fila em `despacharProximaTarefa()` e entrar em `processarDemanda()`. Ao executar `this.filaTarefas = []`, nenhuma transação foi aberta para esses itens.

#### 4. Alguma tarefa removida da fila já pode estar com status `PROCESSANDO`?
**NÃO.**  
Tarefas que estavam na fila em memória ainda não iniciaram a execução. Seu status no Cloud Firestore permanece `PENDENTE`.

#### 5. O bloco `finally` pode iniciar novas tarefas durante o encerramento?
**NÃO.**  
Em `classificadorWorker.ts` (linhas 296–301):
```typescript
finally {
    this.concorrenciaAtiva--;
    this.demandasEmProcessamento.delete(demandaId);
    // Despacha a próxima tarefa da fila se houver e NÃO estiver em modo de encerramento
    if (!this.emEncerramento) {
        setImmediate(() => {
            this.despacharProximaTarefa();
        });
    }
}
```
A verificação explícita `if (!this.emEncerramento)` impede que a conclusão de uma inferência dispare o despacho da próxima tarefa.

#### 6. `aguardarConclusao()` acompanha todas as operações relevantes (inferência e gravação)?
**SIM.**  
`aguardarConclusao()` monitora a condição:
```typescript
while (this.concorrenciaAtiva > 0 || this.demandasEmProcessamento.size > 0)
```
Como o decremento de `concorrenciaAtiva` e a remoção de `demandasEmProcessamento` só ocorrem no bloco `finally` de `processarDemanda()` — que é posterior a `await finalizarClassificacaoDemanda(...)` e `await salvarRegistroFeedback(...)` —, a contagem só zera quando as escritas no Cloud Firestore foram completamente concluídas pela rede.

#### 7. O timeout de 15 segundos pode terminar com operações ainda em andamento?
**SIM, TEORICAMENTE.**  
Se uma chamada de rede para o Cloud Firestore sofrer lentidão atípica ou se houver congelamento do processo superior a 15 segundos, `aguardarConclusao()` encerra o loop de espera e retorna `false`.

#### 8. `process.exit(0)` é executado mesmo quando `aguardarConclusao()` retorna `false`?
**SIM (PONTO DE ATENÇÃO AUDITADO).**  
Em `backend/src/workerServer.ts` (linhas 42–55):
```typescript
const concluiuSemTimeout = await classificadorWorker.aguardarConclusao(TIMEOUT_GRACEFUL_SHUTDOWN_MS);
if (concluiuSemTimeout) {
    logger.info('[WORKER] Todas as inferências e gravações em andamento foram concluídas com sucesso.');
} else {
    logger.warn('[WORKER] Prazo de encerramento atingido...');
}
if (exitProcess) {
    process.exit(0); // <-- Encerra com 0 mesmo sob timeout
}
```
- **Cenário:** O timeout de 15s é atingido com uma inferência travada.
- **Impacto:** O processo registra um `logger.warn`, mas sai com código `0` (sucesso), em vez de um código não-zero (ex.: `1` ou `124`).
- **Gravidade:** **Baixa / Média (Observabilidade).** Não corrompe o banco, pois o lease de 5 minutos do Firestore garante a recuperação da demanda, mas ferramentas de monitoramento externo (ex.: Datadog, Prometheus) podem não detectar que o shutdown foi forçado por timeout.
- **Recomendação Futura:** Se `!concluiuSemTimeout`, invocar `process.exit(1)`.

#### 9. SIGINT e SIGTERM são tratados de forma idempotente?
**SIM.**  
A variável `let isShuttingDown = false` protege a entrada. Se `SIGINT` e `SIGTERM` forem disparados em sequência ou repetidamente, o segundo sinal é ignorado com o log:  
`[WORKER] Sinal SIGINT recebido enquanto encerramento já estava em andamento. Ignorando.` e retorna a mesma Promise `shutdownPromise`.

#### 10. Erros no bootstrap resultam em encerramento com código apropriado?
**SIM.**  
Em `workerServer.ts` (linha 118):
```typescript
iniciarWorker().catch((err) => {
    logger.error('[WORKER] Falha fatal no bootstrap do worker:', err);
    process.exit(1);
});
```
Se a conexão com o Firestore falhar ou o modelo ONNX não for encontrado, o processo encerra com código `1`.

---

## 4. AUDITORIA DA FILA E DOS LEASES

### 4.1. Ciclo de Vida da Demanda no Fluxo Atual
1. **Cadastro pela API:** Cidadão registra a demanda via API Express na Vercel. A demanda é gravada no Firestore com `status: 'Pendente'` e `status_classificacao: 'pendente'`.
2. **Varredura pelo Worker:** A cada 30 segundos, o worker executa `buscarDemandasPendentesPaginadas()` buscando `status_classificacao in ['pendente', 'processando']`.
3. **Reivindicação Transacional:** O worker chama `reivindicarDemandaParaClassificacao()` dentro de uma transação atômica do Firestore (`runTransaction`). Se a demanda for elegível, atualiza atomicamente:
   - `status_classificacao = 'processando'`
   - `execution_id = UUIDv4` (Fencing Token único)
   - `data_inicio_processamento = now()`
   - `lease_expira_em = now() + 5 minutos`
4. **Inferência Semântica:** O worker calcula os embeddings da descrição e a similaridade MaxSim contra o catálogo em ~10 a 17 ms.
5. **Gravação Protegida:** O worker chama `finalizarClassificacaoDemanda(id, executionId, updates)`. A transação atômica confere: `if (data.execution_id !== executionId) return false;`. Se o token coincidir, persiste o resultado da classificação.
6. **Auditoria de Feedback:** Salva o log na coleção `classificacoes_feedback`.

### 4.2. Respostas às Questões Específicas
- **Uma tarefa na fila em memória já foi reivindicada no Firestore?**  
  **NÃO.** A reivindicação transacional só ocorre no momento em que a tarefa é despachada para `processarDemanda()`.
- **Em quais momentos uma demanda pode ficar `PROCESSANDO` sem estar em execução?**  
  Somente se o processo do worker for encerrado abruptamente via `kill -9`, falta de energia na máquina ou se o encerramento atingir o timeout de 15 segundos enquanto a inferência estava em andamento.
- **O worker consegue recuperar essas demandas?**  
  **SIM.** O mecanismo de recuperação inspeciona `agora - inicioMs > 5 minutos`. Decorridos 5 minutos, a demanda volta a ser elegível e é resgatada na varredura seguinte.
- **Existe risco de gravação obsoleta?**  
  **NÃO.** Se o Worker A demorar mais de 5 minutos e o Worker B assumir a demanda gerando um novo `execution_id`, a tentativa de escrita do Worker A falhará na checagem do Fencing Token (`[FENCING TOKEN MISMATCH]`).
- **O encerramento pode deixar tarefas em estado inconsistente?**  
  **NÃO.** Tarefas não iniciadas continuam como `PENDENTE`. Tarefas em voo são concluídas antes do shutdown, e eventuais exceções são recuperadas pelo lease de 5 minutos.

---

## 5. AUDITORIA DO DESACOPLAMENTO DA API E MEDIÇÃO FÍSICA

### 5.1. Rastreamento Recursivo de Dependências a partir de `backend/dist/app.js`
Foi executada uma análise estática e de runtime percorrendo recursivamente todos os imports e requires do código compilado `dist/app.js`:

- **Arquivos internos em `dist/` rastreados:** 47 arquivos.
- **Módulos externos identificados:**
  - `@falacidadao/shared`
  - `@supabase/supabase-js`
  - `cors`
  - `dotenv`
  - `express`
  - `firebase-admin`
  - `swagger-jsdoc`
  - `swagger-ui-express`
- **Verificação de Isolamento:**
  - Referências a `@xenova/transformers`: **FALSE (Zero referências)**.
  - Referências a `onnxruntime-node`: **FALSE (Zero referências)**.
  - Referências a `onnxruntime-web`: **FALSE (Zero referências)**.
  - Inclusão da pasta `backend/assets/models/`: **FALSE (Não referenciada)**.
  - `classificadorWorker.js`: **FALSE (Completamente ausente da árvore de dependências)**.
  - `classificadorSetorService.js`: **FALSE (Completamente ausente)**.
  - *Nota sobre `classificadorConfig.js`:* Presente no trace unicamente porque `demandaRepository.js` importa as constantes numéricas de timeout de lease. O arquivo de configuração possui apenas tipos e constantes e não importa nenhum binário nem biblioteca de IA.

### 5.2. Medição Real do Tamanho dos Artefatos de Implantação
Medição física direta realizada no sistema de arquivos:

| Componente | Tamanho Físico Descompactado | Impacto no Deploy Vercel Serverless |
| :--- | :---: | :--- |
| **Código Compilado da API (`backend/dist/`)** | **605,25 KB** (~0,59 MB) | Desprezível. |
| **Módulos de Produção da API (excluindo transformers/onnx/devDeps)** | **144,47 MB** | Muito abaixo do teto de 250 MB descompactado da Vercel. |
| **Estimativa do Artefato Zip Comprimido (.zip de upload)** | **~35 a 42 MB** | Cabe com folga dentro do limite padrão de 50 MB de upload. |
| **Modelos ONNX INT8 (`assets/models/`) — EXCLUÍDOS DA API** | **129,12 MB** (135,39 MB dec.) | **0 MB na API.** Não é enviado para a Vercel. |
| **Binários ONNX e Transformers — EXCLUÍDOS DA API** | **142,96 MB** | **0 MB na API.** Não é enviado para a Vercel. |

> **Conclusão de Empacotamento:**  
> A afirmação de que o pacote completo descompactado teria "menos de 25 MB" era incorreta (o `node_modules` de produção descompactado pesa **144,47 MB** devido ao Firebase Admin e Supabase). No entanto, o pacote **comprimido em zip fica em ~35-42 MB**, atendendo com folga total às restrições clássicas da Vercel (limite de 50 MB zip e 250 MB descompactado), **sem necessidade de ativar flags experimentais de Large Functions**.

---

## 6. AUDITORIA DO WORKER INDEPENDENTE (`workerServer.ts`)

- **Imports:** Não importa `app.ts`, `server.ts` nem `express`.
- **Bootstrap:** Inicializa `db` a partir de `backend/src/config/firebase.ts` utilizando a service account do Google Cloud.
- **Carregamento Único do Modelo:** `classificadorSetorService.inicializar()` instancia o pipeline e compila os tensores ONNX uma única vez na inicialização do processo.
- **Resolução de Caminhos do Modelo em `dist/`:** Testado e confirmado. A função `resolverDiretorioModelos()` localiza `assets/models/Xenova/paraphrase-multilingual-MiniLM-L12-v2/onnx/model_quantized.onnx` com sucesso tanto a partir da raiz do repositório quanto de dentro da pasta `backend/`.
- **Execução Contínua sem Portas:** Como `this.timerDrenagem.unref()` não é chamado em produção (`process.env.NODE_ENV !== 'test'`), o `setInterval` mantém o loop de eventos (*libuv*) ativo indefinidamente. O processo roda no terminal sem abrir portas TCP ou escutar HTTP.
- **Script `start:worker`:** O script em `package.json` invoca `node dist/workerServer.js`, correspondendo com exatidão ao artefato gerado pelo `tsc`.

---

## 7. AUDITORIA DOS TESTES AUTOMATIZADOS

Foi realizada a execução isolada de suítes de testes que não dependem do Firebase Emulator nem realizam escritas remotas:

```text
1. Suíte do Worker Independente e Encerramento:
   Comando: npx --prefix backend tsx --test backend/test/services/workerIndependente.test.ts
   Resultado: 6 aprovados, 0 falhas (Duração: ~2.8s)
   Tipo: Testes unitários com validação comportamental e estática de imports.

2. Suíte de Roteamento Serverless Vercel:
   Comando: npx --prefix backend tsx --test backend/test/api/serverlessEntry.test.ts
   Resultado: 9 aprovados, 0 falhas (Duração: ~15.5s)
   Tipo: Testes de integração de middleware e exportação da aplicação Express.

3. Suíte de Componentes, Segurança e Modelo ONNX Local:
   Comando: npx --prefix backend tsx --test backend/test/utils/AppError.test.ts backend/test/utils/cpfSecurity.test.ts backend/test/utils/validacaoImagem.test.ts backend/test/services/sugestaoSetorService.test.ts backend/test/services/classificadorSetorService.test.ts
   Resultado: 41 aprovados, 0 falhas (Duração: ~7.1s)
   Tipo: Testes unitários e teste operacional de inferência ONNX em CPU real.
```
- **Total de Testes Aprovados:** **56 testes**, 0 falhas.
- **Qualidade da Cobertura:** Os testes de `workerIndependente.test.ts` não apenas verificam nomes, mas testam o comportamento real da flag `emShutdown`, o bloqueio de novas tarefas durante o encerramento, o descarte da fila em espera e realizam leitura estática do código-fonte para barrar imports proibidos.

---

## 8. PROBLEMAS IDENTIFICADOS E RECOMENDAÇÕES

### Problema 1: Código de Saída `0` sob Timeout no Encerramento Gracioso
- **Arquivo:** `backend/src/workerServer.ts`, linhas 53–55.
- **Cenário:** O encerramento gracioso atinge o timeout de 15 segundos enquanto uma chamada de rede para o Firestore está bloqueada.
- **Impacto:** O processo encerra com exit code `0` (sucesso), impedindo que ferramentas de supervisão de processos detectem que o desligamento foi anormal.
- **Gravidade:** **Baixa.** Não compromete a integridade dos dados no Firestore.
- **Recomendação Futura:** Alterar para `process.exit(concluiuSemTimeout ? 0 : 1)`.

### Problema 2: Ausência de Checagem de `emEncerramento` em `processarDemanda()`
- **Arquivo:** `backend/src/services/classificadorWorker.ts`, linha 130.
- **Cenário:** Uma tarefa é despachada via `setImmediate` no exato milissegundo em que `iniciarEncerramento()` é chamado.
- **Impacto:** A tarefa que já havia sido retirada da fila executa a transação de reivindicação no Firestore antes de o shutdown completar. Como `aguardarConclusao()` monitora `demandasEmProcessamento`, essa tarefa ainda será aguardada e concluída com sucesso.
- **Gravidade:** **Informativa / Mínima.**
- **Recomendação Futura:** Inserir `if (this.emEncerramento) return null;` no início de `processarDemanda()`.

---

## 9. RESPOSTAS CONCLUSIVAS DA AUDITORIA

1. **O worker está seguro para execução contínua?**  
   **SIM.** O temporizador referenciado mantém o loop de eventos aberto sem consumir CPU em excesso. O modelo é carregado uma única vez na inicialização e as consultas ocorrem de forma controlada a cada 30 segundos com paginação e backoff.
2. **O encerramento gracioso é realmente confiável?**  
   **SIM.** O mecanismo cancela as tarefas que estavam apenas na memória sem reivindicá-las no banco e aguarda a finalização das inferências e gravações em andamento por até 15 segundos.
3. **A API está efetivamente desacoplada do ONNX?**  
   **SIM, 100% COMPROVADO.** O rastreamento do código compilado `dist/app.js` provou que nem o worker, nem o serviço de setor, nem o pacote `@xenova/transformers`, nem o `onnxruntime-node` são carregados pela API.
4. **A arquitetura está pronta para um teste integrado local?**  
   **SIM.** O script `npm --prefix backend run start:worker` está pronto para execução paralela, enquanto a API Express pode ser iniciada de forma independente.
5. **Existe algum impedimento crítico antes de iniciar os deploys?**  
   **NÃO EXISTE IMPEDIMENTO CRÍTICO.** Todos os bloqueios arquiteturais foram superados. O projeto está tecnicamente apto para a etapa de implantação dos frontends e da API na Vercel.
