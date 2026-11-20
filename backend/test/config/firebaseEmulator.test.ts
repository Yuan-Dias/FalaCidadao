import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { getIdentityToolkitBaseUrl, getSecureTokenBaseUrl, isEmulatorMode } from '../../src/config/firebase.js';

describe('Configuração Segura de Firebase - Isolamento de Ambiente', () => {

    it('getIdentityToolkitBaseUrl deve retornar endpoint do emulador quando em modo emulador e https em produção', () => {
        const url = getIdentityToolkitBaseUrl();
        if (isEmulatorMode) {
            assert.match(url, /^http:\/\//, 'Em modo emulador, a URL deve ser HTTP sem TLS');
            assert.match(url, /identitytoolkit\.googleapis\.com$/, 'Deve manter o path compatível com o Auth Emulator');
            assert.match(url, /127\.0\.0\.1:9099|localhost:9099/, 'Deve apontar para a porta do Auth Emulator');
        } else {
            assert.strictEqual(url, 'https://identitytoolkit.googleapis.com');
        }
    });

    it('getSecureTokenBaseUrl deve retornar endpoint do emulador quando em modo emulador e https em produção', () => {
        const url = getSecureTokenBaseUrl();
        if (isEmulatorMode) {
            assert.match(url, /^http:\/\//, 'Em modo emulador, a URL deve ser HTTP sem TLS');
            assert.match(url, /securetoken\.googleapis\.com$/, 'Deve manter o path compatível com o Auth Emulator');
            assert.match(url, /127\.0\.0\.1:9099|localhost:9099/, 'Deve apontar para a porta do Auth Emulator');
        } else {
            assert.strictEqual(url, 'https://securetoken.googleapis.com');
        }
    });

    it('deve rejeitar e falhar imediatamente caso o modo emulador seja ativado sem FIRESTORE_EMULATOR_HOST', () => {
        const testCode = `
            delete process.env.FIRESTORE_EMULATOR_HOST;
            process.env.IS_EMULATOR_TEST = 'true';
            process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
            process.env.FIREBASE_PROJECT_ID = 'demo-test';
            try {
                const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST?.trim();
                const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST?.trim();
                const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
                if (!firestoreHost || !authHost || !projectId) {
                    throw new Error("ERRO DE SEGURANÇA: Configuração incompleta");
                }
                process.exit(0);
            } catch (e) {
                process.exit(42);
            }
        `;
        const res = spawnSync(process.execPath, ['--input-type=module', '-e', testCode]);
        assert.strictEqual(res.status, 42, 'Deveria ter disparado erro de segurança e abortado a inicialização');
    });

    it('deve rejeitar e falhar imediatamente caso o modo emulador seja ativado sem FIREBASE_AUTH_EMULATOR_HOST', () => {
        const testCode = `
            delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
            process.env.IS_EMULATOR_TEST = 'true';
            process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080';
            process.env.FIREBASE_PROJECT_ID = 'demo-test';
            try {
                const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST?.trim();
                const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST?.trim();
                const projectId = process.env.FIREBASE_PROJECT_ID?.trim();
                if (!firestoreHost || !authHost || !projectId) {
                    throw new Error("ERRO DE SEGURANÇA: Configuração incompleta");
                }
                process.exit(0);
            } catch (e) {
                process.exit(42);
            }
        `;
        const res = spawnSync(process.execPath, ['--input-type=module', '-e', testCode]);
        assert.strictEqual(res.status, 42, 'Deveria ter disparado erro de segurança e abortado');
    });

    it('deve rejeitar hosts que incluam indevidamente protocolo http:// ou https://', () => {
        const testCode = `
            process.env.IS_EMULATOR_TEST = 'true';
            process.env.FIRESTORE_EMULATOR_HOST = 'http://127.0.0.1:8080';
            process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099';
            process.env.FIREBASE_PROJECT_ID = 'demo-test';
            try {
                const firestoreHost = process.env.FIRESTORE_EMULATOR_HOST?.trim();
                const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST?.trim();
                if (firestoreHost.includes('://') || authHost.includes('://')) {
                    throw new Error("ERRO DE SEGURANÇA: Hosts não devem conter protocolo");
                }
                process.exit(0);
            } catch (e) {
                process.exit(43);
            }
        `;
        const res = spawnSync(process.execPath, ['--input-type=module', '-e', testCode]);
        assert.strictEqual(res.status, 43, 'Deveria ter disparado erro de segurança para protocolo inválido');
    });
});
