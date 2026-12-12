import { defineConfig } from "vite";

export default defineConfig({
  // Keep asset paths rooted so both / and /admin/ work on Cloudflare Pages.
  base: "/",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        home: "index.html",
        admin: "admin/index.html",
        studio: "studio/index.html"
      }
    }
  }
});
