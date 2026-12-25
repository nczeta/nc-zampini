import assert from "node:assert/strict";
import { test } from "node:test";
import {
	end,
	match,
	timeline,
	visibility,
	Playhead,
} from "../src/projects/math.ts";
import { projects, contacts } from "../src/content.ts";

test("Matching preserves all targets and spatial order", () => {
	const points = Array.from({ length: 50 }, (_, i) => ({
		x: i,
		y: 2 * i,
		light: 1,
	}));
	const other = points.map((p) => ({ ...p, x: p.x + 300 })).reverse();
	const sorted = match(points, other);
	assert.equal(new Set(sorted).size, 50);
	sorted.forEach((v, i) => {
		assert.equal(v.x, i + 300);
	});
	assert.throws(() => match(points, []));
});

test("All morphs are continuous, reversible and hold at rest", () => {
	let last = 0;
	for (let i = 0; i <= 5000; i++) {
		const p = i / 1000;
		const { section, t } = timeline(p);
		const position = section + t;
		assert.ok(position >= last && position - last < 0.004);
		assert.ok(projects.filter((_, k) => visibility(k + 1 - p) > 0).length <= 1);
		last = position;
	}
	for (let p = 1; p < end; p++) {
		assert.equal(timeline(p - 0.2).t, 1);
		assert.equal(timeline(p + 0.2).t, 0);
		assert.equal(visibility(0), 1);
	}
	assert.equal(last, 5);
});
test("All seven destinations are configured", () => {
	const links = [...projects, ...contacts].map((e) => new URL(e.url));
	assert.equal(new Set(links.map((e) => e.href)).size, 7);
	assert.ok(
		links.every((link) => ["https:", "mailto:"].includes(link.protocol)),
	);
});
test("Damping follows the same clock at different refresh rates", () => {
	const run = (hz) => {
		const head = new Playhead();
		for (let i = 0; i < hz / 5; i++) head.step(0.3, 1 / hz);
		return head.value;
	};
	assert.ok(Math.abs(run(60) - run(120)) < 1e-10);
	assert.ok(run(60) > 0.25 && run(60) < 0.3);
});
test("Fast jumps and immediate reversal stay bounded and settle exactly", () => {
	const head = new Playhead();
	for (const dest of [4, 1, 3.55, 0, 5]) {
		for (let i = 0; i < 180; i++) {
			const prev = head.value;
			const value = head.step(dest, i === 10 ? 0.55 : 1 / 60);
			assert.ok(value >= 0 && value <= end);
			assert.ok(Math.abs(value - prev) < 0.15);
		}
		assert.equal(head.value, dest);
		assert.equal(head.velocity, 0);
	}
	head.reset(1.5);
	head.step(3, 0.016);
	const turning = head.step(0, 0.016);
	assert.ok(turning > 1.5 && turning < 1.6);
	for (let i = 0; i < 120; i++) head.step(0, 1 / 60);
	assert.equal(head.value, 0);
});
