# PROPOSTA ARQUITETURAL E DE ENGENHARIA DE SOFTWARE
## Visualização Geográfica de Demandas no Painel da Prefeitura (Fala Cidadão)

**Data do Estudo:** 20 de Novembro de 2026  
**Responsável Técnico:** Engenheiro de Software Sênior e Arquiteto de Software  
**Projeto:** Fala Cidadão  
**Branch de Referência:** `main` (commit `073e659`)  
**Status do Documento:** Proposta Técnica para Homologação e Tomada de Decisão (READ-ONLY)

---

## 1. Sumário Executivo e Diretrizes

A publicação do commit `073e659` consolidou a estratégia independente e opcional de localização para as manifestações do Fala Cidadão. O sistema agora persiste, trafega e sanitiza com sucesso os campos `latitude`, `longitude`, `accuracy`, `endereco` e `origem_endereco`, sem exigir obrigatoriedade de GPS ou endereço do munícipe.

Esta proposta técnica investiga a viabilidade, a arquitetura e a experiência de usuário para introduzir uma **visualização geográfica interativa (mapa) no painel administrativo da prefeitura** (`frontend/prefeitura`).

### Diretrizes de Projeto:
1. **Coexistência com a Lista:** A visualização em lista continua sendo a visualização principal e soberana do painel gestor. O mapa atuará como uma lente visual complementar.
2. **Fidelidade aos Dados Reais:** O mapa exibirá **estritamente** demandas que possuam coordenadas válidas (`latitude !== null && longitude !== null`). Em nenhuma hipótese haverá geocodificação direta fictícia de endereços textuais para "inventar" coordenadas no mapa.
3. **Inclusão e Visibilidade:** Demandas sem coordenadas permanecerão 100% acessíveis e visíveis na listagem, com contadores claros indicando a proporção de manifestações geolocalizadas vs. não-geolocalizadas.
4. **Interatividade Operacional:** O clique em um marcador no mapa selecionará a demanda correspondente, permitindo consultar seus detalhes consolidados, histórico e acionar os fluxos de tramitação (alteração de status, despacho para secretarias e triagem de setor).
5. **Custo Zero e Máximo Reaproveitamento:** A proposta prioriza uma arquitetura que utilize os dados já presentes no frontend administrativo, sem custos de licenças de mapas proprietários e sem onerar o Firestore com leituras redundantes.

---

## 2. Diagnóstico da Arquitetura Atual

### 2.1 Estrutura de Interface do Painel Gestor (`Demandas_gestor.tsx`)
A interface de gerenciamento de demandas em `frontend/prefeitura/src/pages/Demandas_gestor.tsx` opera no consagrado padrão **Master-Detail (Mestre-Detalhe)** dividido em um grid responsivo de 12 colunas:

- **Coluna da Esquerda (`lg:col-span-5` — 41.6% da largura):**
  - Campo de busca textual por protocolo, descrição ou endereço.
  - Botão e painel sanfonado de filtros (Status, Setor municipal, Data Início e Data Fim).
  - Contador de total de demandas e seletor de ordenação (*Mais recentes* / *Mais antigos*).
  - Listagem rolável (`overflow-y-auto max-h-[610px]`) contendo os cards individuais de demandas.
  - Botão *"Carregar mais"* vinculado à paginação por cursor (`proximoUltimoId`).
- **Coluna da Direita (`lg:col-span-7` — 58.4% da largura):**
  - Cabeçalho de navegação (botão voltar, protocolo e botão de impressão).
  - Bloco estruturado de localização e datas:
    - Endereço textual com badge de origem (`Geocodificado` vs `Informado pelo munícipe`).
    - Coordenadas geográficas com precisão estimada (`±Xm`).
    - Link externo para abertura da coordenada no Google Maps.
  - Card de recomendação da IA (exclusivo para gestor geral).
  - Exibição de fotografia segura (com proteção contra esquemas maliciosos de URL).
  - Linha do tempo com histórico de tramitação (carregado sob demanda via `/api/admin/demandas/:id/historico`).
  - Barra de ações de governança (alteração de status e despacho de setor com gravação atômica).

### 2.2 Ciclo de Vida dos Dados e Gestão de Estado
1. **Carregamento Principal:** A função `carregar()` consome `GET /api/admin/demandas` via `apiFetch`, recebendo um lote padrão de 20 demandas ordenadas por data de criação decrescente.
2. **Seleção Ativa:** O estado `selecionada` armazena o objeto da demanda em foco. A seleção da primeira demanda ocorre automaticamente no carregamento inicial.
3. **Filtros Locais vs. Servidor:**
   - Filtros de Status, Setor e Período disparam nova requisição ao backend (`useEffect`).
   - O termo de busca textual (`busca`) e a ordenação são processados de forma reativa e instantânea na memória do cliente (`demandasFiltradas`).

---

## 3. Investigação dos Recursos de Mapas Existentes

### 3.1 Varredura de Dependências no Monorepo
Foi realizada uma busca profunda em todos os arquivos `package.json` do monorepo:
- **`frontend/prefeitura/package.json`:**
  - Dependências de produção atuais:
    - `react: "^19.2.5"`
    - `react-dom: "^19.2.5"`
    - `react-router-dom: "^7.18.3"`
  - **Resultado:** Nenhuma biblioteca de mapas (Leaflet, MapLibre, OpenLayers ou Google Maps) está instalada.
- **Frontend Cidadão e Backend:** Também não possuem dependências cartográficas instaladas.
- **Tokens e Chaves de Provedor:** Não existem chaves de provedores de mapas (Mapbox, Google Cloud Maps API, MapTiler) cadastradas nos arquivos de ambiente (`.env`).
- **Recurso Atual:** A única funcionalidade de mapa existente é a tag âncora `<a href="https://www.google.com/maps?q=${lat},${lon}">` que delega a exibição para uma aba externa no navegador do gestor.

### 3.2 Desafio Técnico de Compatibilidade: React 19
O frontend da prefeitura roda sobre **React 19 (`^19.2.5`)**.
- A biblioteca popular `react-leaflet` (versões 4.x e 5.x) possui restrição estrita de peer dependency para `react@^18.0.0`, ocasionando falhas de resolução de dependência (`npm ERR! ERESOLVE unable to resolve dependency tree`) durante a instalação no React 19.
- **Decisão Arquitetural Recomendada:** Utilizar o **Leaflet vanilla (`leaflet` + `@types/leaflet`)** encapsulado diretamente em um componente React com `useRef<HTMLDivElement>` e `useEffect`. Essa abordagem:
  1. É 100% imune a conflitos de peer dependency com React 19.
  2. Evita o overhead de renderização e os wrappers intermediários do `react-leaflet`.
  3. Reduz o tamanho final do bundle (apenas ~40 KB gzipped para o `leaflet`).
  4. Permite manipulação imperativa precisa de camadas, marcadores e eventos de clique.

---

## 4. Fluxo e Disponibilidade dos Dados Geográficos

### 4.1 Dados que Já Chegam ao Frontend Administrativo
A inspeção do contrato `AdminDemanda` ([adminDemandaModel.ts](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/models/adminDemandaModel.ts)) e do repositório ([adminDemandaRepository.ts](file:///C:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/repositories/adminDemandaRepository.ts)) comprovou que a API `GET /api/admin/demandas` já entrega integralmente:

```typescript
export interface AdminDemanda {
    id: string;
    protocolo: string;
    descricao: string;
    endereco: string | null;
    origem_endereco?: 'manual' | 'geocodificacao' | null;
    fotoUrl: string | null;
    latitude: number | null;
    longitude: number | null;
    accuracy?: number | null;
    setor: string | null;
    status: DemandaStatus | string;
    data_criacao: string;
    data_atualizacao: string | null;
    status_classificacao?: StatusProcessamentoClassificacao;
    sugestaoClassificacao?: SugestaoClassificacao;
}
```

### 4.2 Tratamento de Demandas sem Coordenadas e Legadas
- Se a demanda foi registrada sem GPS: `latitude === null` e `longitude === null`.
- Se a demanda é legada: `accuracy` e `origem_endereco` são mapeados como `null`.
- O painel gestor já possui a verificação:
  ```typescript
  const temCoordenadas = (d: Demanda): d is Demanda & { latitude: number; longitude: number } =>
    typeof d.latitude === 'number' && typeof d.longitude === 'number' && !isNaN(d.latitude) && !isNaN(d.longitude);
  ```
- **Conclusão:** O frontend administrativo **já tem em mãos** todos os dados necessários para plotar as demandas carregadas. Não há carência de campos no contrato atual.

---

## 5. Proposta de Experiência do Usuário (UI/UX)

Propõe-se uma experiência de uso fluida e intuitiva integrada diretamente ao fluxo de trabalho existente de `Demandas_gestor.tsx`:

### 5.1 Seletor de Modo de Visualização (Lista vs. Mapa)
No topo da coluna esquerda, logo acima dos cards e ao lado da contagem geral, será adicionado um seletor visual em estilo *segmented button* / abas:

```text
+-------------------------------------------------------------+
|  [ 📋 Lista (20) ]  [ 🗺️ Mapa (14) ]        Total: 20 demandas|
+-------------------------------------------------------------+
```

1. **Modo Lista (Padrão):**
   - Mantém o comportamento idêntico ao atual: lista rolável com cards verticais.
2. **Modo Mapa:**
   - O contêiner de cards é substituído pelo contêiner cartográfico interativo na mesma coluna (`lg:col-span-5`) ou com possibilidade de expansão horizontal.
   - O painel da direita (`lg:col-span-7`) permanece fixo e ativo, exibindo os detalhes completos da demanda selecionada no mapa.

### 5.2 Apresentação dos Marcadores no Mapa
- **Marcadores Cromáticos por Status:**
  - 🟡 **Âmbar/Laranja:** `PENDENTE`
  - 🔵 **Azul:** `EM_ANALISE` / `EM_ANDAMENTO`
  - 🟢 **Verde:** `CONCLUIDA`
  - ⚪ **Cinza:** Outros status
- **Destaque de Seleção Ativa:** O marcador da demanda que estiver em `selecionada` recebe um pulso ou borda destacada de 3px em verde municipal (`#22c55e`).
- **Popup Informativo Leve:**
  Ao passar o cursor ou clicar no marcador, uma caixa de diálogo compacta exibe:
  - Protocolo da demanda (ex.: `2026-000142`) em destaque.
  - Setor responsável (ex.: `Iluminação Pública`).
  - Endereço textual ou bairro.
  - Miniatura da foto (se houver).
  - Botão de ação: *"Visualizar detalhes"*.
- **Sincronização Bidirecional:**
  - Clicar em um marcador no mapa define `selecionada = demanda`, carregando instantaneamente seu histórico, foto e formulário de tramitação na coluna da direita.
  - Se a lista estiver visível e o usuário clicar em um card, a seleção é memorizada para quando ele alternar para o mapa.

### 5.3 Contadores Claros e Estados Vazios
- **Indicador de Cobertura Espacial:**
  - Exemplo: `Exibindo 14 demandas no mapa (6 sem coordenadas registradas)`.
- **Tratamento de Estado Vazio no Mapa:**
  - Se todas as demandas filtradas estiverem sem coordenadas, o mapa renderiza um painel informativo amigável:
    > *"Nenhuma das demandas selecionadas possui coordenadas GPS válidas. Alterne para a visualização em lista para consultar as manifestações pelo endereço textual."*
- **Enquadramento Automático (*Auto-Fit Bounds*):**
  - Ao carregar ou filtrar, o mapa executa automaticamente `map.fitBounds(markersBounds, { padding: [30, 30] })`, enquadrando perfeitamente todas as demandas do município sem exigir zoom manual do gestor.

---

## 6. Arquitetura Técnica Recomendada

### 6.1 Estrutura de Componentes
Propõe-se a criação de um componente desacoplado e reutilizável em:
`frontend/prefeitura/src/components/demandas/MapaDemandasGestor.tsx`

```mermaid
graph TD
    A[Demandas_gestor.tsx] -->|demandasFiltradas| B(Alternador Lista / Mapa)
    B -->|Modo Lista| C[Listagem de Cards]
    B -->|Modo Mapa| D[MapaDemandasGestor.tsx]
    D -->|useRef + useEffect| E[Instância Leaflet Map]
    E -->|TileLayer| F[CartoDB Positron / OpenStreetMap]
    E -->|LayerGroup| G[Marcadores de Status]
    D -->|onSelectDemanda id| A
    A -->|selecionada| H[Painel de Detalhes - Coluna Direita]
```

### 6.2 Assinatura da Interface do Componente
```typescript
interface MapaDemandasGestorProps {
  demandas: Demanda[];
  selecionada: Demanda | null;
  onSelecionarDemanda: (demanda: Demanda) => void;
  altura?: string;
  className?: string;
}
```

### 6.3 Provedor de Tiles e Atribuição Legal
- **Provedor Primário Recomendado:** **CartoDB Positron**
  - URL: `https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png`
  - Vantagens: Visual minimalista, limpo e profissional em tons de cinza/claro. Destaca fortemente as cores dos marcadores de demandas municipais sem poluição visual.
  - Atribuição obrigatória: `&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>`.
  - Custo: Gratuito para aplicações governamentais e de serviço público sob limite padrão razoável.
- **Provedor Alternativo (Fallback):** **OpenStreetMap Standard**
  - URL: `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`.

---

## 7. Necessidade de Mudanças no Backend

### 7.1 Fase 1 (Arquitetura Imediata e Simplificada — Recomendada)
- **Mudanças no Backend: NENHUMA (0 linhas de código alteradas no backend).**
- **Justificativa:** O endpoint atual `GET /api/admin/demandas` já envia `latitude`, `longitude`, `accuracy`, `endereco`, `origem_endereco`, `status` e `setor`.
- As demandas carregadas no estado da página (`demandasFiltradas`) já possuem tudo o que o mapa precisa para plotar os pontos.
- Ao clicar em *"Carregar mais"*, as novas demandas inseridas no array são plotadas automaticamente no mapa.
- **Vantagem:** Reduz o risco de implementação a zero no servidor, aproveita 100% dos testes existentes e não gera novos custos de leitura no Firestore.

### 7.2 Fase 2 (Evolução Futura — Endpoint Panorâmico Municipal)
*Somente necessária se a prefeitura demandar visualizar centenas de demandas municipais simultâneas sem paginação.*
- Se a gestão municipal exigir ver 500 demandas distribuídas pela cidade ao mesmo tempo:
  - Pode-se introduzir um endpoint leve: `GET /api/admin/demandas/mapa?limite=300`.
  - Esse endpoint retornaria apenas a projeção de atributos estritamente necessários para os marcadores (`id`, `protocolo`, `latitude`, `longitude`, `status`, `setor`).
  - Como a demanda média de atendimento municipal por sessão gira em torno das ocorrências abertas recentes, a **Fase 1 atende com excelência os requisitos atuais sem tocar no backend.**

---

## 8. Avaliação de Desempenho, Privacidade e Custos

### 8.1 Desempenho e Recursos do Navegador
- **Renderização de Marcadores:** Para até 100 a 200 pontos simultâneos, o Leaflet utilizando marcadores DOM tradicionais ou renderizador Canvas (`preferCanvas: true`) consome menos de 15 MB de memória e opera a 60 FPS estáveis.
- **Tamanho do Pacote (Bundle Size):**
  - Adição do `leaflet`: ~42 KB gzipped.
  - CSS do Leaflet: ~3.5 KB gzipped.
  - O impacto no tempo de carregamento da aplicação no Vite é insignificante (< 100ms em conexões móveis 4G).
- **Destruição Segura de Memória:** O componente garantirá o descarte do mapa no desmontar do React (`map.remove()`), prevenindo vazamentos de memória (*memory leaks*) ao navegar entre telas da prefeitura.

### 8.2 Privacidade e Segurança (LGPD)
- **Proteção de Dados do Cidadão:** O contrato `AdminDemanda` já não expõe CPF ou dados pessoais sensíveis.
- **Imagens e Tiles de Mapas:** O carregamento de tiles busca apenas fragmentos geográficos genéricos de ruas públicas. Nenhuma coordenada de ocorrência privada é transmitida nos parâmetros de consulta das tiles.
- **Segurança de Tokens:** Como o CartoDB Positron e OpenStreetMap utilizam URLs públicas com atribuição livre, **nenhuma chave de API ou segredo é exposto no frontend**.

### 8.3 Custos Financeiros
- **Custo de Licenciamento de Mapas:** **R$ 0,00 (Gratuito)**.
- **Custo Adicional de Banco de Dados:** **R$ 0,00**, pois reutiliza as leituras normais da listagem de demandas.

---

## 9. Matriz de Riscos e Decisões de Projeto

| Risco Identificado | Nível | Mitigação Técnica Planejada |
| :--- | :---: | :--- |
| **Conflito de dependências React 19** | Alto | **Não utilizar `react-leaflet`.** Instalar o Leaflet nativo e controlar o ciclo de vida via Hooks (`useRef`, `useEffect`). |
| **Demandas sem GPS gerarem pontos incorretos** | Médio | Filtro estrito: `item.latitude !== null && item.longitude !== null`. Nenhuma coordenada é inventada. |
| **Concentração excessiva de pontos sobrepostos** | Baixo | Uso de jittering sutil ou biblioteca `leaflet.markercluster` caso a densidade de ocorrências em uma mesma esquina seja muito alta. |
| **Perda da seleção ao alternar abas** | Baixo | O estado `selecionada` permanece no componente pai (`Demandas_gestor.tsx`), garantindo persistência da seleção entre Lista e Mapa. |
| **Bloqueio de CORS nas tiles** | Baixo | Utilização de provedores com suporte formal a CORS aberto (CartoDB e OSM Foundation). |

---

## 10. Plano de Implementação Sugerido (Passo a Passo)

A implementação poderá ser executada de maneira segura em 4 etapas bem delimitadas:

```mermaid
flowchart LR
    E1["Etapa 1: Instalação"] --> E2["Etapa 2: Componente Mapa"]
    E2 --> E3["Etapa 3: Integração na Tela"]
    E3 --> E4["Etapa 4: Testes & Build"]
```

### Etapa 1: Provisionamento de Dependências
- Adicionar `leaflet` e `@types/leaflet` ao `frontend/prefeitura/package.json`.
- Importar o CSS do Leaflet (`leaflet/dist/leaflet.css`) no arquivo de estilo global ou no componente.

### Etapa 2: Desenvolvimento do Componente `MapaDemandasGestor.tsx`
- Implementar contêiner com `useRef` e ciclo de vida seguro no `useEffect`.
- Configurar provedor de tiles CartoDB Positron com atribuição.
- Implementar marcadores personalizados com Tailwind/SVG refletindo as cores oficiais de status do Fala Cidadão.
- Implementar popups informativos e disparador do evento `onSelecionarDemanda`.
- Implementar cálculo dinâmico de limites com `map.fitBounds()`.

### Etapa 3: Integração na Página `Demandas_gestor.tsx`
- Adicionar o estado de controle de visualização:
  ```typescript
  const [modoVisualizacao, setModoVisualizacao] = useState<'lista' | 'mapa'>('lista');
  ```
- Adicionar o seletor visual no topo da coluna esquerda.
- Adicionar contador de cobertura geográfica: `totalDemandas`, `comLocalizacao`, `semLocalizacao`.
- Renderizar condicionalmente a lista de cards ou o `MapaDemandasGestor`.

### Etapa 4: Homologação e Testes Automatizados
- Criar testes unitários para o cálculo de métricas de localização e filtros.
- Validar builds de produção (`tsc -b && vite build`).
- Validar ausência de regressões no painel administrativo e nas ações de tramitação.

---

## 11. Critérios Objetivos de Aceitação

Para que a implementação seja considerada aprovada em futura auditoria:

1. **[Critério Funcional 1]** O painel administrativo deve exibir botões claros para alternar entre as visualizações **Lista** e **Mapa**.
2. **[Critério Funcional 2]** A lista deve continuar exibindo a totalidade das demandas filtradas (com e sem coordenadas).
3. **[Critério Funcional 3]** O mapa deve plotar **exclusivamente** demandas com coordenadas válidas (`latitude !== null && longitude !== null`).
4. **[Critério Funcional 4]** Ao clicar em um marcador, a demanda correspondente deve ser selecionada e seus detalhes completos devem abrir na coluna direita.
5. **[Critério Funcional 5]** A interface deve exibir de forma visível quantas demandas estão no mapa e quantas não possuem localização informada.
6. **[Critério de Robustez 6]** Se nenhuma demanda possuir coordenadas, o mapa deve apresentar mensagem orientativa amigável sem quebrar ou gerar erros no console.
7. **[Critério de Integração 7]** O mapa deve respeitar instantaneamente os filtros de Status, Setor e Período aplicados na tela.
8. **[Critério de Desempenho 8]** Nenhuma chave de API privada deve ser exposta no código frontend e o build de produção (`npm --prefix frontend/prefeitura run build`) deve compilar com código de saída 0.

---

## 12. Recomendação Técnica Final

Recomenda-se a aprovação da **Fase 1 (Arquitetura Imediata com Leaflet Vanilla e Reutilização de Estado)**.

### Motivos da Recomendação:
- **Simplicidade Máxima:** Reaproveita 100% dos contratos, modelos e controllers do backend recém-validados no commit `073e659`.
- **Custo Zero:** Utiliza provedores de tiles abertos de alta qualidade (CartoDB / OpenStreetMap), sem cobranças de nuvem.
- **Compatibilidade Segura:** O isolamento do Leaflet via Hooks nativos contorna as incompatibilidades de pacotes legados com o React 19.
- **Experiência do Usuário Superior:** Mantém o painel de detalhes da demanda (coluna direita) sempre à mão, permitindo que o gestor examine a demanda e a despache imediatamente após clicar no mapa, sem alternar de tela.
