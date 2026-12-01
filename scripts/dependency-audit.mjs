import { spawnSync } from "node:child_process";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const severityOrder = ["critical", "high", "moderate", "low", "info"];
const output = resolve(process.argv[2] ?? "build/dependency-audit");
const audit = spawnSync("pnpm", ["audit", "--prod", "--json"], {
  encoding: "utf8",
  maxBuffer: 256 * 1024 * 1024,
  timeout: 240_000,
});

function readAudit() {
  if (audit.error) throw audit.error;
  if (audit.status !== 0 && audit.status !== 1) {
    throw new Error(`pnpm audit terminou com código ${audit.status}.`);
  }
  const report = JSON.parse(audit.stdout);
  if (
    !report.metadata?.vulnerabilities ||
    !report.advisories ||
    typeof report.advisories !== "object" ||
    Array.isArray(report.advisories)
  ) {
    throw new Error("O registro npm não retornou um relatório válido.");
  }
  if (audit.status === 1 && Object.keys(report.advisories).length === 0) {
    throw new Error("O pnpm sinalizou falha sem fornecer avisos.");
  }
  return report;
}

function inventory(advisories) {
  const groups = new Map();
  for (const advisory of Object.values(advisories)) {
    const id = advisory.github_advisory_id || String(advisory.id);
    const key = JSON.stringify([id, advisory.module_name]);
    if (!groups.has(key)) {
      groups.set(key, {
        severity: advisory.severity,
        id,
        package: advisory.module_name,
        patched: new Set(),
        references: new Set(),
        versions: new Map(),
      });
    }
    const group = groups.get(key);
    if (advisory.patched_versions) group.patched.add(advisory.patched_versions);
    if (advisory.url) group.references.add(advisory.url);

    for (const finding of advisory.findings) {
      if (!group.versions.has(finding.version))
        group.versions.set(finding.version, new Set());
      const workspaces = group.versions.get(finding.version);
      for (const path of finding.paths) {
        workspaces.add(path.includes(" > ") ? path.split(" > ", 1)[0] : ".");
      }
    }
  }
  return [...groups.values()]
    .sort(
      (a, b) =>
        severityOrder.indexOf(a.severity) - severityOrder.indexOf(b.severity) ||
        a.id.localeCompare(b.id) ||
        a.package.localeCompare(b.package),
    )
    .map(({ patched, references, versions, ...group }) => ({
      ...group,
      patched: [...patched].sort(),
      references: [...references].sort(),
      versions: Object.fromEntries(
        [...versions.keys()]
          .sort()
          .map((version) => [version, [...versions.get(version)].sort()]),
      ),
    }));
}

function csvCell(value) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

try {
  const report = readAudit();
  const rows = inventory(report.advisories);
  const counts = Object.fromEntries(
    severityOrder.map((severity) => [
      severity,
      new Set(
        rows.filter((row) => row.severity === severity).map((row) => row.id),
      ).size,
    ]),
  );
  const header = [
    "Severidade",
    "Identificador",
    "Pacote",
    "Versões encontradas",
    "Versões corrigidas",
    "Workspaces",
    "Referência",
  ];
  const records = rows.map((row) => [
    row.severity,
    row.id,
    row.package,
    Object.keys(row.versions).join(", "),
    row.patched.join(", "),
    [...new Set(Object.values(row.versions).flat())].sort().join(", "),
    row.references.join(", "),
  ]);

  mkdirSync(output, { recursive: true });
  writeFileSync(
    join(output, "dependencias.csv"),
    "\uFEFF" +
      [header, ...records]
        .map((row) => row.map(csvCell).join(";"))
        .join("\r\n") +
      "\r\n",
  );
  writeFileSync(
    join(output, "dependencias.json"),
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        scope: "production",
        advisoryCount: new Set(rows.map((row) => row.id)).size,
        counts,
        advisories: rows,
      },
      null,
      2,
    ) + "\n",
  );

  const summary = [
    "## Auditoria de dependências de produção",
    "",
    ...severityOrder.map((severity) => `- ${severity}: ${counts[severity]}`),
    "",
  ].join("\n");
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
  if (
    process.env.GITHUB_ACTIONS === "true" &&
    (counts.critical || counts.high)
  ) {
    console.log(
      `::warning::Dependências com avisos críticos (${counts.critical}) ou altos (${counts.high}). Consulte o inventário.`,
    );
  }
} catch (error) {
  console.error("Falha ao gerar o inventário de dependências.", error.message);
  process.exitCode = 1;
}
