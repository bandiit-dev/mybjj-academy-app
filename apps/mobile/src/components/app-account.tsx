import { useClerk } from "@clerk/expo";
import { useMutation, useQuery } from "convex/react";
import { useRouter } from "expo-router";
import { View } from "react-native";
import {
  AppBadge,
  AppButton,
  AppChoose,
  AppText,
  Art,
  appColors,
} from "./app-version";
import { Choose, Notice, useTask } from "./ui";
import { api } from "@/lib/data";

function useAccounts() {
  const accounts = useQuery(api.onboarding.listProfileAccess, {});
  const current = useQuery(api.onboarding.getOnboardingStatus, {});
  const select = useMutation(api.onboarding.selectAcademy);
  const router = useRouter();
  const task = useTask();
  const key = (account: NonNullable<typeof accounts>[number]) =>
    account.gymId + ":" + (account.studentId ?? account.role);
  const active =
    current?.status === "ready" && accounts
      ? (accounts.find(
          (account) =>
            current.activeGymId === account.gymId &&
            account.studentId === current.activeStudentId &&
            account.role === (current.isAdmin ? "admin" : current.profileType),
        ) ?? accounts[0])
      : undefined;
  const title = (account: NonNullable<typeof accounts>[number]) =>
    [
      account.name,
      account.gymName,
      account.unitName,
      account.isDependent
        ? "Dependente"
        : {
            admin: "Administrador",
            teacher: "Professor",
            student: "Minha conta",
          }[account.role],
    ].join(" · ");
  return {
    options: (accounts ?? []).map((account) => ({
      value: key(account),
      label: title(account),
    })),
    active: active && key(active),
    title: active ? title(active) : undefined,
    error: task.error,
    busy: task.busy,
    select: (value: string) =>
      void task.run(async () => {
        const account = accounts?.find((item) => key(item) === value);
        if (!account || (active && key(active) === value)) return;
        await select({ gymId: account.gymId, studentId: account.studentId });
        router.dismissTo("/");
      }),
  };
}

export function AccountSelector({
  label,
  fallback,
}: {
  label: string;
  fallback: string;
}) {
  const accounts = useAccounts();
  return (
    <View style={{ gap: 4 }}>
      {accounts.options.length > 1 ? (
        <AppChoose
          label={label}
          options={accounts.options}
          value={accounts.active}
          onChange={accounts.select}
        />
      ) : (
        <>
          <AppText tone="label">{label}</AppText>
          <AppText
            style={{
              backgroundColor: appColors.paper,
              padding: 10,
              borderWidth: 1,
              borderRadius: 12,
              borderColor: appColors.border,
            }}
          >
            {accounts.title ?? fallback}
          </AppText>
        </>
      )}
      <Notice error={accounts.error} />
    </View>
  );
}

export function AccountIndicator({ label }: { label: string }) {
  const accounts = useAccounts();
  if (accounts.options.length < 2) return <AppBadge>{label}</AppBadge>;
  return (
    <View>
      <Choose
        label="Trocar perfil ou academia"
        hideLabel
        options={accounts.options}
        value={accounts.active}
        onChange={accounts.select}
        renderTrigger={(_, open) => (
          <AppBadge
            icon={<Art name="profileSwitch" />}
            onPress={accounts.busy ? undefined : open}
          >
            {label}
          </AppBadge>
        )}
      />
      <Notice error={accounts.error} />
    </View>
  );
}

export function AccountSignOut({ compact }: { compact?: boolean }) {
  const { signOut } = useClerk();
  const task = useTask();
  return (
    <View style={{ gap: 4 }}>
      <AppButton
        label={compact ? "Sair" : "Sair da conta"}
        icon={<Art name={compact ? "signOutSmall" : "signOut"} />}
        compact={compact}
        secondary
        danger
        disabled={task.busy}
        onPress={() => void task.run(() => signOut())}
      />
      <Notice error={task.error} />
    </View>
  );
}
