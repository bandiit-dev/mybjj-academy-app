"use client";

import { api } from "@mybjj/backend/convex/_generated/api";
import type { Id } from "@mybjj/backend/convex/_generated/dataModel";
import { addPlanMonths } from "@mybjj/backend/convex/lib/studentPlans";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import { useState } from "react";

type ClassHistory = NonNullable<
  FunctionReturnType<typeof api.classSessions.getStaffClassHistory>
>;
type Session = ClassHistory["sessions"][number];

const weekdays = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const monthLabel = new Intl.DateTimeFormat("pt-BR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const fullDate = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "full",
  timeZone: "UTC",
});
const time = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});
const midnight = (date: string) => new Date(`${date}T00:00:00Z`);

export function ClassHistoryCalendar({
  classId,
  history,
  selected,
  month,
  onMonthChange,
  onSelect,
}: {
  classId: Id<"classes">;
  history: ClassHistory;
  selected?: Session;
  month: string;
  onMonthChange: (month: string) => void;
  onSelect: (id: Session["_id"]) => void;
}) {
  const availableDates = useQuery(
    api.classSessions.getStaffClassCalendar,
    history.canRecord ? { classId, month } : "skip",
  );
  const prepare = useMutation(api.classSessions.recordClassDate);
  const [opening, setOpening] = useState<string>();
  const [error, setError] = useState("");
  const firstDay = `${month}-01`;
  const nextMonth = addPlanMonths(firstDay, 1);
  const days = new Date(
    midnight(nextMonth).getTime() - 86_400_000,
  ).getUTCDate();
  const firstWeekday = midnight(firstDay).getUTCDay();
  const available = new Set(availableDates);
  const sessionsByDate = new Map<string, Session[]>();
  for (const session of history.sessions) {
    if (
      session.status === "Cancelled" ||
      !session.sessionDate.startsWith(month)
    )
      continue;
    const sessions = sessionsByDate.get(session.sessionDate) ?? [];
    sessions.push(session);
    sessionsByDate.set(session.sessionDate, sessions);
  }
  const selectedSessions = selected && sessionsByDate.get(selected.sessionDate);

  function changeMonth(offset: number) {
    setError("");
    onMonthChange(addPlanMonths(firstDay, offset).slice(0, 7));
  }

  async function openDay(date: string, sessions: Session[]) {
    setError("");
    const session =
      sessions.find((item) => item._id === selected?._id) ?? sessions[0];
    if (session) {
      onSelect(session._id);
      return;
    }
    setOpening(date);
    try {
      onSelect(await prepare({ classId, date, prepareOnly: true }));
    } catch (cause) {
      setError(
        cause instanceof ConvexError && typeof cause.data === "string"
          ? cause.data
          : "Não foi possível abrir o registro da aula.",
      );
    } finally {
      setOpening(undefined);
    }
  }

  return (
    <section className="class-history-calendar" aria-label="Histórico de aulas">
      <h3>Histórico de aulas</h3>
      <div className="class-calendar-month">
        <button
          type="button"
          className="button secondary"
          aria-label="Mês anterior"
          disabled={month === "1900-01" || Boolean(opening)}
          onClick={() => changeMonth(-1)}
        >
          ‹
        </button>
        <strong aria-live="polite">
          {monthLabel.format(midnight(firstDay))}
        </strong>
        <button
          type="button"
          className="button secondary"
          aria-label="Próximo mês"
          disabled={
            nextMonth.slice(0, 7) > history.today.slice(0, 7) ||
            Boolean(opening)
          }
          onClick={() => changeMonth(1)}
        >
          ›
        </button>
      </div>
      <div
        className="class-calendar-grid"
        aria-busy={history.canRecord && availableDates === undefined}
      >
        {weekdays.map((day) => (
          <span key={day} className="class-calendar-weekday">
            {day}
          </span>
        ))}
        {Array.from({ length: firstWeekday }, (_, index) => (
          <span key={`empty-${index}`} aria-hidden="true" />
        ))}
        {Array.from({ length: days }, (_, index) => {
          const day = index + 1;
          const date = `${month}-${String(day).padStart(2, "0")}`;
          const sessions = sessionsByDate.get(date) ?? [];
          const registered = sessions.some(
            (session) => session.status === "Completed",
          );
          if (!sessions.length && !available.has(date)) {
            return (
              <span key={date} className="class-calendar-day">
                {day}
              </span>
            );
          }
          return (
            <button
              key={date}
              type="button"
              className={`class-calendar-day ${registered ? "registered" : "pending"}`}
              aria-label={`${fullDate.format(midnight(date))}, ${registered ? "com registro" : "sem registro"}`}
              aria-pressed={date === selected?.sessionDate}
              disabled={Boolean(opening)}
              onClick={() => void openDay(date, sessions)}
            >
              {day}
            </button>
          );
        })}
      </div>
      <div className="class-calendar-legend">
        <span>
          <i className="registered" aria-hidden="true" />
          Com registro
        </span>
        <span>
          <i className="pending" aria-hidden="true" />
          Sem registro
        </span>
      </div>
      {selectedSessions && selectedSessions.length > 1 && (
        <label className="management-field">
          <span>Horário da sessão</span>
          <select
            value={selected?._id}
            onChange={(event) => onSelect(event.target.value as Session["_id"])}
          >
            {selectedSessions.map((session) => (
              <option key={session._id} value={session._id}>
                {time.format(session.startsAt)} ·{" "}
                {session.status === "Completed"
                  ? "Registrada"
                  : "Registro pendente"}
              </option>
            ))}
          </select>
        </label>
      )}
      {opening && (
        <p className="empty-copy" role="status">
          Abrindo registro...
        </p>
      )}
      {error && (
        <p className="payment-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
