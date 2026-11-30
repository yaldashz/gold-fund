import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
// host: true -> reachable from other machines on the network; changeOrigin -> Django sees "localhost" as Host
export default defineConfig({
  plugins: [react(), tailwind()],
  server: {
    host: true,
    allowedHosts: true,
    port: 5173,
    proxy: { "/api": { target: "http://localhost:8000", changeOrigin: true } },
  },
});
