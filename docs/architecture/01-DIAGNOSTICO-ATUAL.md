# Diagnóstico Técnico e Auditoria da Arquitetura Atual — Fala Cidadão

**Data da Auditoria:** 23 de Outubro de 2026  
**Status do Projeto:** Em desenvolvimento (MVP / Protótipo Funcional)  
**Escopo:** Backend (`/backend`), integrações e dependências  
**Responsável Técnico:** Arquiteto de Software Sênior

---

## 1. Visão Geral e Stack Tecnológica Identificada

O backend do projeto **Fala Cidadão** foi construído como uma aplicação Node.js com TypeScript, estruturada no formato de módulo ES (ECMAScript Modules - ESM), exposta via API REST com framework Express e acoplada à plataforma Google Firebase como backend-as-a-service (Firestore e Firebase Authentication).

### 1.1. Inventário de Tecnologias e Versões

A análise do arquivo [`backend/package.json`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/package.json) revelou as seguintes definições:

| Componente | Especificação no Código | Versão / Detalhes | Função no Sistema |
| :--- | :--- | :--- | :--- |
| **Runtime** | Node.js | ESM (`"type": "module"`) | Ambiente de execução |
| **Linguagem** | TypeScript | `^6.0.3` / `tsx ^4.21.0` | Tipagem e compilação |
| **Framework HTTP** | Express | `^5.2.1` | Roteamento e middlewares HTTP |
| **Banco & Auth** | Firebase Admin SDK | `^14.1.0` | Persistência NoSQL (Firestore) e autenticação de tokens |
| **Documentação** | Swagger UI Express / JSDoc | `^5.0.0` / `^6.2.8` | Documentação OpenAPI 3.0 em `/api-docs` |
| **CORS / Env** | cors / dotenv | `^2.8.6` / `^17.4.2` | Políticas de origem e variáveis de ambiente |
| **Testes** | *Ausente* | Nenhuma dependência instalada | Ausência de cobertura automatizada |

---

## 2. Organização Estrutural, Módulos e Camadas

O código-fonte do backend está concentrado em [`backend/src`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src). A estrutura adota uma separação clássica por camadas técnicas (Layers), conforme detalhado a seguir:

```
backend/
├── src/
│   ├── app.ts                         # Configuração do Express, middlewares globais e rotas
│   ├── server.ts                      # Inicialização do servidor HTTP (app.listen)
│   ├── swagger.ts                     # Configuração da especificação OpenAPI
│   ├── config/
│   │   ├── firebase.ts                # Inicialização do Firebase Admin SDK
│   │   └── firebase-key.json          # Arquivo local com credenciais de Service Account
│   ├── controllers/
│   │   ├── adminController.ts         # Perfil, dashboard e alteração de senha
│   │   ├── adminDemandaController.ts  # Listagem e edição de demandas para servidores
│   │   ├── authController.ts          # Autenticação de usuários administrativos
│   │   ├── cidadaoController.ts       # Cadastro e recuperação de cidadãos por CPF
│   │   ├── demandaController.ts       # Criação, consulta e histórico de demandas
│   │   └── postagemController.ts      # Publicação de comunicados da prefeitura
│   ├── middleware/
│   │   ├── authMiddleware.ts          # Validação de Bearer Token JWT e perfil de acesso
│   │   └── errorHandler.ts            # Middleware centralizado de tratamento de erros
│   ├── models/
│   │   ├── adminDemandaModel.ts       # Interface AdminDemanda (projeção sem CPF)
│   │   ├── cidadaoModel.ts            # Interface Cidadao (cpf, uuid, data_criacao)
│   │   ├── demandaModel.ts            # Interface Demanda (protocolo, cpf, status, etc.)
│   │   ├── historicoEntryModel.ts     # Interface HistoricoEntry (auditoria da demanda)
│   │   ├── postagemModel.ts           # Interface Postagem
│   │   └── usuarioAdminModel.ts       # Interface UsuarioAdmin (gestor vs secretaria)
│   ├── repositories/
│   │   ├── adminDemandaRepository.ts  # Queries Firestore para demandas (painel admin)
│   │   ├── cidadaoRepository.ts       # Queries Firestore para cidadãos
│   │   ├── demandaRepository.ts       # Queries Firestore para demandas (área pública)
│   │   └── postagemRepository.ts      # Queries Firestore para postagens
│   ├── services/
│   │   ├── adminDemandaService.ts     # Orquestração de atualização e auditoria de demandas
│   │   ├── cidadaoService.ts          # Validação de dígitos do CPF e lógica de UUID
│   │   ├── demandaService.ts          # Criação e consulta de demandas
│   │   ├── historicoService.ts        # Registro de subcoleção de histórico de alterações
│   │   ├── postagemService.ts         # Encaminhamento de postagens
│   │   ├── protocoloService.ts        # Geração de protocolo sequencial via transação
│   │   └── sugestaoSetorService.ts    # Classificação heurística de setor por Regex
│   └── utils/
│       ├── AppError.ts                # Classe estendida de Error com statusCode HTTP
│       └── logger.ts                  # Wrapper simplificado sobre console.*
├── seed.ts                            # Script de carga inicial de usuário gestor
└── tsconfig.json                      # Configuração do compilador TypeScript
```

---

## 3. Modelo de Dados e Persistência (Firestore)

A aplicação utiliza o **Google Cloud Firestore** (modo NoSQL documental). As coleções identificadas no código são:

### 3.1. Coleções Principais

1. **`demandas`** (Documentos com ID auto-gerado via `add()`):
   - Atributos: `protocolo` (string), `cpf` (string), `descricao` (string), `fotoUrl` (string | null), `latitude` (number | null), `longitude` (number | null), `setor` (string | null), `status` (string: `'Pendente'`, `'Em análise'`, `'Em execução'`, `'Resolvido'`), `data_criacao` (ISO string).
   - Subcoleção **`demandas/{id}/historico`**:
     - Atributos: `data` (ISO string), `acao` (string), `autor` (string: email do servidor).
2. **`cidadaos`** (Documentos indexados pelo `uuid` gerado em runtime):
   - Atributos: `cpf` (string), `uuid` (string), `data_criacao` (ISO string).
3. **`usuarios`** (Documentos indexados pelo `uid` do Firebase Authentication):
   - Atributos: `email` (string), `nome` (string), `setor` (string | null), `tipo` (`'gestor'` | `'secretaria'`).
4. **`postagens`** (Documentos com ID auto-gerado):
   - Atributos: `titulo` (string), `conteudo` (string), `protocolo` (string | null), `data_publicacao` (ISO string), `autor` (string).
5. **`config/sequences/contadores/demandas`**:
   - Atributos: `proximoNumero` (number). Utilizado para gerar o contador sequencial do protocolo.

---

## 4. Análise Detalhada do Ciclo de Vida da Manifestação

O fluxo ponta a ponta de uma manifestação no código atual compreende as seguintes etapas:

```mermaid
sequenceDiagram
    autonumber
    actor C as Cidadão
    participant R as demandaRoutes
    participant Ctrl as demandaController
    participant Svc as demandaService
    participant Prot as protocoloService
    participant IA as sugestaoSetorService (Regex)
    participant Repo as demandaRepository
    participant DB as Firestore (demandas)

    C->>R: POST /api/demandas {cpf, descricao, fotoUrl, lat, lng}
    R->>Ctrl: criarDemanda()
    Ctrl->>Ctrl: validarCPF(cpf)
    Ctrl->>Svc: registrarDemanda(...)
    Svc->>Prot: obterProximoProtocolo()
    Prot->>DB: runTransaction(/config/.../demandas)
    DB-->>Prot: novoNumero
    Prot-->>Svc: Protocolo "2026000001"
    Svc->>IA: sugerirSetor(descricao)
    Note over IA: Avaliação Regex sequencial (15 setores)
    IA-->>Svc: Setor sugerido (ou "Geral")
    Svc->>Repo: salvarDemanda(novaDemanda)
    Repo->>DB: collection('demandas').add(...)
    DB-->>Repo: docRef
    Repo-->>Svc: void
    Svc-->>Ctrl: {protocolo, demanda}
    Ctrl-->>C: 201 Created {sucesso, protocolo, dados}
```

### 4.1. Recebimento e Validação
- **Entrada:** [`POST /api/demandas`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/routes/demandaRoutes.ts#L46).
- **Controlador:** [`demandaController.criarDemanda`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/demandaController.ts#L28).
- **Validação:** Valida CPF com algoritmo módulo 11 em [`cidadaoService.validarCPF`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/cidadaoService.ts#L30). Campos opcionais: `latitude`, `longitude`, `fotoUrl`.

### 4.2. Geração de Protocolo
- **Serviço:** [`protocoloService.obterProximoProtocolo`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/protocoloService.ts#L8).
- **Mecanismo:** Executa uma transação no Firestore (`db.runTransaction`) lendo e incrementando o campo `proximoNumero` em `/config/sequences/contadores/demandas`. Formato gerado: `${ano}${String(novoNumero).padStart(6, '0')}` (ex: `2026000001`).

### 4.3. Classificação Automática Atual
- **Serviço:** [`sugestaoSetorService.sugerirSetor`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/sugestaoSetorService.ts#L2).
- **Mecanismo:** Executa testes sequenciais de Expressões Regulares (`RegExp`) em cadeia `if/else`.
- **Setores Mapeados (15 setores):**
  1. Iluminação Pública
  2. Infraestrutura
  3. Limpeza Urbana
  4. Saneamento
  5. Mobilidade Urbana
  6. Meio Ambiente
  7. Saúde
  8. Educação
  9. Segurança Pública
  10. Defesa Civil
  11. Habitação
  12. Transporte Público
  13. Cultura e Turismo
  14. Esporte e Lazer
  15. Assistência Social
  - *Fallback:* `'Geral'`.
- **Deficiência observada:** O setor sugerido é gravado **diretamente** no atributo `setor` da Demanda. Não há separação conceitual entre setor sugerido e setor confirmado, nem índice de confiança ou metadados de triagem.

### 4.4. Persistência e Acompanhamento
- **Persistência:** [`demandaRepository.salvarDemanda`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/demandaRepository.ts#L4) grava o documento no Firestore com `status: 'Pendente'`.
- **Lacuna de Histórico:** No momento da criação, **nenhuma entrada é criada na subcoleção `historico`**.
- **Acompanhamento:** O cidadão consulta via [`GET /api/demandas/:protocolo?cpf=...`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/demandaController.ts#L60) ou [`GET /api/demandas/:id/historico?cpf=...`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/demandaController.ts#L107). Não há mecanismo de notificação push, e-mail ou webhook.

---

## 5. Autenticação, Autorização e Segurança

### 5.1. Painel Administrativo
- **Proteção:** Aplicada globalmente nas rotas administrativas via [`authMiddleware`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/middleware/authMiddleware.ts).
- **Fluxo do Middleware:**
  1. Extrai o cabeçalho `Authorization: Bearer <token>`.
  2. Executa `auth.verifyIdToken(token)` no Firebase Auth.
  3. Executa query no Firestore: `db.collection('usuarios').where('email', '==', email).limit(1).get()`.
  4. Injeta em `req.user` o perfil (`uid`, `email`, `setor`, `tipo`).
- **Problema de Desempenho:** **Toda e qualquer requisição autenticada realiza uma leitura de rede síncrona no Firestore** para buscar o documento do usuário por e-mail, sem qualquer camada de cache.

### 5.2. Área do Cidadão
- **Ausência de Autenticação Segura:** As rotas do cidadão ([`demandaRoutes.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/routes/demandaRoutes.ts) e [`cidadaoRoutes.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/routes/cidadaoRoutes.ts)) não utilizam tokens nem senhas.
- O controle de acesso baseia-se unicamente no fornecimento do parâmetro de consulta `cpf` ou `uuid`.
- **Vulnerabilidade LGPD Crítica:** Como CPFs são dados que podem ser obtidos por vazamentos públicos de terceiros, qualquer atacante que itere CPFs válidos pode listar todas as demandas, endereços, coordenadas e fotos dos cidadãos cadastrados via `GET /api/demandas/cidadao?cpf=...`.

---

## 6. Matriz de Diagnóstico: Status de Implementação

| Funcionalidade / Mecanismo | Status Real no Código | Evidência / Arquivo |
| :--- | :--- | :--- |
| **Cadastro de Demanda** | Efetivamente Implementado | [`demandaController.criarDemanda`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/demandaController.ts#L28) |
| **Geração de Protocolo Sequencial** | Efetivamente Implementado | [`protocoloService.obterProximoProtocolo`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/protocoloService.ts#L8) |
| **Classificação por Palavras-chave** | Efetivamente Implementado | [`sugestaoSetorService.sugerirSetor`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/sugestaoSetorService.ts#L2) |
| **Consulta Pública por Protocolo** | Efetivamente Implementado | [`demandaController.buscarDemanda`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/demandaController.ts#L60) |
| **Login Administrativo** | Efetivamente Implementado | [`authController.login`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/authController.ts#L5) via Google Identity Toolkit REST API |
| **Filtro de Demandas por Setor (Secretaria)** | Efetivamente Implementado | [`adminDemandaController.listarDemandas`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/adminDemandaController.ts#L18) |
| **Histórico de Auditoria** | Parcialmente Implementado | Registra alterações no update administrativo ([`adminDemandaService.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/adminDemandaService.ts#L20)), mas NÃO registra a criação da demanda |
| **Upload e Armazenamento de Fotos** | Parcialmente Implementado / Inexistente no Backend | Backend aceita apenas string `fotoUrl` em JSON ([`demandaModel.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/models/demandaModel.ts#L5)); não há endpoint de upload multipart, bucket ou validação de arquivo |
| **Notificação ao Cidadão** | Inexistente | Nenhum canal de mensageria (e-mail, SMS, push) implementado |
| **Testes Automatizados** | Inexistente | Sem suites de testes executáveis (pastas `__tests__` foram apagadas; `package.json` sem script de test) |
| **Filas / Processamento Assíncrono** | Inexistente | Todas as operações são 100% síncronas bloqueando o loop de eventos |
| **Contêineres / Docker / CI/CD** | Inexistente | Nenhum `Dockerfile`, `docker-compose.yml` ou pipeline em `.github/workflows` |

---

## 7. Problemas Comprovados (Evidências Concretas)

### 7.1. Defeito Comprovado 1: Falha Fatal de Compilação no Build TypeScript
- **Evidência:** Arquivo [`backend/tsconfig.json`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/tsconfig.json#L14) define `"types": ["node", "jest"]`. O comando oficial de build `npm run build` (`tsc`) falha com:
  ```
  error TS2688: Cannot find type definition file for 'jest'.
  The file is in the program because:
    Entry point of type library 'jest' specified in compilerOptions
  ```
- **Causa Raiz:** O pacote `@types/jest` não está listado nas dependências de desenvolvimento do [`package.json`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/package.json).

### 7.2. Defeito Comprovado 2: Ponto Único de Contenção Concorrente no Gerador de Protocolos
- **Evidência:** [`backend/src/services/protocoloService.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/protocoloService.ts#L15-L22) executa uma transação no Firestore sobre o documento `/config/sequences/contadores/demandas`.
- **Impacto:** O limite arquitetural documentado pelo Google Cloud Firestore para atualizações em um único documento é de aproximadamente 1 gravação por segundo (1 write/sec). Em picos de acesso ou disparos simultâneos de manifestações, as transações colidem, acionando retentativas exponenciais, timeout e perda de requisições (`400/500`).

### 7.3. Defeito Comprovado 3: Inconsistência Transacional no Registro de Histórico
- **Evidência:** Em [`adminDemandaService.atualizarDemandaAdmin`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/adminDemandaService.ts#L18-L28), a demanda é primeiro atualizada no Firestore (`await atualizarDemanda`). Em seguida, chamadas a `registrarHistorico` são disparadas.
- **Impacto:** Em [`historicoService.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/historicoService.ts#L30-L32), blocos `catch` silenciam falhas de gravação com um simples `console.error`. Se a conexão cair após atualizar a demanda, o histórico não é salvo, corrompendo a rastreabilidade administrativa e pública sem que o cliente HTTP seja informado da anomalia.

### 7.4. Defeito Comprovado 4: Query O(N) Inviável no Dashboard Administrativo
- **Evidência:** [`adminController.dashboard`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/adminController.ts#L14-L24):
  ```typescript
  const snapshot = await query.get();
  snapshot.forEach(doc => {
      total++;
      const status = doc.data().status;
      if (status === 'Pendente') pendentes++;
      // ...
  });
  ```
- **Impacto:** Para calcular 5 contadores, o servidor faz o download de **todos os documentos completos de todas as demandas do município** para a memória RAM do processo Node.js e itera documento por documento. Em uma base de 50.000 demandas, isso representa a transferência de centenas de megabytes de rede, consumo extremo de memória RAM e cobrança de 50.000 leituras no Firestore a cada refresh de tela.

### 7.5. Defeito Comprovado 5: Dependência Oculta de Variável Não Documentada
- **Evidência:** [`authController.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/authController.ts#L12) e [`adminController.ts`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/adminController.ts#L62) utilizam `process.env.FIREBASE_API_KEY`.
- No entanto, o arquivo de referência [`backend/.env.example`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/.env.example) contém apenas:
  ```env
  PORT=3000
  FIREBASE_PROJECT_ID=""
  FIREBASE_PRIVATE_KEY=""
  FIREBASE_CLIENT_EMAIL=""
  ```
- Um novo desenvolvedor ou ambiente de homologação implantado a partir do `.env.example` falhará silenciosamente no login com erro 500: `"Configuração da API Key não encontrada."`.

---

## 8. Riscos Potenciais a Validar

1. **Vazamento de Credenciais de Serviço:** O arquivo [`backend/src/config/firebase-key.json`](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/config/firebase-key.json) existe fisicamente no diretório de desenvolvimento. Embora ignorado no `.gitignore`, sua presença dentro da árvore de código fonte expõe o projeto ao risco de inclusão involuntária em commits futuros.
2. **Exposição de Dados por Consulta Irrestrita de CPF:** A ausência de autenticação com segundo fator (OTP via SMS/e-mail ou Gov.br) na área do cidadão permite coleta automatizada de dados pessoais (scraping) de reclamações cidadãs.
3. **Ausência de Rate Limiting:** A API não possui middleware de controle de vazão (ex: `express-rate-limit`), tornando o gerador de protocolos e os endpoints de autenticação suscetíveis a ataques de negação de serviço e força bruta.
4. **Acoplamento Severo ao Firebase:** A lógica de persistência e autenticação está distribuída de forma fortemente vinculada às APIs do Google Cloud, elevando o custo de uma eventual migração para banco relacional open source.
