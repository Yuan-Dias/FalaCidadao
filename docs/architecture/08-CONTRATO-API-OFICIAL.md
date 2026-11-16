# Contrato Oficial da API REST — Fala Cidadão

**Versão da API:** 1.1.0  
**Data de Atualização:** 23 de Outubro de 2026  
**Ambiente de Desenvolvimento:** `http://localhost:3000`  
**Documentação Interativa (Swagger/OpenAPI):** `http://localhost:3000/api-docs`  
**Público-Alvo:** Desenvolvedores Frontend (Portal do Cidadão e Painel de Gestão da Prefeitura)

---

## 1. Padrões Globais da API

### 1.1. URL Base e Protocolo
Todas as requisições devem ser realizadas via HTTP/HTTPS utilizando payload em formato JSON:
```http
Content-Type: application/json
Accept: application/json
```

### 1.2. Envelope Padronizado de Resposta

#### Sucesso (Operação Pontual):
```json
{
  "sucesso": true,
  "mensagem": "Operação realizada com sucesso.",
  "dados": { ... }
}
```

#### Sucesso (Listagem Paginada via Cursor):
```json
{
  "sucesso": true,
  "quantidade": 20,
  "proximoUltimoId": "ID_DO_ULTIMO_DOCUMENTO_OU_NULL",
  "dados": [ ... ]
}
```

#### Erro Operacional Padronizado:
```json
{
  "sucesso": false,
  "erro": "Descrição amigável e clara da causa do erro."
}
```

### 1.3. Códigos de Status HTTP Utilizados
- `200 OK`: Requisição processada com sucesso.
- `201 Created`: Recurso criado com sucesso (nova demanda, postagem).
- `400 Bad Request`: Parâmetros ausentes, inválidos ou malformados.
- `401 Unauthorized`: Token de autenticação ausente, inválido ou expirado.
- `403 Forbidden`: Usuário autenticado não tem permissão para a ação ou setor solicitado.
- `404 Not Found`: Recurso não localizado (demanda, postagem ou UUID inexistente).
- `500 Internal Server Error`: Erro inesperado do servidor.

### 1.4. Regras e Vocabulário de Status das Demandas
O backend adota um vocabulário canônico para o ciclo de vida das manifestações. Para garantir total resiliência com o frontend em desenvolvimento, a API normaliza sinônimos automaticamente:

| Status Canônico no Banco | Sinônimos Aceitos na Entrada (Entrada no Backend) | Descrição do Estado |
|---|---|---|
| **`Pendente`** | `Pendente`, `registrada`, `aberta` | Demanda recém-criada pelo cidadão aguardando triagem ou vistoria. |
| **`Em análise`** | `Em análise`, `em analise` | Demanda recebida pelo setor e sob verificação de viabilidade técnica. |
| **`Em execução`** | `Em execução`, `Em andamento`, `em andamento`, `em execucao` | Equipes ou prestadores destacados atuando no local do problema. |
| **`Resolvido`** | `Resolvido`, `Resolvida`, `resolvida`, `concluída`, `concluida` | Demanda finalizada com sucesso e serviço executado. |

> **Suporte a Documentos Legados:** Tanto as queries do Dashboard quanto os filtros de listagem utilizam o operador de pertinência (`in`) do Firestore para agregar documentos antigos que possuam valores como `Em andamento` ou `Resolvida`, garantindo 100% de precisão histórica.

### 1.5. Contagem e Taxonomia de Endpoints da Aplicação
Para eliminar ambiguidades na contagem de rotas:
- **1 Rota de Infraestrutura e Healthcheck:**
  - `GET /`: Confirmação básica de disponibilidade do serviço.
- **19 Rotas Funcionais de Negócio (sob o prefixo `/api/*`):**
  - **8 Rotas Públicas:**
    1. `POST /api/cidadaos/registrar`
    2. `POST /api/demandas`
    3. `GET /api/demandas/:protocolo`
    4. `GET /api/demandas/cidadao`
    5. `GET /api/demandas/:id/historico`
    6. `GET /api/postagens`
    7. `GET /api/postagens/:id`
    8. `POST /api/auth/login`
    9. `POST /api/auth/recuperar-senha`
  - **11 Rotas Administrativas Protegidas (`Bearer JWT` sob `/api/admin/*`):**
    10. `GET /api/admin/dashboard`
    11. `GET /api/admin/perfil`
    12. `PUT /api/admin/perfil/senha`
    13. `GET /api/admin/demandas`
    14. `GET /api/admin/demandas/:id`
    15. `GET /api/admin/demandas/:id/historico`
    16. `PATCH /api/admin/demandas/:id`
    17. `GET /api/admin/postagens`
    18. `POST /api/admin/postagens`
    19. `PUT /api/admin/postagens/:id`
- **Total Geral:** **20 endpoints HTTP registrados no Express**.
- **Interface OpenAPI / Swagger:** Montada em `/api-docs`.

---

## 2. Autenticação e Autorização

### 2.1. Rotas Públicas (Portal do Cidadão)
- **Premissa de Inclusão:** O cidadão **NÃO** precisa de conta, login ou senha para registrar demandas.
- As rotas `/api/demandas` (criação), `/api/cidadaos/registrar` e `/api/postagens` são de livre acesso.
- A consulta a demandas do cidadão requer a identificação associada à manifestação (`cpf` ou `uuid` do dispositivo).

### 2.2. Rotas Protegidas (Painel de Gestão da Prefeitura)
Todas as rotas sob o prefixo `/api/admin/*` exigem o cabeçalho HTTP de autorização com o token JWT retornado no login:
```http
Authorization: Bearer <TOKEN_JWT_FIREBASE>
```

#### Perfis de Acesso (RBAC):
- **`gestor` (Administrador Geral):** Acesso irrestrito a todas as demandas de todas as secretarias, alteração de status/setor e visualização de postagens e métricas globais.
- **`secretaria` (Operador Setorial):** Acesso restrito exclusivamente às demandas pertencentes à sua secretaria/setor (ex.: Saúde). Tentativas de consultar ou atualizar demandas de outros setores retornam `403 Forbidden`.

---

## 3. Catálogo Detalhado de Endpoints

### 3.1. Geral e Infraestrutura

#### `GET /` — Verificação de Disponibilidade
- **Finalidade:** Healthcheck para monitoramento e validação de conectividade.
- **Autenticação:** Pública.
- **Resposta `200 OK`:**
  ```text
  API Fala Cidadão (TypeScript) está online!
  ```

---

### 3.2. Módulo do Cidadão

#### `POST /api/cidadaos/registrar` — Identificação do Cidadão
- **Finalidade:** Registra o cidadão pelo CPF ou recupera seu UUID pré-existente (sem senha).
- **Autenticação:** Pública.
- **Payload de Requisição:**
  ```json
  {
    "cpf": "123.456.789-00"
  }
  ```
- **Resposta `200 OK` (Cidadão Novo):**
  ```json
  {
    "sucesso": true,
    "mensagem": "Cidadão cadastrado com sucesso!",
    "uuid": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "jaCadastrado": false
  }
  ```
- **Resposta `200 OK` (Cidadão Já Existente):**
  ```json
  {
    "sucesso": true,
    "mensagem": "Cidadão já cadastrado.",
    "uuid": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
    "jaCadastrado": true
  }
  ```
- **Erros Possíveis:** `400 Bad Request` (CPF ausente ou com dígitos verificadores inválidos).

---

#### `POST /api/demandas` — Criação de Manifestação
- **Finalidade:** Registra nova manifestação com geração atômica de protocolo anual sequencial e triagem automática.
- **Autenticação:** Pública.
- **Headers Suportados:**
  - `Idempotency-Key`: UUID único para garantia de idempotência em retentativas.
- **Payload de Requisição:**
  ```json
  {
    "cpf": "123.456.789-00",
    "descricao": "Buraco de grandes proporções na Avenida Principal em frente ao supermercado, atrapalhando o trânsito.",
    "endereco": "Av. Principal, 1000 - Centro",
    "fotoUrl": "https://storage.googleapis.com/exemplo-bucket/foto.jpg",
    "latitude": -16.3721,
    "longitude": -39.5756
  }
  ```
- **Campos Obrigatórios:** `cpf`, `descricao`, `endereco`.
- **Campos Opcionais:** `fotoUrl`, `latitude`, `longitude`.
- **Resposta `201 Created`:**
  ```json
  {
    "sucesso": true,
    "mensagem": "Demanda registrada com sucesso!",
    "protocolo": "2026000001",
    "dados": {
      "id": "abc123docId",
      "protocolo": "2026000001",
      "cpf": "123.456.789-00",
      "descricao": "Buraco de grandes proporções na Avenida Principal em frente ao supermercado...",
      "endereco": "Av. Principal, 1000 - Centro",
      "fotoUrl": "https://storage.googleapis.com/exemplo-bucket/foto.jpg",
      "latitude": -16.3721,
      "longitude": -39.5756,
      "setor": "Infraestrutura",
      "status": "PENDENTE",
      "data_criacao": "2026-10-23T22:00:00.000Z"
    }
  }
  ```
- **Erros Possíveis:** `400 Bad Request` (CPF, descrição ou endereço ausentes/inválidos), `409 Conflict` (Chave de idempotência em processamento).

---

#### `POST /api/cidadao/demandas/consulta` — Consulta Resumida (Nível 1)
- **Finalidade:** Lista resumida das manifestações vinculadas a um CPF (protegido por blind index).
- **Autenticação:** Pública (sujeita a rate limiting de 30 req/min por IP e 10 req/min por CPF).
- **Payload:**
  ```json
  {
    "cpf": "123.456.789-00"
  }
  ```
- **Resposta `200 OK`:**
  ```json
  {
    "sucesso": true,
    "quantidade": 1,
    "dados": [
      {
        "id": "docId123",
        "protocolo": "2026000001",
        "descricao_resumida": "Buraco de grandes proporções...",
        "status": "PENDENTE",
        "status_label": "Pendente",
        "data_criacao": "2026-10-23T22:00:00.000Z",
        "data_atualizacao": "2026-10-23T22:00:00.000Z"
      }
    ]
  }
  ```

---

#### `POST /api/cidadao/demandas/detalhe` — Detalhe Completo e Histórico (Nível 2)
- **Finalidade:** Consulta aprofundada de uma manifestação específica, com histórico completo, geolocalização e fotos.
- **Proteção:** Rate limiting + Captcha Guard + Log de auditoria em `/auditoria_consultas`.
- **Payload:**
  ```json
  {
    "protocolo": "2026000001",
    "cpf": "123.456.789-00",
    "captcha_token": "token-opcional-em-dev"
  }
  ```
- **Resposta `200 OK`:**
  ```json
  {
    "sucesso": true,
    "dados": {
      "id": "docId123",
      "protocolo": "2026000001",
      "descricao": "Buraco de grandes proporções...",
      "endereco": "Av. Principal, 1000 - Centro",
      "fotoUrl": "https://storage.googleapis.com/...",
      "latitude": -16.3721,
      "longitude": -39.5756,
      "setor": "Infraestrutura",
      "status": "PENDENTE",
      "status_label": "Pendente",
      "data_criacao": "2026-10-23T22:00:00.000Z",
      "data_atualizacao": "2026-10-23T22:00:00.000Z",
      "historico": [
        {
          "id": "histId1",
          "data": "2026-10-23T22:00:00.000Z",
          "titulo": "Demanda registrada",
          "descricao": "Abertura de manifestação pelo cidadão",
          "autor_tipo": "cidadao",
          "autor_nome": "Cidadão"
        }
      ]
    }
  }
  ```

---

#### `GET /api/demandas/:protocolo` — Consulta Pontual por Protocolo
- **Finalidade:** Permite ao cidadão consultar o andamento de uma demanda específica usando o protocolo oficial.
- **Autenticação:** Pública (requer validação de titularidade via query).
- **Parâmetros de Rota:** `protocolo` (ex.: `2026000001`).
- **Parâmetros de Query (Obrigatório informar ao menos um):**
  - `cpf`: CPF do solicitante (ex.: `?cpf=123.456.789-00`).
  - `uuid`: UUID do solicitante no dispositivo (ex.: `?uuid=a1b2c3d4-e5f6-7890-abcd-ef1234567890`).
- **Resposta `200 OK`:**
  ```json
  {
    "sucesso": true,
    "dados": {
      "protocolo": "2026000001",
      "cpf": "123.456.789-00",
      "descricao": "Buraco na via pública...",
      "fotoUrl": "https://storage.googleapis.com/exemplo-bucket/foto.jpg",
      "setor": "Infraestrutura",
      "status": "Em execução",
      "data_criacao": "2026-10-23T22:00:00.000Z"
    }
  }
  ```
- **Erros Possíveis:** `400 Bad Request` (CPF/UUID não informado), `404 Not Found` (Protocolo não encontrado ou identificador divergente).

---

#### `GET /api/demandas/cidadao` — Listagem do Histórico do Cidadão
- **Finalidade:** Lista todas as demandas de um cidadão de forma paginada.
- **Autenticação:** Pública.
- **Parâmetros de Query:**
  - `cpf` (string): CPF do solicitante (ou `uuid`).
  - `uuid` (string): UUID gerado no primeiro acesso.
  - `limite` (integer, opcional, padrão `20`): Quantidade máxima de itens por página.
  - `ultimoId` (string, opcional): Cursor do último documento para paginação.
- **Resposta `200 OK`:**
  ```json
  {
    "sucesso": true,
    "quantidade": 1,
    "proximoUltimoId": null,
    "dados": [
      {
        "protocolo": "2026000001",
        "cpf": "123.456.789-00",
        "descricao": "Buraco na via...",
        "fotoUrl": null,
        "setor": "Infraestrutura",
        "status": "Pendente",
        "data_criacao": "2026-10-23T22:00:00.000Z"
      }
    ]
  }
  ```

---

#### `GET /api/demandas/:id/historico` — Linha do Tempo da Demanda (Cidadão)
- **Finalidade:** Retorna os eventos da linha do tempo da manifestação para o cidadão.
- **Autenticação:** Pública.
- **Parâmetros de Rota:** `id` (ID do Firestore da demanda).
- **Parâmetros de Query:** `cpf` ou `uuid`.
- **Resposta `200 OK`:**
  ```json
  {
    "sucesso": true,
    "dados": [
      {
        "id": "h1",
        "data": "2026-10-23T22:00:00.000Z",
        "acao": "Demanda registrada",
        "autor": "Cidadão"
      },
      {
        "id": "h2",
        "data": "2026-10-23T22:30:00.000Z",
        "acao": "Status alterado para \"Em execução\"",
        "autor": "gestor@prefeitura.ba.gov.br"
      }
    ]
  }
  ```

---

#### `GET /api/postagens` — Lista de Notícias e Comunicados
- **Finalidade:** Fornece avisos públicos da prefeitura para a população em ordem cronológica reversa.
- **Autenticação:** Pública.
- **Parâmetros de Query:**
  - `limite` (integer, opcional, padrão `20`).
  - `ultimoId` (string, opcional): Cursor de paginação.
- **Resposta `200 OK`:**
  ```json
  {
    "sucesso": true,
    "quantidade": 1,
    "proximoUltimoId": null,
    "dados": [
      {
        "id": "post-101",
        "titulo": "Operação Tapa-Buracos no Centro",
        "conteudo": "As equipes da Secretaria de Infraestrutura iniciaram hoje os reparos...",
        "protocolo": "2026000001",
        "autor": "comunicacao@prefeitura.ba.gov.br",
        "data_publicacao": "2026-10-23T21:00:00.000Z"
      }
    ]
  }
  ```

#### `GET /api/postagens/:id` — Detalhes da Notícia
- **Finalidade:** Retorna uma postagem específica pelo seu ID.
- **Autenticação:** Pública.
- **Resposta `200 OK`:**
  ```json
  {
    "sucesso": true,
    "dados": {
      "id": "post-101",
      "titulo": "Operação Tapa-Buracos no Centro",
      "conteudo": "As equipes da Secretaria de Infraestrutura iniciaram...",
      "protocolo": "2026000001",
      "autor": "comunicacao@prefeitura.ba.gov.br",
      "data_publicacao": "2026-10-23T21:00:00.000Z"
    }
  }
  ```
- **Erros Possíveis:** `404 Not Found` (Postagem inexistente).

---

### 3.3. Módulo de Autenticação Administrativa

#### `POST /api/auth/login` — Autenticação de Gestores
- **Finalidade:** Realiza login de servidores municipais via Firebase Authentication.
- **Autenticação:** Pública.
- **Payload de Requisição:**
  ```json
  {
    "email": "gestor@prefeitura.ba.gov.br",
    "senha": "SenhaForte123!"
  }
  ```
- **Resposta `200 OK`:**
  ```json
  {
    "sucesso": true,
    "token": "eyJhbGciOiJSUzI1NiIsImtpZCI6..."
  }
  ```
- **Erros Possíveis:** `400 Bad Request` (campos ausentes), `401 Unauthorized` (credenciais inválidas).

---

#### `POST /api/auth/recuperar-senha` — Recuperação de Acesso
- **Finalidade:** Envia instruções de redefinição de senha para o e-mail do servidor municipal via Google Identity Toolkit.
- **Autenticação:** Pública.
- **Proteção contra Enumeração (OWASP):** Sempre responde 200 genérico para prevenir descoberta de e-mails cadastrados.
- **Payload de Requisição:**
  ```json
  {
    "email": "gestor@prefeitura.ba.gov.br"
  }
  ```
- **Resposta `200 OK`:**
  ```json
  {
    "sucesso": true,
    "mensagem": "Se o e-mail estiver cadastrado, as instruções para redefinição de senha foram enviadas."
  }
  ```
- **Erros Possíveis:** `400 Bad Request` (e-mail ausente ou sem formato `@`).

---

### 3.4. Módulo Administrativo (Gestão Municipal)

#### `GET /api/admin/dashboard` — Indicadores Consolidados
- **Finalidade:** Fornece contadores consolidados calculados nativamente pelo Firestore (`count()`).
- **Autenticação:** `Bearer JWT`.
- **Parâmetros de Query Opcionais:**
  - `setor` (string): Filtra por setor específico (ex.: `?setor=Saúde`). Se o usuário logado for do tipo `secretaria`, o filtro do seu setor é aplicado compulsoriamente.
  - `dataInicio` (ISO date): Filtro de data inicial (ex.: `?dataInicio=2026-10-01`).
  - `dataFim` (ISO date): Filtro de data final (ex.: `?dataFim=2026-10-31`).
- **Resposta `200 OK`:**
  ```json
  {
    "sucesso": true,
    "totalDemandas": 128,
    "pendentes": 34,
    "emAndamento": 22,
    "resolvidas": 72,
    "dados": {
      "total": 128,
      "totalDemandas": 128,
      "pendentes": 34,
      "emAnalise": 0,
      "emExecucao": 22,
      "emAndamento": 22,
      "resolvidas": 72
    }
  }
  ```

---

#### `GET /api/admin/demandas` — Listagem Paginada de Demandas
- **Finalidade:** Lista todas as manifestações recebidas, com filtros combinados e paginação cursor-based.
- **Autenticação:** `Bearer JWT`.
- **Parâmetros de Query Opcionais:**
  - `status` (string): Filtra por status (ex.: `Pendente`, `Em andamento`, `Resolvida`).
  - `setor` (string): Filtra por secretaria (respeita isolamento de operador setorial).
  - `dataInicio` (string, ISO date): Filtra demandas a partir desta data.
  - `dataFim` (string, ISO date): Filtra demandas até esta data.
  - `limite` (integer, padrão `20`): Tamanho da página.
  - `ultimoId` (string): Cursor da página anterior.
- **Resposta `200 OK`:**
  ```json
  {
    "sucesso": true,
    "quantidade": 1,
    "proximoUltimoId": null,
    "dados": [
      {
        "id": "demanda-doc-123",
        "protocolo": "2026000001",
        "descricao": "Buraco na via pública...",
        "fotoUrl": "https://storage.googleapis.com/exemplo/foto.jpg",
        "latitude": -16.3721,
        "longitude": -39.5756,
        "setor": "Infraestrutura",
        "status": "Em execução",
        "data_criacao": "2026-10-23T22:00:00.000Z"
      }
    ]
  }
  ```

---

#### `GET /api/admin/demandas/:id` — Detalhes da Demanda (Admin)
- **Finalidade:** Retorna uma demanda específica pelo ID do Firestore para o painel de atendimento.
- **Autenticação:** `Bearer JWT`.
- **Parâmetros de Rota:** `id` (ID do documento no Firestore).
- **Resposta `200 OK`:**
  ```json
  {
    "sucesso": true,
    "dados": {
      "id": "demanda-doc-123",
      "protocolo": "2026000001",
      "descricao": "Buraco na via pública...",
      "fotoUrl": null,
      "latitude": null,
      "longitude": null,
      "setor": "Infraestrutura",
      "status": "Em execução",
      "data_criacao": "2026-10-23T22:00:00.000Z"
    }
  }
  ```
- **Erros Possíveis:** `403 Forbidden` (operador tentando acessar demanda de outro setor), `404 Not Found`.

---

#### `GET /api/admin/demandas/:id/historico` — Linha do Tempo Administrativa
- **Finalidade:** Retorna a auditoria completa de alterações da demanda (criação, mudanças de status, setor e comentários).
- **Autenticação:** `Bearer JWT`.
- **Parâmetros de Rota:** `id` (ID do documento no Firestore).
- **Resposta `200 OK`:**
  ```json
  {
    "sucesso": true,
    "dados": [
      {
        "id": "hist-1",
        "data": "2026-10-23T22:00:00.000Z",
        "acao": "Demanda registrada",
        "autor": "Cidadão"
      },
      {
        "id": "hist-2",
        "data": "2026-10-23T22:15:00.000Z",
        "acao": "Status alterado para \"Em execução\"",
        "autor": "gestor@prefeitura.ba.gov.br"
      }
    ]
  }
  ```

---

#### `PATCH /api/admin/demandas/:id` — Atualização de Demanda
- **Finalidade:** Atualiza o status, setor ou descrição da demanda gravando a alteração e o histórico em um lote atômico (`db.batch()`).
- **Autenticação:** `Bearer JWT`.
- **Parâmetros de Rota:** `id` (ID do documento).
- **Payload de Requisição (Informe ao menos um campo):**
  ```json
  {
    "status": "Resolvida",
    "setor": "Infraestrutura",
    "descricao": "Buraco na via pública reparado com asfalto quente."
  }
  ```
- **Resposta `200 OK`:**
  ```json
  {
    "sucesso": true,
    "mensagem": "Demanda atualizada."
  }
  ```
- **Erros Possíveis:** `400 Bad Request` (nenhum campo informado), `404 Not Found`.

---

#### `GET /api/admin/perfil` — Perfil do Usuário Logado
- **Finalidade:** Retorna dados de identidade do gestor ou operador autenticado.
- **Autenticação:** `Bearer JWT`.
- **Resposta `200 OK`:**
  ```json
  {
    "sucesso": true,
    "dados": {
      "uid": "usr-firebase-uid-789",
      "email": "gestor@prefeitura.ba.gov.br",
      "setor": "Saúde",
      "tipo": "gestor"
    }
  }
  ```

---

#### `PUT /api/admin/perfil/senha` — Alteração de Senha do Servidor
- **Finalidade:** Permite ao servidor autenticado alterar sua própria senha.
- **Autenticação:** `Bearer JWT`.
- **Payload de Requisição:**
  ```json
  {
    "senhaAtual": "SenhaAntiga123!",
    "novaSenha": "NovaSenhaForte456!"
  }
  ```
- **Resposta `200 OK`:**
  ```json
  {
    "sucesso": true,
    "mensagem": "Senha alterada com sucesso."
  }
  ```
- **Erros Possíveis:** `400 Bad Request` (senha fraca ou campos ausentes), `401 Unauthorized` (senha atual incorreta).

---

#### `GET /api/admin/postagens` — Postagens (Painel Admin)
- **Finalidade:** Lista comunicados para o painel de gerenciamento de notícias.
- **Autenticação:** `Bearer JWT`.
- **Parâmetros de Query:** `limite` e `ultimoId`.
- **Resposta `200 OK`:** Padrão paginado de postagens.

---

#### `POST /api/admin/postagens` — Publicação de Notícia/Aviso
- **Finalidade:** Cria um novo aviso público para exibição no aplicativo do cidadão.
- **Autenticação:** `Bearer JWT`.
- **Payload de Requisição:**
  ```json
  {
    "titulo": "Campanha de Vacinação Contra a Gripe",
    "conteudo": "A partir de segunda-feira, todas as Unidades Básicas de Saúde estarão vacinando o público-alvo.",
    "protocolo": null
  }
  ```
- **Resposta `201 Created`:**
  ```json
  {
    "sucesso": true,
    "mensagem": "Postagem criada.",
    "id": "post-doc-id-456"
  }
  ```

---

#### `PUT /api/admin/postagens/:id` — Edição de Notícia/Aviso
- **Finalidade:** Atualiza título, conteúdo ou vínculo de protocolo de um comunicado.
- **Autenticação:** `Bearer JWT`.
- **Parâmetros de Rota:** `id` (ID da postagem).
- **Payload de Requisição (Informe ao menos um campo):**
  ```json
  {
    "titulo": "Campanha de Vacinação — Horário Estendido",
    "conteudo": "As UBS funcionarão até às 20h neste sábado."
  }
  ```
- **Resposta `200 OK`:**
  ```json
  {
    "sucesso": true,
    "mensagem": "Postagem atualizada."
  }
  ```
- **Erros Possíveis:** `400 Bad Request`, `404 Not Found`.

---

## 4. Guia Rápido de Integração para o Desenvolvedor Frontend

1. **Proxy do Vite:**
   Configure `vite.config.ts` no frontend para encaminhar `/api` para a porta do backend:
   ```typescript
   server: {
     proxy: {
       '/api': {
         target: 'http://localhost:3000',
         changeOrigin: true
       }
     }
   }
   ```
2. **Envio de Token Bearer:**
   Em todas as requisições administrativas (`/api/admin/*`), inclua o cabeçalho:
   ```typescript
   headers: {
     'Content-Type': 'application/json',
     'Authorization': `Bearer ${localStorage.getItem('gestor_token')}`
   }
   ```
3. **Consumo de Listas Paginadas:**
   Lembre-se de que as listas retornam no envelope `{ sucesso: true, dados: [...] }`. Extraia o array via `data.dados`:
   ```typescript
   const data = await response.json();
   const lista = Array.isArray(data) ? data : (data.dados ?? []);
   ```
