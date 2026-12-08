import { useAction, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Button,
  Card,
  Choose,
  Copy,
  DateField,
  Field,
  Notice,
  Page,
  Pending,
  Row,
  SearchList,
  Title,
  confirm,
  useTask,
} from "@/components/ui";
import {
  PhotoPicker,
  PrivatePhoto,
  imageUri,
  type UploadPhoto,
} from "@/components/photo";
import {
  api,
  BELT_LABELS,
  CLASS_LEVELS,
  CLASS_TYPES,
  WEEK_DAYS,
  dateLabel,
  hour,
  useToday,
  type Doc,
  type Id,
} from "@/lib/data";
import { useProfile } from "@/lib/session";

export const dayLabels = [
  "Domingo",
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];
export function className(item: Pick<Doc<"classes">, "classType" | "level">) {
  return (
    (item.classType === "GI" ? "Gi" : "No-Gi") +
    " · " +
    (item.level === "Beginner" ? "Iniciante" : "Avançado")
  );
}

export function Classes() {
  const result = useQuery(api.classes.getStaffClasses, {});
  const router = useRouter();
  if (!result) return <Pending />;
  return (
    <SearchList
      title="Aulas da academia"
      data={result.classes}
      label={className}
      itemKey={(item) => item._id}
      action={
        result.isAdmin ? (
          <Button
            label="Nova aula"
            onPress={() => router.push("/aula/editar")}
          />
        ) : undefined
      }
      render={(item) => (
        <Row
          title={className(item)}
          detail={
            item.startHour +
            " · " +
            item.weekDays
              .map((day) => dayLabels[WEEK_DAYS.indexOf(day)])
              .join(", ")
          }
          onPress={() =>
            router.push({ pathname: "/aula/[id]", params: { id: item._id } })
          }
        />
      )}
    />
  );
}

export function ClassHistory({ id }: { id: Id<"classes"> }) {
  const result = useQuery(api.classSessions.getStaffClassHistory, {
    classId: id,
  });
  const today = useToday();
  const [date, setDate] = useState(today);
  const lookup = useQuery(
    api.classSessions.getStaffClassCalendar,
    result?.canRecord ? { classId: id, month: date.slice(0, 7) } : "skip",
  );
  const record = useMutation(api.classSessions.recordClassDate);
  const router = useRouter();
  const task = useTask();
  if (result === undefined) return <Pending />;
  if (!result)
    return (
      <Page>
        <Copy>Aula indisponível.</Copy>
      </Page>
    );
  const byDate = result.sessions.filter((session) =>
    session.sessionDate.startsWith(date.slice(0, 7)),
  );
  return (
    <Page>
      <Title>{result.title}</Title>
      {result.isAdmin && (
        <Button
          label="Editar aula recorrente"
          secondary
          onPress={() =>
            router.push({ pathname: "/aula/editar", params: { id } })
          }
        />
      )}
      {result.canManageSchedule && (
        <Button
          label="Alterações na programação"
          secondary
          onPress={() =>
            router.push({
              pathname: "/aula/programacao",
              params: { id, date: result.nextScheduleDate },
            })
          }
        />
      )}
      <Card title="Histórico de aulas">
        <DateField
          label="Mês em consulta"
          value={date}
          onChange={setDate}
          maximum={today}
        />
        {byDate.map((session) => (
          <Row
            key={session._id}
            title={
              dateLabel(session.sessionDate) +
              " · " +
              hour.format(session.startsAt)
            }
            detail={
              session.status === "Completed"
                ? "Registrada"
                : session.status === "Cancelled"
                  ? "Cancelada"
                  : "Pendente"
            }
            onPress={
              session.status === "Cancelled"
                ? undefined
                : () =>
                    router.push({
                      pathname: "/sessao/[id]",
                      params: { id: session._id },
                    })
            }
          />
        ))}
        {!byDate.length && <Copy>Nenhum registro neste mês.</Copy>}
      </Card>
      {result.canRecord && (
        <Card title="Registrar aula realizada">
          <Copy>
            Escolha uma aula já iniciada da programação que ainda não tem
            registro.
          </Copy>
          {lookup?.length ? (
            lookup.map((item) => (
              <Row
                key={item}
                title={dateLabel(item)}
                onPress={() =>
                  void task.run(async () => {
                    if (task.busy) return;
                    const idOfSession = await record({
                      classId: id,
                      date: item,
                      prepareOnly: true,
                    });
                    router.push({
                      pathname: "/sessao/[id]",
                      params: { id: idOfSession },
                    });
                  })
                }
              />
            ))
          ) : (
            <Copy>
              {lookup
                ? "Nenhuma data disponível neste mês."
                : "Buscando datas…"}
            </Copy>
          )}
          <Notice error={task.error} />
        </Card>
      )}
    </Page>
  );
}

export function SessionDetails({ id }: { id: Id<"classSessions"> }) {
  const data = useQuery(api.classSessions.getStaffSessionLog, {
    sessionId: id,
  });
  return data ? <SessionForm key={id} id={id} data={data} /> : <Pending />;
}

type Log = FunctionReturnType<typeof api.classSessions.getStaffSessionLog>;
function SessionForm({ id, data }: { id: Id<"classSessions">; data: Log }) {
  const [teacher, setTeacher] = useState<Id<"teachers"> | undefined>(
    data.leadTeacher?.id ?? data.viewerTeacherId ?? data.teachers[0]?.id,
  );
  const [notes, setNotes] = useState(data.notes);
  const [add, setAdd] = useState<Id<"students">[]>([]);
  const [photo, setPhoto] = useState<UploadPhoto>();
  const [saved, setSaved] = useState(false);
  const task = useTask();
  const save = useMutation(api.classSessions.saveStaffSessionLog);
  const savePhoto = useAction(api.classSessions.saveStaffSessionLogWithPhoto);
  const loadPhoto = useAction(api.classSessions.getStaffSessionPhoto);
  const removePhoto = useMutation(api.classSessions.removeStaffSessionPhoto);
  const mark = useMutation(api.classSessions.markStaffSessionPresences);
  const correct = useMutation(api.classSessions.correctStaffSessionAttendance);
  const available = new Map(
    [...data.teachers, ...data.eligibleTeachers].map((item) => [
      item.id,
      item.name,
    ]),
  );
  return (
    <Page>
      <Title>Registro da aula</Title>
      <Card title="Dados da sessão">
        {data.isAdmin && (
          <Choose
            label="Professor responsável"
            value={teacher}
            onChange={setTeacher}
            options={[...available].map(([value, label]) => ({ value, label }))}
          />
        )}
        <Field
          label="Observações da aula"
          value={notes}
          multiline
          onChangeText={(value) => {
            setNotes(value);
            setSaved(false);
          }}
        />
      </Card>
      <Card title="Foto da turma">
        {data.groupPhotoUpdatedAt != null && (
          <>
            <PrivatePhoto
              key={data.groupPhotoUpdatedAt}
              load={async () => {
                const bytes = await loadPhoto({ sessionId: id });
                return bytes && imageUri(bytes, "image/jpeg");
              }}
            />
            <Button
              label="Apagar foto"
              secondary
              disabled={task.busy}
              onPress={() =>
                confirm(
                  "Apagar foto?",
                  "A foto será removida deste registro.",
                  () =>
                    void task.run(() =>
                      removePhoto({
                        sessionId: id,
                        expectedUploadedAt: data.groupPhotoUpdatedAt!,
                      }),
                    ),
                )
              }
            />
          </>
        )}
        <PhotoPicker photo={photo} onChange={setPhoto} />
      </Card>
      <Card title="Presenças">
        {data.students.length === 0 && (
          <Copy>Nenhuma presença registrada.</Copy>
        )}
        {data.students.map((student) => (
          <Choose
            key={student.id}
            label={student.name + " · " + BELT_LABELS[student.belt]}
            value={student.status}
            options={[
              { value: "Present", label: "Presente" },
              { value: "Absent", label: "Ausente" },
              { value: "Unmarked", label: "Remover marcação" },
              ...(student.status === "Confirmed"
                ? [
                    {
                      value: "Confirmed" as const,
                      label: "Confirmada pelo aluno",
                    },
                  ]
                : []),
            ]}
            onChange={(status) => {
              if (status !== "Confirmed")
                void task.run(() =>
                  correct({ sessionId: id, studentId: student.id, status }),
                );
            }}
          />
        ))}
        {data.availableStudents.length > 0 && (
          <Choose
            label="Adicionar aluno presente"
            onChange={(studentId) =>
              setAdd((current) =>
                current.includes(studentId) ? current : [...current, studentId],
              )
            }
            options={data.availableStudents
              .filter((item) => !add.includes(item.id))
              .map((item) => ({ value: item.id, label: item.name }))}
          />
        )}
        {add.map((id) => (
          <Row
            key={id}
            title={
              data.availableStudents.find((item) => item.id === id)?.name ??
              "Aluno selecionado"
            }
            detail="Toque para remover da seleção"
            onPress={() => setAdd(add.filter((item) => item !== id))}
          />
        ))}
        {!!add.length && (
          <Button
            label="Marcar selecionados como presentes"
            disabled={task.busy}
            onPress={() =>
              void task.run(async () => {
                await mark({ sessionId: id, studentIds: add });
                setAdd([]);
              })
            }
          />
        )}
      </Card>
      <Notice error={task.error} />
      {saved && <Copy>Registro salvo.</Copy>}
      <Button
        label="Salvar registro"
        disabled={task.busy}
        onPress={() =>
          void task.run(async () => {
            const params = {
              sessionId: id,
              notes,
              ledByTeacherId: data.isAdmin ? teacher : undefined,
            };
            if (photo) await savePhoto({ ...params, base64: photo.base64 });
            else await save(params);
            setSaved(true);
            setPhoto(undefined);
          })
        }
      />
    </Page>
  );
}

export function Occurrence({
  id,
  initialDate,
}: {
  id: Id<"classes">;
  initialDate?: string;
}) {
  const today = useToday();
  const [date, setDate] = useState(initialDate ?? today);
  const data = useQuery(api.classSessions.getStaffScheduleOccurrence, {
    classId: id,
    date,
  });
  return (
    <Page>
      <Title>Alterações na programação</Title>
      <DateField label="Data da ocorrência" value={date} onChange={setDate} />
      {data === undefined ? (
        <Copy>Buscando ocorrência…</Copy>
      ) : data?.kind === "occurrence" ? (
        <OccurrenceForm
          key={date + data.revision}
          id={id}
          date={date}
          data={data}
        />
      ) : (
        <Copy>Nenhuma ocorrência disponível nesta data.</Copy>
      )}
    </Page>
  );
}

type OccurrenceData = Extract<
  NonNullable<
    FunctionReturnType<typeof api.classSessions.getStaffScheduleOccurrence>
  >,
  { kind: "occurrence" }
>;
function OccurrenceForm({
  data,
  id,
  date,
}: {
  data: OccurrenceData;
  id: Id<"classes">;
  date: string;
}) {
  const [nextDate, setDate] = useState(data.date);
  const [time, setTime] = useState(hour.format(data.startsAt));
  const [teacher, setTeacher] = useState<Id<"teachers"> | "regular">(
    data.substituteTeacherId ?? "regular",
  );
  const change = useMutation(api.classSessions.changeStaffScheduleOccurrence);
  const task = useTask();
  const args = {
    classId: id,
    date,
    revision: data.revision,
    sessionId: data.sessionId,
  };
  return (
    <Card title={dateLabel(data.date) + " · " + hour.format(data.startsAt)}>
      <Copy>{data.teacherNames.join(", ")}</Copy>
      {data.canEdit ? (
        <>
          <DateField label="Nova data" value={nextDate} onChange={setDate} />
          <Field
            label="Horário de início (HH:MM)"
            value={time}
            onChangeText={setTime}
          />
          <Choose
            label="Professor substituto"
            value={teacher}
            onChange={setTeacher}
            options={[
              { value: "regular", label: "Professores da programação" },
              ...data.teachers.map((item) => ({
                value: item._id,
                label: item.name,
              })),
            ]}
          />
          <Button
            label="Salvar alteração"
            disabled={task.busy}
            onPress={() =>
              void task.run(() =>
                change({
                  ...args,
                  change: {
                    type: "update",
                    date: nextDate,
                    startTime: time,
                    substituteTeacherId: teacher === "regular" ? null : teacher,
                  },
                }),
              )
            }
          />
          <Button
            label="Cancelar aula"
            secondary
            disabled={task.busy}
            onPress={() =>
              confirm(
                "Cancelar aula?",
                "A alteração vale somente para esta ocorrência.",
                () =>
                  void task.run(() =>
                    change({ ...args, change: { type: "cancel" } }),
                  ),
              )
            }
          />
        </>
      ) : (
        <Copy>
          {data.status === "Cancelled"
            ? "Aula cancelada."
            : "Esta ocorrência não está disponível para edição."}
        </Copy>
      )}
      <Notice error={task.error} />
    </Card>
  );
}

export function ClassEditor({ id }: { id?: Id<"classes"> }) {
  const item = useQuery(
    api.classes.getClassById,
    id ? { classId: id } : "skip",
  );
  const teachers = useQuery(api.teachers.getAllTeachers, {});
  const units = useQuery(api.unities.getAllUnities, {});
  if (!teachers || !units || (id && item === undefined)) return <Pending />;
  if (id && !item)
    return (
      <Page>
        <Copy>Aula indisponível.</Copy>
      </Page>
    );
  return (
    <ClassFields
      key={id ?? "nova"}
      item={item ?? undefined}
      teachers={teachers}
      units={units}
    />
  );
}

function ClassFields({
  item,
  teachers,
  units,
}: {
  item?: Doc<"classes">;
  teachers: FunctionReturnType<typeof api.teachers.getAllTeachers>;
  units: Doc<"unities">[];
}) {
  const active = useProfile();
  const [unit, setUnit] = useState<Id<"unities"> | undefined>(
    item?.unityIds[0],
  );
  const [assigned, setAssigned] = useState(item?.teacherIds ?? []);
  const [days, setDays] = useState(item?.weekDays ?? []);
  const [type, setType] = useState(item?.classType ?? "GI");
  const [level, setLevel] = useState(item?.level ?? "Beginner");
  const [start, setStart] = useState(item?.startHour ?? "19:00");
  const [duration, setDuration] = useState(item?.duration ?? "60");
  const create = useMutation(api.classes.createClass);
  const update = useMutation(api.classes.updateClass);
  const router = useRouter();
  const task = useTask();
  const gym = units.find((item) => item._id === unit)?.gymId;
  const eligible = gym ? teachers : [];
  return (
    <Page>
      <Title>{item ? "Editar aula" : "Nova aula"}</Title>
      <Card title="Programação">
        <Choose
          label="Unidade"
          value={unit}
          onChange={setUnit}
          options={units
            .filter(
              (item) =>
                item.gymId &&
                (!active.activeGymId || item.gymId === active.activeGymId),
            )
            .map((item) => ({
              value: item._id,
              label: item.name ?? item.address,
            }))}
        />
        <Choose
          label="Modalidade"
          value={type}
          onChange={setType}
          options={CLASS_TYPES.map((value) => ({
            value,
            label: value === "GI" ? "Gi" : "No-Gi",
          }))}
        />
        <Choose
          label="Nível"
          value={level}
          onChange={setLevel}
          options={CLASS_LEVELS.map((value) => ({
            value,
            label: value === "Beginner" ? "Iniciante" : "Avançado",
          }))}
        />
        <Field label="Início (HH:MM)" value={start} onChangeText={setStart} />
        <Field
          label="Duração (minutos)"
          value={duration}
          onChangeText={setDuration}
          keyboardType="number-pad"
        />
      </Card>
      <Card title="Dias da semana">
        {WEEK_DAYS.map((day, i) => (
          <Button
            key={day}
            label={dayLabels[i]}
            secondary={!days.includes(day)}
            onPress={() =>
              setDays((value) =>
                value.includes(day)
                  ? value.filter((item) => item !== day)
                  : [...value, day],
              )
            }
          />
        ))}
      </Card>
      <Card title="Professores">
        {eligible.map((teacher) => (
          <Button
            key={teacher._id}
            label={teacher.name}
            secondary={!assigned.includes(teacher._id)}
            onPress={() =>
              setAssigned((ids) =>
                ids.includes(teacher._id)
                  ? ids.filter((id) => id !== teacher._id)
                  : [...ids, teacher._id],
              )
            }
          />
        ))}
        {!eligible.length && (
          <Copy>Selecione uma unidade com professores cadastrados.</Copy>
        )}
      </Card>
      <Notice error={task.error} />
      <Button
        label="Salvar aula"
        disabled={task.busy || !gym || !unit || !days.length}
        onPress={() =>
          void task.run(async () => {
            if (!gym || !unit) return;
            if (
              !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(start) ||
              (duration !== item?.duration &&
                (!/^\d+$/.test(duration) || Number(duration) < 1))
            )
              throw new Error("Confira o horário e a duração.");
            const fields = {
              classType: type,
              level,
              startHour: start,
              duration,
              weekDays: days,
              gymIds: item?.unityIds[0] === unit ? item.gymIds : [gym],
              unityIds: item?.unityIds[0] === unit ? item.unityIds : [unit],
              teacherIds: assigned.filter((id) =>
                eligible.some((teacher) => teacher._id === id),
              ),
            };
            if (!fields.teacherIds.length)
              throw new Error("Selecione pelo menos um professor.");
            if (item) await update({ classId: item._id, ...fields });
            else await create(fields);
            router.back();
          })
        }
      />
    </Page>
  );
}
