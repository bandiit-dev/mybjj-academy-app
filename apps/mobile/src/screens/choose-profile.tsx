import type { FunctionReturnType } from "convex/server";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AppAvatar,
  AppBadge,
  AppCard,
  AppPage,
  AppText,
  Art,
  appLayout,
} from "@/components/app-version";
import { Notice, useTask } from "@/components/ui";
import { Wordmark } from "@/components/wordmark";
import { api } from "@/lib/data";

export type ProfileChoice = FunctionReturnType<
  typeof api.onboarding.listProfileAccess
>[number];

export function ChooseProfile({
  choices,
  onChoose,
  waiting,
}: {
  choices: ProfileChoice[];
  onChoose: (choice: ProfileChoice) => Promise<void>;
  waiting: boolean;
}) {
  const task = useTask();
  const { top, bottom } = useSafeAreaInsets();
  const groups = [
    {
      label: "Meu perfil",
      entries: choices.filter((choice) => !choice.isDependent),
    },
    {
      label: "Meus filhos",
      entries: choices.filter((choice) => choice.isDependent),
    },
  ];
  return (
    <AppPage
      header={null}
      footer={
        <AppText
          tone="small"
          style={{
            padding: 20,
            paddingBottom: Math.max(20, bottom),
            textAlign: "center",
          }}
        >
          Você pode trocar de perfil a qualquer momento na aba Perfil.
        </AppText>
      }
    >
      <View style={{ paddingTop: top + 12, gap: 16, marginBottom: 8 }}>
        <Wordmark width={208} style={{ marginLeft: -20 }} />
        <View style={{ gap: 6 }}>
          <AppText tone="title">Qual perfil você quer acessar?</AppText>
          <AppText>
            Escolha seu perfil ou o de um dos seus filhos para continuar.
          </AppText>
        </View>
      </View>
      {groups.map(
        (group) =>
          group.entries.length > 0 && (
            <View key={group.label} style={{ gap: 12, marginTop: 4 }}>
              <AppText tone="label">{group.label}</AppText>
              {group.entries.map((choice) => (
                <Pressable
                  key={choice.gymId + ":" + (choice.studentId ?? choice.role)}
                  accessibilityRole="button"
                  disabled={task.busy || waiting}
                  onPress={() => void task.run(() => onChoose(choice))}
                >
                  <AppCard
                    style={[
                      appLayout.inline,
                      { borderRadius: 16, minHeight: 82, gap: 12 },
                    ]}
                  >
                    <AppAvatar name={choice.name} light />
                    <View style={[appLayout.fill, { gap: 5 }]}>
                      <AppText tone="heading">{choice.name}</AppText>
                      <AppBadge tone={choice.isDependent ? "neutral" : "dark"}>
                        {choice.isDependent
                          ? "Dependente"
                          : choice.role === "admin"
                            ? "Administrador"
                            : choice.role === "teacher"
                              ? "Professor"
                              : "Meu perfil"}
                      </AppBadge>
                      <AppText tone="small">
                        {[choice.gymName, choice.unitName]
                          .filter(Boolean)
                          .join(" · ")}
                      </AppText>
                    </View>
                    <Art name="next" />
                  </AppCard>
                </Pressable>
              ))}
            </View>
          ),
      )}
      {waiting && <AppText tone="small">Abrindo perfil…</AppText>}
      <Notice error={task.error} />
    </AppPage>
  );
}
