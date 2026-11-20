# RELATÓRIO DE IMPLEMENTAÇÃO — AUTOCOMPLETE DE ENDEREÇO, GPS E MAPA INTERATIVO DO CIDADÃO

**Data:** 20 de novembro de 2026  
**Projeto:** Fala Cidadão  
**Escopo:** Frontend Cidadão (`frontend/cidadao`)  
**Commit Base:** `073e659` (`feat(localizacao): tornar endereco e geolocalizacao opcionais`)  
**Status da Implementação:** Concluída, validada e coberta por testes automatizados (42/42 testes passando).

---

## 1. Sumário Executivo

Foi implementada com sucesso a experiência completa e unificada de localização no formulário de registro de manifestações do cidadão (`frontend/cidadao/src/pages/RegistrarDemanda.tsx`).

A solução atende integralmente às diretrizes funcionais e técnicas estabelecidas:
1. **Opcionalidade estrita:** O cidadão continua podendo registrar demandas sem fornecer localização (sem GPS e sem endereço textual).
2. **Autocomplete inteligente via Photon API:** Busca com debounce de 500ms, foco prioritário na região do município (Eunápolis - BA), cache em memória e cancelamento gracioso de requisições obsoletas.
3. **Mapeamento correto de coordenadas GeoJSON:** Tratamento rigoroso da inversão de coordenadas do formato GeoJSON (`[longitude, latitude]`) para as propriedades do domínio (`latitude`, `longitude`).
4. **Captura de GPS com precisão estimada:** Obtenção de coordenadas reais do dispositivo e exibição de círculo de acurácia (`accuracy`, em metros).
5. **Mapa interativo Leaflet:** Visualização cartográfica CartoDB Positron (com fallback OSM), marcador SVG customizado arrastável (`dragend`), reposicionamento por clique no mapa e geocodificação reversa automática.
6. **Fluxo de confirmação explícito:** Painel de validação antes do envio, com resumo compacto de localização confirmada e opções para "Alterar" ou "Remover".
7. **Consistência de dados e semântica de `origem_endereco`:** Manutenção fiel dos tipos e contratos já estabelecidos no backend (`'manual'`, `'geocodificacao'`, `null`), sem quebras contratuais.
8. **Isolamento de escopo:** Nenhuma alteração foi realizada no backend, Firestore, regras de segurança ou no painel da Prefeitura.

---

## 2. Arquivos Criados e Modificados

### 2.1 Dependências Adicionadas (`frontend/cidadao/package.json`)
- `leaflet`: `^1.9.4` (biblioteca de renderização de mapas interativos)
- `@types/leaflet`: `^1.9.22` (tipagens TypeScript em devDependencies)

### 2.2 Utilitário de Configuração (`frontend/cidadao/src/utils/mapaCidadaoConfig.ts`) — *Criado*
- **Isolamento de ambiente (Pure TypeScript):** Não importa o módulo `leaflet` no nível raiz, permitindo que suas funções e constantes sejam importadas e testadas diretamente no Node.js (`node:test`) sem dependência de objetos do navegador (`window`, `navigator`).
- **Constantes de mapa (`CONFIG_MAPA_CIDADAO`):**
  - Centro padrão: Eunápolis - BA (`lat: -16.3721`, `lon: -39.5756`).
  - Zooms configurados: inicial 15, detalhado 17, min 4, max 19.
  - Tiles: CartoDB Positron como camada primária limpa e rápida; OpenStreetMap como fallback documentado.
- **Validação de Coordenadas (`isCoordenadaValida`):**
  - Checagem estrita de valores finitos numéricos e limites cartográficos: latitude em `[-90, 90]` e longitude em `[-180, 180]`.
- **Gerador de Marcador SVG (`gerarHtmlMarcadorCidadao`):**
  - Marcador vetorial SVG embutido com suporte a estado visual "arrastando" (elevação e pulso de sombra), eliminando requisições a imagens PNG legadas.

### 2.3 Serviço de Geocodificação (`frontend/cidadao/src/services/geocodificacaoService.ts`) — *Modificado*
- Adicionada a interface `SugestaoEndereco`:
  ```typescript
  export interface SugestaoEndereco {
    id: string;
    textoPrincipal: string;
    textoSecundario: string;
    textoCompleto: string;
    latitude: number;
    longitude: number;
  }
  ```
- Adicionada a função `buscarSugestoesEndereco(termo, timeoutMs, signalExterno)`:
  - Integração com a API Photon (`https://photon.komoot.io/api/?q=...&limit=5&lat=-16.3721&lon=-39.5756`).
  - **Inversão GeoJSON corrigida:** Leitura estrita de `geometry.coordinates[0]` como `longitude` e `geometry.coordinates[1]` como `latitude`.
  - Filtro sanitizador de coordenadas inválidas via `isCoordenadaValida`.
  - Cancelamento automático de requisição em andamento quando nova busca é digitada.
  - Cache em memória com TTL de 5 minutos por termo sanitizado.
  - Tratamento resiliente de timeout (3,5s) e erros de rede, retornando array vazio sem quebrar a interface.
- Preservada integralmente a função existente `obterEnderecoPorCoordenadas(lat, lon)` (Nominatim com timeout de 4s e cache).

### 2.4 Componente Unificado (`frontend/cidadao/src/components/SeletorLocalizacao.tsx`) — *Criado*
- Componente modular e reativo para a gestão da localização:
  - **Campo de busca de endereço:** Input de texto com debounce de 500ms, acionando busca a partir de 3 caracteres digitados. Dropdown acessível com teclado e mouse.
  - **Botão GPS ("Usar minha localização atual"):** Solicitação explícita via `navigator.geolocation.getCurrentPosition`, feedback visual de carregamento (`statusGps`), tratamento de permissão negada ou indisponibilidade, e cálculo do círculo de precisão (`accuracy`).
  - **Mapa Leaflet Interativo:**
    - Exibição sob demanda quando há coordenadas selecionadas.
    - Altura compacta mobile-first (240px).
    - Marcador arrastável (`draggable: true`) com listener `dragend`.
    - Reposicionamento ao clicar diretamente no mapa (`map.on('click')`).
    - Atualização do endereço via geocodificação reversa a cada movimento do pino.
  - **Painel de Confirmação:** Pergunta explícita *"O local marcado no mapa está correto?"*, botões `[Confirmar localização]` e `[Cancelar]`.
  - **Resumo Compacto:** Card de estado confirmado exibindo endereço, coordenadas com precisão e botões de ação *"Alterar"* ou *"Remover"*.
  - **Ciclo de vida limpo:** Execução de `map.remove()` no teardown de `useEffect`, impedindo vazamento de memória e erros de `Map container is already initialized`.

### 2.5 Formulário Cidadão (`frontend/cidadao/src/pages/RegistrarDemanda.tsx`) — *Modificado*
- Remoção dos blocos dispersos de input manual de endereço e botão de GPS isolado.
- Inclusão do componente `<SeletorLocalizacao />` recebendo o estado `localizacao` e callback `onChange`.
- No envio da manifestação (`handleEnviar`), mapeamento completo para o contrato `CriarDemandaDTO`:
  ```typescript
  endereco: localizacao?.endereco?.trim() || undefined,
  origem_endereco: localizacao?.origem_endereco || undefined,
  latitude: localizacao?.latitude ?? undefined,
  longitude: localizacao?.longitude ?? undefined,
  accuracy: localizacao?.accuracy ?? undefined,
  ```

### 2.6 Testes Automatizados (`frontend/cidadao/test/`)
1. `frontend/cidadao/test/geocodificacaoService.test.ts` (*Ampliado*):
   - Adicionados 5 testes unitários para a busca Photon:
     - Retorno vazio para termos com menos de 3 caracteres.
     - Mapeamento correto da inversão de coordenadas GeoJSON `[lon, lat]` para `latitude` e `longitude`.
     - Descarte seguro de sugestões com geometrias inválidas.
     - Resiliência com fallback silencioso em falhas de rede.
     - Reutilização de cache em memória para termos repetidos.
2. `frontend/cidadao/test/seletorLocalizacaoRegras.test.ts` (*Criado*):
   - 11 testes cobrindo:
     - Validação matemática de limites de coordenadas (`isCoordenadaValida`).
     - A matriz completa de 7 cenários de consistência de dados (Sem localização, GPS com geocodificação reversa, GPS com edição manual do texto, Autocomplete confirmado, Autocomplete reposicionado no mapa, Endereço puramente manual, Remoção de localização).
     - Conformidade estrita dos payloads gerados com a interface `CriarDemandaDTO`.

---

## 3. Matriz de Consistência e Regras Semânticas

A tabela abaixo documenta a semântica implementada para cada cenário de preenchimento do cidadão:

| Cenário de Uso | `latitude` | `longitude` | `accuracy` | `endereco` | `origem_endereco` | Comportamento no Envio |
|---|---|---|---|---|---|---|
| **1. Cidadão não informa local** | `undefined` | `undefined` | `undefined` | `undefined` | `undefined` | Válido. Demanda aceita sem local. |
| **2. GPS + Reverse Geocoding aceito** | `number` | `number` | `number` (ex: 15) | Texto gerado | `'geocodificacao'` | Coordenadas reais com texto do logradouro. |
| **3. GPS + Cidadão altera texto manualmente** | `number` | `number` | `number` | Texto editado | `'manual'` | Coordenadas preservadas, origem reflete edição humana. |
| **4. Autocomplete selecionado diretamente** | `number` | `number` | `null` | Texto selecionado | `'geocodificacao'` | Coordenadas da base cartográfica. |
| **5. Autocomplete + Pino ajustado no mapa** | `number` (novo) | `number` (novo) | `null` | Novo texto reverso | `'geocodificacao'` | Coordenadas refinadas pelo usuário no mapa. |
| **6. Endereço puramente manual (sem mapa)** | `undefined` | `undefined` | `undefined` | Texto livre | `'manual'` | Somente texto, sem coordenadas vinculadas. |
| **7. Cidadão clica em "Remover"** | `undefined` | `undefined` | `undefined` | `undefined` | `undefined` | Retorno seguro ao estado vazio opcional. |

---

## 4. Resultados da Validação e Testes

### 4.1 Testes Automatizados (Node.js Test Runner)
Executado em `frontend/cidadao`:
```bash
npm --prefix frontend/cidadao run test
```
**Resultado:**
- Total de testes: **42**
- Sucesso: **42**
- Falhas: **0**
- Duração total: **~6.8 segundos**

### 4.2 Build de Produção e Tipagem TypeScript
Executado em `frontend/cidadao`:
```bash
npm --prefix frontend/cidadao run build
```
- `tsc -b`: 0 erros de tipagem.
- `vite build`: bundle gerado com sucesso em ~3.9 segundos (`dist/` compilado sem advertências de símbolos não resolvidos).

---

## 5. Invariantes de Arquitetura e Escopo

- [x] O backend Express permanece 100% inalterado (nenhum arquivo em `backend/` modificado).
- [x] As regras do Cloud Firestore (`firestore.rules`) não foram modificadas.
- [x] O schema do banco de dados e as migrações permanecem preservados.
- [x] O painel da Prefeitura (`frontend/prefeitura/`) não sofreu alterações neste ciclo.
- [x] Nenhuma operação de `git commit`, `git push` ou criação de branch foi realizada. As alterações permanecem na árvore de trabalho para revisão do usuário.

---

## 6. Recomendações Técnicas para Produção

1. **Política de Uso das APIs Públicas (Fair Use):**
   - A API Photon (`https://photon.komoot.io`) e o Nominatim (`https://nominatim.openstreetmap.org`) são serviços comunitários gratuitos baseados em OpenStreetMap, sujeitos a políticas de Fair Use.
   - Para ambientes de alta escala ou produção crítica, recomenda-se configurar um proxy reverso no backend do Fala Cidadão ou prover uma chave dedicada (ex.: Mapbox, Google Places ou instância Photon própria em container Docker).
2. **Auditoria de Acessibilidade:**
   - O campo de sugestões possui `role="listbox"` e botões com `aria-label`, oferecendo navegação intuitiva em leitores de tela em dispositivos móveis.
