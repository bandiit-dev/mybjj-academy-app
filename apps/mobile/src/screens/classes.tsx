import { useAction, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { Pressable, View } from "react-native";
import {
  ActionFooter,
  AppBadge,
  AppButton,
  AppCard,
  AppChoose,
  AppDate,
  AppField,
  AppHeader,
  AppPage,
  AppTabs,
  AppText,
  AppTime,
  Art,
  Symbol,
  appColors,
  appLayout,
} from "@/components/app-version";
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
  monthName,
  offsetMonth,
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

const historyFilters = [
  { value: "all", label: "Sessões" },
  { value: "Scheduled", label: "Pendentes" },
  { value: "Completed", label: "Registradas" },
  { value: "Cancelled", label: "Canceladas" },
] as const;

export function ClassHistory({ id }: { id: Id<"classes"> }) {
  const router = useRouter();
  const today = useToday();
  const currentMonth = today.slice(0, 7);
  const [selection, setSelection] = useState<string>();
  const month = selection ?? currentMonth;
  const [filter, setFilter] =
    useState<(typeof historyFilters)[number]["value"]>("all");
  const result = useQuery(api.classSessions.getStaffClassHistory, {
    classId: id,
  });
  const template = useQuery(api.classes.getClassById, { classId: id });
  const summary = useQuery(
    api.classSessions.getStaffClassMonthSummary,
    result ? { classId: id, month } : "skip",
  );
  const dates = useQuery(
    api.classSessions.getStaffClassCalendar,
    result?.canRecord ? { classId: id, month } : "skip",
  );
  const record = useMutation(api.classSessions.recordClassDate);
  const task = useTask();
  if (result === undefined) return <Pending />;
  if (!result)
    return (
      <AppPage header={<AppHeader back title="Histórico da aula" />}>
        <AppText>Aula indisponível.</AppText>
      </AppPage>
    );

  const days = template?.weekDays
    .map((day) => dayLabels[WEEK_DAYS.indexOf(day)])
    .join(", ");
  const description =
    template &&
    [
      days,
      template.startHour +
        " (" +
        (/^\d+$/.test(template.duration)
          ? template.duration + " min"
          : template.duration) +
        ")",
    ]
      .filter(Boolean)
      .join(" · ");
  const sessions = result.sessions.filter(
    (item) =>
      item.sessionDate.startsWith(month) &&
      (filter === "all" || item.status === filter),
  );
  const descriptions = new Map(summary?.map((item) => [item.id, item]));

  return (
    <AppPage
      header={
        <AppHeader
          back
          title={
            template
              ? (template.classType === "GI" ? "GI" : "NO-GI") +
                " · " +
                (template.level === "Advanced" ? "Avançados" : "Fundamentos")
              : result.title
          }
          subtitle={description ?? undefined}
          trailing={
            result.isAdmin && (
              <AppButton
                compact
                secondary
                label="Editar"
                icon={<Art name="edit" />}
                onPress={() =>
                  router.push({ pathname: "/aula/editar", params: { id } })
                }
              />
            )
          }
        />
      }
      footer={<AppTabs active="/aulas" />}
    >
      <View style={appLayout.inline}>
        {result.canManageSchedule && (
          <AppButton
            style={appLayout.fill}
            secondary
            label="Programação"
            icon={<Art name="schedule" />}
            onPress={() =>
              router.push({
                pathname: "/aula/programacao",
                params: { id, date: result.nextScheduleDate },
              })
            }
          />
        )}
        {result.canRecord && (
          <View style={appLayout.fill}>
            <Choose
              label="Datas disponíveis para registro"
              hideLabel
              options={(dates ?? []).map((date) => ({
                label: dateLabel(date),
                value: date,
              }))}
              renderTrigger={(_, open) => (
                <AppButton
                  label="Registrar data"
                  icon={<Art name="register" />}
                  disabled={task.busy}
                  onPress={open}
                />
              )}
              onChange={(date) =>
                void task.run(async () => {
                  const sessionId = await record({
                    classId: id,
                    date,
                    prepareOnly: true,
                  });
                  router.push({
                    pathname: "/sessao/[id]",
                    params: { id: sessionId },
                  });
                })
              }
            />
          </View>
        )}
      </View>
      <Notice error={task.error} />
      <View style={appLayout.between}>
        <View
          style={[
            appLayout.inline,
            {
              gap: 0,
              borderWidth: 1,
              borderColor: appColors.border,
              borderRadius: 12,
              backgroundColor: appColors.card,
            },
          ]}
        >
          <Pressable
            style={historyDateButton}
            accessibilityRole="button"
            accessibilityLabel="Mês anterior"
            onPress={() => setSelection(offsetMonth(month, -1))}
          >
            <Art name="previousMonth" />
          </Pressable>
          <AppText tone="heading">{monthName(month)}</AppText>
          <Pressable
            style={[
              historyDateButton,
              month === currentMonth && { opacity: 0.35 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Próximo mês"
            disabled={month === currentMonth}
            onPress={() => setSelection(offsetMonth(month, 1))}
          >
            <Art name="nextMonth" />
          </Pressable>
        </View>
        <AppChoose
          compact
          label="Filtrar sessões"
          icon="filterDropdown"
          value={filter}
          options={historyFilters}
          onChange={setFilter}
        />
      </View>
      {sessions.map((session) => {
        const cancelled = session.status === "Cancelled";
        const completed = session.status === "Completed";
        const info = descriptions.get(session._id);
        const detail = [
          info?.teacherNames.length
            ? "Prof. " + info.teacherNames.join(", ")
            : null,
          info && !cancelled
            ? completed
              ? info.present +
                (info.present === 1 ? " aluno presente" : " alunos presentes")
              : info.pending +
                (info.pending === 1
                  ? " confirmação aguardando"
                  : " confirmações aguardando")
            : null,
          cancelled ? "Cancelada na programação da aula" : null,
        ]
          .filter(Boolean)
          .join(" · ");
        return (
          <Pressable
            key={session._id}
            disabled={cancelled}
            accessibilityRole={cancelled ? undefined : "button"}
            onPress={() =>
              router.push({
                pathname: "/sessao/[id]",
                params: { id: session._id },
              })
            }
          >
            <AppCard style={[appLayout.inline, { padding: 16, gap: 12 }]}>
              <View style={[appLayout.fill, { gap: 4 }]}>
                <View style={[appLayout.inline, { flexWrap: "wrap" }]}>
                  <AppText tone="mono">
                    {dateLabel(session.sessionDate)} ·{" "}
                    {hour.format(session.startsAt)}
                  </AppText>
                  <AppBadge
                    tone={
                      cancelled ? "danger" : completed ? "positive" : "warning"
                    }
                  >
                    {cancelled
                      ? "Cancelada"
                      : completed
                        ? "Registrada"
                        : "Pendente"}
                  </AppBadge>
                </View>
                {!!detail && <AppText tone="small">{detail}</AppText>}
              </View>
              {cancelled ? (
                <Symbol name="cancelled" size={16} />
              ) : (
                <Art name="next" />
              )}
            </AppCard>
          </Pressable>
        );
      })}
      {!sessions.length && (
        <AppCard>
          <AppText tone="small">
            Nenhuma sessão neste mês com o filtro selecionado.
          </AppText>
        </AppCard>
      )}
    </AppPage>
  );
}

const historyDateButton = {
  width: 42,
  height: 40,
  alignItems: "center",
  justifyContent: "center",
} as const;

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
  const [selection, setSelection] = useState(initialDate);
  const history = useQuery(api.classSessions.getStaffClassHistory, {
    classId: id,
  });
  const upcoming = useQuery(api.classSessions.getStaffUpcomingOccurrences, {
    classId: id,
    refreshDay: today,
  });
  const template = useQuery(api.classes.getClassById, { classId: id });
  const units = useQuery(api.unities.getAllUnities, {});
  const date =
    selection ?? upcoming?.[0]?.date ?? history?.nextScheduleDate ?? today;
  const data = useQuery(api.classSessions.getStaffScheduleOccurrence, {
    classId: id,
    date,
  });
  const subtitle = [
    history?.title,
    units
      ?.filter((item) => template?.unityIds.includes(item._id))
      .map((item) => item.name || item.address)
      .join(", "),
  ]
    .filter(Boolean)
    .join(" · ");
  const picker = (
    <>
      <AppCard
        style={[
          appLayout.inline,
          { padding: 12, alignItems: "flex-start", marginBottom: 8 },
        ]}
      >
        <Art name="info" />
        <AppText tone="small" style={appLayout.fill}>
          As alterações abaixo valem apenas para a ocorrência selecionada. A
          programação semanal segue igual para as outras datas.
        </AppText>
      </AppCard>
      <View style={appLayout.group}>
        <View style={appLayout.between}>
          <AppText tone="heading" style={appLayout.fill}>
            1. Selecione uma ocorrência futura
          </AppText>
          <DateField
            label="Escolher outra data"
            hideLabel
            value={date}
            onChange={setSelection}
            renderTrigger={(_, open) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Escolher outra data"
                onPress={open}
                hitSlop={6}
              >
                <Symbol name="calendar" size={18} />
              </Pressable>
            )}
          />
        </View>
        {upcoming?.map((item) => (
          <Pressable
            key={item.date}
            accessibilityRole="radio"
            accessibilityState={{ checked: item.date === date }}
            onPress={() => setSelection(item.date)}
          >
            <AppCard
              style={[
                appLayout.inline,
                {
                  padding: 12,
                  borderColor:
                    item.date === date ? appColors.black : appColors.border,
                },
              ]}
            >
              {item.date === date ? (
                <Art name="radioOn" />
              ) : (
                <Symbol name="radio" size={16} />
              )}
              <View style={appLayout.fill}>
                <AppText tone="mono">
                  {dayLabels[new Date(item.date + "T12:00:00Z").getUTCDay()]},{" "}
                  {dateLabel(item.date)} · {hour.format(item.startsAt)}
                </AppText>
                {!!item.teacherNames.length && (
                  <AppText tone="small">
                    Prof. {item.teacherNames.join(", ")}
                  </AppText>
                )}
              </View>
            </AppCard>
          </Pressable>
        ))}
        {upcoming && !upcoming.some((item) => item.date === date) && (
          <AppText tone="monoSmall">{dateLabel(date)}</AppText>
        )}
      </View>
    </>
  );

  const header = (
    <AppHeader back title="Alterar programação" subtitle={subtitle} />
  );
  if (data?.kind === "occurrence")
    return (
      <OccurrenceForm
        key={date + data.revision}
        id={id}
        date={date}
        data={data}
        header={header}
        picker={picker}
      />
    );
  return (
    <AppPage header={header}>
      {picker}
      <AppText tone="small">
        {data === undefined
          ? "Buscando ocorrência…"
          : data?.kind === "ambiguous"
            ? "Há mais de uma ocorrência nesta data."
            : "Nenhuma ocorrência disponível nesta data."}
      </AppText>
    </AppPage>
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
  header,
  picker,
}: {
  data: OccurrenceData;
  id: Id<"classes">;
  date: string;
  header: ReactNode;
  picker: ReactNode;
}) {
  const [nextDate, setDate] = useState(data.date);
  const [time, setTime] = useState(hour.format(data.startsAt));
  const [teacher, setTeacher] = useState<Id<"teachers"> | "regular">(
    data.substituteTeacherId ?? "regular",
  );
  const [cancelled, setCancelled] = useState(false);
  const change = useMutation(api.classSessions.changeStaffScheduleOccurrence);
  const router = useRouter();
  const task = useTask();
  const save = () =>
    void task.run(async () => {
      await change({
        classId: id,
        date,
        revision: data.revision,
        sessionId: data.sessionId,
        change: cancelled
          ? { type: "cancel" }
          : {
              type: "update",
              date: nextDate,
              startTime: time,
              substituteTeacherId: teacher === "regular" ? null : teacher,
            },
      });
      router.back();
    });
  return (
    <AppPage
      header={header}
      footer={
        data.canEdit && (
          <ActionFooter>
            <AppButton
              label={task.busy ? "Salvando…" : "Confirmar alteração"}
              disabled={task.busy}
              onPress={() =>
                cancelled
                  ? confirm(
                      "Cancelar aula?",
                      "A alteração vale somente para esta ocorrência.",
                      save,
                    )
                  : save()
              }
            />
          </ActionFooter>
        )
      }
    >
      {picker}
      {data.canEdit ? (
        <View style={[appLayout.group, { marginTop: 8 }]}>
          <AppText tone="heading">2. O que deseja fazer?</AppText>
          <View style={[appLayout.inline, scheduleSegment]}>
            {[
              { label: "Ajustar data/prof.", cancel: false },
              { label: "Cancelar aula", cancel: true },
            ].map((option) => (
              <Pressable
                key={option.label}
                accessibilityRole="tab"
                accessibilityState={{ selected: cancelled === option.cancel }}
                style={[
                  appLayout.fill,
                  scheduleSegmentChoice,
                  cancelled === option.cancel && {
                    backgroundColor: appColors.card,
                  },
                ]}
                onPress={() => setCancelled(option.cancel)}
              >
                <AppText tone="caption">{option.label}</AppText>
              </Pressable>
            ))}
          </View>
          <AppCard>
            {cancelled ? (
              <AppText tone="small">
                Cancelar a aula de {dateLabel(data.date)} às{" "}
                {hour.format(data.startsAt)}.
              </AppText>
            ) : (
              <>
                <View style={[appLayout.inline, { alignItems: "flex-end" }]}>
                  <View style={appLayout.fill}>
                    <AppDate
                      label="Nova data"
                      value={nextDate}
                      onChange={setDate}
                    />
                  </View>
                  <View style={appLayout.fill}>
                    <AppTime
                      label="Novo horário"
                      value={time}
                      onChange={setTime}
                    />
                  </View>
                </View>
                <AppChoose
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
              </>
            )}
          </AppCard>
        </View>
      ) : (
        <AppText tone="small">
          {data.status === "Cancelled"
            ? "Aula cancelada."
            : "Esta ocorrência não está disponível para edição."}
        </AppText>
      )}
      <Notice error={task.error} />
    </AppPage>
  );
}

const scheduleSegment = {
  minHeight: 46,
  padding: 4,
  borderWidth: 1,
  borderRadius: 12,
  borderColor: appColors.border,
  backgroundColor: appColors.pill,
} as const;
const scheduleSegmentChoice = {
  minHeight: 36,
  borderRadius: 8,
  alignItems: "center",
  justifyContent: "center",
} as const;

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
      <AppPage header={<AppHeader back title="Aula recorrente" />}>
        <AppText>Aula indisponível.</AppText>
      </AppPage>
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
  const save = () =>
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
    });
  return (
    <AppPage
      header={
        <AppHeader
          back
          title={item ? "Editar aula recorrente" : "Nova aula recorrente"}
          subtitle="Administrador · Grade semanal"
        />
      }
      footer={
        <ActionFooter>
          <AppButton
            label={task.busy ? "Salvando…" : "Salvar aula"}
            disabled={task.busy || !gym || !unit || !days.length}
            onPress={save}
          />
        </ActionFooter>
      }
    >
      <AppChoose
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
            label: item.name || item.address,
          }))}
      />
      <View style={appLayout.group}>
        <AppText tone="label">Modalidade</AppText>
        <View style={appLayout.inline}>
          {CLASS_TYPES.map((value) => (
            <AppButton
              key={value}
              style={appLayout.fill}
              label={value === "GI" ? "GI (Kimono)" : "NO-GI"}
              selected={type === value}
              secondary={type !== value}
              onPress={() => setType(value)}
            />
          ))}
        </View>
      </View>
      <AppChoose
        label="Nível"
        value={level}
        onChange={setLevel}
        options={CLASS_LEVELS.map((value) => ({
          value,
          label: value === "Beginner" ? "Iniciante" : "Avançados",
        }))}
      />
      <View style={[appLayout.inline, { alignItems: "flex-end" }]}>
        <View style={appLayout.fill}>
          <AppTime
            label="Horário de início"
            value={start}
            onChange={setStart}
          />
        </View>
        <View style={appLayout.fill}>
          <AppField
            label="Duração (min)"
            mono
            value={duration}
            onChangeText={setDuration}
            keyboardType="number-pad"
          />
        </View>
      </View>
      <View style={appLayout.group}>
        <AppText tone="label">Dias da semana</AppText>
        <View style={[appLayout.inline, { gap: 4 }]}>
          {WEEK_DAYS.map((day, index) => (
            <Pressable
              key={day}
              accessibilityRole="checkbox"
              accessibilityLabel={dayLabels[index]}
              accessibilityState={{ checked: days.includes(day) }}
              style={[
                weekdayButton,
                {
                  backgroundColor: days.includes(day)
                    ? appColors.black
                    : appColors.card,
                },
              ]}
              onPress={() =>
                setDays((value) =>
                  value.includes(day)
                    ? value.filter((item) => item !== day)
                    : [...value, day],
                )
              }
            >
              <AppText
                tone="caption"
                style={{
                  color: days.includes(day) ? appColors.card : appColors.ink,
                }}
              >
                {dayLabels[index].slice(0, 3)}
              </AppText>
            </Pressable>
          ))}
        </View>
      </View>
      <View style={appLayout.group}>
        <AppText tone="label">Professores vinculados</AppText>
        <AppCard style={{ gap: 0, padding: 0 }}>
          {eligible.map((teacher, index) => {
            const isSelected = assigned.includes(teacher._id);
            return (
              <Pressable
                key={teacher._id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isSelected }}
                style={[
                  appLayout.inline,
                  { padding: 12, minHeight: 56 },
                  index < eligible.length - 1 && appLayout.divider,
                ]}
                onPress={() =>
                  setAssigned((ids) =>
                    ids.includes(teacher._id)
                      ? ids.filter((id) => id !== teacher._id)
                      : [...ids, teacher._id],
                  )
                }
              >
                <View style={appLayout.fill}>
                  <AppText tone="heading">{teacher.name}</AppText>
                  <AppText tone="small">
                    {["Faixa " + BELT_LABELS[teacher.belt], teacher.role]
                      .filter(Boolean)
                      .join(" · ")}
                  </AppText>
                </View>
                {isSelected ? (
                  <Art name="selected" />
                ) : (
                  <Symbol name="radio" size={16} />
                )}
              </Pressable>
            );
          })}
          {!eligible.length && (
            <AppText tone="small" style={{ padding: 12 }}>
              Selecione uma unidade com professores cadastrados.
            </AppText>
          )}
        </AppCard>
      </View>
      <Notice error={task.error} />
    </AppPage>
  );
}

const weekdayButton = {
  flex: 1,
  minHeight: 44,
  alignItems: "center",
  justifyContent: "center",
  borderRadius: 8,
  borderWidth: 1,
  borderColor: appColors.border,
} as const;
