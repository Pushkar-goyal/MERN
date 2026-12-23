import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  return {
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (
              /[\\/]node_modules[\\/](recharts|d3-[^\\/]+|victory-vendor|@reduxjs|redux)[\\/]/.test(
                id,
              )
            )
              return "charts";
            if (
              /[\\/]node_modules[\\/](react|react-dom|scheduler|react-router(?:-dom)?)[\\/]/.test(
                id,
              )
            )
              return "react";
          },
        },
      },
    },
    esbuild: { jsx: "automatic" },
    plugins: [react({ jsxRuntime: "automatic" }), tailwindcss()],
    server: {
      proxy: {
        "/api": {
          target: env.VITE_API_PROXY_TARGET || "http://127.0.0.1:5000",
          changeOrigin: true,
        },
      },
    },
  };
});
