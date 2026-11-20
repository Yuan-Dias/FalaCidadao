# GUIA DE HOMOLOGAÇÃO LOCAL COM FIREBASE EMULATOR SUITE — FALA CIDADÃO

Este documento instrui como executar o ecossistema completo do Fala Cidadão (Backend, Frontend Cidadão, Frontend Prefeitura e Classificador Inteligente de IA) em ambiente 100% isolado da nuvem, utilizando o **Firebase Emulator Suite**.

---

## 1. Pré-requisitos

1. **Node.js**: Versão `>= 20.0.0` (recomendado LTS `>= 22` ou `v24.11.0` já presente no ambiente).
2. **Java Runtime Environment (JRE)**: Versão `>= 11` (necessário para a execução do Firestore Emulator em Java; versão 25 LTS já instalada no sistema).
3. **Modelos de IA do Classificador**: Artefatos locais offline presentes em `backend/assets/models/`:
   - `model_quantized.onnx` (~118 MB)
   - `tokenizer.json` (~17 MB)
   - `config.json` e `tokenizer_config.json`
   > Caso precise verificar ou provisionar, execute: `npm --prefix backend run setup:models`.
4. **Firebase Tools**: Executado via `npx firebase-tools` (já baixado no cache do npm, sem necessidade de instalação global ou alterações em pacotes de produção).

---

## 2. Topologia de Rede e Portas Utilizadas

Não há sobreposição nem conflito entre os serviços:

| Serviço / Componente | Endereço / Porta | Finalidade |
| :--- | :--- | :--- |
| **Firestore Emulator** | `127.0.0.1:8080` | Banco de dados NoSQL local emulado |
| **Auth Emulator** | `127.0.0.1:9099` | Provedor de identidade local (REST e tokens JWT) |
| **Emulator Suite UI** | `http://127.0.0.1:4000` | Painel gráfico para inspecionar banco e usuários |
| **Backend API** | `http://localhost:3000` | Servidor Express + Classificador ONNX |
| **Frontend Cidadão** | `http://localhost:5173` | Interface PWA do Cidadão para registrar demandas |
| **Frontend Prefeitura** | `http://localhost:5174` | Painel Administrativo de Gestão e Triagem |
| **Emulator Hub** | `127.0.0.1:4400` | Barramento interno de coordenação dos emuladores |

---

## 3. Arquivos de Configuração

### 3.1. `firebase.json` (Raiz)
Define as portas e hosts locais sem exigir conexão com nuvem:
```json
{
  "emulators": {
    "auth": {
      "port": 9099,
      "host": "127.0.0.1"
    },
    "firestore": {
      "port": 8080,
      "host": "127.0.0.1"
    },
    "ui": {
      "enabled": true,
      "port": 4000,
      "host": "127.0.0.1"
    },
    "singleProjectMode": true
  }
}
```

### 3.2. `.firebaserc` (Raiz)
Define o projeto padrão com prefixo de demonstração:
```json
{
  "projects": {
    "default": "demo-falacidadao"
  }
}
```

### 3.3. `backend/.env.emulator`
Variáveis estritas de isolamento:
```env
NODE_ENV=development
PORT=3000
IS_EMULATOR_TEST=true
USE_FIREBASE_EMULATOR=true
FIREBASE_PROJECT_ID=demo-falacidadao
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
FIREBASE_API_KEY=fake-emulator-api-key
API_BASE_URL=http://localhost:3000
ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://localhost:3000
FIREBASE_CLIENT_EMAIL=""
FIREBASE_PRIVATE_KEY=""
CPF_PEPPER=dev-test-pepper-fala-cidadao-local-only-key
CPF_CIPHER_KEY=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef
```

---

## 4. Comandos de Inicialização

### Passo 1: Iniciar os Emuladores do Firebase
Em um terminal dedicado na raiz do projeto:
```bash
npm run emulators
```
*(Ou diretamente: `npx firebase-tools emulators:start --only firestore,auth`)*

> O painel visual estará disponível em `http://localhost:4000`.

### Passo 2: Popular Dados Iniciais (Seed de Usuários e Demandas)
Em outro terminal (com os emuladores rodando):
```bash
npm run seed:local
```
*(Ou no diretório backend: `npm --prefix backend run seed:emulator`)*

**Credenciais criadas para o Painel da Prefeitura:**
- **Gestor Geral**: `gestor@prefeitura.gov.br` / senha: `senha123`
- **Secretaria de Saúde**: `saude@prefeitura.gov.br` / senha: `senha123`
- **Secretaria de Infraestrutura**: `obras@prefeitura.gov.br` / senha: `senha123`

### Passo 3: Iniciar o Backend no Modo Local
```bash
npm --prefix backend run dev:local
```
*(Inicia o servidor Node com o classificador ONNX quantizado e drenagem de fila apontados para os emuladores).*

### Passo 4: Iniciar os Frontends
- **Cidadão**: `npm --prefix frontend/cidadao run dev` (Acesso: `http://localhost:5173`)
- **Prefeitura**: `npm --prefix frontend/prefeitura run dev` (Acesso: `http://localhost:5174`)

> **Atalho para iniciar Backend + Cidadão + Prefeitura juntos:**
> ```bash
> npm run dev:local
> ```

---

## 5. Como Encerrar os Serviços

1. Pressione `Ctrl + C` nos terminais abertos.
2. Caso algum processo permaneça em segundo plano no Windows (PowerShell):
```powershell
Stop-Process -Id (Get-NetTCPConnection -LocalPort 8080,9099,4000,3000,5173,5174 -ErrorAction SilentlyContinue).OwningProcess -Force
```

---

## 6. Garantias de Isolamento e Segurança

1. **Prefixo `demo-`**: O projeto configurado é `demo-falacidadao`. Segundo as especificações da Google Cloud, qualquer tentativa de requisição com esse ID aos servidores reais de produção é sumariamente rejeitada pela infraestrutura do Google.
2. **Remoção de Credenciais**: Quando o backend sobe em modo emulador, ele descarta intencionalmente `FIREBASE_PRIVATE_KEY` e `FIREBASE_CLIENT_EMAIL` de `process.env`.
3. **Bloqueio de Fallback Silencioso**: Se o backend for iniciado em modo emulador sem `FIRESTORE_EMULATOR_HOST` ou `FIREBASE_AUTH_EMULATOR_HOST`, a inicialização é imediatamente **abortada com erro fatal** (`ERRO DE SEGURANÇA`), impedindo que caia silenciosamente em produção.
4. **Roteamento de Auth REST**: Endpoints de login e refresh que chamam o Identity Toolkit são reescritos para `http://127.0.0.1:9099/identitytoolkit.googleapis.com` em vez da URL pública de produção `https://identitytoolkit.googleapis.com`.
5. **Auditoria Visual**: Todos os dados criados (demandas, usuários e sugestões de IA) podem ser conferidos em tempo real na interface local: `http://127.0.0.1:4000/firestore`.
