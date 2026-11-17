export const cpfValido = (cpf: string): boolean => {
  const apenasNumeros = cpf.replace(/\D/g, '');

  if (apenasNumeros.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(apenasNumeros)) return false;

  const digitos = apenasNumeros.split('').map(Number);

  let soma1 = 0;
  for (let i = 0; i < 9; i++) {
    soma1 += digitos[i] * (10 - i);
  }
  const resto1 = (soma1 * 10) % 11;
  const digito1 = resto1 === 10 ? 0 : resto1;
  if (digito1 !== digitos[9]) return false;

  let soma2 = 0;
  for (let i = 0; i < 10; i++) {
    soma2 += digitos[i] * (11 - i);
  }
  const resto2 = (soma2 * 10) % 11;
  const digito2 = resto2 === 10 ? 0 : resto2;
  if (digito2 !== digitos[10]) return false;

  return true;
};

export const formataCpf = (cpf: string): string => {
  const apenasNumeros = cpf.replace(/\D/g, '').slice(0, 11);
  return apenasNumeros
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/^(\d{3})\.(\d{3})\.(\d{3})(\d)/, '$1.$2.$3-$4');
};

export const mascararCpf = (cpf: string): string => {
  const limpo = cpf.replace(/\D/g, '');
  if (limpo.length !== 11) return '***.***.***-**';
  return `***.***.***-${limpo.slice(9, 11)}`;
};
