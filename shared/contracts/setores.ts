export const SetorMunicipal = {
    ILUMINACAO_PUBLICA: 'Iluminação Pública',
    INFRAESTRUTURA: 'Infraestrutura',
    LIMPEZA_URBANA: 'Limpeza Urbana',
    SANEAMENTO: 'Saneamento',
    MOBILIDADE_URBANA: 'Mobilidade Urbana',
    MEIO_AMBIENTE: 'Meio Ambiente',
    SAUDE: 'Saúde',
    EDUCACAO: 'Educação',
    SEGURANCA_PUBLICA: 'Segurança Pública',
    DEFESA_CIVIL: 'Defesa Civil',
    HABITACAO: 'Habitação',
    TRANSPORTE_PUBLICO: 'Transporte Público',
    CULTURA_TURISMO: 'Cultura e Turismo',
    ESPORTE_LAZER: 'Esporte e Lazer',
    ASSISTENCIA_SOCIAL: 'Assistência Social',
} as const;

export type SetorMunicipal = (typeof SetorMunicipal)[keyof typeof SetorMunicipal];

export const SETORES_MUNICIPAIS: readonly SetorMunicipal[] = Object.values(SetorMunicipal);
