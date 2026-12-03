import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  test: {
    // Tests never touch real secrets or a real DB: inject a deterministic
    // runner secret and a placeholder URL (the Neon adapter connects lazily,
    // only when a query runs — these tests never run one).
    env: {
      APP_RUNNER_SECRET: "test-runner-secret-for-vitest",
      DATABASE_URL: "postgresql://user:pass@localhost:5432/test",
      DIRECT_URL: "postgresql://user:pass@localhost:5432/test",
    },
    include: ["src/**/*.test.ts"],
  },
  resolve: {
    alias: {
      // mirror tsconfig's "@/*" so tests can import modules that pull in db.ts
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});