import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig(({ mode }) => {
  base: "/vue3/";
  const env = loadEnv(mode, process.cwd(), "");
  const apiTarget = env.VITE_EMIS_API_TARGET || "http://127.0.0.1:8921";
  const applicationOrigin =
    env.VITE_EMIS_SUITE_ORIGIN || "http://127.0.0.1:8706";
  const apiProxy = {
    "/api": { target: apiTarget, changeOrigin: true, secure: false },
    "/emis": { target: apiTarget, changeOrigin: true, secure: false },
    "/login": { target: apiTarget, changeOrigin: true, secure: false },
    "/static": { target: apiTarget, changeOrigin: true, secure: false },
  };

  return {
    server: { origin: applicationOrigin, proxy: apiProxy },
    preview: { proxy: apiProxy },
    plugins: [
      vue({
        template: {
          compilerOptions: {
            isCustomElement: (tag) => tag.startsWith("emis-"),
          },
        },
      }),
    ],
    build: { target: "esnext" },
  };
});
