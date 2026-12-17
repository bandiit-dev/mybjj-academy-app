import { useEffect, useState } from "react";
import { Image, Modal, View } from "react-native";
import { useAction, useMutation } from "convex/react";
import { AppAvatar, AppButton, AppHeader, AppPage } from "./app-version";
import { Notice, useTask } from "./ui";
import { imageUri } from "./photo";
import { api, type Id } from "@/lib/data";
import { PhotoReport } from "./photo-report";

export function StudentAvatar({
  profile,
}: {
  profile: { studentId: Id<"students">; name: string; picture?: string | null };
}) {
  const read = useAction(api.studentPhotos.read);
  const report = useMutation(api.studentPhotos.report);
  const [uri, setUri] = useState<string>();
  const [photoId, setPhotoId] = useState<Id<"images">>();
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
                  const result = await read({ studentId: profile.studentId });
                  if (!result) {
                    setUri(undefined);
                    throw new Error("Foto indisponível.");
                  }
                  setUri(imageUri(result.bytes, result.contentType));
                  setPhotoId(result.photoId);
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
          {photoId && <PhotoReport
            submit={(reason) => report({ studentId: profile.studentId, photoId, reason })}
            onReported={() => { setOpen(false); setUri(undefined); setPhotoId(undefined); }}
          />}
        </AppPage>
      </Modal>
    </View>
  );
}
