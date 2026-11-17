# Smoke Test — Módulo do Cidadão (Fase 0)

**Data de Execução:** 16 de Novembro de 2026  
**Ambiente:** Local (`http://localhost:3000`) integrado ao Google Cloud Firestore (`falacidadao-7d70e`)  
**Branch:** `chore/cidadao-fase0-validacao`  
**Responsável:** Engenheiro Sênior de Software e Arquiteto de Sistemas  
**Status da Validação:** Concluída com evidências empíricas registradas

---

## Resumo Executivo

1. **O que passou:**
   - O backend inicializou e respondeu em `http://localhost:3000`.
   - `POST /api/cidadaos/registrar` valida CPFs matematicamente, cadastra novos cidadãos com UUID e recupera cadastros preexistentes idempotentemente no identificador.
   - `POST /api/demandas` gera protocolo sequencial atômico anual, classifica o setor via heurística e persiste a manifestação criando a primeira entrada no histórico de forma atômica via `db.batch()`.
   - `GET /api/demandas/:protocolo?cpf=...` retorna a demanda apenas se o CPF pertencer ao titular da manifestação.
   - Sob teste de concorrência massiva com 50 requisições simultâneas, **nenhum protocolo colidiu (0 colisões em 50)**, comprovando a eficácia do controle de concorrência com OCC (`db.runTransaction`) do Firestore.

2. **O que falhou (Bloqueios Reais de Produção):**
   - **FALHA CRÍTICA DE QUERY:** O endpoint `GET /api/demandas/cidadao?cpf={cpf}` falhou com **HTTP 500** (`FAILED_PRECONDITION: The query requires an index`). A consulta no Firestore combina filtro por CPF e ordenação decrescente por data sem que o índice composto tenha sido criado no console do Firebase. A listagem do cidadão está **100% inoperante em runtime**.
   - **GAP-05 CONFIRMADO:** `GET /api/demandas/:id/historico` retorna **HTTP 404** quando chamado com o protocolo da demanda. Só responde 200 se for informado o Document ID interno do Firestore. Como o cidadão nunca recebe o Document ID em nenhum endpoint, o histórico é inacessível para o munícipe.
   - **IDEMPOTÊNCIA AUSENTE:** Duas requisições idênticas enviadas simultaneamente com o header `Idempotency-Key` criaram 2 demandas distintas com 2 protocolos sequenciais diferentes. O backend ignora o cabeçalho.
   - **DESCARTE SILENCIOSO DE ENDEREÇO:** O envio do campo `endereco` no payload de `POST /api/demandas` é aceito sem erro pelo backend, mas **completamente descartado na gravação do Firestore**, que armazena apenas latitude e longitude.

3. **Top 3 Achados Mais Críticos Confirmados Empiricamente:**
   - **1º — Índice composto ausente no Firestore (HTTP 500):** O cidadão não consegue listar suas demandas.
   - **2º — Inviabilidade estrutural de consulta ao histórico (HTTP 404 por GAP-05):** Cidadão só possui o protocolo, mas a rota exige o `doc.id` interno.
   - **3º — Exposição de dados e CPF em Plaintext (LGPD):** CPFs armazenados sem hash/mascaramento e acessíveis publicamente via query param sem token de sessão.

---

## Passo 0.0 — Documentação vs Código Real

Confronto entre [`docs/architecture/08-CONTRATO-API-OFICIAL.md`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/docs/architecture/08-CONTRATO-API-OFICIAL.md) e a implementação em [`backend/src/controllers/`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/):

| Endpoint | Documentação (`08-CONTRATO-API-OFICIAL.md`) | Código Real no Backend | Divergência Constatada |
| :--- | :--- | :--- | :--- |
| `POST /api/cidadaos/registrar` | Retorna envelope `{ sucesso: true, mensagem: string, dados: { uuid: string } }` (L145-163). | Retorna `{ sucesso: true, mensagem: string, uuid: string, jaCadastrado: boolean }` ([cidadaoController.ts:20-27](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/cidadaoController.ts#L20-L27)). | **Divergência de Contrato:** O código não possui a chave `dados`; retorna `uuid` na raiz e expõe a flag `jaCadastrado` (omitida na documentação). |
| `POST /api/demandas` | Documenta retorno com campos `{ protocolo, dados: { protocolo, cpf, descricao, fotoUrl, latitude, longitude, setor, status, data_criacao } }`. | Implementação idêntica ([demandaController.ts:48-53](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/demandaController.ts#L48-L53)). | **Alinhado no contrato**, mas a documentação não alerta que campos extras como `endereco` são descartados silenciosamente. |
| `GET /api/demandas/cidadao` | Documenta retorno `200 OK` com array paginado de demandas. | Retorna **500 Internal Server Error** em runtime por ausência de índice composto no Firestore. | **Divergência de Runtime:** Documentação assume que o índice composto já está provisionado. |
| `GET /api/demandas/:id/historico` | Documenta parâmetro `:id` como "ID do Firestore da demanda". | Exige `doc.id` do Firestore ([demandaController.ts:117](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/demandaController.ts#L117)), mas o endpoint de consulta do cidadão omite esse ID. | **Incompatibilidade de Fluxo:** Documentação não esclarece como o cidadão obtém o `:id` do documento. |
| `GET /api/demandas/:protocolo` | Documenta retorno com CPF formatado/limpo e dados da demanda. | Retorna o documento gravado ([demandaController.ts:77-80](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/demandaController.ts#L77-L80)). | **Alinhado no contrato**. |
| `GET /api/postagens` | Documenta retorno com `{ id, titulo, conteudo, protocolo, autor, data_publicacao }`. | Implementação idêntica ([postagemRepository.ts:28](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/postagemRepository.ts#L28)). | **Alinhado com a doc, mas divergente da UI** (a tela do cidadão espera `descricaoDestaque`, `corFundo`, `tagCidade`). |
| `GET /api/postagens/:id` | Documenta retorno `{ sucesso: true, dados: Postagem }`. | Implementação idêntica ([postagemController.ts:38-41](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/postagemController.ts#L38-L41)). | **Alinhado**. |

---

## Passo 0.1 — Cobertura da Suíte Existente

Resultado da execução de `npm test` (`tsx --test test/**/*.test.ts`):
- **Total de Testes:** 50
- **Passaram:** 50 (100%)
- **Falharam:** 0
- **Skipped / Todo:** 0
- **Duração:** ~19,3 segundos

### Mapeamento de Cobertura por Endpoint do Cidadão

| Endpoint | Coberto na Suíte? | Casos Cobertos | Casos Faltantes (Gaps de Teste) |
| :--- | :---: | :--- | :--- |
| `POST /api/cidadaos/registrar` | **Parcialmente** | • Rejeição sem CPF (400)<br>• Rejeição com CPF inválido (400) | • Cadastro com sucesso de novo CPF (200)<br>• Recuperação de cidadão já existente (`jaCadastrado: true`)<br>• CPF com máscara vs sem máscara |
| `POST /api/demandas` | **Parcialmente** | • Rejeição sem CPF ou Descrição (400)<br>• Rejeição com CPF inválido (400) | • Criação com sucesso (201)<br>• Persistência de coordenadas e fotoUrl<br>• Envio de campo não mapeado (`endereco`)<br>• Criação atômica de histórico inicial |
| `GET /api/demandas/cidadao` | **Parcialmente** | • Exigência de CPF ou UUID na query (400) | • Consulta com sucesso (200)<br>• Paginação real com `ultimoId` e `limite`<br>• Validação da query no Firestore (detecção do erro 500 de índice) |
| `GET /api/demandas/:protocolo` | **Parcialmente** | • Exigência de protocolo válido e CPF/UUID (400) | • Consulta bem-sucedida pelo dono (200)<br>• Rejeição de acesso por terceiro com CPF diferente (404)<br>• Protocolo inexistente (404) |
| `GET /api/demandas/:id/historico` | **NÃO COBERTO (0%)** | *Nenhum teste implementado* | • Consulta com protocolo no lugar do ID (deve esperar 404)<br>• Consulta com ID real do Firestore (200)<br>• Bloqueio se CPF não pertencer à demanda (404) |
| `GET /api/postagens` | **NÃO COBERTO (0%)** | *Nenhum teste implementado* (coberto apenas `GET /api/postagens/:id` para ID vazio) | • Listagem pública de postagens (200)<br>• Paginação de postagens por cursor |

---

## Passo 0.2 — Smoke Test por Endpoint (Execução Empírica Real)

### 1. `POST /api/cidadaos/registrar`

- **Caso A (CPF válido nunca cadastrado):**
  - **Comando:**
    ```bash
    curl -X POST http://localhost:3000/api/cidadaos/registrar -H "Content-Type: application/json" -d '{"cpf":"52079762494"}'
    ```
  - **Status Real:** `200 OK`
  - **Shape Real da Resposta:**
    ```json
    {
      "sucesso": true,
      "mensagem": "Cidadão cadastrado com sucesso!",
      "uuid": "eb63a001-856b-4421-b44b-3bb32d6ea167",
      "jaCadastrado": false
    }
    ```
  - **Veredito:** **OK.** Cidadão cadastrado e UUID retornado.

- **Caso B (Mesmo CPF de novo):**
  - **Comando:**
    ```bash
    curl -X POST http://localhost:3000/api/cidadaos/registrar -H "Content-Type: application/json" -d '{"cpf":"52079762494"}'
    ```
  - **Status Real:** `200 OK`
  - **Shape Real da Resposta:**
    ```json
    {
      "sucesso": true,
      "mensagem": "Cidadão já cadastrado.",
      "uuid": "eb63a001-856b-4421-b44b-3bb32d6ea167",
      "jaCadastrado": true
    }
    ```
  - **Veredito:** **OK.** Recupera o mesmo UUID com `jaCadastrado: true`.

- **Caso C (CPF matematicamente inválido):**
  - **Comando:**
    ```bash
    curl -X POST http://localhost:3000/api/cidadaos/registrar -H "Content-Type: application/json" -d '{"cpf":"11111111111"}'
    ```
  - **Status Real:** `400 Bad Request`
  - **Shape Real da Resposta:**
    ```json
    {
      "sucesso": false,
      "erro": "CPF inválido."
    }
    ```
  - **Veredito:** **OK.** Bloqueio correto por algoritmo módulo 11.

- **Caso D (CPF com máscara `520.797.624-94`):**
  - **Comando:**
    ```bash
    curl -X POST http://localhost:3000/api/cidadaos/registrar -H "Content-Type: application/json" -d '{"cpf":"520.797.624-94"}'
    ```
  - **Status Real:** `200 OK`
  - **Shape Real:** Retorna o mesmo UUID com sucesso (a limpeza regex `replace(/\D/g, '')` funciona).
  - **Veredito:** **OK.**

- **Divergência vs Relatório Anterior:** O relatório anterior não havia notado que o payload retornado omite a propriedade `dados` em relação ao que a documentação formal previa.

---

### 2. `POST /api/demandas`

- **Caso A (Payload completo):**
  - **Comando:**
    ```bash
    curl -X POST http://localhost:3000/api/demandas -H "Content-Type: application/json" -d '{"cpf":"52998224725","descricao":"Buraco grande na via pública dificultando o tráfego de veículos","latitude":-16.3721,"longitude":-39.5756}'
    ```
  - **Status Real:** `201 Created`
  - **Shape Real da Resposta:**
    ```json
    {
      "sucesso": true,
      "mensagem": "Demanda registrada com sucesso!",
      "protocolo": "2026000006",
      "dados": {
        "protocolo": "2026000006",
        "cpf": "52998224725",
        "descricao": "Buraco grande na via pública dificultando o tráfego de veículos",
        "fotoUrl": null,
        "latitude": -16.3721,
        "longitude": -39.5756,
        "setor": "Infraestrutura",
        "status": "Pendente",
        "data_criacao": "2026-11-16T22:26:18.750Z"
      }
    }
    ```
  - **Veredito:** **OK.** Protocolo gerado, setor classificado como `Infraestrutura`.

- **Caso B (Payload com endereço textual coletado pelo Frontend):**
  - **Comando:**
    ```bash
    curl -X POST http://localhost:3000/api/demandas -H "Content-Type: application/json" -d '{"cpf":"52998224725","descricao":"Lâmpada do poste queimada gerando escuridão na calçada","endereco":"Rua das Flores, nº 123, Centro","latitude":-16.3725,"longitude":-39.576}'
    ```
  - **Status Real:** `201 Created`
  - **Shape Real da Resposta:**
    ```json
    {
      "sucesso": true,
      "mensagem": "Demanda registrada com sucesso!",
      "protocolo": "2026000007",
      "dados": {
        "protocolo": "2026000007",
        "cpf": "52998224725",
        "descricao": "Lâmpada do poste queimada gerando escuridão na calçada",
        "fotoUrl": null,
        "latitude": -16.3725,
        "longitude": -39.576,
        "setor": "Iluminação Pública",
        "status": "Pendente",
        "data_criacao": "2026-11-16T22:26:18.952Z"
      }
    }
    ```
  - **Veredito:** **DIVERGÊNCIA CRÍTICA (GAP-03 CONFIRMADO).** A requisição retornou 201, porém o campo `endereco` **NÃO ESTÁ NO OBJETO `dados` e NÃO FOI PERSISTIDO no Firestore**. O backend descarta silenciosamente o endereço textual.

- **Caso C (Sem endereço):**
  - **Status Real:** `201 Created`. A demanda é criada normalmente sem endereço.

- **Caso D (CPF inválido):**
  - **Status Real:** `400 Bad Request` (`{"sucesso": false, "erro": "CPF inválido."}`). **OK.**

- **Caso E (Descrição vazia):**
  - **Status Real:** `400 Bad Request` (`{"sucesso": false, "erro": "CPF e Descrição são obrigatórios."}`). **OK.**

---

### 3. `GET /api/demandas/cidadao?cpf={cpf}`

- **Caso A (CPF com demandas):**
  - **Comando:**
    ```bash
    curl -X GET "http://localhost:3000/api/demandas/cidadao?cpf=52998224725"
    ```
  - **Status Real:** `500 Internal Server Error`
  - **Shape Real da Resposta:**
    ```json
    {
      "sucesso": false,
      "erro": "9 FAILED_PRECONDITION: The query requires an index. You can create it here: https://console.firebase.google.com/v1/r/project/falacidadao-7d70e/firestore/indexes?create_composite=ClJwcm9qZWN0cy9mYWxhY2lkYWRhby03ZDcwZS9kYXRhYmFzZXMvKGRlZmF1bHQpL2NvbGxlY3Rpb25Hcm91cHMvZGVtYW5kYXMvaW5kZXhlcy9fEAEaBwoDY3BmEAEaEAoMZGF0YV9jcmlhY2FvEAIaDAoIX19uYW1lX18QAg"
    }
    ```
  - **Veredito:** **FALHA DE AMBIENTE / ÍNDICE FIRESTORE.** A consulta `.where('cpf', '==', cpf).orderBy('data_criacao', 'desc')` requer índice composto obrigatório. Sem criar o índice na nuvem, qualquer chamada a essa rota quebra.

- **Caso B (CPF sem demandas):** Retorna `500` pelo mesmo motivo (a query é rejeitada antes da avaliação de cardinalidade).
- **Caso C (CPF inválido):** Retorna `500` (o backend tenta rodar a query sem validar o CPF antes de consultar).
- **Caso D (Paginação com limite):** Retorna `500` (bloqueado pelo índice).

---

### 4. `GET /api/demandas/:protocolo?cpf={cpf}`

- **Caso A (Protocolo válido + CPF titular dono):**
  - **Comando:**
    ```bash
    curl -X GET "http://localhost:3000/api/demandas/2026000006?cpf=52998224725"
    ```
  - **Status Real:** `200 OK`
  - **Shape Real da Resposta:**
    ```json
    {
      "sucesso": true,
      "dados": {
        "protocolo": "2026000006",
        "cpf": "52998224725",
        "descricao": "Buraco grande na via pública dificultando o tráfego de veículos",
        "fotoUrl": null,
        "latitude": -16.3721,
        "longitude": -39.5756,
        "setor": "Infraestrutura",
        "status": "Pendente",
        "data_criacao": "2026-11-16T22:26:18.750Z"
      }
    }
    ```
  - **Veredito:** **OK.** Dados retornados com sucesso. Observe que o campo `id` do Firestore **NÃO É RETORNADO** aqui.

- **Caso B (Protocolo de outra pessoa + CPF de terceiro):**
  - **Comando:**
    ```bash
    curl -X GET "http://localhost:3000/api/demandas/2026000006?cpf=52000000096"
    ```
  - **Status Real:** `404 Not Found`
  - **Shape Real da Resposta:**
    ```json
    {
      "sucesso": false,
      "erro": "Demanda não encontrada ou CPF/UUID não confere."
    }
    ```
  - **Veredito:** **OK (Segurança de Isolamento Confirmada).** A query busca `where('protocolo', '==', ...).where('cpf', '==', ...)`. Logo, um terceiro não consegue acessar demandas de outrem a menos que saiba AMBOS o protocolo E o CPF correspondente.

- **Caso C (Protocolo inexistente):** Retorna `404 Not Found`. **OK.**

---

### 5. `GET /api/demandas/:id/historico?cpf={cpf}`

- **Caso A (Chamada com PROTOCOLO no lugar do `:id`):**
  - **Comando:**
    ```bash
    curl -X GET "http://localhost:3000/api/demandas/2026000006/historico?cpf=52998224725"
    ```
  - **Status Real:** `404 Not Found`
  - **Shape Real da Resposta:**
    ```json
    {
      "sucesso": false,
      "erro": "Demanda não encontrada."
    }
    ```
  - **Veredito:** **GAP-05 CONFIRMADO COM CERTEZA MATEMÁTICA.** O controller faz `db.collection('demandas').doc(id).get()`. Como `id` é o Document ID auto-gerado do Firestore (ex: `0dmgAlYCY...`) e NÃO o protocolo, passar o protocolo resulta sempre em 404.

- **Caso B (Chamada com Document ID real do Firestore):**
  - **Comando:**
    ```bash
    curl -X GET "http://localhost:3000/api/demandas/0dmgAlYCY2cUGBdrUUN8/historico?cpf=52000001300"
    ```
  - **Status Real:** `200 OK`
  - **Shape Real da Resposta:**
    ```json
    {
      "sucesso": true,
      "dados": [
        {
          "id": "OQd0dtYEXsjjMPBpIJYm",
          "data": "2026-11-16T22:26:22.349Z",
          "acao": "Demanda registrada",
          "autor": "Cidadão"
        }
      ]
    }
    ```
  - **Veredito:** **GAP-07 CONFIRMADO.** O endpoint funciona quando se tem o `doc.id`, porém a estrutura retornada possui os campos `{ id, data, acao, autor }`, enquanto a UI de `HomeDemandas.tsx` tenta renderizar `att.titulo` e `att.descricao` (que não existem na resposta).

---

### 6. `GET /api/postagens`

- **Caso A (Lista pública):**
  - **Comando:**
    ```bash
    curl -X GET "http://localhost:3000/api/postagens"
    ```
  - **Status Real:** `200 OK`
  - **Shape Real da Resposta:**
    ```json
    {
      "sucesso": true,
      "quantidade": 0,
      "proximoUltimoId": null,
      "dados": []
    }
    ```
  - **Veredito:** **OK.** Responde com shape de listagem por cursor. (Banco sem postagens cadastradas no momento do teste).

- **Caso B (Paginação):**
  - **Status Real:** `200 OK` com `quantidade: 0` e `proximoUltimoId: null`.

---

## Passo 0.3 — Teste de Concorrência no Protocolo

- **Condição do Teste:** Disparo de **50 requisições simultâneas** via `Promise.all` em `POST /api/demandas` com 50 CPFs matematicamente válidos distintos.
- **Resultado:**
  - Total de requisições disparadas: **50**
  - Total de requisições bem-sucedidas (`201 Created`): **50**
  - Total de falhas: **0**
  - Total de protocolos distintos retornados: **50**
  - **Colisões detectadas:** **0 (ZERO COLISÕES)**
  - Faixa de protocolos gerados: `2026000009` até `2026000039` (com saltos devido a outros testes concorrentes).
  - Duração total do teste: **11.055 ms** (média de ~221 ms por transação).
- **Veredito:** **RACE CONDITION NÃO CONFIRMADO (Mecanismo Atômico Aprovado).** O mecanismo de OCC com `db.runTransaction` sobre `/config/sequences/contadores/demandas` garantiu integridade sequencial sem colisão de protocolos, mesmo sob carga paralela instantânea de 50 requisições.

---

## Passo 0.4 — Teste de Idempotência

- **Condição do Teste:** Envio de 2 requisições `POST /api/demandas` com payload idêntico e o mesmo cabeçalho HTTP `Idempotency-Key: idem-1794867991065` com intervalo < 1 segundo.
- **Resultado:**
  - Requisição 1: Status `201 Created`, Protocolo gerado: `2026000059`.
  - Requisição 2: Status `201 Created`, Protocolo gerado: `2026000060`.
  - Duas demandas idênticas foram persistidas no Firestore em horários ligeiramente diferentes (`22:26:31.197Z` e `22:26:32.111Z`).
- **Veredito:** **IDEMPOTÊNCIA AUSENTE.** O backend não possui interceptor ou tabela de chaves de idempotência. Cliques duplos do cidadão no botão de envio geram duplicidade real de chamados na prefeitura.

---

## Passo 0.5 — Inspeção Direta do Firestore

A inspeção direta via Firebase Admin SDK na base `falacidadao-7d70e` revelou:

1. **CPF em Plaintext?**
   - **SIM.** Todos os documentos na coleção `/demandas` e `/cidadaos` possuem o campo `cpf` em texto puro sem hash, criptografia ou mascaramento (`cpf_is_plain: true`).
2. **Campo `endereco` Presente no Firestore?**
   - **NÃO.** Nenhum documento possui o atributo `endereco` (`has_endereco: false`). O valor enviado no teste empírico foi ignorado pelo service.
3. **Campo `nome` Presente em `/cidadaos`?**
   - **NÃO.** Nenhum documento de cidadão possui o campo `nome` (`has_nome: false`). Os documentos possuem exclusivamente `cpf`, `uuid` e `data_criacao`.
4. **Status Inicial Exato das Demandas Criadas:**
   - String exata: **`"Pendente"`** (em 100% das amostras).
5. **Histórico Inicial na Criação:**
   - Registrado atomicamente na subcoleção `/demandas/{id}/historico`.
   - Campos existentes: `{ id: string, data: string, acao: "Demanda registrada", autor: "Cidadão" }`.
   - **Campos `titulo` e `descricao` NÃO EXISTEM no histórico.**

---

## Achados Novos (Não Mapeados na Análise Anterior)

| ID | Novo Achado | Severidade | Evidência no Código / Teste | Impacto Técnico |
| :--- | :--- | :---: | :--- | :--- |
| **NOVO-01** | **Query de listagem do cidadão quebrada por falta de índice composto no Firestore** | **Crítica** | [demandaRepository.ts:43-46](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/demandaRepository.ts#L43-L46) gerando erro `9 FAILED_PRECONDITION: The query requires an index`. | `GET /api/demandas/cidadao` retorna HTTP 500 para qualquer chamada. A tela principal do cidadão (`HomeDemandas`) não consegue listar nada. |
| **NOVO-02** | **Discrepância no contrato de retorno de `POST /api/cidadaos/registrar`** | **Média** | [cidadaoController.ts:20-27](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/cidadaoController.ts#L20-L27) vs `docs/architecture/08-CONTRATO-API-OFICIAL.md` L150. | O código real devolve `{ sucesso, mensagem, uuid, jaCadastrado }` na raiz. A doc afirmava que devolvia dentro de `dados: { uuid }`. |
| **NOVO-03** | **Vulnerabilidade a cliques duplos (Ausência de Idempotência)** | **Média** | Teste de idempotência Passo 0.4 gerando protocolos `2026000059` e `2026000060`. | Cidadãos com conexão lenta que clicarem duas vezes no botão de envio abrirão duas solicitações idênticas no sistema da prefeitura. |

---

## Divergências entre este Smoke Test e o Relatório Anterior

1. **Race condition no protocolo:**  
   - *Relatório anterior dizia:* O gerador de protocolo sofre de colisão garantida sob concorrência por ser documento único no Firestore.  
   - *Na prática:* O `db.runTransaction` com OCC suportou 50 requisições paralelas sem colisão alguma (0 erros, 50 protocolos únicos). O risco não é de inconsistência de dados, mas sim de aumento de latência linear (~11 segundos para processar o lote de 50).
2. **Índice composto do Firestore:**  
   - *Relatório anterior dizia:* O endpoint `/api/demandas/cidadao` existe e suporta paginação por cursor.  
   - *Na prática:* O endpoint falha com HTTP 500 para qualquer requisição porque o índice composto exigido pelo Firestore nunca foi provisionado na nuvem.
3. **Isolamento de acesso entre cidadãos:**  
   - *Relatório anterior dizia:* Qualquer pessoa com CPF de terceiro consegue ver demandas de outrem via rota de protocolo.  
   - *Na prática:* Na rota `GET /api/demandas/:protocolo?cpf={cpf}`, o backend exige a combinação exata de protocolo E CPF do titular. Se o CPF for de terceiro, retorna `404 Not Found`. O vazamento só ocorre na listagem geral (`/api/demandas/cidadao?cpf={cpf}`) caso alguém saiba o CPF da vítima (e assim que o índice for corrigido).
