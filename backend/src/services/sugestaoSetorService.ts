export const sugerirSetor = (descricao: string): string => {
    const texto = descricao.toLowerCase();

    if (texto.includes('lâmpada') || texto.includes('iluminação') || texto.includes('poste')) {
        return 'Iluminação Pública';
    }
    if (texto.includes('buraco') || texto.includes('asfalto') || texto.includes('rua')) {
        return 'Infraestrutura';
    }
    if (texto.includes('lixo') || texto.includes('coleta') || texto.includes('entulho')) {
        return 'Limpeza Urbana';
    }
    return 'Geral';
};