import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmodSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const backend = fileURLToPath(new URL("../", import.meta.url));
const environment = process.argv[2] === "--prod" ? "prod" : "dev";
const instance = process.argv[3] ?? "primary";
if (!['--dev', '--prod'].includes(process.argv[2]) || !/^[a-z0-9-]{1,20}$/.test(instance)) {
  throw new Error("Usage: node scripts/seed-app-review.mjs --dev|--prod [dataset-name]");
}
const dir = join(homedir(), "Library", "Application Support", "My BJJ Academy", "App Store Review");
mkdirSync(dir, { recursive: true, mode: 0o700 });
const file = join(dir, `accounts-${environment}-${instance}.json`);
let accounts;
try {
  accounts = JSON.parse(readFileSync(file, "utf8"));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
  accounts = {};
}

function convex(...args) {
  const env = { ...process.env };
  delete env.CONVEX_DEPLOY_KEY;
  delete env.CONVEX_SELF_HOSTED_URL;
  delete env.CONVEX_SELF_HOSTED_ADMIN_KEY;
  const command = spawnSync("pnpm", ["exec", "convex", ...args, ...(environment === "prod" ? ["--prod"] : [])], {
    cwd: backend, env, encoding: "utf8", timeout: 60_000,
  });
  if (command.error || command.status !== 0) throw new Error(`Convex ${args[0]} failed. Verify access and the deployed appReview module.`);
  return command.stdout.trim();
}

const secret = convex("env", "get", "CLERK_SECRET_KEY");
if (!secret.startsWith(environment === "prod" ? "sk_live_" : "sk_test_")) throw new Error("The Clerk key does not match the requested environment.");

async function clerk(path, method, body) {
  const response = await fetch(`https://api.clerk.com/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(15_000),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`Clerk ${method} returned ${response.status} (${data.errors?.map(error => error.code).join(", ") || "unknown"}).`);
  return data;
}

function save() {
  writeFileSync(file, `${JSON.stringify(accounts, null, 2)}\n`, { mode: 0o600 });
  chmodSync(file, 0o600);
}

const payload = { environment, instance };
for (const [role, firstName] of Object.entries({ admin: "Paulo", teacher: "Renata", student: "Caio", guardian: "Mariana", deletion: "Exclusão" })) {
  const local = `ios-review-${instance}-${role}`;
  const email = environment === "prod" ? `contato+${local}@mybjjacademy.com.br` : `${local}+clerk_test@example.com`;
  const key = `${environment}/${instance}/${role}`;
  const users = await clerk(`/users?${new URLSearchParams({ email_address: email })}`, "GET");
  let user = users[0];
  if (user && user.private_metadata?.mybjjAppReviewSeed !== key) throw new Error(`The ${role} email belongs to an account outside this dataset.`);
  accounts[role] ??= { email, password: `Review9-${randomBytes(20).toString("base64url")}!` };
  save();
  const password = accounts[role].password;
  if (!user) {
    user = await clerk("/users", "POST", {
      email_address: [email], first_name: firstName, last_name: "Demo", password,
      private_metadata: { mybjjAppReviewSeed: key },
      ...(environment === "prod" ? { app_review_account: true } : {}),
    });
  } else if (environment === "prod" && user.app_review_account !== true) {
    user = await clerk(`/users/${user.id}`, "PATCH", { app_review_account: true });
  }
  const verification = await clerk(`/users/${user.id}/verify_password`, "POST", { password });
  if (!verification.verified) throw new Error(`Password verification failed for ${role}.`);
  if (environment === "prod" && !user.app_review_account) throw new Error(`App Review sign-in was not enabled for ${role}.`);
  accounts[role].id = user.id;
  payload[role] = { id: user.id, email };
  save();
}
if (process.env.MYBJJ_REVIEW_ACCOUNTS_ONLY !== "1") {
  const dataset = convex("run", "appReview:seed", JSON.stringify(payload));
  console.log(dataset);
}
console.log(`Five verified ${environment} App Store Review accounts stored in ${file}`);
