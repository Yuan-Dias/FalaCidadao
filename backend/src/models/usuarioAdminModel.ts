export interface UsuarioAdmin {
    id?: string;
    email: string;
    nome: string;
    setor: string | null;
    tipo: 'gestor' | 'secretaria';
}