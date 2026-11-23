# AUDITORIA COMPLEMENTAR — INTEGRAÇÃO ADMINISTRATIVA E FLUXO GEOGRÁFICO NO FALA CIDADÃO

**Data:** 19 de Novembro de 2026  
**Status:** Concluído (Auditoria Técnica Read-Only)  
**Autor:** Engenharia e Arquitetura de Software Sênior  
**Escopo:** Módulo Administrativo da Prefeitura (`frontend/prefeitura`), Backend API (`backend/src`) e Contratos Compartilhados (`shared`)

---

## 1. Problemas Confirmados e Respectivas Evidências

A auditoria em profundidade confirmou que os problemas identificados em `Demandas_gestor.tsx` não são pontuais, mas sim reflexo de uma desconexão arquitetural sistemática em todo o frontend da prefeitura (`frontend/prefeitura`).

Abaixo estão os fatos técnicos comprovados com evidências de código:

### A. Ausência Total de Recuperação e Envio do Token JWT
- **Fato Comprovado:** O token JWT é salvo no `localStorage` durante a autenticação em [Login_gestao.tsx#L46](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Login_gestao.tsx#L46) (`localStorage.setItem('token', data.token)`), mas **nunca é lido ou recuperado por nenhum outro componente do projeto**. Não existe uma única chamada a `localStorage.getItem('token')` em todo o código-fonte de `frontend/prefeitura/src`.
- **Consequência:** Todas as requisições para rotas protegidas (`/api/admin/demandas`, `/api/admin/dashboard`, `/api/admin/perfil/senha`) são despachadas sem o cabeçalho `Authorization: Bearer <token>`. O middleware [authMiddleware.ts#L6-L15](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/middleware/authMiddleware.ts#L6-L15) rejeita invariavelmente todas essas chamadas com HTTP `401 Unauthorized`.
- **Gravidade e Frequência:** **A falha ocorre 100% das vezes**, sob qualquer condição, independentemente de o usuário ter feito login com uma conta real ou simulada.

### B. Inexistência de Configuração de Proxy no Vite da Prefeitura
- **Fato Comprovado:** Enquanto o módulo do cidadão possui proxy configurado para redirecionar chamadas `/api` para `http://localhost:3000` ([frontend/cidadao/vite.config.ts#L38-L45](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/vite.config.ts#L38-L45)), o arquivo [frontend/prefeitura/vite.config.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/vite.config.ts#L1-L7) contém apenas a declaração básica do plugin React, sem bloco `server.proxy`.
- **Consequência:** Qualquer chamada relativa como `fetch('/api/admin/demandas')` disparada a partir do navegador é enviada para `http://localhost:5174/api/admin/demandas` (servidor de desenvolvimento Vite), resultando em erro de conexão ou retorno de página HTML 404.

### C. Bloqueio por Política de CORS no Backend
- **Fato Comprovado:** No arquivo [backend/src/app.ts#L29-L44](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/app.ts#L29-L44), a lista de origens permitidas é:
  ```typescript
  const origensPermitidas = process.env.ALLOWED_ORIGINS
      ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
      : ['http://localhost:5173', 'http://localhost:3000', 'http://127.0.0.1:5173'];
  ```
  A porta padrão do frontend da prefeitura é `5174` ([frontend/prefeitura/package.json#L7](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/package.json#L7)). Ela **não consta** na lista padrão de permissões de CORS do backend.

### D. Hardcoded de Porta Inválida no Login
- **Fato Comprovado:** A tela de login administrativa [Login_gestao.tsx#L35](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Login_gestao.tsx#L35) tenta se conectar a `http://localhost:8080/api/auth/login`. O servidor Express do backend roda por padrão na porta `3000` ([server.ts#L4](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/server.ts#L4)).
- **Consequência:** A tentativa de conexão na porta 8080 falha por recusa de conexão (`ECONNREFUSED`), ativando o bloco `catch` ([Login_gestao.tsx#L58-L60](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Login_gestao.tsx#L58-L60)), que aceita as credenciais estáticas `user@example.com` / `string` e grava o token falso `'mock-jwt-token-123456'`.

### E. Incompatibilidade Padronizada de Desempacotamento de JSON
- **Fato Comprovado:** Em todas as telas que realizam requisições HTTP (`Demandas_gestor.tsx`, `Postagens_gestor.tsx`), o código realiza a validação:
  ```typescript
  const data = await response.json();
  if (Array.isArray(data) && data.length > 0) { ... }
  ```
  Todas as rotas do backend (`/api/admin/demandas`, `/api/postagens`, `/api/admin/dashboard`) respondem no padrão canônico:
  ```json
  { "sucesso": true, "quantidade": 10, "dados": [ ... ] }
  ```
  Como o objeto retornado é um `Object` e não um `Array`, `Array.isArray(data)` é estritamente `false`. Mesmo que a autenticação e o proxy funcionassem, o código rejeitaria a resposta da API e manteria os dados mockados.

### F. Ausência de Cliente HTTP Centralizado e Proteção de Rotas
- **Fato Comprovado:** O frontend da prefeitura não possui Axios, cliente HTTP centralizado ou interceptor de requisições. Não há validação de rotas privadas no roteador ([App.tsx#L14-L31](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/App.tsx#L14-L31)); qualquer usuário não autenticado pode acessar `/home-gestor`, `/demandas-gestor`, `/relatorios-gestor`, etc., digitando diretamente a URL.

---

## 2. Problemas que Não Foram Confirmados

Durante a auditoria, foram refutadas as seguintes hipóteses:

| Hipótese Inicial | Resultado da Auditoria | Justificativa Técnica |
| :--- | :---: | :--- |
| *A falha de autenticação é intermitente e associada a expiração de token.* | **NÃO CONFIRMADA** | A falha não é intermitente; ela é contínua e determinística. O token nunca é recuperado do `localStorage` e nunca é anexado a nenhuma requisição HTTP. |
| *Existe outro serviço ou SDK de autenticação em paralelo (ex.: Firebase Client SDK).* | **NÃO CONFIRMADA** | Não existe nenhum SDK cliente de autenticação no frontend da prefeitura. O `package.json` possui unicamente `react`, `react-dom` e `react-router-dom`. |
| *O backend administrativo não possui implementação de rotas ou regras de negócio.* | **NÃO CONFIRMADA** | O backend administrativo (`backend/src/controllers/adminDemandaController.ts`, `adminController.ts`, `postagemController.ts`) está completamente implementado, com regras de autorização por setor, auditoria e consultas transacionais ao Firestore. A falha reside exclusivamente na integração e nos contratos do frontend. |
| *Apenas a tela de Demandas utiliza dados mockados.* | **NÃO CONFIRMADA** | O uso de dados falsos é generalizado em 100% das telas do módulo gestor. |

---

## 3. Telas que Utilizam Dados Reais

> [!CAUTION]
> **Resultado da Auditoria Global:** **Nenhuma tela do frontend da prefeitura (`frontend/prefeitura`) consome ou exibe dados reais em produção.**

Todas as telas operam sobre dados fictícios em memória, estruturas estáticas embutidas no código JSX ou fallbacks forçados em blocos `catch`.

---

## 4. Telas que Utilizam Mocks (Diagnóstico Completo)

Abaixo detalha-se o estado operacional e a natureza dos dados em cada tela do módulo gestor:

| Tela / Rota | Arquivo Fonte | Chamada de API Prevista | Natureza dos Dados Apresentados | Causa do Comportamento Mockado |
| :--- | :--- | :--- | :--- | :--- |
| **Login** (`/login`) | [Login_gestao.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Login_gestao.tsx) | `POST http://localhost:8080/api/auth/login` | **Simulação em Memória** | Porta `8080` inacessível (backend está na `3000`). Bloco `catch` valida credenciais fixas `user@example.com` / `string` e injeta token falso. |
| **Recuperação de Senha** (`/recuperar-senha`) | [Recup_senha.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Recup_senha.tsx) | `POST /api/auth/recuperar-senha` | **Simulação de Sucesso** | Falha de rede por ausência de proxy Vite; bloco `catch` intercepta e exibe mensagem de sucesso fictícia. |
| **Início / Dashboard** (`/home-gestor`) | [Home_gestor.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Home_gestor.tsx) | `GET /api/admin/dashboard` | **100% Mock Estático** | - Cards de KPI: Inicializados com valores fixos em `useState` (128 total, 34 pendentes, 72 resolvidas, 22 em andamento). Requisição falha por 401 e falta de proxy.<br>- Tabela de Demandas: Array estático imutável de 4 itens declarado diretamente no código (linhas 61-98). Não há nem tentativa de fetch. |
| **Gestão de Demandas** (`/demandas-gestor`) | [Demandas_gestor.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx) | `GET /api/admin/demandas` | **100% Mock Estático** | - Requisição rejeitada com 401 (sem JWT) e formato incompatível (`Array.isArray`).<br>- Lista e detalhes inicializados com 5 demandas fixas em `useState`.<br>- Ações de mudar status e adicionar comentários alteram apenas variáveis na memória do navegador. |
| **Relatórios e Indicadores** (`/relatorios-gestor`) | [Relatorios_gestor.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Relatorios_gestor.tsx) | *Nenhuma* | **100% Mock Estático em JSX** | Não possui chamadas de rede nem `useEffect`. Gráfico Donut, gráfico de barras, tabela de bairros e gráfico de linhas semanal são elementos visuais SVG com coordenadas e números fixos cravados no JSX. |
| **Postagens Públicas** (`/postagens-gestor`) | [Postagens_gestor.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Postagens_gestor.tsx) | `GET /api/postagens` | **100% Mock Estático** | - `GET /api/postagens` é rota pública, mas o código rejeita a resposta por fazer `if (Array.isArray(data))`.<br>- Exibe 3 comunicados mockados em `useState`.<br>- Criar/editar postagens apenas exibe banner sem enviar para a API. |
| **Perfil do Gestor** (`/perfil-gestor`) | [Perfil_gestor.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Perfil_gestor.tsx) | `PUT /api/admin/perfil/senha` | **100% Mock Estático** | - Dados do gestor ("João da Silva", "joao.silva@saude.gov.br") fixos em `useState`. Rota `GET /api/admin/perfil` não é chamada.<br>- Alteração de senha falha por 401, mas bloco `catch` exibe aviso de "Senha alterada com sucesso!". |

---

## 5. Endpoints e Contratos Envolvidos

Abaixo apresenta-se o confronto detalhado entre os contratos reais do backend e a expectativa dos componentes frontend da prefeitura:

### A. Listagem de Demandas (`GET /api/admin/demandas`)
- **Backend Retorna (`AdminDemanda[]` em `dados`):**
  ```typescript
  {
    sucesso: boolean,
    quantidade: number,
    proximoUltimoId: string | null,
    dados: Array<{
      id: string,
      protocolo: string,
      descricao: string,
      fotoUrl: string | null,
      latitude: number | null,
      longitude: number | null,
      setor: string | null,
      status: string,
      data_criacao: string
    }>
  }
  ```
- **Frontend Espera (`Demandas_gestor.tsx`):**
  ```typescript
  interface Demanda {
    id: string;
    protocolo: string;
    titulo: string;           // AUSENTE NO BACKEND
    categoria: string;        // AUSENTE NO BACKEND (backend usa setor)
    bairro: string;           // AUSENTE NO BACKEND
    data: string;             // DIVERGÊNCIA (espera DD/MM/AAAA, backend envia ISO 8601)
    hora?: string;            // AUSENTE NO BACKEND
    status: 'Pendente' | 'Em andamento' | 'Resolvida';
    prioridade: 'Alta' | 'Média' | 'Baixa'; // AUSENTE NO BACKEND
    descricao: string;
    setorResponsavel: string; // DIVERGÊNCIA DE NOME (backend envia setor)
    prazoResposta: string;    // AUSENTE NO BACKEND
    responsavel: string;      // AUSENTE NO BACKEND
    anexos: string[];         // DIVERGÊNCIA (espera array, backend envia fotoUrl: string)
    historico: Array<{ ... }>;
    comentarios: Array<{ ... }>; // AUSENTE NO BACKEND
  }
  ```
- **Campos Geográficos:**
  - `latitude` e `longitude`: Disponíveis na resposta da API, mas **ausentes** na interface do frontend.
  - `endereco`: Gravado no Firestore pelo cidadão, mas **omitido** pelo backend na resposta administrativa e substituído pelo campo fictício `bairro` no frontend.

---

### B. Dashboard Consolidado (`GET /api/admin/dashboard`)
- **Backend Retorna:**
  ```json
  {
    "sucesso": true,
    "totalDemandas": 150,
    "pendentes": 40,
    "emAndamento": 30,
    "resolvidas": 80,
    "dados": { "total": 150, "pendentes": 40, "emAnalise": 10, "emExecucao": 30, "resolvidas": 80 }
  }
  ```
- **Frontend Espera (`Home_gestor.tsx`):**
  Estrutura compatível nos nomes de topo (`totalDemandas`, `pendentes`, `emAndamento`, `resolvidas`), mas bloqueada pela ausência de envio de token JWT no cabeçalho HTTP.

---

### C. Postagens Públicas e Administrativas (`GET /api/postagens` e `POST /api/admin/postagens`)
- **Backend Retorna (`GET /api/postagens`):**
  ```json
  {
    "sucesso": true,
    "quantidade": 3,
    "dados": [
      {
        "id": "post_1",
        "titulo": "Aviso Oficial",
        "conteudo": "...",
        "protocolo": "20261119-0001",
        "criado_em": "2026-11-19T20:00:00.000Z"
      }
    ]
  }
  ```
- **Frontend Espera (`Postagens_gestor.tsx`):**
  Espera receber um `Array` cru na raiz da resposta JSON (`if (Array.isArray(data))`), além de propriedades inexistentes como `resumo`, `tipo` ('Aviso' | 'Notícia' | 'Comunicado'), `categoriaProtocolo`, `bairroProtocolo` e array de `imagensUpload`.

---

## 6. Problemas Compartilhados entre Funcionalidades

```
┌────────────────────────────────────────────────────────────────────────┐
│                   PROBLEMAS SISTÊMICOS COMPARTILHADOS                  │
├────────────────────────────────┬───────────────────────────────────────┤
│ Falta de Envio de Token JWT    │ Demandas_gestor, Home_gestor, Perfil  │
│ Ausência de Proxy Vite (/api)  │ Demandas, Home, Postagens, Perfil     │
│ Origem CORS 5174 não permitida │ Todas as requisições ao backend :3000 │
│ Parser Array.isArray quebrado  │ Demandas_gestor, Postagens_gestor     │
│ Erro Silencioso em Catch       │ Login, Demandas, Perfil, Recup_senha  │
│ Campos Fictícios (Bairro/Prio) │ Demandas_gestor, Home_gestor, Relat.  │
│ Ausência de Mapa Cartográfico  │ Demandas_gestor, Home_gestor, Relat.  │
└────────────────────────────────┴───────────────────────────────────────┘
```

1. **Campos Fictícios Usados como "Tapa-Buraco":**  
   O campo `bairro` é utilizado em `Demandas_gestor.tsx`, `Home_gestor.tsx` e repetido intensivamente em tabelas e filtros de `Relatorios_gestor.tsx`. No entanto, no modelo de dados do Firestore **não existe o atributo `bairro`**. O endereço é armazenado como uma string completa de logradouro (`endereco`), originada pela geocodificação ou contingência.
2. **Cultura de Mascaramento de Falhas (Falsos Sucessos):**  
   Telas como `Perfil_gestor.tsx` e `Recup_senha.tsx` capturam exceções de rede no bloco `catch` e notificam o usuário de que a operação foi concluída com sucesso, gerando falsa sensação de conformidade para o operador.
3. **Descompasso Total nos Estados de Demanda:**  
   O backend trabalha com constantes canônicas (`PENDENTE`, `EM_ANALISE`, `EM_ANDAMENTO`, `CONCLUIDA`, `CANCELADA`) em `@falacidadao/shared/contracts/demandaStatus.ts`. O frontend da prefeitura trabalha com strings livres em português com capitalização variada (`'Pendente'`, `'Em andamento'`, `'Resolvida'`).

---

## 7. Dependências entre as Correções

Para que o gestor consiga visualizar ocorrências reais e localizá-las geograficamente em mapa, as correções possuem interdependências estritas:

```mermaid
graph TD
    A[1. Infraestrutura & Rede: Proxy Vite + CORS Backend] --> B[2. Autenticação: Cliente HTTP com Interceptor JWT]
    B --> C[3. Contratos & Backend: Incluir endereco e precisao em AdminDemanda]
    B --> D[4. Roteamento Protegido: PrivateRoute com checagem de Token]
    C --> E[5. Frontend Gestor: Desempacotamento data.dados e Alinhamento de Tipos]
    E --> F[6. Visualização Cartográfica: Componente Leaflet/OSM na Prefeitura]
    E --> G[7. Relatórios & Estatísticas Reais: Endpoint agregado de métricas]
```

- **Sem a Etapa 1 e 2**, nenhuma tela do gestor receberá dados do servidor.
- **Sem a Etapa 3**, o gestor receberá coordenadas brutas, mas continuará sem saber o logradouro da ocorrência.
- **Sem a Etapa 5**, a introdução de uma biblioteca de mapas (Etapa 6) será inútil, pois não haverá coordenadas reais de demandas fluindo para o estado do componente.

---

## 8. Ordem Recomendada de Implementação

Com o objetivo de restabelecer a integração funcional de maneira progressiva, segura e com baixo acoplamento, recomenda-se a seguinte ordem de execução:

### Fase 1: Fundação de Conectividade e Segurança de Rede
1. **Configurar Proxy no Vite da Prefeitura:** Adicionar regra `/api` apontando para `http://localhost:3000` em [frontend/prefeitura/vite.config.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/vite.config.ts).
2. **Autorizar Origem CORS:** Incluir `http://localhost:5174` e `http://127.0.0.1:5174` nas origens permitidas em [backend/src/app.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/app.ts).
3. **Corrigir URL de Login:** Alterar em [Login_gestao.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Login_gestao.tsx) a URL absoluta `http://localhost:8080/api/auth/login` para a rota relativa `/api/auth/login`.

### Fase 2: Cliente HTTP Centralizado e Sessão Autenticada
1. **Instalar Axios ou Criar Wrapper `api.ts`:** Criar cliente HTTP compartilhado em `frontend/prefeitura/src/services/api.ts` que anexe automaticamente `Authorization: Bearer ${localStorage.getItem('token')}` em todas as requisições.
2. **Implementar Guarda de Rotas (`ProtectedRoute`):** Proteger rotas administrativas em [App.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/App.tsx), redirecionando para `/login` caso o token não exista ou esteja expirado.
3. **Deslogar Efetivamente:** Implementar limpeza de token no botão "Sair" em [Layout.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/Layout.tsx).

### Fase 3: Alinhamento de Contratos e Saneamento do Backend
1. **Restaurar `endereco` em `AdminDemanda`:** Atualizar a interface [adminDemandaModel.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/models/adminDemandaModel.ts) e mapear `data.endereco` em [adminDemandaRepository.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/adminDemandaRepository.ts).
2. **Corrigir Desempacotamento de Dados no Frontend:** Substituir `if (Array.isArray(data))` por leitura direta de `data.dados` em `Demandas_gestor.tsx` e `Postagens_gestor.tsx`.
3. **Harmonizar Tipos de Demanda:** Adaptar a interface do frontend para aceitar os campos reais (`setor`, `data_criacao`, `fotoUrl`, `status` canônico) e atribuir valores padrão graciosos para campos de mock que não existem no backend (`prioridade`, `prazoResposta`).

### Fase 4: Integração de Visualização Cartográfica
1. **Instalar Dependência de Mapa:** Adicionar `leaflet` e `@types/leaflet` ao `package.json` de `frontend/prefeitura`.
2. **Criar Componente `MapaOcorrencia`:**
   - Renderizar alfinete interativo nas coordenadas `latitude` e `longitude` da demanda selecionada.
   - Apresentar o endereço derivado e as coordenadas formatadas.
   - Tratar graciosamente demandas que não possuam coordenadas válidas (ex.: aviso de *"Demanda sem coordenadas GPS registradas"*).

### Fase 5: Conexão Real de Indicadores e Relatórios
1. **Criar Endpoint Administrativo de Relatórios no Backend:** Desenvolver rota `GET /api/admin/relatorios` que compute contagens reais agrupadas por setor, status e período temporal.
2. **Conectar `Relatorios_gestor.tsx` e `Home_gestor.tsx`:** Substituir dados estáticos de SVG e JSX pelos dados dinâmicos retornados pela nova rota agregada.

---
*Relatório de auditoria técnica complementar concluído. As evidências atestam a necessidade prioritária de restabelecimento da conectividade HTTP e sincronização de contratos antes da implementação da camada cartográfica.*
