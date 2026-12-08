import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { BeltGraphic } from "@/components/belt-graphic";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";
import {
  AppBadge,
  AppButton,
  AppCard,
  AppChoose,
  AppDate,
  Symbol,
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
import { Notice, Pending, confirm, useTask } from "@/components/ui";
import { StudentAvatar } from "@/components/student-avatar";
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

const agendaStates = [
  { value: "all", label: "Estados de aula" },
  { value: "available", label: "Disponível para confirmar" },
  { value: "confirmed", label: "Presença confirmada" },
  { value: "present", label: "Presente pela equipe" },
  { value: "absent", label: "Falta pela equipe" },
  { value: "cancelled", label: "Aula cancelada" },
  { value: "waiting", label: "Confirmação futura" },
] as const;

function classState(entry: Entry, date: string, today: string) {
  if (entry.scheduleStatus === "Cancelled") return "cancelled";
  if (entry.attendance === "Absent") return "absent";
  if (entry.attendance === "Present") return "present";
  if (entry.confirmed) return "confirmed";
  return date > today ? "waiting" : "available";
}

const stateBadge = {
  cancelled: {
    label: "Aula cancelada",
    tone: "warning",
    icon: "cancelled",
    color: "#78350f",
  },
  absent: {
    label: "Falta registrada pela equipe",
    tone: "danger",
    icon: "close",
    color: "#93000a",
  },
  present: {
    label: "Presença registrada pela equipe",
    tone: "positive",
    icon: "check",
    color: appColors.green,
  },
  confirmed: {
    label: "Presença confirmada",
    tone: "neutral",
    icon: "check",
    color: appColors.ink,
  },
} as const;

function DesignedClass({
  entry,
  date,
  today,
  agenda,
}: {
  entry: Entry;
  date: string;
  today: string;
  agenda?: boolean;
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
  const state = classState(entry, date, today);
  const badge =
    state === "waiting" || state === "available" ? null : stateBadge[state];
  return (
    <AppCard
      style={agenda && state === "cancelled" ? { opacity: 0.78 } : undefined}
    >
      <View style={{ gap: 4 }}>
        <View style={appLayout.inline}>
          {modality && (
            <AppBadge
              square={agenda}
              tone={
                modality === "GI" && state !== "cancelled" ? "dark" : "neutral"
              }
            >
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
      {badge ? (
        <View
          style={[
            appLayout.between,
            { borderTopWidth: 1, borderColor: appColors.border, paddingTop: 8 },
          ]}
        >
          {!agenda && (state === "present" || state === "confirmed") ? (
            <View style={[appLayout.inline, appLayout.fill]}>
              <Art name="attendanceConfirmed" />
              <AppText
                tone="label"
                style={{ color: appColors.green, flexShrink: 1 }}
              >
                {badge.label}
              </AppText>
            </View>
          ) : (
            <AppBadge
              tone={!agenda && state === "cancelled" ? "danger" : badge.tone}
              leadingIcon={
                agenda ? (
                  <Symbol name={badge.icon} color={badge.color} size={16} />
                ) : undefined
              }
            >
              {badge.label}
            </AppBadge>
          )}
          {state === "confirmed" && eligibility && entry.sessionId && (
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
      ) : agenda ? (
        <View
          style={[
            appLayout.inline,
            { borderTopWidth: 1, borderColor: appColors.border, paddingTop: 8 },
          ]}
        >
          <Symbol name="time" size={16} />
          <AppText tone="small" style={appLayout.fill}>
            A confirmação abre no dia da aula.
          </AppText>
        </View>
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
  const [filter, setFilter] =
    useState<(typeof agendaStates)[number]["value"]>("all");
  const date = chosen ?? initialDate ?? today;
  const overview = useQuery(api.studentPortal.getOverview, {
    refreshDay: today,
  });
  const entries = useQuery(api.studentPortal.getSchedule, { date });
  const filtered = entries?.filter(
    (entry) => filter === "all" || classState(entry, date, today) === filter,
  );
  return (
    <AppPage
      header={
        overview ? (
          <StudentHeader profile={overview.profile} />
        ) : (
          <AppHeader brand />
        )
      }
    >
      <View style={[appLayout.between, { flexWrap: "wrap" }]}>
        <AppText tone="title">Agenda de aulas</AppText>
        <AppChoose
          compact
          label="Filtrar por estado da aula"
          value={filter}
          onChange={setFilter}
          options={agendaStates}
          icon="filterDropdown"
        />
      </View>
      <AppCard style={{ padding: 12, gap: 8 }}>
        <AppDate
          label="Dia da aula"
          hideLabel
          quiet
          value={date}
          onChange={setChosen}
        />
        <View style={appLayout.inline}>
          <AppButton
            style={appLayout.fill}
            label="Dia anterior"
            secondary
            icon={<Art name="previousMonth" />}
            onPress={() => setChosen(offset(date, -1))}
          />
          <AppButton
            style={appLayout.fill}
            label="Próximo dia"
            secondary
            onPress={() => setChosen(offset(date, 1))}
          />
        </View>
      </AppCard>
      {filtered?.map((entry) => (
        <DesignedClass
          key={entry.sessionId ?? entry.classId}
          entry={entry}
          date={date}
          today={today}
          agenda
        />
      ))}
      {!filtered?.length && (
        <AppText tone="small">
          {!entries
            ? "Buscando aulas…"
            : filter === "all"
              ? "Nenhuma aula nesta data."
              : "Nenhuma aula corresponde ao estado selecionado."}
        </AppText>
      )}
    </AppPage>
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
