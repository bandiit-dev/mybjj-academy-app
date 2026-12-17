import { useAction, useConvexAuth, useQuery } from "convex/react";
import { Alert, Linking } from "react-native";
import { AppButton, AppCard, AppText } from "./app-version";
import { Notice, useTask } from "./ui";
import { api, dateLabel } from "@/lib/data";

export const privacyPolicyUrl = "https://www.mybjjacademy.com.br/politica-de-privacidade";

export function PrivacyPolicyLink() {
  const task = useTask();
  return <>
    <AppButton label="Política de Privacidade" secondary onPress={() => void task.run(() => Linking.openURL(privacyPolicyUrl))} />
    <Notice error={task.error} />
  </>;
}

export function AccountPrivacy() {
  const { isAuthenticated } = useConvexAuth();
  const request = useQuery(api.privacy.getMyAccountDeletion, isAuthenticated ? {} : "skip");
  const submit = useAction(api.privacy.requestAccountDeletion);
  const task = useTask();
  function confirm() {
    Alert.alert(
      "Excluir minha conta?",
      "Vamos analisar a exclusão da sua conta e dos dados associados. A exclusão afeta seu acesso a todas as academias e perfis vinculados. Registros que a academia ou a plataforma precisem manter por obrigação legal poderão ser preservados. Você receberá a resposta pelo e-mail da conta.",
      [
        { text: "Cancelar", style: "cancel" },
        { text: "Solicitar exclusão", style: "destructive", onPress: () => void task.run(async () => { await submit({}); }) },
      ],
    );
  }
  return (
    <AppCard>
      <AppText tone="section">Privacidade</AppText>
      <PrivacyPolicyLink />
      {request && (
        <>
          <AppText tone="heading">{request.status === "completed" ? "Solicitação concluída" : "Solicitação de exclusão recebida"}</AppText>
          <AppText tone="small">Protocolo LGPD-{request.id}</AppText>
          <AppText tone="small">
            {request.status === "completed" ? request.resolution : `Previsão de resposta até ${dateLabel(request.dueOn)}. Enviaremos a conclusão para o e-mail da sua conta.`}
          </AppText>
        </>
      )}
      {(request === null || request?.status === "completed") && (
        <AppButton label="Excluir minha conta" danger secondary disabled={task.busy} onPress={confirm} />
      )}
      <Notice error={task.error} />
    </AppCard>
  );
}
