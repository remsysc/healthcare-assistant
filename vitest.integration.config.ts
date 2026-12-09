import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  test: {
    include: ["tests/integration/**/*.test.ts"],
    setupFiles: ["./tests/integration/setup.ts"],
    environment: "node",
    fileParallelism: false,
    testTimeout: 15000,
    env: {
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ??
        "postgresql://postgres:postgres@127.0.0.1:5432/healthcare_assistant_test?schema=public",
      APP_URL: "http://localhost:3000",
      SESSION_SECRET: "integration-test-session-secret-32chars",
    },
  },
});
