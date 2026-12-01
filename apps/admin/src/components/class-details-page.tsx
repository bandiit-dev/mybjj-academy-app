"use client";

import { api } from "@mybjj/backend/convex/_generated/api";
import type { Id } from "@mybjj/backend/convex/_generated/dataModel";
import {
  BELT_CLASSES,
  BELT_LABELS,
} from "@mybjj/backend/convex/lib/validators";
import { useAction, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from "react";
import { toast } from "react-toastify/unstyled";
import { AdminShell } from "@/components/dashboard";
import { ClassHistoryCalendar } from "@/components/class-history-calendar";
import { ClassScheduleChanges } from "@/components/class-schedule-changes";
import { ClassSessionPhoto } from "@/components/class-session-photo";
import {
  ListPagination,
  useListPagination,
} from "@/components/list-pagination";
import { PortalImage } from "@/components/portal-image";
import { SessionAttendancePicker } from "@/components/session-attendance-picker";
import { classSessionPhotoBase64 } from "@/lib/image-uploads";

const hour = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Sao_Paulo",
});
const dateLabel = (date: string) => date.split("-").reverse().join("/");
const rosterPageSize = 10;
const rosterLabel = {
  Confirmed: "Confirmado pelo aluno",
  Present: "Presente",
  Absent: "Falta",
};
type StaffSessionLog = FunctionReturnType<
  typeof api.classSessions.getStaffSessionLog
>;

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ConvexError && typeof error.data === "string"
    ? error.data
    : fallback;
}

function RegisterClassDate({
  classId,
  today,
  onRegistered,
}: {
  classId: Id<"classes">;
  today: string;
  onRegistered: (id: Id<"classSessions">) => void;
}) {
  const record = useMutation(api.classSessions.recordClassDate);
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const helpId = useId();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      onRegistered(await record({ classId, date }));
    } catch (cause) {
      setError(errorMessage(cause, "Não foi possível registrar a aula."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="academy-card">
      <header>
        <h2>Registrar aula realizada</h2>
      </header>
      <p className="empty-copy" id={helpId}>
        Use este bloco quando uma aula já aconteceu e a data ainda não aparece
        no histórico. Selecione a data para abrir o registro e lançar as
        presenças e observações.
      </p>
      <form className="class-history-record" onSubmit={submit}>
        <label className="management-field">
          <span>Data da aula</span>
          <input
            required
            type="date"
            aria-describedby={helpId}
            max={today}
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </label>
        <button className="button secondary" type="submit" disabled={busy}>
          {busy ? "Registrando..." : "Registrar aula"}
        </button>
      </form>
      {error && (
        <p className="payment-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

function SessionRecord({
  sessionId,
  data,
  date,
  title,
  startsAt,
}: {
  sessionId: Id<"classSessions">;
  data: StaffSessionLog | undefined;
  date: string;
  title: string;
  startsAt: number;
}) {
  const save = useMutation(api.classSessions.saveStaffSessionLog);
  const saveWithPhoto = useAction(
    api.classSessions.saveStaffSessionLogWithPhoto,
  );
  const correctAttendance = useMutation(
    api.classSessions.correctStaffSessionAttendance,
  );
  const [draftNotes, setDraftNotes] = useState<string>();
  const [draftTeacherId, setDraftTeacherId] = useState<string>();
  const [photo, setPhoto] = useState<File>();
  const filePicker = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const formId = useId();
  const [busy, setBusy] = useState(false);
  const [correcting, setCorrecting] = useState<Id<"students">>();
  const [attendanceError, setAttendanceError] = useState("");
  const rosterPage = useListPagination(
    data?.students.length ?? 0,
    rosterPageSize,
  );

  if (!data) return <p role="status">Carregando registro da aula...</p>;

  function selectPhoto(event: ChangeEvent<HTMLInputElement>) {
    const chosen = event.currentTarget.files?.[0];
    if (chosen) setPhoto(chosen);
    event.currentTarget.value = "";
  }

  async function changeAttendance(
    studentId: Id<"students">,
    status: "Present" | "Absent" | "Unmarked",
  ) {
    setCorrecting(studentId);
    setAttendanceError("");
    try {
      await correctAttendance({ sessionId, studentId, status });
    } catch (cause) {
      setAttendanceError(
        errorMessage(cause, "Não foi possível corrigir a presença."),
      );
    } finally {
      setCorrecting(undefined);
    }
  }

  const teacherId =
    draftTeacherId ??
    data.leadTeacher?.id ??
    (data.teachers.length === 1 ? data.teachers[0].id : "");
  const notes = draftNotes ?? data.notes;
  const hasGroupPhoto = data.groupPhotoUpdatedAt != null;
  const viewer = data.teachers.find(
    (teacher) => teacher.id === data.viewerTeacherId,
  );
  const canSave = !data.isAdmin || Boolean(teacherId);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !canSave) return;
    setBusy(true);
    try {
      const args = {
        sessionId,
        ledByTeacherId: teacherId ? (teacherId as Id<"teachers">) : undefined,
        notes,
      };
      if (photo) {
        const base64 = await classSessionPhotoBase64(photo).catch((cause) => {
          toast.error(
            cause instanceof Error
              ? cause.message
              : "Não foi possível preparar a foto.",
          );
        });
        if (!base64) return;
        await saveWithPhoto({ ...args, base64 });
      } else {
        await save(args);
      }
      setDraftNotes(undefined);
      setDraftTeacherId(undefined);
      setPhoto(undefined);
      toast.success("Registro salvo.");
    } catch (cause) {
      toast.error(errorMessage(cause, "Não foi possível salvar o registro."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="academy-card class-history-session"
      aria-labelledby="class-session-heading"
    >
      <header>
        <h2 id="class-session-heading">Aula de {dateLabel(date)}</h2>
      </header>
      <form id={formId} className="class-history-form" onSubmit={submit}>
        {data.isAdmin ? (
          <label className="management-field">
            <span>Professor responsável</span>
            <select
              required
              value={teacherId}
              disabled={busy}
              onChange={(event) => setDraftTeacherId(event.target.value)}
            >
              <option value="">Selecione um professor</option>
              {data.eligibleTeachers.map((teacher) => (
                <option key={teacher.id} value={teacher.id}>
                  {teacher.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <div>
            <strong>Professor responsável</strong>
            <p>{data.leadTeacher?.name ?? viewer?.name ?? "—"}</p>
          </div>
        )}
        <label className="management-field">
          <span>Observações da aula (opcional)</span>
          <textarea
            rows={4}
            maxLength={3000}
            disabled={busy}
            value={notes}
            onChange={(event) => setDraftNotes(event.target.value)}
            placeholder="Ex.: técnicas praticadas ou observações sobre a turma"
          />
        </label>
        <fieldset
          className="class-session-photo-field"
          aria-describedby={`${formId}-photo-help`}
        >
          <legend>Foto da turma (opcional)</legend>
          <div className="class-history-record">
            <input
              ref={filePicker}
              type="file"
              accept="image/*"
              hidden
              disabled={busy}
              onChange={selectPhoto}
            />
            <input
              ref={camera}
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              disabled={busy}
              onChange={selectPhoto}
            />
            <button
              className="button secondary"
              type="button"
              disabled={busy}
              onClick={() => filePicker.current?.click()}
            >
              {hasGroupPhoto ? "Substituir foto" : "Escolher foto"}
            </button>
            <button
              className="button secondary class-session-camera"
              type="button"
              disabled={busy}
              onClick={() => camera.current?.click()}
            >
              Tirar foto
            </button>
            {photo && (
              <button
                className="button secondary"
                type="button"
                disabled={busy}
                onClick={() => setPhoto(undefined)}
              >
                Limpar seleção
              </button>
            )}
          </div>
          <p className="empty-copy" id={`${formId}-photo-help`}>
            {photo
              ? `${photo.name} · A foto será enviada ao salvar o registro.`
              : hasGroupPhoto
                ? "Escolha outra foto para substituir a que está salva."
                : "A foto será enviada ao salvar o registro."}
          </p>
        </fieldset>
      </form>
      <div className="class-session-roster">
        <header>
          <h3>Alunos da aula ({data.students.length})</h3>
          <SessionAttendancePicker
            sessionId={sessionId}
            title={title}
            schedule={`${dateLabel(date)}, ${hour.format(startsAt)}`}
            roster={data.students}
            availableStudents={data.availableStudents}
          />
        </header>
        {attendanceError && (
          <p className="payment-error" role="alert">
            {attendanceError}
          </p>
        )}
        {data.students.length ? (
          <ul className="class-session-students">
            {data.students
              .slice(rosterPage.start, rosterPage.start + rosterPageSize)
              .map((student) => (
                <li key={student.id}>
                  <div className="student-identity">
                    <PortalImage
                      src={student.picture}
                      className="professor-avatar"
                      fallback={
                        <span aria-hidden="true">
                          {student.name
                            .trim()
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((part) => part.charAt(0))
                            .join("")
                            .toLocaleUpperCase("pt-BR")}
                        </span>
                      }
                    />
                    <div className="class-session-student-info">
                      <Link href={`/alunos/${student.id}`}>
                        <strong>{student.name}</strong>
                      </Link>
                      <div className="class-session-student-belt">
                        <span className="belt-badge">
                          <i
                            className={`belt-dot ${BELT_CLASSES[student.belt]}`}
                            aria-hidden="true"
                          />
                          {BELT_LABELS[student.belt]}
                        </span>
                        <small>
                          {student.degree}{" "}
                          {student.degree === 1 ? "Grau" : "Graus"}
                        </small>
                      </div>
                    </div>
                  </div>
                  <label className="management-field">
                    <select
                      value={
                        student.status === "Confirmed"
                          ? "Unmarked"
                          : student.status
                      }
                      aria-label={`Presença de ${student.name}`}
                      disabled={correcting !== undefined}
                      onChange={(event) => {
                        const status = event.target.value;
                        if (
                          status === "Present" ||
                          status === "Absent" ||
                          status === "Unmarked"
                        ) {
                          void changeAttendance(student.id, status);
                        }
                      }}
                    >
                      <option value="Unmarked">
                        {student.status === "Confirmed"
                          ? rosterLabel.Confirmed
                          : "Sem registro da equipe"}
                      </option>
                      <option value="Present">{rosterLabel.Present}</option>
                      <option value="Absent">{rosterLabel.Absent}</option>
                    </select>
                  </label>
                </li>
              ))}
          </ul>
        ) : (
          <p className="empty-copy">Nenhum aluno registrado nesta aula.</p>
        )}
        <ListPagination
          label="Paginação de alunos da aula"
          pagination={rosterPage}
        />
      </div>
      <div>
        <button
          className="button primary"
          type="submit"
          form={formId}
          disabled={busy || !canSave}
        >
          {busy ? "Salvando..." : "Salvar registro"}
        </button>
      </div>
    </section>
  );
}

export function ClassDetailsPage({ classId }: { classId: Id<"classes"> }) {
  const history = useQuery(api.classSessions.getStaffClassHistory, { classId });
  const profile = useQuery(api.onboarding.getOnboardingStatus);
  const requestedSession = useSearchParams().get("sessao");
  const [selectedId, setSelectedId] = useState<Id<"classSessions">>();
  const [calendarMonth, setCalendarMonth] = useState<string>();
  const session =
    history?.sessions.find(
      (item) => item._id === (selectedId ?? requestedSession),
    ) ?? history?.sessions.find((item) => item.status !== "Cancelled");
  const sessionLog = useQuery(
    api.classSessions.getStaffSessionLog,
    session && session.status !== "Cancelled"
      ? { sessionId: session._id }
      : "skip",
  );
  const teacher = profile?.status === "ready" && !profile.isAdmin;
  const actions = (
    <>
      <Link className="button secondary" href="/aulas">
        ← Voltar
      </Link>
      {history?.canManageSchedule && (
        <a className="button secondary" href="#alteracoes-programacao">
          Alterar programação
        </a>
      )}
      {history?.isAdmin && (
        <Link className="button primary" href={`/aulas/${classId}/editar`}>
          Editar aula
        </Link>
      )}
    </>
  );

  return (
    <AdminShell
      title="Detalhes da Aula"
      breadcrumb="Aulas / Detalhes"
      actions={actions}
      teacher={teacher}
    >
      <main className="academy-content">
        {history === undefined ? (
          <p role="status">Carregando histórico de aulas...</p>
        ) : !history ? (
          <p>Aula não encontrada ou indisponível para sua conta.</p>
        ) : (
          <div className="class-details-layout">
            <div className="class-details-history">
              <section className="academy-card">
                <header>
                  <h2>{history.title}</h2>
                </header>
                <ClassHistoryCalendar
                  classId={classId}
                  history={history}
                  selected={session}
                  month={
                    calendarMonth ??
                    (session?.sessionDate ?? history.today).slice(0, 7)
                  }
                  onMonthChange={setCalendarMonth}
                  onSelect={setSelectedId}
                />
              </section>
              {session && sessionLog?.groupPhotoUpdatedAt != null && (
                <ClassSessionPhoto
                  key={`${session._id}:${sessionLog.groupPhotoUpdatedAt}`}
                  sessionId={session._id}
                  uploadedAt={sessionLog.groupPhotoUpdatedAt}
                  alt={`Turma de ${history.title} em ${dateLabel(session.sessionDate)}`}
                />
              )}
              {history.canRecord && (
                <RegisterClassDate
                  classId={classId}
                  today={history.today}
                  onRegistered={(id) => {
                    setSelectedId(id);
                    setCalendarMonth(undefined);
                  }}
                />
              )}
            </div>
            <div className="class-details-day">
              {session?.originalSessionDate &&
                session.originalStartsAt !== undefined && (
                  <p>
                    Horário original · {dateLabel(session.originalSessionDate)},{" "}
                    {hour.format(session.originalStartsAt)}
                  </p>
                )}
              {session && session.status !== "Cancelled" && (
                <SessionRecord
                  key={session._id}
                  sessionId={session._id}
                  data={sessionLog}
                  date={session.sessionDate}
                  title={history.title}
                  startsAt={session.startsAt}
                />
              )}
              {history.canManageSchedule && (
                <ClassScheduleChanges
                  classId={classId}
                  today={history.today}
                  nextDate={history.nextScheduleDate}
                />
              )}
            </div>
          </div>
        )}
      </main>
    </AdminShell>
  );
}
