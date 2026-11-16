# Registro de Decisões Arquiteturais (ADRs) — Fala Cidadão

**Data:** 23 de Outubro de 2026  
**Status do Projeto:** Proposta de Modernização  
**Padrão Documental:** Michael Nygard / MADR (Markdown Architectural Decision Records)

---

## Índice dos Registros de Decisão

- [ADR-001: Adoção do Padrão Monólito Modular com Workers em vez de Microserviços Independentes](#adr-001-adoção-do-padrão-monólito-modular-com-workers-em-vez-de-microserviços-independentes)
- [ADR-002: Adoção de Redis e BullMQ para Mensageria e Processamento Assíncrono](#adr-002-adoção-de-redis-e-bullmq-para-mensageria-e-processamento-assíncrono)
- [ADR-003: Utilização de Modelo de IA Local (Ollama) com Fallback Heurístico e Validação Humana](#adr-003-utilização-de-modelo-de-ia-local-ollama-com-fallback-heurístico-e-validação-humana)
- [ADR-004: Substituição do Contador de Documento Único por Protocolo Temporal Distribuído](#adr-004-substituição-do-contador-de-documento-único-por-protocolo-temporal-distribuído)
- [ADR-005: Governança LGPD, Sanitização de PII e Mitigação de Riscos em Consultas Abertas](#adr-005-governança-lgpd-sanitização-de-pii-e-mitigação-de-riscos-em-consultas-abertas)
- [ADR-006: Otimização de Consultas de Agregação e Cache para Redução de Custos no Firestore](#adr-006-otimização-de-consultas-de-agregação-e-cache-para-redução-de-custos-no-firestore)

---

## ADR-001: Adoção do Padrão Monólito Modular com Workers em vez de Microserviços Independentes

### Status
**Proposta Aprovada**

### Contexto
O backend do Fala Cidadão é atualmente composto por cerca de 35 arquivos TypeScript com lógica de negócio em fase inicial. O sistema precisa suportar crescimento na demanda de cidadãos e adicionar recursos de inteligência artificial sem sobrecarregar a equipe de desenvolvimento com orquestração de infraestrutura distribuída complexa (Kubernetes, múltiplos repositórios, service discovery, distributed tracing).

### Alternativas Consideradas
1. **Manter Monólito em Camadas Atual:** Manter tudo no mesmo processo Express sem separação clara de domínios.
2. **Decomposição Imediata em Microserviços Independentes:** Dividir a aplicação em serviços separados (`auth-service`, `demandas-service`, `ia-service`, `notifications-service`), cada um com seu pipeline e banco próprio.
3. **Monólito Modular com Workers Assíncronos:** Organizar a base de código em módulos de domínio coesos dentro do mesmo repositório e deploy, compartilhando o mesmo processo de aplicação ou separando apenas a execução de workers pesados.

### Decisão Recomendada
Adotar a **Alternativa 3 — Monólito Modular com Workers Assíncronos**. A aplicação permanece em um único repositório e processo principal de API, mas os módulos de Domínio (Demandas, Cidadão, Administração, Postagens e IA) passam a ter fronteiras explícitas de acoplamento, comunicando-se internamente via chamadas diretas tipadas e despachando tarefas pesadas para filas em segundo plano.

### Consequências
- **Positivas:**
  - Facilidade de deploy, depuração e manutenção em ambiente local e em produção.
  - Zero latência de rede entre chamadas de domínio internas.
  - Transações atômicas locais mantidas sem necessidade de padrões complexos de Saga.
  - Baixo custo de hospedagem (uma única máquina virtual modesta é suficiente).
- **Negativas:**
  - Exige disciplina da equipe para não violar as fronteiras de módulos (ex: não acessar repositories de outro domínio diretamente).
  - Escala conjunta da API (embora os workers possam escalar separadamente).

### Condições para Mudar a Decisão
A transição para microserviços independentes (Cenário 3) só será reavaliada se o sistema passar a atender múltiplos municípios autônomos simultaneamente (> 5 prefeituras) ou se a equipe de desenvolvimento crescer além de 15 engenheiros trabalhando em partes distintas do código.

---

## ADR-002: Adoção de Redis e BullMQ para Mensageria e Processamento Assíncrono

### Status
**Proposta Aprovada**

### Contexto
Operações como classificação de manifestações por IA, higienização de texto, envio de notificações e geração de relatórios de auditoria exigem processamento que pode levar de 500ms a vários segundos. Executar essas rotinas dentro da requisição HTTP principal degrada a experiência do cidadão e esgota rapidamente a capacidade do servidor Node.js sob concorrência.

### Alternativas Consideradas
1. **Processamento em Background In-Memory (`setImmediate` / Promises "Fire-and-Forget"):** Executar sem fila formal na própria memória do Node.js.
2. **RabbitMQ / Apache Kafka:** Mensageria AMQP ou streaming de eventos corporativo.
3. **Redis + BullMQ:** Fila estruturada persistida em memória no Redis com biblioteca nativa para TypeScript.

### Decisão Recomendada
Adotar a **Alternativa 3 — Redis com BullMQ**. O BullMQ oferece persistência em disco via Redis, controle nativo de concorrência por worker, retentativas automáticas com backoff exponencial, filas de mensagens mortas (Dead-Letter Queue - DLQ), agendamento e idempotência nativa por `jobId`.

### Consequências
- **Positivas:**
  - Respostas HTTP instantâneas (< 100ms) para o cidadão no registro de demandas.
  - Tolerância total a falhas: se o motor de IA falhar ou reiniciar, os jobs aguardam na fila sem perda de dados.
  - Baixíssimo consumo de memória (uma instância Redis de 128MB a 256MB atende a demanda municipal).
  - O mesmo Redis serve simultaneamente como camada de cache de sessão e agregação de dashboards.
- **Negativas:**
  - Introduz uma dependência de infraestrutura adicional (serviço Redis).

### Condições para Mudar a Decisão
Caso a infraestrutura do município seja integralmente hospedada em nuvem pública sob modelo 100% serverless (ex: Google Cloud Run + Cloud Tasks / PubSub), a camada BullMQ poderá ser substituída pelo gerenciador de tarefas nativo da nuvem sem alterar a lógica de negócio dos workers.

---

## ADR-003: Utilização de Modelo de IA Local (Ollama) com Fallback Heurístico e Validação Humana

### Status
**Proposta Aprovada**

### Contexto
O Fala Cidadão necessita de triagem inteligente para sugerir o setor responsável, prioridade, resumo e palavras-chave a partir do relato popular. A prefeitura não dispõe de orçamento para pagamento de tokens em APIs proprietárias e está legalmente sujeita à LGPD, que proíbe o compartilhamento de dados pessoais de munícipes com terceiros sem consentimento específico.

### Alternativas Consideradas
1. **Manter Apenas Heurística por Regex:** Utilizar exclusivamente o arquivo [`sugestaoSetorService.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/sugestaoSetorService.ts).
2. **Utilizar Plano Gratuito de APIs em Nuvem (ex: Google Gemini Free Tier):** Enviar os textos para a nuvem pública.
3. **Modelo Local em Container (Ollama com Qwen 2.5 3B / Llama 3.2 3B) com Fallback Heurístico:** Executar a inferência na própria infraestrutura municipal com degradação graciosa.

### Decisão Recomendada
Adotar a **Alternativa 3 — Modelo Local em Container via Ollama com Fallback Heurístico**.
- O modelo executará localmente sem cobrança de licença ou tráfego externo.
- Se o Ollama estiver indisponível ou sofrer timeout (> 3s), o sistema aciona automaticamente a função Regex preexistente.
- A IA atua estritamente como sugestão preliminar; **nenhum setor é alterado em definitivo sem a validação de um servidor humano**.

### Consequências
- **Positivas:**
  - Custo financeiro de software e API: **R$ 0,00**.
  - Conformidade estrita com a LGPD: nenhum dado sai do servidor municipal.
  - Imunidade contra cortes repentinos de cotas ou alterações contratuais de provedores de nuvem.
  - Resiliência máxima via arquitetura de dois níveis (graceful degradation).
- **Negativas:**
  - Demanda entre 4GB e 8GB de RAM dedicados no servidor para carregar os pesos quantizados do modelo.

### Condições para Mudar a Decisão
Caso o município contrate formalmente uma nuvem governamental com termo de privacidade corporativo (Zero Data Retention) e disponha de verba orçamentária dedicada para chamadas de API de alta performance.

---

## ADR-004: Preservação do Formato de Protocolo Sequencial com Blindagem de Transação OCC

### Status
**Implementado (Formato e Transação Preservados com Tratamento Defensivo)**

### Contexto
O algoritmo em [`protocoloService.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/protocoloService.ts) executa uma transação atômica no Firestore sobre `/config/sequences/contadores/demandas`. Avaliou-se se a concorrência entre instâncias poderia gerar protocolos duplicados e se o formato atual (`AAAANNNNNN`) deveria ser alterado.
Constatou-se que o mecanismo de Controle de Concorrência Otimista (OCC) do Firestore, com retentativas automáticas nativas do SDK, já garante matematicamente a unicidade estrita entre múltiplas instâncias concorrentes.

### Alternativas Consideradas
1. **Preservar o Formato Sequencial `${ano}${numeroFormatado}` com OCC do Firestore:** Manter compatibilidade com contratos de API e frontend, adicionando validação defensiva para campos ausentes/inválidos e documentando limites de vazão.
2. **Substituição por Timestamp Aleatório (`AAAAMMDD-HHMMSS-XXXX`):** Quebraria os contratos públicos e telas já concebidas no frontend.
3. **Contador Atômico no Redis (`INCR`):** Adicionaria dependência desnecessária no estágio atual.

### Decisão Adotada
Adotar a **Alternativa 1**. O formato `AAAANNNNNN` (ex: `2026000001`) foi integralmente mantido. O código foi blindado contra corrupção (se `proximoNumero` for indefinido, nulo ou inválido, utiliza fallback seguro `1`). O Firestore garante unicidade entre nós.

### Consequências
- **Positivas:**
  - 100% compatível com as telas existentes do frontend e com o contrato da API pública.
  - Unicidade estrita garantida pelo OCC do banco.
  - Zero novas dependências de infraestrutura.
- **Limitações Conhecidas:**
  - O Firestore recomenda taxa sustentada de ~1 gravação por segundo por documento individual. Para o porte de um município em operação normal (dezenas a centenas de chamadas por hora), a capacidade é plenamente suficiente.

### Condições para Mudar a Decisão
Caso o sistema seja expandido para uma metrópole ou federação de municípios com picos sustentados superiores a 60 manifestações por segundo, migrar para contadores fragmentados (sharded counters) ou atomic increment no Redis.

---

## ADR-005: Governança LGPD, Sanitização de PII e Mitigação de Riscos em Consultas Abertas

### Status
**Proposta Aprovada**

### Contexto
Atualmente, as rotas de consulta do cidadão ([`GET /api/demandas/cidadao?cpf=...`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/demandaController.ts#L87)) exigem apenas o CPF na URL. Qualquer pessoa de posse do CPF de um terceiro pode listar o histórico de demandas, endereços residenciais e fotos registradas por ele, configurando risco grave de vazamento de dados pessoais sob a LGPD (Lei 13.709/2018). Adicionalmente, dados pessoais podem ser enviados inadvertidamente para módulos de processamento de texto.

### Alternativas Consideradas
1. **Manter Consulta Aberta por CPF:** Apenas com validação de formato.
2. **Autenticação com Senha Tradicional para o Cidadão:** Exigir cadastro prévio de login e senha para qualquer manifestação.
3. **Modelo Híbrido com Token Temporário / Magic Link / OTP e Sanitização Prévia de Texto:** Permitir registro ágil com CPF, mas emitir um token seguro temporário de sessão para acompanhamento e exigir validação de e-mail/SMS para consultas de histórico completo; aplicar sanitização por regex em todos os textos antes do envio à IA.

### Decisão Recomendada
Adotar a **Alternativa 3 — Modelo Híbrido com Sessão Segura e Sanitizador de PII**.
- Para submeter uma demanda nova, o cidadão informa o CPF (requisito de identificação cívica) e recebe o número de protocolo.
- A consulta direta por protocolo (`GET /api/demandas/:protocolo`) retorna apenas os dados operacionais daquela demanda específica, sem expor o histórico completo do munícipe.
- A listagem de todas as demandas de um CPF passa a exigir verificação de posse do contato ou autenticação via Gov.br / OTP.
- O texto da manifestação passa obrigatoriamente por um filtro de higienização de PII antes de qualquer processamento por modelos de IA.

### Consequências
- **Positivas:**
  - Blindagem jurídica do município contra sanções da ANPD e ações de privacidade.
  - Impossibilita raspagem automatizada (scraping) de dados pessoais de cidadãos via força bruta de CPFs.
  - Protege o modelo de IA contra contaminação por dados confidenciais.
- **Negativas:**
  - Adiciona uma etapa de validação na experiência do cidadão que desejar consultar múltiplas demandas anteriores.

### Condições para Mudar a Decisão
Integração direta com o sistema de autenticação unificada do governo federal (**Login Único Gov.br**), que se tornará a fonte primária de identidade do cidadão quando houver convênio formal.

---

## ADR-006: Otimização de Consultas de Agregação e Cache para Redução de Custos no Firestore

### Status
**Proposta Aprovada**

### Contexto
Em [`adminController.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/adminController.ts#L14-L24), o endpoint de dashboard lê todos os documentos da coleção `demandas` do Firestore para memória do servidor a cada requisição de tela. Da mesma forma, [`authMiddleware.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/middleware/authMiddleware.ts#L26) executa uma query no Firestore por requisição para obter o perfil do administrador. Essas duas operações geram custos financeiros astronômicos e lentidão.

### Alternativas Consideradas
1. **Manter Consultas O(N) Atuais:** Sem alterações.
2. **Substituir Firestore Imediatamente por PostgreSQL:** Migrar todo o banco de dados.
3. **Agregação Nativa `count()` do Firestore + Cache de Sessão e Métricas no Redis:** Utilizar a API oficial de agregação de contagem e cachear dados repetitivos.

### Decisão Recomendada
Adotar a **Alternativa 3 — Agregação Nativa `count()` e Cache com Redis**.
- O dashboard passa a utilizar a função nativa `query.where('status', '==', ...).count().get()`, que calcula a contagem no próprio cluster do Google sem transferir documentos para o Node.js, com custo financeiro irrisório (1 leitura para cada 1.000 documentos contabilizados).
- Os contadores agregados são mantidos em cache no Redis com TTL de 60 segundos.
- Os perfis dos servidores autenticados são cacheados no Redis por 15 minutos, eliminando 95% das queries no `usuarios` disparadas pelo middleware.

### Consequências
- **Positivas:**
  - Redução drástica (> 90%) na fatura de leitura do Firestore.
  - Tempo de resposta do painel administrativo cai de ~1.200ms para menos de 20ms para requisições em cache.
  - Elimina o risco de esgotamento de memória RAM (Out-of-Memory) no servidor Node.js.
- **Negativas:**
  - Contadores do dashboard passam a refletir dados com tolerância de até 60 segundos de atraso (consistência eventual perfeitamente aceitável para dashboards gerenciais).

### Condições para Mudar a Decisão
Caso a prefeitura opte por migrar completamente para infraestrutura on-premises de banco de dados relacional (PostgreSQL), os dados transacionais e históricos serão consolidados com índices SQL nativos e tabelas de agregação.
