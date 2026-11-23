# AUDITORIA COMPARATIVA PÓS-ALTERAÇÕES — INTEGRAÇÃO, FUNCIONALIDADES E GEOLOCALIZAÇÃO DO FALA CIDADÃO

**Data da Auditoria:** 20 de Novembro de 2026  
**Auditor:** Engenheiro de Software Sênior, Arquiteto de Software e Auditor de Qualidade  
**Repositório:** `C:\Users\Yuan\Desktop\Projetos\FalaCidadao`  
**Modo de Execução:** READ-ONLY (Auditoria Técnica Rigorosa Sem Alteração de Código ou Estado)  
**Documentos de Referência:**
- `docs/auditorias/integracao-prefeitura/AUDITORIA_COMPLEMENTAR_INTEGRACAO_GESTOR_FALA_CIDADAO.md` (Auditoria Anterior 1)
- `docs/auditorias/geolocalizacao/ANALISE_ARQUITETURAL_GEOLOCALIZACAO_ENDERECO_FALA_CIDADAO.md` (Auditoria Anterior 2)
- `docs/auditorias/integracao-prefeitura/REVALIDACAO_INTEGRACAO_PREFEITURA_FALA_CIDADAO.md` (Revalidação WilliamDev)
- `docs/auditorias/classificador/AUDITORIA_INTEGRACAO_FRONTEND_CLASSIFICADOR.md` (Auditoria Classificador)

---

## 1. Estado Atual do Git e Rastreabilidade das Alterações

### 1.1. Identificação do Ambiente
- **Branch Ativa:** `main`
- **HEAD Commit:** `65abce78edad8c0075b7b4d39c8e097826cfe5c8` (*Merge pull request #11 from Yuan-Dias/codex/revisao-login-prefeitura*)
- **Estado do Git (`git status`):**
  - Arquivos rastreados: **Limpos** (*working tree clean*).
  - Arquivos não rastreados (*untracked*):
    - `backend/assets/` (contém modelo ONNX local de 118MB para embeddings multilíngues)
    - `docs/auditorias/` (relatórios técnicos organizados)

### 1.2. Histórico de Commits Recentes no `main`
Os seguintes commits integraram a Pull Request #11 (`codex/revisao-login-prefeitura`), modificando profundamente a arquitetura de autenticação e as telas administrativas:
1. `65abce7` — *Merge pull request #11 from Yuan-Dias/codex/revisao-login-prefeitura*
2. `a266edd` — *Painel da prefeitura: Home e Demandas com dados reais, ações gravando e acesso por setor*
3. `4d44678` — *Recuperar senha: mensagens verdadeiras para sucesso, erro e rede fora*
4. `e2d325a` — *Segurança do login: erros internos não vazam e limite de tentativas*
5. `da7bb6c` — *CORS: liberar o painel da prefeitura (porta 5174) e documentar variáveis de produção*
6. `d086da1` — *Merge da main (upload de fotos, GPS, avisos, segurança LGPD e CORS estrito) na revisão da prefeitura*
7. `171512e` — *Painel da prefeitura: acesso negado para cadastro incompleto e índices do Firestore para os filtros*
8. `f65a739` — *Troca de senha do gestor: sucesso real, senha errada sem deslogar e sessão nova após a troca*
9. `dcadcf5` — *Corrigindo problema de build do cidadão/prefeitura*
10. `0533658` — *Tirando dados Mokados do /login, criando token de acesso, protegendo as routes de acesso direto pela URL e checkbox do lembre de mim funcionando*

### 1.3. Situação da Branch `feature/classificador-inteligente`
A branch `feature/classificador-inteligente` está **5 commits à frente da `main`** (`0a78e4c`, `1bfb7ce`, `208ff07`, `c6baccb`, `1abecad`). Esta branch implementou o pipeline assíncrono do classificador inteligente no backend e o componente `CardSugestaoClassificador.tsx` no frontend da Prefeitura, **mas ainda NÃO foi mesclada na `main`**. Os arquivos `backend/assets/` permaneceram no disco como arquivos não rastreados após o checkout para `main`.

---

## 2. Resumo Executivo

A auditoria comparativa comprova uma evolução substancial e mensurável na maturidade técnica do projeto em relação às auditorias anteriores. A plataforma saiu de um estado de desconexão generalizada no módulo da prefeitura para um sistema com **autenticação robusta, proteção de rotas e fluxo operacional de demandas e dashboard 100% integrados a dados reais do Firestore**.

No entanto, a integração não está completa em todas as telas, e lacunas arquiteturais críticas persistem no módulo de geolocalização e em telas secundárias da prefeitura.

### Quadro Geral de Maturidade

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                          MATURIDADE TÉCNICA COMPARADA                                  │
├───────────────────────────────┬────────────────────────────┬───────────────────────────┤
│ Dimensão                      │ Estado Anterior            │ Estado Atual Auditado     │
├───────────────────────────────┼────────────────────────────┼───────────────────────────┤
│ Autenticação & Sessão         │ Simulação Mock em 8080     │ JWT Real + Refresh + RBAC │
│ Segurança de Rotas (Prefeitura)│ Inexistente (acesso direto)│ RotaProtegida + Contexto  │
│ Proxy Vite & CORS             │ Inexistente / Bloqueado    │ Configurado e Operacional │
│ Tela de Login                 │ Mock fixo                  │ Totalmente Real           │
│ Tela de Recuperação de Senha  │ Falsos sucessos            │ Totalmente Real           │
│ Tela de Início / Dashboard    │ 100% Mock                  │ Totalmente Real           │
│ Tela de Demandas (Gestão)     │ 100% Mock                  │ Real com Persistência     │
│ Tela de Perfil                │ 100% Mock                  │ Híbrida (Troca Senha Real)│
│ Tela de Postagens             │ 100% Mock                  │ 100% Mock                 │
│ Tela de Relatórios            │ 100% Mock                  │ 100% Mock                 │
│ Persistência de Ações         │ Apenas em memória          │ PATCH real no Firestore   │
│ Contrato Admin (Endereço/GPS) │ Endereço descartado no DTO │ Endereço e GPS expostos   │
│ Visualização em Mapa          │ Inexistente                │ Link Externo (Sem Mapa)   │
│ Captura de GPS (Cidadão)      │ Acoplada à foto / Browser  │ Idem (Nominatim no client)│
│ Classificador Inteligente     │ Inexistente                │ Pronto em branch paralela │
└───────────────────────────────┴────────────────────────────┴───────────────────────────┘
```

---

## 3. Comparação Entre os Achados Anteriores e o Estado Atual

| Item Auditado Anteriormente | Diagnóstico na Auditoria Anterior | Situação Atual Comprovada no Código | Classificação |
| :--- | :--- | :--- | :---: |
| **Token JWT na Prefeitura** | Nunca recuperado (`localStorage.getItem` ausente). | Recuperado em `sessao.ts` e enviado via `apiFetch`. | **CORRIGIDO** |
| **Proxy no Vite da Prefeitura** | Ausente em `vite.config.ts`. | Configurado com `target: env.API_PROXY_TARGET \|\| 'http://127.0.0.1:3000'`. | **CORRIGIDO** |
| **Porta do Login** | Apontava para `http://localhost:8080`. | Aponta para `/api/auth/login` relativo via proxy. | **CORRIGIDO** |
| **CORS no Backend** | Porta `5174` ausente na whitelist. | `http://localhost:5174` e `127.0.0.1:5174` adicionados em `app.ts`. | **CORRIGIDO** |
| **Mock no Login** | Aceitava `user@example.com` / `string`. | Fallback fictício eliminado em `authService.ts`. | **CORRIGIDO** |
| **Proteção de Rotas** | Sem guardas de rota em `App.tsx`. | `<Route element={<RotaProtegida />}>` envolvendo páginas administrativas. | **CORRIGIDO** |
| **`endereco` em `AdminDemanda`**| Omitido pelo mapper do repositório. | `paraAdminDemanda` mapeia `data.endereco ?? null`. | **CORRIGIDO** |
| **Dados do Dashboard** | Números fixos cravados em `useState`. | Consome `/api/admin/dashboard` e `/api/admin/demandas` reais. | **CORRIGIDO** |
| **Demandas no Gestor** | 5 demandas fictícias estáticas. | Busca real com cursor `ultimoId`, filtros de status, setor e data. | **CORRIGIDO** |
| **Persistência de Status** | Alterava apenas o estado React. | Dispara `PATCH /api/admin/demandas/:id` gravando no Firestore. | **CORRIGIDO** |
| **Recuperação de Senha** | Falso sucesso em erro de rede/servidor. | Tratamento de status 400, 429 e rede fora em `Recup_senha.tsx`. | **CORRIGIDO** |
| **Troca de Senha no Perfil** | Mascarava erro com falso sucesso. | `apiFetch('/api/admin/perfil/senha')` com emissão de nova sessão. | **CORRIGIDO** |
| **Cliente HTTP Padronizado** | Inexistente (usava `fetch` cru). | Criado `apiFetch`, mas `Postagens_gestor.tsx` ainda usa `fetch`. | **PARCIALMENTE CORRIGIDO** |
| **Dados do Perfil do Gestor** | Hardcoded ("João da Silva"). | Cabeçalho usa `usePerfil()`, mas corpo da página mantém dados fixos. | **PARCIALMENTE CORRIGIDO** |
| **Visualização em Mapa** | Inexistente. | Link `<a href="https://maps.google.com">` adicionado; mapa embutido ausente. | **PARCIALMENTE CORRIGIDO** |
| **Tela de Relatórios** | 100% estática. | Continua 100% estática em JSX, sem endpoint backend. | **PENDENTE** |
| **Tela de Postagens** | 100% mock. | Continua usando `fetch` cru, `Array.isArray` quebrado e sem persistência. | **PENDENTE** |
| **Comentários de Gestores** | Apenas em memória. | Campo removido da UI; sem suporte no backend. | **PENDENTE** |
| **Geocodificação no Cidadão** | Feita no browser via Nominatim. | Permanece no browser, gerando strings de erro em `endereco`. | **PENDENTE** |

---

## 4. Problemas Efetivamente Corrigidos

### 4.1. Conectividade de Rede e Proxy
- **Evidência:** Em [frontend/prefeitura/vite.config.ts#L9-L16](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/vite.config.ts#L9-L16), o proxy foi devidamente estabelecido:
  ```typescript
  server: {
    proxy: {
      '/api': {
        target: env.API_PROXY_TARGET || 'http://127.0.0.1:3000',
        changeOrigin: true,
      },
    },
  }
  ```
- **Evidência:** Em [backend/src/app.ts#L34-L35](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/app.ts#L34-L35), as origens `http://localhost:5174` e `http://127.0.0.1:5174` foram inseridas na whitelist do CORS.

### 4.2. Autenticação, Renovação e Sessão
- **Evidência:** [frontend/prefeitura/src/services/sessao.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/services/sessao.ts) implementa gerenciamento completo de credenciais:
  - `apiFetch` (linhas 126-155) anexa `Authorization: Bearer <token>`.
  - Renovação preemptiva (linhas 133-135) quando o token está a menos de 60 segundos do vencimento (`MARGEM_RENOVACAO_MS`).
  - Tratamento de concorrência com fila unificada (`renovacaoEmAndamento`, linhas 88-119).
  - Tratamento automático de status 401 com tentativa de renovação via `POST /api/auth/renovar` e replay da requisição original.
  - Emissão do evento `EVENTO_SESSAO_ENCERRADA` para redirecionamento imediato em caso de token inválido.

### 4.3. Proteção Declarativa de Rotas
- **Evidência:** Em [frontend/prefeitura/src/App.tsx#L22-L28](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/App.tsx#L22-L28), todas as rotas administrativas estão aninhadas sob o componente `<RotaProtegida />`. Em [RotaProtegida.tsx#L39-L59](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/RotaProtegida.tsx#L39-L59), é feita a validação inicial com `GET /api/admin/perfil`, barrando contas sem perfil administrativo autorizado (`tipo !== 'gestor' && tipo !== 'secretaria'`).

### 4.4. Integração Real de Demandas e Dashboard
- **Evidência:** Em [Home_gestor.tsx#L92-L104](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Home_gestor.tsx#L92-L104), as chamadas paralelas a `/api/admin/dashboard` e `/api/admin/demandas` populam os gráficos de rosca, indicadores e a tabela de ocorrências recentes.
- **Evidência:** Em [Demandas_gestor.tsx#L96-L104](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L96-L104), os dados são lidos do backend paginados por cursor (`ultimoId`). As ações de salvar status, concluir e encaminhar disparam `PATCH /api/admin/demandas/:id` ([Demandas_gestor.tsx#L280-L320](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L280-L320)), gravando atomicamente no Firestore a alteração e o histórico.

### 4.5. Exposição de Endereço no DTO Administrativo
- **Evidência:** O repositório [backend/src/repositories/adminDemandaRepository.ts#L8-L23](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/adminDemandaRepository.ts#L8-L23) mapeia `endereco: data.endereco ?? null`, `latitude: data.latitude ?? null` e `longitude: data.longitude ?? null`. O modelo [adminDemandaModel.ts#L7](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/models/adminDemandaModel.ts#L7) declara formalmente a propriedade `endereco`.

---

## 5. Problemas Parcialmente Corrigidos

### 5.1. Camada de Comunicação HTTP Heterogênea
- **Situação:** Foi criado o utilitário robusto `apiFetch` em `sessao.ts`.
- **Lacuna:** O componente [Postagens_gestor.tsx#L125](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Postagens_gestor.tsx#L125) continua utilizando a função nativa `fetch('/api/postagens')` diretamente, sem interceptador de cabeçalhos nem tratamento centralizado de erros de rede.

### 5.2. Dados Cadastrais no Perfil do Gestor (`Perfil_gestor.tsx`)
- **Situação:** A troca de senha foi integrada com sucesso à API (`PUT /api/admin/perfil/senha`) e o cabeçalho superior reflete o nome e setor do usuário autenticado através do hook `usePerfil()`.
- **Lacuna:** O corpo principal da tela de perfil ([Perfil_gestor.tsx#L25-L29](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Perfil_gestor.tsx#L25-L29)) mantém estados React estáticos com dados fictícios:
  ```typescript
  const [nome, setNome] = useState('João da Silva');
  const [email, setEmail] = useState('joao.silva@saude.gov.br');
  const [cargo, setCargo] = useState('Gestor de Demandas');
  const [matricula] = useState('SAU-2024-00125');
  const [setor] = useState('Saúde');
  ```
  O formulário de edição de dados pessoais ([Perfil_gestor.tsx#L122-L127](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Perfil_gestor.tsx#L122-L127)) apenas altera o estado local do componente e emite feedback visual de sucesso, sem persistir nenhuma alteração no Firestore.

### 5.3. Visualização de Geolocalização na Gestão
- **Situação:** O endereço e as coordenadas são exibidos corretamente na interface de detalhes de `Demandas_gestor.tsx` e foi inserido um link externo para visualização no Google Maps ([Demandas_gestor.tsx#L490-L499](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L490-L499)).
- **Lacuna:** Não há mapa integrado à interface administrativa. O operador é forçado a sair da aplicação para verificar a posição no Google Maps.

### 5.4. Integração do Classificador Inteligente
- **Situação:** O classificador semântico via embeddings ONNX e a interface de revisão do gestor estão 100% concluídos e testados na branch `feature/classificador-inteligente`.
- **Lacuna:** O código ainda não está incorporado na branch `main`. A tela `Demandas_gestor.tsx` na `main` não possui a interface de validação da IA.

---

## 6. Problemas Ainda Existentes (PENDENTE)

### 6.1. Tela de Relatórios 100% Desconectada (`Relatorios_gestor.tsx`)
- **Evidência:** O arquivo [Relatorios_gestor.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Relatorios_gestor.tsx) não contém nenhum `useEffect`, nenhuma chamada a `apiFetch` e nenhuma integração de rede.
- **Evidência:** Gráfico Donut de status, gráficos de barras por categoria e bairro, e a tabela comparativa contêm dados estáticos embutidos diretamente no JSX (ex.: 128 demandas, 34 pendentes, 72 resolvidas, bairros Centro, São Pedro, Vila Nova, etc.).
- **Impacto:** O gestor toma decisões com base em números fictícios desvinculados da realidade do município.

### 6.2. Gestão de Postagens Apenas Visual (`Postagens_gestor.tsx`)
- **Evidência:** A consulta de listagem utiliza `fetch('/api/postagens')` com o bug clássico de contrato:
  ```typescript
  // Postagens_gestor.tsx linha 128
  if (Array.isArray(data) && data.length > 0) { setPostagens(data); }
  ```
  Como o backend responde com `{ sucesso: true, dados: [...] }`, `Array.isArray(data)` é falso e a tela cai no bloco `catch`, exibindo posts fictícios.
- **Evidência:** A publicação ([Postagens_gestor.tsx#L226-L255](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Postagens_gestor.tsx#L226-L255)) não dispara `POST` ou `PUT` para `/api/admin/postagens`; ela apenas insere o registro no array de estado em memória. Ao atualizar a página, a postagem é perdida.

### 6.3. Fragilidade na Captura de Geolocalização no Módulo Cidadão (`RegistrarDemanda.tsx`)
- **Evidência:** A chamada ao Nominatim OSM continua sendo executada na thread do navegador do cidadão ([RegistrarDemanda.tsx#L75-L95](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/RegistrarDemanda.tsx#L75-L95)), sujeita a bloqueios de CORS, timeouts de 3,5s e políticas de restrição de User-Agent.
- **Evidência:** Fallbacks de erro continuam poluindo o campo `endereco` no banco de dados (`"Localização GPS (...)"`, `"Localização do anexo (permissão GPS não concedida)"`, `"Localização aproximada da foto"`).
- **Evidência:** O cidadão não tem permissão para editar ou corrigir o endereço textual, e o sistema descarta `pos.coords.accuracy` e metadados EXIF.

---

## 7. Regressões Identificadas

Não foram identificadas regressões funcionais nas rotas de API existentes nem quebras em testes automatizados preexistentes (123 testes de backend continuam aprovados).

Contudo, houve uma **regressão de escopo funcional visual**:
- **Eliminação de Comentários Internos:** Na versão inicial mockada de `Demandas_gestor.tsx`, havia uma seção de comentários internos para despacho entre gestores. Como o backend não previa a persistência dessa subcoleção, o campo foi completamente expurgado da interface no commit `a266edd`. Embora tenha eliminado o dado falso, a funcionalidade de registrar despachos internos foi suprimida.

---

## 8. Novos Problemas Encontrados

### 8.1. Seletor de Encaminhamento Baseado em Setores com Demandas Existentes
- **Descrição:** Em [Demandas_gestor.tsx#L60-L61](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L60-L61) e linhas 633-638, a lista de setores elegíveis para a ação "Encaminhar para o setor..." é derivada dinamicamente das chaves do objeto `dashboard.porSetor`:
  ```typescript
  const [setoresVistos, setSetoresVistos] = useState<string[]>([]);
  // ...
  setSetoresVistos(Object.keys(cd.dados.porSetor ?? {}).filter((s) => s !== 'Sem setor').sort());
  ```
- **Problema:** Se um setor municipal oficial (ex.: "Defesa Civil" ou "Meio Ambiente") não possuir nenhuma demanda cadastrada no período, ele não constará em `porSetor`. Consequentemente, o gestor **fica impossibilitado de encaminhar uma demanda para esse setor**, pois ele não aparece no dropdown `<select>`.
- **Causa Raiz:** Ausência de consumo do catálogo canônico oficial dos 15 setores municipais (`catalogoSetores.ts` no backend ou `@falacidadao/shared/contracts/setores.ts`).

### 8.2. Desacoplamento de Branches e Resíduo de Modelos de IA
- **Descrição:** A branch ativa `main` contém em sua raiz arquivos não rastreados referentes ao classificador de IA (`backend/assets/models/...` somando mais de 135MB).
- **Risco:** Risco de commit inadvertido de binários pesados no histórico do Git ou inconsistências de runtime entre desenvolvedores que operam em branches distintas.

---

## 9. Análise Individual de Cada Tela da Prefeitura

### 9.1. Login (`Login_gestao.tsx`)
- **Status:** **Completamente Implementado e Integrado.**
- **Endpoint:** `POST /api/auth/login` (via proxy).
- **Validação:** Exige e-mail e senha preenchidos; trata status 400, 401 e 429; valida perfil administrativo via `GET /api/admin/perfil`.
- **Persistência:** Salva sessão em `localStorage` ou `sessionStorage` conforme a opção "Lembrar de mim".

### 9.2. Recuperação de Senha (`Recup_senha.tsx`)
- **Status:** **Completamente Implementado e Integrado.**
- **Endpoint:** `POST /api/auth/recuperar-senha` (via proxy).
- **Comportamento:** Trata respostas legítimas do backend, incluindo proteção contra enumeração de e-mails (OWASP), validação de formato e limites de taxa (429).

### 9.3. Dashboard (`Home_gestor.tsx`)
- **Status:** **Completamente Implementado e Integrado.**
- **Endpoints:** `GET /api/admin/dashboard` e `GET /api/admin/demandas?limite=N`.
- **Comportamento:** Total de demandas, pendentes, em análise, em andamento, resolvidas e canceladas calculados a partir de agregações reais no Firestore (`query.count().get()`). Gráfico de rosca proporcional desenhado dinamicamente via `conic-gradient`. Tabela de ocorrências recentes com navegação direta para detalhes via `?id=...`.

### 9.4. Gestão de Demandas (`Demandas_gestor.tsx`)
- **Status:** **Completamente Implementado e Integrado.**
- **Endpoints:** `GET /api/admin/demandas`, `GET /api/admin/demandas/:id/historico` e `PATCH /api/admin/demandas/:id`.
- **Comportamento:** Filtros por status, setor e intervalo de datas operando sobre índices compostos do Firestore. Paginação resiliente por cursor (`ultimoId`). Visualização de imagens com blindagem de protocolo (`https://`) e fallback amigável em caso de arquivo ausente no servidor. Gravação auditada de mudanças de status e transferências de setor.

### 9.5. Gestão de Postagens (`Postagens_gestor.tsx`)
- **Status:** **Mock / Apenas Visual.**
- **Endpoints:** Tenta `GET /api/postagens`, mas falha no parser de array. Não consome `POST /api/admin/postagens`.
- **Comportamento:** Opera sobre comunicados fictícios em memória; criação e edição de comunicados não persistem no Firestore.

### 9.6. Perfil do Gestor (`Perfil_gestor.tsx`)
- **Status:** **Parcialmente Integrado.**
- **Endpoints:** `PUT /api/admin/perfil/senha` e `GET /api/admin/perfil` (no cabeçalho).
- **Comportamento:** Troca de senha é funcional e gera nova sessão. Porém, os dados cadastrais (nome, matrícula, cargo) exibidos nos cartões centrais são literais estáticos em `useState`.

### 9.7. Relatórios Gerenciais (`Relatorios_gestor.tsx`)
- **Status:** **Inexistente / Apenas Visual (Mock).**
- **Endpoints:** Nenhum endpoint backend existe ou é chamado.
- **Comportamento:** Todos os números, rankings de bairros e gráficos são estáticos em código JSX.

---

## 10. Reauditoria Completa da Geolocalização

```mermaid
flowchart TD
    subgraph Captura["1. Módulo Cidadão (RegistrarDemanda.tsx)"]
        A["Cidadão Anexa Foto"] --> B["navigator.geolocation.getCurrentPosition()"]
        B --> C["Coordenadas GPS (Lat, Lon)"]
        B -.->|"Descartados"| D["Acurácia (m), Timestamp, EXIF"]
        C --> E["fetch(Nominatim OSM no Browser)"]
        E -->|"Sucesso (<3.5s)"| F["Endereço Formatado"]
        E -->|"Falha/Timeout"| G["String: 'Localização GPS (lat, lon)'"]
        B -->|"GPS Negado"| H["String: 'Localização do anexo...'"]
    end

    subgraph Backend["2. Backend & Firestore"]
        F & G & H --> I["POST /api/demandas"]
        I --> J["demandaRepository.salvarDemanda()"]
        J --> K[("Firestore: Coleção 'demandas'<br>• latitude: number | null<br>• longitude: number | null<br>• endereco: string")]
    end

    subgraph Gestao["3. Módulo Prefeitura"]
        K --> L["GET /api/admin/demandas"]
        L --> M["adminDemandaRepository.paraAdminDemanda()"]
        M --> N["AdminDemanda DTO<br>• latitude, longitude, endereco"]
        N --> O["Demandas_gestor.tsx"]
        O --> P["Exibe Texto: endereco"]
        O --> Q["Link: 'Abrir no mapa' (Google Maps)"]
        O -.->|"Ausente"| R["Componente de Mapa Embutido"]
    end
```

### 10.1. Rastreamento Técnico Ponta a Ponta
1. **Captura:** Ocorre exclusivamente no evento `onChange` do input de arquivo da foto. O sistema lê `pos.coords.latitude` e `pos.coords.longitude`.
2. **Precisão GPS:** O atributo `accuracy` não é armazenado no estado nem enviado no DTO, tratando leituras com erro de 5m e leituras celulares de 2.000m como equivalentes.
3. **Descompasso da Foto:** Como as coordenadas são lidas no momento do anexo, fotos tiradas pela manhã em via pública e anexadas à noite em casa capturam a localização residencial do cidadão.
4. **Geocodificação Reversa:** Permanece sendo executada no browser do cidadão via chamada HTTP aberta ao Nominatim OpenStreetMap.
5. **Persistência dos Campos:** `latitude`, `longitude` e `endereco` são preservados e salvos com sucesso no Firestore.
6. **Disponibilização Administrativa:** O backend entrega com fidelidade os três atributos no endpoint `GET /api/admin/demandas`.
7. **Consumo na Prefeitura:** A tela `Demandas_gestor.tsx` exibe o texto de endereço recebido e as coordenadas.
8. **Visualização:** Não há mapa embutido. A localização é apresentada textualmente, acompanhada do link externo `<a href="https://www.google.com/maps?q=lat,lon">Abrir no mapa</a>`.

---

## 11. Análise dos Contratos Frontend / Backend

### 11.1. Contrato da Demanda Administrativa
A compatibilização realizada no commit `a266edd` alinhou com sucesso a maioria dos campos entre [adminDemandaModel.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/models/adminDemandaModel.ts) e a `interface Demanda` em [Demandas_gestor.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L9-L21):

| Campo Backend (`AdminDemanda`) | Campo Frontend (`Demanda`) | Status do Contrato | Observações |
| :--- | :--- | :---: | :--- |
| `id: string` | `id: string` | **Compatível** | Identificador do documento Firestore |
| `protocolo: string` | `protocolo: string` | **Compatível** | Formato canônico `YYYYMMDD-XXXX` |
| `descricao: string` | `descricao: string` | **Compatível** | Descrição do relato cidadão |
| `endereco: string \| null` | `endereco: string \| null` | **Compatível** | Logradouro ou fallback sintético |
| `fotoUrl: string \| null` | `fotoUrl: string \| null` | **Compatível** | URL do anexo no Storage |
| `latitude: number \| null` | `latitude: number \| null` | **Compatível** | Coordenada geográfica decimal |
| `longitude: number \| null` | `longitude: number \| null` | **Compatível** | Coordenada geográfica decimal |
| `setor: string \| null` | `setor: string \| null` | **Compatível** | Setor municipal responsável |
| `status: DemandaStatus` | `status: DemandaStatus` | **Compatível** | Enum canônico compartilhado |
| `data_criacao: string` | `data_criacao: string` | **Compatível** | Timestamp ISO 8601 |
| `data_atualizacao: string \| null` | `data_atualizacao: string \| null` | **Compatível** | Timestamp ISO 8601 |

---

## 12. Verificação de Persistência Real

| Operação Administrativa | Endpoint | Método | Middleware | Controller | Service | Repositório | Persistência no Firestore | Comportamento na Interface |
| :--- | :--- | :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| **Login do Gestor** | `/api/auth/login` | POST | RateLimit (30/min) | `authController.login` | Firebase Identity Toolkit | — | Gera tokens reais no Firebase Auth | Salva sessão e redireciona |
| **Renovar Sessão** | `/api/auth/renovar` | POST | — | `authController.renovar` | `sessaoService.renovar` | — | Emite novo idToken | Atualiza storage silenciosamente |
| **Recuperar Senha** | `/api/auth/recuperar-senha` | POST | RateLimit (30/min) | `authController.recuperarSenha`| Firebase Identity Toolkit | — | Envia e-mail de redefinição | Exibe aviso padronizado |
| **Listar Demandas** | `/api/admin/demandas` | GET | `authMiddleware` | `adminDemandaController.listarDemandas` | `adminDemandaService.obterTodasDemandas` | `adminDemandaRepository.listarTodasDemandas` | Leitura da coleção `demandas` | Renderiza cards paginados |
| **Ver Histórico** | `/api/admin/demandas/:id/historico` | GET | `authMiddleware` | `adminDemandaController.obterHistoricoDemandaAdmin` | `adminDemandaService.obterHistoricoAdmin` | `adminDemandaRepository.buscarHistoricoDemandaAdmin` | Leitura da subcoleção `historico` | Linha do tempo cronológica |
| **Alterar Status** | `/api/admin/demandas/:id` | PATCH | `authMiddleware` | `adminDemandaController.editarDemanda` | `adminDemandaService.atualizarDemandaAdmin` | `adminDemandaRepository.atualizarDemandaComHistorico` | Atualiza `demandas/:id` e adiciona `historico` em Batch | Atualiza card e recarrega histórico |
| **Concluir Demanda** | `/api/admin/demandas/:id` | PATCH | `authMiddleware` | `adminDemandaController.editarDemanda` | `adminDemandaService.atualizarDemandaAdmin` | `adminDemandaRepository.atualizarDemandaComHistorico` | Grava `status: 'CONCLUIDA'` e `historico` em Batch | Atualiza badge para concluída |
| **Encaminhar Setor** | `/api/admin/demandas/:id` | PATCH | `authMiddleware` (Gestor) | `adminDemandaController.editarDemanda` | `adminDemandaService.atualizarDemandaAdmin` | `adminDemandaRepository.atualizarDemandaComHistorico` | Grava novo `setor` e histórico de transferência | Atualiza setor e bloqueia secretaria |
| **Alterar Senha** | `/api/admin/perfil/senha` | PUT | `authMiddleware` | `adminController.alterarSenha` | Firebase Identity Toolkit | — | Altera hash de senha e revoga tokens antigos | Exibe sucesso e renova sessão |
| **Publicar Postagem**| `/api/admin/postagens` | POST | `authMiddleware` | `postagemController.criarPostagem` | `postagemService` | `postagemRepository` | **NÃO PERSISTE** (Frontend não chama a API) | Apenas salva no estado React |
| **Gerar Relatórios** | *Inexistente* | — | — | — | — | — | **NÃO PERSISTE / SEM CONSULTA** | Dados estáticos em código |

---

## 13. Resultados dos Testes e Builds Atuais

As seguintes validações foram executadas no ambiente e concluídas com sucesso:

### 13.1. Testes Automatizados
- **Backend:** `npm --prefix backend test`
  - **123 testes em 30 suítes**
  - **123 aprovados / 0 falhas**
  - Duração: 6.827 ms
- **Frontend Prefeitura:** `npx tsx --test frontend/prefeitura/test/**/*.test.ts`
  - **35 testes em 4 suítes**
  - **35 aprovados / 0 falhas**
  - Duração: 813 ms
- **Frontend Cidadão:** `npm --prefix frontend/cidadao test`
  - **18 testes em 9 suítes**
  - **18 aprovados / 0 falhas**
  - Duração: 1.759 ms

### 13.2. Compilação e Bundling de Produção
- **Backend (`npm --prefix backend run build`):** Código de saída `0` (`tsc` sem erros).
- **Frontend Prefeitura (`npm --prefix frontend/prefeitura run build`):** Código de saída `0` (`tsc -b && vite build` concluído em 2,63s, gerando `dist/` de 363 kB JS).
- **Frontend Cidadão (`npm --prefix frontend/cidadao run build`):** Código de saída `0` (`tsc -b && vite build` concluído em 459ms com PWA manifest e Service Worker gerados).

---

## 14. Classificação de Severidade e Impacto dos Problemas Restantes

```
┌─────────────────────────────────────────────────────────────────────────────────────────┐
│                           MATRIZ DE RISCO E PRIORIZAÇÃO                                 │
├──────┬─────────────────────────────────────────────────┬────────────┬───────────────────┤
│ ID   │ Descrição do Problema Restante                  │ Severidade │ Impacto           │
├──────┼─────────────────────────────────────────────────┼────────────┼───────────────────┤
│ SEC1 │ Nominatim OSM chamado pelo navegador do cidadão │ ALTA       │ Falha em mobile   │
│ SEC2 │ Poluição do campo endereco com mensagens de erro│ ALTA       │ Corrupção de base │
│ SEC3 │ Postagens_gestor.tsx não persiste postagens     │ ALTA       │ Perda de dados    │
│ MED1 │ Ausência de mapa cartográfico embutido na gestão│ MÉDIA      │ Usabilidade baixa │
│ MED2 │ Relatorios_gestor.tsx 100% desconectado         │ MÉDIA      │ Decisão às cegas  │
│ MED3 │ Dropdown de setor restrito a setoresVistos      │ MÉDIA      │ Regra de negócio  │
│ LOW1 │ Perfil_gestor.tsx com dados pessoais mockados   │ BAIXA      │ Experiência visual│
│ LOW2 │ Descarte do raio de precisão (accuracy)         │ BAIXA      │ Perda de contexto │
└──────┴─────────────────────────────────────────────────┴────────────┴───────────────────┘
```

---

## 15. Dependências Entre as Correções Restantes

```mermaid
graph TD
    subgraph Geo["Trilha 1: Geolocalização e Endereço"]
        G1["Backend: Serviço de Geocodificação Reversa Resiliente"] --> G2["Cidadão: Enviar apenas Coordenadas Brutas"]
        G2 --> G3["Backend: Resolver Endereço Assincronamente sem Corromper Campo"]
        G3 --> G4["Prefeitura: Componente de Mapa Cartográfico (Leaflet)"]
    end

    subgraph Gov["Trilha 2: Gestão Pública e IA"]
        V1["Merge da Branch feature/classificador-inteligente na main"] --> V2["Substituir setoresVistos pelo Catálogo Oficial"]
        V2 --> V3["Integrar Card de Revisão da IA na Tela de Demandas"]
    end

    subgraph Adm["Trilha 3: Funcionalidades Administrativas Restantes"]
        A1["Postagens: Conectar apiFetch e Mapear Contrato de Publicação"]
        A2["Relatórios: Criar Endpoint de Agregação e Conectar Tela"]
        A3["Perfil: Conectar Dados Pessoais com Atualização Real"]
    end
```

---

## 16. Plano Recomendado de Correção (Ordenado por Prioridade)

### Etapa 1: Correção do Seletor de Setores e Incorporação do Classificador (Imediato)
1. **Adotar Catálogo Canônico de Setores:** Em [Demandas_gestor.tsx#L633](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L633), substituir `setoresVistos` pela lista oficial dos 15 setores municipais (`SETORES_MUNICIPAIS`), garantindo que o gestor possa transferir demandas para qualquer secretaria.
2. **Mesclar `feature/classificador-inteligente`:** Executar o merge da branch do classificador na `main`, trazendo o pipeline de triagem automática e o card de revisão visual.

### Etapa 2: Centralização da Geocodificação no Backend e Saneamento do Endereço
1. **Transferir Nominatim para o Backend:** Remover o `fetch` para OpenStreetMap de `RegistrarDemanda.tsx`.
2. **Preservar Integridade de `endereco`:** Proibir a injeção de strings como `"Localização GPS (...)"` ou `"Localização do anexo..."` no campo `endereco`. Caso não haja endereço legível, o campo deve permanecer `null`.
3. **Persistir Acurácia:** Adicionar `precisao: number | null` no modelo `Demanda` e no DTO `AdminDemanda`.

### Etapa 3: Integração Real de Postagens e Perfil
1. **Conectar `Postagens_gestor.tsx`:** Substituir `fetch` por `apiFetch`, corrigir a leitura de `data.dados` e implementar a chamada `POST /api/admin/postagens` na ação de publicar.
2. **Conectar `Perfil_gestor.tsx`:** Vincular os campos da tela aos dados reais do usuário autenticado provenientes de `usePerfil()`.

### Etapa 4: Implementação do Mapa Cartográfico Embutido
1. **Adicionar Leaflet na Prefeitura:** Instalar `leaflet` e `@types/leaflet` em `frontend/prefeitura`.
2. **Desenvolver Componente `MapaDemanda`:** Exibir mapa com camada OpenStreetMap centrado em `[latitude, longitude]`, com marcador e raio de incerteza, mantendo aviso amigável quando a ocorrência não tiver coordenadas.

### Etapa 5: Backend Agregado de Relatórios
1. **Desenvolver Rota `GET /api/admin/relatorios`:** Implementar endpoint que agregue demandas por período, status, setor e geolocalização.
2. **Conectar `Relatorios_gestor.tsx`:** Alimentar dinamicamente os gráficos e tabelas com as métricas reais computadas pelo backend.

---

## 17. Critérios Objetivos de Aceite para Cada Correção

1. **Critério para Geocodificação:** Nenhuma requisição a `nominatim.openstreetmap.org` deve partir do navegador do cidadão; o campo `endereco` no Firestore só pode conter nomes de vias legítimos ou `null`.
2. **Critério para Postagens:** Uma postagem criada no painel da prefeitura deve ser salva no Firestore via `POST /api/admin/postagens` e exibida no aplicativo do cidadão (`GET /api/postagens`).
3. **Critério para Seletor de Setores:** Todos os 15 setores municipais devem estar disponíveis no dropdown de encaminhamento, mesmo com o banco zerado.
4. **Critério para Mapa:** A tela de detalhes da demanda deve renderizar um mapa interativo nativo renderizado em `<canvas>`/Leaflet sem redirecionamento externo.
5. **Critério para Relatórios:** Ao alterar o filtro de datas em `Relatorios_gestor.tsx`, os números e gráficos devem variar com base na consulta agregada ao banco de dados.

---

## 18. Respostas Conclusivas às Questões Obrigatórias

### 1. O módulo da Prefeitura já pode ser considerado funcionalmente integrado?
**PARCIALMENTE.** A fundação estrutural (login, sessão, proteção de rotas, CORS, proxy, dashboard e demandas) está plenamente integrada a dados reais e persistindo no Firestore. No entanto, o módulo como um todo ainda não está completo, pois Postagens e Relatórios continuam operando com dados fictícios.

### 2. Quais telas ainda dependem de implementação?
- **`Relatorios_gestor.tsx`:** Depende de implementação completa (frontend e endpoint backend).
- **`Postagens_gestor.tsx`:** Depende de conexão com `apiFetch` e chamada do endpoint de escrita.
- **`Perfil_gestor.tsx`:** Depende de vinculação dos campos de dados pessoais (a troca de senha já funciona).

### 3. O fluxo de demandas funciona de ponta a ponta?
**SIM.** O cidadão cria a demanda via `POST /api/demandas`, os dados e anexos são salvos no Firestore, o gestor lista via `GET /api/admin/demandas`, consulta histórico e altera status/setor com persistência atômica via `PATCH /api/admin/demandas/:id`.

### 4. A localização está corretamente preservada e apresentada?
**PRESERVADA SIM, APRESENTADA PARCIALMENTE.** Coordenadas e endereço são preservados no banco e chegam à interface do gestor. Porém, a apresentação limita-se a texto e a um link externo para o Google Maps, sem visualização cartográfica embutida. Além disso, a captura no cidadão continua vulnerável a strings de erro gravadas no logradouro.

### 5. O que falta para implementar o mapa?
Falta adicionar a biblioteca cartográfica (`leaflet` e `@types/leaflet`) às dependências de `frontend/prefeitura` e substituir o link estático por um componente `<div id="map">` com renderização de camada tile OpenStreetMap centrada nas propriedades `latitude` e `longitude`.

### 6. Existem riscos de segurança, inconsistência ou perda de dados?
- **Segurança de Acesso:** Baixo risco. Autenticação, RBAC de gestor/secretaria e limites de taxa (rate limit) estão bem implementados.
- **Inconsistência de Dados:** Médio/Alto risco no campo `endereco`, que continua recebendo mensagens de erro literais geradas no cliente.
- **Perda de Dados:** Alto risco na tela de Postagens, onde o operador acredita estar publicando um comunicado que só é salvo na memória volátil do navegador.

### 7. Qual é a próxima sequência recomendada de correções?
1. Substituir `setoresVistos` pelo catálogo oficial dos 15 setores em `Demandas_gestor.tsx`.
2. Mesclar a branch `feature/classificador-inteligente` na `main`.
3. Centralizar a geocodificação no backend e sanear o campo `endereco`.
4. Conectar a persistência de `Postagens_gestor.tsx` com `apiFetch`.
5. Implementar o componente embutido de mapa Leaflet na tela de demandas.
6. Construir o endpoint de métricas agregadas e conectar `Relatorios_gestor.tsx`.

---
*Relatório técnico de auditoria comparativa concluído com sucesso. Base de evidências pronta para fundamentar o planejamento da próxima sprint de correções.*
