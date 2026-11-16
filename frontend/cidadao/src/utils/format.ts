export const formataData = (dataIsoOrDate: string | Date | null | undefined): string => {
  if (!dataIsoOrDate) return 'Data não informada';
  try {
    const d = typeof dataIsoOrDate === 'string' ? new Date(dataIsoOrDate) : dataIsoOrDate;
    if (isNaN(d.getTime())) return String(dataIsoOrDate);

    return new Intl.DateTimeFormat('pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(d).replace(',', ' às');
  } catch {
    return String(dataIsoOrDate);
  }
};

export const formataProtocolo = (protocolo: string | null | undefined): string => {
  if (!protocolo) return '';
  const limpo = protocolo.replace(/\s+/g, '');
  if (limpo.length === 10) {
    // 2026000001 -> 2026 000001
    return `${limpo.slice(0, 4)} ${limpo.slice(4)}`;
  }
  if (limpo.length === 12) {
    // 202605230001 -> 2026 0523 0001
    return `${limpo.slice(0, 4)} ${limpo.slice(4, 8)} ${limpo.slice(8)}`;
  }
  return protocolo;
};
