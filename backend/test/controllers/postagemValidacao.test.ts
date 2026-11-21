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

describe('paraPostagemPublica', () => {
    it('não devolve o e-mail do autor nem campos extras', () => {
        const doc = {
            id: 'p1',
            data: () => ({ titulo: 'T', conteudo: 'C', data_publicacao: '2026-01-01', autor: 'servidor@prefeitura.gov.br', interno: 'x' }),
        } as unknown as FirebaseFirestore.DocumentSnapshot;
        const publica = paraPostagemPublica(doc);
        assert.deepStrictEqual(publica, {
            id: 'p1', titulo: 'T', conteudo: 'C', protocolo: null, data_publicacao: '2026-01-01', autor_nome: 'Prefeitura',
        });
        assert.ok(!JSON.stringify(publica).includes('@'));
    });
});
