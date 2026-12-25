import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import { contacts, projects } from "../src/content.ts";
const base = process.env.BASE_URL || "http://127.0.0.1:5173";
const browser = await chromium.launch({
	channel: process.env.CHANNEL || "chrome",
});
const errors = [];
mkdirSync("qa", { recursive: true });
async function newPage(options = {}) {
	const page = await browser.newPage({
		viewport: { width: 1366, height: 768 },
		...options,
	});
	page.setDefaultTimeout(5000);
	page.on("pageerror", (err) => errors.push(err.message));
	page.on("console", (m) => {
		if (m.type() === "error") errors.push(m.text());
	});
	return page;
}
async function ready(page, path) {
	const response = await page.goto(base + path);
	assert.equal(response.status(), 200);
	assert.equal(await page.title(), "Niccolò Zampini");
	assert.equal(
		await page.locator('meta[name="description"]').getAttribute("content"),
		"Niccolò Zampini",
	);
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(170);
}
function snap(page, label) {
	return page.screenshot({ path: `qa/${label}.png` });
}
async function seek(page, p) {
	await page.evaluate(
		(p) =>
			scrollTo(
				0,
				Math.round((p * (document.body.scrollHeight - innerHeight)) / 5),
			),
		p,
	);
	await page.evaluate(
		() =>
			new Promise((resolve) =>
				requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
			),
	);
	await page.waitForSelector(".track.live:not([data-moving])");
}
async function measure(page) {
	return page.evaluate(() => ({
		x: document.documentElement.scrollWidth - innerWidth,
		active: document.querySelector(".active h2")?.textContent,
		visible: [...document.querySelectorAll("article,.closing")].filter(
			(a) => Number(getComputedStyle(a).opacity) > 0.01,
		).length,
		live: !!document.querySelector(".live"),
		canvases: document.querySelectorAll("canvas").length,
	}));
}
const pixels = (el) => el.evaluate((c) => c.toDataURL());
async function activate(page, link, href, touch = false) {
	assert.equal(await link.getAttribute("href"), href);
	// Check the actual click target without starting a mail client or sending a request.
	await page.evaluate(() => {
		window.clicked = null;
		document.addEventListener(
			"click",
			(e) => {
				e.preventDefault();
				window.clicked = e.target.closest("a")?.href;
			},
			{ once: true },
		);
	});
	if (touch) await link.tap();
	else await link.click();
	assert.equal(await page.evaluate(() => window.clicked), new URL(href).href);
}
async function repeat(page, link) {
	const box = await link.boundingBox();
	for (let n = 0; n < 2; n++) {
		await page.mouse.move(1, 1);
		await page.waitForTimeout(90);
		await link.hover();
		await page.waitForTimeout(125);
		const rect = await link.boundingBox();
		for (const k of ["x", "y", "width", "height"])
			assert.ok(
				Math.abs(rect[k] - box[k]) < 0.1,
				`shift ${k} ${rect[k]} / ${box[k]}`,
			);
	}
}
try {
	const page = await newPage();
	await ready(page, "/");
	assert.equal(await page.locator(".opening").count(), 0);
	const theme = () =>
		page.evaluate(() => {
			const style = getComputedStyle(document.body);
			return [style.backgroundColor, style.color, style.fontFamily];
		});
	const homeTheme = await theme();
	assert.equal(homeTheme[0], "rgb(18, 18, 18)");
	assert.match(homeTheme[2], /Syne/);
	const checkFont = async (selector, family) => {
		const ok = await page.locator(selector).evaluateAll(
			(els, name) =>
				els.length > 0 &&
				els.every((el) => {
					const style = getComputedStyle(el);
					return (
						style.fontFamily.startsWith(name) &&
						document.fonts.check(
							`${style.fontWeight} ${style.fontSize} ${name}`,
							el.textContent,
						)
					);
				}),
			family,
		);
		assert.ok(ok, `${selector} should use ${family}`);
	};
	await checkFont(".home h1", "Doto");
	await checkFont("nav a", "Syne");
	const projectsLink = page.getByRole("link", { name: "Projects" });
	await repeat(page, projectsLink);
	await snap(page, "roll");
	await page.waitForTimeout(700);
	await page.mouse.move(2, 2);
	await page.waitForTimeout(700);
	assert.equal(
		await page
			.locator(".roll span")
			.first()
			.evaluate((s) => getComputedStyle(s, "::before").transform),
		"none",
	);
	await projectsLink.click();
	await page.waitForURL(`${base}/projects`);
	await page.waitForTimeout(500);
	await checkFont("header a, .copy h2, .matrix, .closing", "Syne");
	const canvas = page.locator("canvas");
	const orbit = page.locator(".orbit-intro");
	assert.equal(
		await orbit.locator("p").innerText(),
		"A home for what I've built so far.",
	);
	assert.equal(await orbit.locator(".orbit-cue").innerText(), "SCROLL DOWN");
	await checkFont(".orbit-cue", "Doto");
	await page.waitForFunction(
		() =>
			getComputedStyle(document.querySelector(".orbit-intro")).opacity === "1",
	);
	await page.waitForTimeout(500);
	const settled = await pixels(canvas);
	await page.waitForTimeout(200);
	assert.ok(
		(await pixels(canvas)) !== settled,
		"Orbit must keep moving after entry",
	);
	await snap(page, "orbit");
	await seek(page, 0.1);
	const opacity = await orbit.evaluate((el) =>
		Number(getComputedStyle(el).opacity),
	);
	assert.ok(opacity > 0 && opacity < 1, "Intro fades during the first scroll");
	const states = new Map();
	for (const p of [0.4, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]) {
		await seek(page, p);
		const m = await measure(page);
		assert.equal(
			await orbit.evaluate((el) => Number(getComputedStyle(el).opacity)),
			0,
		);
		assert.equal(m.canvases, 1);
		assert.equal(m.x, 0);
		assert.equal(m.visible, Number.isInteger(p) ? 1 : 0);
		if (p === Math.round(p) && p < 5)
			assert.equal(m.active, projects[p - 1].title);
		states.set(p, await pixels(canvas));
		await snap(page, `stage-${p}`);
	}
	assert.equal(new Set(states.values()).size, 10);
	// Inspect the actual canvas behind the lettering, excluding the text overlay.
	const middle = () =>
		canvas.evaluate((source) => {
			const strip = document.createElement("canvas");
			strip.width = Math.round(source.width * 0.8);
			strip.height = Math.round(source.height * 0.1);
			const ctx = strip.getContext("2d");
			ctx.drawImage(
				source,
				-Math.round(source.width * 0.1),
				-Math.round(source.height * 0.45),
			);
			const pixels = ctx.getImageData(0, 0, strip.width, strip.height).data;
			let ink = 0;
			for (let i = 0; i < pixels.length; i += 4) if (pixels[i] > 40) ink++;
			return { ink, frame: strip.toDataURL() };
		});
	const first = await middle();
	await page.waitForTimeout(210);
	const second = await middle();
	assert.ok(first.ink > 100 && second.ink > 100, "Rain must cross the center");
	assert.ok(first.frame !== second.frame, "Closing rain must keep falling");
	const bounds = await page.locator(".closing").boundingBox();
	assert.ok(
		Math.abs(bounds.y + bounds.height / 2 - page.viewportSize().height / 2) < 1,
	);
	assert.ok(
		Math.abs(bounds.x + bounds.width / 2 - page.viewportSize().width / 2) < 1,
	);
	for (const p of [4, 3.5, 3, 2.5, 2, 1.5, 1, 0.4]) {
		await seek(page, p);
		assert.ok((await pixels(canvas)) === states.get(p), `reverse at ${p}`);
	}
	console.log(
		"Orbit, closing rain, ten distinct frames and exact reverse playback OK",
	);
	await page.mouse.wheel(0, 3900);
	await page.waitForTimeout(345);
	await seek(page, 2);
	await page.reload();
	await page.waitForTimeout(550);
	await page.waitForSelector(".track.live:not([data-moving])");
	assert.equal((await measure(page)).active, projects[1].title);
	await page.setViewportSize({ width: 390, height: 844 });
	await page.waitForTimeout(280);
	assert.equal((await measure(page)).active, projects[1].title);
	await snap(page, "resize");
	await page.setViewportSize({ width: 1366, height: 768 });
	await page.waitForTimeout(310);
	for (let i = 0; i < 4; i++) {
		await seek(page, i + 1);
		const link = page.locator(".matrix").nth(i);
		await repeat(page, link);
		assert.ok(
			await link
				.locator("[data-glyph]")
				.evaluateAll((cells) =>
					cells.some((c) => c.dataset.glyph !== c.textContent),
				),
		);
		await snap(page, `matrix-${i}`);
		await page.waitForTimeout(570);
		assert.equal(await link.innerText(), projects[i].action);
		await activate(page, link, projects[i].url);
	}
	console.log("Matrix, resize, reload and four project targets OK");
	await seek(page, 3);
	await page.locator("header a").click();
	await page.waitForURL(`${base}/`);
	assert.equal(await page.locator(".opening").count(), 0);
	await page.goBack();
	await page.waitForTimeout(580);
	await page.waitForSelector(".track.live:not([data-moving])");
	assert.equal((await measure(page)).active, projects[2].title);
	await page.goForward();
	await page.waitForTimeout(300);
	assert.equal(await page.title(), "Niccolò Zampini");
	await page.getByRole("link", { name: "Contact" }).click();
	await page.waitForURL(`${base}/contact`);
	assert.deepEqual(await theme(), homeTheme);
	await checkFont(".channel, header a", "Syne");
	await page.waitForTimeout(400);
	for (let i = 0; i < 3; i++) {
		const link = page.locator(".channel").nth(i);
		const symbol = link.locator("canvas");
		const before = await pixels(symbol);
		await page.waitForTimeout(175);
		assert.notEqual(before, await pixels(symbol));
		await repeat(page, link);
		await snap(page, `curtain-${i}`);
		await page.waitForTimeout(650);
		assert.equal(
			await link.evaluate((el) => el.classList.contains("sweep")),
			false,
		);
		await activate(page, link, contacts[i].url);
	}
	await page.mouse.move(1, 1);
	await page.waitForTimeout(670);
	await snap(page, "return");
	console.log("Back, forward, idle, curtain and three contact targets OK");
	for (const path of ["/", "/projects", "/contact"]) {
		await ready(page, path);
		const links = page.locator("a");
		for (let i = 0; i < (await links.count()); i++) {
			await page.keyboard.press("Tab");
			await page.waitForTimeout(135);
			assert.ok(
				await links
					.nth(i)
					.evaluate(
						(el) =>
							el === document.activeElement && el.matches(":focus-visible"),
					),
			);
			if (path === "/projects" && i > 0)
				assert.equal((await measure(page)).active, projects[i - 1].title);
		}
	}
	await page.close();
	for (const option of [
		{ reducedMotion: "reduce" },
		{ javaScriptEnabled: false },
		{ hasTouch: true, viewport: { width: 375, height: 812 } },
	]) {
		const test = await newPage(option);
		for (const path of ["/", "/projects", "/contact"]) {
			await ready(test, path);
			const m = await measure(test);
			assert.equal(m.x, 0);
			if (!option.hasTouch) {
				assert.equal(m.live, false);
				assert.equal(await test.locator(".opening").count(), 0);
				if (path === "/projects") {
					assert.equal(m.visible, 5);
					await snap(test, "static");
				}
			} else if (path === "/contact") {
				await activate(
					test,
					test.locator(".channel").nth(1),
					contacts[1].url,
					true,
				);
			} else if (path === "/projects") {
				await seek(test, 1);
				await activate(
					test,
					test.locator(".matrix").first(),
					projects[0].url,
					true,
				);
			}
		}
		await test.close();
	}
	assert.deepEqual(errors, []);
	console.log(
		"Keyboard, touch emulation, reduced motion, no JS and console OK",
	);
} finally {
	await browser.close();
}
