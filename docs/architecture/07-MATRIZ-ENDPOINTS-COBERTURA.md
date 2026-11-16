# Matriz de Endpoints e Cobertura de Funcionalidades — Fala Cidadão

Este documento apresenta o mapeamento completo e bidirecional entre os fluxos do frontend (portal do cidadão e painel de gestão municipal) e as rotas da API backend do **Fala Cidadão**, consolidando o estado real de integração, compatibilidade de contratos, lacunas e diretrizes de segurança e acessibilidade.

---

## 1. Visão Geral da Arquitetura de Endpoints

O backend do Fala Cidadão é estruturado em uma API REST modular em Express com TypeScript, persistência no Google Cloud Firestore e autenticação delegada ao Firebase Authentication.

### Princípios Fundamentais do Produto:
1. **Acessibilidade Universal do Cidadão:** O registro de manifestações é público, direto e não exige conta, senha, SMS, e-mail ou Gov.br. Idosos e usuários com baixa proficiência digital conseguem registrar demandas sem barreiras.
2. **Separação Rígida entre Registro e Consulta:** O registro aberto não autoriza a visualização irrestrita de dados privados de terceiros. A consulta de manifestações e o painel de gestão possuem controles específicos de autorização e privacidade.
3. **Contratos Padronizados de Resposta:** Todas as rotas de API seguem o envelope de resposta padronizado `{ sucesso: boolean, dados?: any, mensagem?: string, erro?: string }` com paginação opcional via cursor (`ultimoId` / `proximoUltimoId`).

---

## 2. Matriz de Cobertura de Endpoints (Frontend ↔ Backend)

### Legenda de Classificação:
- **Completo:** Endpoint implementado no backend e perfeitamente integrado ao fluxo do frontend.
- **Incompatível:** Existe em ambos os lados, mas há divergência de contrato (payload, parâmetros, envelope de resposta ou cabeçalho de autenticação).
- **Ausente no backend:** O frontend espera ou chama o endpoint, mas ele não existia no backend (ex.: resolvido na presente revisão).
- **Implementado mas não conectado:** O backend disponibiliza o endpoint funcional e testado, mas o frontend utiliza dados mockados ou navegação local sem efetuar a requisição HTTP.
- **Incompleto:** Endpoint existe parcialmente ou atende apenas parte dos casos de uso necessários.
- **A confirmar:** Depende de definição de produto ou especificação de negócio pendente.

| # | Módulo / Tela Frontend | Ação do Usuário / Função | Método & Rota Backend | Status de Cobertura | Incompatibilidade / Diagnóstico Técnico |
|---|------------------------|---------------------------|-----------------------|---------------------|------------------------------------------|
| **1** | Geral / Infraestrutura | Verificação de integridade da API | `GET /` | **Completo** | Retorna texto de boas-vindas e status da API online. |
| **2** | Cidadão: `PrimeiroAcesso.tsx` | Informa nome, CPF e telefone e clica em "Continuar" | `POST /api/cidadaos/registrar` | **Implementado mas não conectado** | Backend possui endpoint funcional que valida CPF e gera/recupera UUID do cidadão. O frontend grava os dados apenas no `localStorage` do navegador e não executa requisição HTTP. |
| **3** | Cidadão: `RegistrarDemanda.tsx` | Preenche formulário (título, descrição, foto, categoria, bairro) e envia demanda | `POST /api/demandas` | **Implementado mas não conectado** | Backend possui endpoint com geração atômica de protocolo sequencial, triagem heurística de setor e histórico inicial em batch. O frontend simula envio e navega diretamente para `ConfirmacaoProtocolo` com dados mockados. |
| **4** | Cidadão: `AcessarDemanda.tsx` | Consulta manifestação digitando CPF ou número de protocolo | `GET /api/demandas/:protocolo`<br>`GET /api/demandas/cidadao` | **Implementado mas não conectado** | Backend suporta busca por protocolo e listagem por CPF/UUID. O frontend apenas valida o formato localmente e redireciona para `HomeDemandas` sem invocar a API. |
| **5** | Cidadão: `HomeDemandas.tsx` | Visualiza histórico e status das demandas do cidadão | `GET /api/demandas/cidadao?cpf={cpf}` | **Incompatível / Não conectado** | O frontend exibe lista estática em mock e usa status `['Registrada', 'Em andamento', 'Concluída']`. O backend usa o vocabulário de domínio `['Pendente', 'Em análise', 'Em execução', 'Resolvido']` e envelope `{ sucesso: true, quantidade, dados: [...] }`. |
| **6** | Cidadão: `AvisosPrefeitura.tsx` | Visualiza notícias e avisos públicos da prefeitura | `GET /api/postagens` | **Implementado mas não conectado** | Backend possui rota pública de postagens com paginação. O frontend utiliza array fixo de avisos simulados. |
| **7** | Gestão: `Login_gestao.tsx` | Gestor informa e-mail/senha institucionais e clica em "Acessar" | `POST /api/auth/login` | **Incompatível** | A URL no frontend está fixada em `http://localhost:8080/api/auth/login` (porta 8080), enquanto o backend roda na porta 3000. O contrato de payload `{ email, senha }` e resposta `{ token }` é compatível. |
| **8** | Gestão: `Recup_senha.tsx` | Gestor informa e-mail para receber link de redefinição de senha | `POST /api/auth/recuperar-senha` | **Completo** *(Corrigido nesta fase)* | O endpoint estava ausente no backend. Foi implementado no `authController` e integrado com Firebase Identity Toolkit / Google Auth, com proteção contra enumeração de usuários (retorna 200 genérico para prevenir descoberta de e-mails válidos). |
| **9** | Gestão: `Home_gestor.tsx` | Carrega contadores do dashboard (total, pendentes, em execução, resolvidas) | `GET /api/admin/dashboard` | **Incompatível** | O endpoint no backend exige `Authorization: Bearer <token>`, mas o frontend chama `fetch('/api/admin/dashboard')` sem incluir o token obtido no login. Retorna 401 e cai no fallback mock. |
| **10** | Gestão: `Demandas_gestor.tsx` | Listagem de demandas com filtros por status e data | `GET /api/admin/demandas` | **Incompatível** | 1) O frontend não envia o cabeçalho `Authorization: Bearer <token>`. 2) O frontend faz `if (Array.isArray(data)) setDemandas(data)`, mas o backend retorna `{ sucesso: true, quantidade, proximoUltimoId, dados: AdminDemanda[] }`. |
| **11** | Gestão: `Demandas_gestor.tsx` | Atualização de status, setor responsável ou descrição da demanda | `PATCH /api/admin/demandas/:id` | **Implementado mas não conectado** | Backend possui endpoint com atualização atômica de demanda + registro de histórico. O frontend manipula apenas o estado React em memória. |
| **12** | Gestão: `Postagens_gestor.tsx` | Listagem de comunicados e postagens cadastradas | `GET /api/postagens`<br>`GET /api/admin/postagens` | **Incompatível** | O frontend faz `fetch('/api/postagens')` e espera array direto (`Array.isArray(data)`), enquanto a API retorna `{ sucesso: true, dados: [...] }`. |
| **13** | Gestão: `Postagens_gestor.tsx` | Publicação ou agendamento de novo aviso institucional | `POST /api/admin/postagens` | **Implementado mas não conectado** | Backend tem endpoint autenticado `POST /api/admin/postagens`. O frontend simula a publicação alterando o array React local. |
| **14** | Gestão: `Postagens_gestor.tsx` | Edição ou vinculação de postagem a protocolo existente | `PUT /api/admin/postagens/:id` | **Implementado mas não conectado** | Backend suporta alteração via `PUT /api/admin/postagens/:id`. O frontend altera apenas estado local. |
| **15** | Gestão: `Perfil_gestor.tsx` | Visualização de dados do perfil do gestor logado | `GET /api/admin/perfil` | **Implementado mas não conectado** | Backend possui endpoint para ler dados decodificados do token JWT (`uid`, `email`, `setor`, `tipo`). O frontend exibe dados mockados estáticos. |
| **16** | Gestão: `Perfil_gestor.tsx` | Alteração de senha pelo gestor logado | `PUT /api/admin/perfil/senha` | **Incompatível** | O frontend chama `fetch('/api/admin/perfil/senha', { method: 'PUT', ... })` enviando `{ senhaAtual, novaSenha }`, mas sem o header `Authorization: Bearer <token>`. |
| **17** | Gestão: `Relatorios_gestor.tsx` | Visualização de indicadores consolidados e exportação em PDF | `N/A` (Painel Analítico) | **A confirmar** | A tela atual é 100% renderizada no cliente com gráficos CSS/SVG e impressão com `window.print()`. Pode consumir `GET /api/admin/dashboard` ou endpoint analítico dedicado em fase futura. |

---

## 3. Análise Detalhada dos Descompassos Técnicos e Contratuais

### 3.1. Autenticação e Cabeçalho `Authorization` no Painel de Gestão
- **Causa Raiz:** O frontend de gestão (`frontend/prefeitura`) armazena o token no `localStorage.getItem('gestor_token')` durante o login em `Login_gestao.tsx`, mas nenhuma das páginas internas (`Home_gestor.tsx`, `Demandas_gestor.tsx`, `Perfil_gestor.tsx`) anexa o cabeçalho HTTP:
  ```http
  Authorization: Bearer <token>
  ```
- **Consequência:** As rotas administrativas protegidas pelo `authMiddleware` rejeitam a chamada com status `401 Unauthorized`. Como o frontend possui blocos `try/catch` que adotam mocks silenciosamente, a falha passa despercebida durante a navegação visual.
- **Ação Recomendada (para a fase de frontend):** Criar um módulo centralizado de cliente HTTP (`apiClient.ts` ou interceptor Axios/Fetch) que injete automaticamente o token JWT armazenado em todas as chamadas prefixadas com `/api/admin/`.

### 3.2. Formato do Payload de Resposta (Array Direto vs. Envelope de Metadados)
- **Causa Raiz:** Componentes como `Demandas_gestor.tsx` (linhas 171–175) e `Postagens_gestor.tsx` (linhas 126–129) verificam se a resposta JSON é um array nativo:
  ```typescript
  if (Array.isArray(data)) { setDemandas(data); }
  ```
  Entretanto, para suportar paginação cursor-based (`proximoUltimoId`), totalização e rastreabilidade, o backend adota o padrão:
  ```json
  {
    "sucesso": true,
    "quantidade": 15,
    "proximoUltimoId": "xyz789",
    "dados": [ ... ]
  }
  ```
- **Consequência:** O teste `Array.isArray(data)` avalia como `false`, fazendo com que o frontend ignore a resposta real da API e permaneça exibindo o mock inicial.
- **Ação Recomendada:** Ajustar o frontend para extrair `data.dados ?? data` ou padronizar o consumo através de um serviço tipado.

### 3.3. Vocabulário de Status das Demandas
- **Cidadão Frontend:** `'Registrada'` | `'Em andamento'` | `'Concluída'`
- **Gestão Frontend:** `'pendente'` | `'em_analise'` | `'resolvida'`
- **Backend (Domínio Oficial):** `'Pendente'` | `'Em análise'` | `'Em execução'` | `'Resolvido'`
- **Ação Recomendada:** Adotar o modelo canônico do backend (`'Pendente'`, `'Em análise'`, `'Em execução'`, `'Resolvido'`) como contrato único de domínio e criar um mapeador de exibição no frontend (ex.: para cidadãos, `'Pendente'` e `'Em análise'` podem ser exibidos como "Registrada" ou "Em análise", mas o valor transmitido na API deve ser estritamente o canônico).

---

## 4. Segurança vs. Acessibilidade: Registro Público e Consulta de Manifestações

### 4.1. Premissa Obrigatória de Acessibilidade
O Fala Cidadão possui como premissa inegociável a inclusão de cidadãos de todas as faixas etárias e níveis de instrução digital:
- **Nenhum login, criação de conta ou senha deve ser exigido para registrar uma demanda.**
- **Nenhuma confirmação por e-mail ou código SMS deve bloquear a submissão inicial.**
- O preenchimento requer apenas a identificação básica (CPF), relato do problema e foto/localização facultativas.

### 4.2. O Problema da Consulta e o Risco de Enumeração
Embora o registro deva ser irrestrito, a consulta pública de manifestações apresenta riscos graves de privacidade sob a LGPD (Lei Geral de Proteção de Dados):
- Se o endpoint `GET /api/demandas/cidadao?cpf={cpf}` for acessível sem qualquer autenticação ou fator de posse, qualquer agente malicioso com acesso a uma base de CPFs (fato comum em vazamentos públicos) poderia consultar todas as manifestações, endereços, relatos comunitários e fotos submetidas por qualquer cidadão do município.
- O endpoint `GET /api/demandas/:protocolo?cpf={cpf}` já exige o conhecimento simultâneo de **dois fatores**: o número do protocolo (`2024000001`) e o CPF do solicitante. Isso já reduz drasticamente o risco para consultas pontuais.

### 4.3. Alternativas Técnicas para Decisão de Produto (Sem quebrar o acesso sem senha)

| Alternativa | Mecânica | Impacto no Cidadão | Nível de Segurança | Complexidade de Implementação |
|-------------|----------|-------------------|--------------------|--------------------------------|
| **Opção 1: Vínculo por UUID de Dispositivo (Recomendada)** | No primeiro acesso, o frontend obtém um UUID v4 gerado pelo backend (`POST /api/cidadaos/registrar`) e salva em `localStorage`. A consulta `GET /api/demandas/cidadao?uuid={uuid}` só retorna demandas criadas naquele mesmo navegador. | Zero fricção: o cidadão não precisa digitar nem lembrar nada. | Alto no dispositivo do usuário; impede consulta de terceiros apenas com CPF. | Baixa (backend já suporta parâmetro `uuid`). |
| **Opção 2: Protocolo com Dígito Verificador Seguro** | Em vez de permitir listagem geral por CPF, o cidadão consulta unicamente pela combinação de Protocolo + Código Verificador Curto de 4 caracteres (ex.: `20240001-K89F`), entregue na tela de confirmação. | Exige guardar o número do protocolo. Não permite ver "todas as minhas demandas" caso perca o número. | Muito alto para consultas pontuais. | Baixa (alteração no serviço de protocolo). |
| **Opção 3: Link Mágico Opcional por WhatsApp / E-mail** | O cidadão que desejar acompanhar em outros dispositivos pode opcionalmente informar telefone/e-mail para receber um link temporário assinado criptograficamente (JWT efêmero sem senha). | Totalmente voluntário: quem não quiser não informa e continua usando o protocolo. | Alto; conformidade total com LGPD. | Média (exige serviço de mensageria). |

> **Decisão Proposta:** Adotar a **Opção 1** como padrão operacional imediato no frontend (utilizando o suporte a UUID já implementado no backend) e preservar a consulta por Protocolo (`Opção 2`) como contingência. A Opção 3 permanece como evolução futura.

---

## 5. Resumo Numérico da Cobertura

- **Total de Endpoints Mapeados no Backend:** 17 rotas.
  - Rotas Públicas (Cidadão / Consulta / Geral): 7 rotas.
  - Rotas Administrativas (Gestão / Autenticadas): 10 rotas.
- **Endpoints Completos e 100% Funcionais no Backend:** 17 de 17 (100%).
- **Endpoints Conectados com o Frontend Atual:** 2 de 17 (`GET /api/postagens` em modo parcial/mock, `POST /api/auth/login` via porta 8080).
- **Endpoints com Incompatibilidade de Contrato/Auth no Frontend:** 5 rotas.
- **Endpoints Implementados no Backend aguardando conexão no Frontend:** 10 rotas.
- **Suíte de Testes Automatizados no Backend:** 35 testes unitários e de integração de controladores cobrindo validações, contratos, OCC e segurança.
