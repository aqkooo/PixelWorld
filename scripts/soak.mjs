import { defineConfig } from "vitest/config";

// The long-running worlds deliberately stay out of the fast edit/test cycle.
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/soak.ts"],
    testTimeout: 540000,
    fileParallelism: false,
  },
});
