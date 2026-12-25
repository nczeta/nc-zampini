import type { Sprites } from "./sprites";
import {
	clamp,
	ease,
	match,
	mix,
	random,
	timeline,
	end,
	rainPose,
	type Point,
} from "./math";
import { rain, target, type Layout } from "./targets";

const alphabet = "01XYZ+%-=4*3@#&7835$<>/[]{}?NZ9";
const glyphCount = (area: number) =>
	Math.round(Math.max(540, Math.min(3900, area / 450)));
export class Field {
	private count = 0;
	private resting = -1;
	private seeds = new Float32Array(3900 * 3);
	private atlas = document.createElement("canvas");
	private data = new Float32Array(3900 * 4);
	private columns: { first: number; length: number; slots: number[] }[] = [];
	private output: Sprites;
	// Same four slots as the draw buffer, with fall speed instead of glyph.
	private targets: Float64Array[] = [];
	private order = new Uint16Array(3900);
	private falling = -1;
	private last = 0;
	private layout!: Layout;

	constructor(output: Sprites) {
		this.output = output;
		const rand = random(31);
		for (let id = 0; id < 3900; id++) {
			this.data[id * 4 + 3] = Math.floor(rand() * alphabet.length);
			this.seeds[id * 3] = rand();
			const angle = rand() * Math.PI * 2;
			this.seeds[id * 3 + 1] = Math.sin(angle);
			this.seeds[id * 3 + 2] = Math.cos(angle);
		}
	}
	resize(layout: Layout) {
		this.layout = layout;
		const { w, h, font } = layout;
		const scale = Math.min(2, devicePixelRatio || 1);
		const tile = Math.ceil(font * scale * 1.52);
		this.atlas.width = tile * alphabet.length;
		this.atlas.height = tile;
		const ink = this.atlas.getContext("2d");
		if (!ink) throw Error("Glyph atlas unavailable");
		ink.font = `500 ${font * scale}px Code,monospace`;
		ink.textAlign = "center";
		ink.textBaseline = "middle";
		ink.fillStyle = "white";
		for (let i = 0; i < alphabet.length; i++)
			ink.fillText(alphabet[i], (i + 0.5) * tile, tile * 0.52);
		this.output.resize(w, h, scale, this.atlas);
		const n = glyphCount(w * h);
		this.count = n;
		const drops = rain(n, layout);
		const planet = target(0, n, layout);
		const clouds: Point[][] = [drops, planet];
		for (let i = 0; i < n; i++) this.order[i] = i;
		// Reserve neighbouring planet slots by rain column now. At lift-off
		// only the vertical wrap index remains to be determined, in linear time.
		const sorted = Array.from(this.order.subarray(0, n)).sort(
			(i, j) => planet[i].x - planet[j].x,
		);
		this.columns = [];
		for (let first = 0; first < n; ) {
			let next = first + 1;
			while (next < n && drops[next].x === drops[first].x) next++;
			const slots = sorted
				.slice(first, next)
				.sort((a, b) => planet[b].y - planet[a].y);
			this.columns.push({ first, length: next - first, slots });
			first = next;
		}
		for (let i = 1; i < 4; i++)
			clouds.push(match(clouds[i], target(i, n, layout)));
		// Distribute the chart back into full-height streams. The two sets of
		// coordinates evolve separately, while each glyph keeps its identity.
		clouds.push(match(clouds[end - 1], drops));
		const align = (v: number) =>
			(Math.round(v * scale - tile / 2) + tile / 2) / scale;
		this.targets = clouds.map((cloud, index) => {
			const points = new Float64Array(n * 4);
			const isRain = index === 0 || index === end;
			for (let i = 0; i < n; i++) {
				const k = i * 4;
				const p = cloud[i];
				points[k] = align(p.x);
				points[k + 1] = isRain ? p.y : align(p.y);
				points[k + 2] = p.light * (index === end ? 0.74 : 1);
				points[k + 3] = "speed" in p ? Number(p.speed) * h : 0;
			}
			return points;
		});
		this.resting = -1;
		this.falling = -1;
		this.bindColumns();
	}
	private bindColumns() {
		const start = this.targets[0];
		for (const { first, length, slots } of this.columns) {
			let bottom = 0;
			for (let k = 1; k < length; k++)
				if (start[(first + k) * 4 + 1] > start[(first + bottom) * 4 + 1])
					bottom = k;
			for (let k = 0; k < length; k++)
				this.order[first + ((bottom + k) % length)] = slots[k];
		}
	}
	private drawRain(pose: number, now: number) {
		const { data, order, count } = this;
		const points = this.targets[pose];
		const h = this.layout.h;
		const entering = this.falling !== pose;
		const dt = entering
			? 0
			: Math.min(45, Math.max(0, now - this.last)) * 0.001;
		this.falling = pose;
		this.last = now;
		for (let i = 0; i < count; i++) {
			const k = i * 4,
				j = pose === 0 ? k : order[i] * 4;
			if (entering) {
				data[k] = points[j];
				data[k + 2] = points[j + 2];
			}
			const y = points[j + 1] + points[j + 3] * dt;
			points[j + 1] = y >= h ? y - h : y;
			data[k + 1] = points[j + 1];
		}
		this.output.draw(data, count);
	}
	render(progress: number, now: number) {
		const rain = rainPose(progress);
		if (this.falling === 0 && rain !== 0) this.bindColumns();
		if (rain !== -1) {
			this.resting = -1;
			this.drawRain(rain, now);
			return;
		}
		// The positions at the instant of departure become the exact endpoints
		// for the next morph. Never wrap individual glyphs mid-transition.
		this.falling = -1;
		const { section, t } = timeline(progress);
		const pose = t === 1 ? section + 1 : t === 0 ? section : -1;
		if (pose >= 0 && pose === this.resting) return;
		this.resting = pose;
		const { w, h, stack } = this.layout;
		const { data, order, seeds, count } = this;
		const a = this.targets[section],
			b = this.targets[section + 1];
		const spread = stack ? w * 0.15 : w * 0.087;
		const lift = stack ? h * 0.075 : h * 0.163;
		const direction = section % 2 ? 1 : -1;
		const bandScale = 1 / (stack ? h * 0.58 : h);
		const axis = stack ? h * 0.32 : h * 0.5;
		for (let i = 0; i < count; i++) {
			const k = i * 4,
				j = order[i] * 4,
				src = section === 0 ? k : j;
			const seed = seeds[i * 3];
			const delay = 0.74 * seed + 0.26 * clamp(a[src + 1] / h);
			// A wider release window lowers peak speed while preserving the wave.
			const f = ease((t - 0.21 * delay) / 0.79);
			if (f === 0 || f === 1) {
				const points = f === 0 ? a : b;
				const index = f === 0 ? src : j;
				data[k] = points[index];
				data[k + 1] =
					points[index + 1] +
					(section === 0 && f === 0 ? a[src + 3] * progress : 0);
				data[k + 2] = points[index + 2];
				continue;
			}
			const arc = Math.sin(Math.PI * f);
			const x = mix(a[src], b[j], f),
				y = mix(a[src + 1], b[j + 1], f);
			const sin = seeds[i * 3 + 1],
				cos = seeds[i * 3 + 2];
			if (section === 0 || section === end - 1) {
				const drift = section === 0 ? a[src + 3] * progress * (1 - f) : 0;
				data[k] =
					x + spread * arc * (0.54 * Math.sin((y / h) * 6) + 0.17 * cos);
				data[k + 1] =
					y +
					drift +
					lift * arc * (0.42 + 0.4 * Math.sin((a[src] / w) * 6) + 0.12 * sin);
			} else {
				const band = y * bandScale;
				const wave = Math.sin((x / w) * 6.28 + band * 2.7 + section * 1.5);
				data[k] =
					x + spread * arc * (0.73 * Math.sin(6.28 * band) + 0.26 * cos);
				data[k + 1] =
					y +
					arc * ((axis - y) * 0.48 + lift * (direction * wave + 0.19 * sin));
			}
			const light = mix(a[src + 2], b[j + 2], f);
			data[k + 2] = clamp(light + arc * (0.26 + 0.54 * seed - light) * 0.87);
		}
		this.output.draw(data, count);
	}
}
