# Avaliação de Sistemas Distribuídos — Fala Cidadão

**Data da Análise:** 23 de Outubro de 2026  
**Status do Projeto:** Fase de Modernização e Arquitetura Prévia  
**Escopo:** Avaliação de conceitos distribuídos aplicáveis ao backend

---

## 1. Princípio Fundamental: Pragmatismo vs. Tendência Tecnológica

A aplicação de conceitos de sistemas distribuídos não deve ser orientada por modismos ou tendências superficiais do ecossistema de tecnologia. No estágio atual do **Fala Cidadão**, caracterizado por um backend enxuto (~35 arquivos TypeScript) e uma equipe de desenvolvimento reduzida, a divisão prematura em microserviços independentes aumentaria drasticamente a complexidade operacional, os custos de infraestrutura e o tempo de desenvolvimento, sem entregar valor correspondente ao cidadão.

### Comparativo: Monólito Modular vs. Microserviços Independentes

```mermaid
graph TD
    subgraph "Abordagem 1: Microserviços Prematuros (Desaconselhada)"
        G[API Gateway] --> S1[Auth Service]
        G --> S2[Demandas Service]
        G --> S3[Notificações Service]
        G --> S4[AI Triagem Service]
        S2 -.->|Rede / Latência / Falhas Parciais| S3
        S2 -.->|Rede / Latência| S4
        S1 --- DB1[(DB Auth)]
        S2 --- DB2[(DB Demandas)]
        S3 --- DB3[(DB Notif)]
        S4 --- DB4[(DB IA)]
    end

    subgraph "Abordagem 2: Monólito Modular com Workers (Recomendada)"
        API[API Express Stateless - Monólito Modular]
        API --> M_Dem[Módulo Demandas]
        API --> M_Auth[Módulo Auth/Cidadão]
        API --> M_Post[Módulo Postagens]
        M_Dem -->|Eventos / Jobs| Fila[(Fila Redis / BullMQ)]
        Fila --> W_IA[Worker IA / Triagem]
        Fila --> W_Notif[Worker Notificações]
        Fila --> W_Img[Worker Mídia]
        M_Dem --- DB_App[(Banco de Dados Consistente)]
    end
```

| Dimensão de Comparação | Monólito Modular + Workers (Proposta) | Microserviços Independentes |
| :--- | :--- | :--- |
| **Complexidade Operacional** | Baixa: 1 processo de API + 1 processo de Worker + 1 Redis | Alta: múltiplos contêineres, orquestrador (K8s/ECS), service mesh |
| **Consistência de Dados** | Alta: transações locais no mesmo banco | Baixa: consistência eventual estrita, sagas e compensações complexas |
| **Latência entre Módulos** | Microssegundos (chamadas locais em memória) | Milissegundos (chamadas HTTP/gRPC de rede com risco de timeout) |
| **Custos de Infraestrutura** | Mínimo: roda em 1 VM modesta ou 2 instâncias de contêiner | Elevado: múltiplos nós, gateways, logs centralizados de múltiplos serviços |
| **Viabilidade para o Projeto** | **Ideal para o momento atual e escala municipal** | Prematuro; justificado apenas para federações de múltiplos municípios |

---

## 2. Análise Detalhada dos Conceitos de Sistemas Distribuídos

Abaixo, cada conceito distribuído é examinado sob a ótica da realidade do Fala Cidadão, acompanhado de sua matriz de decisão técnica.

---

### 2.1. Processamento Assíncrono com Filas e Workers

#### 1. Problema Real e Risco Identificado
Atualmente, qualquer processamento no endpoint [`POST /api/demandas`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/routes/demandaRoutes.ts#L46) roda de forma síncrona dentro da requisição HTTP do cidadão. Caso a classificação utilize um modelo de linguagem (LLM) que demore entre 800ms e 3 segundos, ou caso o sistema adote redimensionamento de imagens e envio de e-mails, o cidadão experimentará travamentos no aplicativo móvel/web, além de timeouts sob picos de conexões concorrentes.

#### 2. Evidência no Código
Em [`demandaService.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/demandaService.ts#L13-L28):
```typescript
const protocolo = await obterProximoProtocolo();
const setorSugerido = sugerirSetor(descricao); // Heurística síncrona
// ...
await salvarDemanda(novaDemanda); // I/O de banco síncrono
return { protocolo, demanda: novaDemanda };
```

#### 3. Solução Recomendada
Separar o ciclo de vida da requisição HTTP em duas etapas:
1. **Etapa Síncrona Rápida (SLA < 100ms):** Validação dos dados, geração rápida do identificador/protocolo, persistência do registro com status `'Pendente'` e publicação de job na fila.
2. **Etapa Assíncrona via Worker:** O worker consome o job da fila, sanitiza o texto, executa a inferência de IA, atualiza a demanda com a sugestão de triagem e agenda eventuais notificações.

**Ferramenta recomendada:** **BullMQ sobre Redis**.
- **Justificativa:** É a biblioteca padrão da indústria para Node.js/TypeScript, oferece suporte nativo a retentativas com exponential backoff, dead-letter queue, controle de taxa (rate limiting), concorrência ajustável por worker e baixo consumo de recursos (1 instância Redis com 256MB atende centenas de milhares de jobs/dia).

#### 4. Avaliação
- **Benefício Esperado:** Tempo de resposta HTTP estável e sub-100ms para o cidadão; resiliência total contra lentidões ou quedas do serviço de IA.
- **Complexidade de Implementação:** Média.
- **Custo Financeiro e Operacional:** Baixo (Redis open source executado em contêiner local ou instância compartilhada).
- **Prioridade:** **Alta**.
- **Critério Objetivo:** Implementar imediatamente na integração com o modelo de IA.

---

### 2.2. Padrão Transactional Outbox e Idempotência

#### 1. Problema Real e Risco Identificado
Se o backend gravar a manifestação no banco de dados e, logo em seguida, tentar publicar uma mensagem no Redis ou em um broker externo, uma queda de energia ou reinicialização do pod no instante intermediário causará uma **inconsistência de borda dupla**: a manifestação foi gravada, mas o evento nunca foi publicado (a manifestação ficará eternamente sem triagem de IA). O inverso também é verdadeiro: publicar na fila antes de persistir pode gerar um worker processando uma demanda inexistente caso a gravação falhe.

#### 2. Evidência no Código
Atualmente não há brokers, mas o risco surge na separação de responsabilidades. Adicionalmente, em [`historicoService.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/historicoService.ts#L30-L32), falhas de gravação já são simplesmente ignoradas com `console.error`.

#### 3. Solução Recomendada
Para o estágio atual com Firestore:
- Utilizar a própria coleção do Firestore como fila de tarefas ou implementar uma transação que salva a demanda e insere um registro na subcoleção `outbox` no mesmo commit.
- **Idempotência no Worker:** Toda mensagem enviada ao BullMQ deve carregar como `jobId` o ID da demanda (`demandaId`). O BullMQ rejeita automaticamente jobs duplicados com a mesma chave. No worker, a operação de gravação deve ser idempotente:
  ```typescript
  // Se a demanda já possui triagem processada, ignora reprocessamento
  if (demanda.triagem_concluida) return;
  ```

#### 4. Avaliação
- **Benefício Esperado:** Eliminação de manifestações "órfãs" e prevenção de custos desnecessários com reprocessamento duplicado de IA.
- **Complexidade de Implementação:** Média.
- **Custo Financeiro e Operacional:** Nulo (lógica de software).
- **Prioridade:** **Média-Alta**.
- **Critério Objetivo:** Adotar no momento em que os workers assíncronos forem ativados.

---

### 2.3. Resolução do Ponto Único de Falha e Contenção no Protocolo

#### 1. Problema Real e Risco Identificado
O protocolo sequencial mantido em um único documento Firestore (`/config/sequences/contadores/demandas`) gera contenção severa sob concorrência. Quando dezenas de cidadãos enviam manifestações no mesmo segundo (ex: evento climático na cidade, falta de energia geral), as transações do Firestore colidem repetidamente e estouram o tempo limite de execução.

#### 2. Evidência no Código
[`backend/src/services/protocoloService.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/protocoloService.ts#L15-L22):
```typescript
const novoNumero = await db.runTransaction(async (transaction) => {
    const doc = await transaction.get(contadorRef);
    const atual: number = doc.exists ? doc.data()?.proximoNumero : 1;
    const proximo = atual + 1;
    transaction.set(contadorRef, { proximoNumero: proximo }, { merge: true });
    return atual;
});
```

#### 3. Solução Recomendada
Substituir a geração baseada em transação de documento único por um padrão descentralizado e concorrente:
1. **Alternativa Principal (Recomendada): Protocolo Temporal Distribuído Baseado em Timestamp + Hash/Nó**:
   - Formato: `AAAAMMDD-HHMMSS-XXXX` (ex: `20261023-143005-7F2A`).
   - Gerado instantaneamente em memória, ordenável cronologicamente, legível para humanos e com probabilidade de colisão nula sem necessidade de I/O em banco de dados.
2. **Alternativa Secundária (se a legislação municipal exigir estritamente número inteiro sequencial): Contadores Fragmentados (Sharded Counters) ou Atomic Increment do Redis**:
   - Manter o contador atômico no Redis via comando `INCR` (executa mais de 50.000 incrementos/segundo sem colisão), com sincronização periódica de backup.

#### 4. Avaliação
- **Benefício Esperado:** Capacidade de absorver milhares de manifestações por segundo sem qualquer retenção ou colisão transacional.
- **Complexidade de Implementação:** Baixa.
- **Custo Financeiro e Operacional:** Nulo.
- **Prioridade:** **Alta**.
- **Critério Objetivo:** Implementar na primeira refatoração de infraestrutura.

---

### 2.4. Cache e Invalidação de Dados

#### 1. Problema Real e Risco Identificado
- No middleware de autenticação ([`authMiddleware.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/middleware/authMiddleware.ts#L26)), **cada requisição autenticada do painel do servidor executa uma query no Firestore** para verificar os dados do usuário. Em 100 servidores navegando no sistema, são geradas milhares de leituras repetitivas no banco para ler o mesmo e-mail e setor.
- No dashboard ([`adminController.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/adminController.ts#L14)), o cálculo de contadores é executado do zero em cada acesso à tela inicial.

#### 2. Evidência no Código
- [`authMiddleware.ts` L26](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/middleware/authMiddleware.ts#L26): `await db.collection('usuarios').where('email', '==', email).limit(1).get()`.
- [`adminController.ts` L14](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/adminController.ts#L14): `const snapshot = await query.get()`.

#### 3. Solução Recomendada
1. **Cache de Sessão/Perfil no Redis:** Armazenar o objeto `user` em cache chave-valor (`user:${email}`) com TTL de 5 a 15 minutos. Na chamada do middleware, verifica o Redis primeiro; apenas se expirar, consulta o Firestore.
2. **Cache de Contadores do Dashboard:** Armazenar os contadores de dashboard com TTL de 60 segundos ou atualizar via contadores atômicos (quando uma demanda muda de status, incrementa/decrementa o contador no cache).

#### 4. Avaliação
- **Benefício Esperado:** Redução de mais de 80% das leituras no Firestore no painel administrativo, diminuindo custos e acelerando a resposta da interface para menos de 15ms.
- **Complexidade de Implementação:** Baixa.
- **Custo Financeiro e Operacional:** Mínimo (aproveita o mesmo Redis do BullMQ).
- **Prioridade:** **Alta**.
- **Critério Objetivo:** Implementar em conjunto com o Redis da fila.

---

### 2.5. Eventos de Domínio e Consistência Eventual

#### 1. Identificação de Operações
- **Consistência Estrita (Transacional):**
  - Registro da demanda (`id`, `protocolo`, `cpf`, `status='Pendente'`).
  - Atualização do status administrativo por um servidor (não pode haver duas secretarias definindo status conflitantes sem isolamento).
- **Consistência Eventual (Aceitável):**
  - Enriquecimento com sugestão de IA (o cidadão recebe o protocolo e a triagem é anexada segundos depois).
  - Atualização de contadores agregados do dashboard.
  - Notificações por e-mail ou mensagens externas.
  - Replicação de dados para data warehouse municipal ou dashboards públicos de transparência.

#### 2. Catálogo de Eventos de Domínio do Fala Cidadão
Os eventos devem refletir com exatidão a linguagem ubíqua do domínio:

```mermaid
stateDiagram-v2
    [*] --> ManifestacaoRegistrada: Cidadão submete demanda
    ManifestacaoRegistrada --> ManifestacaoTriada: Worker IA sugere setor/prioridade
    ManifestacaoTriada --> DemandaEncaminhada: Gestor confirma/altera setor
    DemandaEncaminhada --> DemandaEmExecucao: Secretaria inicia atendimento
    DemandaEmExecucao --> DemandaResolvida: Secretaria conclui serviço
    DemandaResolvida --> [*]
```

1. **`ManifestacaoRegistrada`**:
   - Payload: `{ id, protocolo, cpf, data_criacao, tem_foto, coordenadas }`
   - Consumidores: Worker de Triagem por IA, Worker de Notificação Inicial.
2. **`ManifestacaoTriada`**:
   - Payload: `{ id, setor_sugerido, prioridade_sugerida, confianca, resumo, palavras_chave }`
   - Consumidores: Módulo de Demandas (atualização da sugestão), Notificador do Painel Gestor.
3. **`DemandaEncaminhada`**:
   - Payload: `{ id, setor_destino, servidor_responsavel, data_encaminhamento }`
   - Consumidores: Caixa de Entrada da Secretaria correspondente, Histórico de Auditoria.
4. **`StatusDemandaAtualizado`**:
   - Payload: `{ id, status_anterior, novo_status, autor, observacoes, data }`
   - Consumidores: Worker de Notificação ao Cidadão, Atualizador de Métricas.
5. **`DemandaResolvida`**:
   - Payload: `{ id, data_resolucao, parecer_tecnico, fotos_comprovacao }`
   - Consumidores: Histórico, Notificação de Fechamento ao Cidadão, Portal da Transparência.

---

### 2.6. Observabilidade Distribuída

#### 1. Problema Real e Risco Identificado
O sistema atual utiliza chamadas dispersas a `console.log`, `console.warn` e `console.error` encapsuladas em [`backend/src/utils/logger.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/utils/logger.ts). Não há rastreabilidade de requisições: se uma manifestação falhar no worker, é impossível correlacionar o erro com a requisição HTTP original do cidadão.

#### 2. Evidência no Código
[`backend/src/utils/logger.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/utils/logger.ts#L6-L19): imprime strings puras sem formato JSON estruturado, sem identificador de correlação (`correlationId`), sem nível numérico de severidade e sem integração com agregadores de logs.

#### 3. Solução Proposta
1. **Logs Estruturados:** Migração para o logger **Pino** (ou Winston), emitindo linhas JSON com campos padronizados: `timestamp`, `level`, `correlationId`, `service`, `message`, `err`.
2. **Correlation ID Middleware:** Criação de middleware que captura o cabeçalho `X-Correlation-ID` da requisição (ou gera um UUID v4 via `crypto.randomUUID()`), armazenando-o no `AsyncLocalStorage` do Node.js para que todo log e job de worker herde o mesmo ID.
3. **Métricas de Desempenho:** Instrumentação com a biblioteca aberta `prom-client` para expor o endpoint `/metrics` consumível por Prometheus/Grafana:
   - Contador de demandas por status e setor.
   - Histograma de latência HTTP.
   - Histograma de tempo de inferência da IA.
   - Tamanho das filas e taxa de falhas do BullMQ.
4. **Health Checks Padrão:** Endpoints `/healthz` (liveness) e `/readyz` (readiness, verificando conexão com Firestore e Redis).

---

## 3. Matriz de Síntese e Decisão de Sistemas Distribuídos

| Conceito Distribuído | Aplicar Agora? | Complexidade | Custo | Justificativa Técnica |
| :--- | :--- | :--- | :--- | :--- |
| **Monólito Modular** | **SIM** | Baixa | Nulo | Adequado ao tamanho da base de código; evita fragmentação prematura. |
| **Processamento Assíncrono (BullMQ + Redis)** | **SIM** | Média | Baixo | Indispensável para isolar a inferência de IA e notificações do ciclo HTTP. |
| **Cache de Sessão e Dashboard (Redis)** | **SIM** | Baixa | Nulo (usa mesmo Redis) | Elimina leituras redundantes e caras no Firestore. |
| **Protocolo Descentralizado (Temporal / UUIDv7)** | **SIM** | Baixa | Nulo | Resolve o ponto único de colisão transacional no banco. |
| **Logs Estruturados + Correlation ID** | **SIM** | Baixa | Nulo | Base fundamental para depuração entre API HTTP e Workers. |
| **Idempotência no Consumo de Jobs** | **SIM** | Baixa | Nulo | Evita processamento duplicado em cenários de retentativa. |
| **Microserviços com Deploys Separados** | **NÃO (Adiar)** | Altíssima | Alto | Aumentaria o tempo de entrega e a complexidade sem benefício real no estágio atual. |
| **Sharding e Particionamento de Banco** | **NÃO (Adiar)** | Alta | Alto | O volume atual de uma cidade média é plenamente suportado por um único banco indexado. |
| **Service Mesh (Istio / Linkerd)** | **NÃO (Adiar)** | Altíssima | Alto | Overhead desnecessário para um monólito modular. |
| **Broker de Alta Escala (Apache Kafka)** | **NÃO (Adiar)** | Alta | Alto | Complexidade de operação (ZooKeeper/KRaft) desmedida; BullMQ atende com folga. |
