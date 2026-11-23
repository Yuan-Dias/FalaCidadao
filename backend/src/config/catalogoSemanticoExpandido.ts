import { SetorMunicipal } from '@falacidadao/shared';

export interface TermoChaveMorfologico {
    radical: string;
    variacoes: string[];
}

export interface SituacaoLimitrofe {
    descricao: string;
    setorConcorrente: SetorMunicipal;
    criterioDesempate: string;
}

export interface SubcategoriaSetorial {
    id: string;
    nomeContexto: string;
    descricao: string;
    atribuicaoMunicipal: string;
    exemplosProblemas: string[];
    relatosCurtos: string[];
    relatosDescritivos: string[];
    variacoesLinguagem: string[];
    expressoesPopulares: string[];
    situacoesLimitrofes: SituacaoLimitrofe[];
    termosChave: TermoChaveMorfologico[];
}

export interface SetorSemanticoExpandido {
    id: string;
    setor: SetorMunicipal;
    subcategorias: SubcategoriaSetorial[];
}

/**
 * Catálogo Semântico Expandido dos 15 Setores Municipais do Fala Cidadão.
 * Organizado por contextos temáticos, com representação de linguagem cotidiana,
 * variações morfológicas e casos de sobreposição administrativa.
 */
export const CATALOGO_SEMANTICO_EXPANDIDO: readonly SetorSemanticoExpandido[] = [
    {
        "id": "iluminacao_publica",
        "setor": "Iluminação Pública",
        "subcategorias": [
            {
                "id": "ilum_lampadas_postes",
                "nomeContexto": "Manutenção de lâmpadas e luminárias em postes",
                "descricao": "Reparo e substituição de lâmpadas queimadas, apagadas, piscando ou oscilando em postes de vias públicas e logradouros municipais.",
                "atribuicaoMunicipal": "Zeladoria e manutenção corretiva da rede elétrica de iluminação pública municipal.",
                "exemplosProblemas": [
                    "Lâmpada de poste queimada há dias",
                    "Luminária pública apagada durante a noite",
                    "Lâmpada piscando continuamente parecendo estroboscópio",
                    "Luminária de vapor de sódio quebrada ou vandalizada"
                ],
                "relatosCurtos": [
                    "Lâmpada queimada.",
                    "Poste apagado.",
                    "O poste tá apagado.",
                    "Luz do poste não acende.",
                    "Lâmpada do poste queimou.",
                    "Poste piscando."
                ],
                "relatosDescritivos": [
                    "O poste em frente ao número 250 da rua está com a lâmpada apagada desde sábado deixando a calçada escura.",
                    "A lâmpada da luminária pública fica piscando a noite inteira e não ilumina nada na rua.",
                    "Vândalos atiraram pedras na luminária do poste e quebraram o globo de iluminação."
                ],
                "variacoesLinguagem": [
                    "O poste ta sem luz",
                    "lampada do poste apagada",
                    "lampada queimou",
                    "luz da rua apagada",
                    "poste com a luz apagada faz uma semana"
                ],
                "expressoesPopulares": [
                    "luz do poste",
                    "farol do poste",
                    "lâmpada queimada",
                    "poste piscando",
                    "globo quebrado"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Fiação elétrica de alta tensão arrebentada caída no chão",
                        "setorConcorrente": "Defesa Civil",
                        "criterioDesempate": "Risco iminente à vida pertence à Defesa Civil/Concessionária de energia elétrica."
                    },
                    {
                        "descricao": "Galho de árvore encostando na fiação do poste de luz",
                        "setorConcorrente": "Meio Ambiente",
                        "criterioDesempate": "Manejo vegetal pertence à pasta de Meio Ambiente."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "lampad",
                        "variacoes": [
                            "lampada",
                            "lampadas",
                            "lâmpada",
                            "lâmpadas"
                        ]
                    },
                    {
                        "radical": "post",
                        "variacoes": [
                            "poste",
                            "postes"
                        ]
                    },
                    {
                        "radical": "luminar",
                        "variacoes": [
                            "luminaria",
                            "luminarias",
                            "luminária",
                            "luminárias"
                        ]
                    },
                    {
                        "radical": "apagad",
                        "variacoes": [
                            "apagado",
                            "apagada",
                            "apagados",
                            "apagadas",
                            "apagou"
                        ]
                    },
                    {
                        "radical": "queimad",
                        "variacoes": [
                            "queimado",
                            "queimada",
                            "queimados",
                            "queimadas",
                            "queimou"
                        ]
                    }
                ]
            },
            {
                "id": "ilum_escuridao_vias",
                "nomeContexto": "Escuridão e falta de iluminação em ruas e praças",
                "descricao": "Insegurança e falta de visibilidade em trechos de vias, praças e vielas devido à ausência ou falha generalizada de iluminação pública.",
                "atribuicaoMunicipal": "Garantir iluminação noturna adequada para circulação segura de pedestres e veículos nas vias públicas.",
                "exemplosProblemas": [
                    "Rua inteira às escuras sem nenhum poste funcionando",
                    "Praça pública completamente no breu à noite",
                    "Viela escura gerando insegurança para os moradores",
                    "Trecho longo de avenida com circuito de iluminação desligado"
                ],
                "relatosCurtos": [
                    "Rua toda escura.",
                    "Rua no breu.",
                    "Escuridão total na rua.",
                    "Praça sem luz à noite.",
                    "Tudo escuro na rua."
                ],
                "relatosDescritivos": [
                    "A rua inteira está uma escuridão só, nenhum poste acende desde o temporal de ontem.",
                    "A praça do bairro virou um breu total quando escurece, moradores estão com medo de passar.",
                    "Estamos há mais de cinco dias sem iluminação na rua, ninguém consegue enxergar nada."
                ],
                "variacoesLinguagem": [
                    "rua totalmente escura",
                    "escuridao brava na rua",
                    "um breu sem tamanho na pracinha",
                    "falta de luz na rua inteira"
                ],
                "expressoesPopulares": [
                    "breu",
                    "escuridão",
                    "rua escura",
                    "falta de claridade",
                    "no escuro"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Falta de iluminação provocando roubos e assaltos frequentes",
                        "setorConcorrente": "Segurança Pública",
                        "criterioDesempate": "Manutenção física da luz pertence à Iluminação Pública; patrulhamento ostensivo pertence à Segurança Pública."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "escur",
                        "variacoes": [
                            "escuridao",
                            "escuridão",
                            "escuro",
                            "escura",
                            "escuras"
                        ]
                    },
                    {
                        "radical": "breu",
                        "variacoes": [
                            "breu"
                        ]
                    },
                    {
                        "radical": "iluminac",
                        "variacoes": [
                            "iluminacao",
                            "iluminação"
                        ]
                    },
                    {
                        "radical": "claridad",
                        "variacoes": [
                            "claridade"
                        ]
                    }
                ]
            },
            {
                "id": "ilum_danos_estruturais",
                "nomeContexto": "Danos estruturais em postes, braços de luz e reatores",
                "descricao": "Avarias físicas em braços metálicos de luminárias, postes de concreto abalroados, fiação de poste pendurada e caixas de comando elétrico.",
                "atribuicaoMunicipal": "Reparo e substituição de ferragens, braços de iluminação e estruturas de suporte da rede municipal de luz.",
                "exemplosProblemas": [
                    "Braço de luz pendurado prestes a cair na calçada",
                    "Poste de iluminação com fiação exposta e faíscas",
                    "Carro bateu no poste de luz e inclinou a estrutura"
                ],
                "relatosCurtos": [
                    "Braço do poste quebrado.",
                    "Fiação de luz solta.",
                    "Poste torto com lâmpada caída.",
                    "Braço de luz quase caindo."
                ],
                "relatosDescritivos": [
                    "O braço de metal que segura a lâmpada do poste quebrou com o vento e está pendurado por um fio em cima da calçada.",
                    "Caminhão esbarrou na luminária pública e quebrou o suporte de ferro."
                ],
                "variacoesLinguagem": [
                    "braco de luz quebrado",
                    "ferragem do poste solta",
                    "suporte da lampada quebrou"
                ],
                "expressoesPopulares": [
                    "braço de luz",
                    "haste do poste",
                    "fiação do poste",
                    "caixa de luz da rua"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Poste de energia prestes a tombar sobre casa",
                        "setorConcorrente": "Defesa Civil",
                        "criterioDesempate": "Risco iminente de desabamento ou colapso sobre moradia aciona Defesa Civil."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "brac",
                        "variacoes": [
                            "braco",
                            "braço",
                            "bracos",
                            "braços"
                        ]
                    },
                    {
                        "radical": "fiac",
                        "variacoes": [
                            "fiacao",
                            "fiação",
                            "fios",
                            "fio"
                        ]
                    }
                ]
            }
        ]
    },
    {
        "id": "infraestrutura",
        "setor": "Infraestrutura",
        "subcategorias": [
            {
                "id": "infra_pavimentacao_buracos",
                "nomeContexto": "Pavimentação asfáltica e operação tapa-buraco",
                "descricao": "Reparo de buracos no asfalto, crateras na pista, desníveis viários, afundamento de pista e necessidade de recapeamento asfáltico.",
                "atribuicaoMunicipal": "Manutenção da malha viária municipal, pavimentação asfáltica e obras de tapa-buraco.",
                "exemplosProblemas": [
                    "Buraco profundo no asfalto estourando pneus de carros",
                    "Cratera na rua após as chuvas",
                    "Asfalto esfarelando e cedendo na pista",
                    "Necessidade urgente de recapeamento asfáltico"
                ],
                "relatosCurtos": [
                    "Buraco na rua.",
                    "Cratera no asfalto.",
                    "Asfalto afundando.",
                    "Buraco enorme na pista.",
                    "Rua cheia de buracos."
                ],
                "relatosDescritivos": [
                    "Tem uma cratera gigantesca no meio da rua que já quebrou a suspensão de três veículos esta semana.",
                    "O asfalto cedeu e abriu um buraco fundo onde passa o ônibus, com risco de acidente grave."
                ],
                "variacoesLinguagem": [
                    "buraco feio na rua",
                    "cratera no meio da pista",
                    "asfalto afundou",
                    "buracos na via publica",
                    "rua esburacada precisando de tapa buraco"
                ],
                "expressoesPopulares": [
                    "tapa-buraco",
                    "cratera",
                    "asfalto esburacado",
                    "panela no asfalto",
                    "afundamento"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Buraco causado por cano d água estourado subterrâneo",
                        "setorConcorrente": "Saneamento",
                        "criterioDesempate": "Se houver água jorrando ou vazando, a causa primária é de Saneamento."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "burac",
                        "variacoes": [
                            "buraco",
                            "buracos"
                        ]
                    },
                    {
                        "radical": "asfalt",
                        "variacoes": [
                            "asfalto",
                            "asfáltica",
                            "asfaltica"
                        ]
                    },
                    {
                        "radical": "crater",
                        "variacoes": [
                            "cratera",
                            "crateras"
                        ]
                    },
                    {
                        "radical": "tapa-burac",
                        "variacoes": [
                            "tapa-buraco",
                            "tapa buraco"
                        ]
                    },
                    {
                        "radical": "recape",
                        "variacoes": [
                            "recapeamento",
                            "recapear",
                            "recape"
                        ]
                    }
                ]
            },
            {
                "id": "infra_calcadas_guias",
                "nomeContexto": "Calçadas públicas, guias, sarjetas e meio-fio",
                "descricao": "Conservação de guias de sarjeta quebradas, meio-fio destruído, sarjetas com desnível e calçadas públicas municipais danificadas.",
                "atribuicaoMunicipal": "Manutenção de passeios públicos municipais, guias, sarjetas e acessibilidade urbana.",
                "exemplosProblemas": [
                    "Guia e sarjeta quebradas impedindo o fluxo da água",
                    "Meio-fio arrancado ou destruído na esquina",
                    "Calçada de prédio público com buracos e lajotas soltas",
                    "Rampa de acessibilidade quebrada"
                ],
                "relatosCurtos": [
                    "Guia quebrada.",
                    "Meio-fio quebrado.",
                    "Sarjeta afundada.",
                    "Calçada pública quebrada.",
                    "Meio-fio destruído."
                ],
                "relatosDescritivos": [
                    "O caminhão subiu na esquina e quebrou todo o meio-fio e a guia da sarjeta, a água agora empossa.",
                    "A calçada em frente à praça está cheia de lajotas soltas e buracos, pedestres estão caindo."
                ],
                "variacoesLinguagem": [
                    "sarjeta quebrada",
                    "meio fio rebentado",
                    "guia da calcada partida",
                    "passeio publico estragado"
                ],
                "expressoesPopulares": [
                    "meio-fio",
                    "sarjeta",
                    "guia da rua",
                    "calçada quebrada",
                    "lajota solta"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Calçada quebrada em frente a residência particular",
                        "setorConcorrente": "Habitação",
                        "criterioDesempate": "Responsabilidade primária de calçada particular é do proprietário (fiscalização/posturas)."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "gui",
                        "variacoes": [
                            "guia",
                            "guias"
                        ]
                    },
                    {
                        "radical": "sarjet",
                        "variacoes": [
                            "sarjeta",
                            "sarjetas"
                        ]
                    },
                    {
                        "radical": "meio-fio",
                        "variacoes": [
                            "meio-fio",
                            "meio fio"
                        ]
                    },
                    {
                        "radical": "calcad",
                        "variacoes": [
                            "calcada",
                            "calcadas",
                            "calçada",
                            "calçadas"
                        ]
                    }
                ]
            },
            {
                "id": "infra_drenagem_galerias",
                "nomeContexto": "Galerias pluviais, canaletas e escoamento de águas pluviais",
                "descricao": "Obras civis de contenção de encostas públicas, canaletas de escoamento pluvial, tubulação de galeria pluvial quebrada ou colapsada.",
                "atribuicaoMunicipal": "Construção, expansão e reparo estrutural do sistema de drenagem pluvial e galerias de água de chuva.",
                "exemplosProblemas": [
                    "Galeria de água de chuva cedeu sob o asfalto",
                    "Canaleta de drenagem de águas pluviais quebrou",
                    "Muro de arrimo público com pedras soltas",
                    "Erosão viária arrancando a margem da pista"
                ],
                "relatosCurtos": [
                    "Galeria de chuva afundou.",
                    "Canaleta pluvial quebrada.",
                    "Muro de contenção trincado.",
                    "Erosão na beira da estrada."
                ],
                "relatosDescritivos": [
                    "A galeria de escoamento pluvial subterrânea colapsou e formou uma fenda na lateral da pista.",
                    "A canaleta que desce a água da serra quebrou e está jogando lama e pedras no asfalto."
                ],
                "variacoesLinguagem": [
                    "galeria pluvial afundou",
                    "tubo da chuva quebrado",
                    "muro de arrimo perigoso",
                    "canaleta de agua estragada"
                ],
                "expressoesPopulares": [
                    "galeria pluvial",
                    "canaleta de água",
                    "escoamento de chuva",
                    "muro de contenção"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Bueiro entupido com folhas e lixo acumulado",
                        "setorConcorrente": "Saneamento",
                        "criterioDesempate": "Desobstrução de bocas de lobo e bueiros atua sob a competência de Saneamento."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "galeri",
                        "variacoes": [
                            "galeria",
                            "galerias"
                        ]
                    },
                    {
                        "radical": "pluvial",
                        "variacoes": [
                            "pluvial",
                            "pluviais"
                        ]
                    },
                    {
                        "radical": "canaleta",
                        "variacoes": [
                            "canaleta",
                            "canaletas"
                        ]
                    },
                    {
                        "radical": "eros",
                        "variacoes": [
                            "erosao",
                            "erosão"
                        ]
                    }
                ]
            }
        ]
    },
    {
        "id": "limpeza_urbana",
        "setor": "Limpeza Urbana",
        "subcategorias": [
            {
                "id": "limp_coleta_lixo",
                "nomeContexto": "Coleta de lixo domiciliar, seletiva e atrasos",
                "descricao": "Recolhimento regular de sacos de lixo domiciliar, coleta seletiva de recicláveis e queixas sobre ausência ou atraso do caminhão do lixo.",
                "atribuicaoMunicipal": "Gestão da coleta regular de resíduos sólidos urbanos domiciliares.",
                "exemplosProblemas": [
                    "Caminhão de lixo não passou na data prevista",
                    "Sacos de lixo acumulados na calçada rasgados por animais",
                    "Coleta seletiva de recicláveis interrompida no bairro"
                ],
                "relatosCurtos": [
                    "Lixo acumulado na rua.",
                    "Caminhão do lixo não passou.",
                    "Lixo não foi recolhido.",
                    "Coleta de lixo atrasada.",
                    "Sacos de lixo na rua."
                ],
                "relatosDescritivos": [
                    "O caminhão da coleta de lixo domiciliar não passa na nossa rua há quatro dias e os sacos estão acumulados exalando mau cheiro.",
                    "Os coletores deixaram vários sacos de lixo para trás na calçada e os cachorros rasgaram tudo."
                ],
                "variacoesLinguagem": [
                    "lixeiro nao passou",
                    "lixo acumulando na calcada",
                    "recolhimento de lixo nao veio",
                    "lixo na porta de casa"
                ],
                "expressoesPopulares": [
                    "caminhão do lixo",
                    "lixeiro",
                    "coleta de lixo",
                    "lixo domiciliar",
                    "sacos de lixo"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Lixo acumulado atraindo mosquitos da dengue e ratos em terreno abandonado",
                        "setorConcorrente": "Saúde",
                        "criterioDesempate": "Se o foco da queixa for vigilância sanitária e surto de pragas, envolve Saúde."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "lix",
                        "variacoes": [
                            "lixo",
                            "lixos",
                            "lixeira",
                            "lixeiro"
                        ]
                    },
                    {
                        "radical": "colet",
                        "variacoes": [
                            "coleta",
                            "coletas",
                            "coletor",
                            "recolhimento"
                        ]
                    },
                    {
                        "radical": "caminhao do lix",
                        "variacoes": [
                            "caminhao de lixo",
                            "caminhão de lixo",
                            "caminhao do lixo",
                            "caminhão do lixo"
                        ]
                    }
                ]
            },
            {
                "id": "limp_capina_rocagem",
                "nomeContexto": "Capina, roçagem e mato alto em vias e terrenos públicos",
                "descricao": "Corte de mato alto em calçadas, guias, canteiros centrais de avenidas e terrenos públicos municipais tomados por vegetação rasteira.",
                "atribuicaoMunicipal": "Serviço de roçagem, capina mecânica ou manual de vegetação rasteira em logradouros públicos.",
                "exemplosProblemas": [
                    "Mato alto invadindo a calçada impedindo a passagem de pedestres",
                    "Canteiro central da avenida tomado por matagal",
                    "Capina necessária nas sarjetas tomadas por capim"
                ],
                "relatosCurtos": [
                    "Mato alto na calçada.",
                    "O mato tomou conta do terreno.",
                    "Precisa capinar a rua.",
                    "Roçagem de mato no canteiro.",
                    "Mato tomando conta da via."
                ],
                "relatosDescritivos": [
                    "O mato cresceu tanto na calçada pública que os pedestres têm que descer para o asfalto arriscando serem atropelados.",
                    "O canteiro central da avenida está com o mato na altura de um metro, tapando a visão dos motoristas nos retornos."
                ],
                "variacoesLinguagem": [
                    "mato tomando conta",
                    "rua cheia de matagal",
                    "capim alto na calcada",
                    "precisa de uma rocagem urgente",
                    "terreno cheio de mato"
                ],
                "expressoesPopulares": [
                    "mato alto",
                    "roçagem",
                    "capina",
                    "matagal",
                    "capim alto",
                    "tomou conta"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Poda de galhos de árvores de grande porte",
                        "setorConcorrente": "Meio Ambiente",
                        "criterioDesempate": "Árvores e galhos pertencem ao Meio Ambiente; vegetação rasteira e capina à Limpeza Urbana."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "mat",
                        "variacoes": [
                            "mato",
                            "matagal",
                            "mato alto"
                        ]
                    },
                    {
                        "radical": "capin",
                        "variacoes": [
                            "capina",
                            "capinar",
                            "capinagem"
                        ]
                    },
                    {
                        "radical": "rocag",
                        "variacoes": [
                            "rocagem",
                            "roçagem",
                            "rocar",
                            "roçar"
                        ]
                    },
                    {
                        "radical": "capim",
                        "variacoes": [
                            "capim"
                        ]
                    }
                ]
            },
            {
                "id": "limp_entulho_descarte",
                "nomeContexto": "Descarte irregular de entulho, móveis velhos e cata-treco",
                "descricao": "Recolhimento de restos de construção civil despejados irregularmente em vias, móveis velhos abandonados em calçadas e operação cata-treco.",
                "atribuicaoMunicipal": "Coleta de entulhos de pequeno volume, serviço cata-treco e fiscalização de descarte irregular.",
                "exemplosProblemas": [
                    "Sofá e colchão abandonados na esquina",
                    "Entulho de obra despejado na calçada fechando o caminho",
                    "Solicitação de cata-treco para recolher móveis sem uso"
                ],
                "relatosCurtos": [
                    "Entulho na calçada.",
                    "Móveis velhos jogados na rua.",
                    "Cata-treco para sofá velho.",
                    "Resto de obra na rua.",
                    "Lixão clandestino de entulho."
                ],
                "relatosDescritivos": [
                    "Jogaram restos de reforma, tijolos e telhas quebradas em cima do passeio público impedindo a passagem.",
                    "Descartaram um sofá rasgado e móveis quebrados na calçada há três semanas e ninguém recolheu."
                ],
                "variacoesLinguagem": [
                    "entulhos na calcada",
                    "sobra de construcao jogada na rua",
                    "moveis velhos descartados",
                    "servico de cata treco"
                ],
                "expressoesPopulares": [
                    "entulho",
                    "cata-treco",
                    "resto de obra",
                    "móveis velhos",
                    "caçamba irregular"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Restos de galhos de árvores cortadas deixados na calçada",
                        "setorConcorrente": "Meio Ambiente",
                        "criterioDesempate": "Se decorrente de poda oficial de árvore, Meio Ambiente deve concluir o recolhimento."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "entulh",
                        "variacoes": [
                            "entulho",
                            "entulhos"
                        ]
                    },
                    {
                        "radical": "cata-trec",
                        "variacoes": [
                            "cata-treco",
                            "cata treco"
                        ]
                    },
                    {
                        "radical": "descart",
                        "variacoes": [
                            "descarte",
                            "descartado",
                            "descartados"
                        ]
                    },
                    {
                        "radical": "moveis velh",
                        "variacoes": [
                            "moveis velhos",
                            "móveis velhos",
                            "sofa velho",
                            "sofá velho"
                        ]
                    }
                ]
            }
        ]
    },
    {
        "id": "saneamento",
        "setor": "Saneamento",
        "subcategorias": [
            {
                "id": "san_vazamento_agua",
                "nomeContexto": "Vazamentos de água potável e canos estourados",
                "descricao": "Rompimento de canos, tubulações de distribuição de água tratada jorrando na rua ou calçada e desperdício de água potável.",
                "atribuicaoMunicipal": "Manutenção da rede de abastecimento de água potável e reparo emergencial de adutoras e ramais.",
                "exemplosProblemas": [
                    "Cano de água limpa rompido jorrando água na via",
                    "Vazamento de água potável minando do asfalto",
                    "Cavalete de água quebrado vazando na calçada",
                    "Tubulação de água estourada desperdiçando água há horas"
                ],
                "relatosCurtos": [
                    "Tá vazando água.",
                    "Vazamento de água limpa.",
                    "Cano estourado na rua.",
                    "Água jorrando da calçada.",
                    "Cano de água vazando.",
                    "Vazamento na rua."
                ],
                "relatosDescritivos": [
                    "Está vazando muita água limpa na rua em frente ao número 100, um cano estourou e está alagando a pista.",
                    "Tem água potável jorrando da calçada feito uma fonte há mais de 12 horas desperdiçando litros d água."
                ],
                "variacoesLinguagem": [
                    "ta vazando agua limpa",
                    "cano estourou na rua",
                    "agua jorrando do chao",
                    "vazamento de cano de agua",
                    "agua tratada desperdicando"
                ],
                "expressoesPopulares": [
                    "vazando água",
                    "cano estourou",
                    "água jorrando",
                    "água limpa",
                    "cano furado"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Rua alagada devido a fortes chuvas sem vazamento de cano",
                        "setorConcorrente": "Infraestrutura",
                        "criterioDesempate": "Alagamento pluvial por falta de calha viária pertence à Infraestrutura/Drenagem."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "vazam",
                        "variacoes": [
                            "vazamento",
                            "vazamentos",
                            "vazando",
                            "vaza"
                        ]
                    },
                    {
                        "radical": "jorr",
                        "variacoes": [
                            "jorrando",
                            "jorra"
                        ]
                    },
                    {
                        "radical": "can",
                        "variacoes": [
                            "cano",
                            "canos",
                            "tubo",
                            "tubulação",
                            "tubulacao"
                        ]
                    },
                    {
                        "radical": "agua limp",
                        "variacoes": [
                            "agua limpa",
                            "água limpa",
                            "agua potavel",
                            "água potável"
                        ]
                    },
                    {
                        "radical": "estour",
                        "variacoes": [
                            "estourou",
                            "estourado",
                            "estourada",
                            "rompeu"
                        ]
                    }
                ]
            },
            {
                "id": "san_esgoto_transbordamento",
                "nomeContexto": "Rede de esgoto, esgotamento sanitário e retorno",
                "descricao": "Vazamentos de esgoto a céu aberto, rede coletora transbordando na via ou calçada, mau cheiro e retorno de esgoto para dentro de residências.",
                "atribuicaoMunicipal": "Operação, desobstrução e conserto de redes coletoras de esgotamento sanitário.",
                "exemplosProblemas": [
                    "Esgoto borbulhando no meio da rua exalando cheiro horrível",
                    "Rede de esgoto sanitário retornando pelos ralos das casas",
                    "Cano de esgoto quebrado escorrendo água suja na sarjeta",
                    "Fossa séptica comunitária transbordando fezes na via"
                ],
                "relatosCurtos": [
                    "Esgoto na porta de casa.",
                    "Tem esgoto escorrendo a céu aberto.",
                    "Esgoto borbulhando na rua.",
                    "O esgoto está voltando.",
                    "Fedor insuportável de esgoto.",
                    "Esgoto entupido vazando."
                ],
                "relatosDescritivos": [
                    "Tem esgoto a céu aberto borbulhando na via pública há dias, o mau cheiro está insuportável e as crianças passam por cima.",
                    "A rede de esgoto da rua entupiu e os dejetos estão retornando pelos ralos e vasos sanitários para dentro das casas."
                ],
                "variacoesLinguagem": [
                    "esgoto correndo na rua",
                    "esgoto voltando pra dentro de casa",
                    "fedor de esgoto na rua",
                    "rede de esgoto entupida transbordando",
                    "agua suja de esgoto vazando"
                ],
                "expressoesPopulares": [
                    "esgoto a céu aberto",
                    "esgoto borbulhando",
                    "esgoto voltando",
                    "fedor de fossa",
                    "água preta"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Fossa particular cheia em terreno privado",
                        "setorConcorrente": "Habitação",
                        "criterioDesempate": "Manutenção de fossa individual em lote privado é encargo do proprietário; fiscalização cabe à Vigilância Sanitária."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "esgot",
                        "variacoes": [
                            "esgoto",
                            "esgotos",
                            "esgotamento"
                        ]
                    },
                    {
                        "radical": "ceu abert",
                        "variacoes": [
                            "ceu aberto",
                            "céu aberto"
                        ]
                    },
                    {
                        "radical": "borbulh",
                        "variacoes": [
                            "borbulhando",
                            "borbulha"
                        ]
                    },
                    {
                        "radical": "mau cheir",
                        "variacoes": [
                            "mau cheiro",
                            "fedor",
                            "catinga"
                        ]
                    },
                    {
                        "radical": "retorn",
                        "variacoes": [
                            "retornando",
                            "voltando",
                            "retorno"
                        ]
                    }
                ]
            },
            {
                "id": "san_bueiros_drenagem",
                "nomeContexto": "Bueiros, bocas de lobo e ralos pluviais entupidos",
                "descricao": "Desobstrução de bueiros e bocas de lobo entupidos por sedimentos, lixo ou detritos, impedindo o escoamento de água e gerando alagamentos.",
                "atribuicaoMunicipal": "Limpeza, sucção e desobstrução operacional de bocas de lobo e bueiros urbanos.",
                "exemplosProblemas": [
                    "Bueiro completamente entupido com terra e lixo",
                    "Boca de lobo entupida fazendo a água da chuva transbordar",
                    "Ralo da rua tampado por folhas e sujeira",
                    "Grade do bueiro quebrada ou afundada"
                ],
                "relatosCurtos": [
                    "O bueiro tá entupido.",
                    "Boca de lobo entupida.",
                    "Bueiro transbordando.",
                    "Bueiro entupido na rua.",
                    "Água não desce no bueiro."
                ],
                "relatosDescritivos": [
                    "Um bueiro está entupido na esquina e a água da chuva não escoa de jeito nenhum, alagando a calçada e as garagens.",
                    "A boca de lobo está cheia de lixo e terra até a boca, qualquer chuva fraca já faz a rua inundar."
                ],
                "variacoesLinguagem": [
                    "bueiro entupido",
                    "o bueiro ta entupido",
                    "boca de lobo trancada",
                    "agua nao desce no bueiro",
                    "bueiro cheio de terra"
                ],
                "expressoesPopulares": [
                    "bueiro entupido",
                    "boca de lobo",
                    "ralo da rua",
                    "grade do bueiro",
                    "água não escoa"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Construção ou reconstrução de nova rede de galeria de águas pluviais",
                        "setorConcorrente": "Infraestrutura",
                        "criterioDesempate": "Obra estrutural de canalização é de Infraestrutura; limpeza/desobstrução é de Saneamento."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "bueir",
                        "variacoes": [
                            "bueiro",
                            "bueiros"
                        ]
                    },
                    {
                        "radical": "boca de lob",
                        "variacoes": [
                            "boca de lobo",
                            "bocas de lobo"
                        ]
                    },
                    {
                        "radical": "entupid",
                        "variacoes": [
                            "entupido",
                            "entupida",
                            "entupidos",
                            "entupidas",
                            "entupimento"
                        ]
                    },
                    {
                        "radical": "esco",
                        "variacoes": [
                            "escoa",
                            "escoamento",
                            "nao escoa",
                            "não escoa"
                        ]
                    }
                ]
            }
        ]
    },
    {
        "id": "mobilidade_urbana",
        "setor": "Mobilidade Urbana",
        "subcategorias": [
            {
                "id": "mob_semaforos",
                "nomeContexto": "Semáforos apagados, defeituosos ou desregulados",
                "descricao": "Problemas operacionais em semáforos, sinaleiras, sinais de trânsito em amarelo piscante, apagados ou com temporização desregulada.",
                "atribuicaoMunicipal": "Manutenção eletrônica do parque semafórico e engenharia de tráfego viário.",
                "exemplosProblemas": [
                    "Semáforo apagado no cruzamento movimentado",
                    "Sinal de trânsito em amarelo piscante provocando batidas",
                    "Semáforo com tempo muito curto gerando congestionamento",
                    "Lâmpada vermelha do semáforo queimada"
                ],
                "relatosCurtos": [
                    "Semáforo apagado.",
                    "Sinal no amarelo piscante.",
                    "Semáforo com defeito.",
                    "Farol de trânsito quebrado.",
                    "Semáforo não funciona."
                ],
                "relatosDescritivos": [
                    "O semáforo do cruzamento da avenida principal está totalmente apagado, o trânsito está caótico com risco iminente de acidente grave.",
                    "O sinal de trânsito travou no amarelo piscante desde cedo e ninguém consegue atravessar a avenida."
                ],
                "variacoesLinguagem": [
                    "semaforo quebrado",
                    "farol apagado no cruzamento",
                    "sinaleira piscando",
                    "sinal de transito sem funcionar"
                ],
                "expressoesPopulares": [
                    "semáforo apagado",
                    "farol quebrado",
                    "sinaleiro",
                    "sinal de trânsito",
                    "amarelo piscante"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Falta de energia elétrica geral no bairro desligando os semáforos",
                        "setorConcorrente": "Iluminação Pública",
                        "criterioDesempate": "Se o defeito for do equipamento semafórico, compete à Mobilidade Urbana."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "semafor",
                        "variacoes": [
                            "semaforo",
                            "semáforo",
                            "semaforos",
                            "semáforos"
                        ]
                    },
                    {
                        "radical": "sinaleir",
                        "variacoes": [
                            "sinaleiro",
                            "sinaleira",
                            "sinaleiros",
                            "sinaleiras"
                        ]
                    },
                    {
                        "radical": "sinal de transit",
                        "variacoes": [
                            "sinal de transito",
                            "sinal de trânsito",
                            "farol de transito"
                        ]
                    },
                    {
                        "radical": "amarelo piscan",
                        "variacoes": [
                            "amarelo piscante",
                            "piscando no amarelo"
                        ]
                    }
                ]
            },
            {
                "id": "mob_sinalizacao_placas_faixas",
                "nomeContexto": "Sinalização viária vertical, horizontal e faixas de pedestres",
                "descricao": "Pintura de faixas de pedestre apagadas, placas de trânsito derrubadas, falta de placa de PARE, sinalização de lombadas e tachões.",
                "atribuicaoMunicipal": "Implantação e manutenção de sinalização viária horizontal e vertical no município.",
                "exemplosProblemas": [
                    "Pintura da faixa de pedestres totalmente apagada em frente à escola",
                    "Placa de Pare derrubada por veículo na esquina",
                    "Placa de contramão faltando provocando acidentes",
                    "Tachões refletivos soltos na pista"
                ],
                "relatosCurtos": [
                    "Faixa de pedestre apagada.",
                    "Placa de trânsito caída.",
                    "Falta placa de pare.",
                    "Sinalização viária apagada.",
                    "Placa derrubada."
                ],
                "relatosDescritivos": [
                    "A faixa de pedestre em frente à escola municipal sumiu de tão gasta e os motoristas não dão preferência às crianças.",
                    "Derrubaram a placa de PARE do cruzamento e os carros estão passando direto sem parar."
                ],
                "variacoesLinguagem": [
                    "faixa de pedestres sumiu",
                    "placa de pare no chao",
                    "pintura de rua apagada",
                    "falta sinalizacao na esquina"
                ],
                "expressoesPopulares": [
                    "faixa de pedestre",
                    "placa de pare",
                    "placa de trânsito",
                    "pintura de chão",
                    "tachão"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Ponto de ônibus sem placa de identificação",
                        "setorConcorrente": "Transporte Público",
                        "criterioDesempate": "Sinalização exclusiva de pontos e abrigos coletivos cabe ao Transporte Público."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "faixa de pedestr",
                        "variacoes": [
                            "faixa de pedestre",
                            "faixa de pedestres"
                        ]
                    },
                    {
                        "radical": "placa de transit",
                        "variacoes": [
                            "placa de transito",
                            "placa de trânsito",
                            "placa de pare"
                        ]
                    },
                    {
                        "radical": "sinalizac",
                        "variacoes": [
                            "sinalizacao",
                            "sinalização"
                        ]
                    }
                ]
            },
            {
                "id": "mob_redutores_lombadas",
                "nomeContexto": "Lombadas, quebra-molas e moderação de velocidade",
                "descricao": "Solicitação de implantação de redutores de velocidade, quebra-molas danificados, lombadas sem pintura ou radares de fiscalização.",
                "atribuicaoMunicipal": "Estudos técnicos de tráfego, instalação e conservação de redutores de velocidade físicos.",
                "exemplosProblemas": [
                    "Carros trafegando em altíssima velocidade necessitando de lombada",
                    "Quebra-molas quebrado com ferros aparentes",
                    "Lombada muito alta raspando o fundo de veículos"
                ],
                "relatosCurtos": [
                    "Pedido de lombada.",
                    "Quebra-molas quebrado.",
                    "Carros correndo muito.",
                    "Solicitação de redutor de velocidade.",
                    "Quebra-mola sem pintura."
                ],
                "relatosDescritivos": [
                    "Os veículos passam voando nessa rua perto da creche, precisamos urgente de uma lombada para evitar atropelamentos.",
                    "O quebra-molas está totalmente destruído e sem pintura, os motoristas não enxergam à noite."
                ],
                "variacoesLinguagem": [
                    "pedir quebra mola",
                    "carros em alta velocidade",
                    "colocar redutor de velocidade",
                    "lombada estragada"
                ],
                "expressoesPopulares": [
                    "quebra-molas",
                    "lombada",
                    "redutor de velocidade",
                    "radar",
                    "carros correndo"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Buraco no asfalto imediatamente após a lombada",
                        "setorConcorrente": "Infraestrutura",
                        "criterioDesempate": "A recomposição da capa asfáltica cabe à Infraestrutura."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "lombad",
                        "variacoes": [
                            "lombada",
                            "lombadas"
                        ]
                    },
                    {
                        "radical": "quebra-mol",
                        "variacoes": [
                            "quebra-molas",
                            "quebra mola",
                            "quebra molas"
                        ]
                    },
                    {
                        "radical": "redutor de velocidad",
                        "variacoes": [
                            "redutor de velocidade",
                            "redutores de velocidade"
                        ]
                    }
                ]
            }
        ]
    },
    {
        "id": "meio_ambiente",
        "setor": "Meio Ambiente",
        "subcategorias": [
            {
                "id": "ma_arborizacao_poda_queda",
                "nomeContexto": "Arborização urbana, queda de árvore e podas",
                "descricao": "Manejo de árvores em vias públicas, praças e passeios públicos, árvores caídas, podas preventivas de galhos e remoção de espécimes secos com risco de queda.",
                "atribuicaoMunicipal": "Manejo arbóreo, corte, poda e recolhimento de árvores em áreas públicas municipais.",
                "exemplosProblemas": [
                    "Queda de árvore bloqueando a rua",
                    "Árvore caída sobre a calçada ou sobre fios",
                    "Árvore oca ou podre ameaçando tombar com o vento",
                    "Solicitação de poda de galhos volumosos",
                    "Galhos de árvore encostando na fiação elétrica com faíscas"
                ],
                "relatosCurtos": [
                    "Queda de árvore.",
                    "A árvore caiu.",
                    "Uma árvore caiu na rua.",
                    "Galho de árvore caído.",
                    "Os galhos estão encostando nos fios.",
                    "Galhos encostando na rede elétrica.",
                    "Preciso de poda de árvore.",
                    "Árvore ameaçando cair.",
                    "Tronco bloqueando a rua."
                ],
                "relatosDescritivos": [
                    "Uma árvore de grande porte caiu na rua durante o temporal de ontem e está bloqueando totalmente a passagem de veículos.",
                    "Tem uma árvore antiga com tronco oco inclinada ameaçando cair em cima da fiação e das casas da rua.",
                    "Os galhos da árvore da calçada estão muito compridos e encostando nos fios de alta tensão com risco de curto-circuito.",
                    "Preciso solicitar a poda urgente de uma árvore pública cujos galhos pesados estão quebrando e caindo na calçada."
                ],
                "variacoesLinguagem": [
                    "arvore caiu no chao",
                    "arvore tombou na rua",
                    "galho caiu bloqueando a rua",
                    "galhos pegando nos fios",
                    "galho encostando no poste",
                    "pedir poda de arvore",
                    "arvore quase caindo",
                    "recolher arvore caida"
                ],
                "expressoesPopulares": [
                    "queda de árvore",
                    "árvore caiu",
                    "poda de árvore",
                    "árvore tombou",
                    "galho caído",
                    "tronco caído"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Árvore de grande porte que tombou destruindo telhado de residência com pessoas feridas",
                        "setorConcorrente": "Defesa Civil",
                        "criterioDesempate": "Desabamento residencial com perigo de vida mobiliza Defesa Civil/Bombeiros."
                    },
                    {
                        "descricao": "Galho encostando em fio de poste sem queda",
                        "setorConcorrente": "Iluminação Pública",
                        "criterioDesempate": "Poda vegetal cabe ao Meio Ambiente, mas corte com risco na fiação pode envolver concessionária."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "arvor",
                        "variacoes": [
                            "arvore",
                            "arvores",
                            "árvore",
                            "árvores"
                        ]
                    },
                    {
                        "radical": "qued",
                        "variacoes": [
                            "queda",
                            "caiu",
                            "caindo",
                            "cair",
                            "tombou"
                        ]
                    },
                    {
                        "radical": "pod",
                        "variacoes": [
                            "poda",
                            "podas",
                            "podar"
                        ]
                    },
                    {
                        "radical": "galh",
                        "variacoes": [
                            "galho",
                            "galhos"
                        ]
                    },
                    {
                        "radical": "tronc",
                        "variacoes": [
                            "tronco",
                            "troncos"
                        ]
                    }
                ]
            },
            {
                "id": "ma_areas_verdes_pracas",
                "nomeContexto": "Áreas verdes, canteiros, parques e reflorestamento",
                "descricao": "Preservação de parques ecológicos municipais, canteiros verdes, jardins públicos, matas ciliares e arborização paisagística urbana.",
                "atribuicaoMunicipal": "Gestão, plantio, preservação e enriquecimento de áreas verdes públicas municipais.",
                "exemplosProblemas": [
                    "Destruição de mudas de árvores em canteiro público",
                    "Parque municipal com vegetação nativa sendo degradada",
                    "Pedido de mudas nativas para plantio em calçada cidadã"
                ],
                "relatosCurtos": [
                    "Área verde abandonada.",
                    "Plantio de mudas na praça.",
                    "Conservação do parque ecológico.",
                    "Preservação da mata ciliar."
                ],
                "relatosDescritivos": [
                    "A área verde municipal do bairro está sendo degradada e pessoas estão arrancando as mudas de ipê plantadas recentemente.",
                    "Gostaria de solicitar mudas de árvores nativas para arborizar o canteiro em frente ao condomínio."
                ],
                "variacoesLinguagem": [
                    "area verde abandonada",
                    "plantar arvores na rua",
                    "parque da cidade mal cuidado"
                ],
                "expressoesPopulares": [
                    "área verde",
                    "parque municipal",
                    "mudas de árvores",
                    "canteiro verde",
                    "jardim público"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Mato crescendo em volta de brinquedo de parque",
                        "setorConcorrente": "Limpeza Urbana",
                        "criterioDesempate": "Roçagem rotineira é de Limpeza Urbana; política de áreas verdes é de Meio Ambiente."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "area verd",
                        "variacoes": [
                            "area verde",
                            "áreas verdes",
                            "areas verdes"
                        ]
                    },
                    {
                        "radical": "parqu",
                        "variacoes": [
                            "parque",
                            "parques"
                        ]
                    },
                    {
                        "radical": "mudas",
                        "variacoes": [
                            "muda",
                            "mudas"
                        ]
                    },
                    {
                        "radical": "vegetac",
                        "variacoes": [
                            "vegetacao",
                            "vegetação"
                        ]
                    }
                ]
            },
            {
                "id": "ma_desmatamento_queimadas",
                "nomeContexto": "Desmatamento irregular, queimadas urbanas e fumaça",
                "descricao": "Denúncias de corte irregular de matas, desmatamento clandestino em APP, queimadas de lixo/vegetação com poluição atmosférica.",
                "atribuicaoMunicipal": "Fiscalização ambiental municipal, autuação contra queimadas e desmatamento não autorizado.",
                "exemplosProblemas": [
                    "Queimada em terreno vizinho soltando fumaça tóxica",
                    "Corte ilegal de árvores nativas em área de proteção",
                    "Pessoas botando fogo em folhas e mato na calçada"
                ],
                "relatosCurtos": [
                    "Queimada em terreno.",
                    "Fumaça de fogo no mato.",
                    "Corte ilegal de árvores.",
                    "Estão desmatando a mata.",
                    "Fogo em vegetação."
                ],
                "relatosDescritivos": [
                    "Tem alguém colocando fogo no matagal ao lado das casas, a fumaça está invadindo as residências e sufocando os moradores.",
                    "Estão desmatando um pedaço da mata nativa perto do córrego com motosserras sem nenhuma placa de autorização."
                ],
                "variacoesLinguagem": [
                    "fogo no mato",
                    "fumaca de queimada",
                    "cortando arvore sem autorizacao",
                    "tacando fogo no terreno"
                ],
                "expressoesPopulares": [
                    "queimada",
                    "fogo no mato",
                    "fumaça de queimada",
                    "desmatamento",
                    "motosserra clandestina"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Incêndio de grandes proporções atingindo casas",
                        "setorConcorrente": "Defesa Civil",
                        "criterioDesempate": "Incêndios com risco estrutural mobilizam Corpo de Bombeiros e Defesa Civil."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "queimad",
                        "variacoes": [
                            "queimada",
                            "queimadas",
                            "queima"
                        ]
                    },
                    {
                        "radical": "desmatam",
                        "variacoes": [
                            "desmatamento",
                            "desmatando",
                            "desmate"
                        ]
                    },
                    {
                        "radical": "fogo",
                        "variacoes": [
                            "fogo",
                            "fumaca",
                            "fumaça"
                        ]
                    }
                ]
            },
            {
                "id": "ma_poluicao_fauna",
                "nomeContexto": "Poluição sonora, descarte em rios e proteção à fauna",
                "descricao": "Denúncia de poluição sonora (som alto residencial/comercial), contaminação de córregos/rios e proteção de animais silvestres urbanos.",
                "atribuicaoMunicipal": "Controle da poluição ambiental e fiscalização do bem-estar animal e recursos hídricos.",
                "exemplosProblemas": [
                    "Poluição sonora extrema com barulho de som automotivo em via pública",
                    "Esgoto clandestino ou químicos sendo jogados no córrego da cidade",
                    "Animal silvestre ferido precisando de resgate (tucano, gambá, macaco)",
                    "Denúncia de maus-tratos a animais"
                ],
                "relatosCurtos": [
                    "Denúncia de som alto.",
                    "Poluição sonora no bairro.",
                    "Sujeira no rio municipal.",
                    "Animal silvestre ferido.",
                    "Maus tratos a animais."
                ],
                "relatosDescritivos": [
                    "O bar na esquina liga caixa de som na calçada com volume ensurdecedor de madrugada, desrespeitando o limite de decibéis.",
                    "Uma oficina mecânica está despejando óleo usado direto no córrego que passa atrás do bairro poluindo toda a água.",
                    "Tem um macaco-prego ferido com a pata quebrada em cima do muro precisando de resgate ambiental."
                ],
                "variacoesLinguagem": [
                    "barulho insuportavel de som",
                    "poluicao do corrego",
                    "resgate de bicho silvestre",
                    "som automotivo na rua"
                ],
                "expressoesPopulares": [
                    "poluição sonora",
                    "som alto",
                    "perturbação ambiental",
                    "córrego poluído",
                    "animal silvestre"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Briga de vizinhos por causa de música alta na madrugada",
                        "setorConcorrente": "Segurança Pública",
                        "criterioDesempate": "Flagrante de desacato e ordem pública cabe à Guarda Municipal/Polícia Militar."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "poluic",
                        "variacoes": [
                            "poluicao",
                            "poluição",
                            "poluindo"
                        ]
                    },
                    {
                        "radical": "som alt",
                        "variacoes": [
                            "som alto",
                            "poluicao sonora",
                            "poluição sonora",
                            "barulho de som"
                        ]
                    },
                    {
                        "radical": "correg",
                        "variacoes": [
                            "corrego",
                            "córrego",
                            "rio",
                            "riacho"
                        ]
                    },
                    {
                        "radical": "animal",
                        "variacoes": [
                            "animal silvestre",
                            "animais silvestres",
                            "bicho"
                        ]
                    }
                ]
            }
        ]
    },
    {
        "id": "saude",
        "setor": "Saúde",
        "subcategorias": [
            {
                "id": "sau_dengue_zoonoses",
                "nomeContexto": "Controle de zoonoses, combate à dengue, zika e mosquitos",
                "descricao": "Denúncias de focos de reprodução do mosquito Aedes aegypti, água parada em pneus, caixas d água destampadas, pernilongos e larvas.",
                "atribuicaoMunicipal": "Vigilância ambiental em saúde, combate vetorial à dengue e controle de zoonoses.",
                "exemplosProblemas": [
                    "Foco de mosquito da dengue em terreno abandonado com pneus",
                    "Muitos pernilongos e mosquitos picando no bairro",
                    "Piscina abandonada cheia de larvas de mosquito",
                    "Denúncia de possível criadouro de dengue"
                ],
                "relatosCurtos": [
                    "Muito mosquito aqui.",
                    "Foco de dengue.",
                    "Tem muitos mosquitos da dengue no bairro.",
                    "Pneus acumulando água e mosquitos.",
                    "Água parada com larvas.",
                    "Criadouro de mosquito da dengue."
                ],
                "relatosDescritivos": [
                    "Tem um terreno baldio com dezenas de pneus velhos acumulando água da chuva, com forte proliferação de mosquitos da dengue.",
                    "Não conseguimos ficar dentro de casa de tantos mosquitos e pernilongos, precisamos urgente que a prefeitura passe o carro do fumacê."
                ],
                "variacoesLinguagem": [
                    "infestacao de mosquito da dengue",
                    "pernilongo demais no bairro",
                    "criadouro do aedes",
                    "denunciar foco de dengue",
                    "agua parada dando bicho"
                ],
                "expressoesPopulares": [
                    "dengue",
                    "mosquito da dengue",
                    "foco de dengue",
                    "muito mosquito",
                    "água parada",
                    "fumacê"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Terreno abandonado com muito mato e entulho sem água parada explícita",
                        "setorConcorrente": "Limpeza Urbana",
                        "criterioDesempate": "Se o pedido for de capina/limpeza geral, Limpeza Urbana; se for foco biológico de doença, Saúde."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "dengu",
                        "variacoes": [
                            "dengue"
                        ]
                    },
                    {
                        "radical": "mosquit",
                        "variacoes": [
                            "mosquito",
                            "mosquitos",
                            "pernilongo",
                            "pernilongos",
                            "aedes"
                        ]
                    },
                    {
                        "radical": "agua parad",
                        "variacoes": [
                            "agua parada",
                            "água parada"
                        ]
                    },
                    {
                        "radical": "foco",
                        "variacoes": [
                            "foco de dengue",
                            "criadouro",
                            "larvas"
                        ]
                    }
                ]
            },
            {
                "id": "sau_pragas_urbanas",
                "nomeContexto": "Pragas urbanas, ratos e escorpiões",
                "descricao": "Infestações de roedores (ratos), escorpiões, pombos ou caramujos em logradouros ou imóveis públicos gerando risco sanitário à população.",
                "atribuicaoMunicipal": "Desratização, controle de escorpiões e vigilância em saúde ambiental.",
                "exemplosProblemas": [
                    "Infestação de ratos saindo da tubulação da rua",
                    "Aparecimento frequente de escorpiões amarelos nas casas",
                    "Proliferação de caramujos africanos após chuvas"
                ],
                "relatosCurtos": [
                    "Muitos ratos na rua.",
                    "Infestação de escorpiões.",
                    "Ratos e escorpiões no bairro.",
                    "Praga de ratos saindo da sarjeta."
                ],
                "relatosDescritivos": [
                    "Tem lixo acumulado favorecendo a proliferação de ratos gigantes que estão entrando nas casas dos moradores à noite.",
                    "Encontramos três escorpiões amarelos dentro de casa esta semana vindos de entulhos na calçada, risco para as crianças."
                ],
                "variacoesLinguagem": [
                    "rua cheia de ratos",
                    "aparecendo muito escorpiao",
                    "infestacao de rato de esgoto",
                    "praga de escorpioes"
                ],
                "expressoesPopulares": [
                    "ratos",
                    "escorpiões",
                    "ratazana",
                    "escorpião amarelo",
                    "praga urbana"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Entulho na calçada onde os ratos estão morando",
                        "setorConcorrente": "Limpeza Urbana",
                        "criterioDesempate": "Retirada do lixo/entulho cabe à Limpeza; desratização cabe à Saúde."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "rat",
                        "variacoes": [
                            "rato",
                            "ratos",
                            "ratazana",
                            "ratazanas"
                        ]
                    },
                    {
                        "radical": "escorp",
                        "variacoes": [
                            "escorpiao",
                            "escorpião",
                            "escorpioes",
                            "escorpiões"
                        ]
                    }
                ]
            },
            {
                "id": "sau_atendimento_postos_remedios",
                "nomeContexto": "Postos de saúde (UBS/UPA), médicos e medicamentos",
                "descricao": "Funcionamento de postos de saúde, unidades básicas (UBS), UPAs, marcação de consultas, vacinação e falta de medicamentos essenciais.",
                "atribuicaoMunicipal": "Atenção primária à saúde, dispensação de remédios e gestão da rede pública municipal de saúde.",
                "exemplosProblemas": [
                    "Falta de médicos clínicos gerais na UBS do bairro",
                    "Remédios de pressão e diabetes em falta na farmácia municipal",
                    "Fila interminável para atendimento médico na UPA",
                    "Falta de vacinas básicas no posto de saúde"
                ],
                "relatosCurtos": [
                    "Falta de médico no posto.",
                    "Remédio em falta na farmácia.",
                    "Fila enorme na UPA.",
                    "Posto de saúde sem vacina.",
                    "Sem atendimento na UBS."
                ],
                "relatosDescritivos": [
                    "Fui à UBS do bairro pegar medicamento de hipertensão da minha mãe e fui informado que está em falta há dois meses.",
                    "O posto de saúde da comunidade está sem médico há mais de uma semana e os pacientes não conseguem consulta."
                ],
                "variacoesLinguagem": [
                    "falta de remedio no posto",
                    "sem medico no postinho",
                    "demora na upa",
                    "farmacia popular sem medicamento"
                ],
                "expressoesPopulares": [
                    "posto de saúde",
                    "postinho",
                    "ubs",
                    "upa",
                    "falta de médico",
                    "remédio em falta"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Prédio da UBS com rachadura na parede",
                        "setorConcorrente": "Infraestrutura",
                        "criterioDesempate": "Obras prediais cabem à Infraestrutura; operação do serviço médico à Saúde."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "medic",
                        "variacoes": [
                            "medico",
                            "médico",
                            "medicos",
                            "médicos"
                        ]
                    },
                    {
                        "radical": "remedi",
                        "variacoes": [
                            "remedio",
                            "remédio",
                            "remedios",
                            "remédios",
                            "medicamento",
                            "medicamentos"
                        ]
                    },
                    {
                        "radical": "post de saud",
                        "variacoes": [
                            "posto de saude",
                            "posto de saúde",
                            "postinho",
                            "ubs",
                            "upa"
                        ]
                    },
                    {
                        "radical": "vacin",
                        "variacoes": [
                            "vacina",
                            "vacinas",
                            "vacinacao",
                            "vacinação"
                        ]
                    }
                ]
            }
        ]
    },
    {
        "id": "educacao",
        "setor": "Educação",
        "subcategorias": [
            {
                "id": "edu_creches_escolas_vagas",
                "nomeContexto": "Vagas em creches e escolas municipais",
                "descricao": "Fila de espera para matrícula escolar infantil, falta de vagas em creches municipais e solicitações de transferência escolar.",
                "atribuicaoMunicipal": "Gestão da oferta de vagas na educação infantil e ensino fundamental da rede municipal.",
                "exemplosProblemas": [
                    "Mãe sem conseguir vaga de creche para o filho de 2 anos",
                    "Fila de espera gigantesca para matrícula na escola do bairro",
                    "Falta de vagas para o primeiro ano do ensino fundamental"
                ],
                "relatosCurtos": [
                    "Falta de vaga em creche.",
                    "Fila de espera na escola.",
                    "Matrícula escolar negada.",
                    "Sem vaga para criança na creche."
                ],
                "relatosDescritivos": [
                    "Estou há seis meses aguardando na fila de espera da creche municipal e não consigo vaga para poder trabalhar.",
                    "A escola municipal do bairro se recusou a matricular meu filho alegando superlotação e falta de salas."
                ],
                "variacoesLinguagem": [
                    "preciso de vaga na creche",
                    "sem vaga pra crianca estudar",
                    "fila da creche municipal",
                    "matricula de aluno na escola"
                ],
                "expressoesPopulares": [
                    "vaga em creche",
                    "creche municipal",
                    "matrícula escolar",
                    "fila da creche",
                    "escola do bairro"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Falta de ônibus escolar para levar os alunos do sítio",
                        "setorConcorrente": "Transporte Público",
                        "criterioDesempate": "Operação de transporte coletivo/escolar envolve Transporte Público e Educação."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "crech",
                        "variacoes": [
                            "creche",
                            "creches"
                        ]
                    },
                    {
                        "radical": "escol",
                        "variacoes": [
                            "escola",
                            "escolas",
                            "escolar"
                        ]
                    },
                    {
                        "radical": "vag",
                        "variacoes": [
                            "vaga",
                            "vagas"
                        ]
                    },
                    {
                        "radical": "matricul",
                        "variacoes": [
                            "matricula",
                            "matrícula",
                            "matriculas"
                        ]
                    }
                ]
            },
            {
                "id": "edu_merenda_professores",
                "nomeContexto": "Merenda escolar, professores e funcionamento das aulas",
                "descricao": "Qualidade ou falta de merenda para as crianças, ausência de professores em salas de aula e falta de monitores escolares.",
                "atribuicaoMunicipal": "Fornecimento de merenda nutritiva e alocação do corpo docente da rede municipal.",
                "exemplosProblemas": [
                    "Alunos sendo dispensados mais cedo por falta de merenda",
                    "Turma do terceiro ano sem professor de matemática há três semanas",
                    "Falta de auxiliar ou monitor para criança com deficiência na escola"
                ],
                "relatosCurtos": [
                    "Falta de merenda na escola.",
                    "Alunos sem professor.",
                    "Falta professor na sala de aula.",
                    "Merenda de péssima qualidade.",
                    "Sem monitor escolar."
                ],
                "relatosDescritivos": [
                    "As crianças da creche estão comendo apenas bolacha seca porque os alimentos da merenda não foram entregues esta semana.",
                    "A turma do meu filho está sem professor titular há quase um mês e os alunos ficam sem aula ou soltos no pátio."
                ],
                "variacoesLinguagem": [
                    "comida da escola ruim",
                    "falta de comida pros alunos",
                    "sala sem professor",
                    "professor faltoso na escola"
                ],
                "expressoesPopulares": [
                    "merenda escolar",
                    "comida da escola",
                    "falta de professor",
                    "tia da merenda",
                    "sala de aula"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Reforma do telhado da escola que está vazando",
                        "setorConcorrente": "Infraestrutura",
                        "criterioDesempate": "Obras e reformas prediais da escola são executadas pela Infraestrutura/Obras."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "merend",
                        "variacoes": [
                            "merenda",
                            "merendas"
                        ]
                    },
                    {
                        "radical": "professor",
                        "variacoes": [
                            "professor",
                            "professora",
                            "professores",
                            "professoras"
                        ]
                    },
                    {
                        "radical": "alun",
                        "variacoes": [
                            "aluno",
                            "aluna",
                            "alunos",
                            "alunas"
                        ]
                    }
                ]
            }
        ]
    },
    {
        "id": "seguranca_publica",
        "setor": "Segurança Pública",
        "subcategorias": [
            {
                "id": "seg_guarda_patrulhamento",
                "nomeContexto": "Guarda Civil Municipal e patrulhamento comunitário",
                "descricao": "Solicitação de ronda preventiva da GCM, viaturas em praças e escolas, prevenção à violência e ordem pública.",
                "atribuicaoMunicipal": "Policiamento preventivo municipal e proteção da comunidade escolar e patrimônio público.",
                "exemplosProblemas": [
                    "Necessidade de ronda da Guarda Municipal na saída das escolas",
                    "Praça pública tomada por consumo de entorpecentes gerando medo",
                    "Falta de policiamento preventivo no centro comercial"
                ],
                "relatosCurtos": [
                    "Ronda da Guarda Municipal.",
                    "Falta policiamento na praça.",
                    "Patrulhamento preventivo no bairro.",
                    "Viatura da guarda na escola.",
                    "Insegurança no bairro."
                ],
                "relatosDescritivos": [
                    "Precisamos com urgência de patrulhamento da Guarda Civil Municipal no horário de entrada e saída dos alunos para coibir brigas e roubos.",
                    "A praça principal do bairro está abandonada e perigosa à noite, precisamos de presença constante de viatura da GCM."
                ],
                "variacoesLinguagem": [
                    "pedir ronda da guarda",
                    "guarda municipal na pracinha",
                    "falta de seguranca no bairro",
                    "patrulha da gcm"
                ],
                "expressoesPopulares": [
                    "guarda municipal",
                    "gcm",
                    "ronda",
                    "patrulhamento",
                    "viatura",
                    "insegurança"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Assalto à mão armada em andamento com criminosos armados",
                        "setorConcorrente": "Segurança Pública",
                        "criterioDesempate": "Crimes violentos emergenciais são competência prioritária da Polícia Militar (190)."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "guard",
                        "variacoes": [
                            "guarda",
                            "guarda municipal",
                            "gcm"
                        ]
                    },
                    {
                        "radical": "patrulh",
                        "variacoes": [
                            "patrulhamento",
                            "patrulha"
                        ]
                    },
                    {
                        "radical": "rond",
                        "variacoes": [
                            "ronda",
                            "rondas"
                        ]
                    },
                    {
                        "radical": "inseguranc",
                        "variacoes": [
                            "inseguranca",
                            "insegurança",
                            "perigoso"
                        ]
                    }
                ]
            },
            {
                "id": "seg_vandalismo_cameras",
                "nomeContexto": "Vandalismo, pichação e câmeras de videomonitoramento",
                "descricao": "Depredação de bens públicos municipais, pichações em prédios públicos e manutenção de câmeras do sistema de vigilância municipal.",
                "atribuicaoMunicipal": "Vigilância patrimonial e operação de câmeras de monitoramento urbano.",
                "exemplosProblemas": [
                    "Pichação e vandalismo em monumento da praça municipal",
                    "Câmera do sistema municipal de videomonitoramento quebrada",
                    "Vidros de posto de saúde quebrados por vândalos"
                ],
                "relatosCurtos": [
                    "Pichação em prédio público.",
                    "Vandalismo na praça.",
                    "Câmera de segurança quebrada.",
                    "Monumento pichado."
                ],
                "relatosDescritivos": [
                    "Vândalos invadiram a praça durante a madrugada, picharam os monumentos e arrancaram as câmeras de videomonitoramento da prefeitura.",
                    "O prédio do centro comunitário foi alvo de pichação e destruição das janelas."
                ],
                "variacoesLinguagem": [
                    "predio publico pichado",
                    "cameras da cidade quebradas",
                    "destruicao de patrimonio publico"
                ],
                "expressoesPopulares": [
                    "vandalismo",
                    "pichação",
                    "depredação",
                    "câmera da prefeitura",
                    "bens públicos"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Pichação em muro particular de moradia",
                        "setorConcorrente": "Habitação",
                        "criterioDesempate": "Proteção patrimonial municipal atua sobre bens do domínio público."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "vandalism",
                        "variacoes": [
                            "vandalismo",
                            "depredacao",
                            "depredação",
                            "vandalos",
                            "vândalos"
                        ]
                    },
                    {
                        "radical": "pichac",
                        "variacoes": [
                            "pichacao",
                            "pichação",
                            "pichado",
                            "pichada"
                        ]
                    },
                    {
                        "radical": "camer",
                        "variacoes": [
                            "camera",
                            "câmera",
                            "cameras",
                            "câmeras"
                        ]
                    }
                ]
            }
        ]
    },
    {
        "id": "defesa_civil",
        "setor": "Defesa Civil",
        "subcategorias": [
            {
                "id": "def_deslizamentos_morros",
                "nomeContexto": "Deslizamento de encostas, barreiras e morros",
                "descricao": "Risco iminente ou ocorrência de deslizamentos de terra, instabilidade de taludes, escorregamento de barreiras e morros ameaçando casas.",
                "atribuicaoMunicipal": "Prevenção de desastres naturais, vistoria em áreas de encostas e socorro em deslizamentos.",
                "exemplosProblemas": [
                    "Barranco cedeu atrás da residência após chuva forte",
                    "Trincas no solo de morro indicando movimentação de terra",
                    "Encosta deslizando em direção às casas"
                ],
                "relatosCurtos": [
                    "Risco de deslizamento.",
                    "Barranco cedeu.",
                    "Morro escorregando.",
                    "Encosta deslizando sobre casas.",
                    "Terra desmoronando no morro."
                ],
                "relatosDescritivos": [
                    "Com a chuva torrencial de ontem, o barranco atrás da minha casa começou a ceder e a terra está descendo perto da parede.",
                    "Abriram-se fendas no chão do morro e as famílias estão com medo de desmoronamento a qualquer momento."
                ],
                "variacoesLinguagem": [
                    "barranco caindo",
                    "morro descendo",
                    "deslizamento de terra",
                    "barreira cedeu"
                ],
                "expressoesPopulares": [
                    "deslizamento",
                    "barranco cedeu",
                    "morro descendo",
                    "encosta caindo",
                    "barreira desabou"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Construção definitiva de muro de contenção na via pública",
                        "setorConcorrente": "Infraestrutura",
                        "criterioDesempate": "Vistoria e interdição emergencial são da Defesa Civil; execução da obra civil é da Infraestrutura."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "desliz",
                        "variacoes": [
                            "deslizamento",
                            "deslizamentos",
                            "deslizando"
                        ]
                    },
                    {
                        "radical": "barranc",
                        "variacoes": [
                            "barranco",
                            "barrancos",
                            "barreira"
                        ]
                    },
                    {
                        "radical": "encost",
                        "variacoes": [
                            "encosta",
                            "encostas"
                        ]
                    },
                    {
                        "radical": "desmoron",
                        "variacoes": [
                            "desmoronamento",
                            "desmoronando"
                        ]
                    }
                ]
            },
            {
                "id": "def_desabamento_estrutural",
                "nomeContexto": "Risco de desabamento predial e rachaduras graves",
                "descricao": "Edificações com risco de colapso, rachaduras estruturais severas em paredes e vigas, lajes estalando e risco iminente de desabamento.",
                "atribuicaoMunicipal": "Vistoria técnica de estabilidade estrutural e interdição preventiva de imóveis em perigo.",
                "exemplosProblemas": [
                    "Parede de imóvel com rachadura profunda onde passa a mão",
                    "Laje de residência estalando e cedendo",
                    "Muro alto de divisa ameaçando desabar sobre pedestres"
                ],
                "relatosCurtos": [
                    "Risco de desabamento.",
                    "Casa com rachadura grave.",
                    "Muro ameaçando cair.",
                    "Laje estalando.",
                    "Imóvel prestes a desabar."
                ],
                "relatosDescritivos": [
                    "A casa vizinha está abandonada com rachaduras gigantescas nas paredes estruturais e está inclinando, com perigo iminente de desabamento.",
                    "O muro de arrimo entre os terrenos trincou de ponta a ponta e está prestes a tombar sobre a calçada pública."
                ],
                "variacoesLinguagem": [
                    "casa ameacando cair",
                    "rachadura feia na parede",
                    "muro quase caindo",
                    "perigo de desabar"
                ],
                "expressoesPopulares": [
                    "risco de desabamento",
                    "rachadura grave",
                    "parede rachada",
                    "vai desabar",
                    "muro caindo"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Pequena fissura na pintura sem abalo estrutural",
                        "setorConcorrente": "Habitação",
                        "criterioDesempate": "Defesa Civil só atua quando há risco à integridade física de pessoas."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "desabam",
                        "variacoes": [
                            "desabamento",
                            "desabamentos",
                            "desabar",
                            "desabando"
                        ]
                    },
                    {
                        "radical": "rachadur",
                        "variacoes": [
                            "rachadura",
                            "rachaduras",
                            "trinca",
                            "trincas"
                        ]
                    },
                    {
                        "radical": "colaps",
                        "variacoes": [
                            "colapso",
                            "cedendo"
                        ]
                    }
                ]
            },
            {
                "id": "def_enchentes_alagamentos_graves",
                "nomeContexto": "Inundações graves, enchentes e desastres climáticos",
                "descricao": "Transbordamento severo de rios e córregos ilhando moradores, inundações que invadem casas com perda de bens e desastres por vendaval.",
                "atribuicaoMunicipal": "Atendimento emergencial a desabrigados e operações de socorro em catástrofes climáticas.",
                "exemplosProblemas": [
                    "Rio transbordou e inundou o bairro com famílias ilhadas",
                    "Enchente cobrindo telhados de casas baixas",
                    "Destelhamento geral de casas após vendaval e chuva de granizo"
                ],
                "relatosCurtos": [
                    "Enchente invadindo casas.",
                    "Rio transbordou no bairro.",
                    "Alagamento severo com famílias ilhadas.",
                    "Destelhamento por vendaval.",
                    "Calamidade por chuva."
                ],
                "relatosDescritivos": [
                    "O córrego transbordou com a tromba d água e a enchente já está com mais de um metro dentro das casas, famílias no telhado pedindo socorro.",
                    "O vendaval arrancou telhados de dezenas de residências na comunidade deixando muitas famílias desabrigadas."
                ],
                "variacoesLinguagem": [
                    "rio transbordou tudo",
                    "enchente brava no bairro",
                    "agua cobrindo as casas",
                    "temporal arrancou telhado"
                ],
                "expressoesPopulares": [
                    "enchente",
                    "inundação",
                    "rio transbordou",
                    "família ilhada",
                    "destelhamento"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Água da chuva empossada na rua por bueiro sujo",
                        "setorConcorrente": "Saneamento",
                        "criterioDesempate": "Drenagem urbana corriqueira é de Saneamento/Infraestrutura; calamidade/resgate é da Defesa Civil."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "enchent",
                        "variacoes": [
                            "enchente",
                            "enchentes"
                        ]
                    },
                    {
                        "radical": "inundac",
                        "variacoes": [
                            "inundacao",
                            "inundação",
                            "inundacoes",
                            "inundações"
                        ]
                    },
                    {
                        "radical": "alagament sever",
                        "variacoes": [
                            "alagamento severo",
                            "alagamentos severos",
                            "alagamento grave"
                        ]
                    },
                    {
                        "radical": "transbord",
                        "variacoes": [
                            "transbordou",
                            "transbordamento"
                        ]
                    }
                ]
            }
        ]
    },
    {
        "id": "habitacao",
        "setor": "Habitação",
        "subcategorias": [
            {
                "id": "hab_reurb_escrituras",
                "nomeContexto": "Regularização fundiária urbana (REURB) e escrituras",
                "descricao": "Processos de regularização de loteamentos informais, concessão de títulos de posse, emissão de escrituras e certidões fundiárias.",
                "atribuicaoMunicipal": "Condução da política de regularização fundiária urbana de interesse social (REURB).",
                "exemplosProblemas": [
                    "Moradores de loteamento consolidado buscando escritura pública",
                    "Dúvidas sobre o andamento do título de posse da residência",
                    "Cadastro comunitário para regularização fundiária do bairro"
                ],
                "relatosCurtos": [
                    "Regularização fundiária do lote.",
                    "Como tirar escritura da casa.",
                    "Título de posse do terreno.",
                    "Andamento da REURB no bairro."
                ],
                "relatosDescritivos": [
                    "Moramos há mais de vinte anos nesta comunidade e gostaríamos de saber quando a prefeitura vai entregar as escrituras definitivas pelo programa REURB.",
                    "Preciso dar entrada no pedido de certidão de regularização fundiária do meu lote para conseguir ligar água e luz."
                ],
                "variacoesLinguagem": [
                    "escritura do terreno",
                    "legalizar loteamento",
                    "titulo de posse",
                    "programa de regularizacao fundiaria"
                ],
                "expressoesPopulares": [
                    "regularização fundiária",
                    "escritura",
                    "título de posse",
                    "reurb",
                    "documento da casa"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Cobrança indevida de IPTU sobre lote não regularizado",
                        "setorConcorrente": "Habitação",
                        "criterioDesempate": "Questões tributárias de IPTU pertencem à Fazenda/Finanças municipais."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "regularizac",
                        "variacoes": [
                            "regularizacao",
                            "regularização",
                            "reurb"
                        ]
                    },
                    {
                        "radical": "escritur",
                        "variacoes": [
                            "escritura",
                            "escrituras"
                        ]
                    },
                    {
                        "radical": "titul de poss",
                        "variacoes": [
                            "titulo de posse",
                            "título de posse"
                        ]
                    },
                    {
                        "radical": "loteament",
                        "variacoes": [
                            "loteamento",
                            "loteamentos",
                            "lote"
                        ]
                    }
                ]
            },
            {
                "id": "hab_moradia_social_aluguel",
                "nomeContexto": "Moradia popular, programas habitacionais e aluguel social",
                "descricao": "Inscrição e sorteio de casas populares, programas habitacionais para famílias de baixa renda e concessão de benefício de aluguel social.",
                "atribuicaoMunicipal": "Execução de programas habitacionais de interesse social e gestão do benefício municipal de aluguel social.",
                "exemplosProblemas": [
                    "Inscrição no programa de moradia popular do município",
                    "Família despejada solicitando inclusão no aluguel social",
                    "Consulta à lista de sorteio de conjuntos habitacionais"
                ],
                "relatosCurtos": [
                    "Inscrição para casa própria.",
                    "Pedido de aluguel social.",
                    "Sorteio de casas populares.",
                    "Como se cadastrar na habitação."
                ],
                "relatosDescritivos": [
                    "Minha casa foi interditada pela defesa civil e preciso dar entrada com urgência no benefício de aluguel social da secretaria de habitação.",
                    "Gostaria de saber quando abrirão as inscrições para o sorteio dos novos apartamentos populares construídos pelo município."
                ],
                "variacoesLinguagem": [
                    "cadastro da casa propria",
                    "sorteio de moradia popular",
                    "auxilio aluguel social",
                    "casa popular da prefeitura"
                ],
                "expressoesPopulares": [
                    "moradia popular",
                    "casa popular",
                    "aluguel social",
                    "minha casa",
                    "conjunto habitacional"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Família em extrema miséria precisando de cesta básica imediata",
                        "setorConcorrente": "Assistência Social",
                        "criterioDesempate": "Benefícios socioassistenciais emergenciais são geridos pela Assistência Social (CRAS)."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "moradi",
                        "variacoes": [
                            "moradia",
                            "moradias",
                            "moradia popular"
                        ]
                    },
                    {
                        "radical": "casa popular",
                        "variacoes": [
                            "casa popular",
                            "casas populares"
                        ]
                    },
                    {
                        "radical": "aluguel social",
                        "variacoes": [
                            "aluguel social",
                            "auxilio aluguel"
                        ]
                    }
                ]
            }
        ]
    },
    {
        "id": "transporte_publico",
        "setor": "Transporte Público",
        "subcategorias": [
            {
                "id": "transp_onibus_itinerarios_atrasos",
                "nomeContexto": "Linhas de ônibus, horários, atrasos e itinerários",
                "descricao": "Descumprimento de tabelas horárias de coletivos, atrasos excessivos, intervalos longos entre viagens e alterações não autorizadas de linhas.",
                "atribuicaoMunicipal": "Fiscalização e planejamento da rede de transporte coletivo municipal por ônibus.",
                "exemplosProblemas": [
                    "Ônibus da linha circular atrasando mais de uma hora todos os dias",
                    "Motorista que não cumpre o itinerário e pula ruas",
                    "Falta de horários de ônibus no período noturno"
                ],
                "relatosCurtos": [
                    "Ônibus atrasando muito.",
                    "Demora do ônibus no ponto.",
                    "Linha de ônibus não passa.",
                    "Busão não cumpriu o horário.",
                    "Falta de ônibus no bairro."
                ],
                "relatosDescritivos": [
                    "A linha de ônibus 105 está com atraso de mais de uma hora todas as manhãs, deixando dezenas de trabalhadores parados no ponto.",
                    "O motorista do coletivo mudou o trajeto por conta própria e deixou de passar nas ruas onde as pessoas estavam aguardando."
                ],
                "variacoesLinguagem": [
                    "busao demorando muito",
                    "onibus nao passou no horario",
                    "itinerario do coletivo furado",
                    "falta de onibus na linha"
                ],
                "expressoesPopulares": [
                    "ônibus",
                    "busão",
                    "coletivo",
                    "horário de ônibus",
                    "linha de ônibus",
                    "atraso do ônibus"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Carro particular estacionado em local proibido bloqueando o trânsito",
                        "setorConcorrente": "Mobilidade Urbana",
                        "criterioDesempate": "Fiscalização de veículos particulares é de Mobilidade Urbana."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "onibus",
                        "variacoes": [
                            "onibus",
                            "ônibus",
                            "busao",
                            "busão",
                            "coletivo",
                            "coletivos"
                        ]
                    },
                    {
                        "radical": "itinerari",
                        "variacoes": [
                            "itinerario",
                            "itinerário",
                            "itinerarios"
                        ]
                    },
                    {
                        "radical": "horari de onib",
                        "variacoes": [
                            "horario de onibus",
                            "horário de ônibus",
                            "tabela de horario"
                        ]
                    },
                    {
                        "radical": "atras",
                        "variacoes": [
                            "atraso",
                            "atrasando",
                            "demora do onibus"
                        ]
                    }
                ]
            },
            {
                "id": "transp_pontos_terminais",
                "nomeContexto": "Pontos de ônibus, abrigos e terminais rodoviários",
                "descricao": "Manutenção de abrigos de pontos de ônibus, coberturas danificadas, falta de bancos, sujeira em terminais e falta de sinalização de paradas.",
                "atribuicaoMunicipal": "Conservação e instalação de mobiliário urbano de apoio ao transporte coletivo (abrigos e terminais).",
                "exemplosProblemas": [
                    "Ponto de ônibus sem cobertura deixando passageiros na chuva",
                    "Banco do abrigo de ônibus arrancado ou quebrado",
                    "Placa de ponto de parada caída"
                ],
                "relatosCurtos": [
                    "Ponto de ônibus quebrado.",
                    "Abrigo de ônibus sem teto.",
                    "Banco quebrado no ponto.",
                    "Falta cobertura no ponto de ônibus.",
                    "Ponto de ônibus sem banco."
                ],
                "relatosDescritivos": [
                    "O ponto de ônibus principal da avenida está totalmente destruído, sem teto e sem banco, os idosos ficam em pé na chuva aguardando condução.",
                    "O abrigo metálico do ponto foi atingido por um caminhão e está com a estrutura retorcida oferecendo perigo."
                ],
                "variacoesLinguagem": [
                    "ponto de busao sem teto",
                    "abrigo do onibus destruido",
                    "cobertura do ponto quebrada",
                    "parada de onibus abandonada"
                ],
                "expressoesPopulares": [
                    "ponto de ônibus",
                    "abrigo de ônibus",
                    "parada de ônibus",
                    "terminal de ônibus"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Lixeira do ponto de ônibus transbordando lixo",
                        "setorConcorrente": "Limpeza Urbana",
                        "criterioDesempate": "Limpeza física de lixeira é de Limpeza Urbana; manutenção física do abrigo é de Transporte Público."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "ponto de onib",
                        "variacoes": [
                            "ponto de onibus",
                            "ponto de ônibus",
                            "parada de onibus"
                        ]
                    },
                    {
                        "radical": "abrig",
                        "variacoes": [
                            "abrigo",
                            "abrigos"
                        ]
                    },
                    {
                        "radical": "terminal",
                        "variacoes": [
                            "terminal",
                            "terminais"
                        ]
                    }
                ]
            },
            {
                "id": "transp_superlotacao_tarifas",
                "nomeContexto": "Superlotação, estado dos veículos e tarifas",
                "descricao": "Ônibus superlotados em horário de pico, veículos quebrados e sem manutenção, ar-condicionado sem funcionar e regras de passe escolar.",
                "atribuicaoMunicipal": "Fiscalização das frotas de concessionárias de transporte e gestão dos benefícios tarifários.",
                "exemplosProblemas": [
                    "Ônibus operando com superlotação perigosa passageiros na porta",
                    "Coletivo sem ar-condicionado quebrado em dia de calor excessivo",
                    "Problemas na emissão ou recarga do passe livre estudantil"
                ],
                "relatosCurtos": [
                    "Ônibus superlotado.",
                    "Veículo sucateado da linha.",
                    "Ônibus sem ar-condicionado.",
                    "Passe escolar travado."
                ],
                "relatosDescritivos": [
                    "Os ônibus da linha estão rodando em estado deplorável, com bancos quebrados, portas que não fecham direito e superlotação diária.",
                    "Fui solicitar o passe livre escolar para meu filho e o sistema da secretaria de transporte está fora do ar."
                ],
                "variacoesLinguagem": [
                    "onibus lotado demais",
                    "onibus caindo aos pedacos",
                    "cartao de passe de estudante",
                    "tarifa de onibus"
                ],
                "expressoesPopulares": [
                    "superlotação",
                    "ônibus lotado",
                    "ônibus sucateado",
                    "passe escolar",
                    "tarifa"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Motorista de ônibus dirigindo em excesso de velocidade na via",
                        "setorConcorrente": "Mobilidade Urbana",
                        "criterioDesempate": "Infração de trânsito é fiscalizada por Mobilidade Urbana; conduta contratual do operador é por Transporte Público."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "superlotac",
                        "variacoes": [
                            "superlotacao",
                            "superlotação",
                            "lotado",
                            "cheio"
                        ]
                    },
                    {
                        "radical": "passe",
                        "variacoes": [
                            "passe livre",
                            "passe escolar",
                            "tarifa",
                            "bilhete unico"
                        ]
                    }
                ]
            }
        ]
    },
    {
        "id": "cultura_turismo",
        "setor": "Cultura e Turismo",
        "subcategorias": [
            {
                "id": "cult_equipamentos_patrimonio",
                "nomeContexto": "Equipamentos culturais, museus, teatros e bibliotecas",
                "descricao": "Conservação e funcionamento de museus municipais, centros culturais, teatros públicos, bibliotecas e preservação do patrimônio histórico tombado.",
                "atribuicaoMunicipal": "Gestão, preservação e difusão do patrimônio histórico, artístico e cultural municipal.",
                "exemplosProblemas": [
                    "Biblioteca pública municipal com acervo danificado ou fechada",
                    "Museu histórico necessitando de manutenção em suas instalações",
                    "Casarão histórico tombado com infiltrações"
                ],
                "relatosCurtos": [
                    "Centro cultural fechado.",
                    "Biblioteca municipal precisando de reforma.",
                    "Manutenção do teatro da cidade.",
                    "Preservação do patrimônio histórico."
                ],
                "relatosDescritivos": [
                    "A biblioteca municipal do centro está com goteiras em cima da sala de leitura e vários livros raros estão sendo molhados.",
                    "O museu da cidade está fechado há três meses sem nenhuma justificativa para os turistas e cidadãos."
                ],
                "variacoesLinguagem": [
                    "teatro municipal mal cuidado",
                    "patrimonio historico abandonado",
                    "centro de cultura fechado"
                ],
                "expressoesPopulares": [
                    "museu",
                    "teatro municipal",
                    "biblioteca pública",
                    "centro cultural",
                    "patrimônio histórico"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Pichação em fachada de museu público",
                        "setorConcorrente": "Segurança Pública",
                        "criterioDesempate": "Ato de vandalismo envolve Segurança Pública; restauração cultural cabe à Cultura."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "museu",
                        "variacoes": [
                            "museu",
                            "museus"
                        ]
                    },
                    {
                        "radical": "teatr",
                        "variacoes": [
                            "teatro",
                            "teatros"
                        ]
                    },
                    {
                        "radical": "bibliotec",
                        "variacoes": [
                            "biblioteca",
                            "bibliotecas"
                        ]
                    },
                    {
                        "radical": "patrimonio historic",
                        "variacoes": [
                            "patrimonio historico",
                            "patrimônio histórico"
                        ]
                    }
                ]
            },
            {
                "id": "cult_eventos_feiras",
                "nomeContexto": "Eventos culturais, feiras populares e turismo local",
                "descricao": "Organização e fomento de eventos tradicionais, festas populares (carnaval, festa junina), feiras de artesanato e pontos de interesse turístico.",
                "atribuicaoMunicipal": "Promoção do turismo, fomento artístico e realização de eventos do calendário cívico e folclórico oficial.",
                "exemplosProblemas": [
                    "Falta de apoio para feira tradicional de artesanato municipal",
                    "Dúvidas sobre o calendário oficial do carnaval de rua e blocos",
                    "Sinalização de pontos turísticos da cidade danificada"
                ],
                "relatosCurtos": [
                    "Apoio à feira de artesanato.",
                    "Informações sobre carnaval de rua.",
                    "Festa popular da cidade.",
                    "Sinalização turística quebrada."
                ],
                "relatosDescritivos": [
                    "Os artesãos locais precisam de autorização e estrutura de barracas da prefeitura para realizar a tradicional feira de artesanato na praça.",
                    "As placas de sinalização turística que indicam as cachoeiras e o mirante da cidade estão apagadas ou quebradas."
                ],
                "variacoesLinguagem": [
                    "evento cultural no bairro",
                    "feira de artesanato municipal",
                    "informacao sobre pontos turisticos"
                ],
                "expressoesPopulares": [
                    "feira de artesanato",
                    "carnaval",
                    "festa junina",
                    "evento cultural",
                    "ponto turístico"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Som excessivamente alto em festa de rua incomodando a vizinhança",
                        "setorConcorrente": "Meio Ambiente",
                        "criterioDesempate": "Fiscalização de ruído sonoro nocivo é de Meio Ambiente/Posturas."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "artesanat",
                        "variacoes": [
                            "artesanato",
                            "artesão",
                            "artesao"
                        ]
                    },
                    {
                        "radical": "carnaval",
                        "variacoes": [
                            "carnaval",
                            "carnavais"
                        ]
                    },
                    {
                        "radical": "turism",
                        "variacoes": [
                            "turismo",
                            "turístico",
                            "turistico"
                        ]
                    },
                    {
                        "radical": "evento cultural",
                        "variacoes": [
                            "evento cultural",
                            "eventos culturais",
                            "festa popular"
                        ]
                    }
                ]
            }
        ]
    },
    {
        "id": "esporte_lazer",
        "setor": "Esporte e Lazer",
        "subcategorias": [
            {
                "id": "esp_quadras_ginasios",
                "nomeContexto": "Quadras poliesportivas e ginásios municipais",
                "descricao": "Manutenção de pisos de quadras comunitárias de esportes, conserto de alambrados rasgados, tabelas de basquete, traves e ginásios públicos.",
                "atribuicaoMunicipal": "Gestão, agendamento e conservação de centros esportivos, ginásios e quadras poliesportivas dos bairros.",
                "exemplosProblemas": [
                    "Alambrado da quadra poliesportiva rasgado com pontas de ferro",
                    "Piso da quadra de esportes com rachaduras e buracos",
                    "Tabela de basquete ou trave de futsal quebradas"
                ],
                "relatosCurtos": [
                    "Quadra poliesportiva quebrada.",
                    "Alambrado da quadra rasgado.",
                    "Trave de futebol quebrada.",
                    "Ginásio de esportes abandonado.",
                    "Piso da quadra destruído."
                ],
                "relatosDescritivos": [
                    "A quadra comunitária do bairro está com o alambrado de arame todo rasgado e com buracos no piso, os jovens não conseguem praticar esportes com segurança.",
                    "O ginásio de esportes municipal está com as traves enferrujadas e a rede arrancada, necessitando de reforma geral."
                ],
                "variacoesLinguagem": [
                    "quadrinha de futebol estragada",
                    "alambrado da quadra quebrado",
                    "trave do gol quebrada",
                    "reforma da quadra poliesportiva"
                ],
                "expressoesPopulares": [
                    "quadra poliesportiva",
                    "quadrinha",
                    "ginásio de esportes",
                    "alambrado",
                    "trave de futebol"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Refletores de iluminação da quadra de esportes apagados",
                        "setorConcorrente": "Iluminação Pública",
                        "criterioDesempate": "Manutenção do sistema elétrico/lâmpadas é executada pela Iluminação Pública."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "quadr",
                        "variacoes": [
                            "quadra",
                            "quadras",
                            "quadrinha"
                        ]
                    },
                    {
                        "radical": "ginasio",
                        "variacoes": [
                            "ginasio",
                            "ginásio",
                            "ginasios"
                        ]
                    },
                    {
                        "radical": "alambrad",
                        "variacoes": [
                            "alambrado",
                            "alambrados"
                        ]
                    },
                    {
                        "radical": "trav",
                        "variacoes": [
                            "trave",
                            "traves"
                        ]
                    },
                    {
                        "radical": "esport",
                        "variacoes": [
                            "esporte",
                            "esportes",
                            "esportivo"
                        ]
                    }
                ]
            },
            {
                "id": "esp_playgrounds_academias",
                "nomeContexto": "Playgrounds, parquinhos infantis e academias ao ar livre",
                "descricao": "Reparo de brinquedos quebrados em parquinhos de praças (balanços, gangorras, escorregadores) e conservação de aparelhos de academia ao ar livre.",
                "atribuicaoMunicipal": "Instalação e manutenção de equipamentos de recreação infantil e aparelhos de ginástica para idosos em praças.",
                "exemplosProblemas": [
                    "Balanço de parquinho com corrente arrebentada oferecendo risco",
                    "Escorregador de ferro com pontas enferrujadas cortantes",
                    "Aparelho de ginástica da academia ao ar livre quebrado"
                ],
                "relatosCurtos": [
                    "Brinquedo de parquinho quebrado.",
                    "Balanço do parquinho estragado.",
                    "Academia ao ar livre quebrada.",
                    "Playground infantil perigoso.",
                    "Parquinho da praça quebrado."
                ],
                "relatosDescritivos": [
                    "O parquinho infantil da praça está com os brinquedos todos enferrujados e o balanço arrebentado, uma criança quase se machucou.",
                    "Os aparelhos da academia ao ar livre da terceira idade estão soltos da base e com as roldanas travadas."
                ],
                "variacoesLinguagem": [
                    "brinquedos da pracinha quebrados",
                    "aparelho de ginastica da praca quebrado",
                    "balanco quebrado",
                    "escorregador perigoso"
                ],
                "expressoesPopulares": [
                    "playground",
                    "parquinho infantil",
                    "balanço",
                    "escorregador",
                    "academia ao ar livre",
                    "brinquedo de praça"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Mato alto e lixo ao redor dos brinquedos do parquinho",
                        "setorConcorrente": "Limpeza Urbana",
                        "criterioDesempate": "Roçagem e capina são de Limpeza Urbana; conserto físico do brinquedo é de Esporte e Lazer."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "playground",
                        "variacoes": [
                            "playground",
                            "playgrounds"
                        ]
                    },
                    {
                        "radical": "parquinh",
                        "variacoes": [
                            "parquinho",
                            "parquinhos"
                        ]
                    },
                    {
                        "radical": "brinqued",
                        "variacoes": [
                            "brinquedo",
                            "brinquedos"
                        ]
                    },
                    {
                        "radical": "balanc",
                        "variacoes": [
                            "balanco",
                            "balanço",
                            "balancos",
                            "balanços"
                        ]
                    },
                    {
                        "radical": "academia ao ar livr",
                        "variacoes": [
                            "academia ao ar livre",
                            "aparelho de ginastica",
                            "aparelho da praca"
                        ]
                    }
                ]
            }
        ]
    },
    {
        "id": "assistencia_social",
        "setor": "Assistência Social",
        "subcategorias": [
            {
                "id": "soc_cras_cadunico_beneficios",
                "nomeContexto": "CRAS, CREAS, Cadastro Único e benefícios de renda",
                "descricao": "Atendimento social a famílias em situação de vulnerabilidade, inscrição e atualização no CadÚnico, Bolsa Família e orientação social.",
                "atribuicaoMunicipal": "Proteção social básica e especial às famílias vulneráveis do município.",
                "exemplosProblemas": [
                    "Dificuldade para agendamento de atualização do Cadastro Único no CRAS",
                    "Família sem renda buscando orientação sobre benefícios sociais",
                    "Atendimento psicológico e social para família em vulnerabilidade"
                ],
                "relatosCurtos": [
                    "Atualização do CadÚnico.",
                    "Atendimento no CRAS.",
                    "Informação sobre Bolsa Família.",
                    "Ajuda para família em vulnerabilidade.",
                    "Cadastro Único desatualizado."
                ],
                "relatosDescritivos": [
                    "Preciso atualizar meu Cadastro Único com urgência para não perder o Bolsa Família e não consigo vaga de agendamento no CRAS do bairro.",
                    "Uma família com quatro crianças pequenas está vivendo sem nenhuma renda e precisa de atendimento com assistente social."
                ],
                "variacoesLinguagem": [
                    "agendamento no cras",
                    "atualizar cadunico",
                    "ajuda social da prefeitura",
                    "beneficio bolsa familia"
                ],
                "expressoesPopulares": [
                    "cras",
                    "creas",
                    "cadúnico",
                    "cadunico",
                    "bolsa família",
                    "assistência social"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Maus-tratos ou trabalho infantil envolvendo menores",
                        "setorConcorrente": "Educação",
                        "criterioDesempate": "Violação de direitos da criança aciona prioritariamente Conselho Tutelar e CREAS."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "cras",
                        "variacoes": [
                            "cras",
                            "creas"
                        ]
                    },
                    {
                        "radical": "cadunic",
                        "variacoes": [
                            "cadunico",
                            "cadúnico",
                            "cadastro unico",
                            "cadastro único"
                        ]
                    },
                    {
                        "radical": "bolsa famili",
                        "variacoes": [
                            "bolsa familia",
                            "bolsa família"
                        ]
                    },
                    {
                        "radical": "vulnerabil",
                        "variacoes": [
                            "vulnerabilidade",
                            "vulneravel",
                            "vulnerável"
                        ]
                    }
                ]
            },
            {
                "id": "soc_populacao_rua_cestas",
                "nomeContexto": "População em situação de rua, albergues e auxílio emergencial",
                "descricao": "Abordagem social e acolhimento em albergues para pessoas em situação de rua, auxílio emergencial de cestas básicas para pessoas desamparadas.",
                "atribuicaoMunicipal": "Acolhimento institucional, centro POP, abordagem social de rua e segurança alimentar emergencial.",
                "exemplosProblemas": [
                    "Pessoa idosa dormindo no chão da calçada passando frio",
                    "Família desabrigada necessitando de cesta básica emergencial",
                    "Solicitação de vaga em albergue municipal para morador de rua"
                ],
                "relatosCurtos": [
                    "Morador de rua passando frio.",
                    "Cesta básica emergencial.",
                    "Abordagem social na praça.",
                    "Albergue para pessoa em situação de rua.",
                    "Família passando fome."
                ],
                "relatosDescritivos": [
                    "Tem uma pessoa em situação de rua muito debilitada dormindo ao relento na chuva na calçada da rua, precisa de equipe de assistência e albergue.",
                    "Uma família do bairro perdeu tudo com o temporal e está sem ter o que comer, solicitando com urgência uma cesta básica de mantimentos."
                ],
                "variacoesLinguagem": [
                    "pessoa de rua precisando de ajuda",
                    "ajuda de comida cesta basica",
                    "morador de rua dormindo na praca",
                    "albergue municipal para sem teto"
                ],
                "expressoesPopulares": [
                    "morador de rua",
                    "situação de rua",
                    "albergue municipal",
                    "cesta básica",
                    "desamparado",
                    "passando fome"
                ],
                "situacoesLimitrofes": [
                    {
                        "descricao": "Morador de rua alcoolizado praticando agressões na calçada",
                        "setorConcorrente": "Segurança Pública",
                        "criterioDesempate": "Crimes ou ameaça física direta exigem atuação da Guarda Municipal ou Polícia Militar."
                    }
                ],
                "termosChave": [
                    {
                        "radical": "morador de ru",
                        "variacoes": [
                            "morador de rua",
                            "moradores de rua",
                            "situacao de rua",
                            "situação de rua"
                        ]
                    },
                    {
                        "radical": "albergu",
                        "variacoes": [
                            "albergue",
                            "albergues",
                            "abrigo municipal"
                        ]
                    },
                    {
                        "radical": "cesta basic",
                        "variacoes": [
                            "cesta basica",
                            "cesta básica",
                            "cestas básicas"
                        ]
                    }
                ]
            }
        ]
    }
] as unknown as SetorSemanticoExpandido[];
