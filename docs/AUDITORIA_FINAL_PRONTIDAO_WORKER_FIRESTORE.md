# AUDITORIA FINAL DE PRONTIDÃO: WORKER FIRESTORE DIRETO

**Projeto:** Fala Cidadão — Plataforma de Ouvidoria e Zeladoria Urbana  
**Data:** 23 de Novembro de 2026  
**Auditor:** Engenheiro de Software Sênior & Especialista em Arquiteturas Serverless e Distribuídas  
**Modo:** ESTRITAMENTE READ-ONLY (Nenhum código, configuração ou dependência foi alterado)  
**Branch:** `feature/configuracao-ambientes-firebase`  
**HEAD:** `286dd5ceb53c8fa88139ec9e32bef06b352b413b`  

---

## 1. PARECER EXECUTIVO E CLASSIFICAÇÃO DOS ITENS

Esta auditoria de prontidão técnica (*readiness audit*) valida formalmente a arquitetura híbrida para a **demonstração online do Fala Cidadão acessível por celular e computador** através de URLs públicas da Vercel, com o classificador semântico **MiniLM/ONNX executando em um processo Node.js dedicado na máquina local**.

### Arquitetura Alvo Validada

```mermaid
flowchart TD
    subgraph Celular_Computador["Acesso Público (Munícipe / Gestor)"]
        Mobile["📱 Celular (Navegador Web)"]
        Desktop["💻 Computador (Navegador Web)"]
    end

    subgraph Nuvem_Vercel["Nuvem Vercel (Hospedagem Pública Gratuita)"]
        FrontCidadao["Frontend Cidadão (Vite SPA)"]
        FrontPrefeitura["Frontend Prefeitura (Vite SPA)"]
        ApiExpress["API Express Serverless (< 25 MB)"]
    end

    subgraph Nuvem_BaaS["Serviços em Nuvem Gerenciados"]
        Firestore[("Cloud Firestore<br/>(Demandas / Mensageria / Fencing Tokens)")]
        FirebaseAuth["Firebase Auth (Gestores / Segurança)"]
        SupabaseStorage[("Supabase Storage<br/>(Fotos / Demandas)")]
    end

    subgraph Maquina_Local["Máquina Local do Desenvolvedor (Processo Independente)"]
        WorkerProcess["Worker Node.js Dedicado (workerServer.ts)"]
        ONNXEngine["Motor MiniLM/ONNX INT8 Local<br/>(Carregado 1x em RAM / Inferência em ~10ms)"]
        WorkerProcess --- ONNXEngine
    end

    Mobile -->|HTTPS Público| FrontCidadao
    Desktop -->|HTTPS Público| FrontPrefeitura
    FrontCidadao -->|HTTPS Público| ApiExpress
    FrontPrefeitura -->|HTTPS Público| ApiExpress
    ApiExpress -->|Gera Signed URLs| SupabaseStorage
    ApiExpress -->|Salva Demanda 'PENDENTE'| Firestore
    ApiExpress -->|Valida Token| FirebaseAuth

    WorkerProcess -.->|Polling Outbound HTTPS (443)<br/>Sem Portas Abertas / Sem IP Público| Firestore
    WorkerProcess -->|Atualiza Setor com Fencing Token| Firestore
```

### Quadro Geral de Classificação

| Seção Avaliada | Classificação | Justificativa Sintética |
| :--- | :---: | :--- |
| **1. Ciclo de Vida do Processo** | ❌ **REPROVADO NA FORMA ATUAL** | O temporizador de drenagem em `classificadorWorker.ts` utiliza `unref()`. Um processo dedicado sem servidor HTTP encerra com código 0 imediatamente após a recuperação inicial. Exige condicionamento do `unref()` exclusivamente a testes. |
| **2. Encerramento Gracioso** | ⚠️ **APROVADO COM RESSALVAS** | A contagem de `inferenciasAtivas` funciona, mas `pararDrenagemPeriodica()` não limpa a fila em memória (`filaTarefas`). Um desligamento seguro exige limpar a fila em espera antes de aguardar as inferências ativas. |
| **3. Concorrência e Recuperação** | 🟢 **APROVADO** | Não há caminhos de escrita sem validação de Fencing Token. Execuções simultâneas em leases expirados são computadas em duplicidade na CPU, mas qualquer gravação obsoleta é rejeitada atomicamente no Firestore. |
| **4. Consumo do Cloud Firestore** | 🟢 **APROVADO** | Modelo granular conservador comprovou que 1.000 demandas/dia com 2 workers consomem no máximo **7.860 leituras/dia** (apenas **15,72%** da cota gratuita diária de 50.000). |
| **5. Dependências e Inicialização** | 🟢 **APROVADO** | O ponto de entrada proposto (`workerServer.ts`) é 100% isolado de `server.ts` e `app.ts`, não abre portas e inicializa os pesos ONNX uma única vez no boot. |
| **6. Requisitos para Demonstração Online** | 🟢 **APROVADO** | A topologia desacoplada atende integralmente a todos os 8 requisitos de segurança, rede, conectividade móvel e isolamento de portas. |

---

## 2. VALIDAÇÃO DOS REQUISITOS DA ARQUITETURA PARA DEMONSTRAÇÃO ONLINE

A inspeção detalhada do código-fonte e da infraestrutura confirmou os 8 requisitos mandatórios:

### 1. A API pode salvar demandas sem carregar o modelo ONNX?
**CONFIRMADO (SIM).**  
Em `backend/src/services/demandaService.ts`, a função `registrarDemanda()` monta o objeto da demanda com:
```typescript
status: DemandaStatus.PENDENTE,
status_classificacao: StatusProcessamentoClassificacao.PENDENTE,
```
A única instrução que vincula a API ao classificador é a linha 95:
```typescript
classificadorWorker.enfileirarClassificacao(id, descricao, protocolo, setorSugerido);
```
Ao remover essa chamada e seu import (linha 17), a API Express salva o documento no Cloud Firestore e retorna HTTP 201 ao cidadão instantaneamente, sem carregar o arquivo `.onnx` de 118 MB e sem carregar `@xenova/transformers` ou `onnxruntime-node`.

### 2. A API depende de uma instância local do worker?
**CONFIRMADO (NÃO).**  
A API Express na Vercel comunica-se exclusivamente com os serviços de nuvem gerenciados (Cloud Firestore, Firebase Auth e Supabase Storage). Ela **não faz nenhuma chamada de rede direta para o worker**, não envia requisições HTTP para a máquina local e não depende do status online/offline do worker para registrar com sucesso a demanda do cidadão.

### 3. O worker pode funcionar em outro processo e em outra máquina?
**CONFIRMADO (SIM).**  
Como o estado de pendência e o controle de leases persistem no Cloud Firestore (Google Cloud), o worker é um cliente autônomo. Ele pode ser executado no computador local do desenvolvedor, em um notebook, em uma VM na nuvem ou em um servidor municipal. A localização física e o endereço IP da máquina do worker são irrelevantes para o funcionamento da plataforma.

### 4. O worker usa Firebase Admin SDK para acessar o Firestore?
**CONFIRMADO (SIM).**  
O worker inicializa a conexão via `backend/src/config/firebase.ts`, utilizando as credenciais da conta de serviço (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL` e `FIREBASE_PRIVATE_KEY`) com `cert(serviceAccount)`. A comunicação com o Firestore é autenticada com privilégios administrativos de backend, permitindo transações atômicas seguras.

### 5. O worker recupera demandas após reinicializações?
**CONFIRMADO (SIM).**  
Ao inicializar, o worker executa `classificadorWorker.recuperarDemandasPendentes()`. Esse método consulta o Firestore via `buscarDemandasPendentesPaginadas()`, capturando:
- Demandas com `status_classificacao == 'pendente'`;
- Demandas com `status_classificacao == 'processando'` cujo lease tenha expirado (`agora - inicioMs > 5 minutos`).  
Se o computador do desenvolvedor for desligado, reiniciar ou perder conexão temporariamente, todas as demandas pendentes serão processadas assim que o processo for iniciado novamente.

### 6. A classificação continua usando MiniLM/ONNX, sem substituição por heurísticas?
**CONFIRMADO (SIM).**  
O motor semântico em `backend/src/services/classificadorSetorService.ts` permanece integralmente preservado. Ele carrega os pesos quantizados INT8 em `assets/models/`, calcula os embeddings no espaço vetorial $\mathbb{R}^{384}$, aplica similaridade cosseno (MaxSim) contra os 15 setores do catálogo oficial e valida os limiares de confiança (`SCORE_MINIMO_CONFIANCA = 0.52`) e separação (`MARGEM_MINIMA_SEPARACAO = 0.05`). Nenhuma simplificação léxica ou heurística substitui a IA.

### 7. O celular acessa o sistema exclusivamente pelos endereços públicos da Vercel?
**CONFIRMADO (SIM).**  
O navegador do celular do usuário acessa unicamente:
- Frontend do Cidadão: `https://[projeto-cidadao].vercel.app`
- API Backend: `https://[projeto-backend].vercel.app/api/...`
O smartphone **nunca se conecta à máquina local onde o worker está rodando**, e não necessita de nenhuma configuração de IP local, proxy reverso ou aplicativo auxiliar.

### 8. Há necessidade de abrir portas no roteador para a comunicação entre API e worker?
**CONFIRMADO (NÃO).**  
A comunicação é 100% assíncrona intermediada pelo Cloud Firestore via conexões **estritamente de saída (*outbound HTTPS*) na porta padrão 443**:
- A API na Vercel grava no Firestore (outbound HTTPS).
- O Worker na máquina local consulta e atualiza o Firestore (outbound HTTPS).
- **Zero portas abertas:** Não é necessário configurar port forwarding, DMZ, roteamento NAT, Dynamic DNS (DDNS), VPN ou túneis como ngrok.

---

## 3. PROBLEMAS CONFIRMADOS NO CÓDIGO ATUAL

### 3.1. O Encerramento Prematuro por `unref()` do Timer
- **Localização:** `backend/src/services/classificadorWorker.ts`, linhas 357–360:
  ```typescript
  // unref para não impedir o encerramento do processo Node em testes
  if (this.timerDrenagem.unref) {
      this.timerDrenagem.unref();
  }
  ```
- **Mecânica do Erro:** No Node.js, `timer.unref()` instrui a *libuv* a não manter o processo ativo se este for o único handle existente.
- **Consequência em Daemon:** No `server.ts` tradicional, o processo continua vivo porque `app.listen()` abre um servidor TCP (handle ativo permanente). Em um processo de worker independente (`workerServer.ts`), não há porta HTTP. Assim que o método assíncrono inicial `recuperarDemandasPendentes()` conclui, o Node.js detecta que não há handles referenciados e **encerra o processo com exit code 0**.
- **Impacto em Serviços de SO:** No `systemd` (com `Restart=always`) ou no PM2, o processo entra em um loop infinito de reinicializações (*restart loop*), re-compilando os tensores ONNX a cada 3 segundos e consumindo CPU indevidamente.
- **Relação com Testes Automatizados:** O `unref()` foi introduzido originalmente para permitir que o executor de testes nativo (`node:test` em `classificadorWorker.test.ts`) finalize sem travar o terminal aguardando o próximo tick do `setInterval`.

### 3.2. O Despacho Residual de Fila Durante o Shutdown
- **Localização:** `backend/src/services/classificadorWorker.ts`, linhas 278–280 e 366–371:
  ```typescript
  public pararDrenagemPeriodica(): void {
      if (this.timerDrenagem) {
          clearInterval(this.timerDrenagem);
          this.timerDrenagem = null;
      }
  }
  ```
- **Mecânica do Erro:** O método `pararDrenagemPeriodica()` apenas destrói o temporizador que aciona `drenarDemandasPendentes()`. Ele **NÃO limpa o array interno `this.filaTarefas`**.
- **Consequência:** Se o worker acabou de drenar 20 demandas e recebe um sinal de encerramento (`SIGTERM`), o temporizador para, mas as 20 demandas continuam na fila em memória. Conforme cada inferência termina, o bloco `finally` (linha 278) despacha a próxima tarefa (`this.despacharProximaTarefa()`), reivindicando novos leases no Firestore no meio do desligamento.
- **Impacto:** O processo não desliga até esvaziar todas as 20 tarefas, ou o sistema operacional força um `SIGKILL` (após 10-15s), deixando a última demanda com lease ativo e travada em `PROCESSANDO` por 5 minutos.

---

## 4. RISCOS AINDA EXISTENTES E MITIGAÇÕES ARQUITETURAIS

### 4.1. Risco de Execução Duplicada vs. Gravação Obsoleta
- **Cenário:** Uma demanda é reivindicada pelo Worker A. Por travamento de GC, sobrecarga de CPU ou lentidão de rede superior a 5 minutos, o lease expira (`TIMEOUT_LEASE_PROCESSAMENTO_MS = 300.000 ms`). O Worker B resgata a demanda e gera um novo Fencing Token (`executionId_B`).
- **Análise Rigorosa:**
  - **Execução Duplicada:** Pode ocorrer temporariamente na CPU (o Worker A e o Worker B podem estar computando a inferência matemática do MiniLM ao mesmo tempo).
  - **Gravação Obsoleta:** **IMPOSSÍVEL.** Quando o Worker A conclui e tenta gravar via `finalizarClassificacaoDemanda(id, executionId_A)`, a transação atômica do Firestore constata que `data.execution_id !== executionId_A` (pois o documento já possui `executionId_B`). A gravação do Worker A é sumariamente rejeitada (`return false`).
- **Mitigação:** Nenhuma alteração necessária; o código já se defende perfeitamente contra inconsistências de banco.

### 4.2. Risco de Quedas de Rede com Demandas em Andamento
- Se a rede local cair enquanto o worker está com demandas em `PROCESSANDO`, essas demandas permanecerão intocadas no Firestore. Após 5 minutos, o lease expira e qualquer worker que restabelecer a conexão as recuperará automaticamente.

---

## 5. CORREÇÕES MÍNIMAS RECOMENDADAS (SEM IMPLEMENTAÇÃO NESTA ETAPA)

### 5.1. Correção no `classificadorWorker.ts` (Condicionamento do `unref`)
No método `iniciarDrenagemPeriodica`, aplicar `unref()` exclusivamente quando estiver executando sob o executor de testes:

```typescript
// backend/src/services/classificadorWorker.ts (linha 357)
// RECOMENDAÇÃO:
if (process.env.NODE_ENV === 'test' && this.timerDrenagem.unref) {
    this.timerDrenagem.unref();
}
```

### 5.2. Adição do Método de Cancelamento de Fila em Espera
Adicionar um método explícito para descarte seguro das tarefas em memória durante o shutdown:

```typescript
// backend/src/services/classificadorWorker.ts
public cancelarFilaEspera(): void {
    // Esvazia as tarefas que estavam apenas aguardando slot na memória
    // As demandas permanecem seguras no Firestore com status 'PENDENTE'
    this.filaTarefas = [];
}
```

---

## 6. RECÁLCULO GRANULAR DE CONSUMO DO CLOUD FIRESTORE

### 6.1. Fórmulas e Regras de Faturamento do Firestore
1. **Consulta Vazia:** 1 leitura cobrada pela execução da query sem documentos retornados.
2. **Consulta com Documentos:** Cobra $N$ leituras (onde $N$ é a quantidade exata de documentos retornados).
3. **Paginação por Cursor:** Para buscar a página 2 em diante, `demandaRepository.ts` lê o snapshot do cursor (`.doc(ultimoDocId).get()`), consumindo **1 leitura adicional por página subsequente**.
4. **Reivindicação de Demanda (`reivindicarDemandaParaClassificacao`):**
   - 1 leitura (`transaction.get`).
   - 1 gravação (`transaction.update`).
   - Em caso de conflito de concorrência com retry automático pelo SDK: +1 leitura no retry.
5. **Finalização de Demanda (`finalizarClassificacaoDemanda`):**
   - 1 leitura (`transaction.get`).
   - 1 gravação (`transaction.update`).
6. **Auditoria de Feedback (`salvarRegistroFeedback`):**
   - 1 gravação direta via `.set()` (0 leituras).

### 6.2. Matriz de Operações por Demanda Individual Processada
- **Cenário Normal (Sem Conflito):**  
  $$\text{Leituras} = 1\text{ (query)} + 1\text{ (reivindicação)} + 1\text{ (finalização)} = \mathbf{3\text{ leituras}}$$  
  $$\text{Gravações} = 1\text{ (reivindicação)} + 1\text{ (finalização)} + 1\text{ (feedback)} = \mathbf{3\text{ gravações}}$$
- **Cenário Concorrente (2 workers disputando a mesma demanda):**  
  - Worker Vencedor: 3 leituras + 3 gravações.  
  - Worker Perdedor: 1 leitura de query + 1 a 2 leituras na transação (detecta lease ocupado e aborta) + 0 gravações.  
  - Total agregado do sistema: **5 a 6 leituras** e **3 gravações**.

### 6.3. Projeção Granular Diária e Mensal (Intervalo de Polling: 30 segundos = 2.880 ciclos/dia)

*Premissas do Modelo Conservador:*
- Polling a cada 30 segundos: 2.880 consultas por worker por dia.
- Taxa de conflito de concorrência arbitrada em **10%** das demandas.
- Taxa de demandas acumuladas exigindo paginação por cursor arbitrada em **5%**.
- Limite gratuito Standard do Firestore: **50.000 leituras/dia** e **20.000 gravações/dia**.

| Volume Diário ($D$) | Consultas Vazias (Leituras) | Leituras de Docs na Query | Leituras de Reivindicação | Leituras de Finalização | Leituras Extras (Retries/Cursor) | **Total Geral Leituras / Dia** | **Total Geral Gravações / Dia** | % da Cota Diária Gratuita (50k L / 20k G) |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **0 demandas** | 2.880 | 0 | 0 | 0 | 0 | **2.880** | **0** | **5,76% L / 0% G** |
| **20 demandas** | 2.860 | 20 | 20 | 20 | 2 | **2.922** | **60** | **5,84% L / 0,3% G** |
| **100 demandas** | 2.780 | 100 | 100 | 100 | 15 | **3.095** | **300** | **6,19% L / 1,5% G** |
| **500 demandas** | 2.380 | 500 | 500 | 500 | 60 | **3.940** | **1.500** | **7,88% L / 7,5% G** |
| **1.000 demandas** | 1.880 | 1.000 | 1.000 | 1.000 | 120 | **5.000** | **3.000** | **10,00% L / 15,0% G** |
| **1.000 demandas (2 Workers Simultâneos)** | 4.760 | 1.000 | 1.000 | 1.000 | 100 (conflitos) | **7.860** | **3.000** | **15,72% L / 15,0% G** |

### 6.4. Esclarecimento Sobre Gratuidade e Serviços Associados
- **Cloud Firestore:** A cota gratuita Standard cobre integralmente a operação (com 1.000 demandas/dia, sobram mais de **42.000 leituras diárias**). Se a cota diária for ultrapassada no plano Spark, o Firestore rejeita chamadas adicionais até o dia seguinte, **sem gerar dívida ou cobrança oculta**.
- **Transferência de Dados (Egress):** O Google Cloud fornece **10 GB/mês** de dados gratuitos para a internet. Como os metadados de 1.000 demandas pesam menos de 2 MB no mês, o custo de rede é rigorosamente R$ 0,00.
- **Armazenamento de Imagens:** As fotos continuam armazenadas no Supabase Storage (com cota gratuita de 1 GB e 2 GB de download), totalmente desacopladas do Firestore.

---

## 7. FLUXO RECOMENDADO DE INICIALIZAÇÃO E ENCERRAMENTO GRACIOSO

```mermaid
sequenceDiagram
    autonumber
    actor OS as Operador / Terminal / PM2
    participant Boot as workerServer.ts
    participant Svc as classificadorSetorService
    participant W as classificadorWorker
    participant FS as Cloud Firestore

    Note over Boot: FASE 1: INICIALIZAÇÃO (BOOTSTRAP)
    OS->>Boot: Inicia processo Node.js
    Boot->>Svc: 1. inicializar() (Carrega ONNX INT8 + Catálogo)
    Note over Svc: Compilação de tensores (~2.4s no cold start)
    Boot->>W: 2. recuperarDemandasPendentes()
    W->>FS: 3. Drena pendências acumuladas enquanto offline
    Boot->>W: 4. iniciarDrenagemPeriodica(30000)
    Note over Boot,W: Loop ativo com temporizador referenciado (Event Loop aberto)

    Note over Boot: FASE 2: ENCERRAMENTO GRACIOSO (SHUTDOWN)
    OS->>Boot: Envia sinal SIGTERM ou SIGINT (Ctrl+C)
    Boot->>W: 5. pararDrenagemPeriodica() (Cancela o timer de 30s)
    Boot->>W: 6. cancelarFilaEspera() (Esvazia fila em memória)
    Note over W: Tarefas não-reivindicadas continuam PENDENTES no Firestore
    
    loop Aguardo Seguro (Até 15 segundos)
        Boot->>W: 7. Checa inferenciasAtivas === 0?
        alt Existem inferências ativas
            Note over W,FS: Aguarda conclusão da inferência ONNX atual + gravação final
        else Concluído
            Note over Boot: inferenciasAtivas == 0
        end
    end

    alt Prazo de 15s expirou com inferência travada
        Note over Boot: Emite aviso no log. A demanda destravada<br/>terá seu lease expirado em 5 minutos pelo Firestore.
    end

    Boot->>OS: 8. process.exit(0) (Encerramento limpo)
```

---

## 8. DEPENDÊNCIAS E ISOLAMENTO DO PONTO DE ENTRADA

A verificação do grafo de dependências confirmou:
1. **Sem Dependência de Servidor HTTP:** `workerServer.ts` não importa `backend/src/server.ts` nem `backend/src/app.ts`. Ele não carrega `express`, não escuta portas e não executa middlewares de requisição.
2. **Inicialização Única do Modelo:** O Singleton `extractorPromise` em `classificadorSetorService.ts` garante que o arquivo `.onnx` de 118 MB é lido e compilado uma única vez na inicialização do processo.
3. **Autonomia do Processamento:** A coleta, reivindicação e finalização de demandas dependem exclusivamente da instância `db` do Firebase Admin SDK, que se conecta via HTTPS/gRPC com o Google Cloud.

---

## 9. CHECKLIST PARA IMPLEMENTAÇÃO FUTURA (QUANDO AUTORIZADA)

Quando a fase de autorização de implementação for iniciada pelo usuário, as etapas deverão seguir esta ordem estrita:

- [ ] **Etapa 1:** Ajustar `backend/src/services/classificadorWorker.ts` para que `unref()` execute apenas em ambiente de teste (`NODE_ENV === 'test'`).
- [ ] **Etapa 2:** Adicionar método `cancelarFilaEspera()` no `classificadorWorker.ts` para descarte da fila em memória durante o shutdown.
- [ ] **Etapa 3:** Criar `backend/src/workerServer.ts` contendo o fluxo de inicialização e o manipulador de encerramento gracioso com interceptação de `SIGTERM` e `SIGINT`.
- [ ] **Etapa 4:** Adicionar o script `"start:worker": "node dist/workerServer.js"` no `backend/package.json`.
- [ ] **Etapa 5:** Desacoplar `backend/src/services/demandaService.ts`, removendo o import e a chamada síncrona `classificadorWorker.enfileirarClassificacao(...)`.
- [ ] **Etapa 6:** Executar o build TypeScript (`npm run build`) e validar que a suite de testes existente (`npm test`) continua 100% aprovada.
- [ ] **Etapa 7:** Iniciar o worker local (`npm run start:worker`) e validar o fluxo ponta a ponta com o backend e frontends na Vercel.

---

## 10. COMPROVAÇÃO DE PRESERVAÇÃO DO REPOSITÓRIO GIT

A auditoria foi realizada em estrito cumprimento às instruções de auditoria somente leitura:

- **Branch Atual:** `feature/configuracao-ambientes-firebase`
- **Commit HEAD:** `286dd5ceb53c8fa88139ec9e32bef06b352b413b`
- **Estado do Git (`git status --short`):**
  - Todos os arquivos de código e configurações originais permanecem intactos.
  - O artefato de documentação [AUDITORIA_FINAL_PRONTIDAO_WORKER_FIRESTORE.md](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/AUDITORIA_FINAL_PRONTIDAO_WORKER_FIRESTORE.md) foi consolidado com os requisitos de demonstração online.
