import { useAction, useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { Alert, Linking } from "react-native";
import { AppButton, AppCard, AppHeader, AppPage, AppText } from "@/components/app-version";
import { imageUri, Photo } from "@/components/photo";
import { Notice, Pending, useTask } from "@/components/ui";
import { api, type Id } from "@/lib/data";

export function PhotoModeration() {
  const reports = useQuery(api.photoReports.listPending, {});
  const blocked = useQuery(api.photoReports.listBlockedAccounts, {});
  const unblock = useMutation(api.photoReports.unblock);
  const task = useTask();
  return <AppPage header={<AppHeader title="Moderação de fotos" back />}>
    {reports === undefined ? <Pending /> : reports.length ? reports.map(report => <ReportCard key={report.id} {...report} />) : <AppCard><AppText>Nenhuma foto aguardando revisão.</AppText></AppCard>}
    {blocked && blocked.length > 0 && <AppCard>
      <AppText tone="section">Acessos bloqueados</AppText>
      {blocked.map(account => <AppButton key={account.id} secondary label={`Desbloquear ${account.name}`} disabled={task.busy} onPress={() => void task.run(() => unblock({ blockId: account.id }))} />)}
    </AppCard>}
    <AppButton label="Falar com o suporte" secondary onPress={() => void task.run(() => Linking.openURL("mailto:contato@mybjjacademy.com.br"))} />
    <Notice error={task.error} />
  </AppPage>;
}

function ReportCard({ id, kind, reason, canBlock }: { id: Id<"photoReports">; kind: "class" | "student"; reason: string; canBlock: boolean }) {
  const preview = useAction(api.photoReports.preview);
  const resolve = useMutation(api.photoReports.resolve);
  const task = useTask();
  const [uri, setUri] = useState<string>();
  const [available, setAvailable] = useState(true);
  function handle(remove: boolean, blockUploader = false) {
    const run = () => void task.run(async () => { await resolve({ reportId: id, remove, blockUploader }); });
    if (remove) {
      Alert.alert(blockUploader ? "Remover foto e bloquear acesso?" : "Remover esta foto?",
        blockUploader ? "O autor perderá acesso a esta academia." : "A foto será apagada do cadastro.", [
        { text: "Cancelar", style: "cancel" }, { text: "Confirmar", style: "destructive", onPress: run },
      ]);
    } else run();
  }
  return <AppCard>
    <AppText tone="heading">{kind === "class" ? "Foto da turma" : "Foto do aluno"}</AppText>
    <AppText tone="small">{reason}</AppText>
    {uri ? <Photo uri={uri} /> : available ? <AppButton label="Ver foto para revisar" secondary disabled={task.busy} onPress={() => void task.run(async () => {
      const result = await preview({ reportId: id });
      if (result) setUri(imageUri(result.bytes, result.contentType));
      else setAvailable(false);
    })} /> : <AppText tone="small">A foto foi substituída ou removida.</AppText>}
    {uri && <AppButton label="Aprovar foto" disabled={task.busy} onPress={() => handle(false)} />}
    <AppButton label={available ? "Remover foto" : "Concluir revisão"} secondary danger={available} disabled={task.busy} onPress={() => handle(available)} />
    {canBlock && available && <AppButton label="Remover e bloquear autor" secondary danger disabled={task.busy} onPress={() => handle(true, true)} />}
    <Notice error={task.error} />
  </AppCard>;
}
