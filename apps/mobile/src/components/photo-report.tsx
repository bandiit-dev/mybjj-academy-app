import { useState } from "react";
import { Modal } from "react-native";
import { AppButton, AppCard, AppField, AppHeader, AppPage, AppText } from "./app-version";
import { Notice, useTask } from "./ui";

export function PhotoReport({ submit, onReported }: { submit: (reason: string) => Promise<unknown>; onReported?: () => void }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const task = useTask();
  return <>
    <AppButton label="Denunciar foto" secondary compact onPress={() => setOpen(true)} />
    <Modal visible={open} onRequestClose={() => setOpen(false)}>
      <AppPage header={<AppHeader title="Denunciar foto" trailing={<AppButton compact secondary label="Cancelar" onPress={() => setOpen(false)} />} />}>
        <AppCard>
          <AppText>Informe por que a foto precisa de revisão. A equipe da academia receberá a denúncia.</AppText>
          <AppField label="Motivo" value={reason} onChangeText={setReason} multiline maxLength={500} />
          <AppButton label="Enviar denúncia" disabled={!reason.trim() || task.busy} onPress={() => void task.run(async () => {
            await submit(reason);
            setOpen(false);
            setReason("");
            onReported?.();
          })} />
          <Notice error={task.error} />
        </AppCard>
      </AppPage>
    </Modal>
  </>;
}
