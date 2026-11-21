export interface Postagem {
    id?: string;
    titulo: string;
    conteudo: string;
    protocolo?: string | null;
    data_publicacao: string;
    autor_nome: string;
    data_atualizacao?: string;
}