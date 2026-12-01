import { parseCheckoutPlan } from "./src/utils/checkout-plan";
import {
  cspReportPath,
  portalContentSecurityPolicy,
} from "./src/utils/content-security-policy";
import { NextResponse } from "next/server";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isPublicRoute = createRouteMatcher(["/"]);
const isLegacyAuthRoute = createRouteMatcher(["/sign-in(.*)", "/sign-up(.*)"]);
const isStudentPhotoRoute = createRouteMatcher([
  "/api/student-photos/:studentId",
]);

export default clerkMiddleware(
  async (auth, request) => {
    if (isLegacyAuthRoute(request)) {
      const url = request.nextUrl.clone();
      url.pathname = "/";
      return NextResponse.redirect(url);
    }
    if (
      !isPublicRoute(request) &&
      !isStudentPhotoRoute(request) &&
      request.nextUrl.pathname !== cspReportPath
    ) {
      const signIn = new URL("/", request.url);
      const plan = parseCheckoutPlan(request.nextUrl.searchParams.get("plano"));
      if (request.nextUrl.pathname === "/assinatura" && plan) {
        signIn.searchParams.set("plano", plan);
      }
      await auth.protect({ unauthenticatedUrl: signIn.toString() });
    }

    const nonce = btoa(crypto.randomUUID());
    const policy = portalContentSecurityPolicy(nonce);
    const headers = new Headers(request.headers);
    headers.set("x-nonce", nonce);
    headers.set("Content-Security-Policy", policy);
    const response = NextResponse.next({ request: { headers } });
    response.headers.set("Content-Security-Policy", policy);
    response.headers.set(
      "Reporting-Endpoints",
      `csp="${new URL(cspReportPath, request.url).href}"`,
    );
    // HTML embeds a request-specific nonce.
    if (!request.nextUrl.pathname.startsWith("/api/")) {
      response.headers.set("Cache-Control", "private, no-store");
    }
    return response;
  },
  { signInUrl: "/", signUpUrl: "/" },
);

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
