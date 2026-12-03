import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Tests never touch real secrets: inject a deterministic runner secret.
    env: { APP_RUNNER_SECRET: "test-runner-secret-for-vitest" },
    include: ["src/**/*.test.ts"],
  },
});