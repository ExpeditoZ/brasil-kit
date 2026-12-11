import { defineConfig } from "vite";

// Gera dist/brasil-kit.js: a biblioteca em um único módulo ES, servido pelo
// GitHub Pages para quem quiser importar direto no navegador, sem instalar nada.
export default defineConfig({
  build: {
    outDir: "dist",
    emptyOutDir: false,
    lib: { entry: "src/lib/index.ts", formats: ["es"], fileName: () => "brasil-kit.js" },
    minify: false,
  },
});
