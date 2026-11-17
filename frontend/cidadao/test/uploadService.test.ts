import { describe, it } from 'node:test';
import assert from 'node:assert';
import { uploadService } from '../src/services/uploadService.js';

describe('uploadService (Frontend Cidadão)', () => {
  it('deve rejeitar arquivo nulo ou indefinido', () => {
    assert.throws(() => {
      uploadService.validarArquivo(null as any);
    }, /Nenhum arquivo selecionado/);
  });

  it('deve rejeitar formato não suportado (ex: application/pdf)', () => {
    const fakePdf = {
      name: 'documento.pdf',
      type: 'application/pdf',
      size: 1024,
    } as File;

    assert.throws(() => {
      uploadService.validarArquivo(fakePdf);
    }, /Formato inválido/);
  });

  it('deve rejeitar arquivo maior que 10MB', () => {
    const fakeGrande = {
      name: 'foto_pesada.jpg',
      type: 'image/jpeg',
      size: 11 * 1024 * 1024, // 11MB
    } as File;

    assert.throws(() => {
      uploadService.validarArquivo(fakeGrande);
    }, /tamanho máximo permitido de 10MB/);
  });

  it('deve aceitar imagens válidas (JPG, PNG, WEBP) dentro do limite', () => {
    const fakeJpg = {
      name: 'foto.jpg',
      type: 'image/jpeg',
      size: 2 * 1024 * 1024, // 2MB
    } as File;

    assert.doesNotThrow(() => {
      uploadService.validarArquivo(fakeJpg);
    });

    const fakePng = {
      name: 'print.png',
      type: 'image/png',
      size: 5 * 1024 * 1024, // 5MB
    } as File;

    assert.doesNotThrow(() => {
      uploadService.validarArquivo(fakePng);
    });

    const fakeWebp = {
      name: 'foto.webp',
      type: 'image/webp',
      size: 500 * 1024,
    } as File;

    assert.doesNotThrow(() => {
      uploadService.validarArquivo(fakeWebp);
    });
  });
});
