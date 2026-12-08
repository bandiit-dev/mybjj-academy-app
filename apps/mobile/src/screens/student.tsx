import { useAction, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Image, Modal, Pressable, View } from "react-native";
import {
  AppAvatar,
  AppBadge,
  AppButton,
  AppCard,
  AppHeader,
  AppPage,
  AppText,
  Art,
  appColors,
  appLayout,
} from "@/components/app-version";
import {
  AccountIndicator,
  AccountSelector,
  AccountSignOut,
} from "@/components/app-account";
import {
  Button,
  Card,
  Copy,
  DateField,
  Notice,
  Page,
  Pending,
  Title,
  confirm,
  useTask,
} from "@/components/ui";
import { imageUri } from "@/components/photo";
import {
  api,
  BELT_LABELS,
  dateLabel,
  cash,
  hour,
  offset,
  useToday,
} from "@/lib/data";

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

const belts: Record<Overview["profile"]["belt"], string> = {
  White: "#fafafa",
  GrayWhite: "#9ca3af",
  Gray: "#9ca3af",
  GrayBlack: "#9ca3af",
  YellowWhite: "#facc15",
  Yellow: "#facc15",
  YellowBlack: "#facc15",
  OrangeWhite: "#fb923c",
  Orange: "#fb923c",
  OrangeBlack: "#fb923c",
  GreenWhite: "#22c55e",
  Green: "#22c55e",
  GreenBlack: "#22c55e",
  Blue: "#2563eb",
  Purple: "#7c3aed",
  Brown: "#784a2d",
  Black: "#18181b",
  Coral: "#b91c1c",
  Red: "#dc2626",
};

function BeltGraphic({
  belt,
  degree,
}: Pick<Overview["profile"], "belt" | "degree">) {
  const stripeColor = belt.endsWith("White")
    ? "#fafafa"
    : belt.endsWith("Black")
      ? "#18181b"
      : undefined;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        height: 32,
        flexDirection: "row",
        borderRadius: 4,
        borderWidth: 1,
        borderColor: appColors.border,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          flex: 3,
          backgroundColor: belts[belt],
          justifyContent: "center",
        }}
      >
        {stripeColor && (
          <View style={{ height: 8, backgroundColor: stripeColor }} />
        )}
      </View>
      <View
        style={{
          flex: 1,
          flexDirection: "row",
          gap: 3,
          paddingHorizontal: 6,
          borderLeftWidth: 1,
          borderColor: appColors.border,
          backgroundColor: belt === "Black" ? "#b91c1c" : "#18181b",
        }}
      >
        {Array.from({ length: degree }, (_, index) => (
          <View
            key={index}
            style={{
              width: Math.min(5, 32 / degree),
              backgroundColor: "#f4f4f5",
            }}
          />
        ))}
      </View>
    </View>
  );
}

function BeltLabel({
  belt,
  degree,
}: Pick<Overview["profile"], "belt" | "degree">) {
  return (
    <AppText tone="heading">
      Faixa {BELT_LABELS[belt].toLowerCase()} ·{" "}
      {degree ? degree + "º grau" : "Sem grau"}
    </AppText>
  );
}

function StudentHeader({ profile }: Pick<Overview, "profile">) {
  const name = profile.name.trim().split(/\s+/)[0];
  return (
    <AppHeader
      brand
      trailing={
        <AccountIndicator
          label={[name, profile.unitName].filter(Boolean).join(" · ")}
        />
      }
    />
  );
}

function DesignedClass({
  entry,
  date,
  today,
}: {
  entry: Entry;
  date: string;
  today: string;
}) {
  const attend = useMutation(api.studentPortal.confirmClass);
  const cancel = useMutation(api.enrollments.cancelEnrollment);
  const task = useTask();
  const modality = entry.title.match(/(?:^| )(NO-GI|GI)(?:$| · )/)?.[1];
  const title = modality
    ? entry.title.replace(
        new RegExp("^" + modality + "\\s*[·–-]?\\s*|\\s+" + modality + "$"),
        "",
      )
    : entry.title;
  const eligibility =
    date <= today &&
    entry.scheduleStatus !== "Cancelled" &&
    entry.attendance === null;
  const stamp =
    hour.format(entry.startsAt) +
    (entry.endsAt ? " – " + hour.format(entry.endsAt) : "");
  return (
    <AppCard>
      <View style={{ gap: 4 }}>
        <View style={appLayout.inline}>
          {modality && (
            <AppBadge tone={modality === "GI" ? "dark" : "neutral"}>
              {modality}
            </AppBadge>
          )}
          <AppText tone="heading" style={appLayout.fill}>
            {title}
          </AppText>
        </View>
        <AppText tone="mono">{stamp}</AppText>
        <AppText tone="small">
          {[...entry.teachers, ...entry.units].join(" · ")}
        </AppText>
        {entry.scheduleStatus === "Rescheduled" && (
          <AppText tone="small">Aula reagendada</AppText>
        )}
      </View>
      {entry.scheduleStatus === "Cancelled" ? (
        <AppBadge tone="danger">Aula cancelada</AppBadge>
      ) : entry.attendance === "Absent" ? (
        <AppBadge tone="danger">Falta registrada pela equipe</AppBadge>
      ) : entry.confirmed || entry.attendance === "Present" ? (
        <View
          style={[
            appLayout.between,
            { borderTopWidth: 1, borderColor: appColors.border, paddingTop: 8 },
          ]}
        >
          <View style={[appLayout.inline, appLayout.fill]}>
            <Art name="attendanceConfirmed" />
            <AppText
              tone="label"
              style={{ color: appColors.green, flexShrink: 1 }}
            >
              {entry.attendance
                ? "Presença registrada pela equipe"
                : "Presença confirmada"}
            </AppText>
          </View>
          {eligibility && entry.sessionId && (
            <AppButton
              compact
              secondary
              danger
              label="Remover"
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
          )}
        </View>
      ) : eligibility ? (
        <AppButton
          label="Confirmar presença"
          icon={<Art name="attendance" />}
          disabled={task.busy}
          onPress={() =>
            void task.run(() =>
              attend(
                entry.sessionId
                  ? {
                      sessionId: entry.sessionId,
                      studentId: entry.studentId,
                    }
                  : {
                      classId: entry.classId,
                      date,
                      studentId: entry.studentId,
                    },
              ),
            )
          }
        />
      ) : null}
      <Notice error={task.error} />
    </AppCard>
  );
}

const weekdays = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const longDate = new Intl.DateTimeFormat("pt-BR", {
  weekday: "long",
  day: "2-digit",
  month: "long",
  timeZone: "UTC",
});

export function StudentHome() {
  const today = useToday();
  const overview = useQuery(api.studentPortal.getOverview, {
    refreshDay: today,
  });
  const graduation = useQuery(
    api.graduations.getMyGraduation,
    overview ? { studentId: overview.profile.studentId } : "skip",
  );
  const [selection, setSelection] = useState<string>();
  const date = selection ?? today;
  const schedule = useQuery(
    api.studentPortal.getSchedule,
    date === today ? "skip" : { date },
  );
  const router = useRouter();
  if (!overview) return <Pending />;
  const { profile, week } = overview;
  const classes = date === today ? overview.classes : schedule;
  const calendarLabel = longDate.format(new Date(today + "T12:00:00Z"));
  return (
    <AppPage header={<StudentHeader profile={profile} />}>
      <View>
        <AppText tone="title">Olá, {profile.name.split(" ")[0]}</AppText>
        <AppText tone="small">
          {calendarLabel.charAt(0).toUpperCase() + calendarLabel.slice(1)}
        </AppText>
      </View>
      <AppCard style={{ borderRadius: 16 }}>
        <View style={appLayout.between}>
          <AppText tone="label">Minha faixa</AppText>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate("/conta")}
            style={appLayout.inline}
          >
            <AppText tone="caption">Histórico</AppText>
            <Art name="next" />
          </Pressable>
        </View>
        <BeltGraphic {...profile} />
        <View style={[appLayout.between, { flexWrap: "wrap" }]}>
          <BeltLabel {...profile} />
          {!!graduation?.beltStartedOn && (
            <AppText tone="small">
              Desde {dateLabel(graduation.beltStartedOn)}
            </AppText>
          )}
        </View>
      </AppCard>
      <AppCard style={{ borderRadius: 16 }}>
        <View style={appLayout.between}>
          <AppText tone="heading">Esta semana</AppText>
          <AppBadge tone="positive">
            {week.total}{" "}
            {week.total === 1 ? "presença registrada" : "presenças registradas"}
          </AppBadge>
        </View>
        <View style={{ flexDirection: "row", gap: 4 }}>
          {week.days.map((day, index) => {
            const selected = date === day.date;
            const ink = selected ? "#fff" : appColors.ink;
            return (
              <Pressable
                key={day.date}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={
                  dateLabel(day.date) + (day.attended ? ", com presença" : "")
                }
                onPress={() => setSelection(day.date)}
                style={{
                  flex: 1,
                  borderRadius: 12,
                  minHeight: 64,
                  justifyContent: "center",
                  alignItems: "center",
                  gap: 4,
                  backgroundColor: selected ? "#000" : appColors.paper,
                }}
              >
                <AppText tone="caption" style={{ color: ink }}>
                  {day.date === today ? "Hoje" : weekdays[index]}
                </AppText>
                <AppText tone="mono" style={{ color: ink }}>
                  {day.date.slice(-2)}
                </AppText>
                <View
                  style={{
                    height: 8,
                    width: 8,
                    borderRadius: 4,
                    backgroundColor: day.attended
                      ? appColors.green
                      : selected
                        ? "#565656"
                        : "transparent",
                  }}
                />
              </Pressable>
            );
          })}
        </View>
        <View
          style={[
            appLayout.inline,
            { borderTopWidth: 1, borderColor: appColors.border, paddingTop: 4 },
          ]}
        >
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: appColors.green,
            }}
          />
          <AppText tone="small">Com presença</AppText>
          <View
            style={{
              width: 8,
              height: 8,
              borderRadius: 4,
              backgroundColor: appColors.black,
            }}
          />
          <AppText tone="small">Selecionado</AppText>
        </View>
      </AppCard>
      <AppText tone="section">
        {date === today ? "Aulas de hoje" : "Aulas do dia"} (
        {dateLabel(date).slice(0, 5)})
      </AppText>
      <View style={{ gap: 12 }}>
        {classes === undefined ? (
          <AppText tone="small">Buscando aulas…</AppText>
        ) : classes.length ? (
          classes.map((entry) => (
            <DesignedClass
              key={entry.sessionId ?? entry.classId}
              entry={entry}
              date={date}
              today={today}
            />
          ))
        ) : (
          <AppText tone="small">Nenhuma aula nesta data.</AppText>
        )}
      </View>
    </AppPage>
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
  if (!data) return <Pending />;
  const { profile, payments } = data;
  return (
    <AppPage header={<StudentHeader profile={profile} />}>
      <AppCard style={{ ...appLayout.inline, gap: 12, borderRadius: 16 }}>
        <StudentAvatar
          key={profile.studentId + profile.picture}
          profile={profile}
        />
        <View style={appLayout.fill}>
          <AppText tone="title" style={{ fontSize: 20, lineHeight: 26 }}>
            {profile.name}
          </AppText>
          {!!profile.email && <AppText tone="small">{profile.email}</AppText>}
          {!!profile.phone && (
            <AppText tone="monoSmall">{profile.phone}</AppText>
          )}
        </View>
      </AppCard>
      <View style={[appLayout.group, { marginTop: 8 }]}>
        <AppText tone="section">Graduação</AppText>
        <AppCard style={{ borderRadius: 16 }}>
          <BeltGraphic {...profile} />
          <View style={[appLayout.between, { flexWrap: "wrap" }]}>
            <BeltLabel {...profile} />
            {!!graduation?.beltStartedOn && (
              <AppText tone="monoSmall">
                Recebida em {dateLabel(graduation.beltStartedOn)}
              </AppText>
            )}
          </View>
          <View style={appLayout.divider} />
          <AppText tone="caption">Graus concedidos nesta faixa</AppText>
          {graduation === undefined && (
            <AppText tone="small">Buscando graduação…</AppText>
          )}
          {graduation && graduation.awards.length
            ? graduation.awards.map((award, index) => (
                <View
                  key={award.id}
                  style={[
                    appLayout.between,
                    index > 0 && {
                      borderTopWidth: 1,
                      borderColor: appColors.border,
                      paddingTop: 8,
                    },
                  ]}
                >
                  <AppText>{award.degree}º grau</AppText>
                  <AppText tone="monoSmall">{dateLabel(award.date)}</AppText>
                </View>
              ))
            : graduation !== undefined && (
                <AppText tone="small">
                  Nenhum grau registrado nesta faixa.
                </AppText>
              )}
        </AppCard>
      </View>
      <View style={[appLayout.group, { marginTop: 8 }]}>
        <AppText tone="section">Mensalidade e plano</AppText>
        <AppCard style={{ borderRadius: 16 }}>
          <View style={appLayout.between}>
            <View style={appLayout.fill}>
              <AppText tone="heading">Plano {payments.type}</AppText>
              {payments.amountCents != null && (
                <AppText tone="monoSmall">
                  {cash(payments.amountCents)} /{" "}
                  {payments.type === "Mensal"
                    ? "mês"
                    : payments.type === "Semestral"
                      ? "semestre"
                      : "ano"}
                </AppText>
              )}
            </View>
            <AppBadge
              tone={
                payments.status === "paid"
                  ? "positive"
                  : payments.status === "overdue"
                    ? "danger"
                    : "warning"
              }
            >
              {paymentStatus[payments.status]}
            </AppBadge>
          </View>
          <View style={appLayout.divider} />
          <View style={appLayout.inline}>
            <View style={appLayout.fill}>
              <AppText tone="caption">Vencimento</AppText>
              <AppText tone="mono">{dateLabel(payments.dueDate)}</AppText>
            </View>
            <View style={appLayout.fill}>
              <AppText tone="caption">Último pagamento</AppText>
              <AppText tone="mono">{dateLabel(payments.lastPayment)}</AppText>
            </View>
          </View>
        </AppCard>
      </View>
      <View style={[appLayout.group, { marginTop: 8 }]}>
        <AppText tone="section">Conta</AppText>
        <AppCard style={{ borderRadius: 16 }}>
          <AccountSelector
            label="Perfil ou academia selecionados"
            fallback={profile.name}
          />
          <AccountSignOut />
        </AppCard>
      </View>
    </AppPage>
  );
}

function StudentAvatar({ profile }: Pick<Overview, "profile">) {
  const read = useAction(api.studentPhotos.read);
  const [uri, setUri] = useState<string>();
  const [open, setOpen] = useState(false);
  const task = useTask();
  useEffect(() => {
    if (!profile.picture) return;
    let active = true;
    void read({ studentId: profile.studentId })
      .then((result) => {
        if (active && result)
          setUri(imageUri(result.bytes, result.contentType));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [profile.picture, profile.studentId, read]);
  return (
    <View>
      <AppAvatar
        size={64}
        name={profile.name}
        uri={uri}
        onPress={
          profile.picture
            ? () =>
                void task.run(async () => {
                  const result = uri
                    ? null
                    : await read({ studentId: profile.studentId });
                  if (!uri && !result) throw new Error("Foto indisponível.");
                  if (result)
                    setUri(imageUri(result.bytes, result.contentType));
                  setOpen(true);
                })
            : undefined
        }
      />
      <Notice error={task.error} />
      <Modal
        visible={open}
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <AppPage
          header={
            <AppHeader
              title="Foto do aluno"
              trailing={
                <AppButton
                  compact
                  secondary
                  label="Fechar"
                  onPress={() => setOpen(false)}
                />
              }
            />
          }
        >
          {uri && (
            <Image
              source={{ uri }}
              resizeMode="contain"
              style={{ width: "100%", aspectRatio: 1 }}
            />
          )}
        </AppPage>
      </Modal>
    </View>
  );
}
