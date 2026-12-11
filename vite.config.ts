/// <reference types="vitest/config" />
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Site de documentação, publicado em https://expeditoz.github.io/brasil-kit/
export default defineConfig({
  base: "/brasil-kit/",
  plugins: [react()],
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
