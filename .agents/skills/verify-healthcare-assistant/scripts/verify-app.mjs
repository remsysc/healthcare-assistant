#!/usr/bin/env node

import { execFileSync, spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  openSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import net from "node:net";
import path from "node:path";

const REPO_ROOT = process.cwd();
const DEFAULT_PORT = 3101;
const DEFAULT_PG_PORT = 5501;
const DEFAULT_SMTP_PORT = 1125;
const DEFAULT_MAILPIT_PORT = 8125;
const CLI_INVOCATION = "node .agents/skills/verify-healthcare-assistant/scripts/verify-app.mjs";

const TOP_LEVEL_HELP = [
  "Usage: verify-app.mjs <command> [options]",
  "",
  "Commands:",
  "  launch    Start isolated podman-compose (postgres + mailpit) and Next.js server",
  "  doctor    Verify running Next.js, PostgreSQL, Mailpit, and seeded users",
  "  request   Send HTTP request with isolated per-actor cookie jar",
  "  sql       Run read-only SQL query against the isolated PostgreSQL instance",
  "  mailpit   Inspect captured SMTP messages in the isolated Mailpit UI",
  "  cleanup   Stop Next.js, tear down podman-compose, and remove scratch state",
  "",
  `Run "${CLI_INVOCATION} <command> --help" for options and examples.`,
].join("\n");

const COMMAND_HELP = {
  launch: [
    `Usage: ${CLI_INVOCATION} launch [options]`,
    "",
    "Options:",
    "  --run-id <id>         Unique run identifier (default: run-<timestamp>)",
    `  --port <port>         Next.js HTTP port (default: ${DEFAULT_PORT})`,
    `  --pg-port <port>      PostgreSQL port (default: ${DEFAULT_PG_PORT})`,
    `  --smtp-port <port>    Mailpit SMTP port (default: ${DEFAULT_SMTP_PORT})`,
    `  --mailpit-port <port> Mailpit HTTP UI port (default: ${DEFAULT_MAILPIT_PORT})`,
    "  --evidence-dir <dir>  Output directory for --save artifacts (default: /tmp/hc-verify-evidence/<run-id>)",
    "  --skip-build          Reuse existing .next/BUILD_ID instead of running npm run build",
    "  --dry-run             Validate ports and scratch path without starting containers or Next.js",
    "  --help, -h            Show this help message",
    "",
    "Examples:",
    `  ${CLI_INVOCATION} launch --run-id verify-1`,
    `  ${CLI_INVOCATION} launch --run-id verify-1 --port 3101 --pg-port 5501 --skip-build`,
    `  ${CLI_INVOCATION} launch --run-id verify-1 --dry-run`,
  ].join("\n"),
  doctor: [
    `Usage: ${CLI_INVOCATION} doctor --run-id <id>`,
    "",
    "Options:",
    "  --run-id <id>  Required run identifier created by launch",
    "  --help, -h     Show this help message",
    "",
    "Examples:",
    `  ${CLI_INVOCATION} doctor --run-id verify-1`,
  ].join("\n"),
  request: [
    `Usage: ${CLI_INVOCATION} request --run-id <id> --path <url-path> [options]`,
    "",
    "Options:",
    "  --run-id <id>          Required run identifier",
    "  --path <path>          Required request path (e.g. /api/v1/health or /citizen)",
    "  --method <verb>        HTTP method (default: GET)",
    "  --actor <name>         Cookie jar actor name for isolated session persistence",
    "  --header <Key: Value>  Extra request header (repeatable)",
    "  --body <json|->        JSON request body string, or '-' to read from stdin",
    "  --save <relpath>       Save structured proof JSON under evidenceDir",
    "  --help, -h             Show this help message",
    "",
    "Examples:",
    `  ${CLI_INVOCATION} request --run-id verify-1 --method GET --path /api/v1/health`,
    `  ${CLI_INVOCATION} request --run-id verify-1 --actor citizen --method POST --path /api/v1/auth/login --body '{"email":"citizen@barangay-health.local","password":"HealthCare123!"}'`,
    `  echo '{"email":"a@b.com","password":"Password123!","fullName":"Ana"}' | ${CLI_INVOCATION} request --run-id verify-1 --method POST --path /api/v1/auth/register --body -`,
  ].join("\n"),
  sql: [
    `Usage: ${CLI_INVOCATION} sql --run-id <id> --query <sql|-> [options]`,
    "",
    "Options:",
    "  --run-id <id>    Required run identifier",
    "  --query <sql|->  SQL query string, or '-' to read from stdin",
    "  --save <relpath> Save structured query result JSON under evidenceDir",
    "  --help, -h       Show this help message",
    "",
    "Examples:",
    `  ${CLI_INVOCATION} sql --run-id verify-1 --query 'SELECT COUNT(*) FROM "User";'`,
    `  echo 'SELECT action FROM "AuditLog" ORDER BY "createdAt" DESC LIMIT 5;' | ${CLI_INVOCATION} sql --run-id verify-1 --query -`,
  ].join("\n"),
  mailpit: [
    `Usage: ${CLI_INVOCATION} mailpit --run-id <id> [options]`,
    "",
    "Options:",
    "  --run-id <id>    Required run identifier",
    "  --save <relpath> Save Mailpit messages JSON under evidenceDir",
    "  --help, -h       Show this help message",
    "",
    "Examples:",
    `  ${CLI_INVOCATION} mailpit --run-id verify-1 --save reminders/mailpit.json`,
  ].join("\n"),
  cleanup: [
    `Usage: ${CLI_INVOCATION} cleanup --run-id <id> [options]`,
    "",
    "Options:",
    "  --run-id <id>  Required run identifier",
    "  --dry-run      Report what would be stopped and removed without mutating anything",
    "  --help, -h     Show this help message",
    "",
    "Examples:",
    `  ${CLI_INVOCATION} cleanup --run-id verify-1 --dry-run`,
    `  ${CLI_INVOCATION} cleanup --run-id verify-1`,
  ].join("\n"),
};

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const flags = { header: [] };
  for (let i = 0; i < rest.length; i += 1) {
    const token = rest[i];
    if (token === "-h" || token === "--help") {
      flags.help = true;
      continue;
    }
    if (!token || !token.startsWith("--")) {
      throw new Error(`Unexpected argument: ${token ?? ""}`);
    }
    const key = token.slice(2);
    const next = rest[i + 1];
    if (next === undefined || (next.startsWith("--") && next !== "--")) {
      flags[key] = true;
    } else if (key === "header") {
      flags.header.push(next);
      i += 1;
    } else {
      flags[key] = next;
      i += 1;
    }
  }
  return { command, flags };
}

function getScratchDir(runId) {
  return path.join("/tmp", `hc-verify-${runId}`);
}

function getStatePath(runId) {
  return path.join(getScratchDir(runId), "state.json");
}

function readState(runId) {
  const statePath = getStatePath(runId);
  if (!existsSync(statePath)) {
    throw new Error(
      `No verification state found at ${statePath}.\nExample: ${CLI_INVOCATION} launch --run-id ${runId}`
    );
  }
  return JSON.parse(readFileSync(statePath, "utf8"));
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) {
    return false;
  }
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function isPortListening(port) {
  return new Promise((resolve) => {
    const socket = net.createConnection({ host: "127.0.0.1", port });
    const done = (result) => {
      socket.removeAllListeners();
      socket.destroy();
      resolve(result);
    };
    socket.setTimeout(300);
    socket.once("connect", () => done(true));
    socket.once("timeout", () => done(false));
    socket.once("error", () => done(false));
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(predicate, timeoutMs, intervalMs, label) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await predicate()) {
      return;
    }
    await sleep(intervalMs);
  }
  throw new Error(`Timed out waiting for ${label}`);
}

function runSync(cmd, args, envOverrides = {}) {
  return execFileSync(cmd, args, {
    cwd: REPO_ROOT,
    env: { ...process.env, ...envOverrides },
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}

function ensureParentDir(filePath) {
  mkdirSync(path.dirname(filePath), { recursive: true });
}

function saveEvidence(evidenceDir, relPath, payload) {
  const resolvedBase = path.resolve(evidenceDir);
  const resolvedTarget = path.resolve(resolvedBase, relPath);
  if (!resolvedTarget.startsWith(`${resolvedBase}${path.sep}`)) {
    throw new Error(`Evidence path escapes evidenceDir: ${relPath}`);
  }
  ensureParentDir(resolvedTarget);
  writeFileSync(resolvedTarget, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  return resolvedTarget;
}

async function stopPid(pid) {
  if (!isPidAlive(pid)) {
    return;
  }
  try {
    process.kill(pid, "SIGTERM");
  } catch {
    return;
  }
  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    if (!isPidAlive(pid)) {
      return;
    }
    await sleep(150);
  }
  if (isPidAlive(pid)) {
    try {
      process.kill(pid, "SIGKILL");
    } catch {
      return;
    }
  }
}

function buildComposeYaml(pgPort, smtpPort, mailpitPort) {
  return [
    "services:",
    "  postgres:",
    "    image: docker.io/library/postgres:16-alpine",
    "    environment:",
    "      POSTGRES_DB: healthcare_assistant",
    "      POSTGRES_USER: postgres",
    "      POSTGRES_PASSWORD: postgres",
    "    ports:",
    `      - "127.0.0.1:${pgPort}:5432"`,
    "    volumes:",
    "      - postgres_data:/var/lib/postgresql/data",
    "",
    "  mailpit:",
    "    image: docker.io/axllent/mailpit:latest",
    "    ports:",
    `      - "127.0.0.1:${smtpPort}:1025"`,
    `      - "127.0.0.1:${mailpitPort}:8025"`,
    "",
    "volumes:",
    "  postgres_data:",
    "",
  ].join("\n");
}

function runPsql(pgPort, query) {
  return runSync(
    "psql",
    [
      "-h",
      "127.0.0.1",
      "-p",
      String(pgPort),
      "-U",
      "postgres",
      "-d",
      "healthcare_assistant",
      "-At",
      "-F",
      "|",
      "-c",
      query,
    ],
    { PGPASSWORD: "postgres" }
  ).trim();
}

async function cleanupRun(runId) {
  const scratchDir = getScratchDir(runId);
  const statePath = getStatePath(runId);
  let evidenceDir = path.join("/tmp", "hc-verify-evidence", runId);
  if (existsSync(statePath)) {
    const state = JSON.parse(readFileSync(statePath, "utf8"));
    evidenceDir = state.evidenceDir ?? evidenceDir;
    await stopPid(state.nextPid);
    if (state.composeFile && existsSync(state.composeFile)) {
      try {
        runSync("podman-compose", [
          "-p",
          state.composeProject,
          "-f",
          state.composeFile,
          "down",
          "-v",
          "--remove-orphans",
        ]);
      } catch {
        return {
          cleaned: true,
          runId,
          scratchDirRemoved: false,
          evidenceDir,
          evidencePreserved: existsSync(evidenceDir),
        };
      }
    }
  }
  if (existsSync(scratchDir)) {
    rmSync(scratchDir, { recursive: true, force: true });
  }
  return {
    cleaned: true,
    runId,
    scratchDirRemoved: !existsSync(scratchDir),
    evidenceDir,
    evidencePreserved: existsSync(evidenceDir),
  };
}

async function handleLaunch(flags) {
  const runId = typeof flags["run-id"] === "string" ? flags["run-id"] : `run-${Date.now()}`;
  const port = Number(flags.port ?? DEFAULT_PORT);
  const pgPort = Number(flags["pg-port"] ?? DEFAULT_PG_PORT);
  const smtpPort = Number(flags["smtp-port"] ?? DEFAULT_SMTP_PORT);
  const mailpitPort = Number(flags["mailpit-port"] ?? DEFAULT_MAILPIT_PORT);
  const skipBuild = Boolean(flags["skip-build"]);
  const dryRun = Boolean(flags["dry-run"]);
  const evidenceDir =
    typeof flags["evidence-dir"] === "string"
      ? path.resolve(flags["evidence-dir"])
      : path.join("/tmp", "hc-verify-evidence", runId);

  const scratchDir = getScratchDir(runId);
  if (existsSync(scratchDir)) {
    throw new Error(
      `Scratch directory ${scratchDir} already exists.\nExample: ${CLI_INVOCATION} cleanup --run-id ${runId}`
    );
  }

  for (const [label, candidatePort] of [
    ["HTTP", port],
    ["PostgreSQL", pgPort],
    ["SMTP", smtpPort],
    ["Mailpit UI", mailpitPort],
  ]) {
    if (await isPortListening(candidatePort)) {
      throw new Error(`${label} port ${candidatePort} is already in use. Refusing to drive an unowned instance.`);
    }
  }

  const buildIdPath = path.join(REPO_ROOT, ".next", "BUILD_ID");
  const composeProject = `hc-verify-${runId.toLowerCase().replace(/[^a-z0-9_-]/g, "-")}`;
  const wouldBuild = !skipBuild || !existsSync(buildIdPath);

  if (dryRun) {
    console.log(
      JSON.stringify(
        {
          dryRun: true,
          runId,
          port,
          pgPort,
          smtpPort,
          mailpitPort,
          composeProject,
          scratchDir,
          evidenceDir,
          wouldBuild,
        },
        null,
        2
      )
    );
    return;
  }

  if (wouldBuild) {
    runSync("npm", ["run", "build"]);
  }
  const buildId = readFileSync(buildIdPath, "utf8").trim();

  const cookiesDir = path.join(scratchDir, "cookies");
  const logsDir = path.join(scratchDir, "logs");
  const composeFile = path.join(scratchDir, "compose.yml");

  mkdirSync(cookiesDir, { recursive: true });
  mkdirSync(logsDir, { recursive: true });
  mkdirSync(evidenceDir, { recursive: true });
  writeFileSync(composeFile, buildComposeYaml(pgPort, smtpPort, mailpitPort), "utf8");

  const baseUrl = `http://127.0.0.1:${port}`;
  const mailpitUrl = `http://127.0.0.1:${mailpitPort}`;
  const databaseUrl = `postgresql://postgres:postgres@127.0.0.1:${pgPort}/healthcare_assistant?schema=public`;
  const appEnv = {
    DATABASE_URL: databaseUrl,
    APP_URL: baseUrl,
    PORT: String(port),
    SESSION_SECRET: "verify-session-secret-at-least-32-chars",
    INTERNAL_CRON_SECRET: "verify-internal-cron-secret-32chars",
    SMTP_HOST: "127.0.0.1",
    SMTP_PORT: String(smtpPort),
  };

  let nextPid = null;

  try {
    runSync("podman-compose", ["-p", composeProject, "-f", composeFile, "up", "-d"]);

    await waitFor(
      () => {
        try {
          runSync(
            "pg_isready",
            ["-h", "127.0.0.1", "-p", String(pgPort), "-U", "postgres"],
            { PGPASSWORD: "postgres" }
          );
          runPsql(pgPort, "SELECT 1;");
          return true;
        } catch {
          return false;
        }
      },
      30000,
      500,
      "PostgreSQL container readiness"
    );

    await waitFor(
      async () => {
        try {
          const res = await fetch(`${mailpitUrl}/api/v1/info`);
          return res.status === 200;
        } catch {
          return false;
        }
      },
      20000,
      300,
      "Mailpit readiness"
    );

    runSync("npx", ["prisma", "migrate", "deploy"], appEnv);
    runSync("npm", ["run", "db:seed"], appEnv);

    const nextLogFd = openSync(path.join(logsDir, "next.log"), "a");
    const nextChild = spawn(
      "npx",
      ["next", "start", "-H", "127.0.0.1", "-p", String(port)],
      {
        cwd: REPO_ROOT,
        env: { ...process.env, ...appEnv },
        detached: true,
        stdio: ["ignore", nextLogFd, nextLogFd],
      }
    );
    nextChild.unref();
    nextPid = nextChild.pid ?? null;

    await waitFor(
      async () => {
        try {
          const response = await fetch(`${baseUrl}/api/v1/health`);
          return response.status === 200;
        } catch {
          return false;
        }
      },
      15000,
      250,
      "Next.js health endpoint"
    );

    const seedCheck = runPsql(
      pgPort,
      'SELECT COUNT(*) FROM "User" WHERE status = \'ACTIVE\';'
    );

    if (Number(seedCheck) < 4) {
      throw new Error(`Expected 4 seeded active users, found ${seedCheck}`);
    }

    const state = {
      runId,
      port,
      pgPort,
      smtpPort,
      mailpitPort,
      baseUrl,
      mailpitUrl,
      composeProject,
      composeFile,
      scratchDir,
      evidenceDir,
      cookiesDir,
      logsDir,
      databaseUrl,
      internalCronSecret: appEnv.INTERNAL_CRON_SECRET,
      nextPid,
      buildId,
      startedAt: new Date().toISOString(),
    };
    writeFileSync(getStatePath(runId), `${JSON.stringify(state, null, 2)}\n`, "utf8");
    console.log(JSON.stringify(state, null, 2));
  } catch (error) {
    await stopPid(nextPid);
    try {
      runSync("podman-compose", [
        "-p",
        composeProject,
        "-f",
        composeFile,
        "down",
        "-v",
        "--remove-orphans",
      ]);
    } catch {
      rmSync(scratchDir, { recursive: true, force: true });
      throw error;
    }
    rmSync(scratchDir, { recursive: true, force: true });
    throw error;
  }
}

async function handleDoctor(flags) {
  const runId = typeof flags["run-id"] === "string" ? flags["run-id"] : "";
  if (!runId) {
    throw new Error(
      `--run-id is required.\nExample: ${CLI_INVOCATION} doctor --run-id verify-1`
    );
  }
  const state = readState(runId);

  const checks = {
    nextProcessAlive: isPidAlive(state.nextPid),
    pgReady: false,
    mailpitStatus: 0,
    healthStatus: 0,
    healthService: null,
    unauthMeStatus: 0,
    seededUserCount: 0,
    seededPatientCodePresent: false,
    seededPrescriptionPresent: false,
    seededResourceCount: 0,
  };

  if (!checks.nextProcessAlive) {
    console.error(JSON.stringify({ ok: false, checks }, null, 2));
    process.exit(1);
  }

  try {
    runSync(
      "pg_isready",
      ["-h", "127.0.0.1", "-p", String(state.pgPort), "-U", "postgres"],
      { PGPASSWORD: "postgres" }
    );
    checks.pgReady = true;
  } catch {
    checks.pgReady = false;
  }

  try {
    const mailpitRes = await fetch(`${state.mailpitUrl}/api/v1/info`);
    checks.mailpitStatus = mailpitRes.status;
  } catch {
    checks.mailpitStatus = 0;
  }

  const healthResponse = await fetch(`${state.baseUrl}/api/v1/health`);
  checks.healthStatus = healthResponse.status;
  if (healthResponse.ok) {
    const healthJson = await healthResponse.json();
    checks.healthService = healthJson.service ?? null;
  }

  const meResponse = await fetch(`${state.baseUrl}/api/v1/auth/me`);
  checks.unauthMeStatus = meResponse.status;

  if (checks.pgReady) {
    checks.seededUserCount = Number(
      runPsql(state.pgPort, 'SELECT COUNT(*) FROM "User" WHERE status = \'ACTIVE\';')
    );
    const patientExists = runPsql(
      state.pgPort,
      'SELECT COUNT(*) FROM "PatientProfile" WHERE "patientCode" = \'BHC-2026-0001\';'
    );
    checks.seededPatientCodePresent = Number(patientExists) === 1;
    const rxExists = runPsql(
      state.pgPort,
      'SELECT COUNT(*) FROM "Prescription" WHERE "referenceCode" = \'RX-2026-000001\';'
    );
    checks.seededPrescriptionPresent = Number(rxExists) === 1;
    checks.seededResourceCount = Number(
      runPsql(
        state.pgPort,
        'SELECT COUNT(*) FROM "EducationalResource" WHERE "isPublished" = true;'
      )
    );
  }

  const ok =
    checks.nextProcessAlive &&
    checks.pgReady &&
    checks.mailpitStatus === 200 &&
    checks.healthStatus === 200 &&
    checks.healthService === "healthcare-assistant" &&
    checks.unauthMeStatus === 401 &&
    checks.seededUserCount >= 4 &&
    checks.seededPatientCodePresent &&
    checks.seededPrescriptionPresent &&
    checks.seededResourceCount >= 3;

  console.log(
    JSON.stringify({ ok, runId, baseUrl: state.baseUrl, buildId: state.buildId, checks }, null, 2)
  );
  if (!ok) {
    process.exit(1);
  }
}

function getCookieFilePath(state, actor) {
  return path.join(state.cookiesDir, `${actor}.json`);
}

function loadActorCookies(state, actor) {
  const cookiePath = getCookieFilePath(state, actor);
  if (!existsSync(cookiePath)) {
    return {};
  }
  return JSON.parse(readFileSync(cookiePath, "utf8"));
}

function saveActorCookies(state, actor, cookieMap) {
  const cookiePath = getCookieFilePath(state, actor);
  ensureParentDir(cookiePath);
  writeFileSync(cookiePath, `${JSON.stringify(cookieMap, null, 2)}\n`, "utf8");
}

function updateCookieMap(cookieMap, setCookieHeaders) {
  for (const header of setCookieHeaders) {
    const firstPart = header.split(";")[0];
    if (!firstPart) {
      continue;
    }
    const eqIndex = firstPart.indexOf("=");
    if (eqIndex <= 0) {
      continue;
    }
    const name = firstPart.slice(0, eqIndex).trim();
    const value = firstPart.slice(eqIndex + 1).trim();
    if (!value || /Max-Age=0/i.test(header)) {
      delete cookieMap[name];
    } else {
      cookieMap[name] = value;
    }
  }
}

async function handleRequest(flags) {
  const runId = typeof flags["run-id"] === "string" ? flags["run-id"] : "";
  const method = typeof flags.method === "string" ? flags.method.toUpperCase() : "GET";
  const reqPath = typeof flags.path === "string" ? flags.path : "";
  const actor = typeof flags.actor === "string" ? flags.actor : null;
  let body = typeof flags.body === "string" ? flags.body : undefined;
  const savePath = typeof flags.save === "string" ? flags.save : null;

  if (!runId || !reqPath) {
    throw new Error(
      `--run-id and --path are required.\nExample: ${CLI_INVOCATION} request --run-id verify-1 --method GET --path /api/v1/health`
    );
  }

  if (body === "-") {
    body = readFileSync(0, "utf8").trim();
  }

  const state = readState(runId);
  const url = `${state.baseUrl}${reqPath.startsWith("/") ? reqPath : `/${reqPath}`}`;
  const headers = {};
  const cookieMap = actor ? loadActorCookies(state, actor) : {};
  const cookieEntries = Object.entries(cookieMap);
  if (cookieEntries.length > 0) {
    headers.cookie = cookieEntries.map(([k, v]) => `${k}=${v}`).join("; ");
  }
  if (body !== undefined) {
    headers["content-type"] = "application/json";
  }
  for (const rawHeader of flags.header ?? []) {
    const sep = rawHeader.indexOf(":");
    if (sep > 0) {
      headers[rawHeader.slice(0, sep).trim().toLowerCase()] = rawHeader
        .slice(sep + 1)
        .trim();
    }
  }

  const response = await fetch(url, {
    method,
    headers,
    body,
    redirect: "manual",
  });

  const setCookieHeaders = response.headers.getSetCookie();
  if (actor && setCookieHeaders.length > 0) {
    updateCookieMap(cookieMap, setCookieHeaders);
    saveActorCookies(state, actor, cookieMap);
  }

  const contentType = response.headers.get("content-type") ?? "";
  const isBinaryPdf = contentType.toLowerCase().includes("application/pdf");

  let parsedBody = null;
  let savedBinaryPath = null;

  if (isBinaryPdf) {
    const rawBytes = Buffer.from(await response.arrayBuffer());
    const isPdfMagic = rawBytes.subarray(0, 5).toString("utf8") === "%PDF-";
    parsedBody = {
      contentType,
      byteLength: rawBytes.length,
      isPdfMagic,
    };
    if (savePath) {
      const pdfTarget = path.resolve(
        state.evidenceDir,
        savePath.replace(/\.json$/i, "") + ".pdf"
      );
      ensureParentDir(pdfTarget);
      writeFileSync(pdfTarget, rawBytes);
      savedBinaryPath = pdfTarget;
    }
  } else {
    const rawText = await response.text();
    try {
      parsedBody = JSON.parse(rawText);
    } catch {
      parsedBody = rawText;
    }
  }

  const proof = {
    method,
    url,
    actor,
    status: response.status,
    contentType,
    location: response.headers.get("location"),
    setCookieCount: setCookieHeaders.length,
    savedBinaryPath,
    body: parsedBody,
    capturedAt: new Date().toISOString(),
  };

  let savedTo = null;
  if (savePath) {
    savedTo = saveEvidence(state.evidenceDir, savePath, proof);
  }

  const previewText = typeof parsedBody === "string" ? parsedBody.slice(0, 200) : parsedBody;
  console.log(
    JSON.stringify(
      {
        status: proof.status,
        location: proof.location,
        setCookieCount: proof.setCookieCount,
        savedTo,
        bodyPreview: previewText,
      },
      null,
      2
    )
  );
}

async function handleSql(flags) {
  const runId = typeof flags["run-id"] === "string" ? flags["run-id"] : "";
  let query = typeof flags.query === "string" ? flags.query : "";
  const savePath = typeof flags.save === "string" ? flags.save : null;

  if (query === "-") {
    query = readFileSync(0, "utf8").trim();
  }

  if (!runId || !query) {
    throw new Error(
      `--run-id and --query are required.\nExample: ${CLI_INVOCATION} sql --run-id verify-1 --query 'SELECT COUNT(*) FROM "User";'`
    );
  }

  const state = readState(runId);
  const output = runPsql(state.pgPort, query);

  let savedTo = null;
  if (savePath) {
    savedTo = saveEvidence(state.evidenceDir, savePath, {
      query,
      rows: output ? output.split("\n") : [],
      capturedAt: new Date().toISOString(),
    });
  }

  console.log(
    JSON.stringify(
      {
        rows: output ? output.split("\n") : [],
        savedTo,
      },
      null,
      2
    )
  );
}

async function handleMailpit(flags) {
  const runId = typeof flags["run-id"] === "string" ? flags["run-id"] : "";
  const savePath = typeof flags.save === "string" ? flags.save : null;
  if (!runId) {
    throw new Error(
      `--run-id is required.\nExample: ${CLI_INVOCATION} mailpit --run-id verify-1`
    );
  }
  const state = readState(runId);
  const response = await fetch(`${state.mailpitUrl}/api/v1/messages`);
  const payload = await response.json();

  let savedTo = null;
  if (savePath) {
    savedTo = saveEvidence(state.evidenceDir, savePath, payload);
  }

  console.log(
    JSON.stringify(
      {
        status: response.status,
        total: payload.total ?? 0,
        messagesCount: Array.isArray(payload.messages) ? payload.messages.length : 0,
        savedTo,
      },
      null,
      2
    )
  );
}

async function handleCleanup(flags) {
  const runId = typeof flags["run-id"] === "string" ? flags["run-id"] : "";
  if (!runId) {
    throw new Error(
      `--run-id is required.\nExample: ${CLI_INVOCATION} cleanup --run-id verify-1`
    );
  }

  if (flags["dry-run"]) {
    const scratchDir = getScratchDir(runId);
    const statePath = getStatePath(runId);
    const exists = existsSync(statePath);
    const state = exists ? JSON.parse(readFileSync(statePath, "utf8")) : null;
    console.log(
      JSON.stringify(
        {
          dryRun: true,
          runId,
          exists,
          wouldStopPid: state?.nextPid ?? null,
          wouldTeardownComposeProject: state?.composeProject ?? null,
          wouldRemoveScratchDir: existsSync(scratchDir) ? scratchDir : null,
          evidenceDir: state?.evidenceDir ?? path.join("/tmp", "hc-verify-evidence", runId),
        },
        null,
        2
      )
    );
    return;
  }

  const result = await cleanupRun(runId);
  console.log(JSON.stringify(result, null, 2));
}

async function main() {
  const argv = process.argv.slice(2);
  if (argv.length === 0 || argv[0] === "--help" || argv[0] === "-h") {
    console.log(TOP_LEVEL_HELP);
    process.exit(argv.length === 0 ? 1 : 0);
  }

  const { command, flags } = parseArgs(argv);
  if (flags.help) {
    const helpText = COMMAND_HELP[command];
    if (!helpText) {
      console.error(`Unknown command: ${command}\n\n${TOP_LEVEL_HELP}`);
      process.exit(1);
    }
    console.log(helpText);
    return;
  }

  if (command === "launch") {
    await handleLaunch(flags);
    return;
  }
  if (command === "doctor") {
    await handleDoctor(flags);
    return;
  }
  if (command === "request") {
    await handleRequest(flags);
    return;
  }
  if (command === "sql") {
    await handleSql(flags);
    return;
  }
  if (command === "mailpit") {
    await handleMailpit(flags);
    return;
  }
  if (command === "cleanup") {
    await handleCleanup(flags);
    return;
  }
  throw new Error(`Unknown command "${command}".\n\n${TOP_LEVEL_HELP}`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
