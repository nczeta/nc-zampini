const glyphs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<>{}!?+*#%";
export function matrix(link: HTMLAnchorElement, signal: AbortSignal) {
	const label = link.querySelector("span");
	if (!label) return;
	const source = label.textContent;
	const cells = Array.from(source, (c) => {
		const span = document.createElement("span");
		// Invisible original anchors each proportional width throughout the scramble.
		span.dataset.glyph = c;
		span.textContent = c;
		return span;
	});
	label.replaceChildren(...cells);
	let frame = 0;
	function restore() {
		cancelAnimationFrame(frame);
		cells.forEach((cell, i) => {
			cell.dataset.glyph = source[i];
			cell.classList.remove("scrambling");
		});
	}
	function play() {
		cancelAnimationFrame(frame);
		const start = performance.now();
		let last = -1;
		function step(now: number) {
			const t = now - start;
			if (t >= 530) return restore();
			const tick = Math.floor(t / 37);
			if (tick !== last) {
				for (let i = 0; i < cells.length; i++) {
					const resolved =
						source[i] === " " || t >= 90 + (i * 425) / source.length;
					cells[i].classList.toggle("scrambling", !resolved);
					cells[i].dataset.glyph = resolved
						? source[i]
						: glyphs[Math.floor(Math.random() * glyphs.length)];
				}
				last = tick;
			}
			frame = requestAnimationFrame(step);
		}
		step(start);
	}
	link.addEventListener("pointerenter", play, { signal });
	link.addEventListener("focus", play, { signal });
	signal.addEventListener("abort", restore, { once: true });
}
