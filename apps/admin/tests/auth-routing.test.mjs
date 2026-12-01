import assert from "node:assert/strict";
import { test } from "node:test";

// Start the admin app on port 3010, or set AUTH_TEST_BASE_URL to another local URL.
const base = new URL(process.env.AUTH_TEST_BASE_URL || "http://localhost:3010");
if (!["localhost", "127.0.0.1", "[::1]"].includes(base.hostname)) {
  throw new Error(
    "Authentication routing tests must target a local application server.",
  );
}

test("the root route is public and serves the portal instead of hosted authentication", async () => {
  const response = await fetch(new URL("/", base), { redirect: "manual" });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("location"), null);
  assert.equal(response.headers.get("x-robots-tag"), "noindex");
  assert.match(
    await response.text(),
    /Portal administrativo \| My BJJ Academy/,
  );
});

for (const path of [
  "/assinatura",
  "/aluno",
  "/aluno/aulas",
  "/aluno/perfil",
  "/alunos",
  "/aulas/example-class",
  "/academia",
  "/onboarding",
  "/professores",
  "/professores/example-teacher",
  "/professores/meu-historico",
  "/privacidade",
  "/sign-in",
  "/sign-up",
]) {
  test(`signed-out request to ${path} returns to the application root`, async () => {
    const response = await fetch(new URL(path, base), { redirect: "manual" });
    assert.ok([302, 303, 307, 308].includes(response.status));
    const target = new URL(response.headers.get("location"), base);
    assert.equal(target.origin, base.origin);
    assert.equal(target.pathname, "/");
  });
}

test("legacy invitation URLs preserve ticket parameters when redirected to the root", async () => {
  const response = await fetch(
    new URL(
      "/sign-in/factor-one?__clerk_ticket=regression-ticket&__clerk_status=sign_up",
      base,
    ),
    { redirect: "manual" },
  );
  assert.equal(response.status, 307);
  const target = new URL(response.headers.get("location"), base);
  assert.equal(target.origin, base.origin);
  assert.equal(target.pathname, "/");
  assert.equal(target.searchParams.get("__clerk_ticket"), "regression-ticket");
  assert.equal(target.searchParams.get("__clerk_status"), "sign_up");
});

test("a signed-out checkout link keeps the plan through the login redirect", async () => {
  const response = await fetch(new URL("/assinatura?plano=trial", base), {
    redirect: "manual",
  });
  assert.ok([302, 303, 307, 308].includes(response.status));
  const target = new URL(response.headers.get("location"), base);
  assert.equal(target.origin, base.origin);
  assert.equal(target.pathname, "/");
  assert.equal(target.searchParams.get("plano"), "trial");
});

test("a signed-out student photo request receives no image or cacheable response", async () => {
  const response = await fetch(
    new URL("/api/student-photos/example-student", base),
    {
      redirect: "manual",
    },
  );
  assert.equal(response.status, 401);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(
    response.headers.get("cross-origin-resource-policy"),
    "same-origin",
  );
  assert.equal(await response.text(), "");
});

test("the admin portal enforces a fresh nonce and announces its local CSP receiver", async () => {
  const responses = await Promise.all([fetch(base), fetch(base)]);
  const policies = responses.map((response) =>
    response.headers.get("content-security-policy"),
  );
  const nonces = policies.map(
    (policy) => policy?.match(/'nonce-([^']+)'/)?.[1],
  );
  assert.ok(nonces.every(Boolean));
  assert.notEqual(nonces[0], nonces[1]);
  assert.match(policies[0], /script-src [^;]+/);
  assert.doesNotMatch(
    policies[0].match(/script-src [^;]+/)[0],
    /unsafe-inline/,
  );
  assert.match(
    responses[0].headers.get("reporting-endpoints"),
    /\/api\/security\/csp-report/,
  );
  const html = await responses[0].text();
  const inlineScripts = [...html.matchAll(/<script\b([^>]*)>/g)].filter(
    ([, attributes]) => !/\bsrc=/.test(attributes),
  );
  assert.ok(inlineScripts.length > 0);
  assert.ok(
    inlineScripts.every(([, attributes]) =>
      attributes.includes(`nonce="${nonces[0]}"`),
    ),
  );
});

test("the public CSP receiver accepts browser reports and limits the request body", async () => {
  const url = new URL("/api/security/csp-report", base);
  const headers = { "content-type": "application/csp-report" };
  const normal = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({
      "csp-report": { "effective-directive": "script-src-elem" },
    }),
  });
  assert.equal(normal.status, 204);
  const tooLarge = await fetch(url, {
    method: "POST",
    headers,
    body: " ".repeat(16_385),
  });
  assert.equal(tooLarge.status, 413);
});
