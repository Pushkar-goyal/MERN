import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  test: {
    include: [
      "server/src/tests/**/*.test.js",
      "client/src/tests/**/*.test.jsx",
    ],
    testTimeout: 10000,
  },
});
