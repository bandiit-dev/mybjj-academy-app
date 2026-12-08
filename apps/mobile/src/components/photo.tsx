import { useState } from "react";
import { Image, Modal, Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as Picker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Button, Copy, Notice, useTask } from "./ui";
import { AppBadge, Symbol } from "./app-version";

export type UploadPhoto = {
  uri: string;
  base64: string;
  fileName: string;
  contentType: string;
};

export async function pickPhoto(
  camera: boolean,
): Promise<UploadPhoto | undefined> {
  if (camera && !(await Picker.requestCameraPermissionsAsync()).granted) {
    throw new Error("Autorize o uso da câmera nos ajustes do aparelho.");
  }
  const result = camera
    ? await Picker.launchCameraAsync({ mediaTypes: ["images"] })
    : await Picker.launchImageLibraryAsync({ mediaTypes: ["images"] });
  if (result.canceled) return;
  const asset = result.assets[0];
  const context = ImageManipulator.manipulate(asset.uri);
  try {
    if (asset.width > 1440 || asset.height > 1440) {
      context.resize(
        asset.width >= asset.height ? { width: 1440 } : { height: 1440 },
      );
    }
    const resized = await context.renderAsync();
    try {
      const file = await resized.saveAsync({
        format: SaveFormat.JPEG,
        compress: 0.75,
        base64: true,
      });
      if (!file.base64) throw new Error("Não foi possível preparar a foto.");
      return {
        uri: file.uri,
        base64: file.base64,
        fileName: "foto.jpg",
        contentType: "image/jpeg",
      };
    } finally {
      resized.release();
    }
  } finally {
    context.release();
  }
}

export function PhotoPicker({
  photo,
  onChange,
}: {
  photo?: UploadPhoto;
  onChange: (photo?: UploadPhoto) => void;
}) {
  const task = useTask();
  function open(camera: boolean) {
    void task.run(async () => {
      const next = await pickPhoto(camera);
      if (next) onChange(next);
    });
  }
  return (
    <>
      {photo && <Photo uri={photo.uri} />}
      <Button
        label={photo ? "Trocar imagem da galeria" : "Escolher na galeria"}
        secondary
        disabled={task.busy}
        onPress={() => open(false)}
      />
      <Button
        label="Tirar foto"
        secondary
        disabled={task.busy}
        onPress={() => open(true)}
      />
      {photo && (
        <Button
          label="Descartar foto selecionada"
          secondary
          onPress={() => onChange()}
        />
      )}
      <Notice error={task.error} />
    </>
  );
}

export function imageUri(bytes: ArrayBuffer, contentType: string) {
  const array = new Uint8Array(bytes);
  let binary = "";
  for (let i = 0; i < array.length; i += 8000) {
    binary += String.fromCharCode(...array.subarray(i, i + 8000));
  }
  return "data:" + contentType + ";base64," + btoa(binary);
}

export function PrivatePhoto({ load }: { load: () => Promise<string | null> }) {
  const [uri, setUri] = useState("");
  const task = useTask();
  return uri ? (
    <Photo uri={uri} />
  ) : (
    <>
      <Button
        label="Ver foto"
        secondary
        disabled={task.busy}
        onPress={() =>
          void task.run(async () => {
            const photo = await load();
            if (!photo) throw new Error("Foto indisponível.");
            setUri(photo);
          })
        }
      />
      <Notice error={task.error} />
    </>
  );
}

export function Photo({
  uri,
  expandLabel,
}: {
  uri: string;
  expandLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const { top, bottom } = useSafeAreaInsets();
  return failed ? (
    <Copy>Não foi possível carregar a foto.</Copy>
  ) : (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Ampliar foto"
        onPress={() => setOpen(true)}
      >
        <Image
          source={{ uri }}
          style={styles.preview}
          onError={() => setFailed(true)}
        />
        {!!expandLabel && (
          <View style={styles.expand}>
            <AppBadge
              tone="dark"
              leadingIcon={<Symbol name="zoom" color="white" size={16} />}
            >
              {expandLabel}
            </AppBadge>
          </View>
        )}
      </Pressable>
      <Modal
        visible={open}
        onRequestClose={() => setOpen(false)}
        animationType="fade"
      >
        <View style={[styles.full, { paddingTop: top, paddingBottom: bottom }]}>
          <Image source={{ uri }} resizeMode="contain" style={styles.image} />
          <Button
            label="Fechar foto"
            secondary
            onPress={() => setOpen(false)}
          />
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  preview: {
    width: "100%",
    aspectRatio: 1.5,
    borderRadius: 12,
    backgroundColor: "#eee",
  },
  expand: { position: "absolute", bottom: 8, right: 8 },
  full: { flex: 1, backgroundColor: "#000", paddingHorizontal: 12, gap: 16 },
  image: { flex: 1, width: "100%" },
});
