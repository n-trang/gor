import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig(({ command }) => ({
  base: command === "build" ? "/tpwk/" : "/",
  build: {
    rollupOptions: {
      input: {
        main: resolve(projectRoot, "index.html"),
        archive: resolve(projectRoot, "archive.html"),
      },
    },
  },
}));
