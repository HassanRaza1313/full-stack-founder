import { defineConfig, devices } from "@playwright/test";

// Browser tests live in e2e/. A ticket runs only its own spec (`pnpm test:e2e e2e/<name>.spec.ts`); the build's
// review runs them all once. PW_PORT keeps them off a dev server you already have open.
const PORT = process.env.PW_PORT ?? "3100";

export default defineConfig({
	testDir: "./e2e",
	reporter: "line",
	use: {
		baseURL: `http://localhost:${PORT}`,
		// An installed browser (PW_CHANNEL=msedge or chrome) when the bundled one couldn't be downloaded.
		channel: process.env.PW_CHANNEL || undefined,
	},
	projects: [
		{ name: "phone", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 } } },
		{ name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
	],
	webServer: {
		command: `pnpm exec next dev -p ${PORT}`,
		url: `http://localhost:${PORT}`,
		reuseExistingServer: !process.env.CI,
		timeout: 120_000,
	},
});
