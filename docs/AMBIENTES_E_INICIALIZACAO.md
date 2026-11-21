# GUIA DE AMBIENTES E INICIALIZAÇÃO — FALA CIDADÃO

Este documento orienta sobre a alternância de ambientes (**Firebase Emulator** vs. **Firebase Cloud**), a inicialização unificada com comando único e o passo a passo para configuração em novas máquinas de desenvolvimento.

---

## 1. Visão Geral da Arquitetura de Ambientes

O Fala Cidadão possui dois ambientes suportados e estritamente isolados:

| Ambiente | Variável | Descrição | Isolamento / Segurança |
| :--- | :--- | :--- | :--- |
| **Emulator** *(Padrão)* | `FIREBASE_ENV=emulator` | Executa o Firebase Emulator Suite localmente (Auth, Firestore e UI). | **100% Isolado**: Usa o Project ID `demo-falacidadao`. O Google Cloud bloqueia qualquer requisição externa com o prefixo `demo-`. |
| **Cloud** | `FIREBASE_ENV=cloud` | Conecta ao Firebase na nuvem explicitamente configurado. | **Trava de Segurança Ativa**: Se apontar para o projeto de produção (`falacidadao-7d70e`), exige `CONFIRM_FIREBASE_CLOUD=true` no `.env`. |

---

## 2. Inicialização com Comando Único

Não é mais necessário abrir múltiplos terminais para emuladores, backend e frontends.

Na raiz do projeto:

```bash
npm run dev
```

### O que o comando `npm run dev` faz:

1. **Lê a configuração central** no arquivo `.env` da raiz (ou variável `FIREBASE_ENV`).
2. **Executa auditoria de segurança**:
   - Valida se o Project ID está consistente entre Backend, Frontend Cidadão e Frontend Prefeitura.
   - Verifica se portas necessárias estão livres.
   - Impede vazamento de credenciais privadas para os bundles dos frontends.
3. **Inicia os serviços em paralelo com logs identificáveis por cor**:
   - No modo `emulator`:
     - `[emulators]` Firebase Emulators (Firestore, Auth e Suite UI).
     - `[backend]` Backend API Express + Motor Semântico de IA (Porta 3000).
     - `[cidadao]` Interface do Cidadão (Porta 5173).
     - `[prefeitura]` Painel Administrativo da Prefeitura (Porta 5174).
   - No modo `cloud`:
     - Inicia apenas `backend`, `cidadao` e `prefeitura`, conectando ao Firebase Cloud configurado (sem subir emuladores).
4. **Encerramento gracioso**: Ao pressionar `Ctrl + C`, todos os processos filhos são encerrados de forma coordenada, sem deixar portas presas ou processos órfãos.

---

## 3. Comandos Disponíveis na Raiz

| Comando | Finalidade |
| :--- | :--- |
| `npm run dev` | Inicia o sistema completo de acordo com o `.env` ativo (padrão: `emulator`). |
| `npm run dev:emulator` | Força a inicialização no modo Emulator local. |
| `npm run dev:cloud` | Força a inicialização no modo Cloud (com travas de segurança). |
| `npm run env:check` | Realiza diagnóstico completo de portas, ambiente ativo e segurança sem iniciar servidores. |
| `npm run seed:local` | Popula usuários e demandas de teste no Firebase Emulator local sob demanda. |
| `npm run emulators` | Inicia apenas os emuladores do Firebase isoladamente. |
| `npm run emulators:persist` | Inicia os emuladores persistindo dados na pasta `./emulator-data`. |
| `npm run test:env` | Executa a suíte de testes do gerenciador de ambientes. |
| `npm run deploy:indexes` | Faz o deploy dos índices compostos do Firestore no projeto Cloud configurado. |

---

## 4. Topologia de Rede e Portas

| Serviço / Componente | Endereço / Porta | Modo Emulator | Modo Cloud |
| :--- | :--- | :---: | :---: |
| **Backend API** | `http://localhost:3000` | Ativo | Ativo |
| **Frontend Cidadão** | `http://localhost:5173` | Ativo | Ativo |
| **Frontend Prefeitura** | `http://localhost:5174` | Ativo | Ativo |
| **Firestore Emulator** | `127.0.0.1:8080` | Ativo | Inativo |
| **Auth Emulator** | `127.0.0.1:9099` | Ativo | Inativo |
| **Emulator Suite UI** | `http://127.0.0.1:4000` | Ativo | Inativo |
| **Emulator Hub** | `127.0.0.1:4400` | Ativo | Inativo |

---

## 5. Como Configurar em um Novo Computador (Instruções para o William)

Para configurar o projeto em uma nova máquina de desenvolvimento, siga estes 4 passos simples:

### Passo 1: Clonar o repositório e instalar dependências
```bash
git clone <url-do-repositorio>
cd FalaCidadao
npm run install:all
```

### Passo 2: Criar o arquivo `.env` a partir do modelo
Na raiz do projeto:
```bash
# No Windows (PowerShell):
Copy-Item .env.example .env

# No Linux/macOS:
cp .env.example .env
```
> O arquivo `.env.example` já vem configurado com `FIREBASE_ENV=emulator` e `FIREBASE_PROJECT_ID=demo-falacidadao`. Nenhuma chave privada ou configuração na nuvem é necessária para começar a desenvolver!

### Passo 3: Verificar o ambiente
```bash
npm run env:check
```
O comando confirmará que as portas estão livres e a configuração está íntegra.

### Passo 4: Iniciar o sistema completo
```bash
npm run dev
```

### (Opcional) Popular dados de teste no emulador
Em outro terminal (com o sistema rodando):
```bash
npm run seed:local
```
**Credenciais de teste geradas no Painel da Prefeitura (`http://localhost:5174`):**
- **Gestor Geral**: `gestor@prefeitura.gov.br` / senha: `senha123`
- **Saúde**: `saude@prefeitura.gov.br` / senha: `senha123`
- **Infraestrutura**: `obras@prefeitura.gov.br` / senha: `senha123`

---

## 6. Como Conectar ao Firebase Cloud

Caso precise conectar ao Firebase na Nuvem:

1. No arquivo `.env` da raiz, altere:
```env
FIREBASE_ENV=cloud
FIREBASE_PROJECT_ID=falacidadao-7d70e
```

2. Como `falacidadao-7d70e` é um projeto real de produção, **confirme explicitamente a trava de segurança**:
```env
CONFIRM_FIREBASE_CLOUD=true
```
*(Se esta variável não estiver como `true`, a inicialização é abortada preventivamente).*

3. Forneça as credenciais de conta de serviço diretamente no `.env` da raiz (Fonte Única de Verdade):
```env
FIREBASE_CLIENT_EMAIL="firebase-adminsdk-xxxxx@falacidadao-7d70e.iam.gserviceaccount.com"
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
FIREBASE_API_KEY="AIzaSy..."
```

4. Inicie o sistema:
```bash
npm run dev
```
*(O inicializador detectará o modo Cloud, validará as credenciais e iniciará backend e frontends sem abrir emuladores).*
