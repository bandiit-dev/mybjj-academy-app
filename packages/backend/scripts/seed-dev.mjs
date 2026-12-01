import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";

const backend = fileURLToPath(new URL("../", import.meta.url));
const credentialsFile = new URL("../.env.seed.local", import.meta.url);

function readEnv(file) {
  try {
    return parseEnv(readFileSync(new URL(file, import.meta.url), "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return {};
    throw error;
  }
}

const convex = readEnv("../.env.local");
const admin = {
  ...readEnv("../../../apps/admin/.env"),
  ...readEnv("../../../apps/admin/.env.local"),
};

function convexCommand(deployment, ...args) {
  const env = { ...process.env, CONVEX_DEPLOYMENT: convex.CONVEX_DEPLOYMENT };
  delete env.CONVEX_DEPLOY_KEY;
  delete env.CONVEX_SELF_HOSTED_URL;
  delete env.CONVEX_SELF_HOSTED_ADMIN_KEY;
  const result = spawnSync(
    "pnpm",
    ["exec", "convex", ...args, "--deployment", deployment],
    {
      cwd: backend,
      env,
      encoding: "utf8",
    },
  );
  if (result.error) throw result.error;
  if (result.status !== 0)
    throw new Error(result.stderr.trim() || "O comando Convex falhou.");
  return result.stdout.trim();
}

async function clerkRequest(path, options = {}) {
  const response = await fetch(`https://api.clerk.com/v1${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${admin.CLERK_SECRET_KEY}`,
      "Content-Type": "application/json",
    },
    signal: AbortSignal.timeout(15_000),
  });
  const result = await response.json();
  if (!response.ok) {
    const codes = result.errors?.map((error) => error.code).join(", ");
    throw new Error(
      `Clerk devolveu ${response.status}${codes ? ` (${codes})` : ""}.`,
    );
  }
  return result;
}

async function prepareAccount(
  role,
  firstName,
  lastName,
  password,
  resetPassword,
) {
  const email = `tatame-${role}+clerk_test@example.com`;
  const accounts = await clerkRequest(
    `/users?${new URLSearchParams({ email_address: email })}`,
  );
  const account = accounts[0];
  if (account && account.private_metadata?.mybjjSeedRole !== role) {
    throw new Error(
      `O e-mail ${email} já pertence a uma conta fora deste seed.`,
    );
  }

  if (!account) {
    const created = await clerkRequest("/users", {
      method: "POST",
      body: JSON.stringify({
        email_address: [email],
        first_name: firstName,
        last_name: lastName,
        password,
        private_metadata: { mybjjSeedRole: role },
      }),
    });
    return verifyAccountPassword(created.id, email, password);
  } else if (resetPassword) {
    await clerkRequest(`/users/${account.id}`, {
      method: "PATCH",
      body: JSON.stringify({ password, sign_out_of_other_sessions: false }),
    });
  }
  return verifyAccountPassword(account.id, email, password);
}

async function verifyAccountPassword(id, email, password) {
  const result = await clerkRequest(`/users/${id}/verify_password`, {
    method: "POST",
    body: JSON.stringify({ password }),
  });
  if (!result.verified) {
    throw new Error(`A senha de teste não foi confirmada para ${email}.`);
  }
  return { id, email };
}

async function main() {
  const match = /^dev:([\w-]+)$/.exec(convex.CONVEX_DEPLOYMENT ?? "");
  if (
    !match ||
    !convex.CONVEX_URL ||
    admin.NEXT_PUBLIC_CONVEX_URL !== convex.CONVEX_URL
  ) {
    throw new Error(
      "Configure o frontend e o backend para o mesmo deployment Convex de desenvolvimento.",
    );
  }
  const deployment = match[1];
  if (
    !admin.CLERK_SECRET_KEY?.startsWith("sk_test_") ||
    !admin.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith("pk_test_")
  ) {
    throw new Error("O seed requer uma instância Clerk de desenvolvimento.");
  }
  const frontendHost = Buffer.from(
    admin.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.slice(8),
    "base64",
  )
    .toString("utf8")
    .replace(/\$$/, "");
  if (
    convex.CLERK_ISSUER_URL &&
    new URL(convex.CLERK_ISSUER_URL).hostname !== frontendHost
  ) {
    throw new Error(
      "O Clerk configurado no frontend e o emissor do Convex são diferentes.",
    );
  }

  const secret = convexCommand(deployment, "env", "get", "SEED_SECRET");
  if (!secret)
    throw new Error("Configure SEED_SECRET no Convex de desenvolvimento.");

  const savedPassword = readEnv("../.env.seed.local").SEED_ACCOUNT_PASSWORD;
  const resetPassword =
    process.argv.includes("--reset-password") || !savedPassword;
  const password = resetPassword
    ? `Demo9-${randomBytes(18).toString("base64url")}!`
    : savedPassword;
  const accounts = {
    admin: await prepareAccount(
      "admin",
      "Paulo",
      "Demo",
      password,
      resetPassword,
    ),
    guardian: await prepareAccount(
      "responsavel",
      "Mariana",
      "Ribeiro",
      password,
      resetPassword,
    ),
    student: await prepareAccount(
      "aluno",
      "Caio",
      "Martins",
      password,
      resetPassword,
    ),
  };
  writeFileSync(
    credentialsFile,
    [
      `SEED_ADMIN_EMAIL=${accounts.admin.email}`,
      `SEED_GUARDIAN_EMAIL=${accounts.guardian.email}`,
      `SEED_STUDENT_EMAIL=${accounts.student.email}`,
      `SEED_ACCOUNT_PASSWORD=${password}`,
      "",
    ].join("\n"),
    { mode: 0o600 },
  );

  const output = convexCommand(
    deployment,
    "run",
    "--push",
    "seeds:seedDevelopmentData",
    JSON.stringify({ secret, developmentUrl: convex.CONVEX_URL, ...accounts }),
  );
  console.log(output);
  console.log(
    "Credenciais de desenvolvimento em packages/backend/.env.seed.local",
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
