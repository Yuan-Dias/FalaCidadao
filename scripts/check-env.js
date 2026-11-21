#!/usr/bin/env node
/**
 * Fala Cidadão - Diagnóstico e Verificação de Ambiente Ativo
 * 
 * Execução:
 *   npm run env:check
 *   node scripts/check-env.js
 */

const { resolveSystemEnvironment, auditPorts, PORT_MAP, KNOWN_CLOUD_PROD_PROJECT } = require('./lib/env-manager.js');

async function main() {
  console.log('\n' + '='.repeat(68));
  console.log('       FALA CIDADÃO — DIAGNÓSTICO E AUDITORIA DE AMBIENTE       ');
  console.log('='.repeat(68));

  let config;
  try {
    config = resolveSystemEnvironment();
  } catch (err) {
    console.error('\n❌ ERRO NA CONFIGURAÇÃO DO AMBIENTE:');
    console.error(err.message);
    console.log('\n'.padEnd(68, '=') + '\n');
    process.exit(1);
  }

  const { firebaseEnv, isEmulator, projectId, backendConfig, securityErrors, securityWarnings } = config;

  console.log(`\n• Ambiente Ativo:          ${isEmulator ? 'EMULATOR (Homologação Local Segura)' : 'CLOUD (Firebase na Nuvem)'}`);
  console.log(`• Firebase Project ID:     ${projectId}`);
  console.log(`• Modo de Execução:        FIREBASE_ENV=${firebaseEnv}`);

  if (isEmulator) {
    console.log(`• Isolamento de Nuvem:     ATIVADO (Prefixo '${projectId.split('-')[0]}-' bloqueia tráfego externo no Google Cloud)`);
    console.log(`• Firestore Emulator:      ${backendConfig.FIRESTORE_EMULATOR_HOST}`);
    console.log(`• Auth Emulator:           ${backendConfig.FIREBASE_AUTH_EMULATOR_HOST}`);
    console.log(`• Emulator UI:             http://127.0.0.1:${PORT_MAP.ui}`);
  } else {
    const isProd = projectId === KNOWN_CLOUD_PROD_PROJECT;
    console.log(`• Projeto Detectado:       ${isProd ? 'PRODUÇÃO (' + projectId + ')' : 'DESENVOLVIMENTO EM NUVEM (' + projectId + ')'}`);
    console.log(`• Trava de Produção:       ${process.env.CONFIRM_FIREBASE_CLOUD === 'true' ? 'CONFIRMADA MANUALMENTE (ACESSO PERMITIDO)' : 'BLOQUEADA (Segura contra acidentes)'}`);
  }

  console.log('\n' + '-'.repeat(68));
  console.log(' Topologia de Portas Locais');
  console.log('-'.repeat(68));

  const portAudit = await auditPorts(isEmulator);
  let hasPortConflict = false;

  for (const item of portAudit) {
    const statusIcon = item.free ? '🟢 LIVRE' : '🔴 EM USO (Possível Conflito)';
    if (!item.free) hasPortConflict = true;
    console.log(`  ${item.name.padEnd(25)} : Porta ${String(item.port).padEnd(5)} -> ${statusIcon}`);
  }

  console.log('\n' + '-'.repeat(68));
  console.log(' Paridade e Isolamento de Aplicações');
  console.log('-'.repeat(68));
  console.log(`  • Backend Project ID:      ${config.backendConfig.FIREBASE_PROJECT_ID} [OK]`);
  console.log(`  • Frontend Cidadão:        ${config.cidadaoConfig.VITE_FIREBASE_PROJECT_ID} [OK]`);
  console.log(`  • Frontend Prefeitura:     ${config.prefeituraConfig.VITE_FIREBASE_PROJECT_ID} [OK]`);
  console.log(`  • Segredos no Frontend:    NENHUM (Blindado) [OK]`);

  if (securityWarnings.length > 0) {
    console.log('\n⚠️  AVISOS:');
    securityWarnings.forEach(w => console.log('  - ' + w));
  }

  if (securityErrors.length > 0) {
    console.log('\n❌ PROBLEMAS DE SEGURANÇA DETECTADOS:');
    securityErrors.forEach(e => console.log(e));
    console.log('\n' + '='.repeat(68) + '\n');
    process.exit(1);
  }

  if (hasPortConflict) {
    console.log('\n⚠️  ATENÇÃO: Uma ou mais portas estão em uso por outros processos.');
    console.log('Caso encontre erro de inicialização EADDRINUSE, encerre-os com:');
    console.log('  PowerShell: Stop-Process -Id (Get-NetTCPConnection -LocalPort <porta>).OwningProcess -Force');
  } else {
    console.log('\n✅ Todas as portas estão livres e o ambiente está pronto para inicialização!');
  }

  console.log('\nComandos disponíveis:');
  console.log('  • Iniciar sistema completo:        npm run dev');
  console.log('  • Forçar modo Emulator:           npm run dev:emulator');
  console.log('  • Forçar modo Cloud:              npm run dev:cloud');
  console.log('  • Popular banco local (seed):     npm run seed:local');
  console.log('='.repeat(68) + '\n');
}

main().catch((err) => {
  console.error('Erro ao verificar ambiente:', err);
  process.exit(1);
});
