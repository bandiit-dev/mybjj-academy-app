"use client";

import { api } from "@mybjj/backend/convex/_generated/api";
import type { Id } from "@mybjj/backend/convex/_generated/dataModel";
import { useAction } from "convex/react";
import { useEffect, useId, useRef, useState } from "react";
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
  const dialog = useRef<HTMLDialogElement>(null);
  const dialogTitle = useId();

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

  const photo = (
    <PortalImage
      className="class-session-group-photo"
      src={src ?? undefined}
      alt={alt}
      fallback={
        src === undefined ? (
          <span className="empty-copy" role="status">
            Carregando foto...
          </span>
        ) : (
          <span className="empty-copy">Não foi possível carregar a foto.</span>
        )
      }
      contain
    />
  );

  return (
    <section className="academy-card">
      <header>
        <h2>Foto da turma</h2>
      </header>
      {src ? (
        <>
          <button
            className="class-session-photo-trigger"
            type="button"
            aria-label="Ampliar foto da turma"
            aria-haspopup="dialog"
            onClick={() => dialog.current?.showModal()}
          >
            {photo}
          </button>
          <dialog
            ref={dialog}
            className="class-session-photo-dialog"
            aria-labelledby={dialogTitle}
            onClick={(event) => {
              if (event.target === event.currentTarget)
                event.currentTarget.close();
            }}
          >
            <header>
              <h2 id={dialogTitle}>Foto da turma</h2>
              <button
                className="button secondary"
                type="button"
                onClick={() => dialog.current?.close()}
              >
                Fechar
              </button>
            </header>
            <PortalImage
              className="class-session-photo-expanded"
              src={src}
              alt={alt}
              fallback={
                <span className="empty-copy">
                  Não foi possível carregar a foto.
                </span>
              }
              contain
            />
          </dialog>
        </>
      ) : (
        photo
      )}
    </section>
  );
}
