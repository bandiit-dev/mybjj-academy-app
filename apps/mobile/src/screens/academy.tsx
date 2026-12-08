import { useAction, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, View, type TextInputProps } from "react-native";
import {
  ActionFooter,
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
  Symbol,
  appColors,
  appLayout,
} from "@/components/app-version";
import { className } from "./classes";
import { Photo, PhotoPicker, type UploadPhoto } from "@/components/photo";
import {
  Button,
  Card,
  Choose,
  Copy,
  Field,
  Notice,
  Page,
  Pending,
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
  monthName,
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
    <AppList
      header={
        <AppHeader
          back
          title="Unidades"
          trailing={
            <AppButton
              compact
              label="Nova unidade"
              icon={<Art name="add" />}
              onPress={() => router.push("/unidade/editar")}
            />
          }
        />
      }
      tabs={{ active: "/conta", admin: true }}
      data={units}
      itemKey={(item) => item._id}
      label={(item) => [item.name, item.address].join(" ")}
      placeholder="Buscar unidade por nome ou endereço…"
      render={(item) => (
        <AppCard style={{ borderRadius: 12 }}>
          <View style={appLayout.between}>
            <View style={[appLayout.fill, { gap: 3 }]}>
              <AppText tone="heading">{item.name || item.address}</AppText>
              {!!item.name && <AppText tone="small">{item.address}</AppText>}
              {!!item.phone && <AppText tone="monoSmall">{item.phone}</AppText>}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={"Editar " + (item.name || "unidade")}
              style={iconButton}
              onPress={() =>
                router.push({
                  pathname: "/unidade/editar",
                  params: { id: item._id },
                })
              }
            >
              <Art name="edit" />
            </Pressable>
          </View>
          <View style={appLayout.divider} />
          <View style={appLayout.inline}>
            {planPeriods.map((period) => (
              <View key={period} style={appLayout.fill}>
                <AppText tone="caption">{period}</AppText>
                <AppText tone="monoSmall">
                  {cash(item.studentPlanPrices?.[period])}
                </AppText>
              </View>
            ))}
          </View>
        </AppCard>
      )}
    />
  );
}

const planPeriods = ["Mensal", "Semestral", "Anual"] as const;
const iconButton = {
  width: 40,
  height: 40,
  alignItems: "center",
  justifyContent: "center",
} as const;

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
      <AppPage header={<AppHeader back title="Academia" />}>
        <AppText>Nenhuma academia disponível.</AppText>
      </AppPage>
    );
  return <AcademyFields key={gym._id} gym={gym} subscription={subscription} />;
}

function AcademyFields({
  gym,
  subscription,
}: {
  gym: Doc<"gyms">;
  subscription?: FunctionReturnType<typeof api.billing.getStatus>;
}) {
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
  const [extra, setExtra] = useState(false);
  const [editLogo, setEditLogo] = useState(false);
  const [saved, setSaved] = useState(false);
  const update = useMutation(api.gyms.updateGym);
  const upload = useAction(api.images.uploadBase64);
  const task = useTask();

  function field(
    key: keyof typeof form,
    label: string,
    options?: TextInputProps,
  ) {
    return (
      <AppField
        label={label}
        value={form[key]}
        {...options}
        onChangeText={(value) => {
          set((previous) => ({ ...previous, [key]: value }));
          setSaved(false);
        }}
      />
    );
  }
  const save = () =>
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
        studentPaymentDueDay: due ? Number(due) : null,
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
    });
  const dueDate = subscription?.paidThrough;
  return (
    <AppPage
      header={<AppHeader back title="Academia" />}
      footer={
        <ActionFooter>
          <AppButton
            label={task.busy ? "Salvando…" : "Salvar alterações"}
            disabled={task.busy || !form.name.trim()}
            onPress={save}
          />
        </ActionFooter>
      }
    >
      <AppCard style={{ borderRadius: 16 }}>
        <View style={appLayout.between}>
          <AppText tone="heading">Dados cadastrais</AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mais dados cadastrais"
            accessibilityState={{ expanded: extra }}
            style={iconButton}
            onPress={() => setExtra((value) => !value)}
          >
            <Art name="edit" />
          </Pressable>
        </View>
        {field("name", "Nome da academia")}
        <View style={[appLayout.inline, { alignItems: "flex-end" }]}>
          <View style={appLayout.fill}>{field("teamName", "Equipe")}</View>
          <View style={appLayout.fill}>
            <AppDate
              label="Fundação"
              value={
                /^\d{4}-\d{2}-\d{2}$/.test(form.founded) ? form.founded : ""
              }
              onChange={(value) => {
                set({ ...form, founded: value });
                setSaved(false);
              }}
            />
          </View>
        </View>
        <View style={appLayout.inline}>
          <View style={appLayout.fill}>
            {field("cnpj", "CNPJ", { keyboardType: "number-pad" })}
          </View>
          <View style={appLayout.fill}>
            {field("phone", "Contato", { keyboardType: "phone-pad" })}
          </View>
        </View>
        {extra &&
          field("email", "E-mail", {
            keyboardType: "email-address",
            autoCapitalize: "none",
          })}
      </AppCard>
      <AppCard style={{ borderRadius: 16 }}>
        <AppText tone="heading">Cobrança e lembretes</AppText>
        <AppChoose
          label="Dia de vencimento padrão"
          icon="dueDropdown"
          mono
          value={due}
          onChange={(value) => {
            setDue(value);
            setSaved(false);
          }}
          options={[
            { value: "", label: "Sem dia fixo" },
            ...Array.from({ length: 31 }, (_, index) => ({
              value: String(index + 1),
              label: "Dia " + (index + 1) + " de cada mês",
            })),
          ]}
        />
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: reminders }}
          style={appLayout.inline}
          onPress={() => {
            setReminders(!reminders);
            setSaved(false);
          }}
        >
          <View style={appLayout.fill}>
            <AppText tone="heading">Lembretes por e-mail</AppText>
            <AppText tone="small">
              Enviar aviso 3 dias antes do vencimento
            </AppText>
          </View>
          {reminders ? (
            <Art name="selected" />
          ) : (
            <Symbol name="radio" size={16} />
          )}
        </Pressable>
      </AppCard>
      <AppCard style={{ borderRadius: 16 }}>
        <View style={appLayout.between}>
          <AppText tone="heading">Identidade visual</AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Editar logo da academia"
            accessibilityState={{ expanded: editLogo }}
            style={iconButton}
            onPress={() => setEditLogo((value) => !value)}
          >
            <Art name="edit" />
          </Pressable>
        </View>
        <View style={appLayout.inline}>
          <View style={appLayout.fill}>
            {field("primaryColor", "Cor primária (HEX)", {
              autoCapitalize: "characters",
            })}
          </View>
          <View style={appLayout.fill}>
            {field("secondaryColor", "Cor secundária (HEX)", {
              autoCapitalize: "characters",
            })}
          </View>
        </View>
        {editLogo && (
          <>
            {!!logo && !photo && <Photo key={logo} uri={logo} />}
            <PhotoPicker
              photo={photo}
              onChange={(value) => {
                setPhoto(value);
                setSaved(false);
              }}
            />
          </>
        )}
      </AppCard>
      <AppCard style={{ borderRadius: 16 }}>
        <View style={appLayout.between}>
          <AppText tone="heading">Assinatura da plataforma</AppText>
          {subscription && (
            <AppBadge tone={subscription.hasAccess ? "positive" : "warning"}>
              {subscription.hasAccess ? "Ativa" : "Pagamento pendente"}
            </AppBadge>
          )}
        </View>
        {subscription ? (
          <>
            <View style={appLayout.between}>
              <AppText tone="heading" style={appLayout.fill}>
                {subscription.plan.name}
              </AppText>
              <AppText tone="mono">
                {cash(subscription.plan.amount)} / mês
              </AppText>
            </View>
            <AppText tone="monoSmall">
              Próximo vencimento{" "}
              {dueDate
                ? new Date(dueDate).toLocaleDateString("pt-BR", {
                    timeZone: "America/Sao_Paulo",
                  })
                : "—"}
            </AppText>
          </>
        ) : (
          <AppText tone="small">Carregando assinatura…</AppText>
        )}
        <View style={appLayout.divider} />
        <AppText tone="small">
          Gerencie a assinatura e as solicitações de privacidade pelo portal
          web.
        </AppText>
      </AppCard>
      {saved && (
        <AppText tone="small" style={{ color: appColors.green }}>
          Academia atualizada.
        </AppText>
      )}
      <Notice error={task.error} />
    </AppPage>
  );
}

export function Teachers() {
  const teachers = useQuery(api.teachers.getAllTeachers, {});
  const units = useQuery(api.unities.getAllUnities, {});
  const month = useToday().slice(0, 7);
  const counts = useQuery(api.classSessions.getMonthlyTeachingCounts, {
    month,
  });
  const [expanded, setExpanded] = useState<Id<"teachers"> | null>();
  const opened = expanded === undefined ? teachers?.[0]?._id : expanded;
  const history = useQuery(
    api.classSessions.getTeacherClassHistory,
    opened ? { teacherId: opened, refreshMonth: month } : "skip",
  );
  const router = useRouter();
  if (!teachers || !units) return <Pending />;
  const unitNames = (ids?: Id<"unities">[]) =>
    units
      .filter((item) => ids?.includes(item._id))
      .map((item) => item.name || item.address);
  return (
    <AppList
      header={
        <AppHeader
          back
          title="Professores"
          trailing={
            <AppButton
              compact
              label="Convidar"
              icon={<Art name="invite" />}
              onPress={() => router.push("/professor/editar")}
            />
          }
        />
      }
      tabs="navigator"
      data={teachers}
      itemKey={(item) => item._id}
      label={(item) => [item.name, ...unitNames(item.unityIds)].join(" ")}
      placeholder="Buscar professor por nome ou unidade…"
      render={(item) => {
        const open = opened === item._id;
        const total =
          counts?.find((row) => row.teacherId === item._id)?.total ?? 0;
        const role = [item.role, "Faixa " + BELT_LABELS[item.belt]]
          .filter(Boolean)
          .join(" · ");
        const latest = history?.classes[0];
        const teacherHistory = () =>
          router.push({
            pathname: "/professor/[id]",
            params: { id: item._id },
          });
        return (
          <AppCard style={{ borderRadius: 16 }}>
            <View style={appLayout.inline}>
              <Pressable
                style={[appLayout.inline, appLayout.fill, { minHeight: 44 }]}
                accessibilityRole="button"
                accessibilityState={{ expanded: open }}
                onPress={() => setExpanded(open ? null : item._id)}
              >
                <AppAvatar
                  size={open ? 48 : 36}
                  name={item.name}
                  uri={item.picture}
                />
                <View style={appLayout.fill}>
                  <AppText tone="heading">{item.name}</AppText>
                  <AppText tone="small">
                    {role}
                    {open ? "" : " · " + total + " aulas/mês"}
                  </AppText>
                  {open && (
                    <AppText tone="small">
                      {[
                        item.classType === "GI_NOGI"
                          ? "GI e NO-GI"
                          : item.classType === "NOGI"
                            ? "NO-GI"
                            : "GI",
                        ...unitNames(item.unityIds),
                      ].join(" · ")}
                    </AppText>
                  )}
                </View>
                {!open && <Art name="next" />}
              </Pressable>
              {open && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={"Editar " + item.name}
                  style={iconButton}
                  onPress={() =>
                    router.push({
                      pathname: "/professor/editar",
                      params: { id: item._id },
                    })
                  }
                >
                  <Art name="edit" />
                </Pressable>
              )}
            </View>
            {open && (
              <>
                <View style={appLayout.divider} />
                <View style={appLayout.inline}>
                  <Metric
                    value={(history?.monthly.classes ?? total) + " aulas"}
                    label="Aulas no mês"
                    tinted
                  />
                  <Metric
                    value={
                      history ? teachingHours(history.monthly.minutes) : "—"
                    }
                    label="Horas ministradas"
                    tinted
                  />
                </View>
                <AppText tone="label">Histórico recente por data</AppText>
                {latest ? (
                  <TeachingRow
                    entry={latest}
                    onPress={
                      latest.classId
                        ? () =>
                            router.push({
                              pathname: "/sessao/[id]",
                              params: { id: latest.sessionId },
                            })
                        : teacherHistory
                    }
                  />
                ) : (
                  <AppText tone="small">
                    {history === undefined
                      ? "Buscando histórico…"
                      : "Nenhuma aula registrada."}
                  </AppText>
                )}
                <Pressable
                  accessibilityRole="button"
                  onPress={teacherHistory}
                  style={{
                    alignSelf: "flex-start",
                    minHeight: 28,
                    justifyContent: "center",
                  }}
                >
                  <AppText tone="caption">Ver histórico completo</AppText>
                </Pressable>
              </>
            )}
          </AppCard>
        );
      }}
    />
  );
}

function teachingHours(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  return hours + "h " + String(remaining).padStart(2, "0") + "m";
}

function Metric({
  value,
  label,
  tinted,
}: {
  value: string;
  label: string;
  tinted?: boolean;
}) {
  return (
    <AppCard
      style={[
        appLayout.fill,
        {
          padding: tinted ? 8 : 16,
          gap: 4,
          borderWidth: tinted ? 0 : 1,
          backgroundColor: tinted ? appColors.paper : appColors.card,
        },
      ]}
    >
      <AppText tone="caption">{label}</AppText>
      <AppText tone={tinted ? "monoStrong" : "title"}>{value}</AppText>
    </AppCard>
  );
}

type TeachingEntry = NonNullable<
  FunctionReturnType<typeof api.classSessions.getTeacherClassHistory>
>["classes"][number];
function TeachingRow({
  entry,
  onPress,
}: {
  entry: TeachingEntry;
  onPress?: () => void;
}) {
  return (
    <Pressable
      disabled={!onPress}
      accessibilityRole={onPress ? "button" : undefined}
      onPress={onPress}
      style={[
        appLayout.between,
        {
          padding: 12,
          minHeight: 56,
          borderWidth: 1,
          borderRadius: 10,
          borderColor: appColors.border,
          backgroundColor: appColors.card,
        },
      ]}
    >
      <View style={appLayout.fill}>
        <AppText tone="label">{entry.title}</AppText>
        <AppText tone="monoSmall">
          {[dateLabel(entry.date), ...entry.units].join(" · ")}
        </AppText>
      </View>
      {onPress && <Art name="next" />}
    </Pressable>
  );
}

export function TeacherHistory({ id }: { id?: Id<"teachers"> }) {
  const month = useToday().slice(0, 7);
  const data = useQuery(api.classSessions.getTeacherClassHistory, {
    teacherId: id,
    refreshMonth: month,
  });
  const teacher = useQuery(
    api.teachers.getTeacherById,
    data ? { teacherId: data.teacher.id } : "skip",
  );
  const classes = useQuery(api.classes.getStaffClasses, data ? {} : "skip");
  const router = useRouter();
  const [limit, setLimit] = useState(10);
  const header = (
    <AppHeader
      back
      title={id ? "Histórico do professor" : "Meu histórico"}
      trailing={
        <AppText tone="caption">
          {monthName(data?.monthly.month ?? month, "short")}
        </AppText>
      }
    />
  );
  if (data === undefined) return <Pending />;
  if (!data)
    return (
      <AppPage header={header}>
        <AppText>Histórico indisponível.</AppText>
      </AppPage>
    );
  const linked = classes?.classes.filter((item) =>
    item.teacherIds.includes(data.teacher.id),
  );
  return (
    <AppPage
      header={header}
      tabs={{
        active: data.isAdmin && id ? "/professores" : "/conta",
        admin: data.isAdmin,
      }}
    >
      <AppCard style={[appLayout.inline, { borderRadius: 16 }]}>
        <AppAvatar
          name={data.teacher.name}
          uri={data.teacher.picture}
          size={64}
        />
        <View style={appLayout.fill}>
          <AppText tone="title" style={{ fontSize: 20, lineHeight: 26 }}>
            {data.teacher.name}
          </AppText>
          <AppText tone="small">
            {[data.teacher.role, BELT_LABELS[data.teacher.belt]]
              .filter(Boolean)
              .join(" · ")}
          </AppText>
          {!!teacher?.phone && (
            <AppText tone="monoSmall">{teacher.phone}</AppText>
          )}
          {!!id && !!teacher?.email && (
            <AppText tone="small">{teacher.email}</AppText>
          )}
        </View>
        {data.isAdmin && id && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Editar professor"
            style={iconButton}
            onPress={() =>
              router.push({ pathname: "/professor/editar", params: { id } })
            }
          >
            <Art name="edit" />
          </Pressable>
        )}
      </AppCard>
      <View style={appLayout.inline}>
        <Metric value={String(data.monthly.classes)} label="Aulas no mês" />
        <Metric
          value={teachingHours(data.monthly.minutes)}
          label="Horas no mês"
        />
      </View>
      <View style={appLayout.group}>
        <AppText tone="section">Aulas vinculadas</AppText>
        <View style={[appLayout.inline, { flexWrap: "wrap" }]}>
          {linked?.map((item) => (
            <AppBadge
              key={item._id}
              tone="outline"
              onPress={() =>
                router.push({
                  pathname: "/aula/[id]",
                  params: { id: item._id },
                })
              }
            >
              {className(item)} · {item.startHour}
            </AppBadge>
          ))}
          {linked?.length === 0 && (
            <AppText tone="small">Nenhuma aula vinculada.</AppText>
          )}
        </View>
      </View>
      <View style={appLayout.group}>
        <AppText tone="section">Sessões registradas</AppText>
        {data.classes.slice(0, limit).map((item) => (
          <TeachingRow
            key={item.sessionId}
            entry={item}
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
        {!data.classes.length && (
          <AppText tone="small">Nenhuma aula registrada.</AppText>
        )}
        {data.classes.length > limit && (
          <AppButton
            label="Mais aulas"
            secondary
            onPress={() => setLimit(limit + 10)}
          />
        )}
      </View>
    </AppPage>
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
