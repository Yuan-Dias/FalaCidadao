# IMPLEMENTAÇÃO — LOCALIZAÇÃO E ENDEREÇO DAS DEMANDAS | FALA CIDADÃO
**Relatório Técnico de Engenharia de Software e Arquitetura de Solução**

**Data:** 20 de Novembro de 2026  
**Responsável:** Engenheiro de Software Sênior e Arquiteto de Software  
**Repositório:** `C:\Users\Yuan\Desktop\Projetos\FalaCidadao`  
**Branch:** `main`  
**Status da Implementação:** Concluído com 100% dos testes e builds aprovados.

---

## 1. Arquitetura Encontrada

Antes desta intervenção, o fluxo de localização e endereço apresentava inconsistências arquiteturais e violações funcionais críticas:

1. **Acoplamento Forçado entre Foto e GPS:** Em `RegistrarDemanda.tsx`, o ato de selecionar ou tirar uma fotografia disparava automaticamente a captura de geolocalização do dispositivo (`handleObterLocalizacaoAutomatica()`), sem consentimento expresso e sem opção de desvinculação. A localização do aparelho no momento do upload era equivocadamente atribuída como a localização exata do fato fotografado.
2. **Poluição de Dados no Campo `endereco`:** Caso o cidadão negasse a permissão de GPS, houvesse timeout ou o serviço Nominatim falhasse, o frontend injetava strings sintéticas de erro no campo de endereço, tais como:
   - `"Localização do anexo (permissão GPS não concedida)"`
   - `"Localização GPS (-16.37210, -39.57560)"`
   - `"Localização aproximada da foto"`
   Essas mensagens eram gravadas no Firestore e exibidas aos gestores como se fossem o endereço real da ocorrência.
3. **Ausência de Campo de Endereço Editável:** O cidadão não dispunha de um campo textual para digitar manualmente o logradouro ou corrigir eventuais imprecisões da geocodificação reversa. O endereço era apresentado em um badge estático somente leitura.
4. **Descarte de Metadados de Precisão:** A precisão estimada do sensor (`accuracy`, em metros) e a rastreabilidade da origem do dado (`origem_endereco`) eram descartadas tanto no frontend quanto no backend.
5. **Obrigatoriedade Indevida no Backend:** O controlador `demandaController.ts` rejeitava qualquer requisição sem endereço preenchido (`E_ENDERECO_OBRIGATORIO`), violando o princípio de que a localização em manifestações municipais pode ser opcional (ex.: elogios, reclamações gerais de atendimento, ou solicitações sem local físico fixo).
6. **Apresentação Indiferenciada no Painel do Gestor:** Na interface administrativa (`Demandas_gestor.tsx`), a ausência de endereço textual não era distinguida da ausência de coordenadas GPS.

---

## 2. Arquivos Alterados e Justificativa

| Arquivo | Camada | Justificativa Técnica da Alteração |
| :--- | :--- | :--- |
| [`shared/contracts/erros.ts`](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/shared/contracts/erros.ts) | Shared | Adicionado código de erro canônico `E_COORDENADAS_INVALIDAS` para falhas de validação de latitude, longitude e precisão. |
| [`backend/src/models/demandaModel.ts`](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/models/demandaModel.ts) | Backend (Model) | Tornou `endereco` opcional (`string \| null`), adicionou `origem_endereco?: 'manual' \| 'geocodificacao' \| null` e `accuracy?: number \| null`. |
| [`backend/src/models/adminDemandaModel.ts`](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/models/adminDemandaModel.ts) | Backend (Model) | Adicionados `origem_endereco` e `accuracy` ao contrato administrativo. |
| [`backend/src/repositories/adminDemandaRepository.ts`](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/adminDemandaRepository.ts) | Backend (Repository) | Função `paraAdminDemanda` mapeia `accuracy` e `origem_endereco`, tratando ausência em registros antigos com fallback seguro para `null`. |
| [`backend/src/services/demandaService.ts`](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/services/demandaService.ts) | Backend (Service) | Função `registrarDemanda` normaliza coordenadas, valida `accuracy >= 0`, trata strings vazias de endereço como `null` e persiste `origem_endereco`. |
| [`backend/src/controllers/demandaController.ts`](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/demandaController.ts) | Backend (Controller) | Remoção da obrigatoriedade de `endereco`; validação de integridade paritária de coordenadas (lat e lon juntas, lat em [-90, 90], lon em [-180, 180]); sanitização com `accuracy` e `origem_endereco`. |
| [`backend/src/controllers/cidadaoDemandaController.ts`](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/cidadaoDemandaController.ts) | Backend (Controller) | Detalhe da demanda para o cidadão retorna `endereco` real ou `null` (sem strings artificiais), expondo `accuracy` e `origem_endereco`. |
| [`backend/src/routes/demandaRoutes.ts`](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/routes/demandaRoutes.ts) | Backend (Routes) | Atualização da documentação OpenAPI/Swagger refletindo campos opcionais e novas propriedades. |
| [`frontend/cidadao/src/services/geocodificacaoService.ts`](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/services/geocodificacaoService.ts) | Frontend Cidadão | **Novo serviço:** Encapsula geocodificação reversa via Nominatim com cache em memória (TTL 5 min), cancelamento de requisições anteriores via `AbortController`, timeout de 4s e retorno estrito de `null` em caso de erro. |
| [`frontend/cidadao/src/services/demandaService.ts`](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/services/demandaService.ts) | Frontend Cidadão | Atualização dos tipos `CriarDemandaPayload` e `DemandaDetalhe`; remoção da trava que exigia endereço preenchido; envio de `accuracy` e `origem_endereco`. |
| [`frontend/cidadao/src/pages/RegistrarDemanda.tsx`](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/RegistrarDemanda.tsx) | Frontend Cidadão | Desacoplamento da foto e GPS; ação explícita "Usar minha localização atual"; campo de texto de endereço 100% editável; feedbacks visuais para permissão negada, sinal indisponível e sucesso; dica contextual para locais físicos. |
| [`frontend/cidadao/src/pages/ConfirmacaoProtocolo.tsx`](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/ConfirmacaoProtocolo.tsx) | Frontend Cidadão | Exibe coordenadas e precisão quando disponíveis, além do endereço formatado. |
| [`frontend/cidadao/src/pages/HomeDemandas.tsx`](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/HomeDemandas.tsx) | Frontend Cidadão | Detalhe da demanda exibe endereço textual e coordenadas GPS de forma estruturada e independente. |
| [`frontend/prefeitura/src/pages/Demandas_gestor.tsx`](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx) | Frontend Prefeitura | Apresentação administrativa clara: distingue endereço ausente de GPS ausente; exibe badges de origem ("Geocodificado" vs "Informado pelo munícipe"); exibe precisão estimada em metros (`±15m`); link direto para Google Maps. |
| [`backend/test/controllers/demandaLocalizacao.test.ts`](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/test/controllers/demandaLocalizacao.test.ts) | Testes (Backend) | **Nova suíte:** 7 testes cobrindo validações de limites de coordenadas, pares lat/lon, precisão negativa, tipo de dados e sanitização. |
| [`frontend/cidadao/test/geocodificacaoService.test.ts`](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/test/geocodificacaoService.test.ts) | Testes (Cidadão) | **Nova suíte:** 5 testes cobrindo formatação de logradouro, tratamento de erro 500, timeout de rede, cache em memória e coordenadas inválidas. |
| [`frontend/cidadao/test/demandaService.test.ts`](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/test/demandaService.test.ts) | Testes (Cidadão) | Atualização da suíte para cobrir cadastro sem GPS e sem endereço, GPS sem endereço, endereço sem GPS e preservação de `origem_endereco`. |

---

## 3. Comportamento Implementado

### 3.1 Experiência do Munícipe (Frontend Cidadão)
1. **Consentimento e Ação Explícita de GPS:**
   - O munícipe agora clica no botão dedicado **"Usar minha localização atual"**.
   - A captura de foto **não** dispara mais o GPS de forma oculta.
   - Enquanto obtém as coordenadas, é exibido feedback de carregamento (*"Obtendo coordenadas do dispositivo..."*).
2. **Tratamento Resiliente de Permissões e Falhas:**
   - **Permissão Negada:** A interface exibe aviso amigável: *"Permissão negada. Você pode preencher o endereço manualmente abaixo."* e permite envio imediato.
   - **Sinal Indisponível/Timeout:** Informa que o sinal de satélite não foi obtido, sem bloquear o formulário.
   - **Nenhum erro é injetado no campo de endereço.**
3. **Endereço Textual Independente e Editável:**
   - O campo de endereço é um `<input type="text">` editável.
   - Quando o GPS obtém coordenadas, a geocodificação reversa tenta preencher o logradouro sugerido e marca `origem_endereco = 'geocodificacao'`.
   - O cidadão pode alterar qualquer caractere do endereço sugerido ou digitar um endereço próprio a qualquer momento. Caso altere, `origem_endereco` passa automaticamente para `'manual'`.
   - Se o cidadão não preencher endereço nem acionar GPS, o cadastro é concluído com ambos como `null`. Um aviso educativo suave sugere que informar o local facilita a vistoria de problemas em vias públicas.
4. **Precisão Estimada (`accuracy`):**
   - Ao obter as coordenadas, o badge visual indica a margem de erro estimada pelo hardware (ex.: `±8m`).
   - O cidadão pode clicar no ícone de "X" para remover a localização capturada caso não queira mais enviá-la.

### 3.2 Painel Administrativo (Gestor Municipal)
1. **Distinção entre Endereço e Coordenadas:**
   - **Endereço Textual:** Mostra o texto real informado ou geocodificado. Se ausente, exibe *"Endereço textual não informado"*.
   - **Badge de Rastreabilidade:** Distingue visualmente `Geocodificado` de `Informado pelo munícipe`.
   - **Coordenadas GPS:** Se existirem, mostra `Lat: -16.37210, Lon: -39.57560 (±12m)` e o link para visualização no mapa. Se inexistentes, exibe *"Coordenadas GPS não informadas"*.
2. **Listagem Lateral:**
   - Na lista de demandas, prioriza o endereço textual. Se não houver endereço, exibe as coordenadas `GPS: -16.3721, -39.5756`. Se não houver nenhum dos dois, exibe *"Sem localização informada"*.

---

## 4. Alterações no Contrato de Dados

### 4.1 Payload de Criação (`POST /api/demandas`)
```json
{
  "cpf": "52998224725",
  "descricao": "Buraco de grandes dimensões na pista",
  "endereco": "Rua das Flores, nº 120 - Centro, Eunápolis", // Opcional (string | null)
  "origem_endereco": "geocodificacao",                   // Opcional ("manual" | "geocodificacao" | null)
  "fotoUrl": "https://...",                              // Opcional (string | null)
  "latitude": -16.37210,                                 // Opcional (number | null)
  "longitude": -39.57560,                                // Opcional (number | null)
  "accuracy": 12.5                                       // Opcional (number | null)
}
```

### 4.2 Regras de Validação no Backend
1. **Latitude e Longitude:** Se uma for enviada, a outra é obrigatória. Ambas devem ser numéricas com limites `-90 <= latitude <= 90` e `-180 <= longitude <= 180`. Caso contrário, retorna `400` com código `E_COORDENADAS_INVALIDAS`.
2. **Precisão (`accuracy`):** Deve ser numérica e maior ou igual a `0`. Valores negativos resultam em `E_COORDENADAS_INVALIDAS`.
3. **Endereço:** Se fornecido, deve ser string. Espaços em branco nas extremidades são truncados (`trim()`). Strings vazias são normalizadas para `null`.
4. **Origem:** Se `endereco` for nulo, `origem_endereco` é persistido como `null`. Se `endereco` for válido, aceita `'geocodificacao'` ou `'manual'` (padrão `'manual'`).

### 4.3 Estrutura no Firestore (`demandas/{id}`)
- `latitude`: `number | null`
- `longitude`: `number | null`
- `accuracy`: `number | null`
- `endereco`: `string | null`
- `origem_endereco`: `'manual' | 'geocodificacao' | null`

---

## 5. Estratégia de Geocodificação Adotada e Justificativa

### 5.1 Análise Técnica da Solução
Avaliou-se a possibilidade de manter a geocodificação no frontend ou migrá-la para o backend:

| Critério | Chamada pelo Frontend (Cliente) | Chamada pelo Backend (Servidor) | Decisão Adotada |
| :--- | :--- | :--- | :--- |
| **Política do Nominatim / OSM** | Permite consultas pontuais interativas sob demanda do usuário final. | Exige IP estático do servidor, limite global de 1 req/s para toda a cidade (gargalo sob picos). | **Frontend Cidadão com serviço isolado e cache.** |
| **Identificação (`User-Agent`)** | O navegador proíbe manipulação de `User-Agent` via `fetch`, mas o Nominatim aceita requisições CORS de origens confiáveis com `Accept-Language`. | Pode enviar `User-Agent` com e-mail institucional. | O serviço cliente inclui cache local para evitar duplicidade de chamadas. |
| **Latência e Experiência do Munícipe** | Imediata ao clique de captura; preenchimento assíncrono que não trava a digitação do cidadão. | Adicionaria mais um hop de rede móvel (Cliente -> Backend -> OSM -> Backend -> Cliente). | **Frontend assíncrono** com indicação visual *"Buscando endereço..."*. |
| **Privacidade** | Apenas as coordenadas da ocorrência pontual são enviadas pelo cliente. | O backend concentraria todas as coordenadas dos munícipes antes da manifestação ser salva. | Chamada pontual direta sem persistência prévia. |
| **Comportamento em Falha / Timeout** | Falhas de rede ou timeout (4s) não interrompem o fluxo: retornam `null` e o munícipe pode digitar o endereço. | Se o backend falhar ao geocodificar, poderia atrasar a criação da demanda. | **Fallback seguro**: `geocodificacaoService` retorna estritamente `null`. |

### 5.2 Otimizações Implementadas no `geocodificacaoService.ts`
- **Cache em Memória com Tolerância Geográfica:** Coordenadas arredondadas para 4 casas decimais (~11 metros) são cacheadas com TTL de 5 minutos, evitando re-consultas se o cidadão clicar novamente no botão.
- **Cancelamento Atômico (`AbortController`):** Se o usuário recapturar a localização, a requisição anterior em voo é cancelada imediatamente.
- **Sem Strings Artificiais:** Se o serviço estiver fora do ar ou o tempo esgotar, **nenhuma string de erro** é atribuída ao campo.

---

## 6. Testes Executados e Resultados

### 6.1 Backend (`demandaLocalizacao.test.ts` e suíte completa)
- **Comando:** `npm --prefix backend test`
- **Resultados:**
  - 44 suítes de teste executadas.
  - **171 testes aprovados / 0 falhas**.
  - Duração: 27.13s.
- **Cenários Validados:**
  - Latitude informada sem longitude (rejeitada com 400 `E_COORDENADAS_INVALIDAS`).
  - Longitude informada sem latitude (rejeitada com 400 `E_COORDENADAS_INVALIDAS`).
  - Coordenadas fora dos limites [-90, 90] e [-180, 180] (rejeitadas).
  - Precisão negativa (rejeitada com 400 `E_COORDENADAS_INVALIDAS`).
  - Tipo inválido para endereço (rejeitado com 400 `E_REQUISICAO_INVALIDA`).
  - Sanitização de retorno preservando coordenadas, precisão e origem de endereço.
  - Compatibilidade com demandas legadas (campos ausentes resultam em `null` sem quebras).

### 6.2 Frontend Cidadão (`demandaService.test.ts` e `geocodificacaoService.test.ts`)
- **Comando:** `npm --prefix frontend/cidadao test`
- **Resultados:**
  - 10 suítes de teste executadas.
  - **26 testes aprovados / 0 falhas**.
  - Duração: 2.11s.
- **Cenários Validados:**
  - Demanda sem GPS e sem endereço (ambos opcionais) enviada com sucesso com valores `null`.
  - Demanda com endereço manual e sem GPS.
  - Demanda com GPS e sem endereço (endereço normalizado para `null`).
  - Preservação da origem `geocodificacao`.
  - Formatação precisa de logradouro a partir do retorno Nominatim.
  - Resiliência do serviço de geocodificação diante de erros 500 e timeout de rede.
  - Cache de coordenadas evitando chamadas duplicadas.

### 6.3 Frontend Prefeitura
- **Comando:** `npx tsx --test frontend/prefeitura/test/**/*.test.ts`
- **Resultados:**
  - 4 suítes de teste executadas.
  - **35 testes aprovados / 0 falhas**.
  - Duração: 607ms.

---

## 7. Builds e Resultados de Compilação

Todos os projetos do monorepo foram submetidos aos processos de build de produção (`tsc` e `vite build`):

| Projeto | Comando | Resultado | Código de Saída |
| :--- | :--- | :--- | :---: |
| **Backend** | `npm --prefix backend run build` | Compilação TypeScript concluída com sucesso sem erros. | `0` |
| **Frontend Cidadão** | `npm --prefix frontend/cidadao run build` | 104 módulos compilados; assets e PWA ServiceWorker gerados. | `0` |
| **Frontend Prefeitura** | `npm --prefix frontend/prefeitura run build` | 42 módulos compilados; bundle otimizado com sucesso. | `0` |

---

## 8. Limitações ou Pendências

1. **Dependência de Conectividade do Nominatim:** Por utilizar o endpoint público do OpenStreetMap, em momentos de indisponibilidade externa da infraestrutura OSM o preenchimento automático de logradouro não funcionará, cabendo ao cidadão a digitação manual. No futuro, pode-se avaliar a contratação de uma API corporativa com SLA (como Google Maps Geocoding API ou Mapbox) ou serviço municipal dedicado.
2. **Mapas Interativos Incorporados:** O painel administrativo atualmente direciona para o Google Maps via link externo em nova aba com as coordenadas geográficas. Caso a gestão solicite no futuro a renderização de mapas interativos dentro do próprio painel (Leaflet / OpenLayers), a inclusão da dependência deve ser homologada previamente.

---

## 9. Riscos de Compatibilidade com Registros Antigos

1. **Documentos Legados no Firestore:** Demandas antigas criadas antes desta implementação não possuem os atributos `accuracy` e `origem_endereco`, e algumas podem possuir `endereco` como string vazia ou conter as antigas mensagens de fallback (ex.: `"Localização do anexo..."`).
   - **Mitigação Implementada:** O repositório administrativo (`paraAdminDemanda`) e o controlador do cidadão tratam todos os campos com coalescência nula (`?? null`). Demandas sem coordenadas ou sem endereço são renderizadas elegantemente com os rótulos de *"não informado"*, sem ocasionar `TypeError` ou quebrar a interface administrativa.
   - **Preservação de Dados:** Nenhuma migração destrutiva em massa foi realizada no Firestore, assegurando conformidade estrita com o princípio de integridade histórica dos dados.
