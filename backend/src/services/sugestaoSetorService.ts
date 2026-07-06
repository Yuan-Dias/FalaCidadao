
export const sugerirSetor = (descricao: string): string => {
    const texto = descricao
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();

    // ==================== ILUMINAÇÃO PÚBLICA ====================
    if (/\b(lampada|luminaria|iluminacao|poste|luz|apagao|escuro|clarao)\b/.test(texto) ||
        /\b(falta de luz|sem luz|ponto de luz|iluminacao publica|poste apagado|poste quebrado|lampada queimada|lampada apagada)\b/.test(texto)) {
        return 'Iluminação Pública';
    }

    // ==================== INFRAESTRUTURA / PAVIMENTAÇÃO ====================
    if (/\b(buraco|asfalto|pavimentacao|calcada|passeio|bueiro|galeria|sarjeta|meio[- ]?fio|vala|desbarrancamento|erosao|afundamento|rachadura|trinca|desnivel|bloquete|paralelepipedo|cimento|concreto|asfaltamento|recapeamento|tapa[- ]?buraco|rua esburacada|rua intransitavel)\b/.test(texto) ||
        /\b(tampa de bueiro|boca de lobo|galeria de agua|pavimento danificado|calcada quebrada|passeio irregular)\b/.test(texto)) {
        return 'Infraestrutura';
    }

    // ==================== LIMPEZA URBANA / RESÍDUOS ====================
    if (/\b(lixo|coleta|entulho|reciclavel|varricao|lixeira|container|cacamba|despejo|descarte|cata[- ]?treco|cacareco|residuo|residuos|garrafa pet|lata|plastico|papelao|vidro|organico|rejeito|entulho de obra)\b/.test(texto) ||
        /\b(coleta de lixo|coleta seletiva|caminhao de lixo|ponto de lixo|lixo acumulado|lixo na rua|descarte irregular)\b/.test(texto)) {
        return 'Limpeza Urbana';
    }

    // ==================== SANEAMENTO / ÁGUA / ESGOTO ====================
    if (/\b(esgoto|vazamento|agua|enchente|alagamento|drenagem|tubulacao|cano|torneira|saneamento|esgotamento|fossa|transbordamento|bomba|poco|cisterna|hidrometro|conta de agua|falta d[´']agua|agua suja|agua barrenta|agua parada|esgoto a ceu aberto)\b/.test(texto) ||
        /\b(vazamento de agua|vazamento de esgoto|tubulacao rompida|rede de esgoto|estacao de tratamento)\b/.test(texto)) {
        return 'Saneamento';
    }

    // ==================== MOBILIDADE URBANA / TRÂNSITO ====================
    if (/\b(transito|semaforo|sinalizacao|faixa de pedestre|lombada|quebra[- ]?molas|placa de transito|velocidade|congestionamento|acidente|desvio|interdicao|cruzamento|rotatoria|ponto de onibus|terminal|estacionamento|zona azul|faixa exclusiva|ciclovia|ciclofaixa|passarela|viaduto|tunel)\b/.test(texto) ||
        /\b(semaforo apagado|semaforo quebrado|falta de sinalizacao|faixa apagada|placa danificada|transito intenso|engarrafamento)\b/.test(texto)) {
        return 'Mobilidade Urbana';
    }

    // ==================== MEIO AMBIENTE / ÁREAS VERDES ====================
    if (/\b(arvore|poda|jardim|grama|praca|parque|desmatamento|queimada|poluicao|animal silvestre|abandono de animais|esgoto no rio|lago|represa|nascente|mata|ciliar|reflorestamento|coleta seletiva|reciclagem|ecoponto)\b/.test(texto) ||
        /\b(corte de arvore|arvore caindo|galho podre|area verde abandonada|praça suja|jardim descuidado|queimada urbana|fumaça|poluicao do ar)\b/.test(texto)) {
        return 'Meio Ambiente';
    }

    // ==================== SAÚDE PÚBLICA ====================
    if (/\b(dengue|mosquito|zika|chikungunya|criadouro|foco de mosquito|agua parada|roedor|rato|barata|escorpiao|veneno|praga|vacina|posto de saude|hospital|upa|ubs|atendimento medico|ambulancia|surto|epidemia|endemia|febre amarela|malaria|caramujo)\b/.test(texto) ||
        /\b(foco de dengue|proliferacao de mosquito|agente de saude|visita sanitaria|fumace|campanha de vacinacao|falta de medicamento)\b/.test(texto)) {
        return 'Saúde';
    }

    // ==================== EDUCAÇÃO ====================
    if (/\b(escola|creche|universidade|aula|professor|merenda|material escolar|vaga em escola|matricula|transporte escolar|ensino|alfabetizacao|biblioteca|escola quebrada|carteira|quadro negro)\b/.test(texto) ||
        /\b(falta de professor|escola fechada|greve de professores|merenda estragada|falta de vaga|escola sem agua)\b/.test(texto)) {
        return 'Educação';
    }

    // ==================== SEGURANÇA PÚBLICA ====================
    if (/\b(policia|guarda municipal|assalto|roubo|furto|vandalismo|pichacao|violencia|tiroteio|drogas|trafico|gangue|arma|municao|ronda|patrulhamento|camera de seguranca|botao do panico)\b/.test(texto) ||
        /\b(falta de policiamento|onda de assaltos|vandalismo em ponto de onibus|pichacao em predio publico)\b/.test(texto)) {
        return 'Segurança Pública';
    }

    // ==================== DEFESA CIVIL ====================
    if (/\b(defesa civil|deslizamento|desmoronamento|alagamento grave|enchente subita|temporal|vendaval|granizo|geada|incendio florestal|explosao|contaminacao|evacuacao|sirene|abrigo|risco de queda|arvore em risco)\b/.test(texto)) {
        return 'Defesa Civil';
    }

    // ==================== HABITAÇÃO ====================
    if (/\b(habitacao|casa popular|conjunto habitacional|moradia|sem teto|ocupacao irregular|despejo|aluguel social|regularizacao fundiaria|escritura|imovel abandonado|predio abandonado|construcao irregular)\b/.test(texto)) {
        return 'Habitação';
    }

    // ==================== TRANSPORTE PÚBLICO ====================
    if (/\b(onibus|transporte publico|metro|trem|barcaca|balsa|catamara|tarifa|passe livre|bilhete unico|gratuidade|linha de onibus|onibus lotado|onibus quebrado|ponto de onibus|terminal de onibus|estacao de trem)\b/.test(texto) ||
        /\b(falta de onibus|atraso de onibus|onibus nao passa|greve de onibus|aumento da tarifa)\b/.test(texto)) {
        return 'Transporte Público';
    }

    // ==================== CULTURA E TURISMO ====================
    if (/\b(cultura|turismo|teatro|cinema|museu|biblioteca|centro cultural|evento|festa popular|carnaval|show|exposicao|feira de artesanato|ponto turistico|monumento|estatua|predio historico|igreja tombada)\b/.test(texto) ||
        /\b(falta de incentivo cultural|evento cancelado|monumento depredado|turismo fraco)\b/.test(texto)) {
        return 'Cultura e Turismo';
    }

    // ==================== ESPORTE E LAZER ====================
    if (/\b(esporte|ginasio|quadra|campo de futebol|pista de atletismo|piscina|parque esportivo|skate|patins|bicicleta|ciclista|atleta|competicao|olimpiada|jogos escolares|academia ao ar livre|playground|lazer)\b/.test(texto) ||
        /\b(quadra quebrada|falta de equipamento esportivo|parque abandonado|playground quebrado)\b/.test(texto)) {
        return 'Esporte e Lazer';
    }

    // ==================== ASSISTÊNCIA SOCIAL ====================
    if (/\b(assistencia social|cras|creas|bolsa familia|auxilio|vulnerabilidade|populacao de rua|morador de rua|abrigo|albergue|alimentacao|fome|miseria|cesta basica|idoso abandonado|crianca abandonada|violencia domestica|abuso|exploracao infantil)\b/.test(texto) ||
        /\b(pessoa em situacao de rua|familia carente|desemprego|auxilio emergencial)\b/.test(texto)) {
        return 'Assistência Social';
    }

    // Se nenhuma palavra-chave foi identificada
    return 'Geral';
};