"use client";

import { api } from "@mybjj/backend/convex/_generated/api";
import type { Id } from "@mybjj/backend/convex/_generated/dataModel";
import { useAction } from "convex/react";
import { useEffect, useState } from "react";
import { PortalImage } from "@/components/portal-image";

export function ClassSessionPhoto({
  sessionId,
  alt,
}: {
  sessionId: Id<"classSessions">;
  alt: string;
}) {
  const loadPhoto = useAction(api.classSessions.getStaffSessionPhoto);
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
    </section>
  );
}
