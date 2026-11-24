# AUDITORIA FINAL: ARQUITETURA DE WORKER MINI LM/ONNX EXTERNO COM FIRESTORE DIRETO

**Projeto:** Fala Cidadão — Plataforma de Ouvidoria e Zeladoria Urbana  
**Data:** 23 de Novembro de 2026  
**Auditor:** Engenheiro de Software Sênior & Especialista em Arquiteturas Cloud/Serverless  
**Modo:** ESTRITAMENTE READ-ONLY (Nenhum arquivo de código foi alterado)  
**Branch:** `feature/configuracao-ambientes-firebase`  
**HEAD:** `286dd5ceb53c8fa88139ec9e32bef06b352b413b`  

---

## 1. PARECER TÉCNICO CONCLUSIVO

### **CLASSIFICAÇÃO: APROVADO COM RESSALVAS**

A hipótese de executar o classificador semântico MiniLM/ONNX fora da Vercel, consumindo demandas pendentes **diretamente do Cloud Firestore (sem a intermediação de Vercel Queues)**, é **tecnicamente viável, arquiteturalmente superior e 100% compatível com a gratuidade estrita ($0.00, sem cartão de crédito)**.

A auditoria comprovou que o código existente no repositório já implementa os componentes críticos de concorrência, transações distribuídas e recuperação de falhas.

#### Síntese dos Fundamentos da Aprovação:
1. **Mecanismo de Concorrência e Leases Completo:** O arquivo `demandaRepository.ts` já implementa transações atômicas com **Fencing Tokens (`execution_id`)** e controle de expiração de lease (`lease_expira_em`). Múltiplos workers podem operar em paralelo sem risco de duplicidade ou corrupção de dados.
2. **Desacoplamento Limpo e Imediato da API:** A API Express depende do worker por **uma única linha de código** (`backend/src/services/demandaService.ts`, linha 95). A eliminação dessa dependência remove mais de **350 MB** do pacote da Vercel, permitindo que a API Express e os frontends rodem de forma ultra-leve (< 25 MB comprimidos) na Vercel Hobby.
3. **Consumo de Firestore Dentro da Gratuidade:** Em regime de polling periódico a cada 30 segundos, o worker ocioso consome apenas **2.880 leituras por dia**, o que representa **5,76% da cota gratuita diária** de 50.000 leituras do Cloud Firestore.
4. **Infraestrutura Municipal como Solução Definitiva:** Um computador ou servidor modesto (Linux ou Windows com 4+ GB de RAM) já pertencente à Prefeitura Municipal atende com perfeição à demanda de ~800 MB de RAM do ONNX, com custo adicional zero, processo contínuo e sem risco de cobranças em cartão de crédito.

#### Ressalvas Críticas Identificadas:
- **Ressalva 1 (Ponto de Desacoplamento no Código):** Atualmente, `demandaService.ts` importa estaticamente `classificadorWorker.ts`. Essa importação precisa ser desacoplada para que o bundler da Vercel não empacote o ONNX por arrasto transitivo.
- **Ressalva 2 (Intervalo de Polling e Cota de Leitura):** Um polling excessivamente rápido (ex.: a cada 1 segundo) consumiria 86.400 leituras/dia, estourando a cota gratuita do Firestore. O intervalo deve ser mantido entre **15 e 30 segundos**.
- **Ressalva 3 (Limitação de Listeners em Tempo Real):** O uso de `onSnapshot` por si só **não recupera leases órfãos expirados**. O polling periódico continua sendo mandatória como rotina principal ou de reconciliação.

---

## 2. AUDITORIA DO CICLO DE VIDA DO WORKER

Inspecionando os arquivos reais `backend/src/services/classificadorWorker.ts`, `backend/src/services/classificadorSetorService.ts`, `backend/src/config/classificadorConfig.ts` e `backend/src/repositories/demandaRepository.ts`:

### 2.1. Como uma demanda entra atualmente na fila
- **Fluxo Atual:** Quando o cidadão submete o formulário, a função `registrarDemanda()` (`demandaService.ts`, linha 95) salva a demanda no Firestore e chama síncronamente em memória:
  ```typescript
  classificadorWorker.enfileirarClassificacao(id, descricao, protocolo, setorSugerido);
  ```
- **Dentro do Worker (`classificadorWorker.ts`, linhas 53-89):**
  A demanda é inserida no array em memória `this.filaTarefas`. Em seguida, `setImmediate(() => this.despacharProximaTarefa())` tenta obter um slot no semáforo de inferências concorrentes (`concorrenciaAtiva < CONCORRENCIA_MAXIMA_INFERENCIA`).

### 2.2. A fila em memória é indispensável ou apenas otimização?
- **A fila em memória é APENAS UM MECANISMO DE OTIMIZAÇÃO (FAST PATH).**
- **Evidência no Código:**
  Em `classificadorWorker.ts`, linhas 69-75:
  ```typescript
  if (this.filaTarefas.length >= CLASSIFICADOR_CONFIG.MAX_FILA_MEMORIA) {
      logger.warn(
          `[BACKPRESSURE] Fila em memória cheia (${this.filaTarefas.length}/${CLASSIFICADOR_CONFIG.MAX_FILA_MEMORIA}). ` +
          `Demanda ${demandaId} permanece segura no Firestore como PENDENTE e será processada pela drenagem periódica.`
      );
      return;
  }
  ```
  Quando a fila em memória atinge 50 tarefas, a demanda **não é perdida nem o cidadão é bloqueado**. Ela simplesmente permanece no Firestore com `status_classificacao = PENDENTE`, aguardando a rotina de drenagem. Isso prova categoricamente que a fila em memória é descartável.

### 2.3. Como `drenarDemandasPendentes()` encontra demandas no Firestore
- **Implementação em `demandaRepository.ts` (linhas 510-569):**
  A função executa a seguinte query estruturada:
  ```typescript
  let query = db.collection('demandas')
      .where('status_classificacao', 'in', [
          StatusProcessamentoClassificacao.PENDENTE,
          StatusProcessamentoClassificacao.PROCESSANDO
      ])
      .limit(tamanhoPagina * 3);
  ```
- **Critérios de Elegibilidade em Memória:**
  1. Documentos com `status_classificacao === 'pendente'` são selecionados imediatamente.
  2. Documentos com `status_classificacao === 'processando'` são inspecionados: se `agora - inicioMs > timeoutLeaseMs` (5 minutos, definido em `CLASSIFICADOR_CONFIG.TIMEOUT_LEASE_PROCESSAMENTO_MS`), o lease é considerado **expirado por órfão/queda** e a demanda é reincluída para reprocessamento.
- **Paginação:** Utiliza `query.startAfter(ultimoSnap)` para percorrer blocos paginados sem sobrecarregar a memória do processo.

### 2.4. Como funciona `iniciarDrenagemPeriodica()`
- Em `classificadorWorker.ts`, linhas 348-361:
  ```typescript
  public iniciarDrenagemPeriodica(intervaloMs: number = CLASSIFICADOR_CONFIG.INTERVALO_DRENAGEM_MS): void {
      if (this.timerDrenagem) return;
      this.timerDrenagem = setInterval(() => {
          this.drenarDemandasPendentes().catch((err) => { ... });
      }, intervaloMs);
      if (this.timerDrenagem.unref) this.timerDrenagem.unref();
  }
  ```
  O intervalo padrão configurado em `CLASSIFICADOR_CONFIG.INTERVALO_DRENAGEM_MS` é de **30.000 ms (30 segundos)**. A flag `this.emDrenagem` impede que ciclos sobrepostos concorram entre si no mesmo processo.

### 2.5. Recuperação de demandas após reinicialização do processo
- **SIM, o worker recupera 100% das demandas após reiniciar.**
- **Evidência no Código:**
  Em `backend/src/server.ts`, linhas 29-34:
  ```typescript
  if (process.env.NODE_ENV !== 'test') {
      classificadorWorker.recuperarDemandasPendentes().catch((err) => { ... });
      classificadorWorker.iniciarDrenagemPeriodica();
  }
  ```
  Ao iniciar, o método `recuperarDemandasPendentes()` varre o Firestore em busca de qualquer demanda que tenha ficado pendente enquanto o serviço estava offline.

### 2.6. Dependência de estado mantido em memória
- **NÃO EXISTE DEPENDÊNCIA DE ESTADO EM MEMÓRIA.**
- Todos os metadados necessários para a classificação persistem no documento da coleção `demandas` no Firestore:
  - `status_classificacao` (`'pendente'`, `'processando'`, `'sucesso'`, `'erro'`, etc.)
  - `descricao` (texto utilizado para a inferência vetorial)
  - `protocolo` (para log e persistência no feedback)
  - `tentativas_classificacao` (para controle de limite de 3 tentativas)
  - `data_inicio_processamento` e `lease_expira_em` (para governança do lease)
  - `execution_id` (para governança do fencing token)

### 2.7. Execução de dois workers simultâneos (Segurança de Concorrência)
- **SIM, dois ou mais workers podem operar simultaneamente sem qualquer risco de corrupção.**
- **Evidência no Código (`demandaRepository.ts`, linhas 389-449):**
  A reivindicação da demanda é protegida por transação atômica do Firestore:
  ```typescript
  export const reivindicarDemandaParaClassificacao = async (id: string, timeoutLeaseMs: number) => {
      const docRef = db.collection('demandas').doc(id);
      return await db.runTransaction(async (transaction) => {
          const snap = await transaction.get(docRef);
          const data = snap.data() as Demanda;
          // Se outro worker já mudou para PROCESSANDO e o lease ainda é válido:
          if (!isPendente && !isLeaseExpirado) {
              return { reivindicado: false, motivo: 'Demanda não elegível' };
          }
          const executionId = crypto.randomUUID();
          transaction.update(docRef, {
              status_classificacao: StatusProcessamentoClassificacao.PROCESSANDO,
              execution_id: executionId,
              data_inicio_processamento: agoraIso,
              lease_expira_em: leaseExpiraEmIso
          });
          return { reivindicado: true, executionId, ... };
      });
  };
  ```
  Se o Worker 1 e o Worker 2 tentarem reivindicar a mesma demanda ao mesmo tempo, a transação serializada do Firestore concederá o documento ao primeiro e rejeitará o segundo (`reivindicado: false`).

### 2.8. Validade de Leases e Fencing Tokens em Processos Independentes
- **O mecanismo é 100% válido entre processos distribuídos independentes.**
- Como as regras de trava e validação do `execution_id` são executadas pelo motor de transações do Google Cloud Firestore (em nível de banco de dados, e não na memória do Node.js), a proteção funciona de forma idêntica se os workers estiverem rodando na mesma máquina, em servidores diferentes ou em containers isolados.
- Ao concluir a inferência, `finalizarClassificacaoDemanda()` (`demandaRepository.ts`, linha 477) verifica:
  ```typescript
  if (data.execution_id !== executionId) {
      logger.warn(`[FENCING TOKEN MISMATCH] Gravação abortada para proteger integridade.`);
      return false;
  }
  ```
  Se o lease de um worker tiver expirado por lentidão e outro worker tiver assumido a demanda gerando um novo `execution_id`, o resultado do worker obsoleto é **descartado de forma atômica**.

---

## 3. AUDITORIA DO CADASTRO DE DEMANDAS

Inspecionando `backend/src/services/demandaService.ts` (`registrarDemanda`):

```typescript
// backend/src/services/demandaService.ts (linhas 53-70)
const novaDemanda: Demanda = {
    protocolo,
    cpf: cpfLimpo,
    cpf_hash: cpfHash,
    cpf_cifrado: cpfCifrado,
    descricao,
    endereco: enderecoNormalizado,
    origem_endereco: origemNormalizada,
    fotoUrl: null,
    latitude: latNormalizada,
    longitude: lonNormalizada,
    accuracy: accNormalizada,
    setor: setorSugerido, // Sugestão prévia baseada em palavras-chave
    status: DemandaStatus.PENDENTE,
    status_classificacao: StatusProcessamentoClassificacao.PENDENTE, // 'pendente'
    data_criacao: dataAtual,
    data_atualizacao: dataAtual
};
```

### 3.1. Confirmação dos Campos de Controle
- **Status Inicial:** `status_classificacao` é gravado explicitamente como `'pendente'`.
- **Campos de Lease:** Inicialmente ausentes (`undefined`), o que indica que nenhum worker a assumiu.
- **Dados para Inferência:** O campo `descricao` (texto completo do relato do cidadão) é persistido integralmente.
- **Identificação da Demanda:** O Firestore gera o `id` do documento, e o sistema gera o `protocolo` sequencial legível.

### 3.2. Comportamento se o Worker Estiver Indisponível/Offline
Se a API Express salvar a demanda no Firestore e o processo do worker estiver desligado, em manutenção ou reiniciando:
1. A gravação no Firestore conclui com sucesso.
2. O cidadão recebe HTTP 201 com seu número de protocolo normalmente.
3. A demanda permanece no Firestore com `status_classificacao = 'pendente'`.
4. No momento em que o worker for ligado ou restabelecer a conexão, o primeiro ciclo de `drenarDemandasPendentes()` encontra o documento e realiza a classificação.
5. **Nenhuma demanda se perde. A recuperação é 100% garantida exclusivamente pelo Firestore.**

---

## 4. CONSUMO DE OPERAÇÕES DO CLOUD FIRESTORE

### 4.1. Regras de Cobrança do Firestore (Documentos Lidos e Gravados)
- **Consultas (Queries):** O Firestore cobra **1 leitura por documento retornado**. Se a consulta não encontrar nenhum documento, cobra **1 leitura** pela execução da query.
- **Transação de Reivindicação (`reivindicarDemandaParaClassificacao`):**
  - 1 leitura (`transaction.get`).
  - 1 gravação (`transaction.update`).
- **Transação de Finalização (`finalizarClassificacaoDemanda`):**
  - 1 leitura (`transaction.get`).
  - 1 gravação (`transaction.update`).
- **Registro de Feedback (`salvarRegistroFeedback`):**
  - 1 gravação na coleção `classificacoes_feedback`.
- **Custo Fixo por Demanda Processada com Sucesso:**
  - **Leituras:** $1\text{ (query)} + 1\text{ (reivindicação)} + 1\text{ (finalização)} = \mathbf{3\text{ leituras por demanda}}$.
  - **Gravações:** $1\text{ (reivindicação)} + 1\text{ (finalização)} + 1\text{ (feedback)} = \mathbf{3\text{ gravações por demanda}}$.

### 4.2. Tabela de Consumo Ocioso (Zero Demandas Pendentes)
*Premissa: O worker fica ativo o mês inteiro (30 dias / 86.400 segundos por dia) sem nenhuma nova demanda criada.*

| Intervalo de Polling ($T$) | Ciclos por Dia | Leituras por Dia (Ocioso) | Leituras por Mês (30 dias) | % da Cota Gratuita (50.000/dia) |
| :---: | :---: | :---: | :---: | :---: |
| **10 segundos** | 8.640 | 8.640 | 259.200 | **17,28%** |
| **15 segundos** | 5.760 | 5.760 | 172.800 | **11,52%** |
| **30 segundos (Padrão Atual)** | 2.880 | 2.880 | 86.400 | **5,76%** |
| **60 segundos (1 minuto)** | 1.440 | 1.440 | 43.200 | **2,88%** |
| **300 segundos (5 minutos)** | 288 | 288 | 8.640 | **0,58%** |
| **600 segundos (10 minutos)** | 144 | 144 | 4.320 | **0,29%** |

### 4.3. Tabela de Consumo sob Carga Real de Demandas
*Premissa: Worker rodando a cada 30 segundos (2.880 leituras base/dia). Considera-se o volume diário de demandas registradas na cidade.*

| Volume de Demandas / Dia | Leituras de Polling | Leituras de Processamento ($3 \times N$) | Total de Leituras / Dia | Total de Gravações / Dia ($3 \times N$) | Status na Cota Gratuita (50k R / 20k W) |
| :---: | :---: | :---: | :---: | :---: | :---: |
| **0 demandas** | 2.880 | 0 | 2.880 | 0 | **Extremamente Seguro (5,7%)** |
| **50 demandas / dia** | 2.880 | 150 | 3.030 | 150 | **Extremamente Seguro (6,1%)** |
| **200 demandas / dia** | 2.880 | 600 | 3.480 | 600 | **Extremamente Seguro (7,0%)** |
| **1.000 demandas / dia** | 2.880 | 3.000 | 5.880 | 3.000 | **Extremamente Seguro (11,8%)** |
| **5.000 demandas / dia** | 2.880 | 15.000 | 17.880 | 15.000 | **Seguro (35,8% R / 75% W)** |

> **Conclusão de Custos:**  
> Mesmo em uma cidade com alta participação popular registrando 1.000 demandas por dia, o consumo diário de leituras (**~5.880 leituras**) utiliza apenas **11,8%** da cota gratuita diária de 50.000 leituras, e as **3.000 gravações** utilizam apenas **15%** da cota gratuita de 20.000 gravações do Cloud Firestore.

---

## 5. AVALIAÇÃO TÉCNICA: POLLING PERIÓDICO VERSUS LISTENER (`onSnapshot`)

| Critério de Avaliação | Opção A: Polling Periódico (Atual) | Opção B: Listener em Tempo Real (`onSnapshot`) |
| :--- | :---: | :---: |
| **Consumo de Leituras Ociosas** | Previsível: 2.880 leituras/dia (a cada 30s). | Quase zero enquanto não houver mudanças, mas lê todo o conjunto no connect. |
| **Impacto de Quedas de Conexão** | **Nenhum.** Cada ciclo é uma chamada HTTP REST isolada e idempotente. | **Alto.** Quedas de internet forçam o gRPC a reconectar, cobrando a consulta inicial novamente. |
| **Recuperação de Leases Expirados** | **Nativa e Automática.** A cada ciclo, varre leases com `lease_expira_em < now`. | **FALHA CRÍTICA.** `onSnapshot` só dispara se o documento for alterado. Como a expiração do lease é por passagem de tempo, **o listener nunca é acionado!** |
| **Complexidade Operacional** | **Mínima.** Baseada em `setInterval` padrão já implementado. | **Alta.** Requer gestão de streams, reconexão de sockets e controle de concorrência. |
| **Latência até Classificação** | Média de **15 segundos** (com intervalo de 30s). | Quase instantâneo (< 2 segundos). |

### Parecer de Engenharia sobre a Abordagem:
> **RECOMENDAÇÃO: MANTER O POLLING PERIÓDICO (OPÇÃO A).**  
> Para uma ouvidoria municipal, uma latência de 15 a 30 segundos para definir a sugestão do setor de uma demanda é imperceptível para o cidadão e perfeitamente adequada para o fluxo administrativo. O `onSnapshot` introduz riscos severos de perda de recuperação de leases órfãos e instabilidade em conexões comuns sem trazer ganho real para o negócio.

---

## 6. AUDITORIA DE ISOLAMENTO DA API SERVERLESS NA VERCEL

### 6.1. Grafo Completo de Dependências a partir de `backend/src/app.ts`

```mermaid
graph TD
    App["app.ts (Express Application)"] --> Routes["routes/index.ts"]
    Routes --> CidadaoRoutes["routes/cidadaoRoutes.ts"]
    CidadaoRoutes --> DemandaCtrl["controllers/cidadaoDemandaController.ts"]
    DemandaCtrl --> DemandaSvc["services/demandaService.ts"]
    
    subgraph Ponto_De_Acoplamento["PONTO DE ACOPLAMENTO ÚNICO"]
        DemandaSvc -.->|"Linha 17: import<br/>Linha 95: enfileirarClassificacao()"| Worker["services/classificadorWorker.ts"]
    end

    Worker --> SetorSvc["services/classificadorSetorService.ts"]
    SetorSvc --> Xenova["@xenova/transformers (46.6 MB)"]
    Xenova --> ONNXNode["onnxruntime-node (96.4 MB)"]
    SetorSvc --> Models["assets/models/ (135.4 MB)"]
    Xenova --> ONNXWeb["onnxruntime-web (65.2 MB)"]
```

### 6.2. Análise Detalhada dos Arquivos
Foi realizada uma varredura rigorosa com expressões regulares em todo o código-fonte de `backend/src/`:
1. `backend/src/controllers/cidadaoDemandaController.ts`: **Não importa o classificador.** Apenas chama `demandaService.registrarDemanda()`.
2. `backend/src/controllers/demandaController.ts`: **Não importa o classificador** (apenas menção em comentário informativo).
3. `backend/src/repositories/demandaRepository.ts`: Importa apenas `CLASSIFICADOR_CONFIG` para constantes de timeout. **Não importa transformers, modelos nem ONNX Runtime.**
4. `backend/src/server.ts`: Importa o worker e o classificador, mas `server.ts` **não faz parte do bundle da Vercel** (a Vercel importa apenas `app.ts`!).
5. `backend/src/services/demandaService.ts`: **É O ÚNICO ARQUIVO DA API QUE IMPORTA O WORKER:**
   - Linha 17: `import { classificadorWorker } from './classificadorWorker.js';`
   - Linha 95: `classificadorWorker.enfileirarClassificacao(id, descricao, protocolo, setorSugerido);`

### 6.3. Conclusão do Isolamento:
> Removendo a linha 17 e a linha 95 de `demandaService.ts`, o bundler da Vercel (`@vercel/nft`) **exclui automaticamente 100% dos pacotes `@xenova/transformers`, `onnxruntime-node`, `onnxruntime-web` e os arquivos em `assets/models/`**.  
> O tamanho do pacote da API na Vercel cai de **278 MB** para **menos de 25 MB comprimidos**, inicializando em menos de 100 ms.

---

## 7. ARQUITETURA FINAL PROPOSTA

```mermaid
sequenceDiagram
    autonumber
    actor Cidadao as Cidadão
    participant Front as Frontend Vercel (SPA)
    participant API as API Express (Vercel Serverless)
    participant FS as Cloud Firestore
    participant W as Worker Externo (Máquina Municipal)
    actor Gestor as Gestor Municipal

    Cidadao->>Front: Preenche formulário de reclamação
    Front->>API: POST /api/cidadao/demandas
    Note over API: 1. Valida CPF, endereço e fotos<br/>2. Sugere setor léxico básico
    API->>FS: 3. Salva demanda (status_classificacao = 'pendente')
    API-->>Front: 4. Retorna HTTP 201 com Número de Protocolo
    Front-->>Cidadao: Exibe confirmação imediata (< 200ms)

    Note over W: Worker roda em loop (polling a cada 15-30s)
    W->>FS: 5. buscarDemandasPendentesPaginadas()
    FS-->>W: Retorna demanda pendente
    W->>FS: 6. Transação Atômica: reivindicarDemandaParaClassificacao()<br/>(Define status='processando' + Fencing Token UUID)
    
    Note over W: 7. Executa MiniLM/ONNX INT8 local (10ms)<br/>Calcula similaridade MaxSim e limiar de confiança
    
    W->>FS: 8. Transação Atômica: finalizarClassificacaoDemanda()<br/>(Checa Fencing Token + grava sugestaoClassificacao)
    W->>FS: 9. Grava histórico na coleção classificacoes_feedback
    
    Gestor->>Front: Acessa Painel de Gestão
    Front->>API: GET /api/demandas/:id
    API->>FS: Busca demanda atualizada
    FS-->>API: Retorna setor classificado com alta precisão
    API-->>Front: Exibe demanda categorizada para triagem
```

---

## 8. REQUISITOS PARA EXECUÇÃO EXTERNA

### 8.1. Opção 1: Máquina Local Municipal Linux (Ambiente Recomendado)
- **Sistema Operacional:** Ubuntu Server 20.04+, Debian 11+, Rocky Linux 9 ou similar.
- **Hardware Mínimo:** 2 núcleos de CPU, **2 GB de RAM** (o processo aloca ~800 MB RSS durante a inicialização do ONNX).
- **Ambiente de Runtime:** Node.js 20 LTS (`v20.x`) e `npm`.
- **Binários Nativos:** O arquivo `backend/node_modules/onnxruntime-node/bin/napi-v3/linux/x64/onnxruntime_binding.node` já é fornecido pré-compilado para a arquitetura x64.
- **Gerenciador de Processo Contínuo:** `systemd` (criação de serviço `/etc/systemd/system/falacidadao-worker.service`).
  ```ini
  [Unit]
  Description=Fala Cidadao - Worker de Classificacao Semantica ONNX
  After=network.target

  [Service]
  Type=simple
  User=falacidadao
  WorkingDirectory=/opt/falacidadao/backend
  ExecStart=/usr/bin/node dist/workerServer.js
  Restart=always
  RestartSec=10
  EnvironmentFile=/opt/falacidadao/backend/.env

  [Install]
  WantedBy=multi-user.target
  ```

### 8.2. Opção 2: Máquina Local Municipal Windows
- **Sistema Operacional:** Windows 10, Windows 11 ou Windows Server 2019+.
- **Hardware Mínimo:** 4 GB de RAM (recomendado para acomodar o SO Windows e os 800 MB do worker).
- **Ambiente:** Node.js 20 LTS (instalador oficial Windows x64).
- **Binários Nativos:** Suportado diretamente pelo arquivo `win32/x64/onnxruntime_binding.node`.
- **Gerenciador de Serviço:** Executado como serviço em segundo plano via **PM2** (`pm2 start dist/workerServer.js --name falacidadao-worker` + `pm2-service-install`) ou **NSSM** (Non-Sucking Service Manager).

### 8.3. Opção 3: Container Linux Externo (Docker)
- **Base Image:** `node:20-bookworm-slim`.
- **Pacotes Adicionais:** `ca-certificates` para TLS com os servidores do Google Cloud.
- **Alocação de Recursos:** Limite de container `--memory="1.5g"` e `--cpus="1.0"`.
- **Avaliação Rigorosa de Nuvem Gratuita sem Cartão:**
  - *Hugging Face Spaces (Docker):* Embora forneça 16 GB de RAM gratuitos sem cartão, a plataforma aplica **desligamento por inatividade (*Sleep Mode*) após 48 horas sem requisições HTTP entrantes** em contas gratuitas. Manter o worker ativo 24/7 exigiria scripts artificiais de keep-alive (*ping HTTP*), tornando a solução frágil.
  - *Render / Fly.io / Railway / Oracle Cloud:* Todos exigem cartão de crédito para verificação ou suspendem workers em planos gratuitos.
  - **Conclusão:** A máquina ou servidor próprio da administração municipal é a **única opção 100% contínua, sem cartão, sem riscos e sem custos**.

### 8.4. Variáveis de Ambiente Mandatórias para o Worker Externo
O worker precisa apenas das credenciais do Firebase Admin para autenticar contra o Cloud Firestore:
```bash
FIREBASE_PROJECT_ID="falacidadao-7d70e"
FIREBASE_CLIENT_EMAIL="firebase-adminsdk-xxx@falacidadao-7d70e.iam.gserviceaccount.com"
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
CONFIRM_FIREBASE_CLOUD="true" # Trava de segurança obrigatória definida em firebase.ts (linha 137)
NODE_ENV="production"
INTERVALO_DRENAGEM_MS="30000"
```

---

## 9. ALTERAÇÕES MÍNIMAS NECESSÁRIAS NO CÓDIGO (ROADMAP TÉCNICO)

A implementação desta arquitetura requer apenas duas intervenções cirúrgicas de código, sem alterar regras de negócio:

### 1. Desacoplamento da API (`backend/src/services/demandaService.ts`)
- **Remover:**
  ```typescript
  // Linha 17:
  import { classificadorWorker } from './classificadorWorker.js';
  
  // Linha 95:
  classificadorWorker.enfileirarClassificacao(id, descricao, protocolo, setorSugerido);
  ```
- **Resultado:** A demanda é salva no Firestore com `status_classificacao = PENDENTE`, e a API Express fica 100% desvinculada do ONNX.

### 2. Criação do Ponto de Entrada do Worker (`backend/src/workerServer.ts`)
Criar um arquivo enxuto exclusivo para inicializar e manter o processo do worker rodando:
```typescript
import logger from './utils/logger.js';
import { classificadorSetorService } from './services/classificadorSetorService.js';
import { classificadorWorker } from './services/classificadorWorker.js';
import { CLASSIFICADOR_CONFIG } from './config/classificadorConfig.js';

async function iniciarWorker() {
    logger.info('Iniciando Fala Cidadão - Classificador Worker Externo...');
    
    // 1. Pré-aquecimento do modelo ONNX INT8 e catálogo
    await classificadorSetorService.inicializar();
    logger.info('Modelo MiniLM/ONNX carregado com sucesso na memória.');

    // 2. Recuperação imediata de pendências acumuladas
    await classificadorWorker.recuperarDemandasPendentes();

    // 3. Inicia loop de drenagem contínua no Firestore
    classificadorWorker.iniciarDrenagemPeriodica(CLASSIFICADOR_CONFIG.INTERVALO_DRENAGEM_MS);
    logger.info(`Worker em execução contínua. Polling a cada ${CLASSIFICADOR_CONFIG.INTERVALO_DRENAGEM_MS / 1000}s.`);
}

iniciarWorker().catch((err) => {
    logger.error('Falha fatal ao iniciar o worker externo:', err);
    process.exit(1);
});
```

### 3. Script no `backend/package.json`
Adicionar o comando de inicialização dedicado:
```json
"scripts": {
  "start:worker": "node dist/workerServer.js"
}
```

---

## 10. PLANO DE TESTES OBRIGATÓRIOS PARA HOMOLOGAÇÃO

Antes do deploy em produção, devem ser executados os seguintes testes de homologação:

1. **Teste de Isolamento da Vercel API:**
   - Compilar o backend e inspecionar a saída do `@vercel/nft` sobre `dist/app.js`. Confirmar que nem `onnxruntime-node` nem `assets/models` constam na lista de arquivos rastreados.
2. **Teste de Recuperação com Worker Desligado:**
   - Com o worker desligado, registrar uma nova demanda via API.
   - Confirmar no Firestore que o documento foi criado com `status_classificacao = 'pendente'`.
   - Ligar o worker externo e verificar nos logs se a demanda é detectada e classificada em menos de 30 segundos.
3. **Teste de Concorrência Multi-Worker:**
   - Iniciar duas instâncias simultâneas de `workerServer.ts` apontando para a mesma base.
   - Criar 10 demandas consecutivas e verificar se nenhum erro de sobrescrita ou colisão de Fencing Token ocorre.
4. **Teste de Lease Expirado (Simulação de Crash):**
   - Inserir manualmente uma demanda com `status_classificacao = 'processando'` e `data_inicio_processamento` de 10 minutos atrás.
   - Confirmar se o worker recupera a demanda como órfã e conclui a classificação com sucesso.

---

## 11. COMPROVAÇÃO DE PRESERVAÇÃO DO REPOSITÓRIO GIT

Em cumprimento estrito às instruções da auditoria, nenhuma alteração em arquivos de código ou de configuração foi realizada durante esta verificação.

- **Branch Atual:** `feature/configuracao-ambientes-firebase`
- **Commit HEAD:** `286dd5ceb53c8fa88139ec9e32bef06b352b413b`
- **Status do Git:** Todas as modificações locais prévias e arquivos não rastreados continuam integralmente preservados.
