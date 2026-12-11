import { getEnv } from "../src/lib/env";

async function runTick(baseUrl: string, secret: string): Promise<void> {
  const response = await fetch(`${baseUrl}/api/internal/reminders/dispatch`, {
    method: "POST",
    headers: {
      "x-internal-secret": secret,
    },
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`Reminder dispatch failed (${response.status}): ${body}`);
  }

  const summary = await response.json();
  process.stdout.write(`${JSON.stringify(summary)}\n`);
}

async function main(): Promise<void> {
  const env = getEnv();
  const baseUrl = env.APP_URL.replace(/\/+$/, "");
  const secret = env.INTERNAL_CRON_SECRET ?? "";
  if (!secret) {
    throw new Error("INTERNAL_CRON_SECRET is required");
  }

  const once = process.argv.includes("--once");
  await runTick(baseUrl, secret);

  if (once) {
    return;
  }

  const interval = setInterval(() => {
    void runTick(baseUrl, secret).catch((error) => {
      process.stderr.write(`${String(error)}\n`);
    });
  }, 60_000);

  const shutdown = () => {
    clearInterval(interval);
    process.exit(0);
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  process.stderr.write(`${String(error)}\n`);
  process.exit(1);
});
