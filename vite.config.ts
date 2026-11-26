import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import fs from "fs";
import { marked } from "marked";
import { terminosRaw } from "./src/features/legal/legalContent";

function staticLegalPages(): Plugin {
  const staticRoutes: Record<string, string> = {
    "/privacidad": "privacidad/index.html",
    "/privacidad/": "privacidad/index.html",
    "/eliminar-datos": "eliminar-datos/index.html",
    "/eliminar-datos/": "eliminar-datos/index.html",
  };

  const createMiddleware =
    (baseDir: string) =>
    (
      req: { url?: string },
      res: {
        statusCode: number;
        setHeader: (name: string, value: string) => void;
        end: (body: string) => void;
      },
      next: () => void,
    ) => {
      const pathname = req.url?.split("?")[0] ?? "";
      const relFile = staticRoutes[pathname];
      if (!relFile) return next();

      const filePath = path.resolve(__dirname, baseDir, relFile);
      if (!fs.existsSync(filePath)) return next();

      res.statusCode = 200;
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(fs.readFileSync(filePath, "utf-8"));
    };

  return {
    name: "static-legal-pages",
    configureServer(server) {
      server.middlewares.use(createMiddleware("public"));
    },
    configurePreviewServer(server) {
      server.middlewares.use(createMiddleware("dist"));
    },
  };
}

function prerenderLegalPages(): Plugin {
  return {
    name: "prerender-legal-pages",
    apply: "build",
    closeBundle() {
      const distDir = path.resolve(__dirname, "dist");
      const indexHtmlPath = path.join(distDir, "index.html");
      if (!fs.existsSync(indexHtmlPath)) return;

      const baseHtml = fs.readFileSync(indexHtmlPath, "utf-8");

      const pages = [
        {
          slug: "terminos",
          content: terminosRaw,
          title: "Términos y Condiciones | NEXOL",
          description:
            "Términos y condiciones regulan el uso del sitio web y los servicios de software y membresía de NEXOL.",
        },
      ];

      for (const page of pages) {
        if (!page.content) continue;

        const bodyHtml = marked.parse(page.content, { gfm: true }) as string;

        const targetDir = path.join(distDir, page.slug);
        if (!fs.existsSync(targetDir)) {
          fs.mkdirSync(targetDir, { recursive: true });
        }

        let pageHtml = baseHtml
          .replace(/<title>[\s\S]*?<\/title>/i, `<title>${page.title}</title>`)
          .replace(
            /<meta\s+name="description"\s+content="[\s\S]*?"\s*\/?>/i,
            `<meta name="description" content="${page.description}" />`,
          )
          .replace(
            '<div id="root"></div>',
            `<div id="root"><div class="min-h-screen bg-[#FAFAF8] text-[#1f2937] font-geist"><main class="max-w-[760px] mx-auto px-6 py-12 md:py-16"><article class="legal-prose">${bodyHtml}</article></main></div></div>`,
          );

        fs.writeFileSync(path.join(targetDir, "index.html"), pageHtml, "utf-8");
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), staticLegalPages(), prerenderLegalPages()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
