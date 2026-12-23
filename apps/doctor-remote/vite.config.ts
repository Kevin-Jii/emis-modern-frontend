import vue from "@vitejs/plugin-vue";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const apiTarget = env.VITE_EMIS_API_TARGET || "http://127.0.0.1:8921";
  const applicationOrigin =
    env.VITE_EMIS_DOCTOR_APP_ORIGIN || "http://127.0.0.1:8710";

  return {
    base: "/doctor/",
    plugins: [
      vue({
        template: {
          compilerOptions: {
            isCustomElement: (tag) => tag.startsWith("emis-"),
          },
        },
      }),
    ],
    server: {
      cors: true,
      origin: applicationOrigin,
      proxy: {
        "/api": { target: apiTarget, changeOrigin: true, secure: false },
      },
    },
    preview: {
      cors: true,
      port: 8710,
      strictPort: true,
      proxy: {
        "/api": { target: apiTarget, changeOrigin: true, secure: false },
      },
    },
    build: { target: "esnext" },
  };
});
