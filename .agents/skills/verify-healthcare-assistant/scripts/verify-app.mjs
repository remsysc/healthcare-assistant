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

async function cleanupRun(runId) {
  const scratchDir = getScratchDir(runId);
  const statePath = getStatePath(runId);
  let evidenceDir = path.join("/tmp", "hc-verify-evidence", runId);
  if (existsSync(statePath)) {
    const state = JSON.parse(readFileSync(statePath, "utf8"));
    evidenceDir = state.evidenceDir ?? evidenceDir;
    await stopPid(state.nextPid);
    if (state.pgDataDir && existsSync(state.pgDataDir)) {
      try {
        runSync("pg_ctl", ["-D", state.pgDataDir, "stop", "-m", "fast"]);
      } catch {
        await stopPid(state.pgPid);
      }
    } else {
      await stopPid(state.pgPid);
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
  const skipBuild = Boolean(flags["skip-build"]);
  const evidenceDir =
    typeof flags["evidence-dir"] === "string"
      ? path.resolve(flags["evidence-dir"])
      : path.join("/tmp", "hc-verify-evidence", runId);

  const scratchDir = getScratchDir(runId);
  if (existsSync(scratchDir)) {
    throw new Error(`Scratch directory ${scratchDir} already exists. Run cleanup or choose a new --run-id.`);
  }
  if (await isPortListening(port)) {
    throw new Error(`Port ${port} is already in use. Refusing to drive an unowned instance.`);
  }
  if (await isPortListening(pgPort)) {
    throw new Error(`PostgreSQL port ${pgPort} is already in use. Choose another --pg-port.`);
  }

  const buildIdPath = path.join(REPO_ROOT, ".next", "BUILD_ID");
  if (!skipBuild || !existsSync(buildIdPath)) {
    runSync("npm", ["run", "build"]);
  }
  const buildId = readFileSync(buildIdPath, "utf8").trim();

  const pgDataDir = path.join(scratchDir, "pgdata");
  const pgSockDir = path.join(scratchDir, "sock");
  const cookiesDir = path.join(scratchDir, "cookies");
  const logsDir = path.join(scratchDir, "logs");

  mkdirSync(pgSockDir, { recursive: true });
  mkdirSync(cookiesDir, { recursive: true });
  mkdirSync(logsDir, { recursive: true });
  mkdirSync(evidenceDir, { recursive: true });

  const baseUrl = `http://127.0.0.1:${port}`;
  const databaseUrl = `postgresql://postgres:postgres@localhost:${pgPort}/healthcare_assistant?host=${pgSockDir}&schema=public`;
  const appEnv = {
    DATABASE_URL: databaseUrl,
    APP_URL: baseUrl,
    PORT: String(port),
    SESSION_SECRET: "verify-session-secret-at-least-32-chars",
    INTERNAL_CRON_SECRET: "verify-internal-cron-secret-32chars",
  };

  let pgPid = null;
  let nextPid = null;

  try {
    runSync("initdb", [
      "-D",
      pgDataDir,
      "-U",
      "postgres",
      "--auth=trust",
      "--no-locale",
      "-E",
      "UTF8",
    ]);

    const pgLogFd = openSync(path.join(logsDir, "postgres.log"), "a");
    const pgChild = spawn("postgres", ["-D", pgDataDir, "-k", pgSockDir, "-p", String(pgPort)], {
      cwd: REPO_ROOT,
      detached: true,
      stdio: ["ignore", pgLogFd, pgLogFd],
    });
    pgChild.unref();
    pgPid = pgChild.pid ?? null;

    await waitFor(
      () => {
        try {
          runSync("pg_isready", ["-h", pgSockDir, "-p", String(pgPort)]);
          return true;
        } catch {
          return false;
        }
      },
      10000,
      200,
      "PostgreSQL readiness"
    );

    runSync("psql", [
      "-h",
      pgSockDir,
      "-p",
      String(pgPort),
      "-U",
      "postgres",
      "-c",
      "CREATE DATABASE healthcare_assistant;",
    ]);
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

    const seedCheck = runSync("psql", [
      "-h",
      pgSockDir,
      "-p",
      String(pgPort),
      "-U",
      "postgres",
      "-d",
      "healthcare_assistant",
      "-At",
      "-c",
      'SELECT COUNT(*) FROM "User" WHERE status = \'ACTIVE\';',
    ]).trim();

    if (Number(seedCheck) < 4) {
      throw new Error(`Expected 4 seeded active users, found ${seedCheck}`);
    }

    const state = {
      runId,
      port,
      pgPort,
      baseUrl,
      scratchDir,
      evidenceDir,
      pgDataDir,
      pgSockDir,
      cookiesDir,
      logsDir,
      databaseUrl,
      pgPid,
      nextPid,
      buildId,
      startedAt: new Date().toISOString(),
    };
    writeFileSync(getStatePath(runId), `${JSON.stringify(state, null, 2)}\n`, "utf8");
    console.log(JSON.stringify(state, null, 2));
  } catch (error) {
    await stopPid(nextPid);
    if (existsSync(pgDataDir)) {
      try {
        runSync("pg_ctl", ["-D", pgDataDir, "stop", "-m", "fast"]);
      } catch {
        await stopPid(pgPid);
      }
    } else {
      await stopPid(pgPid);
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
    pgProcessAlive: isPidAlive(state.pgPid),
    nextProcessAlive: isPidAlive(state.nextPid),
    healthStatus: 0,
    healthService: null,
    unauthMeStatus: 0,
    seededUserCount: 0,
    seededPatientCodePresent: false,
  };

  if (!checks.pgProcessAlive || !checks.nextProcessAlive) {
    console.error(JSON.stringify({ ok: false, checks }, null, 2));
    process.exit(1);
  }

  const healthResponse = await fetch(`${state.baseUrl}/api/v1/health`);
  checks.healthStatus = healthResponse.status;
  if (healthResponse.ok) {
    const healthJson = await healthResponse.json();
    checks.healthService = healthJson.service ?? null;
  }

  const meResponse = await fetch(`${state.baseUrl}/api/v1/auth/me`);
  checks.unauthMeStatus = meResponse.status;

  checks.seededUserCount = Number(
    runSync("psql", [
      "-h",
      state.pgSockDir,
      "-p",
      String(state.pgPort),
      "-U",
      "postgres",
      "-d",
      "healthcare_assistant",
      "-At",
      "-c",
      'SELECT COUNT(*) FROM "User" WHERE status = \'ACTIVE\';',
    ]).trim()
  );

  const patientExists = runSync("psql", [
    "-h",
    state.pgSockDir,
    "-p",
    String(state.pgPort),
    "-U",
    "postgres",
    "-d",
    "healthcare_assistant",
    "-At",
    "-c",
    'SELECT COUNT(*) FROM "PatientProfile" WHERE "patientCode" = \'BHC-2026-0001\';',
  ]).trim();
  checks.seededPatientCodePresent = Number(patientExists) === 1;

  const ok =
    checks.healthStatus === 200 &&
    checks.healthService === "healthcare-assistant" &&
    checks.unauthMeStatus === 401 &&
    checks.seededUserCount >= 4 &&
    checks.seededPatientCodePresent;

  console.log(JSON.stringify({ ok, runId, baseUrl: state.baseUrl, buildId: state.buildId, checks }, null, 2));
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
  const output = runSync("psql", [
    "-h",
    state.pgSockDir,
    "-p",
    String(state.pgPort),
    "-U",
    "postgres",
    "-d",
    "healthcare_assistant",
    "-At",
    "-F",
    "|",
    "-c",
    query,
  ]).trim();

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
