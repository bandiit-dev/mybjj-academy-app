"use client";

import { useSyncExternalStore, type ReactNode } from "react";

function subscribeToScroll(onScroll: () => void) {
  window.addEventListener("scroll", onScroll, { passive: true });
  return () => window.removeEventListener("scroll", onScroll);
}

export function MobileHeader({ children }: { children: ReactNode }) {
  const scrolled = useSyncExternalStore(
    subscribeToScroll,
    () => window.scrollY > 0,
    () => false,
  );

  return (
    <header
      data-landing-mobile-header
      data-scrolled={scrolled ? "" : undefined}
      className="group/landing-header sticky top-0 z-30 flex h-16 items-center justify-between bg-[#1c1b1b] px-[26px] pt-[30px] text-white data-scrolled:bg-white data-scrolled:pt-0 data-scrolled:text-black data-scrolled:shadow-sm sm:hidden"
    >
      {children}
    </header>
  );
}
