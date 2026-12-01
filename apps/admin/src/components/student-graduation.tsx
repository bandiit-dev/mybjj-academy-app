"use client";

import { api } from "@mybjj/backend/convex/_generated/api";
import type { Id } from "@mybjj/backend/convex/_generated/dataModel";
import {
  BELT_CLASSES,
  BELT_LABELS,
} from "@mybjj/backend/convex/lib/validators";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import { useState, type FormEvent } from "react";
import { useAcademyDay } from "@/hooks/use-academy-day";
import { StudentGraduationHistory } from "./student-graduation-history";
import styles from "./graduation.module.css";

type Details = NonNullable<
  FunctionReturnType<typeof api.graduations.getStudentProgress>
>;
type Progress = Details["progress"];

function graduationDateLabel(value?: string) {
  return value ? value.split("-").reverse().join("/") : "Não informada";
}

export function beltTimeLabel(
  progress: Extract<Progress, { daysRemaining: number }>,
) {
  if (progress.status === "reached") return "Prazo de referência atingido";
  const { daysRemaining } = progress;
  return daysRemaining === 1
    ? "Falta 1 dia"
    : `Faltam ${daysRemaining.toLocaleString("pt-BR")} dias`;
}

function BeltProgress({ progress }: { progress: Progress }) {
  const target =
    "nextBeltLabel" in progress ? progress.nextBeltLabel : undefined;
  const descriptions = {
    missingBirthDate:
      "Informe a data de nascimento na ficha do aluno para calcular a referência por categoria.",
    missingBeltDate:
      "Informe a data de entrada na faixa atual para calcular o prazo.",
    noMinimum:
      "A IBJJF não prevê um tempo mínimo de permanência para esta transição nesta categoria.",
    manual:
      "O prazo da faixa coral depende de sua variante e da atividade reconhecida pela IBJJF. Consulte o manual.",
    final: "A faixa vermelha é a última faixa do sistema de graduação.",
  };
  return (
    <section className={`${styles.block} ${styles.nextBelt}`}>
      <h3 className={styles.rankLabel}>Próxima faixa</h3>
      {target && <strong className={styles.rankName}>{target}</strong>}
      {"daysRemaining" in progress ? (
        <>
          <p className={styles.referenceDate}>
            <strong>{beltTimeLabel(progress)}</strong>
            <span className={styles.muted}>
              Data de referência em{" "}
              <time dateTime={progress.referenceDate}>
                {graduationDateLabel(progress.referenceDate)}
              </time>
            </span>
          </p>
        </>
      ) : (
        <p className={styles.muted}>{descriptions[progress.status]}</p>
      )}
    </section>
  );
}

function GraduationEditor({
  details,
  studentId,
  mode,
  today,
  onClose,
}: {
  details: Details;
  studentId: Id<"students">;
  mode: "award" | "dates";
  today: string;
  onClose: () => void;
}) {
  const saveRankDates = useMutation(api.graduations.saveRankDates);
  const awardDegree = useMutation(api.graduations.awardDegree);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const args = {
      gymId: details.gymId,
      studentId,
      expectedBelt: details.belt,
      expectedDegree: details.degree,
    };
    setError("");
    setBusy(true);
    try {
      if (mode === "dates") {
        await saveRankDates({
          ...args,
          beltStartedOn: String(data.get("beltStartedOn") ?? "") || undefined,
          degreeAwardedOn:
            String(data.get("degreeAwardedOn") ?? "") || undefined,
        });
      } else {
        await awardDegree({
          ...args,
          effectiveOn: String(data.get("effectiveOn")),
          notes: String(data.get("notes") ?? ""),
        });
      }
      onClose();
    } catch (cause) {
      setError(
        cause instanceof ConvexError && typeof cause.data === "string"
          ? cause.data
          : "Não foi possível salvar a graduação.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={`${styles.form} ${styles.block}`} onSubmit={submit}>
      <h3>
        {mode === "dates"
          ? "Datas da graduação"
          : `Registrar ${details.degree + 1}º grau`}
      </h3>
      <div className={styles.fields}>
        {mode === "dates" ? (
          <>
            <label>
              Entrada na faixa atual
              <input
                type="date"
                name="beltStartedOn"
                max={today}
                defaultValue={details.beltStartedOn}
              />
            </label>
            {details.degree > 0 && (
              <label>
                Data do último grau
                <input
                  type="date"
                  name="degreeAwardedOn"
                  max={today}
                  defaultValue={details.degreeAwardedOn}
                />
              </label>
            )}
          </>
        ) : (
          <>
            <label>
              Data da graduação
              <input
                type="date"
                name="effectiveOn"
                max={today}
                defaultValue={today}
                required
              />
            </label>
            <label>
              Observação (opcional)
              <textarea name="notes" rows={2} maxLength={1000} />
            </label>
          </>
        )}
      </div>
      {error && (
        <p className="students-notice" role="alert">
          {error}
        </p>
      )}
      <div className={styles.actions}>
        <button type="submit" className="button primary" disabled={busy}>
          {busy
            ? "Salvando..."
            : mode === "dates"
              ? "Salvar datas"
              : "Confirmar grau"}
        </button>
        <button
          type="button"
          className="button secondary"
          onClick={onClose}
          disabled={busy}
        >
          Cancelar
        </button>
      </div>
    </form>
  );
}

export function StudentGraduation({
  studentId,
}: {
  studentId: Id<"students">;
}) {
  const today = useAcademyDay();
  const details = useQuery(api.graduations.getStudentProgress, {
    studentId,
    refreshDay: today,
  });
  const [editor, setEditor] = useState<{
    mode: "award" | "dates";
    rank: string;
  } | null>(null);
  const rank = details
    ? `${details.gymId}-${details.belt}-${details.degree}`
    : "";

  function openEditor(mode: "award" | "dates") {
    setEditor({ mode, rank });
  }

  return (
    <section className={`academy-card ${styles.section}`} id="graduacao">
      <header>
        <h2>Graduação</h2>
        {details && (
          <div className={styles.actions}>
            {details.canManageDates && (
              <button
                type="button"
                className="button secondary"
                onClick={() => openEditor("dates")}
              >
                Informar datas
              </button>
            )}
            {details.canAwardDegree && details.degree < 7 && (
              <button
                type="button"
                className="button primary"
                onClick={() => openEditor("award")}
              >
                Registrar grau
              </button>
            )}
          </div>
        )}
      </header>
      {details === undefined ? (
        <p className="empty-copy" role="status">
          Carregando graduação...
        </p>
      ) : (
        details && (
          <div className={styles.details}>
            <div className={styles.summary}>
              <section className={styles.block}>
                <h3 className={styles.rankLabel}>Faixa atual</h3>
                <div className={styles.currentBelt}>
                  <i
                    className={`belt-line ${BELT_CLASSES[details.belt]}`}
                    aria-hidden="true"
                  />
                  <strong className={styles.rankName}>
                    {BELT_LABELS[details.belt]}
                  </strong>
                  <span className={styles.degree}>
                    {details.degree ? `${details.degree}º grau` : "Sem grau"}
                  </span>
                </div>
                <dl className={styles.rankDates}>
                  <div>
                    <dt>Entrada na faixa atual</dt>
                    <dd>{graduationDateLabel(details.beltStartedOn)}</dd>
                  </div>
                  {details.degree > 0 && (
                    <div>
                      <dt>Último grau</dt>
                      <dd>{graduationDateLabel(details.degreeAwardedOn)}</dd>
                    </div>
                  )}
                </dl>
              </section>
              <BeltProgress progress={details.progress} />
            </div>
            <div className={styles.reference}>
              <p className={styles.muted}>
                A referência usa a idade por ano de nascimento e a data da faixa
                registrada no portal. A IBJJF considera o registro na federação
                e prevê exceções. Na faixa preta, também é preciso comprovar os
                anos de atividade.
              </p>
              <a
                className="card-action"
                href="https://cbjj.com.br/graduation-system"
                target="_blank"
                rel="noopener noreferrer"
              >
                Consultar manual da IBJJF
              </a>
            </div>
            {editor?.rank === rank &&
              (editor.mode === "dates"
                ? details.canManageDates
                : details.canAwardDegree) && (
                <GraduationEditor
                  key={`${rank}-${studentId}-${editor.mode}`}
                  details={details}
                  studentId={studentId}
                  mode={editor.mode}
                  today={today}
                  onClose={() => setEditor(null)}
                />
              )}
            <StudentGraduationHistory studentId={studentId} />
          </div>
        )
      )}
    </section>
  );
}
