const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const {
  resolveSystemEnvironment,
  parseEnvContent,
  checkPortFree,
  DEFAULT_EMULATOR_PROJECT,
  KNOWN_CLOUD_PROD_PROJECT
} = require('../lib/env-manager.js');

describe('Gerenciador de Ambientes - scripts/lib/env-manager.js', () => {

  describe('parseEnvContent', () => {
    it('deve extrair variáveis chave=valor ignorando comentários e linhas vazias', () => {
      const sample = `
        # Comentário de cabeçalho
        FIREBASE_ENV=emulator
        PORT="3000"
        PROJECT='demo-teste'
        # Outro comentário
      `;
      const parsed = parseEnvContent(sample);
      assert.strictEqual(parsed.FIREBASE_ENV, 'emulator');
      assert.strictEqual(parsed.PORT, '3000');
      assert.strictEqual(parsed.PROJECT, 'demo-teste');
    });
  });

  describe('Modo Emulator', () => {
    it('deve resolver configuração local segura com demo-falacidadao por padrão', () => {
      const res = resolveSystemEnvironment({
        targetEnv: 'emulator',
        envOverride: {
          FIREBASE_ENV: 'emulator'
        }
      });

      assert.strictEqual(res.isEmulator, true);
      assert.strictEqual(res.firebaseEnv, 'emulator');
      assert.strictEqual(res.projectId.startsWith('demo-'), true);
      assert.strictEqual(res.backendConfig.USE_FIREBASE_EMULATOR, 'true');
      assert.strictEqual(res.backendConfig.IS_EMULATOR_TEST, 'true');
      assert.strictEqual(res.backendConfig.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8080');
      assert.strictEqual(res.backendConfig.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:9099');
      assert.strictEqual(res.cidadaoConfig.VITE_FIREBASE_PROJECT_ID, res.projectId);
      assert.strictEqual(res.prefeituraConfig.VITE_FIREBASE_PROJECT_ID, res.projectId);
      assert.strictEqual(res.securityErrors.length, 0);
    });

    it('deve registrar erro de segurança se o projeto emulador não contiver o prefixo demo-', () => {
      const res = resolveSystemEnvironment({
        targetEnv: 'emulator',
        envOverride: {
          FIREBASE_ENV: 'emulator',
          FIREBASE_PROJECT_ID: 'projeto-sem-prefixo-demo'
        }
      });

      assert.strictEqual(res.securityErrors.length > 0, true);
      assert.match(res.securityErrors[0], /prefixo 'demo-/);
    });

    it('não deve incluir credenciais privadas nos frontends', () => {
      const res = resolveSystemEnvironment({
        targetEnv: 'emulator',
        envOverride: {
          FIREBASE_ENV: 'emulator'
        }
      });

      for (const [key] of Object.entries(res.cidadaoConfig)) {
        assert.strictEqual(key.includes('PRIVATE_KEY'), false);
        assert.strictEqual(key.includes('SECRET'), false);
      }
      for (const [key] of Object.entries(res.prefeituraConfig)) {
        assert.strictEqual(key.includes('PRIVATE_KEY'), false);
        assert.strictEqual(key.includes('SECRET'), false);
      }
    });
  });

  describe('Modo Cloud', () => {
    it('deve bloquear preventivamente o projeto de produção sem confirmação explícita', () => {
      const res = resolveSystemEnvironment({
        targetEnv: 'cloud',
        envOverride: {
          FIREBASE_ENV: 'cloud',
          FIREBASE_PROJECT_ID: KNOWN_CLOUD_PROD_PROJECT,
          FIREBASE_CLIENT_EMAIL: 'test@example.com',
          FIREBASE_PRIVATE_KEY: 'test-key',
          FIREBASE_API_KEY: 'test-api-key'
        }
      });

      assert.strictEqual(res.securityErrors.length > 0, true);
      assert.match(res.securityErrors[0], /TRAVA DE SEGURANÇA/);
    });

    it('deve liberar o projeto de produção quando CONFIRM_FIREBASE_CLOUD=true for informado', () => {
      const res = resolveSystemEnvironment({
        targetEnv: 'cloud',
        envOverride: {
          FIREBASE_ENV: 'cloud',
          FIREBASE_PROJECT_ID: KNOWN_CLOUD_PROD_PROJECT,
          FIREBASE_CLIENT_EMAIL: 'test@example.com',
          FIREBASE_PRIVATE_KEY: 'test-key',
          FIREBASE_API_KEY: 'test-api-key',
          CONFIRM_FIREBASE_CLOUD: 'true'
        }
      });

      assert.strictEqual(res.securityErrors.length, 0);
      assert.strictEqual(res.isEmulator, false);
      assert.strictEqual(res.backendConfig.FIREBASE_PROJECT_ID, KNOWN_CLOUD_PROD_PROJECT);
      assert.strictEqual(res.cidadaoConfig.VITE_FIREBASE_PROJECT_ID, KNOWN_CLOUD_PROD_PROJECT);
      assert.strictEqual(res.prefeituraConfig.VITE_FIREBASE_PROJECT_ID, KNOWN_CLOUD_PROD_PROJECT);
    });

    it('deve apontar erro se faltar credenciais do Firebase Admin', () => {
      const res = resolveSystemEnvironment({
        targetEnv: 'cloud',
        envOverride: {
          FIREBASE_ENV: 'cloud',
          FIREBASE_PROJECT_ID: 'outro-projeto-cloud',
          CONFIRM_FIREBASE_CLOUD: 'true'
          // credenciais ausentes intencionalmente
        },
        mockFiles: {
          backendEnv: {},
          rootEnv: {}
        }
      });

      assert.strictEqual(res.securityErrors.length > 0, true);
      assert.match(res.securityErrors[0], /faltam credenciais do Firebase Admin/);
    });

    it('deve adotar FIREBASE_CLOUD_PROJECT_ID quando FIREBASE_PROJECT_ID for demo- ou omitido', () => {
      const res = resolveSystemEnvironment({
        targetEnv: 'cloud',
        mockFiles: {
          rootEnv: {
            FIREBASE_ENV: 'cloud',
            FIREBASE_PROJECT_ID: 'demo-falacidadao',
            FIREBASE_CLOUD_PROJECT_ID: 'falacidadao-7d70e',
            FIREBASE_CLIENT_EMAIL: 'admin@falacidadao-7d70e.iam.gserviceaccount.com',
            FIREBASE_PRIVATE_KEY: 'test-key',
            FIREBASE_API_KEY: 'test-api-key',
            CONFIRM_FIREBASE_CLOUD: 'true'
          },
          backendEnv: {}
        }
      });

      assert.strictEqual(res.securityErrors.length, 0);
      assert.strictEqual(res.projectId, 'falacidadao-7d70e');
      assert.strictEqual(res.backendConfig.FIREBASE_PROJECT_ID, 'falacidadao-7d70e');
    });

    it('deve operar com sucesso exclusivamente a partir do .env raiz, sem backend/.env', () => {
      const res = resolveSystemEnvironment({
        targetEnv: 'cloud',
        mockFiles: {
          rootEnv: {
            FIREBASE_ENV: 'cloud',
            FIREBASE_PROJECT_ID: 'falacidadao-7d70e',
            FIREBASE_CLIENT_EMAIL: 'admin@falacidadao-7d70e.iam.gserviceaccount.com',
            FIREBASE_PRIVATE_KEY: 'test-key',
            FIREBASE_API_KEY: 'test-api-key',
            CONFIRM_FIREBASE_CLOUD: 'true'
          },
          backendEnv: {},
          cidadaoEnv: {}
        }
      });

      assert.strictEqual(res.securityErrors.length, 0);
      assert.strictEqual(res.projectId, 'falacidadao-7d70e');
      assert.strictEqual(res.backendConfig.FIREBASE_CLIENT_EMAIL, 'admin@falacidadao-7d70e.iam.gserviceaccount.com');
    });
  });

  describe('Validações gerais e paridade', () => {
    it('deve rejeitar valor inválido para FIREBASE_ENV', () => {
      assert.throws(() => {
        resolveSystemEnvironment({
          targetEnv: 'staging',
          envOverride: { FIREBASE_ENV: 'staging' }
        });
      }, /Valor inválido para FIREBASE_ENV/);
    });

    it('checkPortFree deve reportar true para porta livre temporária', async () => {
      const free = await checkPortFree(59999);
      assert.strictEqual(free, true);
    });
  });
});
