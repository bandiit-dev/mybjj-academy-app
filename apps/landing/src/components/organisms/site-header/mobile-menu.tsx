"use client";

import Image from "next/image";
import { useEffect, useRef, type ReactNode } from "react";

export function MobileMenu({
  brand,
  children,
}: {
  brand: ReactNode;
  children: ReactNode;
}) {
  const menu = useRef<HTMLDialogElement>(null);

  async function closeMenu() {
    const dialog = menu.current;
    if (!dialog?.open || dialog.hasAttribute("data-closing")) return;

    dialog.setAttribute("data-closing", "");
    await Promise.allSettled(
      dialog.getAnimations().map((animation) => animation.finished),
    );
    dialog.close();
    dialog.removeAttribute("data-closing");
  }

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 40rem)");
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) menu.current?.close();
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, []);

  return (
    <>
      <button
        type="button"
        aria-label="Abrir menu principal"
        aria-haspopup="dialog"
        aria-controls="landing-mobile-menu"
        className="relative -my-[5px] -mr-[7px] grid size-11 cursor-pointer place-items-center sm:hidden"
        onClick={() => menu.current?.showModal()}
      >
        <Image
          src="/landing/mobile-menu.svg"
          alt=""
          width={24}
          height={24}
          className="group-data-scrolled/landing-header:invert"
        />
      </button>
      <dialog
        ref={menu}
        id="landing-mobile-menu"
        data-mobile-menu
        aria-label="Menu principal"
        className="inset-y-0 left-0 m-0 h-full max-h-none w-[90%] max-w-none overflow-hidden bg-white text-black shadow-xl backdrop:bg-black/50 sm:hidden"
        onCancel={(event) => {
          event.preventDefault();
          void closeMenu();
        }}
        onClick={(event) => {
          if (
            event.target === event.currentTarget ||
            (event.target instanceof Element && event.target.closest("a"))
          ) {
            void closeMenu();
          }
        }}
      >
        <div className="flex h-full flex-col gap-6 overflow-y-auto overscroll-contain px-[26px] pt-[max(24px,env(safe-area-inset-top))] pb-[max(24px,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">{brand}</div>
            <button
              type="button"
              aria-label="Fechar menu principal"
              className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-lg text-3xl leading-none hover:bg-neutral-100"
              onClick={() => void closeMenu()}
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
          {children}
        </div>
      </dialog>
    </>
  );
}
