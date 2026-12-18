import Image from "next/image";
import { ActionLink } from "@/components/atoms/action-link";
import { SiteHeader } from "../site-header";

export function HeroSection() {
  return (
    <section className="relative isolate overflow-hidden bg-[#1c1b1b] text-white sm:bg-[#0a0a0a] min-[1200px]:min-h-[750px]">
      <SiteHeader home />
      <div
        id="sobre"
        data-hero-copy
        className="relative z-10 mx-auto mt-[38px] max-w-[1120px] px-[26px] sm:mt-14 sm:px-6 min-[1160px]:px-0 min-[1200px]:mt-[141px]"
      >
        <h1 className="max-w-[536px] text-[32px] leading-[42px] sm:text-[clamp(2rem,4vw,3rem)] sm:leading-[1.22]">
          A plataforma completa
          <br /> para a{" "}
          <strong className="font-semibold">
            gestão da sua
            <br /> academia
          </strong>{" "}
          de jiu-jitsu.
        </h1>
        <p className="mt-[17px] max-w-[323px] text-base leading-5 sm:mt-8 sm:max-w-[510px] sm:text-xl sm:leading-[1.25]">
          Organize sua operação, gerencie alunos, professores,
          <br className="hidden sm:block" /> turmas, aulas e mensalidades em um
          só lugar.
        </p>
        <ActionLink
          tone="white"
          regularOnMobile
          className="mt-[43px] w-[190px] sm:mt-[36px]"
          tracking={{ event: "signup_click", cta_location: "hero" }}
        >
          Começar agora
        </ActionLink>
      </div>
      <div className="relative -mt-3 h-[clamp(17rem,83.582vw,23rem)] sm:mt-4 sm:h-[clamp(13rem,68vw,23rem)] min-[1200px]:absolute min-[1200px]:inset-0 min-[1200px]:mt-0 min-[1200px]:h-auto">
        <Image
          src="/landing/lp-slide.png"
          alt=""
          fill
          priority
          unoptimized
          className="object-cover object-[72.6%_center] sm:object-[73%_center] min-[1200px]:object-[47%_center]"
        />
        <div className="pointer-events-none absolute inset-x-0 top-0 hidden h-10 bg-linear-to-b from-[#0a0a0a] to-transparent sm:block min-[1200px]:hidden" />
      </div>
    </section>
  );
}
