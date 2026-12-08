import { useAction, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Photo, PhotoPicker, type UploadPhoto } from "@/components/photo";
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
  type Doc,
  type Id,
} from "@/lib/data";
import { useProfile } from "@/lib/session";

export function Units() {
  const units = useQuery(api.unities.getAllUnities, {});
  const router = useRouter();
  if (!units) return <Pending />;
  return (
    <SearchList
      title="Unidades"
      data={units}
      itemKey={(item) => item._id}
      label={(item) => [item.name, item.address].join(" ")}
      action={
        <Button
          label="Nova unidade"
          onPress={() => router.push("/unidade/editar")}
        />
      }
      render={(item) => (
        <Row
          title={item.name || item.address}
          detail={item.name ? item.address : item.phone}
          onPress={() =>
            router.push({
              pathname: "/unidade/editar",
              params: { id: item._id },
            })
          }
        />
      )}
    />
  );
}

const addressFields = {
  street: "Logradouro",
  number: "Número",
  complement: "Complemento",
  district: "Bairro",
  city: "Cidade",
  state: "UF",
  postalCode: "CEP",
};
type Address = Record<keyof typeof addressFields, string>;
const emptyAddress: Address = {
  street: "",
  number: "",
  complement: "",
  district: "",
  city: "",
  state: "",
  postalCode: "",
};

export function UnitEditor({ id }: { id?: Id<"unities"> }) {
  const item = useQuery(
    api.unities.getUnityById,
    id ? { unityId: id } : "skip",
  );
  const gyms = useQuery(api.gyms.getAllGyms, {});
  if (!gyms || (id && item === undefined)) return <Pending />;
  if (id && !item)
    return (
      <Page>
        <Copy>Unidade indisponível.</Copy>
      </Page>
    );
  return <UnitFields key={id ?? "nova"} item={item ?? undefined} gyms={gyms} />;
}

function UnitFields({
  item,
  gyms,
}: {
  item?: Doc<"unities">;
  gyms: FunctionReturnType<typeof api.gyms.getAllGyms>;
}) {
  const profile = useProfile();
  const [gym, setGym] = useState(
    item?.gymId ?? profile.activeGymId ?? gyms[0]?._id,
  );
  const [name, setName] = useState(item?.name ?? "");
  const [phone, setPhone] = useState(item?.phone ?? "");
  const [address, setAddress] = useState(item?.addressDetails ?? emptyAddress);
  const [legacy, setLegacy] = useState(item?.address ?? "");
  const create = useMutation(api.unities.createUnity);
  const update = useMutation(api.unities.updateUnity);
  const router = useRouter();
  const task = useTask();
  return (
    <Page>
      <Title>{item ? "Editar unidade" : "Nova unidade"}</Title>
      <Card title="Informações da unidade">
        <Choose
          label="Academia"
          value={gym}
          onChange={setGym}
          options={gyms.map((item) => ({ value: item._id, label: item.name }))}
        />
        <Field label="Nome" value={name} onChangeText={setName} />
        <Field
          label="Telefone"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />
      </Card>
      <Card title="Endereço">
        {item?.address && !item.addressDetails ? (
          <Field
            label="Endereço atual"
            value={legacy}
            onChangeText={setLegacy}
          />
        ) : null}
        {(Object.keys(addressFields) as (keyof Address)[]).map((key) => (
          <Field
            key={key}
            label={addressFields[key]}
            value={address[key]}
            onChangeText={(value) => setAddress({ ...address, [key]: value })}
          />
        ))}
      </Card>
      {!!item?.gymId && <UnitPrices key={item._id} item={item} />}
      <Notice error={task.error} />
      <Button
        label="Salvar unidade"
        disabled={task.busy || !name.trim() || !gym}
        onPress={() =>
          void task.run(async () => {
            if (!gym) return;
            const structured = Object.values(address).some((value) =>
              value.trim(),
            );
            if (!structured && !legacy.trim())
              throw new Error("Informe o endereço da unidade.");
            const fields = {
              name: name.trim(),
              phone,
              address: legacy,
              addressDetails: structured ? address : undefined,
              gymId: gym,
            };
            if (item) await update({ ...fields, unityId: item._id });
            else await create(fields);
            router.back();
          })
        }
      />
    </Page>
  );
}

function UnitPrices({ item }: { item: Doc<"unities"> }) {
  const set = useMutation(api.unities.setStudentPlanPrices);
  const task = useTask();
  const [values, setValues] = useState(
    Object.fromEntries(
      (["Mensal", "Semestral", "Anual"] as const).map((key) => {
        const value = item.studentPlanPrices?.[key];
        return [key, value == null ? "" : String(value / 100)];
      }),
    ) as Record<"Mensal" | "Semestral" | "Anual", string>,
  );
  const [saved, setSaved] = useState(false);
  return (
    <Card title="Valores dos planos dos alunos">
      {(["Mensal", "Semestral", "Anual"] as const).map((key) => (
        <Field
          key={key}
          label={key + " (R$)"}
          value={values[key]}
          keyboardType="decimal-pad"
          onChangeText={(value) => {
            setValues({ ...values, [key]: value });
            setSaved(false);
          }}
        />
      ))}
      <Button
        label="Salvar valores"
        secondary
        disabled={task.busy}
        onPress={() =>
          void task.run(async () => {
            if (item.gymId)
              await set({
                gymId: item.gymId,
                unityId: item._id,
                prices: {
                  Mensal: moneyInput(values.Mensal),
                  Semestral: moneyInput(values.Semestral),
                  Anual: moneyInput(values.Anual),
                },
              });
            setSaved(true);
          })
        }
      />
      {saved && <Copy>Valores salvos.</Copy>}
      <Notice error={task.error} />
    </Card>
  );
}

export function Academy() {
  const gyms = useQuery(api.gyms.getAllGyms, {});
  const profile = useProfile();
  const gym =
    gyms?.find((item) => item._id === profile.activeGymId) ?? gyms?.[0];
  const subscription = useQuery(
    api.billing.getStatus,
    gym ? { gymId: gym._id } : "skip",
  );
  if (!gyms) return <Pending />;
  if (!gym)
    return (
      <Page>
        <Copy>Nenhuma academia disponível.</Copy>
      </Page>
    );
  return (
    <Page>
      <Title>Academia</Title>
      <AcademyFields key={gym._id} gym={gym} />
      <Card title="Assinatura da plataforma">
        {subscription ? (
          <>
            <Copy>
              {subscription.plan.name} · {cash(subscription.plan.amount)}
            </Copy>
            <Copy>
              {subscription.hasAccess ? "Acesso ativo" : "Pagamento pendente"}
            </Copy>
            <Copy>
              Vencimento{" "}
              {subscription.paidThrough
                ? new Date(subscription.paidThrough).toLocaleDateString("pt-BR")
                : "—"}
            </Copy>
          </>
        ) : (
          <Copy>Carregando assinatura…</Copy>
        )}
        <Copy>Gerencie a assinatura pelo portal web.</Copy>
      </Card>
    </Page>
  );
}

function AcademyFields({ gym }: { gym: Doc<"gyms"> }) {
  const [form, set] = useState({
    name: gym.name,
    teamName: gym.teamName ?? "",
    cnpj: gym.cnpj,
    phone: gym.phone,
    email: gym.email,
    founded: gym.founded,
    primaryColor: gym.branding?.primaryColor ?? "",
    secondaryColor: gym.branding?.secondaryColor ?? "",
  });
  const [due, setDue] = useState(String(gym.studentPaymentDueDay ?? ""));
  const [reminders, setReminders] = useState(
    Boolean(gym.studentPaymentRemindersEnabled),
  );
  const [photo, setPhoto] = useState<UploadPhoto>();
  const [logo, setLogo] = useState(gym.branding?.logoUrl);
  const [saved, setSaved] = useState(false);
  const update = useMutation(api.gyms.updateGym);
  const upload = useAction(api.images.uploadBase64);
  const task = useTask();
  function field(key: keyof typeof form, label: string) {
    return (
      <Field
        label={label}
        value={form[key]}
        onChangeText={(value) => {
          set({ ...form, [key]: value });
          setSaved(false);
        }}
      />
    );
  }
  return (
    <>
      <Card title="Informações da academia">
        {field("name", "Nome")}
        {field("teamName", "Equipe")}
        {field("cnpj", "CNPJ")}
        {field("phone", "Telefone")}
        {field("email", "E-mail")}
        <DateField
          label="Data de fundação"
          value={/^\d{4}-\d{2}-\d{2}$/.test(form.founded) ? form.founded : ""}
          onChange={(value) => set({ ...form, founded: value })}
        />
      </Card>
      <Card title="Mensalidades">
        <Field
          label="Dia do vencimento"
          value={due}
          onChangeText={setDue}
          keyboardType="number-pad"
        />
        <Button
          label={reminders ? "Lembretes ativados" : "Lembretes desativados"}
          secondary={!reminders}
          onPress={() => setReminders(!reminders)}
        />
      </Card>
      <Card title="Identidade visual">
        {!!logo && !photo && <Photo key={logo} uri={logo} />}
        <PhotoPicker photo={photo} onChange={setPhoto} />
        {field("primaryColor", "Cor primária (HEX)")}
        {field("secondaryColor", "Cor secundária (HEX)")}
      </Card>
      {saved && <Copy>Academia atualizada.</Copy>}
      <Notice error={task.error} />
      <Button
        label="Salvar academia"
        disabled={task.busy || !form.name.trim()}
        onPress={() =>
          void task.run(async () => {
            if (
              [form.primaryColor, form.secondaryColor].some(
                (value) => value && !/^#[\da-f]{6}$/i.test(value),
              )
            )
              throw new Error("Use uma cor HEX de seis dígitos, como #09090B.");
            const logoUrl = photo
              ? (
                  await upload({
                    base64: photo.base64,
                    contentType: photo.contentType,
                    fileName: photo.fileName,
                  })
                ).url
              : logo;
            const { primaryColor, secondaryColor, ...fields } = form;
            await update({
              gymId: gym._id,
              ...fields,
              studentPaymentDueDay: due.trim() ? Number(due) : null,
              studentPaymentRemindersEnabled: reminders,
              branding: {
                logoUrl,
                primaryColor: primaryColor || undefined,
                secondaryColor: secondaryColor || undefined,
              },
            });
            setLogo(logoUrl);
            setPhoto(undefined);
            setSaved(true);
          })
        }
      />
    </>
  );
}

export function Teachers() {
  const teachers = useQuery(api.teachers.getAllTeachers, {});
  const classes = useQuery(api.classes.getAllClasses, {});
  const router = useRouter();
  if (!teachers || !classes) return <Pending />;
  return (
    <SearchList
      title="Professores"
      data={teachers}
      itemKey={(item) => item._id}
      label={(item) => item.name}
      action={
        <Button
          label="Adicionar professor"
          onPress={() => router.push("/professor/editar")}
        />
      }
      render={(item) => (
        <Row
          title={item.name}
          detail={
            item.role +
            " · " +
            classes.filter((entry) => entry.teacherIds.includes(item._id))
              .length +
            " aula(s)"
          }
          onPress={() =>
            router.push({
              pathname: "/professor/[id]",
              params: { id: item._id },
            })
          }
        />
      )}
    />
  );
}

export function TeacherHistory({ id }: { id?: Id<"teachers"> }) {
  const today = useToday();
  const data = useQuery(api.classSessions.getTeacherClassHistory, {
    teacherId: id,
    refreshMonth: today.slice(0, 7),
  });
  const teacher = useQuery(
    api.teachers.getTeacherById,
    data?.isAdmin && id ? { teacherId: id } : "skip",
  );
  const classes = useQuery(api.classes.getStaffClasses, data ? {} : "skip");
  const router = useRouter();
  const [limit, setLimit] = useState(10);
  if (data === undefined) return <Pending />;
  if (!data)
    return (
      <Page>
        <Copy>Histórico indisponível.</Copy>
      </Page>
    );
  return (
    <Page>
      <Title>{data.teacher.name}</Title>
      <Card title="Professor">
        {!!data.teacher.picture && <Photo uri={data.teacher.picture} />}
        <Copy>
          {data.teacher.role} · {BELT_LABELS[data.teacher.belt]}
        </Copy>
        {teacher && (
          <Copy>
            {teacher.email} · {teacher.phone}
          </Copy>
        )}
        {!!(data.isAdmin && id) && (
          <Button
            label="Editar professor"
            secondary
            onPress={() =>
              router.push({
                pathname: "/professor/editar",
                params: { id: id! },
              })
            }
          />
        )}
      </Card>
      <Card title="Este mês">
        <Copy>
          {data.monthly.classes} aula(s) ·{" "}
          {Math.floor(data.monthly.minutes / 60)} h {data.monthly.minutes % 60}{" "}
          min
        </Copy>
      </Card>
      <Card title="Aulas vinculadas">
        {classes?.classes
          .filter((item) => item.teacherIds.includes(data.teacher.id))
          .map((item) => (
            <Row
              key={item._id}
              title={item.classType + " · " + item.startHour}
              onPress={() =>
                router.push({
                  pathname: "/aula/[id]",
                  params: { id: item._id },
                })
              }
            />
          ))}
      </Card>
      <Card title="Histórico de aulas ministradas">
        {data.classes.slice(0, limit).map((item) => (
          <Row
            key={item.sessionId}
            title={item.title}
            detail={[dateLabel(item.date), ...item.units].join(" · ")}
            onPress={
              item.classId
                ? () =>
                    router.push({
                      pathname: "/sessao/[id]",
                      params: { id: item.sessionId },
                    })
                : undefined
            }
          />
        ))}
        {!data.classes.length && <Copy>Nenhuma aula registrada.</Copy>}
        {data.classes.length > limit && (
          <Button
            label="Mais aulas"
            secondary
            onPress={() => setLimit(limit + 10)}
          />
        )}
      </Card>
    </Page>
  );
}

export function TeacherEditor({ id }: { id?: Id<"teachers"> }) {
  const item = useQuery(
    api.teachers.getTeacherById,
    id ? { teacherId: id } : "skip",
  );
  const units = useQuery(api.unities.getAllUnities, {});
  if (!units || (id && item === undefined)) return <Pending />;
  if (id && !item)
    return (
      <Page>
        <Copy>Professor indisponível.</Copy>
      </Page>
    );
  return (
    <TeacherFields key={id ?? "novo"} item={item ?? undefined} units={units} />
  );
}

function TeacherFields({
  item,
  units,
}: {
  item?: NonNullable<FunctionReturnType<typeof api.teachers.getTeacherById>>;
  units: Doc<"unities">[];
}) {
  const active = useProfile();
  const [fields, setFields] = useState({
    name: item?.name ?? "",
    phone: item?.phone ?? "",
    email: item?.email ?? "",
    role: item?.role ?? "",
    belt: item?.belt ?? "White",
    degree: String(item?.degree ?? 0),
    classType: item?.classType ?? "GI",
    userType: item?.userType ?? "Normal",
  });
  const [unit, setUnit] = useState(item?.unityIds[0]);
  const [photo, setPhoto] = useState<UploadPhoto>();
  const invite = useAction(api.provisioning.inviteTeacher);
  const update = useMutation(api.teachers.updateTeacher);
  const upload = useAction(api.images.uploadBase64);
  const router = useRouter();
  const task = useTask();
  function field(key: "name" | "phone" | "email" | "role", label: string) {
    return (
      <Field
        label={label}
        value={fields[key]}
        onChangeText={(value) => setFields({ ...fields, [key]: value })}
      />
    );
  }
  return (
    <Page>
      <Title>{item ? "Editar professor" : "Adicionar professor"}</Title>
      <Card title="Cadastro">
        {field("name", "Nome")}
        {field("email", "E-mail")}
        {field("phone", "Telefone")}
        {field("role", "Função")}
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
          label="Faixa"
          value={fields.belt}
          onChange={(belt) => setFields({ ...fields, belt })}
          options={BELTS.map((value) => ({ value, label: BELT_LABELS[value] }))}
        />
        <Choose
          label="Grau"
          value={fields.degree}
          onChange={(degree) => setFields({ ...fields, degree })}
          options={Array.from({ length: 8 }, (_, i) => ({
            value: String(i),
            label: String(i),
          }))}
        />
        <Choose
          label="Modalidade"
          value={fields.classType}
          onChange={(classType) => setFields({ ...fields, classType })}
          options={[
            { value: "GI", label: "Gi" },
            { value: "NOGI", label: "No-Gi" },
            { value: "GI_NOGI", label: "Gi e No-Gi" },
          ]}
        />
        <Choose
          label="Permissão"
          value={fields.userType}
          onChange={(userType) => setFields({ ...fields, userType })}
          options={[
            { value: "Normal", label: "Professor" },
            { value: "Admin", label: "Administrador" },
          ]}
        />
      </Card>
      <Card title="Foto">
        <PhotoPicker photo={photo} onChange={setPhoto} />
      </Card>
      <Notice error={task.error} />
      <Button
        label={item ? "Salvar professor" : "Enviar convite"}
        disabled={
          task.busy || !unit || !fields.email.trim() || !fields.name.trim()
        }
        onPress={() =>
          void task.run(async () => {
            const gym = units.find((entry) => entry._id === unit)?.gymId;
            if (!gym || !unit) throw new Error("Selecione uma unidade.");
            const picture = photo
              ? (
                  await upload({
                    base64: photo.base64,
                    contentType: photo.contentType,
                    fileName: photo.fileName,
                  })
                ).url
              : (item?.picture ?? "");
            const data = { ...fields, degree: Number(fields.degree), picture };
            if (item)
              await update({
                ...data,
                teacherId: item._id,
                gymIds: item.gymIds[0] === gym ? item.gymIds : [gym],
                unityIds: item.unityIds[0] === unit ? item.unityIds : [unit],
              });
            else await invite({ ...data, gymId: gym, unityId: unit });
            router.back();
          })
        }
      />
    </Page>
  );
}
