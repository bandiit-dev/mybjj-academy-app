import { readBodyWithinLimit } from "@mybjj/backend/convex/lib/requestBody";

const allowedDirectives = new Set([
  "base-uri",
  "connect-src",
  "default-src",
  "font-src",
  "form-action",
  "frame-ancestors",
  "frame-src",
  "img-src",
  "object-src",
  "script-src",
  "script-src-attr",
  "script-src-elem",
  "style-src",
  "style-src-attr",
  "style-src-elem",
  "worker-src",
]);

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return new Response(null, { status: 403 });
  }
  const contentType = request.headers.get("content-type")?.split(";")[0];
  if (
    contentType !== "application/csp-report" &&
    contentType !== "application/reports+json"
  ) {
    return new Response(null, { status: 415 });
  }

  const directives = new Set<string>();
  try {
    const bytes = await readBodyWithinLimit(request, 16_384);
    if (!bytes) return new Response(null, { status: 413 });
    const report = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes),
    );
    const add = (value: unknown) => {
      if (typeof value === "string" && allowedDirectives.has(value))
        directives.add(value);
    };
    if (Array.isArray(report)) {
      for (const item of report.slice(0, 20)) {
        if (item?.type === "csp-violation") add(item.body?.effectiveDirective);
      }
    } else {
      add(report?.["csp-report"]?.["effective-directive"]);
    }
  } catch {
    return new Response(null, { status: 400 });
  }

  // Sample the public endpoint to limit log volume. Never log URLs, snippets, or policy text.
  if (directives.size && Math.random() < 0.1) {
    console.warn("security.csp_violation", { directives: [...directives] });
  }
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}
