import { useAction, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Button,
  Card,
  Copy,
  DateField,
  Notice,
  Page,
  Pending,
  Row,
  Title,
  confirm,
  useTask,
} from "@/components/ui";
import { PrivatePhoto, imageUri } from "@/components/photo";
import {
  api,
  BELT_LABELS,
  dateLabel,
  hour,
  offset,
  useToday,
} from "@/lib/data";
import { Profiles } from "@/lib/session";

type Overview = FunctionReturnType<typeof api.studentPortal.getOverview>;
type Entry = Overview["classes"][number];
const paymentStatus = {
  paid: "Em dia",
  pending: "Em aberto",
  overdue: "Em atraso",
  inactive: "Inativo",
  upcoming: "A iniciar",
};

function ClassEntry({
  entry,
  date,
  today,
}: {
  entry: Entry;
  date: string;
  today: string;
}) {
  const stamp =
    hour.format(entry.startsAt) +
    (entry.endsAt ? " – " + hour.format(entry.endsAt) : "");
  const attend = useMutation(api.studentPortal.confirmClass);
  const cancel = useMutation(api.enrollments.cancelEnrollment);
  const task = useTask();
  const locked =
    date > today ||
    entry.scheduleStatus === "Cancelled" ||
    entry.attendance !== null;
  return (
    <Card title={entry.title}>
      <Copy>{[stamp, ...entry.units, ...entry.teachers].join(" · ")}</Copy>
      {entry.scheduleStatus === "Cancelled" ? (
        <Copy>Aula cancelada</Copy>
      ) : entry.attendance ? (
        <Copy>
          {entry.attendance === "Present"
            ? "Presença registrada pela equipe"
            : "Falta registrada pela equipe"}
        </Copy>
      ) : null}
      {!locked &&
        (entry.confirmed && entry.sessionId ? (
          <Button
            label="Remover presença"
            secondary
            disabled={task.busy}
            onPress={() =>
              confirm(
                "Remover presença?",
                entry.title,
                () =>
                  void task.run(() =>
                    cancel({
                      classSessionId: entry.sessionId!,
                      studentId: entry.studentId,
                    }),
                  ),
              )
            }
          />
        ) : (
          <Button
            label="Confirmar presença"
            disabled={task.busy}
            onPress={() =>
              void task.run(() =>
                attend(
                  entry.sessionId
                    ? { sessionId: entry.sessionId, studentId: entry.studentId }
                    : {
                        classId: entry.classId,
                        date,
                        studentId: entry.studentId,
                      },
                ),
              )
            }
          />
        ))}
      <Notice error={task.error} />
    </Card>
  );
}

function ScheduleEntries({
  entries,
  date,
  today,
}: {
  entries: Entry[];
  date: string;
  today: string;
}) {
  return entries.length ? (
    entries.map((entry) => (
      <ClassEntry
        key={entry.sessionId ?? entry.classId}
        entry={entry}
        date={date}
        today={today}
      />
    ))
  ) : (
    <Copy>Nenhuma aula nesta data.</Copy>
  );
}

export function StudentHome() {
  const today = useToday();
  const overview = useQuery(api.studentPortal.getOverview, {
    refreshDay: today,
  });
  const router = useRouter();
  if (!overview) return <Pending />;
  return (
    <Page>
      <Title>Olá, {overview.profile.name.split(" ")[0]}.</Title>
      <Card title="Esta semana">
        <Copy>
          {overview.week.total}{" "}
          {overview.week.total === 1
            ? "presença registrada"
            : "presenças registradas"}
        </Copy>
        {overview.week.days.map((day) => (
          <Row
            key={day.date}
            title={dateLabel(day.date)}
            detail={day.attended ? "Presente" : undefined}
            onPress={() =>
              router.push({ pathname: "/aulas", params: { dia: day.date } })
            }
          />
        ))}
      </Card>
      <Title>Aulas de hoje</Title>
      <ScheduleEntries
        entries={overview.classes}
        date={overview.today}
        today={today}
      />
    </Page>
  );
}

export function StudentSchedule({ initialDate }: { initialDate?: string }) {
  const today = useToday();
  const [chosen, setChosen] = useState<string>();
  const date = chosen ?? initialDate ?? today;
  const entries = useQuery(api.studentPortal.getSchedule, { date });
  return (
    <Page>
      <Title>Agenda</Title>
      <Card>
        <DateField label="Dia da aula" value={date} onChange={setChosen} />
        <Button
          label="Dia anterior"
          secondary
          onPress={() => setChosen(offset(date, -1))}
        />
        <Button
          label="Próximo dia"
          secondary
          onPress={() => setChosen(offset(date, 1))}
        />
      </Card>
      {entries ? (
        <ScheduleEntries entries={entries} date={date} today={today} />
      ) : (
        <Copy>Buscando aulas…</Copy>
      )}
    </Page>
  );
}

export function StudentProfile() {
  const today = useToday();
  const data = useQuery(api.studentPortal.getOverview, { refreshDay: today });
  const graduation = useQuery(
    api.graduations.getMyGraduation,
    data ? { studentId: data.profile.studentId } : "skip",
  );
  const photo = useAction(api.studentPhotos.read);
  if (!data) return <Pending />;
  return (
    <Page>
      <Title>{data.profile.name}</Title>
      <Card title="Meu cadastro">
        <Copy>
          Faixa {BELT_LABELS[data.profile.belt]} · {data.profile.degree} grau(s)
        </Copy>
        {!!data.profile.email && <Copy>{data.profile.email}</Copy>}
        {!!data.profile.phone && <Copy>{data.profile.phone}</Copy>}
        {!!data.profile.picture && (
          <PrivatePhoto
            key={data.profile.studentId}
            load={async () => {
              const result = await photo({ studentId: data.profile.studentId });
              return result && imageUri(result.bytes, result.contentType);
            }}
          />
        )}
      </Card>
      <Card title="Graduação">
        {graduation ? (
          <>
            <Copy>Faixa atual desde {dateLabel(graduation.beltStartedOn)}</Copy>
            {graduation.awards.map((award) => (
              <Row
                key={award.id}
                title={award.degree + "º grau"}
                detail={dateLabel(award.date)}
              />
            ))}
          </>
        ) : (
          <Copy>Nenhum registro de graduação.</Copy>
        )}
      </Card>
      <Card title={data.payments.type}>
        <Row
          title={paymentStatus[data.payments.status]}
          detail={
            data.payments.dueDate
              ? "Vencimento em " + dateLabel(data.payments.dueDate)
              : undefined
          }
        />
        <Copy>Último pagamento {dateLabel(data.payments.lastPayment)}</Copy>
      </Card>
      <Profiles />
    </Page>
  );
}
