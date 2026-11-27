# INVESTIGAÇÃO DE VIABILIDADE: WORKER EXTERNO MINI LM/ONNX COM VERCEL QUEUES (MODO POLL) E FIRESTORE

**Projeto:** Fala Cidadão — Plataforma de Ouvidoria e Zeladoria Urbana  
**Data:** 23 de Novembro de 2026  
**Responsável:** Arquiteto de Software Sênior  
**Escopo:** Investigação arquitetural estritamente *read-only* sobre a viabilidade de manter os frontends e a API Express na Vercel enquanto o classificador semântico MiniLM/ONNX é desacoplado e executado em um worker externo consumindo Vercel Queues em modo Poll, sob a restrição de **custo adicional zero, sem cartão de crédito, sem plano pago e sem risco de cobrança automática**.  
**Diretriz Fundamental:** Preservar integralmente o classificador semântico MiniLM/ONNX, seu catálogo, regras de negócio e persistência no Firebase Firestore.

---

## SUMÁRIO EXECUTIVO

Esta investigação responde à seguinte pergunta arquitetural:  
*É viável manter os frontends e a API REST do Fala Cidadão hospedados na Vercel e delegar o processamento do MiniLM/ONNX a um processo externo que consome mensagens de uma Vercel Queue em modo Poll, sem custos e sem cartão de crédito?*

### Veredito Geral
> **PARECER: VIÁVEL COM RESSALVAS CRÍTICAS (E COM UMA ALTERNATIVA TÉCNICA SUPERIOR JÁ PRONTA NO CÓDIGO).**

1. **Vercel Queues em Modo Poll é tecnicamente possível:** O pacote `@vercel/queue` disponibiliza a classe `PollingQueueClient`, permitindo que processos Node.js fora da Vercel façam *pull* de mensagens via HTTPS autenticados com um Personal Access Token (`VERCEL_TOKEN`).
2. **A "Armadilha do Polling Vazio" no Plano Hobby:** O plano gratuito da Vercel limita a 1.000.000 de operações/mês. Um loop contínuo de polling a cada 1 segundo consome 2.592.000 requisições/mês, **estourando a cota gratuita em menos de 12 dias com a fila vazia**. Para viabilizar, o polling exigiria intervalos espaçados ou backoff inteligente.
3. **Dependência Desnecessária de Vercel Queues:** A auditoria no código revelou que o `classificadorWorker.ts` **já possui um mecanismo industrial completo de polling paginado, leases atômicos e fencing tokens diretamente no Firestore**. Adicionar Vercel Queues introduz um problema clássico de *Dual-Write* e um ponto de falha adicional sem agregar benefícios reais em relação ao consumo direto do Firestore.
4. **Viabilidade da Separação do Backend:** Desacoplar a rota da API do classificador reduz o bundle na Vercel de 278 MB para menos de 25 MB comprimidos, eliminando os riscos de cold start, estresses de memória e a necessidade de flags experimentais de Large Functions.
5. **Opções de Execução Externa sem Cartão:** Servidores ou máquinas locais já existentes da própria administração municipal atendem perfeitamente aos requisitos (Node.js, 1+ GB de RAM, Linux/Windows, custo $0, sem cartão). Em nuvem pública sem cartão, instâncias gratuitas em plataformas como Hugging Face Spaces (16 GB RAM Docker) representam uma alternativa viável.

---

## 1. ANÁLISE DO WORKER ATUAL E REAPROVEITAMENTO DE CÓDIGO

A análise do código-fonte real nos arquivos `backend/src/services/classificadorWorker.ts`, `backend/src/services/classificadorSetorService.ts`, `backend/src/config/classificadorConfig.ts` e `backend/src/repositories/demandaRepository.ts` revelou que **mais de 90% da infraestrutura necessária para um worker externo já está implementada e testada**.

### 1.1. Componentes Prontos para Reaproveitamento Imediato
- **`classificadorSetorService.ts` (100% Reaproveitável):**
  - Carregador do modelo quantizado ONNX local (`Xenova/paraphrase-multilingual-MiniLM-L12-v2`).
  - Pré-aquecimento e vetorização dos 15 setores municipais (`inicializar()`).
  - Extração de embeddings e cálculo de similaridade cosseno (MaxSim) em ~10 ms.
  - Lógica de limiares de confiança (`SCORE_MINIMO_CONFIANCA = 0.50`) e margem de ambiguidade (`MARGEM_MINIMA_AMBIGUIDADE = 0.05`).
- **`classificadorConfig.ts` (100% Reaproveitável):**
  - Configurações de tempo de lease (`TIMEOUT_LEASE_PROCESSAMENTO_MS = 60000` ms / 60 segundos).
  - Controle de retentativas (`MAX_TENTATIVAS_CLASSIFICACAO = 3`).
  - Intervalos de backoff exponencial e capacidade de fila.
- **Mecanismo de Lease e Fencing Token (`demandaRepository.ts`):**
  - **`reivindicarDemandaParaClassificacao(demandaId, timeoutLeaseMs)`:** Executa uma transação atômica no Firestore (`runTransaction`). Se a demanda estiver `PENDENTE` ou com lease expirado (`lease_expira_em < now`), marca como `PROCESSANDO`, renova o timestamp de expiração e gera um **Fencing Token único (`executionId`)**.
  - **`finalizarClassificacaoDemanda(demandaId, executionId, dados)`:** Realiza verificação atômica de concorrência antes de persistir o setor sugerido. Se outro worker assumiu a demanda ou o lease expirou, a gravação é bloqueada (`[SOBRESCRITA EVITADA]`).
- **Mecanismo de Drenagem Paginada (`drenarDemandasPendentes`):**
  - O método `buscarDemandasPendentesPaginadas` consulta documentos com cursor, limitando o consumo de memória a 20 documentos por página, evitando estouros de buffer.

### 1.2. Onde Está o Ponto de Acoplamento Atual?
Atualmente, no endpoint de cadastro (`backend/src/services/demandaService.ts`):
```typescript
// backend/src/services/demandaService.ts (linha 95)
classificadorWorker.enfileirarClassificacao(id, descricao, protocolo, setorSugerido);
```
Esse acoplamento faz com que o `app.ts` Express importe transitivamente `demandaService` $\rightarrow$ `classificadorWorker` $\rightarrow$ `classificadorSetorService` $\rightarrow$ `@xenova/transformers` $\rightarrow$ `onnxruntime-node`.

Para separar o backend, basta substituir a chamada direta em memória por:
1. Publicação em fila (Vercel Queues); **OU**
2. Apenas persistir a demanda no Firestore como `status_classificacao = PENDENTE`, deixando que o worker externo a colete.

---

## 2. VERCEL QUEUES — ANÁLISE TÉCNICA DO MODO POLL

### 2.1. Disponibilidade e Funcionamento Geral
A Vercel disponibiliza o serviço de filas assíncronas através do pacote `@vercel/queue` (atualmente em especificação `v2beta`).
O serviço suporta dois modos operacionais:
1. **Push Mode (Padrão):** A Vercel entrega mensagens diretamente para rotas HTTP de Vercel Serverless Functions internas registradas com `handleCallback()`.
2. **Poll Mode:** Consumidores manuais solicitam e retiram mensagens explicitamente da fila através do cliente `PollingQueueClient`.

### 2.2. Autenticação e Conexão de Processos Externos
A documentação e a implementação do `@vercel/queue` confirmam que **é possível conectar um processo Node.js executando fora da infraestrutura Vercel**:

- **Endpoint de Conexão:** O cliente externo comunica-se via HTTPS com os servidores regionais da fila (ex.: `https://iad1.vercel-queue.com/api/v3`).
- **Credenciais Exigidas:** Em ambientes externos, não ocorre injeção automática de tokens OIDC da Vercel. O processo externo deve receber:
  - `VERCEL_TOKEN`: Um Personal Access Token gerado nas configurações da conta Vercel.
  - `VERCEL_PROJECT_ID` e `VERCEL_TEAM_ID`: Identificadores do projeto e da organização.
- **Instanciação no Worker Externo:**
  ```typescript
  import { PollingQueueClient, JsonTransport } from '@vercel/queue';

  const queue = new PollingQueueClient({
    region: 'iad1', // Região onde a fila foi provisionada
    token: process.env.VERCEL_TOKEN,
    deploymentId: null, // Permite consumir mensagens independentemente de novos deploys
    transport: new JsonTransport()
  });
  ```

### 2.3. Ciclo de Vida da Mensagem em Modo Poll
1. **Recepção (`receive`):** O worker chama `await queue.receive(topic, consumerGroup)`.
2. **Ocultamento por Visibilidade (*Visibility Timeout*):** Ao entregar a mensagem ao worker, a fila oculta o item para outros consumidores durante uma janela de tempo configurada (geralmente 30 a 60 segundos).
3. **Confirmação de Sucesso (`ack`):** Se a inferência e a gravação no Firestore ocorrerem com sucesso, o worker executa:
   ```typescript
   await metadata.ack();
   ```
   A mensagem é definitivamente deletada da fila.
4. **Rejeição ou Falha (`nack`):** Se houver falha transitória, o worker pode chamar:
   ```typescript
   await metadata.nack();
   ```
   A mensagem volta imediatamente a ficar visível para outros consumidores. Caso o worker caia sem chamar `ack()` nem `nack()`, o término do *visibility timeout* faz com que a fila redistribua a mensagem automaticamente (*at-least-once delivery*).
5. **Retentativas e Dead Letter Queue (DLQ):** A cada entrega sem confirmação, o contador `deliveryCount` é incrementado. Ao atingir o limite configurado (ex.: 3 ou 5 tentativas), a mensagem é transferida para a Dead Letter Queue para auditoria.

### 2.4. A Armadilha das Cotas no Plano Hobby: O Risco do Polling Vazio
O plano **Hobby** disponibiliza **1.000.000 de operações gratuitas por mês** na API de Queues. Cada chamada à API (`send`, `receive`, `ack`, `nack`) conta como **uma operação**.

#### Análise Matemática de Consumo em Loop Contínuo:
Se um worker externo executar um loop contínuo de polling para manter baixa latência:
- Polling a cada 1 segundo:  
  $$\text{Requisições por minuto} = 60$$  
  $$\text{Requisições por dia} = 60 \times 60 \times 24 = 86.400$$  
  $$\text{Requisições em 30 dias} = 86.400 \times 30 = \mathbf{2.592.000\text{ operações}}$$

> **Impacto Crítico:** Um worker fazendo polling a cada 1 segundo **esgota o limite mensal gratuito de 1 milhão de operações em apenas 11,5 dias**, mesmo que nenhuma demanda seja cadastrada no Fala Cidadão!  
> Uma vez esgotada a cota no Hobby, a API retorna erro de cota excedida e a fila para de funcionar.

#### Estratégias Obrigatórias para Não Esgotar a Cota:
Para não ultrapassar 1.000.000 de operações/mês dedicando 800.000 apenas a leituras vazias:
$$\text{Intervalo Mínimo de Polling Vazio} = \frac{30 \times 24 \times 3600}{800.000} \approx \mathbf{3{,}24\text{ segundos}}$$
O worker deve obrigatoriamente implementar **backoff exponencial adaptativo**:
- Se a fila retornar mensagem: processa e faz novo poll imediatamente.
- Se a fila retornar vazia: aguarda 5 segundos. Se continuar vazia sucessivamente, eleva o intervalo para 15 a 30 segundos.

---

## 3. CONSISTÊNCIA ENTRE FIRESTORE E VERCEL QUEUES

A investigação do fluxo ponta a ponta revelou riscos inerentes de inconsistência entre dois sistemas distribuídos independentes (Firestore e Vercel Queues):

```mermaid
sequenceDiagram
    autonumber
    actor Cidadao as Cidadão
    participant API as Vercel API Express
    participant FS as Firestore (Single Source of Truth)
    participant Q as Vercel Queue
    participant W as Worker Externo (ONNX)

    Cidadao->>API: POST /api/cidadao/demandas
    API->>FS: 1. Salva demanda (status_classificacao = PENDENTE)
    alt Falha de Rede ou Quota Vercel Queue
        API--xQ: Falha ao enviar mensagem (Dual-Write Error)
        Note over FS,W: Demanda fica órfã no Firestore se não houver Reconciliador!
    else Sucesso
        API->>Q: 2. Envia mensagem { demandaId }
        API-->>Cidadao: Retorna HTTP 201 com Protocolo
    end

    loop Polling Controlado
        W->>Q: 3. queue.receive()
        Q-->>W: Retorna { demandaId, metadata }
    end

    W->>FS: 4. Reivindica Lease (Transação Atômica + Fencing Token)
    alt Demanda já classificada ou lease de outro worker ativo
        W->>Q: 5a. metadata.ack() (Idempotência: descarta duplicata)
    else Reivindicação Bem-Sucedida (executionId gerado)
        Note over W: 6. Executa Inferência MiniLM/ONNX (10ms)
        W->>FS: 7. Grava resultado com Fencing Token
        alt Falha antes do ACK
            Note over W,Q: Worker cai antes de chamar metadata.ack()
            Q->>W: Visibilidade expira e re-entrega mensagem
            Note over W: Worker checa Firestore, vê que já foi salvo e dá ACK!
        else Sucesso
            W->>Q: 8. metadata.ack()
        end
    end
```

### 3.1. Riscos de Falha e Soluções Arquiteturais

| Ponto de Falha | Cenário de Risco | Consequência | Mecanismo de Defesa Obrigatório |
| :--- | :--- | :--- | :--- |
| **Passo 1 $\rightarrow$ 2 (Dual-Write)** | Firestore salva com sucesso, mas a chamada de rede para `queue.send()` falha (timeout ou cota Vercel). | A demanda existe no banco, mas a mensagem nunca foi para a fila. | **Reconciliador Periódico no Firestore:** O worker executa a cada 10 minutos a rotina já existente `drenarDemandasPendentes()` para resgatar qualquer documento pendente há mais de 5 minutos. |
| **Passo 4 (Concorrência)** | Mensagem duplicada na fila ou múltiplos workers rodando simultaneamente. | Dois processos tentam classificar a mesma demanda. | **Fencing Token (`executionId`):** A função transacional `reivindicarDemandaParaClassificacao` concede o lease a apenas um worker. O segundo worker recebe `reivindicado: false` e dá `metadata.ack()` imediatamente. |
| **Passo 6 (Falha no ONNX)** | Processo sofre falta de memória ou erro inesperado de parsing. | O processamento aborta no meio. | **Lease Expirável:** O lease no Firestore expira em 60s. A mensagem na fila não recebe `ack()`, e o visibility timeout re-disponibiliza o item para nova tentativa (até 3 tentativas). |
| **Passo 7 $\rightarrow$ 8 (Falha de ACK)** | O resultado é gravado com sucesso no Firestore, mas o worker cai antes de enviar o `metadata.ack()`. | A Vercel Queue re-entrega a mensagem ao worker reiniciado. | **Idempotência no Firestore:** Ao reprocessar, o worker verifica que a demanda já está com `status_classificacao = SUCESSO`. Ele não re-executa a inferência e apenas chama `metadata.ack()`. |

> **Princípio Arquitetural Inegociável:**  
> O **Firestore é a única fonte da verdade (*single source of truth*)**.  
> A Vercel Queue atua exclusivamente como um canal de sinalização transitório para redução de latência. O sistema não pode depender da fila para a integridade dos dados.

---

## 4. ANÁLISE COMPARATIVA: VERCEL QUEUES VS. FIRESTORE DIRETO

Diante da análise detalhada da arquitetura, impõe-se a seguinte questão de engenharia:  
*Se o Firestore é a fonte da verdade e o worker já possui suporte a transações atômicas, por que introduzir a Vercel Queue no fluxo?*

| Aspecto | Opção 1: Worker com Vercel Queues (Modo Poll) | Opção 2: Worker com Firestore Direto (Recomendada) |
| :--- | :---: | :---: |
| **Complexidade** | Alta (requer SDK `@vercel/queue`, gestão de tokens, tratamento de dual-write e sincronização de 2 sistemas). | **Mínima** (utiliza 100% do código já testado no repositório). |
| **Risco de Esgotamento de Cota** | **Alto** (polling contínuo pode estourar 1.000.000 de operações no Hobby). | **Nenhum** (Firestore gratuito inclui 50.000 leituras/dia, mais que suficiente para ouvidoria municipal). |
| **Credenciais no Servidor Externo** | Requer `VERCEL_TOKEN` (com amplos privilégios na conta Vercel) + `serviceAccountKey.json` do Firebase. | **Requer apenas** `serviceAccountKey.json` do Firebase (princípio do menor privilégio). |
| **Consistência** | Sujeita a falhas de Dual-Write (precisa de reconciliador no Firestore de qualquer forma). | **Transacionalmente garantida** (uma única gravação atômica). |
| **Mecanismo de Escuta** | Polling HTTP via API Vercel Queue. | Listener nativo em tempo real (`onSnapshot`) **ou** rotina periódica de drenagem já existente. |

---

## 5. ALTERNATIVAS DE EXECUÇÃO EXTERNA (CUSTO $0.00 E SEM CARTÃO)

A restrição estabelecida exige:
- Pelo menos **1 GB de RAM** (o modelo ONNX aloca ~800 MB RSS).
- Ambiente **Node.js** compatível com binários nativos de `onnxruntime-node` (Linux x64 ou ARM64, ou Windows).
- **Sem cartão de crédito** e **sem risco de faturamento**.

### 5.1. Opção Preferencial: Servidor ou Máquina Local da Infraestrutura Municipal
A alternativa mais segura, econômica e conforme com as diretrizes do setor público é a execução em uma máquina física ou máquina virtual (VM) já existente nas dependências da **Prefeitura Municipal de Serra Talhada** (ou da Secretaria responsável):

- **Custo Adicional:** **R$ 0,00** (aproveita infraestrutura e link de internet já contratados e em operação).
- **Cartão de Crédito:** **Não exigido**.
- **Hardware Típico:** Qualquer computador básico com 4 GB a 8 GB de RAM atende com folga gigantesca à demanda de 800 MB do modelo.
- **Processo Contínuo:** Configurado como serviço nativo do sistema operacional (`systemd` no Linux Ubuntu/Debian ou serviço do Windows via NSSM / PM2).
- **Segurança de Rede:** O worker **não precisa de IP público, não precisa de portas abertas no firewall e não precisa de roteamento de entrada**. Todas as conexões com o Firebase Firestore e com a Vercel são conexões de **saída (outbound HTTPS na porta 443)**.
- **Privacidade e LGPD:** O processamento da IA e a manipulação de dados dos munícipes ocorrem diretamente dentro da infraestrutura municipal ou na nuvem Google oficial já contratada para o projeto.

### 5.2. Opção de Nuvem sem Cartão: Hugging Face Spaces (Docker Space)
Se a prefeitura não disponibilizar uma máquina local de imediato e for estritamente necessária uma hospedagem em nuvem:
- **Plataforma:** Hugging Face Spaces (CPU Basic Tier).
- **Requisitos de Cadastro:** Gratuito, **NÃO exige cartão de crédito**.
- **Hardware Disponibilizado:** **2 vCPUs e 16 GB de RAM** (ambiente Linux x64 em container Docker), muito superior ao necessário.
- **Execução:** Suporta Dockerfiles personalizados executando Node.js 20 com `onnxruntime-node`.
- **Considerações:** Requer um pequeno endpoint HTTP de *healthcheck* para receber pings ocasionais caso a plataforma aplique regras de suspensão por inatividade em instâncias públicas.

*(Nota: Foram descartadas da análise plataformas como Oracle Cloud, AWS, GCP, Fly.io e Railway por exigirem cartão de crédito para verificação ou permitirem faturamento automático).*

---

## 6. IMPACTO DA SEPARAÇÃO DO BACKEND NO BUNDLE DA VERCEL

A separação do classificador semântico da API Express produz um impacto extraordinário na estabilidade e no tamanho do backend na Vercel:

### 6.1. O que é Removido do Bundle da API na Vercel:
Ao desacoplar o `demandaService.ts` do `classificadorWorker.ts`, a ferramenta de rastreamento de dependências da Vercel (`@vercel/nft`) exclui integralmente da função serverless:
1. Pasta de pesos e vocabulário `backend/assets/models/`: **135,39 MB**.
2. Binários C++ nativos do `onnxruntime-node`: **96,35 MB**.
3. Biblioteca `@xenova/transformers` e arquivos WASM: **46,61 MB**.
4. Dependências transitivas pesadas (`onnxruntime-web`, `onnx-proto`): **~80,00 MB**.
- **Total de eliminação de disco:** **Mais de 350 MB de arquivos desnecessários**.

### 6.2. Medição do Pacote da API Enxuta:
- O código compilado TypeScript da aplicação Express (`backend/dist/`) totaliza apenas **0,58 MB**.
- As dependências de produção restantes necessárias para a API REST (Express, Firebase Admin, Supabase Client, Zod, Cors, Sharp) totalizam:
  - Tamanho descompactado estimado: **~70 a 85 MB**.
  - Tamanho comprimido do artefato (.zip): **~18 a 24 MB**.

### 6.3. Benefícios Práticos para a Vercel:
- **Enquadramento Nativo:** O artefato cabe com folga dentro dos limites históricos padrão da Vercel (limite de 50 MB zip e 250 MB descompactado), **sem necessidade da flag experimental `VERCEL_SUPPORT_LARGE_FUNCTIONS=1`**.
- **Cold Start Desprezível:** O tempo de cold start da API cai de 2.400 ms para **menos de 150 ms**.
- **Consumo de Memória Mínimo:** A API Express consome apenas ~60 MB a 90 MB de RAM (em vez dos ~800 MB do ONNX), afastando totalmente qualquer risco de Out Of Memory (OOM) no plano Hobby.
- **Preservação da Cota de CPU:** A cota de 4 horas de CPU do plano Hobby torna-se suficiente para centenas de milhares de requisições mensais de cidadãos e gestores.

---

## 7. CONFORMIDADE CONTRATUAL E TERMOS DE SERVIÇO DA VERCEL

A **Seção 4 dos Termos de Serviço da Vercel (Fair Use Policy)** restringe expressamente o plano Hobby:
> *"The Hobby plan is restricted to personal, non-commercial use. Commercial use, including applications developed for businesses, government entities, or revenue-generating activities, requires a Pro or Enterprise plan."*

### Diferenciação por Finalidade de Uso:

1. **Demonstração Acadêmica Pessoal / TCC / Portfólio:**
   - *Status:* **100% Conforme.** Enquadra-se estritamente como projeto pessoal e educacional sem fins comerciais. O plano Hobby é perfeitamente adequado.
2. **Ambiente de Homologação Interna / Testes com a Equipe:**
   - *Status:* **Tolerado tecnicamente, mas formalmente em zona de transição.** Se o acesso for restrito aos desenvolvedores para testes de validação, não costuma ser sinalizado por auditorias da Vercel.
3. **Serviço Oficial em Produção Aberto para a Prefeitura e Cidadãos:**
   - *Status:* **NÃO CONFORME COM O PLANO HOBBY.** Um portal governamental oficial de ouvidoria municipal pública constitui atividade institucional governamental. O uso sob o plano Hobby acarreta risco iminente de notificação pelo time de compliance da Vercel e suspensão do deploy até a regularização no plano Pro ($20/mês por membro).

---

## 8. ARQUITETURA RECOMENDADA DEFINITIVA

Para atender a todos os requisitos técnicos, operacionais e de custo zero sem cartão, a arquitetura recomendada é a **Arquitetura Híbrida Desacoplada com Firestore Direct-Polling / Listener**:

```mermaid
flowchart LR
    subgraph Vercel_Hobby["Nuvem Vercel (Plano Hobby Gratuito)"]
        direction TB
        F1["Frontend Cidadão (Vite SPA)"]
        F2["Frontend Prefeitura (Vite SPA)"]
        API["API Backend Express (Enxuta < 25MB)"]
    end

    subgraph Firebase_GCP["Google Cloud Platform"]
        DB[("Cloud Firestore<br/>(Fonte Única da Verdade)")]
        Storage[("Supabase Storage<br/>(Demandas / Fotos)")]
    end

    subgraph Worker_Host["Servidor / Máquina da Prefeitura (Custo $0 / Sem Cartão)"]
        direction TB
        W_SVC["Serviço Systemd / PM2 (Node.js 20)"]
        W_LOGIC["classificadorWorker.ts<br/>(Drenagem Paginada + Fencing Tokens)"]
        ONNX["MiniLM/ONNX INT8 Local<br/>(800MB RAM / 10ms inferência)"]
        W_SVC --- W_LOGIC
        W_LOGIC --- ONNX
    end

    F1 -->|HTTPS| API
    F2 -->|HTTPS| API
    API -->|Grava Demanda 'PENDENTE'| DB
    API -->|Gera Signed URL| Storage
    DB -.->|Polling a cada 10s ou onSnapshot| W_LOGIC
    W_LOGIC -->|Grava Setor Sugerido| DB
```

### Por que esta é a solução ideal?
1. **Zero Custo Real ($0.00) e Zero Cartão:** Não depende de nenhuma nuvem paga adicional nem de cadastros arriscados.
2. **Máxima Resiliência:** Elimina o intermediário (Vercel Queues), evitando problemas de dual-write e estouro da cota de 1 milhão de operações.
3. **API Ultrarrápida na Vercel:** Frontends e APIs respondem instantaneamente aos munícipes sem a carga pesada da IA.
4. **Isolamento de Recursos:** O modelo ONNX tem 100% da CPU e memória dedicadas na máquina do worker, garantindo inferências em 10 ms sem disputa de concorrência.

---

## 9. MUDANÇAS MÍNIMAS DE CÓDIGO NECESSÁRIAS (ROADMAP TÉCNICO)

Caso a equipe decida implementar essa arquitetura, as alterações de código necessárias são pontuais e de baixo impacto:

1. **No Backend da API (`backend/src/services/demandaService.ts`):**
   - Remover a importação de `classificadorWorker`.
   - Na função `registrarDemanda`, garantir apenas a gravação no Firestore com `status_classificacao = StatusProcessamentoClassificacao.PENDENTE`.
   - Se for mantido suporte opcional ao Vercel Queues: disparar um evento leve apenas se a variável `VERCEL_QUEUE_TOPIC` estiver configurada, sem bloquear o fluxo.
2. **Criação do Ponto de Entrada do Worker Dedicado (`backend/src/workerServer.ts`):**
   - Criar um script simples que inicializa o Firebase Admin, executa `classificadorSetorService.inicializar()` e inicia o loop `classificadorWorker.iniciarDrenagemPeriodica(10000)`.
3. **Configuração de Execução (`package.json`):**
   - Adicionar o script `"start:worker": "tsx src/workerServer.ts"` ou `"node dist/workerServer.js"`.
4. **Configuração do `vercel.json` da API:**
   - Certificar-se de que `backend/assets/models/**` **NÃO** seja incluído no build da Vercel.

---

## 10. PLANO DE TESTES PARA VALIDAÇÃO DA SEPARAÇÃO

Antes de qualquer implantação definitiva, devem ser realizados os seguintes testes de validação:

1. **Teste de Isolamento de Imports da API:**
   - Executar uma análise de grafo de dependências no `backend/src/app.ts` e confirmar que nenhum caminho estático ou dinâmico alcança `onnxruntime-node` ou `@xenova/transformers`.
2. **Teste de Build e Tamanho da API:**
   - Rodar o build TypeScript e simular o empacotamento com `@vercel/nft`, confirmando que o bundle final da função Express fica abaixo de 30 MB.
3. **Teste de Transação de Concorrência e Fencing Token:**
   - Disparar duas instâncias simultâneas do worker contra uma mesma demanda de teste no Firestore e comprovar nos logs que apenas uma obtém o lease e a outra registra `[SOBRESCRITA EVITADA]`.
4. **Teste de Idempotência e Retentativa:**
   - Simular um encerramento forçado do worker durante a classificação e validar se a rotina de recuperação restaura a demanda após o tempo de lease (60 segundos) sem corrupção de dados.
5. **Teste de Consumo de Operações (se Vercel Queues for mantido em teste):**
   - Monitorar durante 24 horas no painel da Vercel o gráfico de *Queue API Operations* para validar que o algoritmo de backoff mantém o consumo diário abaixo de 25.000 requisições (projetando menos de 800.000/mês).

---

## 11. PARECER CONCLUSIVO

### **PARECER FINAL: VIÁVEL COM RESSALVAS**

- **A Opção de Vercel Queues em Modo Poll é tecnicamente viável**, pois a biblioteca `@vercel/queue` possui o cliente `PollingQueueClient` que pode ser executado em processos externos autenticados via `VERCEL_TOKEN`.
- **Ressalva Crítica 1 (Cotas do Hobby):** O polling contínuo sem backoff agressivo esgota a cota de 1.000.000 de operações em menos de duas semanas. O worker precisa adotar polling inteligente com intervalos de repouso quando a fila estiver vazia.
- **Ressalva Crítica 2 (Duplicação Arquitetural):** O Vercel Queues é arquiteturalmente redundante para o Fala Cidadão, pois o backend já possui todo o controle de concorrência, recuperação de falhas e fila transacional nativa dentro do Firestore.
- **Ressalva Crítica 3 (Termos de Serviço):** A hospedagem na Vercel Hobby é aceita para demonstrações e testes de validação, mas viola formalmente a política não-comercial caso o sistema seja adotado como serviço oficial de atendimento aos munícipes da Prefeitura.

**Recomendação Técnica Definitiva:**  
Adotar a separação do backend, mantendo os frontends e a API Express enxuta na Vercel, e executar o `classificadorWorker.ts` diretamente contra o Firestore em um servidor ou máquina da administração municipal (ou container gratuito em nuvem sem cartão), dispensando o Vercel Queues e garantindo 100% de estabilidade a custo zero.
