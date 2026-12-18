import Link from "next/link";
import { ActionLink } from "@/components/atoms/action-link";
import { BrandLogo } from "@/components/atoms/brand-logo";
import { MobileHeader } from "./mobile-header";
import { MobileMenu } from "./mobile-menu";

function SectionLinks({ path = "" }: { path?: string }) {
  return (
    <>
      <Link href={`${path}#recursos`}>Recursos</Link>
      <Link href={`${path}#planos`}>Planos</Link>
      <Link href={`${path}#faq`}>FAQ</Link>
    </>
  );
}

export function HomeMobileHeader() {
  return (
    <MobileHeader>
      <BrandLogo />
      <MobileMenu brand={<BrandLogo />}>
        <nav
          aria-label="Navegação principal"
          className="divide-y divide-neutral-200 border-y border-neutral-200 text-lg font-semibold [&_a]:flex [&_a]:min-h-14 [&_a]:items-center"
        >
          <SectionLinks />
        </nav>
        <ActionLink
          subtle
          tracking={{ event: "login_click", cta_location: "header" }}
        >
          Entrar
        </ActionLink>
      </MobileMenu>
    </MobileHeader>
  );
}

export function SiteHeader({ home = false }: { home?: boolean }) {
  const homePath = home ? "" : "/";
  const radius = home ? "xl" : "lg";
  return (
    <header
      className={`relative z-20 mx-auto max-w-[1262px] flex-wrap items-center justify-center gap-x-6 gap-y-4 px-4 pt-4 sm:justify-between lg:pl-[71px] min-[1300px]:pr-0 ${home ? "hidden text-white sm:flex min-[1200px]:pt-[26px]" : "flex"}`}
    >
      <BrandLogo href={`${homePath}#inicio`} />
      <nav
        aria-label="Navegação principal"
        className="order-last flex w-full justify-center gap-8 text-base lg:absolute lg:left-1/2 lg:order-none lg:w-auto lg:-translate-x-1/2"
      >
        <SectionLinks path={homePath} />
      </nav>
      <div className="flex gap-3.5">
        <ActionLink
          subtle
          radius={radius}
          className="min-w-[100px]"
          tracking={{ event: "login_click", cta_location: "header" }}
        >
          Entrar
        </ActionLink>
        <ActionLink
          radius={radius}
          className="min-w-[156px]"
          tracking={{ event: "signup_click", cta_location: "header" }}
        >
          Começar agora
        </ActionLink>
      </div>
    </header>
  );
}
