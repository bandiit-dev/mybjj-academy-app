import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const docs = new URL("../docs/", import.meta.url);
const repository = fileURLToPath(new URL("../", import.meta.url));
const commit = execFileSync("git", ["rev-parse", "HEAD"], {
  cwd: repository,
  encoding: "utf8",
}).trim();

const localDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Sao_Paulo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
}).format(new Date());
const date = process.argv[2] ?? localDate;
const dateValue = new Date(`${date}T00:00:00.000Z`);
if (
  !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
  !Number.isFinite(dateValue.getTime()) ||
  dateValue.toISOString().slice(0, 10) !== date ||
  process.argv.length > 3
) {
  throw new Error("Usage: pnpm docs:context [YYYY-MM-DD]");
}

// Select context a reader can use without opening the repository.
// Keep full schemas, platform runbooks, and route-level details in their source documents.
const sources = {
  "PROJECT_CONTEXT.md": [
    "Product and audience",
    "Business model and roles",
    "Core journeys",
    "Current state and limitations",
    "Terminology",
  ],
  "ARCHITECTURE.md": [
    "System overview",
    "Frontend boundaries",
    "Authentication and data flow",
    "Data and integration boundaries",
    "Security and operational boundaries",
  ],
  "FEATURES.md": ["Product coverage"],
  "DESIGN_SYSTEM.md": [
    "Visual foundations",
    "Components and interaction",
    "Responsive and accessibility behavior",
  ],
  "APPLICATION_VIEWS.md": ["Navigation and access", "Landing", "Web portal", "Native iOS and Android"],
  "DATA_MODEL.md": [
    "Relationships and tenant boundaries",
    "Entity purposes and lifecycle",
    "Enumerations and shapes",
  ],
  "BUSINESS_RULES.md": [
    "Identity and academy access",
    "Academy subscription",
    "Tuition, payments and reminders",
    "Classes and attendance",
    "Graduation",
    "Photos and privacy",
  ],
  "ROADMAP.md": [
    "Current direction",
    "Short-term priorities",
    "Medium-term priorities",
    "Long-term opportunities",
    "Technical debt and verification backlog",
  ],
};

const relativeLink = /\[([^\]\n]+)\]\((?![a-z]+:|\/\/)[^)\n]+\)/gi;

function exportSource(filename, headings) {
  const source = readFileSync(new URL(filename, docs), "utf8").replace(/\r\n/g, "\n");
  const [intro, ...sections] = source.split(/^## /m);
  const title = intro.match(/^# (.+)$/m)?.[1];
  if (!title) throw new Error(`Missing title in ${filename}`);

  const selected = headings.map((heading) => {
    const match = sections.find((section) => section.startsWith(`${heading}\n`));
    if (!match) throw new Error(`Missing "${heading}" section in ${filename}`);
    return `### ${match.trim()}`;
  });
  return `## ${title}\n\n${selected.join("\n\n")}`
    .replace(/^\[[^\n]+\]\([^\n]+\)(?: · \[[^\n]+\]\([^\n]+\))*\.?\n?/gm, "")
    .replace(relativeLink, "$1")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const output = [
  "# My BJJ Academy AI context",
  `Generated **${date}**, workspace HEAD \`${commit}\`.`,
  "Generated from the repository documentation. The source documents distinguish inspected implementation from recommendations and provider settings that require verification. Coverage labels describe the analyzed source code. This export contains no runtime configuration values or customer records.",
  ...Object.entries(sources).map(([filename, headings]) => exportSource(filename, headings)),
].join("\n\n");

writeFileSync(new URL("AI_CONTEXT.md", docs), `${output}\n`);
