import {
  useAction,
  useMutation,
  usePaginatedQuery,
  useQuery,
} from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Linking } from "react-native";
import {
  PhotoPicker,
  PrivatePhoto,
  imageUri,
  type UploadPhoto,
} from "@/components/photo";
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
  api,
  BELTS,
  BELT_LABELS,
  cash,
  dateLabel,
  moneyInput,
  useToday,
  type Belt,
  type Id,
} from "@/lib/data";
import { useProfile } from "@/lib/session";

export function Students() {
  const today = useToday();
  const students = useQuery(api.students.getAllStudents, {
    paymentStatusDay: today,
  });
  const router = useRouter();
  if (!students) return <Pending />;
  return (
    <SearchList
      title="Alunos"
      data={students}
      label={(item) => item.name}
      itemKey={(item) => item._id}
      action={
        <Button
          label="Adicionar aluno"
          onPress={() => router.push("/aluno/editar")}
        />
      }
      render={(item) => (
        <Row
          title={item.name}
          detail={
            BELT_LABELS[item.belt] +
            " · " +
            (item.plan?.isActive === false ? "Inativo" : "Ativo")
          }
          onPress={() =>
            router.push({ pathname: "/aluno/[id]", params: { id: item._id } })
          }
        />
      )}
    />
  );
}

export function StudentDetails({ id }: { id: Id<"students"> }) {
  const result = useQuery(api.students.getStudentDetailsForStaff, {
    studentId: id,
  });
  const photo = useAction(api.studentPhotos.read);
  const attendance = useQuery(
    api.attendance.getStudentAttendanceHistory,
    result ? { studentId: id } : "skip",
  );
  const [shown, setShown] = useState(10);
  const router = useRouter();
  if (result === undefined) return <Pending />;
  if (result === null)
    return (
      <Page>
        <Copy>Aluno indisponível.</Copy>
      </Page>
    );
  const student = result.student;
  return (
    <Page>
      <Title>{student.name}</Title>
      <Card title="Cadastro">
        {!!student.picture && (
          <PrivatePhoto
            key={id}
            load={async () => {
              const value = await photo({ studentId: id });
              return value && imageUri(value.bytes, value.contentType);
            }}
          />
        )}
        <Copy>
          Faixa {BELT_LABELS[student.belt]} · {student.degree} grau(s)
        </Copy>
        {result.role === "admin" && (
          <>
            <Copy>
              {result.student.email || "Sem e-mail"} ·{" "}
              {result.student.phone || "Sem telefone"}
            </Copy>
            <Copy>Nascimento {dateLabel(result.student.dateOfBirth)}</Copy>
            {!!result.student.guardianEmail && (
              <Row
                title="Responsável"
                detail={result.guardianName ?? result.student.guardianEmail}
              />
            )}
            <Button
              label="Editar aluno"
              secondary
              onPress={() =>
                router.push({ pathname: "/aluno/editar", params: { id } })
              }
            />
          </>
        )}
      </Card>
      <Graduation id={id} />
      <Card title="Frequência">
        <Copy>
          {attendance
            ? attendance.total + " presenças"
            : "Buscando frequência…"}
        </Copy>
        {attendance?.classes.slice(0, shown).map((item) => (
          <Row
            key={item.sessionId}
            title={item.title}
            detail={[
              dateLabel(item.date),
              ...item.units,
              item.verified ? "Validada pela equipe" : "Confirmada pelo aluno",
            ].join(" · ")}
          />
        ))}
        {(attendance?.total ?? 0) > shown && (
          <Button
            label="Carregar mais presenças"
            secondary
            onPress={() => setShown(shown + 10)}
          />
        )}
      </Card>
      {result.role === "admin" && <StudentBilling id={id} />}
    </Page>
  );
}

function Graduation({ id }: { id: Id<"students"> }) {
  const today = useToday();
  const manual = useTask();
  const progress = useQuery(api.graduations.getStudentProgress, {
    studentId: id,
    refreshDay: today,
  });
  const history = useQuery(api.students.getGraduationHistory, {
    studentId: id,
  });
  return (
    <Card title="Graduação">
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
      ) : null}
      {history?.map((entry) => (
        <Row
          key={entry._id}
          title={BELT_LABELS[entry.belt] + " · " + entry.degree + " grau(s)"}
          detail={
            BELT_LABELS[entry.previousBelt] +
            " · " +
            entry.previousDegree +
            " grau(s) → " +
            BELT_LABELS[entry.belt] +
            " · " +
            dateLabel(
              entry.effectiveOn ??
                new Date(entry.recordedAt).toISOString().slice(0, 10),
            )
          }
        />
      ))}
      {history && !history.length && <Copy>Nenhuma graduação registrada.</Copy>}
      <Notice error={manual.error} />
      <Button
        label="Consultar manual de graduação"
        secondary
        disabled={manual.busy}
        onPress={() =>
          void manual.run(() =>
            Linking.openURL("https://cbjj.com.br/graduation-system"),
          )
        }
      />
    </Card>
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
      <Copy>
        Faixa atual desde {dateLabel(data.beltStartedOn)} · Último grau{" "}
        {dateLabel(data.degreeAwardedOn)}
      </Copy>
      {"nextBeltLabel" in reference && (
        <Copy>Próxima faixa · {reference.nextBeltLabel}</Copy>
      )}
      {"daysRemaining" in reference && (
        <Copy>
          {reference.daysRemaining === 0
            ? "Tempo mínimo atingido"
            : "Faltam " + reference.daysRemaining + " dias"}
        </Copy>
      )}
      {data.canManageDates && (
        <Button
          label={editing ? "Fechar edição de datas" : "Informar datas"}
          secondary
          onPress={() => setEditing(!editing)}
        />
      )}
      {editing && (
        <>
          <DateField
            label="Entrada na faixa"
            value={started}
            maximum={today}
            onChange={setStarted}
          />
          {data.degree > 0 && (
            <DateField
              label="Último grau"
              value={degreeDate}
              maximum={today}
              onChange={setDegreeDate}
            />
          )}
          <Button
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
      {data.canAwardDegree && (
        <Button
          label={award ? "Fechar registro de grau" : "Registrar grau"}
          secondary
          onPress={() => setAward(!award)}
        />
      )}
      {award && (
        <>
          <DateField
            label="Data da graduação"
            value={date}
            onChange={setDate}
            maximum={today}
          />
          <Field
            label="Observações"
            multiline
            value={notes}
            onChangeText={setNotes}
          />
          <Button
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
function StudentBilling({ id }: { id: Id<"students"> }) {
  const today = useToday();
  const data = useQuery(api.studentPlans.getStudentBilling, {
    studentId: id,
    refreshDay: today,
  });
  const setActive = useMutation(api.studentPlans.setPlanActive);
  const task = useTask();
  const [shown, setShown] = useState(6);
  const [selected, setSelected] = useState("");
  const [audit, setAudit] = useState(false);
  if (!data) return <Pending />;
  const plan = data.student.plan;
  return (
    <>
      <Card title={"Plano " + plan.type}>
        <Copy>
          Início em {dateLabel(plan.startDate)} ·{" "}
          {plan.isActive ? "Ativo" : "Inativo"}
        </Copy>
        <Button
          label={plan.isActive ? "Desativar aluno" : "Ativar aluno"}
          secondary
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
      </Card>
      <Card title="Histórico de pagamentos">
        {data.periods.slice(0, shown).map((period) => {
          const key = period.periodStart + ":" + period.planType;
          return (
            <Card key={key}>
              <Row
                title={
                  dateLabel(period.periodStart) +
                  " · " +
                  (period.paid ? "Pago" : "Em aberto")
                }
                detail={cash(period.amountCents)}
                onPress={() => setSelected(selected === key ? "" : key)}
              />
              {key === selected && (
                <PaymentForm
                  key={period.updatedAt}
                  studentId={id}
                  period={period}
                  today={today}
                  close={() => setSelected("")}
                />
              )}
            </Card>
          );
        })}
        {data.periods.length > shown && (
          <Button
            label="Mais períodos"
            secondary
            onPress={() => setShown(shown + 6)}
          />
        )}
        <Button
          label={audit ? "Fechar auditoria" : "Ver auditoria"}
          secondary
          onPress={() => setAudit(!audit)}
        />
        {audit && <PaymentAudit id={id} />}
      </Card>
    </>
  );
}

function PaymentForm({
  studentId,
  period,
  today,
  close,
}: {
  studentId: Id<"students">;
  period: Billing["periods"][number];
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
  function save(paid: boolean) {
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
      <DateField
        label="Data do pagamento"
        value={date}
        maximum={today}
        onChange={setDate}
      />
      <Field
        label="Valor recebido (R$)"
        value={amount}
        keyboardType="decimal-pad"
        onChangeText={setAmount}
      />
      <Field
        label="Observações"
        value={notes}
        onChangeText={setNotes}
        multiline
      />
      {period.paid && (
        <Field
          label="Motivo da alteração"
          value={reason}
          onChangeText={setReason}
        />
      )}
      <Notice error={task.error} />
      <Button
        label={period.paid ? "Corrigir pagamento" : "Registrar pagamento"}
        disabled={task.busy || (period.paid && !reason.trim())}
        onPress={() => save(true)}
      />
      {period.paid && (
        <Button
          label="Estornar registro"
          secondary
          disabled={task.busy || !reason.trim()}
          onPress={() =>
            confirm(
              "Estornar registro?",
              "O período voltará a ficar em aberto.",
              () => save(false),
            )
          }
        />
      )}
    </>
  );
}

function PaymentAudit({ id }: { id: Id<"students"> }) {
  const result = usePaginatedQuery(
    api.studentPlans.listPaymentEvents,
    { studentId: id },
    { initialNumItems: 8 },
  );
  return (
    <>
      {result.results.map((item) => (
        <Row
          key={item._id}
          title={item.reason}
          detail={[
            item.actorName,
            new Date(item.recordedAt).toLocaleDateString("pt-BR"),
            cash(item.after.amountCents),
          ]
            .filter(Boolean)
            .join(" · ")}
        />
      ))}
      {result.status === "CanLoadMore" && (
        <Button
          label="Mais alterações"
          secondary
          onPress={() => result.loadMore(8)}
        />
      )}
      {result.status === "Exhausted" && !result.results.length && (
        <Copy>Nenhuma alteração registrada.</Copy>
      )}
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
