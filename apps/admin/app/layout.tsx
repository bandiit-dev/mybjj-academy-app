import type { Metadata } from "next";
import { headers } from "next/headers";
import { Geist } from "next/font/google";
import { ClerkProvider } from "@clerk/nextjs";
import { ptBR } from "@clerk/localizations/pt-BR";

import { ConvexClientProvider } from "@/providers/convex-client-provider";
import { PortalToasts } from "@/components/portal-toasts";
import "react-toastify/ReactToastify.css";
import "./styles.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });

export const metadata: Metadata = {
  icons: { icon: "/images/favicon.ico", shortcut: "/images/favicon.ico" },
  title: "Portal administrativo | My BJJ Academy",
  description: "Portal administrativo do My BJJ Academy.",
  robots: { index: false },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await headers();
  return (
    <ClerkProvider
      localization={ptBR}
      signInUrl="/"
      signUpUrl="/"
      signInFallbackRedirectUrl="/"
      signInForceRedirectUrl="/"
      signUpFallbackRedirectUrl="/"
      signUpForceRedirectUrl="/"
    >
      <html lang="pt-BR">
        <body className={geist.variable}>
          <ConvexClientProvider>{children}</ConvexClientProvider>
          <PortalToasts />
        </body>
      </html>
    </ClerkProvider>
  );
}
