"use client";

import { api } from "@mybjj/backend/convex/_generated/api";
import type { Id } from "@mybjj/backend/convex/_generated/dataModel";
import { useAction, useMutation } from "convex/react";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { ConvexError } from "convex/values";
import { PortalImage } from "@/components/portal-image";

export function ClassSessionPhoto({
  sessionId,
  uploadedAt,
  alt,
}: {
  sessionId: Id<"classSessions">;
  uploadedAt: number;
  alt: string;
}) {
  const loadPhoto = useAction(api.classSessions.getStaffSessionPhoto);
  const removePhoto = useMutation(api.classSessions.removeStaffSessionPhoto);
  const [removing, setRemoving] = useState(false);
  const [src, setSrc] = useState<string | null>();

  useEffect(() => {
    let active = true;
    let url: string | undefined;
    void loadPhoto({ sessionId })
      .then((bytes) => {
        if (!active) return;
        url = bytes
          ? URL.createObjectURL(new Blob([bytes], { type: "image/jpeg" }))
          : undefined;
        setSrc(url ?? null);
      })
      .catch(() => {
        if (active) setSrc(null);
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [loadPhoto, sessionId]);

  async function remove() {
    if (!window.confirm("Remover a foto da turma?")) return;
    setRemoving(true);
    try {
      await removePhoto({ sessionId, expectedUploadedAt: uploadedAt });
      toast.success("Foto removida.");
    } catch (cause) {
      toast.error(
        cause instanceof ConvexError && typeof cause.data === "string"
          ? cause.data
          : "Não foi possível remover a foto.",
      );
    } finally {
      setRemoving(false);
    }
  }

  return (
    <section className="academy-card">
      <header>
        <h2>Foto da turma</h2>
      </header>
      <PortalImage
        className="class-session-group-photo"
        src={src ?? undefined}
        alt={alt}
        expandTitle="Foto da turma"
        fallback={
          src === undefined ? (
            <span className="empty-copy" role="status">
              Carregando foto...
            </span>
          ) : (
            <span className="empty-copy">
              Não foi possível carregar a foto.
            </span>
          )
        }
        contain
      />
      <button
        type="button"
        className="button secondary"
        disabled={removing}
        onClick={() => void remove()}
      >
        {removing ? "Removendo…" : "Remover foto"}
      </button>
    </section>
  );
}
