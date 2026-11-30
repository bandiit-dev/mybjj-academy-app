"use client";

import { api } from "@mybjj/backend/convex/_generated/api";
import type { Doc, Id } from "@mybjj/backend/convex/_generated/dataModel";
import { BELT_LABELS } from "@mybjj/backend/convex/lib/validators";
import { useQueries, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import Link from "next/link";
import { useMemo, useState } from "react";
import { useAcademyDay } from "@/hooks/use-academy-day";
import { beltTimeLabel } from "./student-graduation";
import styles from "./graduation.module.css";

const pageSize = 8;
const displaySize = 5;
type Student = Pick<Doc<"students">, "_id" | "belt" | "plan" | "dateOfBirth">;
type Candidates = FunctionReturnType<typeof api.graduations.listCandidates>;

function GraduationCandidates({
  gymId,
  students,
}: {
  gymId: Id<"gyms">;
  students: Student[] | undefined;
}) {
  const [limit, setLimit] = useState(displaySize);
  const refreshDay = useAcademyDay();
  // Convex tracks the identity of the query map across renders.
  const requests = useMemo(() => {
    const studentIds =
      students
        ?.filter(
          (student) =>
            student.plan?.isActive !== false &&
            student.dateOfBirth &&
            student.belt !== "Red" &&
            student.belt !== "Coral",
        )
        .map((student) => student._id)
        .sort() ?? [];
    const batches = Array.from(
      { length: Math.ceil(studentIds.length / pageSize) },
      (_, index) => studentIds.slice(index * pageSize, (index + 1) * pageSize),
    );
    return Object.fromEntries(
      batches.map((ids, index) => [
        index,
        {
          query: api.graduations.listCandidates,
          args: { gymId, refreshDay, studentIds: ids },
        },
      ]),
    );
  }, [gymId, refreshDay, students]);
  const queries = useQueries(requests);
  const results = Object.values(queries) as (Candidates | Error | undefined)[];
  if (results.some((result) => result instanceof Error)) {
    return (
      <p className="empty-copy" role="alert">
        Não foi possível carregar os prazos de graduação.
      </p>
    );
  }
  if (!students || results.some((result) => result === undefined)) {
    return (
      <p className="empty-copy" role="status">
        Calculando prazos para troca de faixa...
      </p>
    );
  }

  const rows = results
    .flatMap((result) => (Array.isArray(result) ? result : []))
    .sort(
      (a, b) =>
        a.progress.daysRemaining - b.progress.daysRemaining ||
        a.name.localeCompare(b.name, "pt-BR"),
    );
  if (rows.length === 0)
    return (
      <p className="empty-copy">
        Nenhum aluno com prazo de troca de faixa calculado.
      </p>
    );

  return (
    <div className={styles.form}>
      <div className="table-scroll">
        <table
          className={`dashboard-students-table ${styles.beltTable}`}
          aria-labelledby="next-belt-changes"
        >
          <thead>
            <tr>
              <th scope="col">Nome do aluno</th>
              <th scope="col">Troca de faixa</th>
              <th scope="col">Prazo</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, limit).map((row) => (
              <tr key={row.studentId}>
                <td>
                  <div className="student-identity">
                    <Link href={`/alunos/${row.studentId}#graduacao`}>
                      <strong>{row.name}</strong>
                    </Link>
                  </div>
                </td>
                <td>
                  {BELT_LABELS[row.belt]} → {row.progress.nextBeltLabel}
                </td>
                <td>
                  {row.progress.daysRemaining === 0
                    ? "0 dias"
                    : beltTimeLabel(row.progress)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > limit && (
        <div className={styles.actions}>
          <button
            type="button"
            className="button secondary"
            onClick={() => setLimit(limit + displaySize)}
          >
            Ver mais alunos
          </button>
        </div>
      )}
    </div>
  );
}

export function GraduationDashboard({
  students,
}: {
  students: Student[] | undefined;
}) {
  const gyms = useQuery(api.gyms.getAllGyms);
  const gymId = gyms?.[0]?._id;
  return (
    <section className={`panel ${styles.panel}`}>
      <header>
        <h2 id="next-belt-changes">Próximas trocas de faixa</h2>
      </header>
      {gymId ? (
        <GraduationCandidates key={gymId} gymId={gymId} students={students} />
      ) : (
        <p className="empty-copy" role="status">
          {gyms === undefined
            ? "Carregando prazos de graduação..."
            : "Nenhuma academia disponível."}
        </p>
      )}
    </section>
  );
}
