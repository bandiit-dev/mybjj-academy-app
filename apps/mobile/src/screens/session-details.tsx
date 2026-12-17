import Ionicons from "@expo/vector-icons/Ionicons";
import { useAction, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useState } from "react";
import { Modal, Pressable, View } from "react-native";
import {
  ActionFooter,
  AppBadge,
  AppButton,
  AppCard,
  AppChoose,
  AppField,
  AppHeader,
  AppList,
  AppPage,
  AppText,
  appColors,
  appLayout,
} from "@/components/app-version";
import { BeltGraphic } from "@/components/belt-graphic";
import { PhotoReport } from "@/components/photo-report";
import {
  Photo,
  imageUri,
  pickPhoto,
  type UploadPhoto,
} from "@/components/photo";
import { Notice, Pending, confirm, useTask } from "@/components/ui";
import { api, BELT_LABELS, dateLabel, hour, type Id } from "@/lib/data";

type Log = FunctionReturnType<typeof api.classSessions.getStaffSessionLog>;

export function SessionDetails({ id }: { id: Id<"classSessions"> }) {
  const data = useQuery(api.classSessions.getStaffSessionLog, {
    sessionId: id,
  });
  return data ? <SessionForm key={id} id={id} data={data} /> : <Pending />;
}

function SessionForm({ id, data }: { id: Id<"classSessions">; data: Log }) {
  const [teacher, setTeacher] = useState(
    data.leadTeacher?.id ?? data.viewerTeacherId ?? data.teachers[0]?.id,
  );
  const [notes, setNotes] = useState(data.notes);
  const [photo, setPhoto] = useState<UploadPhoto>();
  const [saved, setSaved] = useState(false);
  const [selecting, setSelecting] = useState(false);
  const task = useTask();
  const save = useMutation(api.classSessions.saveStaffSessionLog);
  const savePhoto = useAction(api.classSessions.saveStaffSessionLogWithPhoto);
  const removePhoto = useMutation(api.classSessions.removeStaffSessionPhoto);
  const reportPhoto = useMutation(api.classSessions.reportStaffSessionPhoto);
  const mark = useMutation(api.classSessions.markStaffSessionPresences);
  const correct = useMutation(api.classSessions.correctStaffSessionAttendance);
  const teachers = [
    ...new Map(
      [...data.teachers, ...data.eligibleTeachers].map((item) => [
        item.id,
        item,
      ]),
    ).values(),
  ];
  const teacherName = (value: (typeof teachers)[number]) =>
    value.name + (value.belt ? " (Faixa " + BELT_LABELS[value.belt] + ")" : "");
  const selectedTeacher =
    teachers.find((item) => item.id === teacher) ?? data.leadTeacher;
  const present = data.students.filter(
    (item) => item.status === "Present",
  ).length;
  const absent = data.students.filter(
    (item) => item.status === "Absent",
  ).length;
  const pending = data.students.length - present - absent;
  const uploadedAt = data.groupPhotoUpdatedAt;
  const completed = data.session?.status === "Completed";
  const subtitle = data.session
    ? [
        data.session.title,
        dateLabel(data.session.date),
        hour.format(data.session.startsAt),
      ].join(" · ")
    : undefined;
  const changeAttendance = (
    studentId: Id<"students">,
    status: "Present" | "Absent" | "Unmarked",
  ) =>
    void task.run(async () => {
      await correct({ sessionId: id, studentId, status });
      setSaved(false);
    });

  function selectPhoto(camera: boolean) {
    void task.run(async () => {
      const next = await pickPhoto(camera);
      if (next) {
        setPhoto(next);
        setSaved(false);
      }
    });
  }
  function deletePhoto() {
    if (photo) {
      setPhoto(undefined);
      return;
    }
    if (uploadedAt == null) return;
    confirm(
      "Apagar foto?",
      "A foto será removida deste registro.",
      () =>
        void task.run(async () => {
          await removePhoto({ sessionId: id, expectedUploadedAt: uploadedAt });
          setSaved(false);
        }),
    );
  }
  function saveRecord() {
    void task.run(async () => {
      const params = {
        sessionId: id,
        notes,
        ledByTeacherId: data.isAdmin ? teacher : undefined,
      };
      if (photo) await savePhoto({ ...params, base64: photo.base64 });
      else await save(params);
      setPhoto(undefined);
      setSaved(true);
    });
  }

  return (
    <AppPage
      header={
        <AppHeader
          back
          title="Registro da aula"
          subtitle={subtitle}
          trailing={
            <AppBadge tone={completed ? "positive" : "warning"}>
              {completed ? "Registrada" : "Pendente"}
            </AppBadge>
          }
        />
      }
      footer={
        <ActionFooter>
          <AppButton
            label={task.busy ? "Aguarde…" : "Salvar registro"}
            disabled={task.busy}
            onPress={saveRecord}
          />
        </ActionFooter>
      }
    >
      {data.isAdmin ? (
        <AppChoose
          label="Professor responsável"
          value={teacher}
          onChange={(value) => {
            setTeacher(value);
            setSaved(false);
          }}
          options={teachers.map((item) => ({
            value: item.id,
            label: teacherName(item),
          }))}
        />
      ) : (
        <View style={appLayout.group}>
          <AppText tone="label">Professor responsável</AppText>
          <AppCard>
            <AppText>
              {selectedTeacher ? teacherName(selectedTeacher) : "A definir"}
            </AppText>
          </AppCard>
        </View>
      )}
      <AppField
        label="Observações da aula"
        multiline
        style={{ minHeight: 78, textAlignVertical: "top", paddingTop: 10 }}
        value={notes}
        onChangeText={(value) => {
          setNotes(value);
          setSaved(false);
        }}
      />
      <View style={[appLayout.group, { marginTop: 8 }]}>
        <View style={appLayout.between}>
          <AppText tone="section">Foto da turma</AppText>
          <AppText tone="small">Opcional</AppText>
        </View>
        <AppCard style={{ padding: 12 }}>
          {photo ? (
            <Photo key={photo.uri} uri={photo.uri} expandLabel="Ampliar" />
          ) : uploadedAt != null ? (
            <SessionPhoto key={uploadedAt} id={id} />
          ) : data.groupPhotoPending ? (
            <AppText tone="small">Foto aguardando revisão da academia.</AppText>
          ) : (
            <AppText tone="small">
              Adicione uma foto usando a câmera ou a galeria.
            </AppText>
          )}
          {!photo && uploadedAt != null && (
            <PhotoReport submit={(reason) => reportPhoto({ sessionId: id, expectedUploadedAt: uploadedAt, reason })} />
          )}
          <View style={appLayout.inline}>
            <AppButton
              style={appLayout.fill}
              label="Tirar"
              secondary
              disabled={task.busy}
              icon={<Ionicons name="camera-outline" size={18} />}
              onPress={() => selectPhoto(true)}
            />
            <AppButton
              style={appLayout.fill}
              label="Galeria"
              secondary
              disabled={task.busy}
              icon={<Ionicons name="images-outline" size={18} />}
              onPress={() => selectPhoto(false)}
            />
            {(photo || uploadedAt != null) && (
              <AppButton
                style={[
                  appLayout.fill,
                  { backgroundColor: "#ffdad6", borderColor: "transparent" },
                ]}
                label="Apagar"
                secondary
                danger
                disabled={task.busy}
                icon={
                  <Ionicons
                    name="trash-outline"
                    color={appColors.red}
                    size={18}
                  />
                }
                onPress={deletePhoto}
              />
            )}
          </View>
        </AppCard>
      </View>
      <View style={[appLayout.group, { marginTop: 8 }]}>
        <View style={appLayout.between}>
          <View style={appLayout.fill}>
            <AppText tone="section">Lista de presença</AppText>
            <AppText tone="small">
              {present} {present === 1 ? "presente" : "presentes"} · {absent}{" "}
              {absent === 1 ? "ausente" : "ausentes"}
              {pending
                ? " · " + pending + (pending === 1 ? " pendente" : " pendentes")
                : ""}
            </AppText>
          </View>
          <AppButton
            compact
            secondary
            label="Adicionar alunos"
            disabled={task.busy || !data.availableStudents.length}
            icon={<Ionicons name="person-add-outline" size={18} />}
            onPress={() => setSelecting(true)}
          />
        </View>
        <AppCard style={{ padding: 0, gap: 0 }}>
          {data.students.map((item, index) => (
            <View
              key={item.id}
              style={[
                appLayout.between,
                { padding: 12, minHeight: 62 },
                index < data.students.length - 1 && appLayout.divider,
              ]}
            >
              <View style={appLayout.fill}>
                <AppText tone="heading">{item.name}</AppText>
                <AppText tone="small">
                  {BELT_LABELS[item.belt]} ·{" "}
                  {item.confirmedByStudent || item.status === "Confirmed"
                    ? "Check-in do aluno"
                    : item.degree + (item.degree === 1 ? " grau" : " graus")}
                </AppText>
              </View>
              <View style={[appLayout.inline, { gap: 4 }]}>
                <RosterAction
                  label={"Marcar " + item.name + " como presente"}
                  icon="checkmark"
                  selected={item.status === "Present"}
                  color={appColors.green}
                  disabled={task.busy}
                  onPress={() => changeAttendance(item.id, "Present")}
                />
                <RosterAction
                  label={"Marcar " + item.name + " como ausente"}
                  icon="close"
                  selected={item.status === "Absent"}
                  color={appColors.red}
                  disabled={task.busy}
                  onPress={() => changeAttendance(item.id, "Absent")}
                />
                <RosterAction
                  label={"Remover marcação de " + item.name}
                  icon="trash-outline"
                  disabled={task.busy || item.status === "Confirmed"}
                  onPress={() =>
                    confirm(
                      "Remover marcação?",
                      item.confirmedByStudent
                        ? "A confirmação feita pelo aluno será mantida."
                        : "A marcação será removida da lista de presença.",
                      () => changeAttendance(item.id, "Unmarked"),
                    )
                  }
                />
              </View>
            </View>
          ))}
          {!data.students.length && (
            <AppText tone="small" style={{ padding: 12 }}>
              Nenhuma presença registrada.
            </AppText>
          )}
        </AppCard>
      </View>
      <Notice error={task.error} />
      {saved && (
        <AppText tone="small" style={{ color: appColors.green }}>
          Registro salvo.
        </AppText>
      )}
      {selecting && (
        <AttendancePicker
          data={data.availableStudents}
          close={() => setSelecting(false)}
          onSave={async (ids) => {
            await mark({ sessionId: id, studentIds: ids });
            setSaved(false);
            setSelecting(false);
          }}
        />
      )}
    </AppPage>
  );
}

function RosterAction({
  label,
  icon,
  selected,
  color,
  disabled,
  onPress,
}: {
  label: string;
  icon: "checkmark" | "close" | "trash-outline";
  selected?: boolean;
  color?: string;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      hitSlop={3}
      style={{
        minHeight: 40,
        width: 36,
        alignItems: "center",
        justifyContent: "center",
        borderRadius: 8,
        backgroundColor: selected
          ? color
          : icon === "trash-outline"
            ? undefined
            : appColors.pill,
        opacity: disabled ? 0.4 : 1,
      }}
      onPress={onPress}
    >
      <Ionicons
        name={icon}
        size={20}
        color={selected ? "white" : appColors.muted}
      />
    </Pressable>
  );
}

function AttendancePicker({
  data,
  close,
  onSave,
}: {
  data: Log["availableStudents"];
  close: () => void;
  onSave: (ids: Id<"students">[]) => Promise<void>;
}) {
  const [selected, setSelected] = useState<Id<"students">[]>([]);
  const task = useTask();
  const valid = selected.filter((id) =>
    data.some((student) => student.id === id),
  );
  return (
    <Modal
      visible
      animationType="slide"
      onRequestClose={task.busy ? undefined : close}
    >
      <AppList
        header={
          <AppHeader
            title="Adicionar alunos"
            trailing={
              <AppButton
                compact
                secondary
                label="Fechar"
                disabled={task.busy}
                onPress={close}
              />
            }
          />
        }
        footer={
          <ActionFooter>
            <Notice error={task.error} />
            <AppButton
              label={
                valid.length
                  ? "Marcar presentes (" + valid.length + ")"
                  : "Marcar presentes"
              }
              disabled={!valid.length || task.busy}
              onPress={() => void task.run(() => onSave(valid))}
            />
          </ActionFooter>
        }
        data={data}
        label={(item) => item.name}
        itemKey={(item) => item.id}
        placeholder="Buscar aluno por nome…"
        render={(item) => {
          const checked = valid.includes(item.id);
          return (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked }}
              disabled={task.busy}
              onPress={() =>
                setSelected((ids) =>
                  checked
                    ? ids.filter((id) => id !== item.id)
                    : [...ids, item.id],
                )
              }
            >
              <AppCard style={appLayout.inline}>
                <Ionicons
                  name={checked ? "checkbox" : "square-outline"}
                  color={checked ? appColors.green : appColors.muted}
                  size={20}
                />
                <View style={appLayout.fill}>
                  <AppText tone="heading">{item.name}</AppText>
                  <AppText tone="small">
                    {BELT_LABELS[item.belt]} · {item.degree}º grau
                  </AppText>
                </View>
                <BeltGraphic mini belt={item.belt} />
              </AppCard>
            </Pressable>
          );
        }}
      />
    </Modal>
  );
}

function SessionPhoto({ id }: { id: Id<"classSessions"> }) {
  const load = useAction(api.classSessions.getStaffSessionPhoto);
  const [uri, setUri] = useState<string | null>();
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void load({ sessionId: id })
      .then((bytes) => {
        if (active) setUri(bytes ? imageUri(bytes, "image/jpeg") : null);
      })
      .catch(() => {
        if (active) setUri(null);
      });
    return () => {
      active = false;
    };
  }, [id, load, attempt]);
  if (uri) return <Photo uri={uri} expandLabel="Ampliar" />;
  if (uri === undefined)
    return <AppText tone="small">Carregando foto…</AppText>;
  return (
    <AppButton
      compact
      secondary
      label="Tentar carregar a foto"
      onPress={() => {
        setUri(undefined);
        setAttempt(attempt + 1);
      }}
    />
  );
}
