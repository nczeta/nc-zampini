import { Field } from "./field";
import { sprites } from "./sprites";
import { clamp, end, rainPose, visibility, Playhead } from "./math";

export function showcase(signal: AbortSignal) {
	const track = document.querySelector<HTMLElement>(".track");
	const stage = track?.querySelector<HTMLElement>(".stage");
	const canvas = stage?.querySelector("canvas");
	if (!track || !stage || !canvas) return;
	bind(track, stage, canvas, signal);
}
function bind(
	track: HTMLElement,
	stage: HTMLElement,
	canvas: HTMLCanvasElement,
	signal: AbortSignal,
) {
	if (typeof Path2D === "undefined" || typeof ResizeObserver === "undefined")
		return;
	let output: ReturnType<typeof sprites>;
	try {
		output = sprites(canvas, 3900);
	} catch {
		return;
	}
	if (!output) return;
	const scene = new Field(output);
	const intro = stage.querySelector<HTMLElement>(".orbit-intro");
	let lastOpacity = -1;
	const clearPointer = () => scene.orbit.pointer(0, 0, false);
	stage.addEventListener(
		"pointermove",
		(e) => {
			if (e.pointerType !== "touch")
				scene.orbit.pointer(e.clientX, e.clientY, true);
		},
		{ signal, passive: true },
	);
	stage.addEventListener("pointerleave", clearPointer, { signal });
	stage.addEventListener("pointercancel", clearPointer, { signal });
	window.addEventListener("blur", clearPointer, { signal });
	const head = new Playhead();
	let clock = 0,
		raw = 0,
		instant = false;
	const alphas = new Float32Array(5).fill(-1);

	const sections = Array.from(
		stage.querySelectorAll<HTMLElement>("article,.closing"),
	);
	const media = matchMedia(
		"(max-width:760px) and (orientation:portrait),(max-aspect-ratio:9/10)",
	);
	let stride = 0,
		frame = 0,
		queued = false,
		prev = -1;
	let lost = false;
	let lastWidth = 0,
		lastHeight = 0;
	function render(now: number) {
		queued = false;
		raw = clamp(scrollY / (stride * end)) * end;
		const dt = clock ? Math.max(0, now - clock) * 0.001 : 1 / 60;
		if (instant || prev === -1) head.reset(raw);
		instant = false;
		const p = head.step(raw, dt);
		const moving = p !== raw || head.velocity !== 0;
		const ambient = scene.orbit.moving(p) || rainPose(p) !== -1;
		clock = moving || ambient ? now : 0;
		if (moving || ambient) schedule();
		if (track.hasAttribute("data-moving") !== moving)
			track.toggleAttribute("data-moving", moving);
		if (p === prev && !ambient) return;
		scene.render(p, now);
		if (intro) {
			const opacity = scene.orbit.opacity(p);
			if (opacity !== lastOpacity) {
				intro.style.setProperty("--orbit-opacity", String(opacity));
				if ((opacity === 0) !== (lastOpacity === 0))
					intro.classList.toggle("dormant", opacity === 0);
				lastOpacity = opacity;
			}
		}
		if (p === prev) return;
		prev = p;
		for (let i = 0; i < sections.length; i++) {
			const section = sections[i];
			const delta = i + 1 - p;
			const alpha = Math.fround(visibility(delta));
			if (alpha === alphas[i]) continue;
			alphas[i] = alpha;
			section.style.opacity = String(alpha);
			section.style.transform = `translateY(calc(-50% + ${Math.sign(delta) * (1 - alpha) * 18}px))`;
			section.classList.toggle("active", alpha > 0.78);
		}
	}
	function schedule() {
		if (!queued) {
			queued = true;
			frame = requestAnimationFrame(render);
		}
	}
	function layout(force = false) {
		const w = stage.clientWidth,
			h = stage.clientHeight;
		if (!force && lastWidth === w && lastHeight === h && stride > 0) return;
		const p = stride ? scrollY / stride : null;
		lastWidth = w;
		lastHeight = h;
		const stack = media.matches;
		const tallest = Math.max(
			...sections.slice(0, 4).map((el) => el.offsetHeight),
		);
		const top = stack ? Math.max(68, h * 0.084) : 0;
		const bottom = h - tallest - Math.max(49, h * 0.12);
		if ((stack ? bottom - top < 112 : tallest > h - 46) || w < 295) {
			track.classList.remove("live");
			stride = 0;
			track.style.height = "";
			for (const el of sections) el.removeAttribute("style");
			cancelAnimationFrame(frame);
			queued = false;
			return;
		}
		stride = Math.round(Math.max(510, h * 0.99));
		track.style.height = `${h + stride * end}px`;
		if (p !== null && p > 0) window.scrollTo(0, Math.round(p * stride));
		for (const el of sections.slice(0, 4))
			el.style.top = stack
				? `${bottom + Math.max(25, h * 0.045) + tallest / 2}px`
				: "";
		scene.resize({
			w,
			h,
			stack,
			top,
			bottom,
			font: Math.max(stack ? 10 : 11, Math.min(18, w * 0.0098, h * 0.0165)),
		});
		prev = -1;
		clock = 0;
		alphas.fill(-1);
		cancelAnimationFrame(frame);
		render(performance.now());
	}
	function rebuild(force = false) {
		if (signal.aborted || lost) return;
		track.classList.add("live");
		try {
			layout(force);
		} catch {
			observer.disconnect();
			cancelAnimationFrame(frame);
			track.classList.remove("live");
			track.style.height = "";
			for (const el of sections) el.removeAttribute("style");
		}
	}
	function seek() {
		if (track.classList.contains("live")) schedule();
	}
	sections.forEach((section, i) => {
		// Tabbing reaches every link, including the ones beyond the pinned viewport.
		section.addEventListener(
			"focusin",
			(event) => {
				if (
					!track.classList.contains("live") ||
					!(event.target as Element).matches(":focus-visible")
				)
					return;
				if (!section.classList.contains("active")) {
					instant = true;
					window.scrollTo(0, stride * (i + 1));
					seek();
				}
			},
			{ signal },
		);
	});
	const observer = new ResizeObserver(() => {
		if (track.classList.contains("live")) rebuild();
	});
	window.addEventListener("resize", () => rebuild(), { signal });
	window.addEventListener(
		"pageshow",
		(e) => {
			if (e.persisted) {
				instant = true;
				seek();
			}
		},
		{ signal },
	);
	canvas.addEventListener(
		"webglcontextlost",
		() => {
			lost = true;
			observer.disconnect();
			cancelAnimationFrame(frame);
			track.classList.remove("live");
			track.style.height = "";
			for (const el of sections) el.removeAttribute("style");
		},
		{ signal },
	);
	window.addEventListener("scroll", seek, { passive: true, signal });
	signal.addEventListener(
		"abort",
		() => {
			cancelAnimationFrame(frame);
			output?.destroy();
			track.removeAttribute("data-moving");
			observer.disconnect();
			track.classList.remove("live");
			track.style.height = "";
			for (const el of sections) el.removeAttribute("style");
		},
		{ once: true },
	);
	rebuild();
	observer.observe(stage);
	document.fonts
		.load("500 14px Code")
		.then(() => document.fonts.ready)
		.then(() => rebuild(true))
		.catch(() => {});
}
