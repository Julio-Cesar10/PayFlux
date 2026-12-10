// CPF: normalização, dígitos verificadores e máscara.
export function normalizarCpf(texto) {
  const digitos = String(texto).replace(/\D/g, '');
  if (digitos.length !== 11 || /^(\d)\1{10}$/.test(digitos)) return null;
  const calcular = (tamanho) => {
    const soma = [...digitos.slice(0, tamanho)].reduce((total, d, i) => total + Number(d) * (tamanho + 1 - i), 0);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  return calcular(9) === Number(digitos[9]) && calcular(10) === Number(digitos[10]) ? digitos : null;
}
export const mascararCpf = (digitos) => (digitos ? `***.${digitos.slice(3, 6)}.${digitos.slice(6, 9)}-**` : '');
