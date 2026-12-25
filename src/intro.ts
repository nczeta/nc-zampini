import "./intro.css";
// The same three strokes serve as the mark and as the opening in the cover.
const duration = 1500;
function ease(time: number, start: number, finish: number) {
	const p = Math.max(0, Math.min(1, (time - start) / (finish - start)));
	return p * p * (3 - 2 * p);
}

export function intro() {
	try {
		if (sessionStorage.getItem("nz-open-v2")) return;
		sessionStorage.setItem("nz-open-v2", "1");
	} catch {
		return;
	}
	const cover = document.createElement("div");
	cover.className = "opening";
	cover.setAttribute("aria-hidden", "true");
	cover.innerHTML = `<svg width="100%" height="100%">
   <defs>
    <path id="nz" fill="none"/>
    <mask id="cut" maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
     <rect width="100%" height="100%" fill="white"/>
     <use href="#nz" stroke="black"/>
    </mask>
   </defs>
   <rect width="100%" height="100%" mask="url(#cut)" fill="#060606"/>
   <use href="#nz" stroke="currentColor"/>
  </svg>`;
	const path = cover.querySelector("path");
	const [cut, ink] = cover.querySelectorAll("use");
	if (!path || !cut || !ink) return;
	let frame = 0,
		previous = performance.now(),
		elapsed = 0;
	const stop = () => {
		clearTimeout(deadline);
		cancelAnimationFrame(frame);
		cover.remove();
		document.body.classList.remove("opening-now", "reveal");
		window.removeEventListener("keydown", stop);
		window.removeEventListener("pointerdown", stop);
		window.removeEventListener("pagehide", stop);
	};
	const deadline = setTimeout(stop, duration + 800);
	const draw = (now: number) => {
		elapsed += Math.max(0, Math.min(now - previous, 44));
		previous = now;
		if (elapsed >= duration) return stop();
		if (elapsed >= 1060) document.body.classList.add("reveal");
		const w = innerWidth,
			h = innerHeight;
		const size = Math.min(108, w * 0.205, h * 0.185);
		const weight = size * 0.122;
		// Read the N, turn a rigid square clockwise, let the Z register.
		// Only after the rotation do the axes diverge to match the viewport.
		const angle = 90 * ease(elapsed, 225, 772);
		const reach = ease(elapsed, 910, 1375);
		const width = weight + h * 0.52 * ease(elapsed, 1070, 1450);
		const half = (size + (w + 6 - size) * reach) / 2;
		const axis = (size + (h + 6 - size) * reach - width) / 2;
		const joint = half - weight / 2;
		path.setAttribute(
			"transform",
			`translate(${w / 2} ${h / 2}) rotate(${angle})`,
		);
		path.setAttribute(
			"d",
			`M${-axis} ${half}V${-half} M${-axis} ${-joint}L${axis} ${joint} M${axis} ${-half}V${half}`,
		);
		ink.setAttribute("stroke-width", String(weight));
		ink.setAttribute("opacity", String(1 - ease(elapsed, 978, 1220)));
		cut.setAttribute("stroke-width", String(width));
		frame = requestAnimationFrame(draw);
	};
	document.body.append(cover);
	document.body.classList.add("opening-now");
	window.addEventListener("keydown", stop);
	window.addEventListener("pointerdown", stop);
	window.addEventListener("pagehide", stop);
	draw(previous);
	return stop;
}
