import {
  useAction,
  useMutation,
  usePaginatedQuery,
  useQuery,
} from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useRouter } from "expo-router";
import { useState } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Linking, Pressable, View } from "react-native";
import {
  AppAvatar,
  AppBadge,
  AppButton,
  AppCard,
  AppChoose,
  AppDate,
  AppField,
  AppHeader,
  AppList,
  AppPage,
  AppText,
  Art,
  appLayout,
} from "@/components/app-version";
import { BeltGraphic } from "@/components/belt-graphic";
import { StudentAvatar } from "@/components/student-avatar";
import { PhotoPicker, type UploadPhoto } from "@/components/photo";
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
  Title,
  confirm,
  useTask,
} from "@/components/ui";
import {
  api,
  BELTS,
  BELT_LABELS,
  cash,
  dateLabel,
  hour,
  monthName,
  moneyInput,
  useToday,
  type Belt,
  type Id,
} from "@/lib/data";
import { useProfile } from "@/lib/session";

export function Students() {
  const students = useQuery(api.students.getAllStudents, {});
  const [filter, setFilter] = useState<"all" | "active" | "inactive">("all");
  const router = useRouter();
  if (!students) return <Pending />;
  const visible = students.filter(
    (item) => filter === "all" || item.plan.isActive === (filter === "active"),
  );
  return (
    <AppList
      header={
        <AppHeader
          back
          title="Alunos"
          trailing={
            <AppButton
              compact
              label="Novo aluno"
              icon={<Art name="add" />}
              onPress={() => router.push("/aluno/editar")}
            />
          }
        />
      }
      tabs={{ active: "/conta", admin: true }}
      data={visible}
      label={(item) => item.name}
      itemKey={(item) => item._id}
      placeholder="Buscar aluno por nome…"
      listHeader={(count) => (
        <View style={appLayout.between}>
          <AppText tone="small">
            {count} {count === 1 ? "aluno listado" : "alunos listados"}
          </AppText>
          <AppChoose
            compact
            label="Filtrar alunos por situação"
            icon="filterDropdown"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "Todos os alunos" },
              { value: "active", label: "Lista ativa" },
              { value: "inactive", label: "Inativos" },
            ]}
          />
        </View>
      )}
      render={(item) => (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push({ pathname: "/aluno/[id]", params: { id: item._id } })
          }
        >
          <AppCard
            style={[appLayout.inline, { padding: 12, minHeight: 66, gap: 12 }]}
          >
            <AppAvatar name={item.name} size={40} light />
            <View style={appLayout.fill}>
              <AppText tone="heading">{item.name}</AppText>
              <View style={appLayout.inline}>
                <BeltGraphic mini belt={item.belt} />
                <AppText tone="small" style={appLayout.fill}>
                  {BELT_LABELS[item.belt]} · {degreeLabel(item.degree)}
                </AppText>
              </View>
            </View>
            <AppBadge tone={item.plan.isActive ? "positive" : "danger"}>
              {item.plan.isActive ? "Ativo" : "Inativo"}
            </AppBadge>
            <Art name="next" />
          </AppCard>
        </Pressable>
      )}
    />
  );
}

function degreeLabel(degree: number) {
  return degree + (degree === 1 ? " grau" : " graus");
}

export function StudentDetails({ id }: { id: Id<"students"> }) {
  const result = useQuery(api.students.getStudentDetailsForStaff, {
    studentId: id,
  });
  const attendance = useQuery(
    api.attendance.getStudentAttendanceHistory,
    result ? { studentId: id } : "skip",
  );
  const units = useQuery(
    api.unities.getAllUnities,
    result?.role === "admin" ? {} : "skip",
  );
  const revoke = useMutation(api.students.revokeGuardianAccess);
  const guardianTask = useTask();
  const [shown, setShown] = useState(2);
  const router = useRouter();
  const month = useToday().slice(0, 7);

  if (result === undefined) return <Pending />;
  if (result === null)
    return (
      <AppPage header={<AppHeader back title="Ficha do aluno" />}>
        <AppText>Aluno indisponível.</AppText>
      </AppPage>
    );
  const student = result.student;
  const active =
    result.role === "admin"
      ? result.student.plan?.isActive !== false
      : undefined;
  const unit =
    result.role === "admin"
      ? units?.find((item) => result.student.unityIds.includes(item._id))
      : undefined;
  const monthly = attendance?.classes.filter(
    (item) => item.verified && item.date.startsWith(month),
  ).length;

  return (
    <AppPage
      header={
        <AppHeader
          back
          title="Ficha do aluno"
          trailing={
            active === undefined ? undefined : (
              <AppBadge tone={active ? "positive" : "danger"}>
                {active ? "Ativo" : "Inativo"}
              </AppBadge>
            )
          }
        />
      }
    >
      <AppCard style={[appLayout.inline, { borderRadius: 16, gap: 12 }]}>
        <StudentAvatar
          key={id + student.picture}
          profile={{
            studentId: id,
            name: student.name,
            picture: student.picture,
          }}
        />
        <View style={[appLayout.fill, { gap: 4 }]}>
          <AppText tone="title" style={{ fontSize: 20, lineHeight: 25 }}>
            {student.name}
          </AppText>
          {result.role === "admin" && (
            <>
              <AppText tone="small">
                {[
                  result.student.dateOfBirth
                    ? "Nasc.: " + dateLabel(result.student.dateOfBirth)
                    : null,
                  unit?.name || unit?.address,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </AppText>
              {!!result.student.phone && (
                <AppText tone="monoSmall">{result.student.phone}</AppText>
              )}
              {!!result.student.email && (
                <AppText tone="small">{result.student.email}</AppText>
              )}
              <Pressable
                accessibilityRole="button"
                hitSlop={5}
                onPress={() =>
                  router.push({ pathname: "/aluno/editar", params: { id } })
                }
              >
                <AppText tone="caption">Editar aluno</AppText>
              </Pressable>
            </>
          )}
        </View>
      </AppCard>
      {result.role === "admin" && !!result.student.guardianEmail && (
        <AppCard style={[appLayout.between, { marginTop: 8 }]}>
          <View style={appLayout.fill}>
            <AppText tone="label">Responsável vinculado</AppText>
            {result.guardianName && (
              <AppText tone="heading">{result.guardianName}</AppText>
            )}
            <AppText tone="small">{result.student.guardianEmail}</AppText>
            <Notice error={guardianTask.error} />
          </View>
          <AppButton
            compact
            secondary
            danger
            label="Revogar"
            disabled={guardianTask.busy}
            onPress={() =>
              confirm(
                "Revogar acesso do responsável?",
                "O responsável deixará de ver este aluno no app. O cadastro do aluno será mantido.",
                () => void guardianTask.run(() => revoke({ studentId: id })),
              )
            }
          />
        </AppCard>
      )}
      <Graduation id={id} />
      <View style={[appLayout.group, { marginTop: 8 }]}>
        <View style={appLayout.between}>
          <AppText tone="section">Frequência</AppText>
          {monthly !== undefined && (
            <AppText tone="label">
              {monthly} {monthly === 1 ? "presença no mês" : "presenças no mês"}
            </AppText>
          )}
        </View>
        <AppCard style={{ padding: 0, gap: 0 }}>
          {attendance?.classes.slice(0, shown).map((item, index) => (
            <View
              key={item.sessionId}
              style={[
                appLayout.between,
                { padding: 12, minHeight: 62 },
                index < Math.min(shown, attendance.classes.length) - 1 &&
                  appLayout.divider,
              ]}
            >
              <View style={appLayout.fill}>
                <AppText tone="heading">{item.title}</AppText>
                <AppText tone="monoSmall">
                  {dateLabel(item.date)} · {hour.format(item.startsAt)}
                </AppText>
              </View>
              <AppBadge tone={item.verified ? "positive" : "neutral"}>
                {item.verified ? "Presente" : "Confirmada"}
              </AppBadge>
            </View>
          ))}
          {!attendance?.classes.length && (
            <AppText tone="small" style={{ padding: 12 }}>
              {attendance
                ? "Nenhuma presença registrada."
                : "Buscando frequência…"}
            </AppText>
          )}
        </AppCard>
        {(attendance?.total ?? 0) > shown && (
          <AppButton
            compact
            secondary
            label="Carregar mais presenças"
            onPress={() => setShown(shown + 10)}
          />
        )}
      </View>
      {result.role === "admin" && <StudentBilling id={id} />}
    </AppPage>
  );
}

function Graduation({ id }: { id: Id<"students"> }) {
  const today = useToday();
  const manual = useTask();
  const [showHistory, setShowHistory] = useState(false);
  const progress = useQuery(api.graduations.getStudentProgress, {
    studentId: id,
    refreshDay: today,
  });
  const history = useQuery(
    api.students.getGraduationHistory,
    showHistory ? { studentId: id } : "skip",
  );
  return (
    <View style={[appLayout.group, { marginTop: 8 }]}>
      <AppText tone="section">Graduação</AppText>
      <AppCard>
        {progress ? (
          <GraduationForm
            key={[
              progress.belt,
              progress.degree,
              progress.beltStartedOn,
              progress.degreeAwardedOn,
            ].join(":")}
            id={id}
            data={progress}
            today={today}
          />
        ) : (
          <AppText tone="small">Buscando graduação…</AppText>
        )}
        <View style={appLayout.between}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: showHistory }}
            onPress={() => setShowHistory(!showHistory)}
          >
            <AppText tone="caption">
              {showHistory ? "Fechar histórico" : "Histórico de graduação"}
            </AppText>
          </Pressable>
          <Pressable
            accessibilityRole="link"
            onPress={() =>
              void manual.run(() =>
                Linking.openURL("https://cbjj.com.br/graduation-system"),
              )
            }
          >
            <AppText tone="caption">Manual da IBJJF</AppText>
          </Pressable>
        </View>
        {history?.map((entry) => (
          <View
            key={entry._id}
            style={[appLayout.between, { flexWrap: "wrap" }]}
          >
            <AppText tone="small">
              {BELT_LABELS[entry.previousBelt]} ·{" "}
              {degreeLabel(entry.previousDegree)} → {BELT_LABELS[entry.belt]} ·{" "}
              {degreeLabel(entry.degree)}
            </AppText>
            <AppText tone="monoSmall">
              {dateLabel(
                entry.effectiveOn ??
                  new Date(entry.recordedAt).toISOString().slice(0, 10),
              )}
            </AppText>
          </View>
        ))}
        {showHistory && !history?.length && (
          <AppText tone="small">
            {history === undefined
              ? "Buscando histórico…"
              : "Nenhuma graduação registrada."}
          </AppText>
        )}
        <Notice error={manual.error} />
      </AppCard>
    </View>
  );
}

type RankProgress = NonNullable<
  FunctionReturnType<typeof api.graduations.getStudentProgress>
>;
function GraduationForm({
  id,
  data,
  today,
}: {
  id: Id<"students">;
  data: RankProgress;
  today: string;
}) {
  const [started, setStarted] = useState(data.beltStartedOn ?? "");
  const [degreeDate, setDegreeDate] = useState(data.degreeAwardedOn ?? "");
  const [award, setAward] = useState(false);
  const [date, setDate] = useState(today);
  const [notes, setNotes] = useState("");
  const [editing, setEditing] = useState(false);
  const save = useMutation(api.graduations.saveRankDates);
  const record = useMutation(api.graduations.awardDegree);
  const task = useTask();
  const args = {
    gymId: data.gymId,
    studentId: id,
    expectedBelt: data.belt,
    expectedDegree: data.degree,
  };
  const reference = data.progress;
  return (
    <>
      <View style={appLayout.inline}>
        <BeltGraphic mini belt={data.belt} />
        <View style={appLayout.fill}>
          <AppText tone="heading">
            {BELT_LABELS[data.belt]} · {degreeLabel(data.degree)}
          </AppText>
          {"nextBeltLabel" in reference && (
            <AppText tone="small">
              Próxima faixa: {reference.nextBeltLabel}
              {"daysRemaining" in reference
                ? reference.daysRemaining
                  ? " · Faltam " + reference.daysRemaining + " dias"
                  : " · Tempo mínimo atingido"
                : ""}
            </AppText>
          )}
        </View>
      </View>
      <View style={appLayout.divider} />
      <View style={[appLayout.between, { alignItems: "flex-end" }]}>
        <View style={appLayout.fill}>
          <AppText tone="label">Início na faixa</AppText>
          {data.canManageDates ? (
            <AppButton
              secondary
              label={
                editing
                  ? "Fechar datas"
                  : data.beltStartedOn
                    ? dateLabel(data.beltStartedOn)
                    : "Informar data"
              }
              onPress={() => {
                setEditing(!editing);
                setAward(false);
              }}
            />
          ) : (
            <AppText tone="monoSmall">{dateLabel(data.beltStartedOn)}</AppText>
          )}
        </View>
        {data.canAwardDegree && (
          <AppButton
            style={appLayout.fill}
            label={award ? "Fechar registro" : "Registrar grau"}
            icon={<Ionicons name="ribbon-outline" size={16} color="white" />}
            onPress={() => {
              setAward(!award);
              setEditing(false);
            }}
          />
        )}
      </View>
      {editing && (
        <>
          <AppDate
            label="Entrada na faixa"
            value={started}
            maximum={today}
            onChange={setStarted}
          />
          {data.degree > 0 && (
            <AppDate
              label="Último grau"
              value={degreeDate}
              maximum={today}
              onChange={setDegreeDate}
            />
          )}
          <AppButton
            label="Salvar datas"
            disabled={task.busy}
            onPress={() =>
              void task.run(async () => {
                await save({
                  ...args,
                  beltStartedOn: started || undefined,
                  degreeAwardedOn: degreeDate || undefined,
                });
                setEditing(false);
              })
            }
          />
        </>
      )}
      {award && (
        <>
          <AppDate
            label="Data da graduação"
            value={date}
            onChange={setDate}
            maximum={today}
          />
          <AppField
            label="Observações"
            multiline
            value={notes}
            onChangeText={setNotes}
          />
          <AppButton
            label="Conceder grau"
            disabled={task.busy}
            onPress={() =>
              void task.run(async () => {
                await record({ ...args, effectiveOn: date, notes });
                setAward(false);
              })
            }
          />
        </>
      )}
      <Notice error={task.error} />
    </>
  );
}

type Billing = FunctionReturnType<typeof api.studentPlans.getStudentBilling>;
type Period = Billing["periods"][number];
type PaymentAction = "record" | "correct" | "reverse";

const periodKey = (period: Period) =>
  period.planType + ":" + period.periodStart;
function periodTitle(period: Period) {
  const label = {
    Mensal: "Mensalidade",
    Semestral: "Semestralidade",
    Anual: "Anuidade",
  }[period.planType];
  return label + " " + monthName(period.periodStart.slice(0, 7));
}

function StudentBilling({ id }: { id: Id<"students"> }) {
  const today = useToday();
  const data = useQuery(api.studentPlans.getStudentBilling, {
    studentId: id,
    refreshDay: today,
  });
  const setActive = useMutation(api.studentPlans.setPlanActive);
  const task = useTask();
  const [shown, setShown] = useState(2);
  const [selection, setSelection] = useState<{
    key: string;
    action: PaymentAction;
  }>();
  const [audit, setAudit] = useState(false);
  const [planExpanded, setPlanExpanded] = useState(false);
  const events = usePaginatedQuery(
    api.studentPlans.listPaymentEvents,
    { studentId: id },
    { initialNumItems: 8 },
  );
  if (!data) return <Pending />;
  const plan = data.student.plan;
  const unpaid = data.periods.filter(
    (period) => !period.paid && period.periodStart <= today,
  );
  const visible = [...data.periods]
    .sort((a, b) => {
      const aFuture = a.periodStart > today;
      const bFuture = b.periodStart > today;
      if (aFuture !== bFuture) return aFuture ? 1 : -1;
      return aFuture
        ? a.periodStart.localeCompare(b.periodStart)
        : b.periodStart.localeCompare(a.periodStart);
    })
    .slice(0, shown);
  const selectedPeriod = data.periods.find(
    (period) => periodKey(period) === selection?.key,
  );
  return (
    <View style={[appLayout.group, { marginTop: 8 }]}>
      <View style={appLayout.between}>
        <AppText tone="section">Pagamentos</AppText>
        <Choose
          label="Escolher período para registrar pagamento"
          hideLabel
          options={unpaid.map((period) => ({
            value: periodKey(period),
            label: periodTitle(period),
          }))}
          onChange={(key) => setSelection({ key, action: "record" })}
          renderTrigger={(_, open) => (
            <AppButton
              compact
              label="Registrar"
              icon={<Art name="add" />}
              disabled={!unpaid.length}
              onPress={() => {
                if (unpaid.length === 1)
                  setSelection({ key: periodKey(unpaid[0]), action: "record" });
                else open();
              }}
            />
          )}
        />
      </View>
      {selection &&
        selectedPeriod &&
        !visible.some((period) => periodKey(period) === selection.key) && (
          <AppCard>
            <AppText tone="heading">{periodTitle(selectedPeriod)}</AppText>
            <PaymentForm
              key={selection.key + selection.action + selectedPeriod.updatedAt}
              studentId={id}
              period={selectedPeriod}
              action={selection.action}
              today={today}
              close={() => setSelection(undefined)}
            />
          </AppCard>
        )}
      {visible.map((period) => {
        const key = periodKey(period);
        const late = !period.paid && !!period.dueDate && period.dueDate < today;
        const actor = events.results.find(
          (event) =>
            event.periodStart === period.periodStart &&
            event.planType === period.planType,
        )?.actorName;
        return (
          <AppCard key={key} style={{ padding: 12, gap: 8 }}>
            <View style={appLayout.between}>
              <View style={appLayout.fill}>
                <AppText tone="heading">{periodTitle(period)}</AppText>
                <AppText tone="monoSmall">
                  Venc. {dateLabel(period.dueDate ?? period.periodStart)} ·{" "}
                  {cash(period.amountCents)}
                </AppText>
              </View>
              <AppBadge
                tone={period.paid ? "positive" : late ? "danger" : "warning"}
              >
                {period.paid ? "Pago" : late ? "Em atraso" : "Em aberto"}
              </AppBadge>
            </View>
            <View style={[appLayout.between, { flexWrap: "wrap" }]}>
              <View style={appLayout.inline}>
                {period.paid ? (
                  <>
                    <AppButton
                      compact
                      secondary
                      label="Corrigir"
                      onPress={() => setSelection({ key, action: "correct" })}
                    />
                    <AppButton
                      compact
                      secondary
                      danger
                      label="Estornar"
                      onPress={() => setSelection({ key, action: "reverse" })}
                    />
                  </>
                ) : (
                  period.periodStart <= today && (
                    <AppButton
                      compact
                      secondary
                      label="Registrar"
                      onPress={() => setSelection({ key, action: "record" })}
                    />
                  )
                )}
              </View>
              {actor && <AppText tone="small">Auditoria: {actor}</AppText>}
            </View>
            {selection?.key === key && (
              <PaymentForm
                key={key + selection.action + period.updatedAt}
                studentId={id}
                period={period}
                action={selection.action}
                today={today}
                close={() => setSelection(undefined)}
              />
            )}
          </AppCard>
        );
      })}
      {!visible.length && (
        <AppText tone="small">Nenhum período disponível.</AppText>
      )}
      <View style={[appLayout.inline, { flexWrap: "wrap" }]}>
        {data.periods.length > shown && (
          <AppButton
            compact
            secondary
            label="Mais períodos"
            onPress={() => setShown(shown + 6)}
          />
        )}
        <AppButton
          compact
          secondary
          label={audit ? "Fechar auditoria" : "Ver auditoria"}
          onPress={() => setAudit(!audit)}
        />
        <AppButton
          compact
          secondary
          label={planExpanded ? "Fechar plano" : "Plano do aluno"}
          onPress={() => setPlanExpanded(!planExpanded)}
        />
      </View>
      {audit && (
        <AppCard>
          {events.results.map((event) => (
            <View key={event._id} style={appLayout.group}>
              <AppText tone="label">{event.reason}</AppText>
              <AppText tone="small">
                {[
                  event.actorName,
                  new Date(event.recordedAt).toLocaleDateString("pt-BR"),
                  cash(event.after.amountCents),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </AppText>
            </View>
          ))}
          {events.status === "CanLoadMore" && (
            <AppButton
              compact
              secondary
              label="Mais alterações"
              onPress={() => events.loadMore(8)}
            />
          )}
          {events.status === "Exhausted" && !events.results.length && (
            <AppText tone="small">Nenhuma alteração registrada.</AppText>
          )}
        </AppCard>
      )}
      {planExpanded && (
        <AppCard>
          <AppText tone="heading">Plano {plan.type}</AppText>
          <AppText tone="small">
            Início em {dateLabel(plan.startDate)} ·{" "}
            {plan.isActive ? "Ativo" : "Inativo"}
          </AppText>
          <AppButton
            secondary
            label={plan.isActive ? "Desativar aluno" : "Ativar aluno"}
            disabled={task.busy}
            onPress={() =>
              confirm(
                plan.isActive ? "Desativar aluno?" : "Ativar aluno?",
                "Esta alteração afeta o acesso deste aluno.",
                () =>
                  void task.run(() =>
                    setActive({ studentId: id, isActive: !plan.isActive }),
                  ),
              )
            }
          />
          <Notice error={task.error} />
        </AppCard>
      )}
    </View>
  );
}

function PaymentForm({
  studentId,
  period,
  action,
  today,
  close,
}: {
  studentId: Id<"students">;
  period: Period;
  action: PaymentAction;
  today: string;
  close: () => void;
}) {
  const update = useMutation(api.studentPlans.setPayment);
  const [date, setDate] = useState(period.paidOn || today);
  const [amount, setAmount] = useState(
    period.amountCents != null ? String(period.amountCents / 100) : "",
  );
  const [notes, setNotes] = useState(period.notes);
  const [reason, setReason] = useState("");
  const task = useTask();
  function save() {
    const paid = action !== "reverse";
    void task.run(async () => {
      await update({
        studentId,
        planType: period.planType,
        periodStart: period.periodStart,
        periodEnd: period.periodEnd,
        expectedUpdatedAt: period.updatedAt,
        paid,
        paidOn: paid ? date : undefined,
        amountCents: paid ? moneyInput(amount) : undefined,
        notes,
        reason,
      });
      close();
    });
  }
  return (
    <>
      <View style={appLayout.divider} />
      {action !== "reverse" && (
        <>
          <AppDate
            label="Data do pagamento"
            value={date}
            maximum={today}
            onChange={setDate}
          />
          <AppField
            label="Valor recebido (R$)"
            value={amount}
            keyboardType="decimal-pad"
            onChangeText={setAmount}
          />
          <AppField
            label="Observações"
            value={notes}
            onChangeText={setNotes}
            multiline
          />
        </>
      )}
      {action !== "record" && (
        <AppField
          label={
            action === "reverse" ? "Motivo do estorno" : "Motivo da correção"
          }
          value={reason}
          onChangeText={setReason}
        />
      )}
      <Notice error={task.error} />
      <View style={appLayout.inline}>
        <AppButton
          compact
          secondary
          label="Cancelar"
          onPress={close}
          disabled={task.busy}
        />
        <AppButton
          compact
          secondary={action === "reverse"}
          danger={action === "reverse"}
          label={
            action === "record"
              ? "Registrar pagamento"
              : action === "correct"
                ? "Salvar correção"
                : "Confirmar estorno"
          }
          disabled={task.busy || (action !== "record" && !reason.trim())}
          onPress={() =>
            action === "reverse"
              ? confirm(
                  "Estornar registro?",
                  "O período voltará a ficar em aberto.",
                  save,
                )
              : save()
          }
        />
      </View>
    </>
  );
}

export function StudentEditor({ id }: { id?: Id<"students"> }) {
  const result = useQuery(
    api.students.getStudentDetailsForStaff,
    id ? { studentId: id } : "skip",
  );
  const units = useQuery(api.unities.getAllUnities, {});
  if (!units || (id && result === undefined)) return <Pending />;
  if (id && (!result || result.role !== "admin"))
    return (
      <Page>
        <Copy>Aluno indisponível.</Copy>
      </Page>
    );
  return (
    <StudentFields
      key={id ?? "novo"}
      student={result?.role === "admin" ? result.student : undefined}
      units={units}
    />
  );
}

type StaffStudent = Extract<
  NonNullable<
    FunctionReturnType<typeof api.students.getStudentDetailsForStaff>
  >,
  { role: "admin" }
>["student"];
function StudentFields({
  student,
  units,
}: {
  student?: StaffStudent;
  units: FunctionReturnType<typeof api.unities.getAllUnities>;
}) {
  const today = useToday();
  const profile = useProfile();
  const [name, setName] = useState(student?.name ?? "");
  const [email, setEmail] = useState(student?.email ?? "");
  const [phone, setPhone] = useState(student?.phone ?? "");
  const [birth, setBirth] = useState(student?.dateOfBirth ?? "");
  const [belt, setBelt] = useState<Belt>(student?.belt ?? "White");
  const [degree, setDegree] = useState(String(student?.degree ?? 0));
  const [unit, setUnit] = useState<Id<"unities"> | undefined>(
    student?.unityIds[0],
  );
  const [photo, setPhoto] = useState<UploadPhoto>();
  const [access, setAccess] = useState<"none" | "student" | "guardian">("none");
  const [guardian, setGuardian] = useState(student?.guardianEmail ?? "");
  const [type, setType] = useState(student?.plan?.type ?? "Mensal");
  const [start, setStart] = useState(
    student?.plan?.startDate ?? (student ? today.slice(0, 7) + "-01" : today),
  );
  const [amount, setAmount] = useState(
    student?.plan?.amountCents != null
      ? String(student.plan.amountCents / 100)
      : "",
  );
  const [active, setActive] = useState(student?.plan?.isActive !== false);
  const create = useMutation(api.students.createStudentWithoutAccount);
  const edit = useMutation(api.students.updateStudent);
  const revoke = useMutation(api.students.revokeGuardianAccess);
  const invite = useAction(api.provisioning.inviteStudent);
  const inviteExisting = useAction(api.provisioning.inviteExistingStudent);
  const upload = useAction(api.studentPhotos.upload);
  const task = useTask();
  const router = useRouter();
  const gym =
    units.find((entry) => entry._id === unit)?.gymId ?? student?.gymIds[0];

  async function save() {
    if (!gym || !unit) throw new Error("Selecione uma unidade.");
    if (!name.trim()) throw new Error("Informe o nome do aluno.");
    if (access === "student" && !email.trim())
      throw new Error("Informe o e-mail do aluno.");
    if (access === "guardian" && !guardian.trim())
      throw new Error("Informe o e-mail do responsável.");
    const plan = {
      type,
      startDate: start,
      amountCents: moneyInput(amount),
      isActive: active,
    };
    const photoId = photo
      ? await upload({
          gymId: gym,
          base64: photo.base64,
          contentType: photo.contentType,
          fileName: photo.fileName,
        })
      : undefined;
    const fields = {
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      dateOfBirth: birth,
      belt,
      degree: Number(degree),
      photoId,
    };
    const accessFields = {
      ...fields,
      dateOfBirth: birth || undefined,
      gymId: gym,
      unityId: unit,
      guardianEmail: access === "guardian" ? guardian.trim() : undefined,
    };
    if (student) {
      if (access !== "none") {
        await inviteExisting({ ...accessFields, studentId: student._id });
      } else {
        await edit({
          ...fields,
          studentId: student._id,
          plan,
          gymIds: gym === student.gymIds[0] ? student.gymIds : [gym],
          unityIds: unit === student.unityIds[0] ? student.unityIds : [unit],
        });
      }
    } else if (access !== "none") await invite({ ...accessFields, plan });
    else
      await create({
        ...fields,
        dateOfBirth: birth || undefined,
        gymId: gym,
        unityId: unit,
        plan,
      });
    router.back();
  }

  return (
    <Page>
      <Title>{student ? "Editar aluno" : "Adicionar aluno"}</Title>
      <Card title="Dados do aluno">
        <Field label="Nome" value={name} onChangeText={setName} />
        <Field
          label="E-mail"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <Field
          label="Telefone"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />
        <DateField
          label="Data de nascimento"
          value={birth}
          onChange={setBirth}
          maximum={today}
          optional
        />
        <Choose
          label="Unidade"
          value={unit}
          onChange={setUnit}
          options={units
            .filter(
              (item) =>
                item.gymId &&
                (!profile.activeGymId || item.gymId === profile.activeGymId),
            )
            .map((item) => ({
              value: item._id,
              label: item.name ?? item.address,
            }))}
        />
        <Choose
          label="Faixa"
          value={belt}
          onChange={setBelt}
          options={BELTS.map((item) => ({
            value: item,
            label: BELT_LABELS[item],
          }))}
        />
        <Choose
          label="Grau"
          value={degree}
          onChange={setDegree}
          options={Array.from({ length: 8 }, (_, index) => ({
            value: String(index),
            label: String(index),
          }))}
        />
      </Card>
      <Card title="Foto">
        <PhotoPicker photo={photo} onChange={setPhoto} />
      </Card>
      <Card title="Acesso ao aplicativo">
        <Choose
          label="Convite"
          value={access}
          onChange={setAccess}
          options={[
            {
              value: "none",
              label: student ? "Manter acesso atual" : "Sem convite",
            },
            { value: "student", label: "Convidar aluno" },
            { value: "guardian", label: "Convidar responsável" },
          ]}
        />
        {access === "guardian" && (
          <Field
            label="E-mail do responsável"
            value={guardian}
            onChangeText={setGuardian}
            keyboardType="email-address"
            autoCapitalize="none"
          />
        )}
        {!!student?.guardianEmail && (
          <Button
            label="Revogar acesso do responsável"
            secondary
            disabled={task.busy}
            onPress={() =>
              confirm(
                "Revogar acesso?",
                "O responsável perderá acesso a este perfil.",
                () =>
                  void task.run(async () => {
                    await revoke({ studentId: student._id });
                    setGuardian("");
                  }),
              )
            }
          />
        )}
      </Card>
      {(!student || access === "none") && (
        <Card title="Plano do aluno">
          <Choose
            label="Periodicidade"
            value={type}
            onChange={setType}
            options={["Mensal", "Semestral", "Anual"].map((label) => ({
              value: label as typeof type,
              label,
            }))}
          />
          <DateField
            label="Início do plano"
            value={start}
            onChange={setStart}
          />
          <Field
            label="Valor por período (R$)"
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="Usar valor da unidade"
          />
          <Button
            label={active ? "Plano ativo" : "Plano inativo"}
            onPress={() => setActive(!active)}
            secondary={!active}
          />
        </Card>
      )}
      <Notice error={task.error} />
      <Button
        label="Salvar aluno"
        disabled={task.busy || !name.trim() || !unit}
        onPress={() => void task.run(save)}
      />
    </Page>
  );
}
