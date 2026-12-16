# Fala Cidadão

> Uma ponte digital simples, transparente e inteligente entre a população e a prefeitura.

O **Fala Cidadão** nasceu com um objetivo direto: facilitar a vida de quem precisa relatar um problema na cidade e, ao mesmo tempo, oferecer à prefeitura uma ferramenta organizada para receber, priorizar e resolver essas demandas sem papelada e sem informações perdidas.

Seja um buraco na rua, um poste queimado, lixo acumulado ou uma questão de saúde pública, qualquer pessoa consegue registrar o ocorrido em poucos passos — com foto e localização no mapa —, receber um número de protocolo e acompanhar tudo até a conclusão. Do outro lado, a equipe da prefeitura visualiza os pedidos em um painel de gestão com mapa, indicadores e o apoio de uma Inteligência Artificial que já sugere para qual setor municipal cada demanda deve ir.

---

## Sumário

- [Como o sistema funciona na prática](#como-o-sistema-funciona-na-prática)
- [Principais funcionalidades](#principais-funcionalidades)
- [Classificação automática com IA (sem custo de API)](#classificação-automática-com-ia-sem-custo-de-api)
- [Segurança e privacidade (LGPD desde o desenho)](#segurança-e-privacidade-lgpd-desde-o-desenho)
- [Visão geral da arquitetura](#visão-geral-da-arquitetura)
- [Estrutura de pastas](#estrutura-de-pastas)
- [Tecnologias utilizadas](#tecnologias-utilizadas)
- [Como rodar o projeto na sua máquina](#como-rodar-o-projeto-na-sua-máquina)
- [Comandos úteis e testes](#comandos-úteis-e-testes)
- [Documentação complementar](#documentação-complementar)

---

## Como o sistema funciona na prática

O projeto foi desenhado em **dois ambientes visuais separados**, conectados a um único servidor central:

1. **Portal do Cidadão (`frontend/cidadao`)** — Feito para a população usar no celular ou computador, de forma rápida e sem burocracia.
2. **Painel da Prefeitura (`frontend/prefeitura`)** — Feito para os servidores e gestores públicos acompanharem, triarem e responderem às solicitações.

### Ciclo de vida de uma demanda

Cada solicitação registrada passa por etapas claras, fáceis de acompanhar tanto pelo cidadão quanto pela gestão:

```text
[ Pendente ] ──▶ [ Em análise ] ──▶ [ Em andamento ] ──▶ [ Concluída ]
                                                      └──▶ [ Cancelada ]
```

Atualmente, o sistema organiza os atendimentos em **15 setores municipais**:
*Iluminação Pública, Infraestrutura, Limpeza Urbana, Saneamento, Mobilidade Urbana, Meio Ambiente, Saúde, Educação, Segurança Pública, Defesa Civil, Habitação, Transporte Público, Cultura e Turismo, Esporte e Lazer, e Assistência Social.*

---

## Principais funcionalidades

### Para o Cidadão
- **Abertura rápida de demandas**: descreva o problema, tire uma foto na hora pela câmera ou envie da galeria e marque o ponto exato no mapa interativo.
- **Geração de protocolo**: ao finalizar o registro, o sistema gera um código de protocolo para consulta posterior.
- **Acompanhamento em tempo real**: consulte suas demandas pelo protocolo ou histórico e veja em que etapa o atendimento está.
- **Avisos oficiais da prefeitura**: mural dedicado para comunicados importantes da gestão municipal.
- **Experiência preparada para celular (PWA)**: conta com aviso de modo offline e interface pensada para telas menores.

### Para a Prefeitura (Gestão)
- **Acesso seguro**: login autenticado de gestores com suporte a recuperação de senha e gerenciamento de perfil.
- **Painel de controle e indicadores**: visão consolidada do volume de demandas, status e relatórios gerenciais.
- **Mapa interativo de ocorrências**: visualização geográfica das demandas abertas para identificar rapidamente regiões críticas.
- **Triagem assistida por IA**: cartão de sugestão inteligente indicando o setor municipal mais provável para cada pedido, com histórico de alterações e feedback.
- **Publicação de avisos**: criação e gerenciamento de postagens oficiais que aparecem diretamente no Portal do Cidadão.

---

## Classificação automática com IA (sem custo de API)

Um dos maiores gargalos de ouvidorias municipais é ler relato por relato para descobrir qual secretaria deve resolver o problema. Para resolver isso sem depender de APIs pagas de terceiros, o sistema conta com um **motor de classificação semântica local**:

- **Como funciona**: o backend utiliza o modelo multilíngue `paraphrase-multilingual-MiniLM-L12-v2` (em formato ONNX quantizado via `@xenova/transformers`) combinado com um leve reforço léxico. Ele entende o *significado* do que o cidadão escreveu — não apenas palavras soltas — e compara com o catálogo dos 15 setores municipais.
- **Decisão responsável**: a sugestão só é exibida automaticamente quando atinge critérios calibrados de confiança e margem de separação. Se houver dúvida, o sistema evita chutar e deixa a decisão para o gestor.
- **Processamento assíncrono e resiliente**: o envio do cidadão nunca trava esperando a IA. A classificação roda em segundo plano (com fila controlada, retentativas e recuperação automática de pendências) e também suporta execução em um **Worker independente** (`backend/src/workerServer.ts`), ideal para manter a API leve em ambientes serverless.

---

## Segurança e privacidade (LGPD desde o desenho)

Como o sistema lida com dados pessoais de cidadãos e operações internas de uma prefeitura, a segurança foi tratada como requisito base, não como detalhe final:

- **Proteção rigorosa de CPF**: o CPF nunca fica exposto em texto puro no banco ou nas respostas da API. O sistema usa **índice cego com hash HMAC-SHA256** (`CPF_PEPPER`) para buscas seguras, **criptografia AES-256-GCM** (`CPF_CIPHER_KEY`) para armazenamento e **mascaramento** (`***.***.***-XX`) na exibição.
- **Fotos em bucket privado**: em produção, as imagens enviadas ficam armazenadas em um bucket privado no **Supabase Storage**, acessadas apenas por meio de **URLs assinadas temporárias** (que expiram automaticamente).
- **Proteção da API**: cabeçalhos de segurança HTTP, CORS restrito às origens autorizadas, controle de taxa de requisições (*rate limiter*), proteção contra envios duplicados (*idempotência*) e suporte a guarda contra automação (*CAPTCHA*).
- **Trava contra acidentes em produção**: por padrão, o ambiente local roda 100% isolado no **Firebase Emulator Suite** com o projeto `demo-falacidadao`. Para apontar para a nuvem real, o sistema exige confirmação explícita (`CONFIRM_FIREBASE_CLOUD=true`), evitando que um teste local altere dados reais por engano.

---

## Visão geral da arquitetura

Para facilitar o entendimento mesmo para quem não é da área técnica, o fluxo entre as peças do sistema funciona assim:

```mermaid
flowchart LR
    C["Portal do Cidadão<br/>(React + PWA)"] --> API["Backend API<br/>(Node.js + Express + TypeScript)"]
    P["Painel da Prefeitura<br/>(React + Leaflet)"] --> API

    API --> FB["Firebase<br/>(Firestore + Auth)"]
    API --> SB["Supabase Storage<br/>(Fotos em Bucket Privado)"]
    API -.-> IA["Motor / Worker de IA<br/>(MiniLM / ONNX Local)"]
    IA --> FB

    SH["@falacidadao/shared<br/>(Contratos e Tipos Únicos)"] -.-> C
    SH -.-> P
    SH -.-> API
```

**Por que essa divisão importa?**
- **Frontends independentes**: o portal público e o painel interno evoluem sem interferir um no outro.
- **Contrato único (`@falacidadao/shared`)**: nomes de setores, status das demandas e formatos de erro ficam em um só lugar, evitando divergências entre o que o servidor envia e o que as telas esperam.
- **API documentada**: toda a interface de comunicação do backend possui documentação interativa via **Swagger** em `/api-docs`.

---

## Estrutura de pastas

```text
FalaCidadao/
├── frontend/
│   ├── cidadao/        # Aplicação web/PWA voltada para a população (porta 5173)
│   └── prefeitura/     # Painel administrativo para gestores municipais (porta 5174)
├── backend/            # API REST, regras de negócio, segurança e motor/worker de IA (porta 3000)
├── shared/             # Contratos TypeScript compartilhados (setores, status, erros)
├── scripts/            # Orquestrador de inicialização única e validação de ambiente
├── docs/               # Documentação técnica, guias de ambiente, arquitetura e auditorias
├── .env.example        # Modelo de configuração pronto para rodar localmente com segurança
├── firebase.json       # Configuração dos emuladores locais do Firebase (Auth, Firestore e UI)
└── package.json        # Comandos unificados na raiz do repositório
```

---

## Tecnologias utilizadas

| Camada | Tecnologias | Papel no projeto |
| :--- | :--- | :--- |
| **Portal do Cidadão** | React 19, TypeScript, Vite, Tailwind CSS v4, Leaflet, PWA (`vite-plugin-pwa`) | Interface leve, responsiva, com mapas interativos e suporte offline |
| **Painel da Prefeitura** | React 19, TypeScript, Vite, Tailwind CSS, Leaflet | Painel gerencial com mapas, gráficos/indicadores e triagem |
| **Backend & API** | Node.js 22, Express 5, TypeScript, Swagger (`swagger-ui-express`) | Regras de negócio, autenticação, segurança e documentação da API |
| **Inteligência Artificial** | `@xenova/transformers`, ONNX (`paraphrase-multilingual-MiniLM-L12-v2`) | Classificação semântica local de demandas por setor municipal |
| **Banco & Autenticação** | Firebase Admin, Cloud Firestore, Firebase Auth, Emulator Suite | Persistência em nuvem/local e autenticação segura de gestores |
| **Armazenamento de Mídia** | Supabase Storage (`@supabase/supabase-js`) | Guarda privada das fotos de demandas com URLs assinadas |
| **Qualidade & Testes** | Node Test Runner (`tsx --test`), ESLint, TypeScript estrito | Testes automatizados e padronização de código |

---

## Como rodar o projeto na sua máquina

O repositório está configurado para subir **todo o ecossistema com um único comando**, usando o **Firebase Emulator** localmente — sem precisar criar conta na nuvem nem configurar chaves secretas para começar.

### Pré-requisitos
- **Node.js 22+** instalado
- **Git** instalado
- **Java (JDK 11+)** instalado *(exigido pelo Firebase Emulator Suite para rodar o Firestore/Auth localmente)*

### Passo a passo (4 passos simples)

**1. Clone o repositório e instale as dependências de todos os módulos:**
```bash
git clone https://github.com/Yuan-Dias/FalaCidadao.git
cd FalaCidadao
npm install
npm run install:all
```

**2. Crie o arquivo `.env` na raiz a partir do modelo:**
```powershell
# Windows (PowerShell)
Copy-Item .env.example .env
```
```bash
# Linux / macOS
cp .env.example .env
```
> O `.env.example` já vem configurado com `FIREBASE_ENV=emulator` e `FIREBASE_PROJECT_ID=demo-falacidadao`. É 100% isolado e seguro para testes locais.

**3. Verifique se o ambiente e as portas estão prontos:**
```bash
npm run env:check
```

**4. Suba o sistema completo com um único comando:**
```bash
npm run dev
```

Pronto! Com o sistema rodando, os serviços ficam disponíveis nos seguintes endereços:

| Serviço | Endereço local |
| :--- | :--- |
| **Portal do Cidadão** | `http://localhost:5173` |
| **Painel da Prefeitura** | `http://localhost:5174` |
| **Backend API** | `http://localhost:3000` |
| **Documentação da API (Swagger)** | `http://localhost:3000/api-docs` |
| **Firebase Emulator UI** | `http://127.0.0.1:4000` |

### (Opcional) Popular dados e usuários de teste

Com o sistema já em execução, abra outro terminal na raiz do projeto e rode:

```bash
npm run seed:local
```

Isso cria demandas de exemplo e usuários prontos para acessar o **Painel da Prefeitura** (`http://localhost:5174`):

| Perfil | E-mail | Senha |
| :--- | :--- | :--- |
| **Gestor Geral** | `gestor@prefeitura.gov.br` | `senha123` |
| **Setor de Saúde** | `saude@prefeitura.gov.br` | `senha123` |
| **Setor de Infraestrutura** | `obras@prefeitura.gov.br` | `senha123` |

---

## Comandos úteis e testes

### Na raiz do projeto
| Comando | O que faz |
| :--- | :--- |
| `npm run dev` | Inicia emuladores, backend e os dois frontends em paralelo conforme o `.env` |
| `npm run dev:emulator` | Força a execução no modo Emulator local |
| `npm run dev:cloud` | Força a execução conectada ao Firebase Cloud (respeitando as travas de segurança) |
| `npm run env:check` | Verifica portas, variáveis e consistência do ambiente sem iniciar servidores |
| `npm run seed:local` | Popula dados e usuários de teste no emulador local |
| `npm run emulators:persist` | Sobe os emuladores salvando os dados em `./emulator-data` ao encerrar |
| `npm run test:env` | Roda os testes automatizados do gerenciador de ambientes |

### Testes e build por módulo
```bash
# Testes automatizados do Backend
npm --prefix backend test

# Testes automatizados do Portal do Cidadão
npm --prefix frontend/cidadao test

# Iniciar o Worker independente de classificação por IA (após build do backend)
npm --prefix backend run build
npm --prefix backend run start:worker
```

---

## Documentação complementar

Para se aprofundar nas decisões de arquitetura, regras de ambiente ou contratos da API, toda a documentação detalhada está organizada na pasta `docs/`:

- [Guia de Ambientes e Inicialização](docs/AMBIENTES_E_INICIALIZACAO.md) — detalhes sobre alternância entre Emulator e Cloud.
- [Homologação Local com Emulator](docs/HOMOLOGACAO_LOCAL_EMULATOR.md) — roteiro de validação local.
- [Arquitetura Alvo do Sistema](docs/architecture/04-ARQUITETURA-ALVO.md) — visão aprofundada da arquitetura distribuída.
- [Estratégia de IA Gratuita](docs/architecture/03-ESTRATEGIA-IA-GRATUITA.md) — como o classificador semântico foi desenhado e calibrado.
- [Contrato Oficial da API](docs/architecture/08-CONTRATO-API-OFICIAL.md) — especificação dos endpoints e fluxos.
