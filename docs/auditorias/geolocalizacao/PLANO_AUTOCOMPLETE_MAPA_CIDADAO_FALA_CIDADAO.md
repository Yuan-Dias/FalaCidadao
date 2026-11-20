# PLANO ARQUITETURAL — AUTOCOMPLETE DE ENDEREÇO E MAPA INTERATIVO NO FRONTEND CIDADÃO

**Projeto:** Fala Cidadão  
**Módulo:** `frontend/cidadao`  
**Data:** 20 de Novembro de 2026  
**Papel:** Arquiteto de Software Sênior e Engenheiro Full-Stack  
**Status:** PROPOSTA ARQUITETURAL (READ-ONLY — Aguardando Aprovação)  

---

## 1. Arquitetura Atual do Formulário do Cidadão

### 1.1. Localização e Estrutura dos Arquivos
O fluxo de registro de demandas pelo munícipe é centralizado no arquivo:
- [RegistrarDemanda.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/RegistrarDemanda.tsx) (localizado em `frontend/cidadao/src/pages/RegistrarDemanda.tsx`, ~609 linhas).

A arquitetura do formulário é implementada como um componente React funcional com estados locais (`useState`), utilizando:
- **Framework & CSS:** React 19 (`^19.2.5`) e Tailwind CSS v4 (`@tailwindcss/vite` e `tailwindcss: "^4.3.2"`).
- **Roteamento:** `react-router-dom` v7.
- **Requisições HTTP:** Cliente Axios configurado em [api.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/services/api.ts).
- **Camada de Serviço:** [demandaService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/services/demandaService.ts), [geocodificacaoService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/services/geocodificacaoService.ts) e [uploadService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/services/uploadService.ts).

### 1.2. Disposição dos Campos no Formulário Atual
O formulário possui uma disposição vertical em coluna única (focada em dispositivos móveis, `max-w-[360px]`):
1. **CPF:** Campo com validação matemática local e máscara dinâmica.
2. **Descrição da demanda:** Campo de texto multilinhas (textarea até 500 caracteres).
3. **Localização geográfica (GPS):** Bloco contendo o botão *"Usar minha localização atual"* com estados de carregamento, sucesso ou erro.
4. **Endereço da ocorrência:** Campo `input text` livre, sem sugestões ou autocomplete.
5. **Foto da ocorrência:** Anexo opcional (câmera/galeria) com envio imediato via [uploadService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/services/uploadService.ts).
6. **Card explicativo da IA:** Informativo sobre a triagem inteligente de setores.
7. **Botão de envio:** Dispara o cadastro com cabeçalho de idempotência (`Idempotency-Key`).

---

## 2. Fluxo Atual dos Dados de Localização

O caminho dos dados de localização desde a interação do munícipe até o armazenamento no banco de dados percorre o seguinte encadeamento:

```
[Munícipe clica em "Usar minha localização atual"]
                  │
                  ▼
  navigator.geolocation.getCurrentPosition()
                  │
       ┌──────────┴──────────┐
       ▼                     ▼
[latitude, longitude,   [geocodificacaoService]
    accuracy] (State)        │ Nominatim /reverse
       │                     ▼
       │              [endereco sugerido] (State)
       │              [origem_endereco = 'geocodificacao']
       ▼                     ▼
  [Submissão do formulário: demandaService.criar()]
                  │
                  ▼ HTTP POST /api/demandas
  [backend/src/controllers/demandaController.ts]
                  │ Validação de par (lat/lon) e ranges [-90,90] [-180,180]
                  ▼
  [backend/src/services/demandaService.ts]
                  │ Normalização de dados e disparo do classificador IA
                  ▼
  [backend/src/repositories/demandaRepository.ts]
                  │
                  ▼
  [Firestore Database: Collection 'demandas']
    - latitude: number | null
    - longitude: number | null
    - accuracy: number | null
    - endereco: string | null
    - origem_endereco: 'manual' | 'geocodificacao' | null
                  │
                  ▼
  [Consulta Administrativa: GET /api/admin/demandas]
    - Exibição na Lista e no Mapa Administrativo Leaflet
```

---

## 3. Componentes e Serviços Existentes Que Podem Ser Reutilizados

1. **[geocodificacaoService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/services/geocodificacaoService.ts):**
   - Já possui método testado `obterEnderecoPorCoordenadas(lat, lon)` com cancelamento de requisições anteriores (`AbortController`), timeout defensivo (4000ms), formatação semântica brasileira (Logradouro, nº, Bairro, Cidade) e cache em memória LRU com TTL de 5 minutos.
   - Pode ser reaproveitado integralmente para a geocodificação reversa quando o munícipe arrastar o marcador no mapa.
2. **[demandaService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/services/demandaService.ts):**
   - O método `demandaService.criar()` já aceita e envia `latitude`, `longitude`, `accuracy`, `endereco` e `origem_endereco`. Nenhuma alteração de assinatura ou contrato é necessária.
3. **[CONFIG_MAPA](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/utils/geometriaDemandas.ts) e Padrão Leaflet Vanilla:**
   - A configuração de tiles (CartoDB Positron como primário + OpenStreetMap como fallback) e a estratégia de ciclo de vida com `useRef` + `useEffect` (com `map.remove()` no unmount) demonstraram 100% de estabilidade com React 19 no painel administrativo e podem ser transportadas para o frontend do cidadão.
4. **[toastService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/services/toast.ts):**
   - Sistema de feedback visual para avisos de permissão de GPS e confirmação de local.

---

## 4. Provedor de Geocodificação Atualmente Utilizado

### 4.1. Diagnóstico do Provedor Atual
O sistema consome atualmente a API pública do **OpenStreetMap Nominatim**:
`https://nominatim.openstreetmap.org/reverse?format=json&lat={lat}&lon={lon}&zoom=18&addressdetails=1`

### 4.2. Limitações e Política de Uso do Nominatim Público
De acordo com a [Nominatim Usage Policy oficial](https://operations.osmfoundation.org/policies/nominatim/):
- **Limite de Taxa Estrito:** Máximo de 1 requisição por segundo (1 req/s).
- **Proibição Explícita de Autocomplete:** A política veda expressamente buscas estilo *typeahead/autocomplete* caractere a caractere contra os servidores públicos:
  > *"Auto-complete search is not supported by our servers and will result in an immediate block."*
- **Ausência de SLA:** Servidores mantidos por doações comunitárias, sujeitos a quedas, latência variável e bloqueios de IP por detecção de abuso.
- **Conclusão:** O Nominatim público **NÃO pode ser utilizado diretamente para autocomplete caractere a caractere** no frontend do cidadão, sob pena de bloqueio institucional do domínio da aplicação.

---

## 5. Viabilidade Técnica do Autocomplete de Endereço

Para viabilizar uma experiência fluida de busca de endereço sem incorrer em custos desnecessários nem violar termos de serviço, foram analisadas três alternativas arquiteturais:

### Opção 1: Photon API (Geocodificador Aberto com Dados OSM — Recomendada para Homologação)
- **Endpoint:** `https://photon.komoot.io/api/?q={termo}&limit=5&lat=-16.37&lon=-39.57`
- **Vantagens:** Desenvolvido pela Komoot especificamente para suporte a busca *typeahead/autocomplete* em tempo real sobre a base global do OpenStreetMap.
- **Filtro Geográfico / Viés Local:** Suporta os parâmetros `lat` e `lon` para priorizar resultados próximos à região de atuação do Fala Cidadão (Eunápolis/Extremo Sul da Bahia: `lat=-16.3721`, `lon=-39.5756`).
- **Custo e Autenticação:** Gratuito, sem necessidade de chave privada no cliente.
- **Ressalva:** Não possui SLA empresarial garantido.

### Opção 2: Integração Híbrida com ViaCEP / BrasilAPI (Para CEPs)
- Caso o munícipe digite um padrão de 8 dígitos numéricos (CEP):
  `https://brasilapi.com.br/api/cep/v2/{cep}` ou `https://viacep.com.br/ws/{cep}/json/`
- Permite resolver logradouro, bairro e cidade instantaneamente sem consumir cotas de geocodificadores. Em seguida, busca-se apenas o ponto da rua.

### Opção 3: Provedor Especializado com Tier Gratuito (Mapbox Geocoding / LocationIQ — Recomendado para Produção)
- **Mapbox Geocoding API:** 100.000 requisições mensais gratuitas, autocomplete nativo de alto desempenho com parâmetro `country=br` e `proximity=-39.57,-16.37`.
- **LocationIQ:** 5.000 requisições/dia gratuitas, baseado em infraestrutura dedicada com SLA.

### Recomendação Arquitetural
Adotar um **Padrão de Autocomplete com Debounce Estrito (500ms) e Mínimo de 3 Caracteres**:
- O serviço encapsula a chamada em [geocodificacaoService.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/services/geocodificacaoService.ts).
- No ambiente local/homologação: Consome o endpoint aberto otimizado (Photon com viés geográfico baiano) e fallback seguro.
- Para produção: A arquitetura prevê injeção opcional de chave de API via variável de ambiente (`VITE_GEOCODING_API_KEY`), permitindo chavear para Mapbox ou LocationIQ sem alterar a camada visual.

---

## 6. Viabilidade de Reutilização do Leaflet no Frontend do Cidadão

### 6.1. Compatibilidade com a Stack
- **React 19:** O `frontend/prefeitura` já demonstrou que o Leaflet vanilla (`leaflet@^1.9.4` + `@types/leaflet@^1.9.22`) opera com total compatibilidade com o React 19, dispensando wrappers legados que quebram dependências.
- **Impacto no Bundle:** O Leaflet pesa ~140 KB minificado (~42 KB gzipped), com impacto desprezível na performance da PWA do cidadão.
- **Carregamento sob Demanda (Lazy Loading / Renderização Condicional):** O mapa não precisa ser montado no carregamento da tela. Ele só será inicializado no DOM quando o cidadão interagir (pesquisar endereço ou solicitar GPS).

### 6.2. Arquitetura do Componente: `SeletorLocalizacao.tsx`
Propõe-se criar um componente dedicado:
`frontend/cidadao/src/components/SeletorLocalizacao.tsx`
- **Isolamento de Responsabilidade:** Mantém toda a lógica de mapa, marcadores arrastáveis, autocomplete e controle de confirmação fora de [RegistrarDemanda.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/cidadao/src/pages/RegistrarDemanda.tsx).
- **Interface Limpa:**
  ```tsx
  interface LocalizacaoConfirmada {
    endereco: string | null;
    latitude: number | null;
    longitude: number | null;
    accuracy?: number | null;
    origem_endereco: 'manual' | 'geocodificacao' | null;
  }
  
  interface SeletorLocalizacaoProps {
    valorInicial?: LocalizacaoConfirmada;
    onLocalizacaoConfirmada: (loc: LocalizacaoConfirmada) => void;
    onLocalizacaoRemovida: () => void;
    desabilitado?: boolean;
  }
  ```

---

## 7. Proposta de UX para Pesquisa Manual com Autocomplete

### Fluxo Passo a Passo:
1. **Entrada do Munícipe:** O cidadão visualiza o campo *"Onde aconteceu? (Digite o endereço, rua ou praça)"*.
2. **Digitação com Debounce:** Ao digitar 3 ou mais caracteres, após pausa de 500ms, uma lista suspensa (dropdown acessível) exibe até 5 sugestões formatadas:
   - Exemplo:  
     📍 **Avenida Porto Seguro, Centro** — *Eunápolis, BA*  
     📍 **Rua Floriano Peixoto, Dinah Borges** — *Eunápolis, BA*
3. **Seleção da Sugestão:**
   - O input é preenchido com a opção selecionada.
   - O mapa é revelado logo abaixo, centralizado na latitude/longitude da sugestão.
   - Um marcador interativo é posicionado no ponto exato.
   - O card de confirmação é exibido: *"O local marcado no mapa está correto?"*.
4. **Caso o Endereço Não Seja Encontrado no Autocomplete:**
   - O cidadão pode simplesmente pressionar Enter ou continuar com o texto que digitou.
   - O sistema **não inventa coordenadas** e não bloqueia o envio.
   - O campo é tratado com `origem_endereco: 'manual'` e `latitude: null`, `longitude: null`.

---

## 8. Proposta de UX para "Usar Minha Localização Atual" (GPS)

### Fluxo Passo a Passo:
1. **Ação Explícita:** Botão destacado com ícone de mira: *"Usar minha localização atual"*.
2. **Captura Segura:** Aciona `navigator.geolocation.getCurrentPosition` com alta precisão (`enableHighAccuracy: true`, timeout de 10s).
3. **Feedback Visual:** Spinner animado com mensagem *"Obtendo sinal de GPS..."*.
4. **Ao Obter Coordenadas:**
   - O mapa é revelado e centralizado na coordenada do munícipe.
   - Marcador posicionado com círculo semitransparente ilustrando a precisão (`accuracy`, ex: ±15m).
   - Aciona em segundo plano a geocodificação reversa para sugerir o logradouro.
   - Se a geocodificação reversa encontrar o endereço: preenche o campo de texto como sugestão editável.
   - Se a geocodificação reversa falhar: preserva as coordenadas e permite que o munícipe digite o endereço manualmente.
5. **Se o GPS For Negado ou Indisponível:**
   - Mensagem amigável: *"Permissão de GPS não concedida. Você pode pesquisar o endereço pelo nome da rua acima."*.
   - Foco transferido automaticamente para o campo de pesquisa textual.

---

## 9. Estratégia de Ajuste do Marcador e Confirmação

Para garantir que o munícipe consiga apontar o local exato da ocorrência (mesmo que o GPS do celular tenha oscilado ou que o endereço buscado corresponda ao início da avenida):

```
┌────────────────────────────────────────────────────────┐
│ [MAPA INTERATIVO LEAFLET]                              │
│                                                        │
│                  📍 [Marcador Arrastável]             │
│                     (Cidadão arrasta ou clica)         │
│                                                        │
├────────────────────────────────────────────────────────┤
│ Endereço identificado:                                 │
│ 📌 Av. Conselheiro Luiz Viana, nº 120 - Centro         │
│ (Coordenadas: -16.3742, -39.5810)                      │
│                                                        │
│ [ O local está correto? ]                              │
│                                                        │
│ [ ✓ Confirmar localização ]    [ ✕ Cancelar / Fechar ] │
└────────────────────────────────────────────────────────┘
```

1. **Marcador Arrastável (`draggable: true`):**
   - O pino possui evento `dragend`. Ao soltar o marcador, a nova latitude e longitude são capturadas.
2. **Clique no Mapa:**
   - Se o cidadão tocar em outro ponto da rua no mapa, o marcador salta suavemente para o novo ponto (`map.on('click')`).
3. **Atualização Reversa Silenciosa:**
   - A cada reposicionamento do pino, o serviço de geocodificação reversa é acionado para obter o endereço textual da nova posição.
4. **Ação de Confirmação Oblíqua:**
   - O formulário só congela as coordenadas e o endereço quando o cidadão clica no botão explícito: **"Confirmar localização"**.
   - Ao confirmar: o mapa recolhe ou minimiza, exibindo um card resumido:
     > 📍 **Localização confirmada:** Av. Conselheiro Luiz Viana, 120 (GPS ±12m)  
     > `[ Alterar no mapa ] [ Remover ]`
   - O restante do formulário (foto, descrição, CPF) permanece limpo e acessível sem rolagem excessiva.

---

## 10. Regras de Consistência Entre Endereço e Coordenadas

Para manter a integridade dos dados e respeitar a matriz de possibilidades:

| Ação Realizada pelo Munícipe | `endereco` | `latitude` / `longitude` | `origem_endereco` | Justificativa |
|---|---|---|---|---|
| **Buscou endereço no autocomplete e confirmou** | Preenchido | Preenchidas (do ponto) | `'geocodificacao'` | Coordenadas e texto vieram do serviço cartográfico. |
| **Capturou GPS, aceitou sugestão e confirmou** | Preenchido | Preenchidas (do GPS) | `'geocodificacao'` | Endereço obtido via geocodificação reversa do GPS. |
| **Capturou GPS, mas editou manualmente o texto** | Preenchido (editado) | Preenchidas (do GPS) | `'manual'` | O texto foi modificado pelo cidadão; coordenadas foram mantidas. |
| **Moveu o pino no mapa e confirmou** | Preenchido (novo ponto) | Preenchidas (novo ponto) | `'geocodificacao'` | Ambas correspondem ao ponto ajustado pelo cidadão. |
| **Digitou endereço sem mapa e sem GPS** | Preenchido | `null` | `'manual'` | Endereço puramente textual; **zero coordenadas inventadas**. |
| **GPS capturado, mas geocodificação falhou** | `null` | Preenchidas (do GPS) | `null` | Coordenadas preservadas sem inventar endereço fictício. |
| **Não informou localização** | `null` | `null` | `null` | Totalmente opcional conforme regra de negócio. |

---

## 11. Impactos no Contrato e na Persistência

### 11.1. Contrato da API (`POST /api/demandas`)
- **Impacto: ZERO.**
- O endpoint [POST /api/demandas](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/routes/demandaRoutes.ts) e o controller [demandaController.ts](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/backend/src/controllers/demandaController.ts) já validam e aceitam exatamente o contrato necessário:
  ```json
  {
    "cpf": "12345678900",
    "descricao": "Buraco na via pública",
    "endereco": "Rua das Flores, 123",
    "origem_endereco": "geocodificacao",
    "latitude": -16.3721,
    "longitude": -39.5756,
    "accuracy": 14.5,
    "fotoUrl": null
  }
  ```

### 11.2. Banco de Dados Firestore
- **Impacto: ZERO.**
- Não há necessidade de criar novas coleções, campos ou migrações no Firestore. A estrutura atual armazena `latitude`, `longitude`, `accuracy`, `endereco` e `origem_endereco`.

### 11.3. Painel Administrativo da Prefeitura
- **Impacto: ZERO.**
- O painel [Demandas_gestor.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/pages/Demandas_gestor.tsx) e o componente [MapaDemandasGestor.tsx](file:///c:/Users/Yuan/Desktop/Projetos/FalaCidadao/frontend/prefeitura/src/components/demandas/MapaDemandasGestor.tsx) já consomem esses campos. Quando o munícipe enviar uma demanda com coordenadas confirmadas no novo seletor, ela aparecerá automaticamente tanto na lista quanto plotada no mapa da prefeitura.

---

## 12. Arquivos Que Precisariam Ser Criados ou Modificados

### 12.1. Arquivos a Criar
1. `frontend/cidadao/src/components/SeletorLocalizacao.tsx`
   - Componente React unificado com campo de busca com autocomplete, mapa Leaflet embutido, marcador arrastável, botão de GPS e painel de confirmação.
2. `frontend/cidadao/src/utils/mapaCidadaoConfig.ts`
   - Configurações de tiles, limites de zoom, centro padrão (Eunápolis/Bahia) e ícones de marcadores adaptados para mobile.
3. `frontend/cidadao/test/seletorLocalizacao.test.ts` (ou utilitários de busca)
   - Testes unitários para a lógica de seleção, normalização de sugestões e consistência de estados.

### 12.2. Arquivos a Modificar
1. `frontend/cidadao/package.json`
   - Adicionar as dependências `leaflet@^1.9.4` e `@types/leaflet@^1.9.22`.
2. `frontend/cidadao/src/services/geocodificacaoService.ts`
   - Adicionar método `buscarSugestoesEndereco(termo: string, viés?: { lat: number; lon: number })` com cancelamento automático de requisições pendentes.
3. `frontend/cidadao/src/pages/RegistrarDemanda.tsx`
   - Substituir os blocos separados de GPS e input de texto pelo componente integrado `<SeletorLocalizacao />`.

---

## 13. Testes Necessários

### 13.1. Testes Unitários no Frontend Cidadão (`test/`)
- **Autocomplete:**
  - Validação de cancelamento de requisição anterior quando o munícipe continua digitando.
  - Rejeição de termos com menos de 3 caracteres.
  - Formatação e sanitização das sugestões retornadas.
- **Geocodificação Reversa:**
  - Manutenção dos testes já existentes (tratamento de erro 500, timeout e retorno de null seguro).
- **Consistência de Estados:**
  - Validação da matriz de regras: se o munícipe edita o endereço após o GPS, `origem_endereco` deve mudar para `'manual'`.
  - Validação de remoção de localização (reset de coordenadas para null).

### 13.2. Testes de Integração e Build
- `npm --prefix frontend/cidadao run test`: Garantir 100% de aprovação na suíte de testes.
- `npm --prefix frontend/cidadao run build` (`tsc -b && vite build`): Garantir ausência total de erros de compilação TypeScript e empacotamento correto dos assets do Leaflet.

---

## 14. Riscos, Limitações e Custos

| Aspecto | Risco / Limitação | Mitigação Arquitetural |
|---|---|---|
| **Políticas de Uso de APIs Abertas** | Bloqueio por excesso de requisições de autocomplete. | Implementar debounce estrito (500ms), exigir mínimo de 3 caracteres, cancelar requisições obsoletas (`AbortController`) e limitar a 5 resultados por consulta. |
| **Performance e UX Mobile** | O mapa Leaflet ocupar a tela inteira em celulares pequenos impedindo a rolagem do formulário. | Altura restrita a 220px–240px; renderização condicional (o mapa só aparece ao pesquisar ou clicar em GPS); botão claro de confirmação que minimiza o mapa após confirmação. |
| **Sinal de GPS Impreciso** | Coordenadas obtidas pelo navegador com precisão ruim (ex: ±150 metros via IP/Wi-Fi). | Exibir a precisão estimada (`accuracy`); permitir que o cidadão arraste o pino para a posição real antes de confirmar. |
| **Custos de Infraestrutura** | Risco de custos imprevistos com APIs de mapas proprietárias. | **Custo ZERO:** Tiles servidos via CartoDB Positron / OSM e geocodificação inicial via base aberta sem necessidade de cartão de crédito. A arquitetura suporta chave de API futura se a prefeitura optar por contratar Mapbox ou Google no futuro. |

---

## 15. Plano de Implementação Recomendado (Entrega Única e Coerente)

A execução deve ser conduzida em uma única entrega atômica e coerente, seguindo a sequência lógica:

```
Passo 1: Instalação de dependências
         └─ leaflet e @types/leaflet em frontend/cidadao/package.json
Passo 2: Extensão de geocodificacaoService.ts
         └─ Implementação de buscarSugestoesEndereco() com debounce e abort
Passo 3: Módulo de configuração de mapa
         └─ Criar frontend/cidadao/src/utils/mapaCidadaoConfig.ts
Passo 4: Criação do componente SeletorLocalizacao.tsx
         └─ Input de busca + Autocomplete dropdown + Leaflet com pino arrastável + Confirmação
Passo 5: Integração em RegistrarDemanda.tsx
         └─ Substituição dos blocos antigos pelo novo seletor unificado
Passo 6: Testes unitários e de integração
         └─ npx tsx --test frontend/cidadao/test/**/*.test.ts
Passo 7: Verificação estática e build
         └─ npm --prefix frontend/cidadao run build (tsc -b && vite build)
```

---

## 16. Conclusão

A investigação técnica confirma a **total viabilidade** da implementação do autocomplete de endereço e mapa interativo no frontend do cidadão. 

A solução proposta:
- **Respeita integralmente a arquitetura existente** (zero impacto no backend, no banco de dados e no painel administrativo).
- **Resolve o problema de usabilidade** ao unificar GPS e endereço em uma única experiência intuitiva.
- **Assegura a integridade dos dados**, garantindo que nenhuma coordenada falsa ou aproximada seja gravada sem confirmação real.
- **Mantém conformidade com o React 19** e padrões modernos de aplicações móveis acessíveis.
