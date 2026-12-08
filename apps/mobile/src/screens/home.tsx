import Ionicons from "@expo/vector-icons/Ionicons";
import { BeltGraphic } from "@/components/belt-graphic";
import { useUser } from "@clerk/expo";
import { AppState, Pressable, View } from "react-native";
import {
  AccountIndicator,
  AccountSelector,
  AccountSignOut,
} from "@/components/app-account";
import {
  AppAvatar,
  AppBadge,
  AppButton,
  AppCard,
  AppChoose,
  AppList,
  AppTabs,
  AppHeader,
  AppPage,
  AppText,
  Art,
  Symbol,
  appColors,
  appLayout,
} from "@/components/app-version";
import { usePaginatedQuery, useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pending } from "@/components/ui";
import {
  api,
  BELT_LABELS,
  dateLabel,
  cash,
  hour,
  monthName,
  useToday,
  type Id,
} from "@/lib/data";
import { useProfile } from "@/lib/session";
import { StudentHome, StudentProfile } from "./student";

export function Home() {
  const profile = useProfile();
  if (profile.isAdmin) return <AdminHome />;
  if (profile.profileType === "student") return <StudentHome />;
  return <TeacherHome />;
}

function TeacherHome() {
  const profile = useProfile();
  const router = useRouter();
  const month = useToday().slice(0, 7);
  const [minute, setMinute] = useState(() => Math.floor(Date.now() / 60_000));
  useEffect(() => {
    const refresh = () => setMinute(Math.floor(Date.now() / 60_000));
    const subscription = AppState.addEventListener("change", refresh);
    const timer = setInterval(refresh, 60_000);
    return () => {
      clearInterval(timer);
      subscription.remove();
    };
  }, []);
  const next = useQuery(api.classSessions.getTeacherNextToday, {
    refreshMinute: minute,
  });
  const history = useQuery(api.classSessions.getTeacherClassHistory, {
    refreshMonth: month,
  });
  const teacher = useQuery(api.teachers.getCurrentTeacher, {});
  const units = useQuery(api.unities.getAllUnities, {});
  const unit = units?.find((entry) => teacher?.unityIds.includes(entry._id));
  const name = history?.teacher.name ?? profile.displayName;

  return (
    <AppPage
      header={
        <AppHeader
          brand
          trailing={
            <AccountIndicator
              label={[unit?.name || unit?.address, "Professor"]
                .filter(Boolean)
                .join(" · ")}
            />
          }
        />
      }
    >
      <View
        style={[appLayout.inline, { gap: 12, marginTop: 8, marginBottom: 8 }]}
      >
        <AppAvatar name={name} uri={history?.teacher.picture} size={48} />
        <View style={appLayout.fill}>
          <AppText>Bom treino,</AppText>
          <AppText tone="title">Prof. {name}</AppText>
        </View>
      </View>
      <AppCard
        style={{ borderRadius: 16, gap: 18, padding: 24, marginBottom: 8 }}
      >
        <View style={appLayout.between}>
          <View>
            <AppText tone="section">Minhas aulas</AppText>
            <AppText tone="small">{monthName(month)}</AppText>
          </View>
          <Symbol name="month" />
        </View>
        <View>
          <AppText tone="number">{history?.monthly.classes ?? "—"}</AppText>
          <AppText tone="small">aulas registradas no mês</AppText>
        </View>
        <View style={appLayout.inline}>
          <AppButton
            style={appLayout.fill}
            label="Ver aulas"
            onPress={() => router.navigate("/aulas")}
          />
          <AppButton
            style={[appLayout.fill, { backgroundColor: appColors.paper }]}
            secondary
            label="Meu histórico"
            onPress={() => router.push("/professor/historico")}
          />
        </View>
      </AppCard>
      <View style={appLayout.group}>
        <AppText tone="section">Próxima aula hoje</AppText>
        {next ? (
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: "/aula/[id]",
                params: { id: next.classId },
              })
            }
          >
            <AppCard style={{ borderRadius: 16 }}>
              <View style={appLayout.between}>
                <View style={[appLayout.inline, appLayout.fill]}>
                  <AppBadge tone="dark">
                    {next.classType === "GI" ? "GI" : "NO-GI"}
                  </AppBadge>
                  <AppText tone="heading" style={appLayout.fill}>
                    {next.title.startsWith("Avançado")
                      ? "Avançados"
                      : "Fundamentos"}
                  </AppText>
                </View>
                <AppBadge tone="warning">Pendente</AppBadge>
              </View>
              <AppText tone="monoSmall">
                {[hour.format(next.startsAt), ...next.units].join(" · ")}
              </AppText>
            </AppCard>
          </Pressable>
        ) : (
          <AppCard>
            <AppText tone="small">
              {next === undefined
                ? "Buscando a próxima aula…"
                : "Nenhuma outra aula programada para hoje."}
            </AppText>
          </AppCard>
        )}
      </View>
    </AppPage>
  );
}

function AdminHome() {
  const router = useRouter();
  const profile = useProfile();
  const today = useToday();
  const month = today.slice(0, 7);
  const students = useQuery(api.students.getAllStudents, {});
  const units = useQuery(api.unities.getAllUnities, {});
  const teachers = useQuery(api.teachers.getAllTeachers, {});
  const currentTeacher = useQuery(api.teachers.getCurrentTeacher, {});
  const presence = useQuery(api.enrollments.getMonthlyPresence, { month });
  const taught = useQuery(api.classSessions.getMonthlyTeachingCounts, {
    month,
  });
  const gyms = useQuery(api.gyms.getAllGyms, {});
  const gym = profile.activeGymId ?? gyms?.[0]?._id;
  const [rankPage, setRankPage] = useState(0);
  const active = students?.filter((item) => item.plan.isActive) ?? [];
  const page = Math.min(
    rankPage,
    Math.max(0, Math.ceil(active.length / 8) - 1),
  );
  const rankIds = active.slice(page * 8, page * 8 + 8).map((item) => item._id);
  const ranking = useQuery(
    api.graduations.listCandidates,
    gym && rankIds.length
      ? {
          gymId: gym,
          refreshDay: today,
          studentIds: rankIds,
        }
      : "skip",
  );
  if (!students || !units || !teachers) return <Pending />;
  const unit =
    units.find((item) => currentTeacher?.unityIds.includes(item._id)) ??
    units[0];
  const recent = [...students]
    .sort((a, b) => b._creationTime - a._creationTime)
    .slice(0, 2);
  const highest = presence?.mostAttendedClass;
  const modality = presence?.popularClassTypes;
  const ordered = [...(ranking ?? [])].sort((a, b) =>
    a.progress.referenceDate.localeCompare(b.progress.referenceDate),
  );
  const teacherTotals = teachers
    .map((teacher) => ({
      teacher,
      total: taught?.find((item) => item.teacherId === teacher._id)?.total ?? 0,
    }))
    .sort((a, b) => b.total - a.total);
  const youngBelts = /^(Gray|Yellow|Orange|Green)/;
  const displayedBelts = (
    [
      "White",
      "Blue",
      "Purple",
      "Brown",
      "Black",
      "Gray",
      "Coral",
      "Red",
    ] as const
  )
    .map((belt) => ({
      belt,
      label: belt === "Gray" ? "Infantil" : BELT_LABELS[belt],
      count: students.filter((student) =>
        belt === "Gray" ? youngBelts.test(student.belt) : student.belt === belt,
      ).length,
    }))
    .filter(
      (item) => item.count || (item.belt !== "Coral" && item.belt !== "Red"),
    );
  const studentDetails = (id: Id<"students">) =>
    router.push({ pathname: "/aluno/[id]", params: { id } });

  return (
    <AppPage
      header={
        <AppHeader
          brand
          trailing={
            <AccountIndicator
              label={[unit?.name || unit?.address, "Admin"]
                .filter(Boolean)
                .join(" · ")}
            />
          }
        />
      }
    >
      <View style={appLayout.between}>
        <View style={appLayout.fill}>
          <AppText tone="label">{monthName(month)}</AppText>
          <AppText tone="title">Visão Geral</AppText>
        </View>
        <AppButton
          label="Criar aula"
          icon={<Art name="add" />}
          onPress={() => router.push("/aula/editar")}
        />
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push("/alunos")}
      >
        <AppCard style={appLayout.between}>
          <View style={[appLayout.fill, { gap: 6 }]}>
            <AppText tone="label">Total de alunos</AppText>
            <AppText tone="number">{students.length}</AppText>
            <View style={[appLayout.inline, { flexWrap: "wrap" }]}>
              <AppBadge tone="positive">{active.length} ativos</AppBadge>
              <AppBadge tone="danger">
                {students.length - active.length} inativos
              </AppBadge>
            </View>
          </View>
          <Symbol name="students" size={24} filled />
        </AppCard>
      </Pressable>
      <View style={appLayout.inline}>
        {(
          [
            {
              title: "Professores",
              value: teachers.length,
              icon: "teacher",
              route: "/professores",
            },
            {
              title: "Unidades",
              value: units.length,
              icon: "unit",
              route: "/unidades",
            },
          ] as const
        ).map((metric) => (
          <Pressable
            key={metric.route}
            style={appLayout.fill}
            accessibilityRole="button"
            onPress={() => router.push(metric.route)}
          >
            <AppCard>
              <View style={appLayout.between}>
                <AppText tone="label">{metric.title}</AppText>
                <Symbol name={metric.icon} />
              </View>
              <AppText tone="title">{metric.value}</AppText>
            </AppCard>
          </Pressable>
        ))}
      </View>
      <View style={[appLayout.group, { marginTop: 8 }]}>
        <AppText tone="section">Presença mensal</AppText>
        <AppCard>
          <View style={appLayout.between}>
            <View style={appLayout.fill}>
              <AppText tone="number">
                {presence?.verifiedPresences ?? "—"}
              </AppText>
              <AppText tone="small">presenças validadas pela equipe</AppText>
            </View>
            {presence && <AppBadge>{presence.studentCount} alunos</AppBadge>}
          </View>
          <View style={appLayout.divider} />
          <View style={appLayout.between}>
            <AppText tone="small" style={appLayout.fill}>
              Confirmações sem validação
            </AppText>
            <AppBadge tone="warning">
              {presence
                ? presence.pendingConfirmations + " pendentes"
                : "Carregando"}
            </AppBadge>
          </View>
        </AppCard>
      </View>
      <View style={[appLayout.group, { marginTop: 8 }]}>
        <AppText tone="section">Destaques do mês</AppText>
        {highest ? (
          <Pressable
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: "/sessao/[id]",
                params: { id: highest.sessionId },
              })
            }
          >
            <AppCard style={appLayout.between}>
              <View style={[appLayout.fill, { gap: 6 }]}>
                <AppText tone="label">Aula com mais presenças</AppText>
                <AppText tone="heading">
                  {highest.title} ({hour.format(highest.startsAt)})
                </AppText>
                <AppText tone="small">
                  {highest.presentCount} presenças validadas
                </AppText>
              </View>
              <Ionicons
                name="trophy-outline"
                size={24}
                color={appColors.black}
              />
            </AppCard>
          </Pressable>
        ) : (
          <AppCard>
            <AppText tone="small">
              {presence
                ? "Nenhuma presença validada neste mês."
                : "Carregando destaques…"}
            </AppText>
          </AppCard>
        )}
        {!!modality?.length && (
          <AppCard>
            <AppText tone="label">
              {modality.length === 1
                ? "Modalidade mais procurada"
                : "Modalidades mais procuradas"}
            </AppText>
            {modality.map((item) => {
              const percent = presence?.verifiedPresences
                ? Math.round(
                    (item.presentCount / presence.verifiedPresences) * 100,
                  )
                : 0;
              return (
                <View key={item.type} style={appLayout.between}>
                  <View style={appLayout.fill}>
                    <AppText tone="heading">
                      {item.type === "GI" ? "GI (Kimono)" : "NO-GI"}
                    </AppText>
                    <AppText tone="small">
                      {percent}% das presenças no mês
                    </AppText>
                  </View>
                  <AppText tone="heading">{item.presentCount}</AppText>
                </View>
              );
            })}
          </AppCard>
        )}
      </View>
      <View style={[appLayout.group, { marginTop: 8 }]}>
        <View style={appLayout.between}>
          <AppText tone="section">Alunos recentes</AppText>
          <Pressable
            accessibilityRole="button"
            hitSlop={8}
            onPress={() => router.push("/alunos")}
          >
            <AppText tone="label">Ver alunos</AppText>
          </Pressable>
        </View>
        <AppCard style={{ padding: 0, gap: 0, overflow: "hidden" }}>
          {recent.map((item, index) => (
            <Pressable
              key={item._id}
              accessibilityRole="button"
              style={[
                appLayout.inline,
                { padding: 12, minHeight: 62 },
                index < recent.length - 1 && appLayout.divider,
              ]}
              onPress={() => studentDetails(item._id)}
            >
              <AppAvatar name={item.name} size={36} light={index % 2 === 1} />
              <View style={appLayout.fill}>
                <AppText tone="heading">{item.name}</AppText>
                <AppText tone="small">
                  Plano {item.plan.type} · {BELT_LABELS[item.belt]}
                </AppText>
              </View>
              <AppBadge tone={item.plan.isActive ? "positive" : "danger"}>
                {item.plan.isActive ? "Ativo" : "Inativo"}
              </AppBadge>
            </Pressable>
          ))}
          {!recent.length && (
            <AppText tone="small" style={{ padding: 12 }}>
              Nenhum aluno cadastrado.
            </AppText>
          )}
        </AppCard>
      </View>
      <View style={[appLayout.group, { marginTop: 8 }]}>
        <AppText tone="section">Próximas trocas de faixa</AppText>
        {ordered.map((item) => (
          <Pressable
            key={item.studentId}
            accessibilityRole="button"
            onPress={() => studentDetails(item.studentId)}
          >
            <AppCard>
              <View style={appLayout.between}>
                <AppText tone="heading" style={appLayout.fill}>
                  {item.name}
                </AppText>
                <AppText tone="monoSmall">
                  {dateLabel(item.progress.referenceDate)}
                </AppText>
              </View>
              <View style={appLayout.inline}>
                <BeltGraphic mini belt={item.belt} />
                <AppText tone="small" style={appLayout.fill}>
                  {BELT_LABELS[item.belt]} → {item.progress.nextBeltLabel} ·{" "}
                  {item.progress.daysRemaining
                    ? "Faltam " + item.progress.daysRemaining + " dias"
                    : "Tempo mínimo atingido"}
                </AppText>
              </View>
            </AppCard>
          </Pressable>
        ))}
        {!ordered.length && (
          <AppText tone="small">
            {rankIds.length && ranking === undefined
              ? "Carregando graduações…"
              : "Nenhum prazo de troca para os alunos exibidos."}
          </AppText>
        )}
        {active.length > 8 && (
          <View style={appLayout.inline}>
            {page > 0 && (
              <AppButton
                compact
                secondary
                label="Anteriores"
                onPress={() => setRankPage(page - 1)}
              />
            )}
            {(page + 1) * 8 < active.length && (
              <AppButton
                compact
                secondary
                label="Próximos alunos"
                onPress={() => setRankPage(page + 1)}
              />
            )}
          </View>
        )}
      </View>
      <View style={[appLayout.group, { marginTop: 8 }]}>
        <AppText tone="section">Alunos por faixa</AppText>
        <AppCard
          style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 12 }}
        >
          {displayedBelts.map((item) => (
            <View
              key={item.belt}
              style={[appLayout.inline, { flexBasis: "44%", flexGrow: 1 }]}
            >
              <BeltGraphic mini belt={item.belt} />
              <AppText tone="small" style={appLayout.fill}>
                {item.label}
              </AppText>
              <AppText tone="label">{item.count}</AppText>
            </View>
          ))}
        </AppCard>
      </View>
      <View style={[appLayout.group, { marginTop: 8 }]}>
        <AppText tone="section">Aulas ministradas no mês</AppText>
        <AppCard style={{ padding: 0, gap: 0 }}>
          {teacherTotals.map(({ teacher, total }, index) => (
            <Pressable
              key={teacher._id}
              accessibilityRole="button"
              style={[
                appLayout.between,
                { padding: 12, minHeight: 46 },
                index < teacherTotals.length - 1 && appLayout.divider,
              ]}
              onPress={() =>
                router.push({
                  pathname: "/professor/[id]",
                  params: { id: teacher._id },
                })
              }
            >
              <AppText tone="heading" style={appLayout.fill}>
                {teacher.name}
              </AppText>
              <AppText tone="mono">
                {taught ? total + (total === 1 ? " aula" : " aulas") : "—"}
              </AppText>
            </Pressable>
          ))}
          {!teachers.length && (
            <AppText tone="small" style={{ padding: 12 }}>
              Nenhum professor cadastrado.
            </AppText>
          )}
        </AppCard>
      </View>
    </AppPage>
  );
}

export function Account() {
  const profile = useProfile();
  if (profile.profileType === "student" && !profile.isAdmin)
    return <StudentProfile />;
  return <StaffAccount />;
}

function StaffAccount() {
  const profile = useProfile();
  const router = useRouter();
  const { user } = useUser();
  const teacher = useQuery(api.teachers.getCurrentTeacher, {});
  const units = useQuery(api.unities.getAllUnities, {});
  const unit = units?.find((entry) => teacher?.unityIds.includes(entry._id));
  const role = profile.isAdmin ? "Administrador" : "Professor";
  const name = teacher?.name ?? profile.displayName;
  const entries = profile.isAdmin
    ? ([
        {
          title: "Alunos",
          detail: "Cadastro, faixas, fichas e convites",
          icon: "students",
          route: "/alunos",
        },
        {
          title: "Mensalidades",
          detail: "Recebido, em aberto e em atraso",
          icon: "payments",
          route: "/mensalidades",
        },
        {
          title: "Professores",
          detail: "Equipe, permissões e aulas ministradas",
          icon: "teacher",
          route: "/professores",
        },
        {
          title: "Unidades",
          detail: "Endereços e valores dos planos",
          icon: "unit",
          route: "/unidades",
        },
        {
          title: "Academia",
          detail: "Dados, cores, lembretes e assinatura",
          icon: "academy",
          route: "/academia",
        },
      ] as const)
    : ([
        {
          title: "Meu histórico",
          detail: "Aulas ministradas e horas registradas",
          icon: "teacher",
          route: "/professor/historico",
        },
      ] as const);

  return (
    <AppPage
      header={
        <AppHeader
          brand
          trailing={
            <AccountIndicator
              label={[unit?.name || unit?.address, role]
                .filter(Boolean)
                .join(" · ")}
            />
          }
        />
      }
    >
      <AppCard style={{ borderRadius: 16 }}>
        <View style={appLayout.between}>
          <AppAvatar name={name} uri={teacher?.picture || user?.imageUrl} />
          <View style={appLayout.fill}>
            <AppText tone="heading">{name}</AppText>
            <AppText tone="small">
              {teacher?.email || user?.primaryEmailAddress?.emailAddress}
            </AppText>
          </View>
          <AccountSignOut compact />
        </View>
        <View style={appLayout.divider} />
        <AccountSelector label="Academia e perfil ativos" fallback={role} />
      </AppCard>
      <View style={[appLayout.group, { marginTop: 8 }]}>
        <AppText tone="label">
          {profile.isAdmin ? "Gestão da academia" : "Equipe"}
        </AppText>
        <AppCard style={{ padding: 0, gap: 0, overflow: "hidden" }}>
          {entries.map((entry, index) => (
            <Pressable
              key={entry.route}
              accessibilityRole="button"
              onPress={() => router.push(entry.route)}
              style={[
                appLayout.inline,
                { padding: 14, minHeight: 70 },
                index < entries.length - 1 && appLayout.divider,
              ]}
            >
              <Symbol name={entry.icon} />
              <View style={appLayout.fill}>
                <AppText tone="heading">{entry.title}</AppText>
                <AppText tone="small">{entry.detail}</AppText>
              </View>
              <Art name="next" />
            </Pressable>
          ))}
        </AppCard>
      </View>
    </AppPage>
  );
}

const labels = {
  paid: "Pago",
  overdue: "Em atraso",
  pending: "Em aberto",
  upcoming: "A iniciar",
  inactive: "Inativo",
};
export function Payments() {
  const today = useToday();
  const academy = useQuery(api.studentPlans.getAcademyPaymentUnits, {});
  const [status, setStatus] = useState<keyof typeof labels | "all">("all");
  const [unit, setUnit] = useState<Id<"unities"> | "all">("all");
  const router = useRouter();
  const list = usePaginatedQuery(
    api.studentPlans.getAcademyPaymentPage,
    academy?.indexed && academy.gymId
      ? { gymId: academy.gymId, refreshDay: today }
      : "skip",
    { initialNumItems: 24 },
  );
  const { status: pageStatus, loadMore } = list;
  useEffect(() => {
    if (pageStatus === "CanLoadMore") loadMore(40);
  }, [pageStatus, loadMore]);
  const header = (
    <AppHeader
      back
      title="Mensalidades"
      trailing={
        <AppText tone="label">{monthName(today.slice(0, 7), "short")}</AppText>
      }
    />
  );
  if (!academy || pageStatus === "LoadingFirstPage") return <Pending />;
  if (!academy.indexed || !academy.gymId)
    return (
      <AppPage header={header} footer={<AppTabs active="/conta" />}>
        <AppText tone="small">
          {!academy.indexed
            ? "O índice de mensalidades ainda não está disponível neste ambiente."
            : "Nenhuma academia disponível."}
        </AppText>
      </AppPage>
    );
  const amounts = list.results
    .filter((row) => unit === "all" || row.unitIds.includes(unit))
    .reduce(
      (sum, row) => {
        const value = row.amountCents ?? 0;
        sum.received += row.received.amountCents;
        if (row.status === "pending" || row.status === "overdue")
          sum.open += value;
        if (row.status === "overdue") sum.overdue += value;
        return sum;
      },
      { received: 0, open: 0, overdue: 0 },
    );
  const rows = list.results.filter(
    (row) =>
      (status === "all" || row.status === status) &&
      (unit === "all" || row.unitIds.includes(unit)),
  );
  return (
    <AppList
      header={header}
      footer={<AppTabs active="/conta" />}
      data={rows}
      itemKey={(item) => item.id}
      label={(item) => item.name}
      placeholder="Buscar aluno por nome…"
      beforeSearch={
        <>
          <View style={[appLayout.inline, { alignItems: "stretch" }]}>
            {[
              {
                label: "Recebido",
                value: amounts.received,
                color: appColors.green,
              },
              { label: "Em aberto", value: amounts.open, color: "#92400e" },
              {
                label: "Em atraso",
                value: amounts.overdue,
                color: appColors.red,
              },
            ].map((item) => (
              <AppCard
                key={item.label}
                style={[appLayout.fill, { padding: 10, gap: 5 }]}
              >
                <AppText tone="label" style={{ color: item.color }}>
                  {item.label}
                </AppText>
                <AppText tone="monoStrong">{cash(item.value)}</AppText>
              </AppCard>
            ))}
          </View>
          {pageStatus !== "Exhausted" && (
            <AppText tone="small">
              Totais parciais. Carregando os demais pagamentos…
            </AppText>
          )}
        </>
      }
      listHeader={() => (
        <View style={appLayout.inline}>
          <View style={appLayout.fill}>
            <AppChoose
              label="Unidade"
              hideLabel
              value={unit}
              onChange={setUnit}
              options={[
                { value: "all", label: "Todas as unidades" },
                ...academy.units.map((item) => ({
                  value: item.id,
                  label: item.name,
                })),
              ]}
            />
          </View>
          <View style={appLayout.fill}>
            <AppChoose
              label="Situação"
              hideLabel
              value={status}
              onChange={setStatus}
              options={[
                { value: "all", label: "Todas situações" },
                ...Object.entries(labels).map(([value, label]) => ({
                  value: value as keyof typeof labels,
                  label,
                })),
              ]}
            />
          </View>
        </View>
      )}
      render={(item) => (
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            router.push({ pathname: "/aluno/[id]", params: { id: item.id } })
          }
        >
          <AppCard style={[appLayout.between, { padding: 12 }]}>
            <View style={appLayout.fill}>
              <AppText tone="heading">{item.name}</AppText>
              <AppText tone="monoSmall">
                Venc. {dateLabel(item.dueDate)} ·{" "}
                {cash(item.amountCents ?? undefined)}
              </AppText>
            </View>
            <AppBadge
              tone={
                item.status === "paid"
                  ? "positive"
                  : item.status === "overdue"
                    ? "danger"
                    : item.status === "pending"
                      ? "warning"
                      : "neutral"
              }
            >
              {labels[item.status]}
            </AppBadge>
          </AppCard>
        </Pressable>
      )}
    />
  );
}
