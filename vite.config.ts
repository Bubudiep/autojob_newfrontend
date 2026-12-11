import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  // Chỉ đọc .env của chính thư mục này (mẫu: .env.example) — không phụ thuộc file ngoài repo.
  const env = loadEnv(mode, process.cwd(), "");
  const apiUrl = env.VITE_API_URL || "http://localhost:4020";
  const port = Number(env.NEWFRONTEND_PORT || 4023);
  return {
    plugins: [react(), tailwindcss()],
    resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
    define: { "import.meta.env.VITE_API_URL": JSON.stringify(apiUrl) },
    server: { host: "localhost", port, strictPort: true },
    preview: { host: "localhost", port, strictPort: true },
  };
});
