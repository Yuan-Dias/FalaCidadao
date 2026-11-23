import path from 'node:path';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { SetorMunicipal } from '@falacidadao/shared';

const backendDir = 'c:\\Users\\Yuan\\Desktop\\Projetos\\FalaCidadao\\backend';
process.chdir(backendDir);

const serviceProdUrl = pathToFileURL(path.join(backendDir, 'src', 'services', 'classificadorSetorService.ts')).href;
const serviceExpUrl = pathToFileURL(path.join(backendDir, 'src', 'services', 'classificadorExperimentalService.ts')).href;

const { classificadorSetorService } = await import(serviceProdUrl);
const { classificadorExperimentalService } = await import(serviceExpUrl);

await classificadorSetorService.inicializar();
await classificadorExperimentalService.inicializar();

export interface TestSample {
    id: string;
    origem: 'benchmark_35' | 'holdout_independente';
    texto: string;
    setorEsperado: SetorMunicipal;
    tipo: 'curto' | 'medio' | 'descritivo' | 'sobreposicao';
}

// 1. Benchmark 35 (Audit Cases)
const benchmark35: TestSample[] = [
    // Grupo A — Meio Ambiente
    { id: 'A1', origem: 'benchmark_35', texto: 'Queda de árvore.', setorEsperado: SetorMunicipal.MEIO_AMBIENTE, tipo: 'curto' },
    { id: 'A2', origem: 'benchmark_35', texto: 'Uma árvore caiu na rua.', setorEsperado: SetorMunicipal.MEIO_AMBIENTE, tipo: 'medio' },
    { id: 'A3', origem: 'benchmark_35', texto: 'Tem uma árvore caída bloqueando a passagem.', setorEsperado: SetorMunicipal.MEIO_AMBIENTE, tipo: 'medio' },
    { id: 'A4', origem: 'benchmark_35', texto: 'Uma árvore está ameaçando cair em cima de uma casa.', setorEsperado: SetorMunicipal.MEIO_AMBIENTE, tipo: 'sobreposicao' },
    { id: 'A5', origem: 'benchmark_35', texto: 'Preciso solicitar a poda de uma árvore.', setorEsperado: SetorMunicipal.MEIO_AMBIENTE, tipo: 'medio' },
    { id: 'A6', origem: 'benchmark_35', texto: 'Os galhos estão encostando nos fios.', setorEsperado: SetorMunicipal.MEIO_AMBIENTE, tipo: 'sobreposicao' },
    { id: 'A7', origem: 'benchmark_35', texto: 'Uma árvore caiu durante a chuva.', setorEsperado: SetorMunicipal.MEIO_AMBIENTE, tipo: 'medio' },
    { id: 'A8', origem: 'benchmark_35', texto: 'Tem uma árvore obstruindo a calçada.', setorEsperado: SetorMunicipal.MEIO_AMBIENTE, tipo: 'medio' },
    { id: 'A9', origem: 'benchmark_35', texto: 'A prefeitura precisa retirar uma árvore caída.', setorEsperado: SetorMunicipal.MEIO_AMBIENTE, tipo: 'medio' },
    { id: 'A10', origem: 'benchmark_35', texto: 'Tem uma árvore inclinada oferecendo risco aos moradores.', setorEsperado: SetorMunicipal.MEIO_AMBIENTE, tipo: 'sobreposicao' },

    // Grupo B — Saneamento
    { id: 'B1', origem: 'benchmark_35', texto: 'Está vazando muita água limpa na rua.', setorEsperado: SetorMunicipal.SANEAMENTO, tipo: 'medio' },
    { id: 'B2', origem: 'benchmark_35', texto: 'Um cano estourou e está desperdiçando água.', setorEsperado: SetorMunicipal.SANEAMENTO, tipo: 'medio' },
    { id: 'B3', origem: 'benchmark_35', texto: 'Tem água jorrando da calçada.', setorEsperado: SetorMunicipal.SANEAMENTO, tipo: 'curto' },
    { id: 'B4', origem: 'benchmark_35', texto: 'A rua está alagada por causa de um vazamento.', setorEsperado: SetorMunicipal.SANEAMENTO, tipo: 'sobreposicao' },
    { id: 'B5', origem: 'benchmark_35', texto: 'A rede de esgoto está retornando para dentro das casas.', setorEsperado: SetorMunicipal.SANEAMENTO, tipo: 'descritivo' },
    { id: 'B6', origem: 'benchmark_35', texto: 'Tem esgoto escorrendo a céu aberto.', setorEsperado: SetorMunicipal.SANEAMENTO, tipo: 'medio' },
    { id: 'B7', origem: 'benchmark_35', texto: 'Um bueiro está entupido e a água não escoa.', setorEsperado: SetorMunicipal.SANEAMENTO, tipo: 'medio' },

    // Grupo C — Saúde
    { id: 'C1', origem: 'benchmark_35', texto: 'Terreno abandonado cheio de água parada.', setorEsperado: SetorMunicipal.SAUDE, tipo: 'sobreposicao' },
    { id: 'C2', origem: 'benchmark_35', texto: 'Tem muitos mosquitos da dengue no bairro.', setorEsperado: SetorMunicipal.SAUDE, tipo: 'medio' },
    { id: 'C3', origem: 'benchmark_35', texto: 'Pneus acumulando água e atraindo mosquitos.', setorEsperado: SetorMunicipal.SAUDE, tipo: 'medio' },
    { id: 'C4', origem: 'benchmark_35', texto: 'Preciso denunciar um possível foco de dengue.', setorEsperado: SetorMunicipal.SAUDE, tipo: 'medio' },
    { id: 'C5', origem: 'benchmark_35', texto: 'Tem lixo acumulado favorecendo a proliferação de ratos.', setorEsperado: SetorMunicipal.SAUDE, tipo: 'sobreposicao' },

    // Grupo D — Iluminação Pública
    { id: 'D1', origem: 'benchmark_35', texto: 'O poste está com a lâmpada queimada.', setorEsperado: SetorMunicipal.ILUMINACAO_PUBLICA, tipo: 'medio' },
    { id: 'D2', origem: 'benchmark_35', texto: 'A rua está completamente escura.', setorEsperado: SetorMunicipal.ILUMINACAO_PUBLICA, tipo: 'curto' },
    { id: 'D3', origem: 'benchmark_35', texto: 'Tem um poste sem iluminação há três dias.', setorEsperado: SetorMunicipal.ILUMINACAO_PUBLICA, tipo: 'medio' },
    { id: 'D4', origem: 'benchmark_35', texto: 'A luminária pública não funciona.', setorEsperado: SetorMunicipal.ILUMINACAO_PUBLICA, tipo: 'curto' },
    { id: 'D5', origem: 'benchmark_35', texto: 'A iluminação da praça está apagada.', setorEsperado: SetorMunicipal.ILUMINACAO_PUBLICA, tipo: 'medio' },

    // Grupo E — Relatos curtos e cotidianos
    { id: 'E1', origem: 'benchmark_35', texto: 'A árvore caiu.', setorEsperado: SetorMunicipal.MEIO_AMBIENTE, tipo: 'curto' },
    { id: 'E2', origem: 'benchmark_35', texto: 'Tá vazando água.', setorEsperado: SetorMunicipal.SANEAMENTO, tipo: 'curto' },
    { id: 'E3', origem: 'benchmark_35', texto: 'Rua toda escura.', setorEsperado: SetorMunicipal.ILUMINACAO_PUBLICA, tipo: 'curto' },
    { id: 'E4', origem: 'benchmark_35', texto: 'Muito mosquito aqui.', setorEsperado: SetorMunicipal.SAUDE, tipo: 'curto' },
    { id: 'E5', origem: 'benchmark_35', texto: 'Esgoto na porta de casa.', setorEsperado: SetorMunicipal.SANEAMENTO, tipo: 'curto' },
    { id: 'E6', origem: 'benchmark_35', texto: 'O mato tomou conta do terreno.', setorEsperado: SetorMunicipal.LIMPEZA_URBANA, tipo: 'curto' },
    { id: 'E7', origem: 'benchmark_35', texto: 'O bueiro tá entupido.', setorEsperado: SetorMunicipal.SANEAMENTO, tipo: 'curto' },
    { id: 'E8', origem: 'benchmark_35', texto: 'O poste tá apagado.', setorEsperado: SetorMunicipal.ILUMINACAO_PUBLICA, tipo: 'curto' }
];

// 2. Hold-Out Dataset Independente (60 Amostras Inéditas - 4 por setor)
const holdout60: TestSample[] = [
    // 1. Iluminação Pública
    { id: 'H01', origem: 'holdout_independente', texto: 'Viela escura no fundo do bairro sem nenhum refletor.', setorEsperado: SetorMunicipal.ILUMINACAO_PUBLICA, tipo: 'medio' },
    { id: 'H02', origem: 'holdout_independente', texto: 'Globo do poste quebrado por pedrada.', setorEsperado: SetorMunicipal.ILUMINACAO_PUBLICA, tipo: 'curto' },
    { id: 'H03', origem: 'holdout_independente', texto: 'Lâmpada amarela do poste fica oscilando igual balada.', setorEsperado: SetorMunicipal.ILUMINACAO_PUBLICA, tipo: 'medio' },
    { id: 'H04', origem: 'holdout_independente', texto: 'Braço de luz de ferro solto quase caindo nos carros.', setorEsperado: SetorMunicipal.ILUMINACAO_PUBLICA, tipo: 'medio' },

    // 2. Infraestrutura
    { id: 'H05', origem: 'holdout_independente', texto: 'Panela funda no asfalto perto da curva.', setorEsperado: SetorMunicipal.INFRAESTRUTURA, tipo: 'curto' },
    { id: 'H06', origem: 'holdout_independente', texto: 'Meio-fio de concreto arrancado pelo caminhão na esquina.', setorEsperado: SetorMunicipal.INFRAESTRUTURA, tipo: 'medio' },
    { id: 'H07', origem: 'holdout_independente', texto: 'Lajota solta e paralelepípedo afundado no morro.', setorEsperado: SetorMunicipal.INFRAESTRUTURA, tipo: 'medio' },
    { id: 'H08', origem: 'holdout_independente', texto: 'A sarjeta afundou e a água da enxurrada comeu o asfalto.', setorEsperado: SetorMunicipal.INFRAESTRUTURA, tipo: 'descritivo' },

    // 3. Limpeza Urbana
    { id: 'H09', origem: 'holdout_independente', texto: 'Caminhão do lixo pulou a nossa rua na terça-feira.', setorEsperado: SetorMunicipal.LIMPEZA_URBANA, tipo: 'medio' },
    { id: 'H10', origem: 'holdout_independente', texto: 'Capim alto cobrindo a lixeira comunitária.', setorEsperado: SetorMunicipal.LIMPEZA_URBANA, tipo: 'curto' },
    { id: 'H11', origem: 'holdout_independente', texto: 'Colchão velho e restos de madeira jogados no canteiro.', setorEsperado: SetorMunicipal.LIMPEZA_URBANA, tipo: 'medio' },
    { id: 'H12', origem: 'holdout_independente', texto: 'Precisamos de varrição e limpeza após a feira de domingo.', setorEsperado: SetorMunicipal.LIMPEZA_URBANA, tipo: 'medio' },

    // 4. Saneamento
    { id: 'H13', origem: 'holdout_independente', texto: 'Água tratada brotando do chão com força.', setorEsperado: SetorMunicipal.SANEAMENTO, tipo: 'curto' },
    { id: 'H14', origem: 'holdout_independente', texto: 'Fedor insuportável saindo do bueiro de esgoto.', setorEsperado: SetorMunicipal.SANEAMENTO, tipo: 'medio' },
    { id: 'H15', origem: 'holdout_independente', texto: 'Boca de lobo afogada com a chuva transbordando sujeira.', setorEsperado: SetorMunicipal.SANEAMENTO, tipo: 'medio' },
    { id: 'H16', origem: 'holdout_independente', texto: 'Cano mestre rompeu e inundou a garagem dos vizinhos.', setorEsperado: SetorMunicipal.SANEAMENTO, tipo: 'descritivo' },

    // 5. Mobilidade Urbana
    { id: 'H17', origem: 'holdout_independente', texto: 'Farol de trânsito apagou no cruzamento do hospital.', setorEsperado: SetorMunicipal.MOBILIDADE_URBANA, tipo: 'medio' },
    { id: 'H18', origem: 'holdout_independente', texto: 'Placa de limite de velocidade pichada e torta.', setorEsperado: SetorMunicipal.MOBILIDADE_URBANA, tipo: 'medio' },
    { id: 'H19', origem: 'holdout_independente', texto: 'Pintura da lombada sumiu e os carros passam raspando.', setorEsperado: SetorMunicipal.MOBILIDADE_URBANA, tipo: 'medio' },
    { id: 'H20', origem: 'holdout_independente', texto: 'Faixa de pedestres invisível de tanto desgaste.', setorEsperado: SetorMunicipal.MOBILIDADE_URBANA, tipo: 'curto' },

    // 6. Meio Ambiente
    { id: 'H21', origem: 'holdout_independente', texto: 'Tronco de árvore seco com cupim prestes a despencar.', setorEsperado: SetorMunicipal.MEIO_AMBIENTE, tipo: 'medio' },
    { id: 'H22', origem: 'holdout_independente', texto: 'Vizinho tocando fogo no capim e fumaça sufocando todos.', setorEsperado: SetorMunicipal.MEIO_AMBIENTE, tipo: 'medio' },
    { id: 'H23', origem: 'holdout_independente', texto: 'Motosserra cortando árvores nativas na mata do bairro.', setorEsperado: SetorMunicipal.MEIO_AMBIENTE, tipo: 'medio' },
    { id: 'H24', origem: 'holdout_independente', texto: 'Gambá ferido preso na cerca da praça municipal.', setorEsperado: SetorMunicipal.MEIO_AMBIENTE, tipo: 'curto' },

    // 7. Saúde
    { id: 'H25', origem: 'holdout_independente', texto: 'Criadouro com larvas pretas em caçamba abandonada.', setorEsperado: SetorMunicipal.SAUDE, tipo: 'medio' },
    { id: 'H26', origem: 'holdout_independente', texto: 'Ratazanas saindo da boca de lobo entrando no comércio.', setorEsperado: SetorMunicipal.SAUDE, tipo: 'medio' },
    { id: 'H27', origem: 'holdout_independente', texto: 'Falta remédio de diabetes na farmácia do postinho.', setorEsperado: SetorMunicipal.SAUDE, tipo: 'medio' },
    { id: 'H28', origem: 'holdout_independente', texto: 'UPA sem médico de plantão há doze horas seguidas.', setorEsperado: SetorMunicipal.SAUDE, tipo: 'medio' },

    // 8. Educação
    { id: 'H29', origem: 'holdout_independente', texto: 'Fila da creche parada e meu bebê sem vaga.', setorEsperado: SetorMunicipal.EDUCACAO, tipo: 'curto' },
    { id: 'H30', origem: 'holdout_independente', texto: 'Merenda escolar estragada servida para as crianças.', setorEsperado: SetorMunicipal.EDUCACAO, tipo: 'medio' },
    { id: 'H31', origem: 'holdout_independente', texto: 'Falta professor de português no colégio municipal.', setorEsperado: SetorMunicipal.EDUCACAO, tipo: 'medio' },
    { id: 'H32', origem: 'holdout_independente', texto: 'Goteira molhando as carteiras na sala de aula da escola.', setorEsperado: SetorMunicipal.EDUCACAO, tipo: 'medio' },

    // 9. Segurança Pública
    { id: 'H33', origem: 'holdout_independente', texto: 'Precisamos de viatura da GCM rondando a saída da aula.', setorEsperado: SetorMunicipal.SEGURANCA_PUBLICA, tipo: 'medio' },
    { id: 'H34', origem: 'holdout_independente', texto: 'Picharam a estátua e o coreto da praça central.', setorEsperado: SetorMunicipal.SEGURANCA_PUBLICA, tipo: 'curto' },
    { id: 'H35', origem: 'holdout_independente', texto: 'Câmera de vigilância da prefeitura com lente quebrada.', setorEsperado: SetorMunicipal.SEGURANCA_PUBLICA, tipo: 'medio' },
    { id: 'H36', origem: 'holdout_independente', texto: 'Ponto de consumo de drogas na praça gerando medo.', setorEsperado: SetorMunicipal.SEGURANCA_PUBLICA, tipo: 'medio' },

    // 10. Defesa Civil
    { id: 'H37', origem: 'holdout_independente', texto: 'Trinca aberta no chão do morro descendo barro.', setorEsperado: SetorMunicipal.DEFESA_CIVIL, tipo: 'medio' },
    { id: 'H38', origem: 'holdout_independente', texto: 'Rachadura profunda na viga da casa ameaçando desabar.', setorEsperado: SetorMunicipal.DEFESA_CIVIL, tipo: 'medio' },
    { id: 'H39', origem: 'holdout_independente', texto: 'Enxurrada cobrindo pontilhão com moradores ilhados.', setorEsperado: SetorMunicipal.DEFESA_CIVIL, tipo: 'medio' },
    { id: 'H40', origem: 'holdout_independente', texto: 'Vendaval arrancou telhas de amianto de várias casas.', setorEsperado: SetorMunicipal.DEFESA_CIVIL, tipo: 'medio' },

    // 11. Habitação
    { id: 'H41', origem: 'holdout_independente', texto: 'Quando sai a escritura do loteamento pelo programa Reurb?', setorEsperado: SetorMunicipal.HABITACAO, tipo: 'medio' },
    { id: 'H42', origem: 'holdout_independente', texto: 'Inscrição para apartamento da CDHU municipal.', setorEsperado: SetorMunicipal.HABITACAO, tipo: 'curto' },
    { id: 'H43', origem: 'holdout_independente', texto: 'Família desabrigada precisa de auxílio aluguel social.', setorEsperado: SetorMunicipal.HABITACAO, tipo: 'medio' },
    { id: 'H44', origem: 'holdout_independente', texto: 'Título de propriedade de posse mansa para registrar.', setorEsperado: SetorMunicipal.HABITACAO, tipo: 'medio' },

    // 12. Transporte Público
    { id: 'H45', origem: 'holdout_independente', texto: 'Ônibus da linha 20 não passou às 7h da manhã.', setorEsperado: SetorMunicipal.TRANSPORTE_PUBLICO, tipo: 'medio' },
    { id: 'H46', origem: 'holdout_independente', texto: 'Abrigo do ponto de ônibus sem banco e enferrujado.', setorEsperado: SetorMunicipal.TRANSPORTE_PUBLICO, tipo: 'medio' },
    { id: 'H47', origem: 'holdout_independente', texto: 'Coletivo superlotado com passageiros na escada.', setorEsperado: SetorMunicipal.TRANSPORTE_PUBLICO, tipo: 'medio' },
    { id: 'H48', origem: 'holdout_independente', texto: 'Bloqueio indevido no cartão de passe livre do idoso.', setorEsperado: SetorMunicipal.TRANSPORTE_PUBLICO, tipo: 'medio' },

    // 13. Cultura e Turismo
    { id: 'H49', origem: 'holdout_independente', texto: 'Museu da cidade fechado no final de semana para turistas.', setorEsperado: SetorMunicipal.CULTURA_TURISMO, tipo: 'medio' },
    { id: 'H50', origem: 'holdout_independente', texto: 'Inscrição de artistas locais para a feira de cultura.', setorEsperado: SetorMunicipal.CULTURA_TURISMO, tipo: 'medio' },
    { id: 'H51', origem: 'holdout_independente', texto: 'Placa turística do mirante da serra apagada.', setorEsperado: SetorMunicipal.CULTURA_TURISMO, tipo: 'curto' },
    { id: 'H52', origem: 'holdout_independente', texto: 'Biblioteca municipal precisa de novos livros infantis.', setorEsperado: SetorMunicipal.CULTURA_TURISMO, tipo: 'medio' },

    // 14. Esporte e Lazer
    { id: 'H53', origem: 'holdout_independente', texto: 'Alambrado de ferro da quadra do bairro todo furado.', setorEsperado: SetorMunicipal.ESPORTE_LAZER, tipo: 'medio' },
    { id: 'H54', origem: 'holdout_independente', texto: 'Balanço da praça infantil com corrente partida.', setorEsperado: SetorMunicipal.ESPORTE_LAZER, tipo: 'curto' },
    { id: 'H55', origem: 'holdout_independente', texto: 'Trave do campinho de terra caiu e quase pegou as crianças.', setorEsperado: SetorMunicipal.ESPORTE_LAZER, tipo: 'medio' },
    { id: 'H56', origem: 'holdout_independente', texto: 'Aparelho da academia ao ar livre da praça quebrou a manivela.', setorEsperado: SetorMunicipal.ESPORTE_LAZER, tipo: 'medio' },

    // 15. Assistência Social
    { id: 'H57', origem: 'holdout_independente', texto: 'Não consigo agendar atualização do Cadastro Único no CRAS.', setorEsperado: SetorMunicipal.ASSISTENCIA_SOCIAL, tipo: 'medio' },
    { id: 'H58', origem: 'holdout_independente', texto: 'Morador de rua doente dormindo no frio na marquise.', setorEsperado: SetorMunicipal.ASSISTENCIA_SOCIAL, tipo: 'medio' },
    { id: 'H59', origem: 'holdout_independente', texto: 'Mãe solteira sem renda precisando de cesta de alimentos.', setorEsperado: SetorMunicipal.ASSISTENCIA_SOCIAL, tipo: 'medio' },
    { id: 'H60', origem: 'holdout_independente', texto: 'Abordagem social do CREAS para pessoa desamparada.', setorEsperado: SetorMunicipal.ASSISTENCIA_SOCIAL, tipo: 'curto' }
];

const todosOsCasos = [...benchmark35, ...holdout60];

console.log(`Iniciando avaliação comparativa completa de ${todosOsCasos.length} amostras...`);

interface EstatisticasMetricas {
    total: number;
    top1Corretos: number;
    recomendacoesEmitidas: number;
    recomendacoesCorretas: number;
    recomendacoesErradas: number;
    abstencoes: number;
    top1Acuracia: number;
    cobertura: number;
    precisaoRecomendacao: number;
    taxaAbstencao: number;
}

function calcularMetricas(resultados: any[]): EstatisticasMetricas {
    const total = resultados.length;
    let top1Corretos = 0;
    let recomendacoesEmitidas = 0;
    let recomendacoesCorretas = 0;
    let recomendacoesErradas = 0;
    let abstencoes = 0;

    for (const r of resultados) {
        if (r.top1Acertou) top1Corretos++;
        if (r.decisao === 'RECOMENDADO') {
            recomendacoesEmitidas++;
            if (r.top1Acertou) recomendacoesCorretas++;
            else recomendacoesErradas++;
        } else {
            abstencoes++;
        }
    }

    return {
        total,
        top1Corretos,
        recomendacoesEmitidas,
        recomendacoesCorretas,
        recomendacoesErradas,
        abstencoes,
        top1Acuracia: Number(((top1Corretos / total) * 100).toFixed(2)),
        cobertura: Number(((recomendacoesEmitidas / total) * 100).toFixed(2)),
        precisaoRecomendacao: recomendacoesEmitidas > 0 ? Number(((recomendacoesCorretas / recomendacoesEmitidas) * 100).toFixed(2)) : 100,
        taxaAbstencao: Number(((abstencoes / total) * 100).toFixed(2))
    };
}

// Executar avaliação
const resProducao = [];
const resExperimental = [];

// Matrizes de confusão
const setoresLista = Object.values(SetorMunicipal);
const matrizProducao: Record<string, Record<string, number>> = {};
const matrizExperimental: Record<string, Record<string, number>> = {};
for (const s1 of setoresLista) {
    matrizProducao[s1] = {};
    matrizExperimental[s1] = {};
    for (const s2 of setoresLista) {
        matrizProducao[s1][s2] = 0;
        matrizExperimental[s1][s2] = 0;
    }
}

for (const sample of todosOsCasos) {
    // 1. Produção
    const p = await classificadorSetorService.classificar(sample.texto);
    const top1Prod = p.sugestaoClassificacao?.setorSugerido || p.alternativas?.[0]?.setor || 'N/A';
    const decisaoProd = p.statusProcessamento === 'CONCLUIDA' ? 'RECOMENDADO' : 'ABSTENCAO';
    const top1AcertouProd = top1Prod === sample.setorEsperado;

    if (top1Prod && matrizProducao[sample.setorEsperado]?.[top1Prod] !== undefined) {
        matrizProducao[sample.setorEsperado][top1Prod]++;
    }

    resProducao.push({
        id: sample.id,
        origem: sample.origem,
        texto: sample.texto,
        setorEsperado: sample.setorEsperado,
        top1Setor: top1Prod,
        score: p.score,
        margem: p.margem,
        decisao: decisaoProd,
        top1Acertou: top1AcertouProd
    });

    // 2. Experimental (MaxSim + Reforço Morfológico)
    const e = await classificadorExperimentalService.classificar(sample.texto);
    const top1Exp = e.ranking[0]?.setor || 'N/A';
    const decisaoExp = e.statusDecisao;
    const top1AcertouExp = top1Exp === sample.setorEsperado;

    if (top1Exp && matrizExperimental[sample.setorEsperado]?.[top1Exp] !== undefined) {
        matrizExperimental[sample.setorEsperado][top1Exp]++;
    }

    resExperimental.push({
        id: sample.id,
        origem: sample.origem,
        texto: sample.texto,
        setorEsperado: sample.setorEsperado,
        top1Setor: top1Exp,
        score: e.score,
        scoreSemanticoPuro: e.scoreSemanticoPuro,
        bonusLexico: e.bonusLexico,
        margem: e.margem,
        decisao: decisaoExp,
        top1Acertou: top1AcertouExp,
        subcategoria: e.subcategoriaIdentificada,
        melhorExemplar: e.melhorExemplar,
        termosCasados: e.termosLexicosAtivados
    });
}

// Métricas Globais
const metricasGlobalProd = calcularMetricas(resProducao);
const metricasGlobalExp = calcularMetricas(resExperimental);

// Métricas Benchmark 35
const metricasBenchProd = calcularMetricas(resProducao.filter(r => r.origem === 'benchmark_35'));
const metricasBenchExp = calcularMetricas(resExperimental.filter(r => r.origem === 'benchmark_35'));

// Métricas Holdout 60
const metricasHoldoutProd = calcularMetricas(resProducao.filter(r => r.origem === 'holdout_independente'));
const metricasHoldoutExp = calcularMetricas(resExperimental.filter(r => r.origem === 'holdout_independente'));

// Métricas Relatos Curtos
const idsCurtos = new Set(todosOsCasos.filter(c => c.tipo === 'curto').map(c => c.id));
const metricasCurtosProd = calcularMetricas(resProducao.filter(r => idsCurtos.has(r.id)));
const metricasCurtosExp = calcularMetricas(resExperimental.filter(r => idsCurtos.has(r.id)));

// Métricas por Setor no Holdout + Benchmark
const metricasPorSetor: Record<string, { producao: any; experimental: any }> = {};
for (const setor of setoresLista) {
    const pSetor = resProducao.filter(r => r.setorEsperado === setor);
    const eSetor = resExperimental.filter(r => r.setorEsperado === setor);
    metricasPorSetor[setor] = {
        producao: calcularMetricas(pSetor),
        experimental: calcularMetricas(eSetor)
    };
}

const relatorioAvaliacao = {
    totalAmostras: todosOsCasos.length,
    metricasGlobais: {
        producao: metricasGlobalProd,
        experimental: metricasGlobalExp
    },
    metricasBenchmark35: {
        producao: metricasBenchProd,
        experimental: metricasBenchExp
    },
    metricasHoldout60: {
        producao: metricasHoldoutProd,
        experimental: metricasHoldoutExp
    },
    metricasRelatosCurtos: {
        producao: metricasCurtosProd,
        experimental: metricasCurtosExp
    },
    metricasPorSetor,
    detalhesAmostras: todosOsCasos.map((c, i) => ({
        ...c,
        producao: resProducao[i],
        experimental: resExperimental[i]
    }))
};

const outputRelatorioJson = 'C:\\Users\\Yuan\\.gemini\\antigravity\\brain\\b48c7ad4-6d56-458e-a3b1-a6d14a23a7be\\scratch\\metricas_avaliacao_completa.json';
fs.writeFileSync(outputRelatorioJson, JSON.stringify(relatorioAvaliacao, null, 2), 'utf8');

console.log('=== RESULTADOS COMPARATIVOS CONSOLIDADOS ===');
console.log(`Total de Casos Avaliados: ${todosOsCasos.length}`);
console.log(`\n1. MÉTRICAS GERAIS (95 Amostras):`);
console.log(`• Top-1 Acurácia:      Produção: ${metricasGlobalProd.top1Acuracia}% | Experimental: ${metricasGlobalExp.top1Acuracia}%`);
console.log(`• Cobertura:           Produção: ${metricasGlobalProd.cobertura}% | Experimental: ${metricasGlobalExp.cobertura}%`);
console.log(`• Precisão Recom.:     Produção: ${metricasGlobalProd.precisaoRecomendacao}% | Experimental: ${metricasGlobalExp.precisaoRecomendacao}%`);
console.log(`• Taxa de Abstenção:   Produção: ${metricasGlobalProd.taxaAbstencao}% | Experimental: ${metricasGlobalExp.taxaAbstencao}%`);
console.log(`• Falsos Positivos:    Produção: ${metricasGlobalProd.recomendacoesErradas} | Experimental: ${metricasGlobalExp.recomendacoesErradas}`);

console.log(`\n2. RELATOS CURTOS (${idsCurtos.size} Amostras):`);
console.log(`• Cobertura:           Produção: ${metricasCurtosProd.cobertura}% | Experimental: ${metricasCurtosExp.cobertura}%`);
console.log(`• Precisão Recom.:     Produção: ${metricasCurtosProd.precisaoRecomendacao}% | Experimental: ${metricasCurtosExp.precisaoRecomendacao}%`);
console.log(`• Taxa de Abstenção:   Produção: ${metricasCurtosProd.taxaAbstencao}% | Experimental: ${metricasCurtosExp.taxaAbstencao}%`);

console.log(`\n3. HOLDOUT INDEPENDENTE (60 Amostras Inéditas):`);
console.log(`• Top-1 Acurácia:      Produção: ${metricasHoldoutProd.top1Acuracia}% | Experimental: ${metricasHoldoutExp.top1Acuracia}%`);
console.log(`• Cobertura:           Produção: ${metricasHoldoutProd.cobertura}% | Experimental: ${metricasHoldoutExp.cobertura}%`);
console.log(`• Precisão Recom.:     Produção: ${metricasHoldoutProd.precisaoRecomendacao}% | Experimental: ${metricasHoldoutExp.precisaoRecomendacao}%`);
console.log(`• Taxa de Abstenção:   Produção: ${metricasHoldoutProd.taxaAbstencao}% | Experimental: ${metricasHoldoutExp.taxaAbstencao}%`);

console.log(`\nResultados detalhados gravados em: ${outputRelatorioJson}`);
