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

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const flags = {};
  for (let i = 0; i < rest.length; i += 1) {
    const token = rest[i];
    if (!token || !token.startsWith("--")) {
      throw new Error(`Unexpected argument: ${token ?? ""}`);
    }
    const key = token.slice(2);
    const next = rest[i + 1];
    if (!next || next.startsWith("--")) {
      flags[key] = true;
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
    throw new Error(`No verification state found at ${statePath}. Run launch first.`);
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
  const evidenceDir =
    typeof flags["evidence-dir"] === "string"
      ? path.resolve(flags["evidence-dir"])
      : path.join("/tmp", "hc-verify-evidence", runId);

  const scratchDir = getScratchDir(runId);
  if (existsSync(scratchDir)) {
    throw new Error(`Scratch directory ${scratchDir} already exists. Run cleanup or choose a new --run-id.`);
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
  if (!skipBuild || !existsSync(buildIdPath)) {
    runSync("npm", ["run", "build"]);
  }
  const buildId = readFileSync(buildIdPath, "utf8").trim();

  const cookiesDir = path.join(scratchDir, "cookies");
  const logsDir = path.join(scratchDir, "logs");
  const composeFile = path.join(scratchDir, "compose.yml");
  const composeProject = `hc-verify-${runId.toLowerCase().replace(/[^a-z0-9_-]/g, "-")}`;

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
    throw new Error("--run-id is required");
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
  }

  const ok =
    checks.nextProcessAlive &&
    checks.pgReady &&
    checks.mailpitStatus === 200 &&
    checks.healthStatus === 200 &&
    checks.healthService === "healthcare-assistant" &&
    checks.unauthMeStatus === 401 &&
    checks.seededUserCount >= 4 &&
    checks.seededPatientCodePresent;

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
  const body = typeof flags.body === "string" ? flags.body : undefined;
  const savePath = typeof flags.save === "string" ? flags.save : null;

  if (!runId || !reqPath) {
    throw new Error("--run-id and --path are required");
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

  const rawText = await response.text();
  let parsedBody = rawText;
  try {
    parsedBody = JSON.parse(rawText);
  } catch {
    parsedBody = rawText;
  }

  const proof = {
    method,
    url,
    actor,
    status: response.status,
    location: response.headers.get("location"),
    setCookieCount: setCookieHeaders.length,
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
  const query = typeof flags.query === "string" ? flags.query : "";
  const savePath = typeof flags.save === "string" ? flags.save : null;

  if (!runId || !query) {
    throw new Error("--run-id and --query are required");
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

async function handleCleanup(flags) {
  const runId = typeof flags["run-id"] === "string" ? flags["run-id"] : "";
  if (!runId) {
    throw new Error("--run-id is required");
  }
  const result = await cleanupRun(runId);
  console.log(JSON.stringify(result, null, 2));
}

async function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));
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
  if (command === "cleanup") {
    await handleCleanup(flags);
    return;
  }
  throw new Error("Usage: verify-app.mjs <launch|doctor|request|sql|cleanup> [options]");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
