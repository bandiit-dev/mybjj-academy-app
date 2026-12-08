import { ConvexError } from "convex/values";
import { useEffect, useState } from "react";
import { AppState } from "react-native";

export { api } from "../../../../packages/backend/convex/_generated/api";
export type {
  Doc,
  Id,
} from "../../../../packages/backend/convex/_generated/dataModel";
export {
  BELTS,
  BELT_LABELS,
  CLASS_LEVELS,
  CLASS_TYPES,
  WEEK_DAYS,
} from "../../../../packages/backend/convex/lib/validators";
export type { Belt } from "../../../../packages/backend/convex/lib/validators";

export function today() {
  return new Date(Date.now() - 10800000).toISOString().slice(0, 10);
}

export function useToday() {
  const [day, setDay] = useState(today);
  useEffect(() => {
    const sub = AppState.addEventListener("change", () => setDay(today()));
    const interval = setInterval(() => setDay(today()), 60000);
    return () => {
      sub.remove();
      clearInterval(interval);
    };
  }, []);
  return day;
}

export function offset(day: string, count: number) {
  const next = new Date(day + "T12:00:00Z");
  next.setUTCDate(next.getUTCDate() + count);
  return next.toISOString().slice(0, 10);
}

export function monthName(month: string, format: "long" | "short" = "long") {
  const date = new Date(month + "-01T12:00:00Z");
  const name = new Intl.DateTimeFormat("pt-BR", {
    month: format,
    timeZone: "UTC",
  })
    .format(date)
    .replace(/\.$/, "");
  return (
    name[0].toUpperCase() +
    name.slice(1) +
    (format === "short" ? "/" : " de ") +
    month.slice(0, 4)
  );
}

export function offsetMonth(month: string, amount: number) {
  const date = new Date(month + "-01T12:00:00Z");
  date.setUTCMonth(date.getUTCMonth() + amount);
  return date.toISOString().slice(0, 7);
}

export function dateLabel(day?: string | null) {
  return day ? day.split("-").reverse().join("/") : "—";
}

export const hour = new Intl.DateTimeFormat("pt-BR", {
  timeZone: "America/Sao_Paulo",
  hour: "2-digit",
  minute: "2-digit",
});
export const cash = (cents?: number) =>
  cents == null
    ? "—"
    : new Intl.NumberFormat("pt-BR", {
        style: "currency",
        currency: "BRL",
      }).format(cents / 100);

export function moneyInput(value: string) {
  if (!value.trim()) return undefined;
  const normalized = value.includes(",")
    ? value.replace(/\./g, "").replace(",", ".")
    : value;
  const amount = Number(normalized);
  if (!Number.isFinite(amount) || amount < 0)
    throw new Error("Informe um valor válido em reais.");
  return Math.round(amount * 100);
}

export function errorMessage(error: unknown) {
  if (error instanceof ConvexError && typeof error.data === "string")
    return error.data;
  if (
    error instanceof Error &&
    !/\[CONVEX|Uncaught|Forbidden|Unauthorized/.test(error.message)
  )
    return error.message;
  return "Não foi possível concluir a operação. Tente novamente.";
}
