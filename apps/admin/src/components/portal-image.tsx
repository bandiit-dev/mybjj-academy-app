"use client";

import { api } from "@mybjj/backend/convex/_generated/api";
import type { Id } from "@mybjj/backend/convex/_generated/dataModel";
import { useAction, useConvexAuth } from "convex/react";
import Image from "next/image";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from "react";

type PortalImageProps = {
  src?: string;
  className: string;
  fallback: ReactNode;
  alt?: string;
  contain?: boolean;
  expandTitle?: string;
};

export function PortalImage(props: PortalImageProps) {
  const studentPhoto = props.src?.match(
    /^\/api\/student-photos\/([^/?]+)(?:\?|$)/,
  );
  return studentPhoto ? (
    <PrivateStudentPhoto
      key={props.src}
      studentId={studentPhoto[1] as Id<"students">}
      {...props}
    />
  ) : (
    <PortalImageFrame {...props} />
  );
}

function PrivateStudentPhoto({
  studentId,
  ...props
}: PortalImageProps & { studentId: Id<"students"> }) {
  const read = useAction(api.studentPhotos.read);
  const { isAuthenticated } = useConvexAuth();
  const frame = useRef<HTMLSpanElement>(null);
  const [nearViewport, setNearViewport] = useState(false);
  const [src, setSrc] = useState<string>();

  useEffect(() => {
    if (!frame.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setNearViewport(true);
        observer.disconnect();
      },
      { rootMargin: "200px" },
    );
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !nearViewport) return;
    let active = true;
    let url: string | undefined;
    void read({ studentId })
      .then((photo) => {
        if (!active || !photo) return;
        url = URL.createObjectURL(
          new Blob([photo.bytes], { type: photo.contentType }),
        );
        setSrc(url);
      })
      .catch(() => {
        if (active) setSrc(undefined);
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [isAuthenticated, nearViewport, read, studentId]);

  return (
    <PortalImageFrame
      {...props}
      src={isAuthenticated ? src : undefined}
      frameRef={frame}
    />
  );
}

function PortalImageFrame({
  src,
  className,
  fallback,
  alt = "",
  contain = false,
  expandTitle,
  frameRef,
}: PortalImageProps & { frameRef?: Ref<HTMLSpanElement> }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const thumbnail = (
    <span
      ref={frameRef}
      className={`${className} portal-image${contain ? " portal-image-contain" : ""}`}
    >
      {src && !failed ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes="128px"
          unoptimized
          onError={() => setFailed(true)}
        />
      ) : (
        fallback
      )}
    </span>
  );
  return src && !failed && expandTitle ? (
    <PhotoDialog src={src} title={expandTitle} alt={alt}>
      {thumbnail}
    </PhotoDialog>
  ) : (
    thumbnail
  );
}

function PhotoDialog({
  src,
  title,
  alt,
  children,
}: {
  src: string;
  title: string;
  alt: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  return (
    <>
      <button
        className="portal-photo-trigger"
        type="button"
        aria-label={`Ampliar ${title.toLocaleLowerCase("pt-BR")}`}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        {children}
      </button>
      <dialog
        ref={dialog}
        className="portal-photo-dialog"
        aria-labelledby={titleId}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <header>
          <h2 id={titleId}>{title}</h2>
          <button
            className="button secondary"
            type="button"
            onClick={() => dialog.current?.close()}
          >
            Fechar
          </button>
        </header>
        <PortalImageFrame
          className="portal-photo-expanded"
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
  );
}
