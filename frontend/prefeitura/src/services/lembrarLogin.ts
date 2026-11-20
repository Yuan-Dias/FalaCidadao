// "Lembrar de mim": o e-mail fica no localStorage; a senha NUNCA é gravada pelo app.
// Ela é entregue ao gerenciador de senhas do navegador (Credential Management API),
// que a guarda cifrada e a devolve no próximo acesso. Exige HTTPS (ou localhost).
const CHAVE_EMAIL = 'lembrarEmail';

// Tipos ausentes do lib.dom do TypeScript; só Chrome/Edge/Opera implementam PasswordCredential.
interface CredencialSenha { id: string; password: string; type: 'password' }
type ConstrutorCredencial = new (dados: { id: string; password: string; name?: string }) => CredencialSenha;

const construtor = (): ConstrutorCredencial | undefined =>
  (globalThis as { PasswordCredential?: ConstrutorCredencial }).PasswordCredential;

export interface LoginLembrado { email: string; senha: string }

/** Devolve o último login lembrado, ou null se o usuário não marcou "Lembrar de mim". */
export const lerLoginLembrado = async (): Promise<LoginLembrado | null> => {
  let email: string | null;
  try {
    email = localStorage.getItem(CHAVE_EMAIL);
  } catch {
    return null;
  }
  if (!email) return null;

  let senha = '';
  if (construtor() && navigator.credentials) {
    try {
      // mediation 'silent': não abre janela; só devolve se o navegador já tiver a senha salva.
      const cred = (await navigator.credentials.get({
        password: true,
        mediation: 'silent',
      } as CredentialRequestOptions)) as CredencialSenha | null;
      if (cred?.type === 'password' && cred.id === email) senha = cred.password;
    } catch {
      // Sem senha salva ou recurso bloqueado: preenche só o e-mail.
    }
  }
  return { email, senha };
};

/** Chamar só depois do login confirmado, para não lembrar credenciais erradas. */
export const guardarLogin = async (email: string, senha: string, lembrar: boolean): Promise<void> => {
  try {
    if (lembrar) localStorage.setItem(CHAVE_EMAIL, email.trim());
    else localStorage.removeItem(CHAVE_EMAIL);
  } catch {
    // Armazenamento bloqueado: o login segue normalmente, apenas sem lembrar.
  }

  const Credencial = construtor();
  if (!lembrar || !Credencial || !navigator.credentials) return;
  try {
    // O navegador pode perguntar "Salvar senha?"; se o usuário recusar, nada é salvo.
    await navigator.credentials.store(new Credencial({ id: email.trim(), password: senha }));
  } catch {
    // Navegador sem suporte ou usuário recusou.
  }
};
