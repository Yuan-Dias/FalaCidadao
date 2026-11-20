import { SetorMunicipal } from '@falacidadao/shared';

export interface FichaSetorial {
    id: string;
    nome: SetorMunicipal;
    descricao: string;
    palavrasChave: string[];
}

/**
 * Catálogo Semântico Oficial dos 15 Setores da Prefeitura.
 * Cada ficha descreve atribuições centrais, problemas típicos atendidos e limites de competência.
 */
export const CATALOGO_SETORES_OFICIAIS: readonly FichaSetorial[] = [
    {
        id: 'iluminacao_publica',
        nome: SetorMunicipal.ILUMINACAO_PUBLICA,
        descricao: 'Rede de iluminação pública urbana e rural, manutenção e troca de lâmpadas queimadas ou apagadas em postes, luminárias com defeito, braços de luz danificados, ruas e praças escuras por falha na iluminação, fiação e manutenção da rede elétrica de postes de luz.',
        palavrasChave: ['lampada', 'poste', 'luminaria', 'escuridao', 'iluminacao', 'breu', 'apagado', 'braco de luz']
    },
    {
        id: 'infraestrutura',
        nome: SetorMunicipal.INFRAESTRUTURA,
        descricao: 'Pavimentação asfáltica, conservação de vias, operação tapa-buraco, recapeamento, sarjetas, guias, meio-fio, bloquetes, paralelepípedos, calçadas públicas danificadas, obras civis de contenção e galerias de águas pluviais, desníveis e erosão em pistas e passeios públicos.',
        palavrasChave: ['buraco', 'asfalto', 'cratera', 'pavimentacao', 'recapeamento', 'calcada', 'meio-fio', 'sarjeta', 'guia', 'tapa-buraco', 'paralelepipedo']
    },
    {
        id: 'limpeza_urbana',
        nome: SetorMunicipal.LIMPEZA_URBANA,
        descricao: 'Coleta regular de lixo domiciliar, coleta seletiva, varrição de ruas e calçadas públicas, capina e roçagem de mato em vias públicas, recolhimento de entulhos de construção, galhos e móveis velhos descartados irregularmente, instalação e limpeza de lixeiras e contêineres públicos.',
        palavrasChave: ['lixo', 'entulho', 'varricao', 'capina', 'lixeira', 'descarte', 'coleta', 'entulhos', 'rocagem', 'cacamba']
    },
    {
        id: 'saneamento',
        nome: SetorMunicipal.SANEAMENTO,
        descricao: 'Rede de abastecimento de água tratada e esgotamento sanitário, reparo de vazamentos de água potável na rua, canos estourados, esgoto a céu aberto borbulhando na via pública ou calçadas, mau cheiro de rede coletora, desobstrução e manutenção de redes de esgoto e fossas comunitárias.',
        palavrasChave: ['esgoto', 'vazamento', 'cano', 'agua limpa', 'agua potavel', 'fossa', 'tubulacao', 'torneira', 'abastecimento']
    },
    {
        id: 'mobilidade_urbana',
        nome: SetorMunicipal.MOBILIDADE_URBANA,
        descricao: 'Gestão do tráfego urbano e segurança viária, semáforos com defeito apagados ou em amarelo piscante, sinalização vertical e horizontal de trânsito, placas danificadas, pintura de faixa de pedestres, lombadas, quebra-molas, radares, estacionamento rotativo zona azul e organização do fluxo de veículos.',
        palavrasChave: ['semaforo', 'sinaleiro', 'faixa de pedestre', 'lombada', 'quebra-molas', 'placa de transito', 'radar', 'cruzamento', 'engarrafamento']
    },
    {
        id: 'meio_ambiente',
        nome: SetorMunicipal.MEIO_AMBIENTE,
        descricao: 'Preservação e conservação ambiental, poda e corte de árvores em vias públicas, praças e parques municipais, galhos com risco de queda, áreas verdes e canteiros centrais, denúncias de desmatamento, queimadas urbanas, poluição sonora e atmosférica, descarte em rios e proteção de animais.',
        palavrasChave: ['arvore', 'poda', 'galho', 'praca', 'parque', 'queimada', 'desmatamento', 'poluicao', 'animal silvestre', 'corrego', 'mata']
    },
    {
        id: 'saude',
        nome: SetorMunicipal.SAUDE,
        descricao: 'Vigilância sanitária e epidemiológica, controle de zoonoses e combate a focos do mosquito da dengue zika chikungunya, proliferação de ratos e escorpiões, atendimento em postos de saúde UBS, UPAs, farmácia municipal, falta de medicamentos essenciais, vacinação e consultas médicas.',
        palavrasChave: ['dengue', 'mosquito', 'ubs', 'upa', 'posto de saude', 'medicamento', 'remedio', 'vacina', 'medico', 'escorpiao', 'rato', 'chikungunya']
    },
    {
        id: 'educacao',
        nome: SetorMunicipal.EDUCACAO,
        descricao: 'Rede municipal de ensino, manutenção e funcionamento de creches e escolas municipais, merenda escolar, falta de professores e auxiliares de sala, matrícula e fila de vagas escolares, material didático e transporte escolar para estudantes da rede pública municipal.',
        palavrasChave: ['escola', 'creche', 'merenda', 'professor', 'matricula', 'vaga escolar', 'aluno', 'sala de aula', 'ensino', 'carteira']
    },
    {
        id: 'seguranca_publica',
        nome: SetorMunicipal.SEGURANCA_PUBLICA,
        descricao: 'Guarda Civil Municipal, vigilância patrimonial de prédios públicos e praças, patrulhamento preventivo, prevenção à violência e depredação, videomonitoramento por câmeras da cidade, combate ao vandalismo em bens públicos e apoio à ordem urbana.',
        palavrasChave: ['guarda municipal', 'patrulhamento', 'ronda', 'assalto', 'furto', 'roubo', 'vandalismo', 'pichacao', 'inseguranca', 'camera']
    },
    {
        id: 'defesa_civil',
        nome: SetorMunicipal.DEFESA_CIVIL,
        descricao: 'Prevenção e mitigação de desastres e calamidades públicas, risco iminente de desabamento ou colapso de casas e edificações, rachaduras estruturais graves, deslizamento de encostas e barreiras em morros, alagamentos graves, enxurradas e vistorias de emergência em áreas de risco.',
        palavrasChave: ['deslizamento', 'desmoronamento', 'desabamento', 'encosta', 'barranco', 'rachadura grave', 'enchente grave', 'temporal', 'alagamento severo']
    },
    {
        id: 'habitacao',
        nome: SetorMunicipal.HABITACAO,
        descricao: 'Programas habitacionais de interesse social, regularização fundiária de loteamentos e assentamentos informais, concessão de títulos de posse, moradia popular, aluguel social para famílias desabrigadas, combate e mediação em ocupações irregulares de áreas públicas.',
        palavrasChave: ['regularizacao fundiaria', 'escritura', 'moradia popular', 'loteamento', 'minha casa', 'aluguel social', 'casa propria', 'assentamento']
    },
    {
        id: 'transporte_publico',
        nome: SetorMunicipal.TRANSPORTE_PUBLICO,
        descricao: 'Gestão e fiscalização do transporte coletivo de passageiros, linhas de ônibus municipais, cumprimento de horários e itinerários, superlotação de ônibus, atrasos de coletivos, manutenção e conservação de abrigos de pontos de ônibus, terminais e tarifas de passe escolar.',
        palavrasChave: ['onibus', 'busao', 'ponto de onibus', 'itinerario', 'horario de onibus', 'tarifa', 'coletivo', 'terminal de onibus', 'linha de onibus']
    },
    {
        id: 'cultura_turismo',
        nome: SetorMunicipal.CULTURA_TURISMO,
        descricao: 'Eventos culturais municipais, preservação do patrimônio histórico, museus, centros culturais, teatros e bibliotecas públicas, incentivo a artistas locais, feiras de artesanato, festividades populares carnaval festas cívicas e incentivo ao turismo local e pontos turísticos.',
        palavrasChave: ['museu', 'teatro', 'centro cultural', 'patrimonio historico', 'artesanato', 'festa popular', 'carnaval', 'turismo', 'evento cultural']
    },
    {
        id: 'esporte_lazer',
        nome: SetorMunicipal.ESPORTE_LAZER,
        descricao: 'Manutenção e gestão de complexos esportivos, ginásios municipais, campos de futebol de várzea, quadras poliesportivas em bairros, pistas de skate, ciclovias de lazer, academias ao ar livre, playgrounds em praças públicas, escolinhas de esportes comunitárias e campeonatos.',
        palavrasChave: ['quadra', 'campo de futebol', 'ginasio', 'playground', 'parquinho', 'pista de skate', 'academia ao ar livre', 'esporte', 'lazer']
    },
    {
        id: 'assistencia_social',
        nome: SetorMunicipal.ASSISTENCIA_SOCIAL,
        descricao: 'Atendimento e proteção a indivíduos e famílias em situação de vulnerabilidade social ou risco, unidades do CRAS e CREAS, Cadastro Único CadÚnico, programas sociais de transferência de renda Bolsa Família, acolhimento de pessoas em situação de rua, albergues municipais e cestas básicas.',
        palavrasChave: ['cras', 'creas', 'cadunico', 'bolsa familia', 'vulnerabilidade', 'morador de rua', 'cesta basica', 'albergue', 'desamparado', 'acolhimento']
    }
];
