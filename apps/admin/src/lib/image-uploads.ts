"use client";

import { useAction } from "convex/react";
import { useRef } from "react";
import { api } from "@mybjj/backend/convex/_generated/api";
import type { Id } from "@mybjj/backend/convex/_generated/dataModel";
import { MAX_IMAGE_BYTES } from "@mybjj/backend/convex/lib/imageValidation";

export function validateImageFile(file: File): string | null {
  if (
    !/\.(jpe?g|png)$/i.test(file.name) ||
    (file.type && !["image/jpeg", "image/png"].includes(file.type))
  ) {
    return "Selecione uma imagem JPG ou PNG.";
  }
  if (!file.size || file.size > MAX_IMAGE_BYTES)
    return "A imagem deve ter até 2 MB.";
  return null;
}

function readBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () =>
      reject(
        new Error(
          "Não foi possível ler a imagem. Selecione o arquivo novamente.",
        ),
      );
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.readAsDataURL(file);
  });
}

async function imageUploadArgs(file: File) {
  const error = validateImageFile(file);
  if (error) throw new Error(error);
  return {
    base64: await readBase64(file),
    contentType:
      file.type || (/\.png$/i.test(file.name) ? "image/png" : "image/jpeg"),
    fileName: file.name,
  };
}

export function useImageUpload() {
  const upload = useAction(api.images.uploadBase64);
  const cache = useRef(new Map<File, Promise<string>>());
  return async (data: FormData, name: string): Promise<string> => {
    const file = data.get(`${name}File`);
    if (!(file instanceof File) || !file.size)
      return String(data.get(name) ?? "");
    let result = cache.current.get(file);
    if (!result) {
      result = imageUploadArgs(file)
        .then(upload)
        .then((image) => image.url);
      cache.current.set(file, result);
    }
    try {
      return await result;
    } catch (cause) {
      cache.current.delete(file);
      throw cause;
    }
  };
}

export function useStudentPhotoUpload() {
  const upload = useAction(api.studentPhotos.upload);
  return async (data: FormData, gymId: Id<"gyms">) => {
    const file = data.get("pictureFile");
    if (file instanceof File && file.size) {
      return upload({ ...(await imageUploadArgs(file)), gymId });
    }
  };
}

export async function classSessionPhotoBase64(file: File) {
  if (!file.size || (file.type && !file.type.startsWith("image/"))) {
    throw new Error("Selecione um arquivo de imagem.");
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    try {
      await image.decode();
    } catch {
      throw new Error(
        "Não foi possível abrir a foto. Tente uma imagem JPG ou PNG.",
      );
    }
    const scale = Math.min(
      1,
      1600 / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("Não foi possível preparar a foto.");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const photo = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, "image/jpeg", 0.82);
    });
    if (!photo || photo.size > MAX_IMAGE_BYTES) {
      throw new Error("Não foi possível reduzir a foto para até 2 MB.");
    }
    return await readBase64(
      new File([photo], "turma.jpg", { type: "image/jpeg" }),
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
