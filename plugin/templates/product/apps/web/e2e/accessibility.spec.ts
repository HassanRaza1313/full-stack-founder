import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// Every page a person can reach, checked for serious accessibility problems (axe, WCAG 2 A and AA) on every run of
// the browser tests. The build's skeleton adds the product's own routes to this list.
const routes = ["/", "/help", "/privacy", "/terms"];

for (const route of routes) {
	test(`accessibility: ${route}`, async ({ page }) => {
		const response = await page.goto(route);
		test.skip(response?.status() === 404, "not a page in this product");
		const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
		const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
		expect(serious.map((v) => `${v.id} (${v.nodes.length}): ${v.help}`)).toEqual([]);
	});
}
