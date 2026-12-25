import { clamp, random, type Point } from "./math";
import { shapes } from "./shapes";

export type Layout = {
	w: number;
	h: number;
	stack: boolean;
	top: number;
	bottom: number;
	font: number;
};
export function rain(count: number, { w, h, font }: Layout) {
	const rand = random(177);
	const columns = Math.max(9, Math.round(w / (font * 1.72)));
	const points = [];
	for (let i = 0; i < columns; i++) {
		const length = Math.floor((count - points.length) / (columns - i));
		const y = rand(),
			speed = 0.074 + rand() * 0.195;
		const pitch = Math.min(0.88 / length, (font * 1.27) / h);
		const luminance = 0.32 + 0.68 * rand();
		for (let j = 0; j < length; j++) {
			const trail = 1 - j / length;
			points.push({
				x: ((i + 0.5) * w) / columns,
				y: ((y - j * pitch + 1) % 1) * h,
				speed,
				light:
					j === 0 ? 1 : 0.04 + trail ** 1.45 * luminance * (0.5 + 0.5 * rand()),
			});
		}
	}
	return points;
}

// Orthographic hemisphere with a raking light, polar cap and layered albedo.
function mars(x: number, y: number) {
	const z = Math.sqrt(Math.max(0, 1 - x * x - y * y));
	const u = Math.atan2(x, z),
		v = Math.asin(Math.min(1, Math.max(-1, y)));
	const bend = 4 * Math.sin(u * 3 + v * 5) + 1.8 * Math.sin(v * 17 - u * 6);
	const terrain =
		Math.sin(u * 6 + v * 13 + bend) +
		0.62 * Math.cos(v * 24 - u * 4 + bend) +
		0.36 * Math.sin(37 * u + 45 * v);
	const albedo = 0.79 + 0.145 * terrain + (v < -1.02 ? 0.32 : 0);
	const sun = Math.max(0, -0.55 * x - 0.48 * y + 0.68 * z);
	return clamp(0.085 + (0.97 * sun ** 0.84 + 0.23 * (1 - z) ** 3) * albedo);
}

export function target(index: number, count: number, layout: Layout) {
	const { w, h, stack, top, bottom, font } = layout;
	const rand = random(422 + index);
	const {
		box: [x0, y0, bw, bh],
		path,
		stroke,
	} = shapes[index];
	const cx =
		w * (stack ? (index % 2 ? 0.54 : 0.46) : index % 2 ? 0.735 : 0.267);
	const cy = stack ? (top + bottom) / 2 : h * (h < 560 ? 0.54 : 0.5);
	const available = stack ? bottom - top : h * 0.655;
	const width = Math.min(w * (stack ? 0.77 : 0.415), (available * bw) / bh);
	const height = (width * bh) / bw;
	const factor = width / bw;
	const mask = document
		.createElement("canvas")
		.getContext("2d", { willReadFrequently: true });
	if (!mask) throw Error("Mask unavailable");
	mask.canvas.width = Math.ceil(width) + 2;
	mask.canvas.height = Math.ceil(height) + 2;
	mask.setTransform(factor, 0, 0, factor, -x0 * factor, -y0 * factor);
	const outline = new Path2D(path);
	if (stroke) {
		mask.lineCap = "round";
		mask.lineJoin = "round";
		mask.lineWidth = stroke;
		mask.stroke(outline);
	} else mask.fill(outline);
	const pixels = mask.getImageData(0, 0, mask.canvas.width, mask.canvas.height);
	let cloud: Point[] = [];
	// Equal spacing across each row. Tune the sampling pitch, never the number of identities.
	let pitch = Math.max(font * 1.06, Math.sqrt((width * height * 0.9) / count));
	for (let pass = 0; pass < 4; pass++) {
		const cols = Math.max(2, Math.round(width / (pitch * 0.75)));
		const rows = Math.max(2, Math.round(height / pitch));
		cloud = [];
		for (let j = 0; j < rows; j++) {
			const y = (j + 0.5) / rows;
			for (let i = 0; i < cols; i++) {
				const x = (i + 0.5) / cols;
				const k = Math.floor(y * height) * pixels.width + Math.floor(x * width);
				if (pixels.data[k * 4 + 3] < 100) continue;
				const light =
					index === 0
						? mars(2 * x - 1, 2 * y - 1)
						: 0.76 + 0.22 * rand() + 0.06 * Math.sin(7 * x + 4 * y);
				cloud.push({
					x: cx + (x - 0.5) * width,
					y: cy + (y - 0.5) * height,
					light,
				});
			}
		}
		if (cloud.length <= count) break;
		pitch *= Math.sqrt(cloud.length / count) * 1.02;
	}
	if (cloud.length > count) {
		const original = cloud;
		cloud = Array.from(
			{ length: count },
			(_, i) => original[Math.floor((i * original.length) / count)],
		);
	}
	// Scatter the surplus within the visual column. Keep the letter counters clear.
	while (cloud.length < count) {
		const u = rand() - 0.5,
			v = rand() - 0.5;
		const x = u * w * (stack ? 0.84 : 0.457),
			y = v * available * 1.16;
		const ix = Math.floor(x + width / 2),
			iy = Math.floor(y + height / 2);
		if (
			ix >= 0 &&
			iy >= 0 &&
			ix < width &&
			iy < height &&
			pixels.data[(iy * pixels.width + ix) * 4 + 3] > 100
		)
			continue;
		const falloff = (1 - 4 * u * u) * (1 - 4 * v * v);
		cloud.push({
			x: cx + x,
			y: cy + y,
			light: 0.004 + (0.025 + 0.18 * rand() ** 6) * falloff,
		});
	}
	return cloud;
}
