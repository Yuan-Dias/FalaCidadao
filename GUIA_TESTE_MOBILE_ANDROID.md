# GUIA OFICIAL DE TESTE NO ANDROID/CHROME — FALA CIDADÃO
**Projeto:** Fala Cidadão  
**Finalidade:** Roteiro operacional seguro e isolado para testes em dispositivo móvel físico Android com Google Chrome  
**Segurança:** Utiliza Firebase Local Emulator Suite (sem risco de poluição de dados reais) e túnel temporário HTTPS (para Secure Contexts de Câmera e GPS).

---

## 1. PRÉ-REQUISITOS

Certifique-se de que a máquina de desenvolvimento e o dispositivo móvel atendem aos seguintes requisitos:

1. **No Computador de Desenvolvimento:**
   - **Node.js:** Versão 20+ instalada.
   - **Java (JDK):** Versão 17+ ou superior instalada (necessário para o Firebase Emulator Suite; detectada versão Java 25 LTS).
   - **Cloudflared:** Utilitário Cloudflare Tunnel instalado (já detectado na máquina: `cloudflared version 2026.3.0`).
   - **Dependências instaladas:** Backend e Frontend com `npm install` concluído.
2. **No Smartphone Android:**
   - **Aparelho:** Celular com câmera traseira física e GPS integrados.
   - **Navegador:** Google Chrome atualizado.
   - **Conectividade:** Conectado à internet (Wi-Fi ou 4G/5G).

---

## 2. ARQUITETURA DO AMBIENTE DE TESTE MÓVEL

```
+--------------------------------------------------------------------------------------------------+
|                                  FLUXO ISOLADO DE TESTE MÓVEL                                    |
|                                                                                                  |
|  [ Celular Android / Chrome ]                                                                    |
|           │ (Acesso HTTPS seguro via túnel público temporário)                                   |
|           ▼                                                                                      |
|  [ Cloudflare Quick Tunnel ] ──(HTTPS)──> [ Vite Dev Server: porta 5173 (host 0.0.0.0) ]        |
|                                                  │                                               |
|                                                  │ (Proxy reverso local em /api e /uploads)      |
|                                                  ▼                                               |
|                                           [ Express Backend: porta 3000 ]                        |
|                                                  │                                               |
|                                                  │ (Conexão local forçada a emuladores demo)     |
|                                                  ▼                                               |
|                                   [ Firebase Local Emulator Suite ]                              |
|                                      ├── Firestore: 127.0.0.1:8080                               |
|                                      ├── Auth: 127.0.0.1:9099                                    |
|                                      └── Emulator UI: 127.0.0.1:4000 (Apenas localhost)          |
+--------------------------------------------------------------------------------------------------+
```

### Por que esta arquitetura é 100% segura?
1. **Zero Contato com Produção:** O backend roda com a flag `IS_EMULATOR_TEST=true` e `FIREBASE_PROJECT_ID=demo-falacidadao`. A trava de segurança de código aborta o processo se houver qualquer tentativa de conectar ao projeto `falacidadao-7d70e` ou com chaves reais.
2. **Zero Exposição de Banco ou Backend:** Apenas o servidor Vite (porta 5173) é exposto ao túnel. O Express (3000) e os Emuladores (8080, 9099, 4000) ficam fechados no loopback do PC (`127.0.0.1`).
3. **Câmera e GPS Habilitados:** A URL HTTPS gerada pelo Cloudflare Tunnel satisfaz o requisito estrito de *Secure Contexts* exigido pelo Chrome no Android.

---

## 3. PASSO A PASSO DE INICIALIZAÇÃO DO AMBIENTE

Abra **três terminais** (PowerShell) na pasta raiz do projeto:

### Terminal 1: Iniciar os Emuladores do Firebase
Execute o comando na raiz:
```powershell
npx firebase-tools emulators:start --only firestore,auth --project demo-falacidadao
```
*Aguarde a mensagem:*
`✔ All emulators ready! It is now safe to connect your app.`  
`Firestore: 127.0.0.1:8080 | Auth: 127.0.0.1:9099 | UI: http://127.0.0.1:4000`

---

### Terminal 2: Iniciar o Backend no Modo Emulador
Na raiz do projeto, execute:
```powershell
npx tsx --env-file=backend/.env.emulator backend/src/server.ts
```
*Aguarde as mensagens de inicialização:*
`[INFO] [FIREBASE] Inicializando em modo EMULADOR LOCAL isolado (Project ID: demo-falacidadao, Firestore: 127.0.0.1:8080)`  
`[INFO] [FIREBASE] Conexão com Firestore Emulator verificada com sucesso em 127.0.0.1:8080`  
`[INFO] Servidor rodando na porta 3000`

---

### Terminal 3: Iniciar o Frontend Vite com Proxy
Na raiz do projeto, execute:
```powershell
npm --prefix frontend/cidadao run dev
```
*Aguarde a mensagem:*
`➜ Local: http://localhost:5173/`  
`➜ Network: http://<seu-ip-local>:5173/`

---

## 4. ATIVAÇÃO DO TÚNEL TEMPORÁRIO HTTPS (APENAS QUANDO FOR TESTAR)

> [!IMPORTANT]
> **O túnel NÃO deve ser deixado ativo indefinidamente.** Inicie-o apenas no momento em que for pegar o celular para testar e encerre-o (`Ctrl + C`) ao finalizar a bateria de testes.

Em um **quarto terminal**, execute:
```powershell
cloudflared tunnel --url http://localhost:5173
```

O Cloudflare exibirá no terminal várias linhas de log. Localize a linha que contém a URL pública gerada:
```text
+--------------------------------------------------------------------------------------------+
| Your quick Tunnel has been created! Visit it at (it may take some time to be reachable):  |
| https://xxxxxxxxxxxxxx.trycloudflare.com                                                   |
+--------------------------------------------------------------------------------------------+
```

---

## 5. ROTEIRO DE TESTE NO SMARTPHONE ANDROID

1. **Abrir a Aplicação no Chrome:**
   - No celular Android, abra o aplicativo **Google Chrome**.
   - Digite na barra de endereços a URL HTTPS fornecida pelo Cloudflare Tunnel (ex: `https://...trycloudflare.com`).
   - A página inicial do **Fala Cidadão** será carregada com suporte nativo a PWA.

2. **Iniciar o Registro:**
   - Toque em **"Registrar Demanda"** para abrir o formulário.

3. **Captura da Fotografia em Tempo Real:**
   - Toque no botão **"Tirar Foto"**.
   - O Chrome solicitará: *"trycloudflare.com quer usar sua câmera"*. Toque em **"Permitir"** (ou "Durante o uso do app").
   - O visor da câmera ao vivo será aberto com a câmera traseira (`environment`).
   - Enquadre a ocorrência (ex: buraco, iluminação, calçada) e toque em **"Fotografar Ocorrência"**.

4. **Captura do Sinal GPS:**
   - Imediatamente após tocar no botão de fotografar, o Chrome solicitará: *"trycloudflare.com quer saber seu local"*. Toque em **"Permitir"**.
   - O aplicativo obterá as coordenadas com alta precisão (`maximumAge: 0`, precisão ≤ 200m).
   - O frame da câmera será congelado e o backend executará a geocodificação reversa oficial no Nominatim.
   - O endereço obtido (Rua, Bairro, Cidade) será preenchido automaticamente na tela.

5. **Preenchimento dos Dados:**
   - Digite um CPF válido (ex: seu CPF real ou gerado para teste matemático).
   - Digite a Descrição do relato (mínimo de 5 caracteres e máximo de 500).

6. **Envio da Demanda:**
   - Toque em **"Registrar Demanda"**.
   - O arquivo da foto será processado e compactado em WebP canônico pelo backend.
   - O token de upload e o geoToken serão consumidos de forma atômica no Firestore Emulator.
   - A tela de confirmação exibirá o **Protocolo Gerado** (ex: `2026.11.000001`).

7. **Consulta da Demanda pelo Celular:**
   - Toque em **"Consultar Demanda"** e informe o protocolo gerado e os dígitos do CPF.
   - Verifique que os dados completos, histórico inicial e a **fotografia capturada** carregam perfeitamente na tela do celular.

---

## 6. COMO VERIFICAR OS DADOS NO EMULATOR UI (NO PC)

No computador, abra o navegador e acesse:
```text
http://127.0.0.1:4000
```
- Clique na aba **Firestore**:
  - Verifique que a coleção `demandas` contém o documento criado no teste.
  - Verifique que as coleções temporárias `uploads_temporarios` e `geocodificacoes_temporarias` possuem os tokens marcados como `consumido: true` e associados ao protocolo.
- **Garantia:** Acesse o console do Google Cloud do projeto `falacidadao-7d70e` (se desejar) e confirme que **nenhum dado foi gravado na base de produção**.

---

## 7. ENCERRAMENTO SEGURO DO AMBIENTE

Ao concluir os testes móveis:

1. **Terminal 4 (Túnel):** Pressione `Ctrl + C` para fechar o Cloudflare Tunnel. A URL pública deixará de responder imediatamente.
2. **Terminal 3 (Frontend):** Pressione `Ctrl + C` para desligar o Vite.
3. **Terminal 2 (Backend):** Pressione `Ctrl + C` para encerrar a API Express.
4. **Terminal 1 (Emuladores):** Pressione `Ctrl + C` para parar os emuladores locais. Os dados em memória do emulador são limpos automaticamente.
