# Arquitetura-Alvo e Alternativas de Evolução — Fala Cidadão

**Data da Análise:** 23 de Outubro de 2026  
**Status do Projeto:** Proposta Arquitetural Estratégica  
**Escopo:** Definição de cenários arquiteturais comparativos e especificação da arquitetura-alvo recomendada

---

## 1. Visão Geral dos Cenários Arquiteturais

Para guiar a modernização do backend do **Fala Cidadão**, foram formulados três cenários que representam diferentes níveis de maturidade, investimento e complexidade técnica:

1. **Cenário 1 — Evolução Mínima (Correções Críticas + IA Leve Síncrona):** Foco em estabilização, correção dos defeitos comprovados e melhoria do algoritmo de classificação com menor atrito e custo imediato zero.
2. **Cenário 2 — Monólito Modular com Processamento Assíncrono (RECOMENDADO):** Reestruturação limpa por domínios no mesmo repositório/deploy, adoção de mensageria leve com Redis/BullMQ, worker de IA local assíncrono e observabilidade estruturada.
3. **Cenário 3 — Sistemas Distribuídos e Microserviços (Longo Prazo / Federação Multi-Municípios):** Decomposição em serviços autônomos conteinerizados, API Gateway, orquestração Kubernetes e mensageria distribuída.

---

## 2. Cenário 1 — Evolução Mínima

### 2.1. Descrição e Diagrama Mermaid
O Cenário 1 mantém a topologia atual (Node.js/Express monolítico hospedado em máquina virtual ou App Engine/Cloud Run conectado ao Firebase). Foca em sanear os gargalos operacionais imediatos sem adicionar novos serviços de infraestrutura.

```mermaid
graph TD
    subgraph "Cenário 1: Evolução Mínima"
        C[Navegador / App Cidadão] -->|HTTPS REST| API[Express API Monolítica]
        S[Painel Servidor] -->|HTTPS REST + Bearer Token| API
        
        subgraph "Backend Node.js (Código Único)"
            API --> AuthM[Auth Middleware Otimizado]
            API --> DemCtrl[Demanda Controller]
            DemCtrl --> ProtSvc[Protocolo Temporal sem Lock]
            DemCtrl --> IASvc[IA Híbrida: Regex Otimizado + Chamada HTTP Local]
            DemCtrl --> Repo[Repositories]
        end
        
        Repo --> FS[(Google Cloud Firestore)]
        API --> FAuth[(Firebase Authentication)]
    end
```

### 2.2. Componentes e Tecnologias
- **Runtime & Framework:** Node.js (ESM), Express 5, TypeScript (corrigindo `tsconfig.json`).
- **Banco de Dados:** Google Cloud Firestore (mantido).
- **Autenticação:** Firebase Auth (mantido, adicionando cache em memória para o perfil).
- **Protocolo:** Substituição do contador transacional de documento único por gerador temporal `AAAAMMDD-HHMMSS-XXXX`.
- **Inteligência Artificial:** Chamada direta síncrona a um script local ou container Ollama leve com timeout restrito (500ms) e fallback imediato para o regex de [`sugestaoSetorService.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/sugestaoSetorService.ts).

### 2.3. Avaliação Técnica
- **Vantagens:** Risco de migração quase nulo; implantação em poucos dias; zero complexidade de infraestrutura adicional.
- **Desvantagens:** Processamento síncrono da IA pode degradar a latência do endpoint de criação de demanda; Firestore continua sendo ponto único de acoplamento e custo sob escala; ausência de filas para notificações futuras.
- **Complexidade Operacional:** Mínima (1 processo em execução).
- **Custos:** Praticamente zero em curto prazo; aumento linear nos custos do Firestore conforme o volume de leituras crescer.
- **Impacto no Código Atual:** Baixo (alterações cirúrgicas em ~5 arquivos).

---

## 3. Cenário 2 — Monólito Modular com Processamento Assíncrono (RECOMENDADO)

### 3.1. Descrição e Diagrama Mermaid
O Cenário 2 é a arquitetura técnica recomendada para o Fala Cidadão. Preserva a simplicidade de desenvolvimento de um monólito, mas estabelece **fronteiras estritas de domínio** e introduz uma camada leve de mensageria com **Redis e BullMQ** para desacoplar tarefas pesadas (inferência de IA, notificações e auditoria).

```mermaid
graph TD
    subgraph "Clientes"
        C[Portal do Cidadão]
        A[Painel de Gestão da Prefeitura]
    end

    subgraph "Fronteira HTTP / Infraestrutura"
        LB[Nginx / Cloud Load Balancer / SSL]
    end

    C -->|HTTPS /api/cidadaos, /api/demandas| LB
    A -->|HTTPS /api/admin, /api/auth| LB

    subgraph "Aplicação Monólito Modular (Node.js / Express)"
        LB --> CoreAPI[API Gateway Interno / Middlewares]
        CoreAPI --> RateLimiter[Rate Limiter + Helmet]
        CoreAPI --> AuthMod[Módulo de Identidade & Auth]
        CoreAPI --> ObsMod[Logger Pino + Correlation ID + Prometheus]
        
        subgraph "Domínios de Negócio (Bounded Contexts)"
            CoreAPI --> DomDem[Domínio Demandas]
            CoreAPI --> DomCid[Domínio Cidadão]
            CoreAPI --> DomAdmin[Domínio Administração]
            CoreAPI --> DomPost[Domínio Postagens & Transparência]
        end
    end

    subgraph "Camada Assíncrona de Mensageria"
        DomDem -->|Enfileira Job 'triagem-ia'| RedisQueue[(Redis / BullMQ Queues)]
        DomDem -->|Enfileira Job 'notificacao'| RedisQueue
    end

    subgraph "Workers de Segundo Plano"
        RedisQueue --> W_IA[Worker de Triagem & IA]
        RedisQueue --> W_Notif[Worker de Notificações / E-mail]
        RedisQueue --> W_Aud[Worker de Histórico / Auditoria]
    end

    subgraph "Serviço de Inteligência Artificial Local"
        W_IA -->|HTTP Local / Prompt JSON| OllamaCont[Ollama Container: Qwen 2.5 3B]
        W_IA -.->|Fallback Gracioso| RegexSvc[Serviço Heurístico Regex]
    end

    subgraph "Persistência e Cache"
        DomDem & DomAdmin & W_IA --> DB[(Banco de Dados: Firestore / PostgreSQL)]
        AuthMod & DomAdmin -.->|Cache de Sessão & Dashboard| RedisCache[(Redis Cache)]
    end
```

### 3.2. Componentes e Responsabilidades

1. **Camada HTTP e Segurança:**
   - Express 5 estruturado de forma stateless, permitindo escalar horizontalmente adicionando instâncias atrás de um balanceador Nginx ou Caddy.
   - Middlewares: `helmet` (segurança HTTP), `express-rate-limit` (anti-DDoS e proteção de endpoints), `pino-http` com injeção de `x-correlation-id`.
2. **Domínios Modulares (Bounded Contexts):**
   - **Módulo de Demandas:** Ciclo de vida da manifestação (recebimento, protocolo temporal, atualização de status).
   - **Módulo de Cidadão:** Cadastro e autenticação segura com expiração de sessão.
   - **Módulo Administrativo:** Gestão de secretarias, triagem manual e agregação eficiente de dashboards com cache.
   - **Módulo de Postagens:** Transparência pública e comunicados municipais.
3. **Fila e Workers (BullMQ + Redis):**
   - **Fila `triagem-manifestacoes`:** Processa o texto da manifestação via Worker desacoplado.
   - **Fila `notificacoes-cidadao`:** Envia e-mails ou mensagens quando o status da demanda é alterado por uma secretaria.
   - **Fila `auditoria`:** Grava de forma transacional e assíncrona as alterações de histórico, eliminando perda de dados.
4. **Motor de IA Local (Ollama):**
   - Container Docker isolado executando `qwen2.5:3b` ou `llama3.2:3b`.
   - Comunica-se com o Worker de IA via rede interna local (`http://ollama:11434`), mantendo 100% dos dados confidenciais do município sem custos de API.
5. **Cache Estratégico (Redis):**
   - Armazena permissões de usuários administrativos (evitando leituras contínuas no banco).
   - Armazena os contadores consolidados do dashboard do gestor com expiração curta (60s).

### 3.3. Avaliação Técnica
- **Vantagens:**
  - Desacoplamento total entre o tempo de resposta do cidadão (< 100ms) e a inferência de IA.
  - Resiliência: se o container de IA reiniciar ou cair, o cidadão continua registrando manifestações normalmente.
  - Aproveitamento de 90% do código existente, refatorando apenas a organização interna.
  - Custo operacional extremamente reduzido (1 servidor virtual modesto de 4 vCPUs e 8GB RAM comporta toda a solução).
- **Desvantagens:** Requer a adição de um serviço Redis na infraestrutura.
- **Complexidade Operacional:** Baixa a Moderada (orquestrado facilmente via Docker Compose em uma única VM ou ambiente conteinerizado).
- **Impacto no Código Atual:** Moderado e incremental (não quebra rotas nem interfaces públicas existentes).

---

## 4. Cenário 3 — Evolução para Sistemas Distribuídos (Microserviços)

### 4.1. Descrição e Diagrama Mermaid
O Cenário 3 projeta uma arquitetura distribuída para o cenário em que o Fala Cidadão evolua para uma **plataforma estadual ou federal multi-tenant compartilhada por dezenas de prefeituras**, com equipes independentes de desenvolvimento para cada módulo.

```mermaid
graph TD
    subgraph "Acesso Externo"
        C[Portal do Cidadão]
        S[Painel Servidores]
    end

    GW[API Gateway / Ingress Envoy / Kong]
    C & S -->|HTTPS| GW

    subgraph "Malha de Microserviços Independentes"
        GW -->|/api/auth, /api/cidadaos| SvcAuth[Cidadao & Auth Service]
        GW -->|/api/demandas| SvcDem[Demandas Service]
        GW -->|/api/admin| SvcAdmin[Gestao Municipal Service]
        GW -->|/api/postagens| SvcPost[Postagens Service]
    end

    subgraph "Broker de Mensageria Distribuída"
        SvcDem -->|Tópico: manifestacoes.registradas| Broker[(Apache Kafka / RabbitMQ Cluster)]
        Broker --> SvcIA[AI Triage Microservice]
        Broker --> SvcNotif[Notification Microservice]
        SvcIA -->|Tópico: manifestacoes.triadas| Broker
        Broker --> SvcDem
    end

    subgraph "Bancos de Dados Dedicados (Database per Service)"
        SvcAuth --- DB_Auth[(DB Auth / Tenants)]
        SvcDem --- DB_Dem[(DB Demandas)]
        SvcAdmin --- DB_Adm[(DB Gestão)]
        SvcIA --- OLLAMA_CLUSTER[Cluster de GPU / Ollama]
    end

    subgraph "Observabilidade Distribuída"
        GW & SvcDem & SvcIA -.-> Collector[OpenTelemetry Collector]
        Collector --> Jaeger[Tracing Jaeger]
        Collector --> PromGraf[Prometheus & Grafana]
    end
```

### 4.2. Avaliação Técnica
- **Vantagens:** Isolamento absoluto de falhas por serviço; escalabilidade independente de componentes com alta demanda; deploys autônomos por equipes especializadas; suporte nativo a múltiplos municípios com bancos segregados.
- **Desvantagens:**
  - **Altíssima Complexidade Operacional:** Exige orquestração Kubernetes, service mesh, OpenTelemetry, gerenciamento de transações distribuídas (Sagas) e governança rigorosa de contratos de API.
  - **Latência de Rede e Falhas Parciais:** Cada requisição de usuário atravessa múltiplos nós de rede com necessidade de circuit breakers e retentativas distribuídas.
  - **Custo Financeiro Elevado:** Múltiplas instâncias, nós de cluster Kafka e nós de orquestração elevam expressivamente os custos de infraestrutura.
- **Veredito:** **Prematuro e desaconselhado para o estágio atual.** Deve ser considerado apenas se o sistema for adotado por uma federação de mais de 30 municípios com equipes de TI descentralizadas.

---

## 5. Comparativo Consolidado dos Três Cenários

| Dimensão de Comparação | Cenário 1: Evolução Mínima | Cenário 2: Monólito Modular + Workers (Recomendado) | Cenário 3: Microserviços Distribuídos |
| :--- | :--- | :--- | :--- |
| **Tempo de Resposta HTTP (Cidadão)** | 500ms a 2.000ms (bloqueio por IA) | **< 100ms** (desacoplado via fila) | < 150ms (overhead de gateway/rede) |
| **Resiliência a Falhas de IA** | Baixa (timeout afeta o usuário) | **Máxima** (graceful fallback automático) | Máxima (serviço isolado) |
| **Custo de Infraestrutura** | R$ 0,00 adicional | **Mínimo** (~R$ 150 a R$ 300/mês em VM dedicada com Docker) | Elevado (> R$ 2.500/mês para K8s + Kafka) |
| **Complexidade de Implantação** | Mínima (direto no host atual) | **Baixa** (`docker-compose up -d`) | Altíssima (Helm, Kubernetes, CI/CD complexo) |
| **Esforço de Refatoração** | 1 a 2 semanas | **3 a 5 semanas (incremental)** | 4 a 6 meses de reescrita estrutural |
| **Conformidade LGPD e Privacidade** | Média (depende da IA) | **Total** (IA local + sanitização em worker) | Total |
| **Recomendação Final** | Solução paliativa | **ARQUITETURA-ALVO RECOMENDADA** | Desaconselhado nesta fase |

---

## 6. Justificativa da Decisão Arquitetural Recomendada

A recomendação técnica fundamenta-se nos seguintes pilares de engenharia de software:

1. **Equilíbrio entre Valor e Complexidade (Lei de Conway):** A equipe do Fala Cidadão necessita de velocidade de entrega e estabilidade operacional. O Cenário 2 resolve 100% dos problemas comprovados (bloqueios, concorrência no protocolo, falhas de auditoria, lentidão no dashboard e privacidade na IA) sem introduzir os custos de orquestração distribuída do Cenário 3.
2. **Caminho de Migração Não Destrutivo:** O Cenário 2 permite que os controllers e rotas existentes continuem respondendo aos mesmos contratos HTTP consumidos pelos frontends de cidadão e prefeitura, alterando apenas a orquestração interna de serviços e repositórios.
3. **Escalabilidade Suficiente:** Um único nó do Cenário 2 (Express + Redis + Worker + Ollama Qwen 3B) é capaz de atender confortavelmente municípios de até **500.000 habitantes**, processando centenas de manifestações por hora com consumo controlado de hardware.
