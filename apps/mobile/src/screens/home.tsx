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
  useToday,
  type Id,
} from "@/lib/data";
import { Profiles, useProfile } from "@/lib/session";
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
  const history = useQuery(api.classSessions.getTeacherClassHistory, {
    refreshMonth: month,
  });
  return (
    <Page>
      <Title>Olá, {profile.displayName.split(" ")[0]}.</Title>
      <Card title="Minhas aulas">
        <Copy>
          {history
            ? history.monthly.classes + " aula(s) registradas neste mês"
            : "Buscando histórico…"}
        </Copy>
        <Button label="Ver aulas" onPress={() => router.push("/aulas")} />
        <Button
          label="Meu histórico"
          secondary
          onPress={() => router.push("/professor/historico")}
        />
      </Card>
    </Page>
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
  const router = useRouter();
  if (profile.profileType === "student" && !profile.isAdmin)
    return <StudentProfile />;
  return (
    <Page>
      <Title>{profile.displayName}</Title>
      <Card title={profile.isAdmin ? "Gestão" : "Equipe"}>
        {profile.isAdmin ? (
          <>
            <Row title="Alunos" onPress={() => router.push("/alunos")} />
            <Row
              title="Mensalidades"
              onPress={() => router.push("/mensalidades")}
            />
            <Row
              title="Professores"
              onPress={() => router.push("/professores")}
            />
            <Row title="Unidades" onPress={() => router.push("/unidades")} />
            <Row title="Academia" onPress={() => router.push("/academia")} />
          </>
        ) : (
          <Row
            title="Meu histórico"
            onPress={() => router.push("/professor/historico")}
          />
        )}
      </Card>
      <Profiles />
    </Page>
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
