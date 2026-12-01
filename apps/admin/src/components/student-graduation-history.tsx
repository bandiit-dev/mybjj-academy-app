"use client";

import { api } from "@mybjj/backend/convex/_generated/api";
import type { Id } from "@mybjj/backend/convex/_generated/dataModel";
import { BELT_LABELS, type Belt } from "@mybjj/backend/convex/lib/validators";
import { useQuery } from "convex/react";
import { useId } from "react";
import styles from "./graduation.module.css";

const dateFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "America/Sao_Paulo",
});

function rankLabel(belt: Belt, degree: number) {
  return `${BELT_LABELS[belt]} · ${degree} ${degree === 1 ? "grau" : "graus"}`;
}

export function StudentGraduationHistory({
  studentId,
}: {
  studentId: Id<"students">;
}) {
  const entries = useQuery(api.students.getGraduationHistory, { studentId });
  const headingId = useId();

  return (
    <section className={styles.history} aria-labelledby={headingId}>
      <h3 id={headingId}>Histórico de graduação</h3>
      {entries === undefined ? (
        <p className="empty-copy" role="status">
          Carregando histórico de graduação...
        </p>
      ) : entries.length === 0 ? (
        <p className="empty-copy">
          Nenhuma mudança de faixa ou grau registrada.
        </p>
      ) : (
        <ol className={styles.timeline} role="list">
          {entries.map((entry) => {
            const date =
              entry.effectiveOn ?? dateFormat.format(entry.recordedAt);
            return (
              <li key={entry._id}>
                <div className={styles.historyEntryHeading}>
                  <strong>
                    {entry.belt !== entry.previousBelt
                      ? "Mudança de faixa"
                      : entry.degree > entry.previousDegree
                        ? "Grau concedido"
                        : "Ajuste de grau"}
                  </strong>
                  <time dateTime={date}>
                    {date.split("-").reverse().join("/")}
                  </time>
                </div>
                <p>
                  {rankLabel(entry.previousBelt, entry.previousDegree)} →{" "}
                  {rankLabel(entry.belt, entry.degree)}
                </p>
                {entry.recordedByName && (
                  <p className={styles.muted}>
                    Registrado por {entry.recordedByName}
                  </p>
                )}
                {entry.notes && <p className={styles.muted}>{entry.notes}</p>}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
