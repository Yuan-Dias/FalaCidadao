/**
 * Fala Cidadão - Gerenciador Central de Ambientes Firebase
 * 
 * Responsabilidades:
 * - Ler configurações de ambiente (.env raiz e de subprojetos)
 * - Validar o modo selecionado (FIREBASE_ENV: emulator | cloud)
 * - Garantir paridade e consistência entre Backend, Frontend Cidadão e Frontend Prefeitura
 * - Aplicar travas estritas de segurança para impedir conexões acidentais com Firebase Cloud / Produção
 * - Detectar conflitos de portas antes de iniciar qualquer serviço
 * - Proteger credenciais sensíveis contra vazamento para os frontends
 */

const fs = require('fs');
const path = require('path');
const net = require('net');

const DEFAULT_EMULATOR_PROJECT = 'demo-falacidadao';
const KNOWN_CLOUD_PROD_PROJECT = 'falacidadao-7d70e';

const PORT_MAP = {
  firestore: 8080,
  auth: 9099,
  ui: 4000,
  hub: 4400,
  backend: 3000,
  cidadao: 5173,
  prefeitura: 5174
};

/**
 * Faz parse de conteúdo de arquivo .env de maneira segura e independente
 */
function parseEnvContent(content) {
  const result = {};
  if (!content) return result;

  const lines = content.split('\n');
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    const match = line.match(/^([A-Za-z0-9_]+)\s*=\s*(.*)$/);
    if (match) {
      const key = match[1].trim();
      let value = match[2].trim();

      // Remove aspas simples ou duplas ao redor do valor
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      result[key] = value;
    }
  }
  return result;
}

/**
 * Lê um arquivo .env se existir no caminho especificado
 */
function readEnvFileIfExists(filePath) {
  if (fs.existsSync(filePath)) {
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      return parseEnvContent(content);
    } catch {
      return {};
    }
  }
  return {};
}

/**
 * Verifica se uma porta TCP está disponível para escuta
 */
function checkPortFree(port, host = '127.0.0.1') {
  return new Promise((resolve) => {
    const server = net.createServer();
    server.unref();

    server.once('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        resolve(false);
      } else {
        // Outros erros de permissão ou rede
        resolve(false);
      }
    });

    server.once('listening', () => {
      server.close(() => {
        resolve(true);
      });
    });

    server.listen(port, host);
  });
}

/**
 * Valida a disponibilidade de todas as portas relevantes para o ambiente
 */
async function auditPorts(isEmulator) {
  const portsToCheck = isEmulator
    ? [
        { name: 'Firestore Emulator', port: PORT_MAP.firestore },
        { name: 'Auth Emulator', port: PORT_MAP.auth },
        { name: 'Emulator Suite UI', port: PORT_MAP.ui },
        { name: 'Backend API', port: PORT_MAP.backend },
        { name: 'Frontend Cidadão', port: PORT_MAP.cidadao },
        { name: 'Frontend Prefeitura', port: PORT_MAP.prefeitura }
      ]
    : [
        { name: 'Backend API', port: PORT_MAP.backend },
        { name: 'Frontend Cidadão', port: PORT_MAP.cidadao },
        { name: 'Frontend Prefeitura', port: PORT_MAP.prefeitura }
      ];

  const results = [];
  for (const item of portsToCheck) {
    const free = await checkPortFree(item.port);
    results.push({ ...item, free });
  }
  return results;
}

/**
 * Carrega e valida o ambiente completo do sistema Fala Cidadão
 * @param {Object} options
 * @param {string} [options.rootDir] Diretório raiz do projeto
 * @param {string} [options.targetEnv] Forçar ambiente ('emulator' | 'cloud')
 * @param {Object} [options.envOverride] Sobrescrever process.env para testes
 */
function resolveSystemEnvironment(options = {}) {
  const rootDir = options.rootDir || path.resolve(__dirname, '../..');
  const envSource = options.envOverride || process.env;

  const rootEnvFile = path.resolve(rootDir, '.env');
  const backendEnvFile = path.resolve(rootDir, 'backend/.env');
  const backendEmulatorEnvFile = path.resolve(rootDir, 'backend/.env.emulator');
  const cidadaoEnvFile = path.resolve(rootDir, 'frontend/cidadao/.env');

  const rootEnv = options.mockFiles?.rootEnv !== undefined ? options.mockFiles.rootEnv : readEnvFileIfExists(rootEnvFile);
  const backendEnv = options.mockFiles?.backendEnv !== undefined ? options.mockFiles.backendEnv : readEnvFileIfExists(backendEnvFile);
  const backendEmulatorEnv = options.mockFiles?.backendEmulatorEnv !== undefined ? options.mockFiles.backendEmulatorEnv : readEnvFileIfExists(backendEmulatorEnvFile);
  const cidadaoEnv = options.mockFiles?.cidadaoEnv !== undefined ? options.mockFiles.cidadaoEnv : readEnvFileIfExists(cidadaoEnvFile);

  // Determina FIREBASE_ENV com precedência: targetEnv > process.env > rootEnv > 'emulator'
  let firebaseEnv = (
    options.targetEnv ||
    envSource.FIREBASE_ENV ||
    rootEnv.FIREBASE_ENV ||
    ''
  ).trim().toLowerCase();

  // Fallback seguro explícito: se não especificado, adota 'emulator' por ser seguro
  if (!firebaseEnv) {
    firebaseEnv = 'emulator';
  }

  if (firebaseEnv !== 'emulator' && firebaseEnv !== 'cloud') {
    throw new Error(
      `[ERRO DE CONFIGURAÇÃO] Valor inválido para FIREBASE_ENV: '${firebaseEnv}'.\n` +
      `Valores válidos permitidos:\n` +
      `  • FIREBASE_ENV=emulator  (Firebase Authentication e Firestore locais)\n` +
      `  • FIREBASE_ENV=cloud     (Firebase na Nuvem explicitamente configurado)\n` +
      `Defina a variável no arquivo .env raiz ou via linha de comando.`
    );
  }

  const isEmulator = firebaseEnv === 'emulator';

  let projectId = '';
  let backendConfig = {};
  let cidadaoConfig = {};
  let prefeituraConfig = {};
  let securityWarnings = [];
  let securityErrors = [];

  if (isEmulator) {
    projectId = (
      envSource.FIREBASE_PROJECT_ID ||
      rootEnv.FIREBASE_PROJECT_ID ||
      backendEmulatorEnv.FIREBASE_PROJECT_ID ||
      DEFAULT_EMULATOR_PROJECT
    ).trim();

    // Validação de segurança: Projeto emulator DEVE conter o prefixo demo-
    if (!projectId.startsWith('demo-')) {
      securityErrors.push(
        `[SEGURANÇA] O Project ID do modo Emulator ('${projectId}') DEVE começar com o prefixo 'demo-'!\n` +
        `Exemplo recomendado: 'demo-falacidadao'. O prefixo 'demo-' assegura que o Google Cloud rejeite qualquer conexão de nuvem.`
      );
    }

    const firestoreHost = envSource.FIRESTORE_EMULATOR_HOST || rootEnv.FIRESTORE_EMULATOR_HOST || backendEmulatorEnv.FIRESTORE_EMULATOR_HOST || `127.0.0.1:${PORT_MAP.firestore}`;
    const authHost = envSource.FIREBASE_AUTH_EMULATOR_HOST || rootEnv.FIREBASE_AUTH_EMULATOR_HOST || backendEmulatorEnv.FIREBASE_AUTH_EMULATOR_HOST || `127.0.0.1:${PORT_MAP.auth}`;

    backendConfig = {
      ...backendEmulatorEnv,
      NODE_ENV: 'development',
      PORT: envSource.PORT || rootEnv.PORT || backendEmulatorEnv.PORT || '3000',
      FIREBASE_ENV: 'emulator',
      IS_EMULATOR_TEST: 'true',
      USE_FIREBASE_EMULATOR: 'true',
      FIREBASE_PROJECT_ID: projectId,
      FIRESTORE_EMULATOR_HOST: firestoreHost,
      FIREBASE_AUTH_EMULATOR_HOST: authHost,
      FIREBASE_API_KEY: 'fake-emulator-api-key',
      CPF_PEPPER: envSource.CPF_PEPPER || rootEnv.CPF_PEPPER || backendEmulatorEnv.CPF_PEPPER || 'dev-test-pepper-fala-cidadao-local-only-key',
      CPF_CIPHER_KEY: envSource.CPF_CIPHER_KEY || rootEnv.CPF_CIPHER_KEY || backendEmulatorEnv.CPF_CIPHER_KEY || '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
      ALLOWED_ORIGINS: 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://localhost:3000'
    };

    // Remove qualquer credencial de serviço real caso resida no ambiente
    delete backendConfig.FIREBASE_CLIENT_EMAIL;
    delete backendConfig.FIREBASE_PRIVATE_KEY;

    cidadaoConfig = {
      VITE_FIREBASE_PROJECT_ID: projectId,
      VITE_API_URL: '/api'
    };

    prefeituraConfig = {
      VITE_FIREBASE_PROJECT_ID: projectId,
      API_PROXY_TARGET: 'http://127.0.0.1:3000'
    };

  } else {
    // MODO CLOUD
    let candidateCloudProject = (
      envSource.FIREBASE_CLOUD_PROJECT_ID ||
      rootEnv.FIREBASE_CLOUD_PROJECT_ID ||
      envSource.FIREBASE_PROJECT_ID ||
      ''
    ).trim();

    if (!candidateCloudProject || candidateCloudProject.startsWith('demo-')) {
      // Se não informado ou se for demo-, verifica rootEnv ou backendEnv
      if (rootEnv.FIREBASE_PROJECT_ID && !rootEnv.FIREBASE_PROJECT_ID.startsWith('demo-')) {
        candidateCloudProject = rootEnv.FIREBASE_PROJECT_ID.trim();
      } else if (backendEnv.FIREBASE_PROJECT_ID && !backendEnv.FIREBASE_PROJECT_ID.startsWith('demo-')) {
        candidateCloudProject = backendEnv.FIREBASE_PROJECT_ID.trim();
      }
    }
    projectId = candidateCloudProject;

    if (!projectId || projectId.startsWith('demo-')) {
      securityErrors.push(
        `[ERRO DE CONFIGURAÇÃO] Modo Cloud ativado, mas FIREBASE_PROJECT_ID não é um projeto válido de nuvem!\n` +
        `Projetos com prefixo 'demo-' pertencem exclusivamente ao modo Emulator.\n` +
        `Defina o ID do projeto no Firebase Console (ex: falacidadao-7d70e) no arquivo .env.`
      );
    }

    const clientEmail = (envSource.FIREBASE_CLIENT_EMAIL || rootEnv.FIREBASE_CLIENT_EMAIL || backendEnv.FIREBASE_CLIENT_EMAIL || '').trim();
    const privateKey = (envSource.FIREBASE_PRIVATE_KEY || rootEnv.FIREBASE_PRIVATE_KEY || backendEnv.FIREBASE_PRIVATE_KEY || '').trim();
    const apiKey = (envSource.FIREBASE_API_KEY || rootEnv.FIREBASE_API_KEY || backendEnv.FIREBASE_API_KEY || '').trim();

    if (!clientEmail || !privateKey || !apiKey) {
      const missing = [];
      if (!clientEmail) missing.push('FIREBASE_CLIENT_EMAIL');
      if (!privateKey) missing.push('FIREBASE_PRIVATE_KEY');
      if (!apiKey) missing.push('FIREBASE_API_KEY');

      securityErrors.push(
        `[ERRO DE CONFIGURAÇÃO] Modo Cloud ativado, mas faltam credenciais do Firebase Admin!\n` +
        `Variáveis ausentes: ${missing.join(', ')}.\n` +
        `Forneça-as no arquivo .env raiz ou backend/.env para conectar ao Firebase Cloud.`
      );
    }

    // Trava de segurança para produção / projeto real na nuvem
    const isCloudProduction = projectId === KNOWN_CLOUD_PROD_PROJECT || (Boolean(projectId) && !projectId.startsWith('demo-')) || (envSource.NODE_ENV === 'production');
    const confirmation = (
      envSource.CONFIRM_FIREBASE_CLOUD ||
      rootEnv.CONFIRM_FIREBASE_CLOUD ||
      envSource.ALLOW_FIREBASE_CLOUD ||
      rootEnv.ALLOW_FIREBASE_CLOUD ||
      ''
    ).trim().toLowerCase();

    if (isCloudProduction && confirmation !== 'true') {
      securityErrors.push(
        `[TRAVA DE SEGURANÇA - FIREBASE CLOUD]\n` +
        `O projeto '${projectId}' é um ambiente Firebase real na Nuvem!\n` +
        `Para impedir qualquer conexão acidental com dados remotos,\n` +
        `a inicialização requer confirmação explícita.\n\n` +
        `Para confirmar a operação intencional, adicione ao seu .env:\n` +
        `  CONFIRM_FIREBASE_CLOUD=true\n\n` +
        `Inicialização abortada preventivamente.`
      );
    }

    backendConfig = {
      ...backendEnv,
      NODE_ENV: envSource.NODE_ENV || 'production',
      PORT: envSource.PORT || rootEnv.PORT || backendEnv.PORT || '3000',
      FIREBASE_ENV: 'cloud',
      FIREBASE_PROJECT_ID: projectId,
      FIREBASE_CLIENT_EMAIL: clientEmail,
      FIREBASE_PRIVATE_KEY: privateKey,
      FIREBASE_API_KEY: apiKey,
      ALLOWED_ORIGINS: envSource.ALLOWED_ORIGINS || rootEnv.ALLOWED_ORIGINS || backendEnv.ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://localhost:3000'
    };

    // Remove referências a emulador para não misturar ambientes
    delete backendConfig.FIRESTORE_EMULATOR_HOST;
    delete backendConfig.FIREBASE_AUTH_EMULATOR_HOST;
    delete backendConfig.IS_EMULATOR_TEST;
    delete backendConfig.USE_FIREBASE_EMULATOR;

    cidadaoConfig = {
      VITE_FIREBASE_PROJECT_ID: projectId,
      VITE_API_URL: '/api'
    };

    prefeituraConfig = {
      VITE_FIREBASE_PROJECT_ID: projectId,
      API_PROXY_TARGET: 'http://127.0.0.1:3000'
    };
  }

  // Validação de paridade entre Frontend e Backend
  const backendProject = backendConfig.FIREBASE_PROJECT_ID;
  const cidadaoProject = cidadaoConfig.VITE_FIREBASE_PROJECT_ID;
  const prefeituraProject = prefeituraConfig.VITE_FIREBASE_PROJECT_ID;

  if (backendProject !== cidadaoProject || backendProject !== prefeituraProject) {
    securityErrors.push(
      `[INCONSISTÊNCIA DE AMBIENTE] Project ID diverge entre as aplicações!\n` +
      `  • Backend:            ${backendProject}\n` +
      `  • Frontend Cidadão:   ${cidadaoProject}\n` +
      `  • Frontend Prefeitura: ${prefeituraProject}\n` +
      `Todos os componentes do sistema devem apontar para o mesmo Firebase Project ID.`
    );
  }

  // Validação de vazamento de segredos para os frontends
  for (const [key, val] of Object.entries({ ...cidadaoConfig, ...prefeituraConfig })) {
    const k = key.toUpperCase();
    if (k.includes('PRIVATE_KEY') || k.includes('SECRET') || k.includes('PEPPER') || k.includes('CIPHER')) {
      securityErrors.push(
        `[FALHA GRAVE DE SEGURANÇA] Credencial privada detectada na configuração do frontend: ${key}!`
      );
    }
  }

  return {
    firebaseEnv,
    isEmulator,
    projectId,
    rootDir,
    backendConfig,
    cidadaoConfig,
    prefeituraConfig,
    securityErrors,
    securityWarnings,
    hasRootEnv: fs.existsSync(rootEnvFile),
    hasBackendEnv: fs.existsSync(backendEnvFile),
    hasBackendEmulatorEnv: fs.existsSync(backendEmulatorEnvFile)
  };
}

module.exports = {
  PORT_MAP,
  DEFAULT_EMULATOR_PROJECT,
  KNOWN_CLOUD_PROD_PROJECT,
  parseEnvContent,
  readEnvFileIfExists,
  checkPortFree,
  auditPorts,
  resolveSystemEnvironment
};
