import { randomUUID } from 'node:crypto';
import { buscarPorCpf, salvarCidadao } from '../repositories/cidadaoRepository.js';

const validarDigitos = (cpf: string): boolean => {
    const digitos = cpf.split('').map(Number);

    let soma1 = 0;
    for (let i = 0; i < 9; i++) {
        soma1 += digitos[i]! * (10 - i);
    }
    const resto1 = (soma1 * 10) % 11;
    const digito1 = resto1 === 10 ? 0 : resto1;
    if (digito1 !== digitos[9]) return false;

    let soma2 = 0;
    for (let i = 0; i < 10; i++) {
        soma2 += digitos[i]! * (11 - i);
    }
    const resto2 = (soma2 * 10) % 11;
    const digito2 = resto2 === 10 ? 0 : resto2;
    if (digito2 !== digitos[10]) return false;

    return true;
};

const isSequenciaRepetida = (cpf: string): boolean => {
    return cpf.split('').every((c) => c === cpf[0]);
};

export const validarCPF = (cpf: string): boolean => {
    const apenasNumeros = cpf.replace(/\D/g, '');

    if (apenasNumeros.length !== 11) return false;
    if (isSequenciaRepetida(apenasNumeros)) return false;

    return validarDigitos(apenasNumeros);
};

export const registrarOuRecuperarCidadao = async (
    cpf: string,
    nome?: string
): Promise<{ uuid: string; jaCadastrado: boolean }> => {
    const apenasNumeros = cpf.replace(/\D/g, '');

    const existente = await buscarPorCpf(apenasNumeros);
    if (existente) {
        return { uuid: existente.uuid, jaCadastrado: true };
    }

    const uuid = randomUUID();
    await salvarCidadao(uuid, apenasNumeros, nome);

    return { uuid, jaCadastrado: false };
};
