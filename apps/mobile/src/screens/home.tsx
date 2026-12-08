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
import {
  Button,
  Card,
  Choose,
  Copy,
  Page,
  Pending,
  Row,
  SearchList,
  Title,
} from "@/components/ui";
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
import { className } from "./classes";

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
  const classes = useQuery(api.classes.getAllClasses, {});
  const presence = useQuery(api.enrollments.getMonthlyPresence, { month });
  const taught = useQuery(api.classSessions.getMonthlyTeachingCounts, {
    month,
  });
  const gyms = useQuery(api.gyms.getAllGyms, {});
  const gym = profile.activeGymId ?? gyms?.[0]?._id;
  const [studentsPage, setStudentsPage] = useState(0);
  const [classPage, setClassPage] = useState(0);
  const [rankPage, setRankPage] = useState(0);
  const active = students?.filter((item) => item.plan.isActive) ?? [];
  const rankIds = active
    .slice(rankPage * 8, rankPage * 8 + 8)
    .map((item) => item._id);
  const ranking = useQuery(
    api.graduations.listCandidates,
    gym && rankIds.length
      ? { gymId: gym, refreshDay: today, studentIds: rankIds }
      : "skip",
  );
  if (!students || !units || !teachers || !classes) return <Pending />;
  const belts = new Map<string, number>();
  for (const student of students) {
    const label = BELT_LABELS[student.belt];
    belts.set(label, (belts.get(label) ?? 0) + 1);
  }

  return (
    <Page>
      <Title>Olá, {profile.displayName.split(" ")[0]}.</Title>
      <Card title="Visão geral">
        <Row
          title={active.length + " alunos ativos"}
          detail={students.length - active.length + " inativos"}
          onPress={() => router.push("/alunos")}
        />
        <Row
          title={teachers.length + " professores"}
          onPress={() => router.push("/professores")}
        />
        <Row
          title={units.length + " unidades"}
          onPress={() => router.push("/unidades")}
        />
      </Card>
      <Card title="Presença no mês">
        {presence && (
          <>
            <Copy>
              {presence.verifiedPresences} presenças validadas ·{" "}
              {presence.pendingConfirmations} confirmações pendentes
            </Copy>
            <Copy>{presence.studentCount} alunos participaram</Copy>
            {presence.mostAttendedClass && (
              <Row
                title="Aula com mais presenças"
                detail={
                  presence.mostAttendedClass.title +
                  " · " +
                  presence.mostAttendedClass.presentCount
                }
                onPress={() =>
                  router.push({
                    pathname: "/sessao/[id]",
                    params: { id: presence.mostAttendedClass!.sessionId },
                  })
                }
              />
            )}
            {!!presence.popularClassTypes.length && (
              <Row
                title="Modalidades mais procuradas"
                detail={presence.popularClassTypes
                  .map((entry) => entry.type)
                  .join(", ")}
              />
            )}
          </>
        )}
      </Card>
      <Card title="Alunos">
        {students
          .slice(studentsPage * 10, studentsPage * 10 + 10)
          .map((item) => (
            <Row
              key={item._id}
              title={item.name}
              detail={
                item.plan.type +
                " · " +
                (item.plan.isActive ? "Ativo" : "Inativo")
              }
              onPress={() =>
                router.push({
                  pathname: "/aluno/[id]",
                  params: { id: item._id },
                })
              }
            />
          ))}
        <Paging
          page={studentsPage}
          setPage={setStudentsPage}
          total={students.length}
          size={10}
        />
      </Card>
      <Card title="Aulas">
        {classes.slice(classPage * 10, classPage * 10 + 10).map((item) => (
          <Row
            key={item._id}
            title={className(item)}
            detail={item.startHour}
            onPress={() =>
              router.push({ pathname: "/aula/[id]", params: { id: item._id } })
            }
          />
        ))}
        <Paging
          page={classPage}
          setPage={setClassPage}
          total={classes.length}
          size={10}
        />
      </Card>
      <Card title="Próximas trocas de faixa">
        {ranking?.map((item) => (
          <Row
            key={item.studentId}
            title={item.name}
            detail={
              BELT_LABELS[item.belt] +
              " → " +
              item.progress.nextBeltLabel +
              " · " +
              item.progress.daysRemaining +
              " dia(s)"
            }
            onPress={() =>
              router.push({
                pathname: "/aluno/[id]",
                params: { id: item.studentId },
              })
            }
          />
        ))}
        {!ranking?.length && (
          <Copy>Nenhum prazo de troca nos alunos exibidos.</Copy>
        )}
        <Paging
          page={rankPage}
          setPage={setRankPage}
          total={active.length}
          size={8}
        />
      </Card>
      <Card title="Aulas ministradas neste mês">
        {teachers.map((teacher) => (
          <Row
            key={teacher._id}
            title={teacher.name}
            detail={
              (taught?.find((entry) => entry.teacherId === teacher._id)
                ?.total ?? 0) + " aula(s)"
            }
            onPress={() =>
              router.push({
                pathname: "/professor/[id]",
                params: { id: teacher._id },
              })
            }
          />
        ))}
      </Card>
      <Card title="Alunos por faixa">
        {[...belts].map(([label, count]) => (
          <Row key={label} title={label} detail={String(count)} />
        ))}
      </Card>
    </Page>
  );
}

function Paging({
  page,
  setPage,
  total,
  size,
}: {
  page: number;
  setPage: (page: number) => void;
  total: number;
  size: number;
}) {
  if (!total) return <Copy>Nenhum registro disponível.</Copy>;
  return (
    <>
      {page > 0 && (
        <Button
          label="Página anterior"
          secondary
          onPress={() => setPage(page - 1)}
        />
      )}
      {(page + 1) * size < total && (
        <Button
          label="Próxima página"
          secondary
          onPress={() => setPage(page + 1)}
        />
      )}
    </>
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
  if (!academy) return <Pending />;
  if (!academy.indexed)
    return (
      <Page>
        <Copy>
          O índice de mensalidades ainda não está disponível neste ambiente.
        </Copy>
      </Page>
    );
  if (pageStatus === "LoadingFirstPage") return <Pending />;
  if (!academy.gymId)
    return (
      <Page>
        <Copy>Nenhuma academia disponível.</Copy>
      </Page>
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
    <SearchList
      title="Mensalidades"
      data={rows}
      itemKey={(item) => item.id}
      label={(item) => item.name}
      action={
        <Card>
          <Copy>
            {list.status === "Exhausted"
              ? "Resumo financeiro"
              : "Totais dos registros carregados"}
          </Copy>
          <Copy>
            Recebido no mês {cash(amounts.received)} · Em aberto{" "}
            {cash(amounts.open)} · Em atraso {cash(amounts.overdue)}
          </Copy>
          <Choose
            label="Unidade"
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
          <Choose
            label="Situação"
            value={status}
            onChange={setStatus}
            options={[
              { value: "all", label: "Todas as situações" },
              ...Object.entries(labels).map(([value, label]) => ({
                value: value as keyof typeof labels,
                label,
              })),
            ]}
          />
          {pageStatus !== "Exhausted" && (
            <Copy>Carregando os demais pagamentos…</Copy>
          )}
        </Card>
      }
      render={(item) => (
        <Row
          title={item.name}
          detail={[
            labels[item.status],
            dateLabel(item.dueDate),
            cash(item.amountCents ?? undefined),
          ].join(" · ")}
          onPress={() =>
            router.push({ pathname: "/aluno/[id]", params: { id: item.id } })
          }
        />
      )}
    />
  );
}
