import { describe, it } from 'node:test';
import assert from 'node:assert';
import { lerCamposPostagem } from '../../src/controllers/postagemController.js';
import { paraPostagemPublica } from '../../src/repositories/postagemRepository.js';

const status400 = (fn: () => unknown, msg: RegExp) =>
    assert.throws(fn, (e: any) => e.statusCode === 400 && msg.test(e.message));

describe('lerCamposPostagem', () => {
    it('POST exige título e conteúdo em texto', () => {
        status400(() => lerCamposPostagem({ conteudo: 'x' }, false), /obrigatórios/);
        status400(() => lerCamposPostagem({ titulo: '   ', conteudo: 'x' }, false), /obrigatórios/);
        status400(() => lerCamposPostagem({ titulo: { a: 1 }, conteudo: 'x' }, false), /obrigatórios/);
        status400(() => lerCamposPostagem(undefined, false), /obrigatórios/);
    });

    it('recusa texto longo demais', () => {
        status400(() => lerCamposPostagem({ titulo: 'a'.repeat(151), conteudo: 'x' }, false), /Título passa de 150/);
        status400(() => lerCamposPostagem({ titulo: 't', conteudo: 'a'.repeat(5001) }, false), /Conteúdo passa de 5000/);
    });

    it('apara espaços e aceita PUT parcial', () => {
        assert.deepStrictEqual(lerCamposPostagem({ titulo: '  Aviso  ', conteudo: ' Texto ' }, false), { titulo: 'Aviso', conteudo: 'Texto' });
        assert.deepStrictEqual(lerCamposPostagem({ titulo: 'Só o título' }, true), { titulo: 'Só o título' });
        assert.deepStrictEqual(lerCamposPostagem({}, true), {});
    });

    it('protocolo: vazio vira aviso geral, formato precisa de 10 dígitos', () => {
        assert.strictEqual(lerCamposPostagem({ protocolo: '' }, true).protocolo, null);
        assert.strictEqual(lerCamposPostagem({ protocolo: null }, true).protocolo, null);
        assert.strictEqual(lerCamposPostagem({ protocolo: ' 2026000097 ' }, true).protocolo, '2026000097');
        status400(() => lerCamposPostagem({ protocolo: 'abc' }, true), /Protocolo inválido/);
        status400(() => lerCamposPostagem({ protocolo: '202600009' }, true), /Protocolo inválido/);
        status400(() => lerCamposPostagem({ protocolo: 2026000097 }, true), /Protocolo inválido/);
    });
});

describe('lerCamposPostagem: foto', () => {
    it('aceita só fotos da pasta de postagens (ou local de desenvolvimento)', () => {
        assert.strictEqual(lerCamposPostagem({ foto: 'postagens/2026/11/foto-9aa6ef9f-868f.jpg' }, true).foto, 'postagens/2026/11/foto-9aa6ef9f-868f.jpg');
        assert.strictEqual(lerCamposPostagem({ foto: 'local://uploads/foto-abc-123.png' }, true).foto, 'local://uploads/foto-abc-123.png');
    });

    it('null ou vazio remove; ausente mantém', () => {
        assert.strictEqual(lerCamposPostagem({ foto: null }, true).foto, null);
        assert.strictEqual(lerCamposPostagem({ foto: '' }, true).foto, null);
        assert.ok(!('foto' in lerCamposPostagem({ titulo: 'x' }, true)));
    });

    it('recusa foto de demanda, link externo e caminho estranho', () => {
        status400(() => lerCamposPostagem({ foto: 'demandas/2026/11/foto-abc.jpg' }, true), /Foto inválida/);
        status400(() => lerCamposPostagem({ foto: 'https://exemplo.com/foto.jpg' }, true), /Foto inválida/);
        status400(() => lerCamposPostagem({ foto: 'postagens/2026/11/../../demandas/foto-a.jpg' }, true), /Foto inválida/);
        status400(() => lerCamposPostagem({ foto: 'postagens/2026/11/foto-a.gif' }, true), /Foto inválida/);
        status400(() => lerCamposPostagem({ foto: 123 }, true), /Foto inválida/);
    });
});

describe('paraPostagemPublica', () => {
    it('não devolve o e-mail do autor nem campos extras', async () => {
        const doc = {
            id: 'p1',
            data: () => ({ titulo: 'T', conteudo: 'C', data_publicacao: '2026-01-01', autor: 'servidor@prefeitura.gov.br', interno: 'x' }),
        } as unknown as FirebaseFirestore.DocumentSnapshot;
        const publica = await paraPostagemPublica(doc);
        assert.deepStrictEqual(publica, {
            id: 'p1', titulo: 'T', conteudo: 'C', protocolo: null, data_publicacao: '2026-01-01', autor_nome: 'Prefeitura',
            fotoUrl: null,
        });
        assert.ok(!JSON.stringify(publica).includes('@'));
    });
});
