import { defineConfig } from "vite";

export default defineConfig(({ command }) => ({
  base: command === "build" ? "/tpwk/" : "/",
  build: {
    rollupOptions: {
      input: {
        main: "index.html",
        archive: "archive.html",
      },
    },
  },
}));
