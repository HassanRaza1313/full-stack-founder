import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

// e2e/ belongs to Playwright: keep it out of the unit run.
export default defineConfig({
	resolve: { alias: { "@": resolve(__dirname) } },
	test: { exclude: ["e2e/**", "node_modules/**", ".next/**"] },
});
