const enforcedPolicy = [
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'none'",
];
const isDevelopment = process.env.NODE_ENV === "development";
const previewToolbar = process.env.VERCEL_ENV === "preview";
const toolbarOrigin = previewToolbar ? "https://vercel.live" : "";
const cloudflareChallenge = "https://challenges.cloudflare.com";
const clerkProtection = "https://*.protect.clerk.com";

function originOf(value?: string) {
  if (!value) return "";
  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.origin
      : "";
  } catch {
    return "";
  }
}

function clerkOrigin() {
  // Clerk encodes the Frontend API hostname with a trailing $ in its publishable key.
  const encoded = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.match(
    /^pk_(?:test|live)_(.+)$/,
  )?.[1];
  if (!encoded) return "";
  let host: string;
  try {
    host = atob(encoded.replace(/-/g, "+").replace(/_/g, "/"));
  } catch {
    return "";
  }
  return /^[a-z0-9.-]+\$$/i.test(host)
    ? originOf(`https://${host.slice(0, -1)}`)
    : "";
}

const clerkApi = clerkOrigin();
const convexHttp = originOf(process.env.NEXT_PUBLIC_CONVEX_URL);
const convexWebSocket = convexHttp.replace(/^http/, "ws");

function directive(name: string, ...sources: string[]) {
  return [name, ...sources.filter(Boolean)].join(" ");
}

export const cspReportPath = "/api/security/csp-report";

export function portalContentSecurityPolicy(nonce: string) {
  return [
    ...enforcedPolicy,
    "default-src 'self'",
    directive(
      "script-src",
      "'self'",
      `'nonce-${nonce}'`,
      isDevelopment ? "'unsafe-eval'" : "",
      clerkApi,
      originOf(process.env.NEXT_PUBLIC_CLERK_JS_URL),
      cloudflareChallenge,
      clerkProtection,
      toolbarOrigin,
    ),
    "script-src-attr 'none'",
    directive("style-src", "'self'", "'unsafe-inline'", toolbarOrigin),
    directive(
      "connect-src",
      "'self'",
      convexHttp,
      convexWebSocket,
      clerkApi,
      "https://clerk-telemetry.com",
      "https://*.clerk-telemetry.com",
      "https://img.clerk.com",
      cloudflareChallenge,
      `${clerkProtection}:*`,
      isDevelopment ? "ws: wss:" : "",
      toolbarOrigin,
      previewToolbar ? "wss://ws-us3.pusher.com" : "",
    ),
    "img-src 'self' data: blob: https:",
    directive(
      "font-src",
      "'self'",
      toolbarOrigin,
      previewToolbar ? "https://assets.vercel.com" : "",
    ),
    directive(
      "frame-src",
      "'self'",
      clerkApi,
      cloudflareChallenge,
      clerkProtection,
      toolbarOrigin,
    ),
    "worker-src 'self' blob:",
    directive("form-action", "'self'", clerkApi, "https://checkout.stripe.com"),
    `report-uri ${cspReportPath}`,
    "report-to csp",
  ].join("; ");
}
