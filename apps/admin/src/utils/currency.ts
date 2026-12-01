const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function formatBrl(cents: number) {
  return brl.format(cents / 100);
}

export function brlInputValue(cents?: number) {
  return cents === undefined ? "" : (cents / 100).toFixed(2).replace(".", ",");
}

export function readBrlCents(value: string) {
  const text = value.trim();
  if (!text) return undefined;
  if (/^\d+(?:[,.]\d{1,2})?$/.test(text)) {
    const [whole, fractional = ""] = text.split(/[,.]/);
    const cents = Number(whole) * 100 + Number(fractional.padEnd(2, "0"));
    if (Number.isSafeInteger(cents)) return cents;
  }
  throw new Error(
    "Informe um valor válido em reais, com até duas casas decimais.",
  );
}
