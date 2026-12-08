import { useEffect, useState } from "react";
import { Image, Modal, View } from "react-native";
import { useAction } from "convex/react";
import { AppAvatar, AppButton, AppHeader, AppPage } from "./app-version";
import { Notice, useTask } from "./ui";
import { imageUri } from "./photo";
import { api, type Id } from "@/lib/data";

export function StudentAvatar({
  profile,
}: {
  profile: { studentId: Id<"students">; name: string; picture?: string | null };
}) {
  const read = useAction(api.studentPhotos.read);
  const [uri, setUri] = useState<string>();
  const [open, setOpen] = useState(false);
  const task = useTask();
  useEffect(() => {
    if (!profile.picture) return;
    let active = true;
    void read({ studentId: profile.studentId })
      .then((result) => {
        if (active && result)
          setUri(imageUri(result.bytes, result.contentType));
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [profile.picture, profile.studentId, read]);
  return (
    <View>
      <AppAvatar
        size={64}
        name={profile.name}
        uri={uri}
        onPress={
          profile.picture
            ? () =>
                void task.run(async () => {
                  const result = uri
                    ? null
                    : await read({ studentId: profile.studentId });
                  if (!uri && !result) throw new Error("Foto indisponível.");
                  if (result)
                    setUri(imageUri(result.bytes, result.contentType));
                  setOpen(true);
                })
            : undefined
        }
      />
      <Notice error={task.error} />
      <Modal
        visible={open}
        animationType="fade"
        onRequestClose={() => setOpen(false)}
      >
        <AppPage
          header={
            <AppHeader
              title="Foto do aluno"
              trailing={
                <AppButton
                  compact
                  secondary
                  label="Fechar"
                  onPress={() => setOpen(false)}
                />
              }
            />
          }
        >
          {uri && (
            <Image
              source={{ uri }}
              resizeMode="contain"
              style={{ width: "100%", aspectRatio: 1 }}
            />
          )}
        </AppPage>
      </Modal>
    </View>
  );
}
