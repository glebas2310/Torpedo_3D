import { defineConfig, loadEnv } from "vite";

export default defineConfig(({ mode }) => {
  const { TORPEDO_BASE_PATH } = loadEnv(mode, process.cwd(), "TORPEDO_");
  return { base: TORPEDO_BASE_PATH || "/" };
});
