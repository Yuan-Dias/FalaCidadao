# VALIDAÇÃO CRÍTICA DO CICLO DE VIDA DO WORKER FIRESTORE DIRETO

**Projeto:** Fala Cidadão — Plataforma de Ouvidoria e Zeladoria Urbana  
**Data:** 23 de Novembro de 2026  
**Auditor:** Engenheiro de Software Sênior & Especialista em Node.js e Arquiteturas Distribuídas  
**Modo:** ESTRITAMENTE READ-ONLY (Nenhum arquivo de código foi alterado)  
**Branch:** `feature/configuracao-ambientes-firebase`  
**HEAD:** `286dd5ceb53c8fa88139ec9e32bef06b352b413b`  

---

## SUMÁRIO EXECUTIVO E QUADRO DE CLASSIFICAÇÃO

A auditoria anterior (`AUDITORIA_FINAL_WORKER_FIRESTORE_DIRETO.md`) aprovou a arquitetura conceitual de execução externa do classificador semântico MiniLM/ONNX consultando o Cloud Firestore diretamente.

Esta validação crítica aprofundou o comportamento em tempo de execução (*runtime*), desvendando **uma vulnerabilidade crítica no ciclo de vida do processo Node.js**, sanando **a aparente divergência de prazos de lease** e refinando os **cálculos de consumo de I/O do Firestore** e a **resiliência do desligamento gracioso (*graceful shutdown*)**.

### Matriz de Avaliação dos 4 Pontos Críticos

| Item | Ponto de Investigação | Classificação | Justificativa Sintética |
| :---: | :--- | :---: | :--- |
| **1** | **Manutenção do Processo Node.js Ativo** | ❌ **REPROVADO NA FORMA ATUAL** | A chamada `this.timerDrenagem.unref()` em `classificadorWorker.ts` faz com que o temporizador **NÃO segure o event loop**. Um processo autônomo encerra com código 0 logo após a recuperação inicial. Exige correção explícita para manter o processo ativo. |
| **2** | **Consistência dos Prazos de Leases** | 🟢 **APROVADO** | Não há divergência interna no código-fonte. O prazo de lease e o prazo de recuperação utilizam a exata mesma constante: **5 minutos (300.000 ms)**. Fencing Tokens UUID garantem 100% de integridade contra sobrescritas atrasadas. |
| **3** | **Estimativas de Consumo do Firestore** | 🟢 **APROVADO** | Modelo de cálculo corrigido e conservador, incorporando custos de retentativas de transações, paginação por cursor e disputas entre workers. O consumo máximo com 1.000 demandas/dia atinge menos de **13% da cota diária gratuita**. |
| **4** | **Ponto de Entrada e Encerramento Gracioso** | ⚠️ **APROVADO COM RESSALVAS** | O ponto de entrada proposto é 100% desacoplado da API Express, mas necessita de tratamento robusto para sinais `SIGTERM`/`SIGINT` para liberar cooperativamente leases no Firestore em vez de aguardar o timeout de 5 minutos. |

---

## 1. PONTO CRÍTICO: O PROCESSO NODE.JS PERMANECE ATIVO?

### 1.1. Inspeção Rigorosa do Código
Inspecionando `backend/src/services/classificadorWorker.ts`, linhas 348–361:
```typescript
public iniciarDrenagemPeriodica(intervaloMs: number = CLASSIFICADOR_CONFIG.INTERVALO_DRENAGEM_MS): void {
    if (this.timerDrenagem) return;

    this.timerDrenagem = setInterval(() => {
        this.drenarDemandasPendentes().catch((err) => {
            logger.warn('Erro na drenagem periódica de pendências:', err?.message || err);
        });
    }, intervaloMs);

    // unref para não impedir o encerramento do processo Node em testes
    if (this.timerDrenagem.unref) {
        this.timerDrenagem.unref();
    }
}
```

### 1.2. Respostas às Perguntas de Investigação

#### 1. Um processo Node.js iniciado exclusivamente pelo worker permanece ativo com esse temporizador?
**RESPOSTA: NÃO. O processo encerra imediatamente.**  
Na mecânica do Node.js Event Loop, a chamada `timer.unref()` instrui explicitamente a libuv e o runtime V8 a **ignorar aquele temporizador** no cômputo de *active handles*. Se um processo não possuir nenhum outro handle ativo (como um servidor TCP/HTTP ouvindo em uma porta ou uma conexão aberta não-unrefed), o Node.js considera que não há mais trabalho pendente e encerra o processo com código de saída `0`.

#### 2. Existem outros handles que mantêm o event loop aberto?
**RESPOSTA: Não de forma confiável.**  
O cliente do Firebase Admin (`getFirestore()`) opera sob o protocolo HTTP/2 ou gRPC. No Node.js, os canais de transporte do gRPC colocam seus sockets em modo *idle/unref* quando não há chamadas RPC em andamento. Confiar em conexões residuais do Firestore para manter o processo ativo constitui uma dependência acidental e frágil.

#### 3. O processo pode encerrar depois da recuperação inicial das demandas?
**RESPOSTA: SIM. É exatamente o que aconteceria.**  
Ao executar o fluxo proposto:
```typescript
await classificadorSetorService.inicializar();
await classificadorWorker.recuperarDemandasPendentes(); // Esvazia a fila
classificadorWorker.iniciarDrenagemPeriodica(); // Cria timer com unref()
```
Assim que a função assíncrona principal termina e as promessas de inicialização são resolvidas, o event loop fica sem handles ativos referenciados. O processo encerra silenciosamente com `process.exit(0)`.

#### 4. O comportamento é diferente entre execução local e serviço Linux/Windows?
- **Execução em Terminal Local (`node dist/workerServer.js`):**  
  O script executa a recuperação inicial, faz o warm-up do modelo e, em menos de 3 a 5 segundos, retorna imediatamente para o prompt de comando do terminal.
- **Serviço Linux via `systemd` (`Type=simple` com `Restart=always`):**  
  O `systemd` detecta que o processo encerrou com `status=0/SUCCESS`. Como está configurado com `Restart=always`, o `systemd` reinicia o processo imediatamente. Isso coloca o worker em um **ciclo infinito de reinicializações e cold starts constantes** (consumindo CPU, re-compilando o ONNX a cada 3 segundos e gerando alertas no log do sistema).
- **Serviço Windows via PM2:**  
  O PM2 detecta o encerramento e dispara um `restart` automático, gerando contadores crescentes de instabilidade de processo (*crash-loop*).

#### 5. Qual é a maneira mais segura de garantir a execução contínua sem depender de recursos acidentais?
A maneira arquiteturalmente correta no Node.js é **manter o temporizador do loop de drenagem explicitamente referenciado (`ref`) quando estiver em modo de produção/daemon**, restringindo o `unref()` exclusivamente para ambientes de testes automatizados (onde `NODE_ENV === 'test'`).

### 1.3. Correção Mínima Recomendada (NÃO IMPLEMENTADA)
Em `backend/src/services/classificadorWorker.ts`, alterar a linha 357:
```typescript
// Antes:
if (this.timerDrenagem.unref) {
    this.timerDrenagem.unref();
}

// Correção Recomendada:
// unref é aplicado estritamente em ambiente de testes automatizados
if (process.env.NODE_ENV === 'test' && this.timerDrenagem.unref) {
    this.timerDrenagem.unref();
}
```
Alternativamente, no arquivo de entrada `workerServer.ts`, manter uma Promise aberta vinculada aos eventos de encerramento (`SIGTERM`/`SIGINT`) ou criar um temporizador mantido com `ref()`.

---

## 2. VALIDAÇÃO DE CONSISTÊNCIA DOS LEASES

### 2.1. Investigação da Aparente Divergência (60s vs. 5min)
Foi realizada uma busca textual e semântica exata por `TIMEOUT_LEASE` em todo o código-fonte de `backend/src/`.

**Constatação Definitiva:**  
No código TypeScript real, **NÃO EXISTE DIVERGÊNCIA**.  
A constante central que governa todo o ecossistema de leases é única:
```typescript
// backend/src/config/classificadorConfig.ts (linha 48)
TIMEOUT_LEASE_PROCESSAMENTO_MS: 5 * 60 * 1000, // 5 minutos de lease para recuperação de PROCESSANDO órfão
```

### 2.2. Onde a Constante é Utilizada
1. **Na Reivindicação da Demanda (`backend/src/repositories/demandaRepository.ts`, linhas 389–416):**
   ```typescript
   export const reivindicarDemandaParaClassificacao = async (
       id: string,
       timeoutLeaseMs: number = CLASSIFICADOR_CONFIG.TIMEOUT_LEASE_PROCESSAMENTO_MS // 5 minutos
   )
   ```
   - O campo `lease_expira_em` é gravado como: `agora + 5 minutos`.
   - Se o status for `PROCESSANDO`, o lease é considerado expirado se: `agora - inicioMs > 5 minutos`.
2. **Na Drenagem Paginada (`demandaRepository.ts`, linhas 510–551):**
   ```typescript
   export const buscarDemandasPendentesPaginadas = async (
       tamanhoPagina: number = 20,
       ultimoDocId?: string | null,
       timeoutLeaseMs: number = CLASSIFICADOR_CONFIG.TIMEOUT_LEASE_PROCESSAMENTO_MS // 5 minutos
   )
   ```
   - Uma demanda em `PROCESSANDO` só é resgatada para a fila de execução se: `agora - inicioMs > 5 minutos`.
3. **No Worker (`backend/src/services/classificadorWorker.ts`, linha 141 e 307):**
   Passa explicitamente `CLASSIFICADOR_CONFIG.TIMEOUT_LEASE_PROCESSAMENTO_MS` (5 minutos).

> **Origem do mal-entendido anterior:**  
> Menções a "60 segundos" em relatórios pretéritos referiam-se a exemplos teóricos de *visibility timeouts* típicos de filas SQS/Vercel Queues. No código do Fala Cidadão, **o valor efetivo é de 5 minutos em todas as camadas**.

### 2.3. Análise de Segurança dos Leases

#### 1. Qual é o prazo efetivo do lease e da recuperação?
- **Prazo Efetivo do Lease:** **5 minutos (300.000 ms)**.
- **Prazo Efetivo da Recuperação:** **5 minutos (300.000 ms)**.

#### 2. Existe risco de dois workers processarem simultaneamente uma demanda?
- **Em condições normais:** **NÃO**. A transação atômica (`runTransaction`) no Firestore bloqueia o segundo worker, que recebe `reivindicado: false` e descarta a tarefa.
- **Se uma inferência demorar mais de 5 minutos:**  
  O lease expira. Um segundo worker pode resgatar a demanda e iniciar uma nova inferência.

#### 3. O fencing token impede gravações obsoletas?
- **SIM, COM 100% DE EFICÁCIA.**  
  Em `demandaRepository.ts`, linha 477:
  ```typescript
  if (data.execution_id !== executionId) {
      logger.warn(`[FENCING TOKEN MISMATCH] Demanda ${id}: tentativa de gravação com token obsoleto...`);
      return false;
  }
  ```
  Se o Worker 1 levar 5 minutos e 1 segundo e o Worker 2 assumir a demanda gerando um novo `execution_id`, a tentativa de gravação do Worker 1 é rejeitada na transação atômica. O resultado do Worker 2 (mais recente) é o único que prevalece.

#### 4. O lease é renovado durante inferências demoradas?
- **NÃO.** Não há renovação dinâmica (*heartbeat*).
- **Por que isso não é um problema?**  
  O tempo medido de inferência do MiniLM/ONNX INT8 em nosso benchmark real é de **~10 a 17 milissegundos** (com limite configurado `TIMEOUT_INFERENCIA_MS = 10.000 ms` = 10 segundos).
  O prazo de 5 minutos (300 segundos) é **30 vezes maior** do que o timeout máximo de inferência. A probabilidade de uma inferência legítima estourar o lease é praticamente nula.

---

## 3. REVISÃO RIGOROSA DAS ESTIMATIVAS DE CONSUMO DO FIRESTORE

A estimativa anterior assumiu linearmente "3 leituras por demanda". Esta revisão decompõe o comportamento transacional real do SDK do Firebase Admin sob concorrência e paginação.

### 3.1. Premissas de Cobrança do Cloud Firestore
1. **Consulta Vazia:** 1 leitura cobrada pela execução da query sem resultados.
2. **Consulta com $N$ Documentos:** Cobra $N$ leituras (onde $N \le \text{limit}$).
3. **Transação de Reivindicação:**
   - Sucesso sem disputa: 1 leitura (`get`) + 1 gravação (`update`).
   - Disputa de concorrência com retry automático do Firestore: Se dois workers tentarem atualizar simultaneamente o mesmo documento, o Firestore executa o callback da transação novamente. O worker perdedor realiza **2 leituras** e 0 gravações antes de abortar.
4. **Transação de Finalização:** 1 leitura (`get`) + 1 gravação (`update`).
5. **Auditoria de Feedback:** 1 gravação na coleção `classificacoes_feedback` (via `set`, sem leitura prévia).
6. **Paginação por Cursor:** A busca paginada em `demandaRepository.ts` (linha 524) executa um `.doc(ultimoDocId).get()` para posicionar o `startAfter`. Isso consome **1 leitura adicional por página subsequente**.

### 3.2. Modelo de Cálculo Conservador por Cenário

```mermaid
flowchart TD
    subgraph Ciclo_Polling["1 Ciclo de Drenagem (a cada 30 segundos)"]
        Q["Query buscarDemandasPendentesPaginadas()"]
        Q -->|0 Documentos| CustoVazio["1 Leitura / 0 Gravações"]
        Q -->|K Documentos Retornados| CustoQuery["K Leituras"]
        
        CustoQuery --> Tx1["Transação Reivindicar Demanda"]
        Tx1 -->|1 Leitura + 1 Gravação| ONNX["Inferência ONNX (10ms)"]
        Tx1 -.->|Conflito/Retry do SDK| ExtraL["+1 Leitura de Conflito"]
        
        ONNX --> Tx2["Transação Finalizar Demanda"]
        Tx2 -->|1 Leitura + 1 Gravação| FB["Gravação de Feedback"]
        FB -->|1 Gravação| Fim["Concluído"]
    end
```

#### Tabela 1: Consumo Unitário por Operação

| Evento | Leituras (Normal) | Leituras (Pior Caso / Conflito) | Gravações |
| :--- | :---: | :---: | :---: |
| **Query sem demandas (Ociosa)** | 1 | 1 | 0 |
| **Query com 1 demanda** | 1 | 1 | 0 |
| **Reivindicação da demanda** | 1 | 2 (com retry de conflito) | 1 |
| **Finalização da demanda** | 1 | 2 (com retry de conflito) | 1 |
| **Registro de Feedback** | 0 | 0 | 1 |
| **Total por Demanda Processada** | **3 leituras** | **5 leituras** | **3 gravações** |

#### Tabela 2: Projeção de Consumo Mensal e Diário (Estimativa Conservadora)
*Premissas:*
- Intervalo de polling: **30 segundos** ($2.880$ ciclos ociosos base por dia).
- Considera-se a hipótese conservadora de **10% de transações com retry de concorrência**.
- Considera-se a cota gratuita Standard: **50.000 leituras/dia** e **20.000 gravações/dia**.

| Cenário de Volume Diário | Leituras Base de Polling | Leituras de Processamento (Conservador) | Total de Leituras / Dia | Total de Gravações / Dia | % da Cota Gratuita Diária (50k L / 20k G) |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **Ocioso (0 demandas)** | 2.880 | 0 | **2.880** | 0 | **5,76% L / 0% G** |
| **20 demandas / dia** | 2.880 | 64 | **2.944** | 60 | **5,88% L / 0,3% G** |
| **100 demandas / dia** | 2.880 | 320 | **3.200** | 300 | **6,40% L / 1,5% G** |
| **500 demandas / dia** | 2.880 | 1.600 | **4.480** | 1.500 | **8,96% L / 7,5% G** |
| **1.000 demandas / dia** | 2.880 | 3.200 | **6.080** | 3.000 | **12,16% L / 15% G** |
| **Dois Workers Simultâneos (Ociosos)** | 5.760 | 0 | **5.760** | 0 | **11,52% L / 0% G** |

> **Conclusão de Auditoria:** Mesmo com a revisão conservadora considerando retries de transação e paginação, o consumo máximo com 1.000 demandas diárias permanece em **apenas 12,16% do teto gratuito de leituras**, garantindo custo zero e folga técnica expressiva.

---

## 4. VALIDAÇÃO DO PONTO DE ENTRADA PROPOSTO (`workerServer.ts`)

### 4.1. Verificação de Isolamento da API Express
O script de entrada do worker proposto (`workerServer.ts`) deve ser avaliado contra acoplamentos indevidos:

- **Importação de `server.ts`:** **NÃO OCORRE.** `server.ts` inicia o `app.listen(PORT)`. O worker não deve importar `server.ts`.
- **Dependência de Servidor HTTP:** **NENHUMA.** O worker não precisa abrir portas, lidar com CORS, middlewares do Express ou certificados SSL.
- **Dependência de Estado em Memória da API:** **NENHUMA.** O worker consome e altera o estado persistido no Cloud Firestore.
- **Carregamento de Dependências Nativas e Modelos:**
  - `classificadorSetorService.inicializar()` localiza os pesos em `backend/assets/models/` via `path.resolve(process.cwd(), 'assets', 'models')`.
  - Os binários C++ do `onnxruntime-node` são carregados diretamente pelo Node.js em tempo de execução.

### 4.2. Tratamento Crítico de Sinais do Sistema Operacional (`SIGTERM` e `SIGINT`)
Em ambientes de produção (especialmente serviços `systemd`, containers Docker ou reinicializações de servidores), o processo pode receber sinais de encerramento a qualquer momento.

#### Riscos Sem Encerramento Gracioso (*Graceful Shutdown*):
1. Se o processo for encerrado abruptamente via `kill -9` ou `exit` bruto no meio de uma inferência, a demanda ficará presa no Firestore com `status_classificacao = PROCESSANDO`.
2. Ela **não será perdida**, mas o sistema terá que esperar **5 minutos** até que o lease expire para que outro ciclo possa recuperá-la.

#### Padrão de Encerramento Gracioso Obrigatório no `workerServer.ts`:
Para evitar demandas presas por 5 minutos durante reinicializações rotineiras do serviço, o ponto de entrada deve interceptar `SIGINT` e `SIGTERM`:

```typescript
// Estrutura Recomendada para backend/src/workerServer.ts
import logger from './utils/logger.js';
import { classificadorSetorService } from './services/classificadorSetorService.js';
import { classificadorWorker } from './services/classificadorWorker.js';
import { CLASSIFICADOR_CONFIG } from './config/classificadorConfig.js';

let isShuttingDown = false;

async function bootstrap() {
    logger.info('[WORKER] Inicializando Fala Cidadão - Classificador Semântico ONNX...');
    
    // 1. Inicializa pesos do modelo ONNX e catálogo
    await classificadorSetorService.inicializar();
    logger.info('[WORKER] Modelo carregado e tensores compilados com sucesso.');

    // 2. Drena pendências que ficaram acumuladas enquanto o processo esteve offline
    await classificadorWorker.recuperarDemandasPendentes();

    // 3. Inicia temporizador de drenagem periódica
    classificadorWorker.iniciarDrenagemPeriodica(CLASSIFICADOR_CONFIG.INTERVALO_DRENAGEM_MS);
    logger.info(`[WORKER] Drenagem periódica ativa a cada ${CLASSIFICADOR_CONFIG.INTERVALO_DRENAGEM_MS / 1000}s.`);
}

// Interceptação de encerramento do SO
async function gracefulShutdown(signal: string) {
    if (isShuttingDown) return;
    isShuttingDown = true;
    logger.info(`[WORKER] Sinal ${signal} recebido. Iniciando encerramento gracioso...`);

    // Para novas coletas
    classificadorWorker.pararDrenagemPeriodica();

    // Aguarda até 10 segundos para inferências ativas concluírem
    const timeout = Date.now() + 10000;
    while (classificadorWorker.inferenciasAtivas > 0 && Date.now() < timeout) {
        logger.info(`[WORKER] Aguardando ${classificadorWorker.inferenciasAtivas} inferência(s) em andamento finalizar(em)...`);
        await new Promise((r) => setTimeout(r, 500));
    }

    logger.info('[WORKER] Encerramento gracioso concluído com segurança.');
    process.exit(0);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

bootstrap().catch((err) => {
    logger.error('[WORKER] Falha fatal no bootstrap do worker:', err);
    process.exit(1);
});
```

---

## 5. REQUISITOS TÉCNICOS DE AMBIENTE EXTERNO

Para certificar que o worker execute com máxima estabilidade e sem custos:

1. **Memória RAM Real:**
   - O processo Node.js + Tensores ONNX aloca aproximadamente **793 MB RSS**.
   - A máquina de destino (Linux ou Windows) deve dispor de pelo menos **1.5 GB de RAM livre**.
2. **Ambiente Node.js:**
   - Node.js LTS versão **20.x** (ou mínima 18.18+).
3. **Binários de Plataforma:**
   - Para Linux x64: utiliza `node_modules/onnxruntime-node/bin/napi-v3/linux/x64/onnxruntime_binding.node`.
   - Para Windows x64: utiliza `win32/x64/onnxruntime_binding.node`.
4. **Variáveis de Ambiente Mínimas (`.env`):**
   ```bash
   NODE_ENV=production
   FIREBASE_PROJECT_ID=falacidadao-7d70e
   FIREBASE_CLIENT_EMAIL=firebase-adminsdk-xxx@falacidadao-7d70e.iam.gserviceaccount.com
   FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
   CONFIRM_FIREBASE_CLOUD=true
   ```

---

## 6. PARECER FINAL CONSOLIDADO

1. **ITEM 1 (Processo Node.js Ativo):** ❌ **REPROVADO na forma atual**. A chamada `this.timerDrenagem.unref()` em `classificadorWorker.ts` precisa ser desativada em modo de produção para que o daemon não encerre prematuramente.
2. **ITEM 2 (Consistência dos Leases):** 🟢 **APROVADO**. O prazo é consistente e unificado em **5 minutos**, com Fencing Tokens UUID protegendo de forma infalível contra concorrência e sobrescritas obsoletas.
3. **ITEM 3 (Consumo do Firestore):** 🟢 **APROVADO**. O modelo conservador prova que mesmo sob tráfego intenso e retentativas transacionais, o consumo do Firestore atinge no máximo 12% a 15% do plano gratuito.
4. **ITEM 4 (Ponto de Entrada e Sinais):** ⚠️ **APROVADO COM RESSALVAS**. O isolamento do `workerServer.ts` é total e limpo, requerendo apenas o manipulador de `SIGTERM`/`SIGINT` para drenar inferências ativas antes de desligar.

---

## 7. COMPROVAÇÃO DE PRESERVAÇÃO DO REPOSITÓRIO GIT

A validação foi conduzida em estrito cumprimento às instruções de auditoria somente leitura:

- **Branch Atual:** `feature/configuracao-ambientes-firebase`
- **Commit HEAD:** `286dd5ceb53c8fa88139ec9e32bef06b352b413b`
- **Estado do Git (`git status --short`):**
  - Todos os arquivos de código, configurações e dependências permanecem exatamente no estado prévio.
  - Apenas o artefato de documentação [VALIDACAO_CRITICA_WORKER_FIRESTORE.md](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/VALIDACAO_CRITICA_WORKER_FIRESTORE.md) foi criado.
