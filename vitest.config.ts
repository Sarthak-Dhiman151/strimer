import path from "node:path";

import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
      // Tests exercise SERVER modules (actions, loaders) that import
      // "server-only". Vitest externalizes bare imports, so Node's own
      // resolver picks the guard's throwing client entry regardless of the
      // react-server condition — alias it to the package's empty
      // react-server entry instead.
      "server-only": path.resolve(
        import.meta.dirname,
        "./node_modules/server-only/empty.js",
      ),
    },
  },
});
