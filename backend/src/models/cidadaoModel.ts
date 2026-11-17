export interface Cidadao {
    cpf?: string; // Opcional após migração LGPD; persistido em cpf_cifrado e cpf_hash
    cpf_hash: string;
    cpf_cifrado?: string;
    nome?: string;
    uuid: string;
    data_criacao: string;
}
