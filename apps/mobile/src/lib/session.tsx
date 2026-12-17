import { useAuth, useClerk } from "@clerk/expo";
import { useAction, useConvexAuth, useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useRouter } from "expo-router";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  Button,
  Card,
  Copy,
  Notice,
  Page,
  Pending,
  Row,
  Title,
  useTask,
} from "@/components/ui";
import { ChooseProfile, type ProfileChoice } from "@/screens/choose-profile";
import { AcademyOnboarding } from "@/screens/onboarding";
import { AccountPrivacy } from "@/components/account-privacy";
import { api } from "./data";

type Ready = Extract<
  FunctionReturnType<typeof api.onboarding.getOnboardingStatus>,
  { status: "ready" }
>;
const Profile = createContext<Ready | null>(null);

export function useProfile() {
  const profile = useContext(Profile);
  if (!profile) throw new Error("Perfil indisponível.");
  return profile;
}

export function Profiles() {
  const profiles = useQuery(api.onboarding.listProfileAccess, {});
  const select = useMutation(api.onboarding.selectAcademy);
  const { signOut } = useClerk();
  const router = useRouter();
  const task = useTask();
  return (
    <Card title="Conta">
      {profiles && profiles.length > 1
        ? profiles.map((profile) => (
            <Row
              key={profile.gymId + (profile.studentId ?? profile.role)}
              title={profile.name}
              detail={[
                profile.gymName,
                profile.isDependent
                  ? "Dependente"
                  : { student: "Aluno", teacher: "Professor", admin: "Admin" }[
                      profile.role
                    ],
              ].join(" · ")}
              onPress={() =>
                void task.run(async () => {
                  await select({
                    gymId: profile.gymId,
                    studentId: profile.studentId,
                  });
                  router.dismissTo("/");
                })
              }
            />
          ))
        : null}
      <Notice error={task.error} />
      <Button
        label="Sair"
        secondary
        disabled={task.busy}
        onPress={() => void task.run(() => signOut())}
      />
    </Card>
  );
}

export function SessionGate({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useConvexAuth();
  const { userId, sessionId } = useAuth();
  const status = useQuery(
    api.onboarding.getOnboardingStatus,
    isAuthenticated ? {} : "skip",
  );
  const needsProfileList = status?.status === "ready" && !!status.activeGymId;
  const choices = useQuery(
    api.onboarding.listProfileAccess,
    needsProfileList ? {} : "skip",
  );
  const selectProfile = useMutation(api.onboarding.selectAcademy);
  const [selection, setSelection] = useState<{
    sessionId: string;
    choice: ProfileChoice;
  }>();
  const [acceptedSession, setAcceptedSession] = useState<string>();
  const waiting = !!sessionId && selection?.sessionId === sessionId;
  useEffect(() => {
    if (
      waiting &&
      selection &&
      status?.status === "ready" &&
      (!needsProfileList ||
        (status.activeGymId === selection.choice.gymId &&
          status.activeStudentId === selection.choice.studentId &&
          (status.isAdmin ? "admin" : status.profileType) ===
            selection.choice.role))
    ) {
      setAcceptedSession(selection.sessionId);
      setSelection(undefined);
    }
  }, [waiting, selection, status, needsProfileList]);
  const resolve = useAction(api.onboarding.resolvePortalAccount);
  const link = useMutation(api.onboarding.linkExistingProfile);
  const task = useTask();
  const [resolved, setResolved] = useState<string>();
  const [timeout, setTimeoutReached] = useState(false);
  const candidate =
    status?.status === "link_required" || status?.status === "needs_academy";
  const key = candidate ? userId + ":" + status.status : undefined;

  useEffect(() => {
    if (!isLoading && isAuthenticated) {
      setTimeoutReached(false);
      return;
    }
    const timer = setTimeout(() => setTimeoutReached(true), 10000);
    return () => clearTimeout(timer);
  }, [isAuthenticated, isLoading]);

  const billing = useQuery(
    api.billing.getStatus,
    isAuthenticated && status?.status === "needs_academy" && resolved === key
      ? {}
      : "skip",
  );
  async function checkAccount() {
    await task.run(async () => {
      if (
        status?.status === "link_required" &&
        status.profileType === "teacher"
      )
        await link({});
      else await resolve({});
      setResolved(key);
    });
  }
  useEffect(() => {
    if (key) void checkAccount();
    // A new verified identity or a different linking state triggers a fresh lookup.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  if (timeout)
    return (
      <Page>
        <Title>Sessão indisponível</Title>
        <Copy>
          Confira a conexão e entre novamente para validar seu acesso.
        </Copy>
        <SignOut />
      </Page>
    );
  if (
    !status ||
    !isAuthenticated ||
    (candidate && resolved !== key && !task.error)
  )
    return <Pending />;
  if (task.error)
    return (
      <Page>
        <Title>Verifique seu acesso</Title>
        <Notice error={task.error} />
        <Button label="Tentar novamente" onPress={() => void checkAccount()} />
        <AccountPrivacy />
        <SignOut />
      </Page>
    );
  if (status.status === "needs_academy" && billing === undefined)
    return <Pending />;
  if (status.status === "needs_academy" && billing?.hasAccess)
    return <AcademyOnboarding name={status.displayName} email={status.email} />;
  if (status.status !== "ready")
    return (
      <Page>
        <Title>Configuração da academia</Title>
        <Copy>
          Este login ainda não tem acesso a uma academia. Se recebeu um convite,
          confira se entrou com o e-mail cadastrado pela academia.
        </Copy>
        <AccountPrivacy />
        <SignOut />
      </Page>
    );

  if (
    needsProfileList &&
    choices === undefined &&
    acceptedSession !== sessionId
  )
    return <Pending />;
  if (
    sessionId &&
    acceptedSession !== sessionId &&
    choices &&
    choices.length > 1 &&
    choices.some((choice) => choice.isDependent)
  ) {
    return (
      <ChooseProfile
        choices={choices}
        waiting={waiting}
        onChoose={async (choice) => {
          await selectProfile({
            gymId: choice.gymId,
            studentId: choice.studentId,
          });
          setSelection({ sessionId, choice });
        }}
      />
    );
  }

  return (
    <Profile.Provider value={status}>
      {status.academySubscriptionInactive || status.studentAccessDisabled || status.academyModerationBlocked ? (
        <Page>
          <Title>
            {status.studentAccessDisabled || status.academyModerationBlocked
              ? "Acesso desativado"
              : "Assinatura da academia inativa"}
          </Title>
          <Copy>
            {status.academyModerationBlocked
              ? "A moderação bloqueou seu acesso a esta academia."
              : status.studentAccessDisabled
              ? "Fale com a sua academia para reativar este perfil."
              : "A assinatura da academia é gerenciada pelo portal web."}
          </Copy>
          <Profiles />
          <AccountPrivacy />
        </Page>
      ) : (
        children
      )}
    </Profile.Provider>
  );
}

function SignOut() {
  const { signOut } = useClerk();
  const task = useTask();
  return (
    <>
      <Notice error={task.error} />
      <Button
        label="Sair"
        onPress={() => void task.run(() => signOut())}
        disabled={task.busy}
      />
    </>
  );
}

export function Access({
  admin,
  children,
}: {
  admin?: boolean;
  children: ReactNode;
}) {
  const profile = useProfile();
  const allowed =
    profile.isAdmin || (!admin && profile.profileType === "teacher");
  return allowed ? (
    children
  ) : (
    <Page>
      <Title>Acesso restrito</Title>
      <Copy>Esta tela é reservada à equipe da academia.</Copy>
    </Page>
  );
}
