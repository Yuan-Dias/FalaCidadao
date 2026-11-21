#!/usr/bin/env node
/**
 * Fala Cidadão - Inicializador Unificado do Sistema Completo
 * 
 * Permite iniciar todo o ecossistema com um único comando:
 *   npm run dev
 * 
 * Fluxo:
 * 1. Lê a configuração centralizada de ambiente (FIREBASE_ENV: emulator | cloud)
 * 2. Valida regras de isolamento, project IDs e credenciais de segurança
 * 3. Inicia em paralelo com cores e identificadores:
 *    - Firebase Emulators (apenas no modo emulator)
 *    - Backend API + Motor Semântico de IA
 *    - Frontend Cidadão (Vite)
 *    - Frontend Prefeitura (Vite)
 * 4. Detecta falhas de qualquer serviço e encerra todos os processos filhos no Ctrl+C
 */

const path = require('path');
const concurrently = require('concurrently');
const { resolveSystemEnvironment, auditPorts, PORT_MAP } = require('./lib/env-manager.js');

// Lê argumentos de linha de comando para suportar overrides: --env=emulator ou --env=cloud
function getCliTargetEnv() {
  const args = process.argv.slice(2);
  for (const arg of args) {
    if (arg.startsWith('--env=')) {
      return arg.split('=')[1].trim();
    }
  }
  return null;
}

async function start() {
  const targetEnv = getCliTargetEnv();

  let config;
  try {
    config = resolveSystemEnvironment({ targetEnv });
  } catch (err) {
    console.error('\n❌ [FALHA DE INICIALIZAÇÃO]:');
    console.error(err.message);
    process.exit(1);
  }

  const { firebaseEnv, isEmulator, projectId, rootDir, backendConfig, cidadaoConfig, prefeituraConfig, securityErrors, securityWarnings } = config;

  if (securityErrors.length > 0) {
    console.error('\n❌ [INICIALIZAÇÃO ABORTADA POR SEGURANÇA]:');
    securityErrors.forEach((e) => console.error(e));
    process.exit(1);
  }

  // Banner informativo de inicialização
  console.log('\n' + '='.repeat(70));
  console.log('           INICIALIZAÇÃO UNIFICADA — FALA CIDADÃO               ');
  console.log('='.repeat(70));
  console.log(`Ambiente Selecionado:     ${isEmulator ? 'EMULATOR (100% Local / Homologação Segura)' : 'CLOUD (Firebase na Nuvem)'}`);
  console.log(`Firebase Project ID:      ${projectId}`);
  console.log(`Trava de Nuvem:           ${isEmulator ? 'ISOLAMENTO TOTAL ATIVO' : 'CONEXÃO CLOUD ATIVA'}`);
  console.log('-'.repeat(70));
  console.log('Serviços que serão iniciados:');
  if (isEmulator) {
    console.log(`  [emulators]   Firebase Emulators (Firestore: ${PORT_MAP.firestore}, Auth: ${PORT_MAP.auth}, UI: ${PORT_MAP.ui})`);
  }
  console.log(`  [backend]     Backend API + Motor de IA (Porta ${PORT_MAP.backend})`);
  console.log(`  [cidadao]     Frontend Cidadão (http://localhost:${PORT_MAP.cidadao})`);
  console.log(`  [prefeitura]  Frontend Prefeitura (http://localhost:${PORT_MAP.prefeitura})`);
  console.log('='.repeat(70) + '\n');

  if (securityWarnings.length > 0) {
    securityWarnings.forEach((w) => console.warn('⚠️  ' + w));
  }

  // Validação prévia de portas
  const portAudit = await auditPorts(isEmulator);
  const occupiedPorts = portAudit.filter((p) => !p.free);
  if (occupiedPorts.length > 0) {
    console.warn('⚠️  AVISO DE PORTAS EM USO ANTES DA INICIALIZAÇÃO:');
    occupiedPorts.forEach((p) => {
      console.warn(`   • ${p.name} (Porta ${p.port}) já está em uso por outro processo!`);
    });
    console.warn('   Se houver falha de inicialização (EADDRINUSE), finalize os processos anteriores.\n');
  }

  // Prepara comandos para o concurrently com diretórios de trabalho específicos
  const commands = [];

  if (isEmulator) {
    commands.push({
      command: 'npx firebase-tools emulators:start --only firestore,auth',
      cwd: rootDir,
      name: 'emulators',
      prefixColor: 'magenta'
    });
  }

  commands.push({
    command: 'npm run dev',
    cwd: path.resolve(rootDir, 'backend'),
    name: 'backend',
    prefixColor: 'blue',
    env: {
      ...process.env,
      ...backendConfig
    }
  });

  commands.push({
    command: 'npm run dev',
    cwd: path.resolve(rootDir, 'frontend/cidadao'),
    name: 'cidadao',
    prefixColor: 'green',
    env: {
      ...process.env,
      ...cidadaoConfig
    }
  });

  commands.push({
    command: 'npm run dev',
    cwd: path.resolve(rootDir, 'frontend/prefeitura'),
    name: 'prefeitura',
    prefixColor: 'yellow',
    env: {
      ...process.env,
      ...prefeituraConfig
    }
  });

  // Execução via concurrently com captura estrita de erros e Ctrl+C
  const { result } = concurrently(commands, {
    prefix: 'name',
    killOthers: ['failure'],
    restartTries: 0
  });

  // Tratamento de encerramento limpo
  const cleanExit = () => {
    console.log('\n[Fala Cidadão] Encerrando todos os serviços filhos com segurança...');
  };

  process.on('SIGINT', cleanExit);
  process.on('SIGTERM', cleanExit);

  try {
    await result;
    console.log('\n[Fala Cidadão] Todos os serviços foram encerrados.');
    process.exit(0);
  } catch (err) {
    console.error('\n[Fala Cidadão] Um ou mais serviços foram interrompidos.');
    process.exit(1);
  }
}

start().catch((err) => {
  console.error('Erro inesperado no inicializador:', err);
  process.exit(1);
});
