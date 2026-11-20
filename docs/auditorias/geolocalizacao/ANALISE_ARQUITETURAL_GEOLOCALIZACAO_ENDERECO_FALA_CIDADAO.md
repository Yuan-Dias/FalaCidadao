# ANÁLISE ARQUITETURAL — GEOLOCALIZAÇÃO, ENDEREÇO E VISUALIZAÇÃO NO FALA CIDADÃO

**Data:** 19 de Novembro de 2026  
**Status:** Concluído (Auditoria Técnica Read-Only)  
**Autor:** Engenharia e Arquitetura de Software Sênior  
**Escopo:** Módulo Cidadão (`frontend/cidadao`), Módulo Gestor (`frontend/prefeitura`), Backend API (`backend/src`) e Contratos Compartilhados (`shared`)

---

## 1. Resumo Executivo

Esta investigação arquitetural teve como objetivo rastrear e auditar ponta a ponta o ciclo de vida dos dados de **geolocalização**, **endereço textual** e **visualização cartográfica** na plataforma Fala Cidadão. O rastreamento partiu da captura da fotografia pelo cidadão na aplicação cliente até a camada de apresentação consumida pelo gestor público na interface administrativa.

### Principais Constatações Técnicas:
1. **Origem do Endereço:** O cidadão não digita seu endereço manualmente (a entrada manual foi removida no commit `db48e89`). O endereço apresentado decorre de uma chamada direta do navegador do cidadão à API pública Nominatim (OpenStreetMap) ou de strings sintéticas de contingência (`"Localização GPS (...)"`, `"Localização do anexo (permissão GPS não concedida)"`).
2. **Persistência de Coordenadas:** As coordenadas brutas (`latitude` e `longitude`) capturadas pelo dispositivo **são efetivamente enviadas pelo frontend e persistidas no banco de dados Firestore** na coleção `demandas`. Elas **não** são descartadas no ato da gravação da demanda.
3. **Truncamento de Dados no Backend Administrativo:** O repositório administrativo (`backend/src/repositories/adminDemandaRepository.ts`) e o modelo (`backend/src/models/adminDemandaModel.ts`) expõem `latitude` e `longitude`, mas **omitem deliberadamente o campo `endereco`** da projeção de retorno.
4. **Desconexão da Interface do Gestor:** A tela de gestão (`frontend/prefeitura/src/pages/Demandas_gestor.tsx`) nunca consome com sucesso os dados reais da API. A chamada `fetch('/api/admin/demandas')` falha por ausência de token JWT (a rota exige autenticação via `authMiddleware`) e por incompatibilidade de contrato (`Array.isArray(data)` vs `{ sucesso: true, dados: [...] }`). Como consequência, a tela cai em fallback silencioso e opera 100% sobre uma massa de dados fictícia (*mock* em memória com nomes de bairros como "Centro", "São Pedro" e "Vila Nova").
5. **Inexistência de Componente de Mapa:** Não há qualquer integração com bibliotecas de mapa (Leaflet, Google Maps, OpenLayers ou Mapbox) no frontend da Prefeitura ou no frontend do Cidadão. Nenhum componente de mapa existe no projeto.

---

## 2. Descrição do Comportamento Atual

O comportamento prático do sistema hoje divide-se em dois universos desconectados:

```
[ Cidadão (Mobile/Web) ]                               [ Gestor (Prefeitura) ]
         │                                                        │
   Tira/anexa foto                                         Acessa tela
         │                                                        │
 navigator.geolocation                                    fetch('/api/admin/demandas')
         │                                                        │
      Lat, Lon                                          Falha 401 / Formato inválido
         │                                                        │
 fetch(Nominatim OSM)                                  Fallback: Catch Silencioso
         │                                                        │
  "Rua X, Cidade Y"                                    Exibe Mock Estático em Memória
         │                                               ("Centro", "São Pedro")
 POST /api/demandas ──────────────────────────────────────────────┘ (Sem mapa)
  (Lat, Lon, Endereço)
         │
  Salva no Firestore
```

1. **No Cidadão:** O formulário de registro de demanda exige uma foto. Ao anexar a foto, o navegador dispara `navigator.geolocation.getCurrentPosition`. Caso obtenha as coordenadas, dispara uma requisição HTTP direta para o Nominatim OSM. Se o Nominatim responder em até 3,5 segundos, o endereço resolvido é preenchido no estado React. Se falhar, é injetada uma string com as coordenadas ou um aviso de erro. Os campos `latitude`, `longitude` e `endereco` são enviados na criação da demanda e gravados no Firestore.
2. **No Gestor:** O painel administrativo exibe uma listagem e um painel de detalhes. Neles, o gestor vê um campo chamado `bairro` com valor textual (ex.: "Centro") acompanhado de um ícone de pin. Não existe mapa. As informações exibidas não correspondem às ocorrências reais gravadas pelos cidadãos, pois a interface falha na integração com o backend e apresenta dados *mockados*.

---

## 3. Fluxo Técnico Completo (Da Captura à Visualização)

Abaixo detalha-se o ciclo de vida completo da informação geográfica:

```mermaid
sequenceDiagram
    autonumber
    actor C as Cidadão
    participant FC as Frontend Cidadão (RegistrarDemanda.tsx)
    participant W3C as API Geolocation do Navegador
    participant OSM as API Nominatim (OpenStreetMap)
    participant API as Backend API (/api/demandas)
    participant DB as Firestore (Coleção demandas)
    participant ADM_API as Backend Admin (/api/admin/demandas)
    participant FG as Frontend Gestor (Demandas_gestor.tsx)
    actor G as Gestor Público

    C->>FC: Anexa/Tira foto da ocorrência
    FC->>W3C: navigator.geolocation.getCurrentPosition()
    W3C-->>FC: Coordenadas (lat, lon)
    FC->>OSM: fetch(/reverse?lat={lat}&lon={lon}&zoom=18)
    alt Sucesso no OSM (< 3.5s)
        OSM-->>FC: { address: { road, city } }
        FC->>FC: setEndereco("Rua, Cidade")
    else Timeout / Falha de Rede / Erro OSM
        FC->>FC: setEndereco("Localização GPS (lat, lon)")
    end
    C->>FC: Clica em "Registrar demanda"
    FC->>API: POST /api/demandas { lat, lon, endereco, fotoUrl, ... }
    API->>DB: batch.set(docRef, { latitude, longitude, endereco, ... })
    DB-->>API: Sucesso (ID)
    API-->>FC: 201 Created (protocolo)

    Note over FG,ADM_API: Fluxo Administrativo Desconectado
    G->>FG: Acessa tela de Demandas
    FG->>ADM_API: GET /api/admin/demandas (sem token JWT)
    ADM_API-->>FG: 401 Unauthorized (authMiddleware)
    Note over FG: Catch acionado -> setDemandas(MOCK_DATA)
    FG-->>G: Exibe cards com dados mockados (bairro: "Centro", sem mapa)
```

### Detalhamento das Etapas:
1. **Disparo da Captura:** No arquivo [RegistrarDemanda.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/RegistrarDemanda.tsx#L117-L134), o evento `onChange` do input de arquivo invoca `handleSelecionarFoto`, que aciona `handleObterLocalizacaoAutomatica()`.
2. **Aquisição de Coordenadas:** A API W3C `navigator.geolocation.getCurrentPosition` é executada com `{ enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }` ([RegistrarDemanda.tsx#L66-L114](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/RegistrarDemanda.tsx#L66-L114)).
3. **Geocodificação Reversa no Cliente:** O navegador faz uma requisição HTTP `GET` externa para `https://nominatim.openstreetmap.org/reverse` com timeout de 3.500 ms ([RegistrarDemanda.tsx#L75-L95](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/RegistrarDemanda.tsx#L75-L95)).
4. **Envio via API:** No envio do formulário, [demandaService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/services/demandaService.ts#L93-L100) envia `POST /api/demandas` com os campos `latitude`, `longitude` e `endereco`.
5. **Recepção e Validação:** Em [demandaController.ts#L42-L53](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/demandaController.ts#L42-L53), a presença do campo `endereco` é exigida (`if (!endereco) throw new AppError('Endereço é obrigatório.')`). `latitude` e `longitude` são opcionais.
6. **Persistência no Banco:** O serviço [demandaService.ts#L32-L46](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/demandaService.ts#L32-L46) monta o objeto `Demanda` e o repositório [demandaRepository.ts#L14-L29](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/demandaRepository.ts#L14-L29) grava `latitude`, `longitude` e `endereco` na coleção `demandas` do Firestore.
7. **Consulta Administrativa (Backend):** O repositório [adminDemandaRepository.ts#L60-L73](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/adminDemandaRepository.ts#L60-L73) executa `db.collection('demandas')`. Ao mapear os documentos para `AdminDemanda`, inclui `latitude` e `longitude`, mas **descarta `endereco`**.
8. **Consumo Administrativo (Frontend):** O arquivo [Demandas_gestor.tsx#L169-L179](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L169-L179) executa `fetch('/api/admin/demandas')`. O middleware de autenticação rejeita a requisição (401), ativando o bloco `catch` e mantendo a lista com os 5 registros estáticos de teste declarados nas linhas 49-155.

---

## 4. Origem Real do Endereço Apresentado

A informação de endereço exibida no sistema **não possui uma única origem fidedigna**, variando conforme o contexto:

| Camada / Interface | O que é exibido | Origem Real Técnica |
| :--- | :--- | :--- |
| **Cidadão - Sucesso OSM** | Ex.: "Avenida Paulista, São Paulo" | Resposta JSON da API pública Nominatim (OpenStreetMap) chamada pelo navegador. |
| **Cidadão - Timeout/Falha OSM** | Ex.: "Localização GPS (-23.55052, -46.63308)" | String sintética gerada por concatenação de `lat.toFixed(5)` e `lon.toFixed(5)` no frontend. |
| **Cidadão - GPS Negado** | "Localização do anexo (permissão GPS não concedida)" | String estática fixa gerada no tratamento de erro `err.code === 1`. |
| **Cidadão - Sinal Indisponível** | "Localização aproximada da foto" | String estática fixa gerada nos demais erros de GPS (`POSITION_UNAVAILABLE`, `TIMEOUT`). |
| **Cidadão - Sem GPS no Aparelho** | "Localização aproximada (dispositivo sem GPS)" | String estática fixa gerada quando `!navigator.geolocation`. |
| **Cidadão - Submissão sem texto** | "Localização registrada via foto" | Fallback de submissão em [RegistrarDemanda.tsx#L204](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/RegistrarDemanda.tsx#L204). |
| **Gestor - Painel Administrativo** | Ex.: "Centro", "São Pedro", "Vila Nova" | **Massa de dados *mockada* (fictícia)** declarada no código-fonte de [Demandas_gestor.tsx#L55-L142](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L55-L142). |

> [!IMPORTANT]
> **Diferenciação Crítica:**
> 1. **Endereço informado manualmente pelo cidadão:** **Não existe atualmente.** A caixa de texto de endereço manual foi eliminada.
> 2. **Endereço obtido automaticamente por geocodificação reversa:** Ocorre exclusivamente no frontend do cidadão via chamada cliente-servidor ao OpenStreetMap. Não há geocodificação ativa no backend em produção.
> 3. **Coordenadas geográficas originais:** São lidas do hardware/SO do dispositivo pelo navegador (`pos.coords.latitude`, `pos.coords.longitude`), enviadas via JSON e salvas no Firestore.

---

## 5. Identificação dos Dados Capturados e Persistidos

### A. Metadados Geográficos na Captura (Frontend do Cidadão)
Ao executar `navigator.geolocation.getCurrentPosition`, a especificação W3C disponibiliza o objeto `GeolocationCoordinates`:

| Propriedade W3C | É Capturada? | É Salva no Estado? | É Enviada à API? | É Persistida no Banco? |
| :--- | :---: | :---: | :---: | :---: |
| `coords.latitude` | **Sim** | **Sim** (`latitude`) | **Sim** | **Sim** (Firestore `latitude`) |
| `coords.longitude` | **Sim** | **Sim** (`longitude`) | **Sim** | **Sim** (Firestore `longitude`) |
| `coords.accuracy` (precisão em m) | **Não** | **Não** (Descartada) | **Não** | **Não** |
| `coords.altitude` | **Não** | **Não** (Descartada) | **Não** | **Não** |
| `coords.altitudeAccuracy` | **Não** | **Não** (Descartada) | **Não** | **Não** |
| `coords.heading` (direção) | **Não** | **Não** (Descartada) | **Não** | **Não** |
| `coords.speed` (velocidade) | **Não** | **Não** (Descartada) | **Não** | **Não** |
| `timestamp` (da leitura GPS) | **Não** | **Não** (Descartada) | **Não** | **Não** |
| **Metadados EXIF da Fotografia** | **Não** | **Não** (Descartada) | **Não** | **Não** |

### B. Modelo e Persistência no Backend
No arquivo [demandaModel.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/models/demandaModel.ts#L3-L18):
```typescript
export interface Demanda {
    id?: string;
    protocolo: string;
    cpf_hash: string;
    cpf_cifrado?: string;
    descricao: string;
    endereco: string;        // Persistido (string formatada ou fallback)
    fotoUrl: string | null;
    latitude: number | null;  // Persistido (ex.: -23.55052)
    longitude: number | null; // Persistido (ex.: -46.63308)
    setor: string | null;
    status: DemandaStatus | string;
    data_criacao: string;
    data_atualizacao?: string;
}
```

No banco de dados (coleção `demandas` do Firestore), o documento contém:
- `endereco`: String (nome da rua gerado pelo Nominatim ou texto de contingência).
- `latitude`: Number ou `null`.
- `longitude`: Number ou `null`.

---

## 6. Análise da Comunicação Frontend / Backend

### A. Fluxo de Criação (`POST /api/demandas`)
- **Contrato:**
  - Requisição: `{ cpf, descricao, endereco, fotoUrl, latitude, longitude }`
  - Resposta (201): `{ sucesso: true, mensagem, protocolo, dados: { ...demanda, cpf: mascarado } }`
- **Integridade:** Coordenadas e endereço trafegam adequadamente.

### B. Fluxo de Consulta pelo Cidadão (`POST /api/cidadao/demandas/detalhe`)
- **Contrato:**
  - Resposta (200): Expõe `endereco`, `latitude`, `longitude`, `fotoUrl`, `status`, `historico`.
- **Integridade:** O backend entrega todos os dados. No entanto, a tela [HomeDemandas.tsx#L438](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/HomeDemandas.tsx#L438) consome apenas `selectedDemanda.endereco`, ignorando completamente as coordenadas e não renderizando mapa.

### C. Fluxo Administrativo (`GET /api/admin/demandas`)
- **Contrato da Rota Backend:**
  - Resposta (200): `{ sucesso: true, quantidade: n, proximoUltimoId: string | null, dados: AdminDemanda[] }`
  - Objeto `AdminDemanda` retornado:
    ```typescript
    {
      id: string,
      protocolo: string,
      descricao: string,
      fotoUrl: string | null,
      latitude: number | null,   // DISPONIBILIZADO
      longitude: number | null,  // DISPONIBILIZADO
      setor: string | null,
      status: string,
      data_criacao: string
      // endereco: NÃO INCLUSO NO MODELO NEM NA RESPOSTA
    }
    ```
- **Consumo no Frontend da Prefeitura:**
  - [Demandas_gestor.tsx#L169](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L169) executa:
    `const response = await fetch('/api/admin/demandas?...')`
  - **Falhas de Comunicação:**
    1. **Sem cabeçalho de autenticação:** A rota backend possui o middleware `router.use(authMiddleware)` ([adminRoutes.ts#L14](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/routes/adminRoutes.ts#L14)). O `fetch` do frontend não envia `Authorization: Bearer <token>`. O backend retorna status `401 Unauthorized`.
    2. **Incompatibilidade de Schema:** O código faz `if (Array.isArray(data) && data.length > 0)`. Como a API responde com um objeto `{ sucesso, quantidade, dados }`, `Array.isArray(data)` é falso mesmo em caso de mock interceptor.
    3. **Divergência Total de Tipos:** A interface `Demanda` em [Demandas_gestor.tsx#L5-L31](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L5-L31) espera campos como `bairro`, `titulo`, `categoria`, `prioridade`, `setorResponsavel`, `prazoResposta`, `responsavel` e `comentarios`. Nenhum desses campos existe em `AdminDemanda`.

---

## 7. Problemas Encontrados (Identificação Individual)

### Problema 1: Geocodificação Reversa Frágil Executada Diretamente no Navegador do Cidadão
- **Descrição:** A resolução de coordenadas para endereço textual é delegada ao cliente web através de chamada `fetch` desprotegida para o serviço público Nominatim.
- **Comportamento Atual:** O navegador do usuário tenta acessar `nominatim.openstreetmap.org`. Se houver bloqueio de rede, latência superior a 3,5 segundos, política de CORS ou rate-limit do OpenStreetMap (que restringe a 1 req/s e proíbe requisições sem `User-Agent` institucional — o que o navegador é impedido de enviar por restrição de segurança W3C), a conversão falha.
- **Comportamento Esperado:** A conversão deve ser uma responsabilidade do backend, executada de forma assíncrona, controlada, com cache geográfico e em conformidade com as políticas do provedor de mapas.
- **Causa Raiz:** Implementação direta em [RegistrarDemanda.tsx#L75-L95](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/RegistrarDemanda.tsx#L75-L95).
- **Evidências Técnicas:**
  ```typescript
  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=18&addressdetails=1`,
    {
      headers: { 'Accept-Language': 'pt-BR' },
      signal: AbortSignal.timeout(3500),
    }
  );
  ```
- **Arquivos Envolvidos:** `frontend/cidadao/src/pages/RegistrarDemanda.tsx`.
- **Impacto para o Cidadão:** Demandas registradas com textos de erro ou coordenadas cruas quando a conexão mobile é lenta.
- **Impacto para o Gestor:** Poluição da base com endereços espúrios como `"Localização GPS (-23.55052, -46.63308)"`.

---

### Problema 2: Poluição Semântica do Campo `endereco` com Mensagens de Erro e Fallbacks
- **Descrição:** Erros de hardware, permissões negadas e coordenadas cruas são gravados diretamente na coluna/campo `endereco` como se fossem logradouros reais.
- **Comportamento Atual:** Caso o cidadão negue o GPS, o sistema grava `endereco = "Localização do anexo (permissão GPS não concedida)"`. Se o GPS falhar, grava `"Localização aproximada da foto"`. Se a geocodificação falhar, grava `"Localização GPS (-23.55, -46.63)"`.
- **Comportamento Esperado:** O campo `endereco` deve conter apenas logradouros válidos ou permanecer nulo/vazio. Metadados de status de captura e origem devem residir em campos próprios (ex.: `origem_localizacao: 'gps' | 'manual' | 'indisponivel'`).
- **Causa Raiz:** Forçar o preenchimento do campo `endereco` para burlar a validação do backend (`if (!endereco) throw AppError`) em [RegistrarDemanda.tsx#L107](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/RegistrarDemanda.tsx#L107) e [demandaController.ts#L42](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/demandaController.ts#L42).
- **Evidências Técnicas:**
  ```typescript
  // RegistrarDemanda.tsx linhas 106-111
  if (err.code === 1) {
    setEndereco('Localização do anexo (permissão GPS não concedida)');
  } else {
    setEndereco('Localização aproximada da foto');
  }
  ```
- **Arquivos Envolvidos:** `frontend/cidadao/src/pages/RegistrarDemanda.tsx`, `backend/src/controllers/demandaController.ts`.
- **Impacto para o Cidadão:** Exibição de mensagens confusas no comprovante de abertura da demanda.
- **Impacto para o Gestor:** Impossibilidade de filtrar ocorrências por logradouro real; relatórios municipais agregam strings de erro como se fossem ruas da cidade.

---

### Problema 3: Amputação do Campo `endereco` no Repositório Administrativo do Backend
- **Descrição:** O backend armazena o endereço no Firestore, mas o descarta propositalmente na camada de consulta do administrador.
- **Comportamento Atual:** O método `listarTodasDemandas` e `buscarDemandaPorIdAdmin` leem o documento do Firestore, mas não incluem `data.endereco` no objeto `AdminDemanda`.
- **Comportamento Esperado:** O backend deve fornecer ao gestor tanto as coordenadas quanto o endereço resolvido.
- **Causa Raiz:** Definição restritiva da interface `AdminDemanda` em [adminDemandaModel.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/models/adminDemandaModel.ts#L1-L11) e do mapper em [adminDemandaRepository.ts#L60-L73](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/adminDemandaRepository.ts#L60-L73).
- **Evidências Técnicas:**
  ```typescript
  // adminDemandaRepository.ts
  const demandas: AdminDemanda[] = docs.map(doc => {
      const data = doc.data();
      return {
          id: doc.id,
          protocolo: data.protocolo,
          descricao: data.descricao,
          fotoUrl: data.fotoUrl ?? null,
          latitude: data.latitude ?? null,
          longitude: data.longitude ?? null,
          setor: data.setor ?? null,
          status: data.status,
          data_criacao: data.data_criacao,
          // data.endereco É IGNORADO!
      };
  });
  ```
- **Arquivos Envolvidos:** `backend/src/models/adminDemandaModel.ts`, `backend/src/repositories/adminDemandaRepository.ts`.
- **Impacto para o Cidadão:** O gestor não tem acesso ao endereço de referência da solicitação.
- **Impacto para o Gestor:** Mesmo que a interface estivesse conectada, o gestor não receberia o endereço cadastrado.

---

### Problema 4: Desconexão Total e Operação por Mock na Interface do Gestor
- **Descrição:** A página de gerenciamento de demandas da prefeitura opera exclusivamente sobre dados falsos (*mock* estático embutido).
- **Comportamento Atual:** A requisição HTTP falha silenciosamente por falta de autenticação (JWT) e incompatibilidade de tipos. A interface exibe sempre as 5 demandas fictícias criadas no código-fonte.
- **Comportamento Esperado:** A interface deve enviar o token JWT no cabeçalho `Authorization`, tratar o formato canônico `{ sucesso: true, dados: [...] }` e renderizar as demandas reais da base.
- **Causa Raiz:** Ausência de integração real e falta de autenticação em [Demandas_gestor.tsx#L169-L179](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L169-L179).
- **Evidências Técnicas:**
  ```typescript
  // Demandas_gestor.tsx linhas 169-178
  const response = await fetch(`/api/admin/demandas?${queryParams.toString()}`);
  if (response.ok) {
    const data = await response.json();
    if (Array.isArray(data) && data.length > 0) { // data é { sucesso, dados }, logo falha!
      setDemandas(data);
    }
  }
  // Cai no catch: console.log('Utilizando mock de dados para demandas.');
  ```
- **Arquivos Envolvidos:** `frontend/prefeitura/src/pages/Demandas_gestor.tsx`.
- **Impacto para o Cidadão:** Nenhuma demanda registrada pelo cidadão é visualizada pela equipe da prefeitura através dessa tela.
- **Impacto para o Gestor:** O gestor visualiza dados de bairros estáticos ("Centro", "São Pedro"), acreditando se tratar de informações reais.

---

### Problema 5: Ausência Completa de Componentes e Bibliotecas de Mapa
- **Descrição:** Não existe nenhuma implementação cartográfica no frontend da prefeitura.
- **Comportamento Atual:** O gestor visualiza apenas textos e ícones decorativos de alfinete (SVG inline).
- **Comportamento Esperado:** Existência de um visualizador de mapas (ex.: Leaflet/OpenStreetMap) que plote os pontos geográficos correspondentes às ocorrências que possuem `latitude` e `longitude`.
- **Causa Raiz:** O projeto `frontend/prefeitura` não possui dependências de mapas no [package.json](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/package.json#L12-L16) nem qualquer componente React com elementos `<canvas>`, `<iframe>` ou tags de mapa.
- **Evidências Técnicas:**
  Dependências em `frontend/prefeitura/package.json`:
  ```json
  "dependencies": {
    "react": "^19.2.5",
    "react-dom": "^19.2.5",
    "react-router-dom": "^7.18.3"
  }
  ```
- **Arquivos Envolvidos:** `frontend/prefeitura/package.json`, `frontend/prefeitura/src/pages/Demandas_gestor.tsx`.
- **Impacto para o Gestor:** Impossibilidade de planejar rotas, identificar aglomeração geográfica de demandas ou visualizar o ponto exato da ocorrência no território municipal.

---

### Problema 6: Desacoplamento Temporal e Geográfico entre a Foto e as Coordenadas
- **Descrição:** As coordenadas capturadas refletem o local físico do dispositivo no instante em que o arquivo é selecionado no formulário, não o local onde a fotografia foi capturada.
- **Comportamento Atual:** Se o cidadão fotografa um buraco na rua durante a manhã e preenche o aplicativo à noite em sua residência, o aplicativo captura o GPS de sua residência.
- **Comportamento Esperado:** A aplicação deve extrair os metadados EXIF da imagem (se disponíveis) ou alertar o cidadão sobre a necessidade de confirmar a localização, oferecendo a possibilidade de conferência no mapa ou digitação de referência.
- **Causa Raiz:** Acoplamento ingênuo do evento `onChange` do `<input type="file">` ao método `navigator.geolocation.getCurrentPosition()` sem leitura de metadados da imagem ou confirmação do usuário.
- **Evidências Técnicas:** [RegistrarDemanda.tsx#L132-L133](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/RegistrarDemanda.tsx#L132-L133).
- **Impacto para o Cidadão e Gestor:** Ocorrências atribuídas a locais completamente errados (ex.: equipes da prefeitura despachadas para a residência do cidadão em vez do logradouro danificado).

---

### Problema 7: Descarte Total do Indicador de Precisão (`accuracy`)
- **Descrição:** A acurácia do sinal GPS é completamente ignorada pelo sistema.
- **Comportamento Atual:** Coordenadas com raio de incerteza de 3 metros (GPS satelital de alta precisão) e coordenadas com incerteza de 5.000 metros (triangulação de torre celular ou IP fixo de provedor) são tratadas com o mesmo grau de veracidade.
- **Comportamento Esperado:** O sistema deve registrar `pos.coords.accuracy` (em metros). Caso a precisão seja ruim (ex.: > 100m), deve sinalizar ao usuário e ao gestor que se trata de uma localização aproximada.
- **Causa Raiz:** [RegistrarDemanda.tsx#L68-L71](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/RegistrarDemanda.tsx#L68-L71) extrai apenas `latitude` e `longitude`.
- **Evidências Técnicas:** Ausência de `accuracy` em `Demanda`, `AdminDemanda` e no payload de envio.

---

## 8. Causa Técnica Comprovada de Cada Problema

| Item | Problema | Causa Raiz Técnica Comprovada |
| :---: | :--- | :--- |
| **P1** | Geocodificação no browser | Execução de `fetch('https://nominatim.openstreetmap.org/...')` na thread do cliente em [RegistrarDemanda.tsx#L75](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/RegistrarDemanda.tsx#L75), sem User-Agent válido e sujeito a restrições de CORS e rate limit. |
| **P2** | Strings de erro em `endereco` | Injeção de literais em `setEndereco(...)` ([RegistrarDemanda.tsx#L107](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/RegistrarDemanda.tsx#L107)) para satisfazer a validação mandatória de [demandaController.ts#L42](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/demandaController.ts#L42). |
| **P3** | `endereco` omitido na API Admin | Omissão intencional da propriedade no mapper de [adminDemandaRepository.ts#L60-L73](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/adminDemandaRepository.ts#L60-L73) e no tipo [adminDemandaModel.ts#L1-L11](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/models/adminDemandaModel.ts#L1-L11). |
| **P4** | Gestor preso em dados mockados | Requisição `fetch('/api/admin/demandas')` não autenticada e rejeitada por `authMiddleware`, somada à validação inadequada `Array.isArray(data)` em [Demandas_gestor.tsx#L169-L178](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx#L169-L178). |
| **P5** | Gestor sem visualização em mapa | Inexistência de biblioteca de mapas no `package.json` de `frontend/prefeitura` e ausência de componentes de renderização cartográfica. |
| **P6** | Coordenadas não refletem a ocorrência | Disparo de `getCurrentPosition()` na seleção do arquivo da foto em vez de leitura de geolocalização EXIF ou conferência manual. |
| **P7** | Descarte da precisão métrica | `pos.coords.accuracy` descartado no callback de sucesso de [RegistrarDemanda.tsx#L67-L72](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/RegistrarDemanda.tsx#L67-L72). |

---

## 9. Arquivos, Funções, Componentes, Endpoints e Estruturas Envolvidos

### Frontend do Cidadão (`frontend/cidadao`)
- **[src/pages/RegistrarDemanda.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/RegistrarDemanda.tsx):**
  - Função `handleObterLocalizacaoAutomatica`: Captura coordenadas e invoca Nominatim.
  - Função `handleSelecionarFoto`: Dispara a captura ao selecionar arquivo.
  - Função `handleEnviar`: Monta o payload com coordenadas e endereço formatado/fallback.
- **[src/services/demandaService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/services/demandaService.ts):**
  - Interface `CriarDemandaPayload`: Define tipagem com `endereco`, `latitude` e `longitude`.
  - Método `criar`: Valida obrigatoriedade de endereço e dispara `POST /api/demandas`.
- **[src/pages/HomeDemandas.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/HomeDemandas.tsx):**
  - Exibe apenas o campo `endereco` textual; ignora latitude e longitude na visualização.

### Frontend da Prefeitura (`frontend/prefeitura`)
- **[src/pages/Demandas_gestor.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx):**
  - Estado `demandas` (inicializado com 5 objetos estáticos de teste).
  - `useEffect`: Executa `fetch('/api/admin/demandas')` sem autenticação.
  - Elementos visuais nas linhas 433 e 521: Renderizam `{item.bairro}` com ícone de pin estático.
- **[package.json](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/package.json):**
  - Lista de dependências sem qualquer biblioteca de mapas.

### Backend (`backend/src`)
- **[routes/demandaRoutes.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/routes/demandaRoutes.ts):** Rota `POST /api/demandas`.
- **[controllers/demandaController.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/demandaController.ts):** Função `criarDemanda` (valida obrigatoriedade de `endereco`).
- **[services/demandaService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/demandaService.ts):** Função `registrarDemanda` (monta entidade `Demanda`).
- **[models/demandaModel.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/models/demandaModel.ts):** Interface `Demanda` com `latitude`, `longitude`, `endereco`.
- **[repositories/demandaRepository.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/demandaRepository.ts):** Função `salvarDemanda` (grava no Firestore).
- **[routes/adminRoutes.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/routes/adminRoutes.ts):** Rota `GET /api/admin/demandas` protegida por `authMiddleware`.
- **[controllers/adminDemandaController.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/adminDemandaController.ts):** Função `listarDemandas`.
- **[models/adminDemandaModel.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/models/adminDemandaModel.ts):** Interface `AdminDemanda` (omite `endereco`).
- **[repositories/adminDemandaRepository.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/adminDemandaRepository.ts):** Funções `listarTodasDemandas` e `buscarDemandaPorIdAdmin`.
- **[controllers/cidadaoDemandaController.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/cidadaoDemandaController.ts):** Função `obterDetalheDemanda` (retorna `endereco`, `latitude`, `longitude`).

---

## 10. Comportamento Esperado

Em uma arquitetura robusta e coesa para o Fala Cidadão:

1. **Captura no Dispositivo:**
   - Ao capturar ou selecionar uma foto, o frontend lê primeiramente os metadados EXIF da imagem (se existentes). Se houver coordenadas gravadas no arquivo, utiliza-as.
   - Caso contrário, solicita o GPS do aparelho e armazena: `latitude`, `longitude`, `precisao_metros` e `timestamp_captura`.
   - O cidadão é informado de forma transparente sobre a localização capturada e tem a opção de confirmar ou ajustar caso esteja reportando um fato ocorrido em outro local.
2. **Geocodificação Reversa Centralizada no Backend:**
   - O frontend envia apenas as coordenadas brutas e a precisão para o backend (`POST /api/demandas`).
   - O backend é o único responsável por consultar o serviço de geocodificação reversa (seja Nominatim com fila e cache persistente, Google Geocoding ou Mapbox).
   - O endereço obtido é armazenado em campo específico de endereço derivado (`endereco_formatado`), preservando `latitude` e `longitude` como verdade imutável.
   - Se o serviço de geocodificação estiver fora do ar, **a demanda é registrada com sucesso** com suas coordenadas válidas, e uma tarefa de segundo plano (*background job* ou rotina agendada) resolve o endereço posteriormente.
3. **Contrato de API Administrativa Consistente:**
   - O modelo `AdminDemanda` inclui: `endereco`, `latitude`, `longitude` e `precisao_metros`.
   - A interface do gestor autentica-se com token JWT, consome os dados reais da API e lida adequadamente com paginação e erros.
4. **Visualização Cartográfica no Painel do Gestor:**
   - A tela de demandas do gestor disponibiliza um mapa interativo integrado (ex.: Leaflet com camadas OpenStreetMap).
   - Ocorrências com coordenadas válidas são plotadas com marcadores (pins coloridos por setor ou status).
   - Ocorrências com baixa precisão ou sem coordenadas são devidamente sinalizadas, sem quebrar a interface.

---

## 11. Recomendações de Correção

Apresentam-se as diretrizes recomendadas para o plano de ação futuro (sem implementação imediata):

### Fase 1: Saneamento de Dados e Contratos no Backend
1. **Atualizar Modelo `AdminDemanda`:** Adicionar `endereco: string | null` e `precisao: number | null` à interface em `adminDemandaModel.ts`.
2. **Ajustar Projeção em `adminDemandaRepository.ts`:** Mapear `data.endereco` e `data.precisao` em `listarTodasDemandas` e `buscarDemandaPorIdAdmin`.
3. **Flexibilizar Validação de Endereço em `demandaController.ts`:** Permitir que `endereco` seja opcional caso existam `latitude` e `longitude` válidas.

### Fase 2: Geocodificação Reversa Confiável no Backend
1. **Transferir a Geocodificação para o Backend:** Incorporar o serviço de geocodificação reversa com controle de taxa (máximo 1 req/s para Nominatim conforme a *Nominatim Usage Policy*), User-Agent institucional e cache persistente de endereços.
2. **Eliminar Fallbacks em String:** Nunca preencher o campo `endereco` com literais de erro como `"Localização aproximada da foto"` ou `"Localização do anexo (permissão GPS não concedida)"`.

### Fase 3: Integração Real do Frontend da Prefeitura
1. **Corrigir Autenticação e Consumo:** Ajustar `Demandas_gestor.tsx` para enviar o cabeçalho `Authorization: Bearer <token>` em suas requisições HTTP e tratar o payload `{ sucesso: true, dados: [...] }`.
2. **Compatibilizar Tipagem do Gestor:** Harmonizar a interface `Demanda` do frontend da prefeitura com a entidade retornada pelo backend (`protocolo`, `descricao`, `setor`, `status`, `endereco`, `latitude`, `longitude`, `fotoUrl`).

### Fase 4: Implementação do Componente de Mapa no Painel do Gestor
1. **Adicionar Dependência Cartográfica:** Instalar biblioteca leve e livre de custos de API (ex.: `leaflet` e `@types/leaflet`, ou pacote React compatível).
2. **Criar Componente `MapaDemanda` / `MapaDemandas`:**
   - No detalhe da demanda: Exibir um minimapa centrado nas coordenadas da ocorrência com marcador no ponto exato.
   - Na lista geral: Disponibilizar modo de visualização em mapa com agrupamento de pontos (*clustering*).
   - Fallback gracioso: Caso a demanda não possua coordenadas, exibir uma caixa informativa: *"Localização geográfica não disponível para esta demanda"*.

---

## 12. Riscos e Impactos de uma Eventual Alteração

| Área | Risco Identificado | Severidade | Medida de Mitigação |
| :--- | :--- | :---: | :--- |
| **Banco de Dados** | Demandas legadas possuem strings de erro gravadas no campo `endereco`. | Média | Criar script de higienização ou manter compatibilidade na exibição (verificar se `endereco` inicia com `"Localização GPS"` ou `"Localização do anexo"`). |
| **Consumo de API Externa** | Bloqueio de IP da prefeitura por requisições excessivas ao OpenStreetMap/Nominatim. | Alta | Implementar cache geográfico (granularidade de ~10m) e fila estrita de 1 req/s no backend, ou adotar serviço com chave de API dedicada. |
| **Segurança e Privacidade** | Exposição inadvertida de localização residencial de cidadãos que fotografaram de dentro de casa. | Média | Aplicar termos de uso e permitir que o cidadão revise ou oculte numeração exata em demandas sensíveis. |
| **Frontend Prefeitura** | Quebra de layout caso a transição dos dados mockados para os dados reais não forneça todos os campos visuais esperados. | Média | Mapear valores padrão (*defaults*) para campos como `prioridade` e `prazoResposta` enquanto não forem modelados no backend. |

---

## 13. Testes Necessários para Validar uma Futura Correção

1. **Testes Unitários:**
   - Validação de entrada em `demandaController`: aprovação de requisição contendo apenas coordenadas válidas sem endereço textual.
   - Mapeamento em `adminDemandaRepository`: confirmação de que `endereco`, `latitude` e `longitude` são retornados no DTO.
   - Resiliência da geocodificação: teste do serviço com simulação de timeout e erro 500 do provedor de mapas.
2. **Testes de Integração:**
   - Fluxo completo `POST /api/demandas` -> Persistência no Firestore -> Leitura via `GET /api/admin/demandas`.
   - Validação da autenticação JWT na rota administrativa.
3. **Testes End-to-End e de Interface (Cidadão e Gestor):**
   - Simulação de registro com GPS ativado em dispositivo móvel real ou emulador.
   - Simulação de registro com GPS negado pelo usuário.
   - Simulação de registro sem conexão com a internet (PWA/Offline).
   - Renderização do mapa no painel do gestor com coordenadas válidas.
   - Renderização correta da mensagem de ausência de coordenadas para demandas legadas.

---
*Relatório técnico estruturado para subsidiar as tomadas de decisão da equipe de engenharia e planejamento de sprints do projeto Fala Cidadão.*
