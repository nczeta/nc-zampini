import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const browser = await chromium.launch({
	channel: process.env.CHANNEL || "chrome",
});
try {
	const page = await browser.newPage({
		viewport: { width: 1440, height: 900 },
	});
	page.on("pageerror", (err) => console.log(err));
	await page.goto(
		`${process.env.BASE_URL || "http://127.0.0.1:5173"}/projects`,
	);
	await page.waitForSelector(".live canvas");
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(600);
	console.log(
		"Renderer",
		await page
			.locator("canvas")
			.evaluate((el) => (el.getContext("webgl2") ? "WebGL2" : "Canvas2D")),
	);
	const report = await page.evaluate(async () => {
		// Measure the live dev module. No instrumentation in production.
		const { Field } = await import(
			performance
				.getEntriesByType("resource")
				.find((entry) => entry.name.includes("/src/projects/field.ts")).name
		);
		const original = Field.prototype.render;
		let samples = [];
		Field.prototype.render = function (p, now) {
			const start = performance.now();
			original.call(this, p, now);
			samples.push({ p, time: now, cost: performance.now() - start });
		};
		const stride = (document.body.scrollHeight - innerHeight) / 5;
		const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
		const quant = (a, q) =>
			Number(
				(
					a.slice().sort((x, y) => x - y)[Math.floor((a.length - 1) * q)] || 0
				).toFixed(3),
			);
		const report = [];
		async function run(name, start, step, events, interval) {
			scrollTo(0, Math.round(start * stride));
			await pause(900);
			samples = [];
			const initial = scrollY;
			const clock = performance.now();
			for (let i = 1; i <= events; i++) {
				scrollTo(0, initial + i * step);
				await pause(Math.max(0, clock + i * interval - performance.now()));
			}
			await pause(900);
			const d = samples.map(
				(s, i) =>
					Math.abs(s.p - (samples[i - 1]?.p ?? initial / stride)) * stride,
			);
			const dt = samples.slice(1).map((s, i) => s.time - samples[i].time);
			report.push({
				name,
				frames: samples.length,
				msP95: quant(
					samples.map((s) => s.cost),
					0.95,
				),
				gapP95: quant(dt, 0.95),
				maxStepPx: quant(d, 1),
				errorPx: Math.abs(scrollY - samples.at(-1).p * stride).toFixed(3),
			});
		}
		await run("slow", 1.33, 6, 46, 66);
		await run("fast", 1.31, 120, 18, 65);
		await run("reverse", 3.69, -88, 23, 70);
		return report;
	});
	console.table(report);
	for (const row of report) assert.ok(Number(row.errorPx) < 0.05);
} finally {
	await browser.close();
}
