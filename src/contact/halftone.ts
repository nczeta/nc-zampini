const TAU = Math.PI * 2;
const size = 480;
function prepare(link: HTMLAnchorElement, signal: AbortSignal) {
	const symbol = link.querySelector<HTMLElement>(".symbol");
	const canvas = link.querySelector("canvas");
	const d = symbol?.querySelector("path")?.getAttribute("d");
	if (!canvas || !symbol || !d) return;
	const ctx = canvas.getContext("2d");
	if (!ctx) return;
	const path = new Path2D(d);
	const dots: {
		x: number;
		y: number;
		r: number;
		phase: number;
		dx: number;
		dy: number;
	}[] = [];
	const pitch = 10;
	// Sample coverage at four subpoints for softer contours on the diagonal grid.
	ctx.scale(size / 16, size / 16);
	for (let y = pitch / 2; y < size; y += pitch) {
		for (let x = pitch / 2; x < size; x += pitch) {
			let samples = 0;
			for (const i of [-2, 2])
				for (const j of [-2, 2]) {
					if (ctx.isPointInPath(path, x + i, y + j)) samples++;
				}
			if (samples)
				dots.push({
					x,
					y,
					r: 4.7 * Math.sqrt(samples / 4),
					phase: x * 0.015 + y * 0.019,
					dx: 0,
					dy: 0,
				});
		}
	}
	if (!dots.length) return;
	const resize = () => {
		canvas.width = canvas.height = Math.round(
			Math.min(1100, symbol.offsetWidth * Math.min(devicePixelRatio * 1.35, 3)),
		);
		ctx.setTransform(canvas.width / size, 0, 0, canvas.height / size, 0, 0);
		ctx.fillStyle = getComputedStyle(link).color;
	};
	resize();
	const observer = new ResizeObserver(resize);
	observer.observe(symbol);
	signal.addEventListener(
		"abort",
		() => {
			observer.disconnect();
			symbol.classList.remove("ready");
			link.classList.remove("sweep");
		},
		{ once: true },
	);
	const cursor = { x: 0, y: 0, active: false };
	const move = (e: PointerEvent) => {
		const b = symbol.getBoundingClientRect();
		cursor.x = ((e.clientX - b.left) * size) / b.width;
		cursor.y = ((e.clientY - b.top) * size) / b.height;
		cursor.active = true;
	};
	const leave = () => {
		cursor.active = false;
	};
	const sweep = () => link.classList.add("sweep");
	link.addEventListener(
		"pointerenter",
		(e) => {
			move(e);
			sweep();
		},
		{ signal },
	);
	link.addEventListener("pointermove", move, { signal });
	link.addEventListener("pointerleave", leave, { signal });
	link.addEventListener("pointercancel", leave, { signal });
	link.addEventListener(
		"focus",
		() => {
			if (!link.matches(":focus-visible")) return;
			cursor.x = cursor.y = size * 0.32;
			cursor.active = true;
			sweep();
		},
		{ signal },
	);
	link.addEventListener("blur", leave, { signal });
	link.addEventListener("animationend", () => link.classList.remove("sweep"), {
		signal,
	});
	symbol.classList.add("ready");
	return (time: number, dt: number) => {
		const response = 1 - Math.exp(-dt / (cursor.active ? 68 : 122));
		ctx.clearRect(0, 0, size, size);
		ctx.beginPath();
		for (const dot of dots) {
			const vx = dot.x - cursor.x,
				vy = dot.y - cursor.y;
			const d = Math.sqrt(vx * vx + vy * vy);
			const push =
				cursor.active && d < 105 ? (27 * (1 - d / 105) ** 2) / (d + 8) : 0;
			dot.dx += (vx * push - dot.dx) * response;
			dot.dy += (vy * push - dot.dy) * response;
			const wave = Math.sin(dot.phase + time * 0.00155);
			const x = dot.x + dot.dx + 0.75 * wave;
			const y = dot.y + dot.dy + 0.95 * Math.sin(dot.phase - time * 0.00125);
			const r =
				dot.r *
				(0.89 + 0.1 * wave + 0.055 * Math.cos(dot.y * 0.025 - time * 0.001));
			ctx.moveTo(x + r, y);
			ctx.arc(x, y, r, 0, TAU);
		}
		ctx.fill();
	};
}
export function halftones(signal: AbortSignal) {
	if (typeof Path2D === "undefined" || typeof ResizeObserver === "undefined")
		return;
	const renders = Array.from(
		document.querySelectorAll<HTMLAnchorElement>(".channel"),
		(el) => prepare(el, signal),
	);
	let frame = 0,
		previous = 0;
	function loop(now: number) {
		const dt = now - previous;
		if (dt >= 1000 / 45) {
			for (const render of renders) render?.(now, dt);
			previous = now;
		}
		frame = requestAnimationFrame(loop);
	}
	loop(performance.now() + 24);
	signal.addEventListener("abort", () => cancelAnimationFrame(frame), {
		once: true,
	});
}
