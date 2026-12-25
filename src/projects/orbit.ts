import { clamp, ease, hold, random, type Point } from "./math";
import type { Layout } from "./targets";

const tau = Math.PI * 2;
const release = 0.34;
const arrival = 2.05;

const landed = 1 - hold;

// Angular neighbours on the ring travel to neighbouring sectors on Mars.
// Sort the destination only on resize. On departure, the current phase
// is just a circular offset into this list, even after many revolutions.
export class Orbit {
	private slots: number[] = [];
	private particles = new Float32Array(0);
	private offsets = new Float32Array(0);
	private elapsed = 0;
	private phase = 0;
	private last = 0;
	private previous = -1;
	private cursor = { x: 0, y: 0, active: false };

	pointer(x: number, y: number, active: boolean) {
		this.cursor.x = x;
		this.cursor.y = y;
		this.cursor.active = active;
	}

	resize(planet: Point[], { w, h, stack, top, bottom }: Layout) {
		const count = planet.length;
		const cx = w * (stack ? 0.46 : 0.267),
			cy = stack ? (top + bottom) / 2 : h * (h < 560 ? 0.54 : 0.5);
		const angles = planet.map(
			({ x, y }) => (Math.atan2(y - cy, x - cx) + tau) % tau,
		);
		this.slots = angles.map((_, i) => i).sort((a, b) => angles[a] - angles[b]);
		const rand = random(824);
		// One fixed phase, radial variation, entry delay and luminance per glyph.
		const particles = new Float32Array(count * 4);
		for (let i = 0; i < count; i++) {
			const k = i * 4;
			particles[k] = (tau * (i + rand())) / count;
			particles[k + 1] = rand() + rand() - 1;
			particles[k + 2] = rand();
			particles[k + 3] = 0.026 + 0.85 * rand() ** 5;
		}
		this.particles = particles;
		this.offsets = new Float32Array(count * 2);
		this.last = 0;
		this.previous = -1;
	}

	// A partial scroll may stop halfway through the entrance. Let the
	// streams finish spreading out, even with no more scroll events.
	moving(p: number) {
		return p < release || (p < landed && this.elapsed < arrival);
	}
	opacity(p: number) {
		return ease((this.elapsed - 0.54) / 1.16) * (1 - ease(p / 0.19));
	}

	update(
		p: number,
		now: number,
		layout: Layout,
		points: Float64Array | Float32Array,
		order: Uint16Array,
	) {
		const { w, h, font } = layout;
		const { cursor, offsets, particles, slots } = this;
		const count = slots.length;
		if (p > 0 && this.previous <= 0) {
			const shift = Math.round((count * this.phase) / tau);
			for (let i = 0; i < count; i++) order[i] = slots[(i + shift) % count];
		}
		if (this.previous >= release && this.elapsed === arrival && p >= release)
			return;
		const dt =
			this.last && this.moving(this.previous)
				? clamp((now - this.last) / 45) * 0.045
				: 0;
		// Never race the entrance clock to catch a wheel burst. If the
		// user scrolls early, the streams bend directly towards Mars.
		const free = 1 - ease(p / release);
		if (p >= landed || (this.previous < 0 && p >= release))
			this.elapsed = arrival;
		else this.elapsed = Math.min(arrival, this.elapsed + dt);
		this.phase = (this.phase + dt * 0.102 * free) % tau;
		this.last = now;
		this.previous = p;
		const portrait = h > w * 1.14;
		const rx = w * (portrait ? 0.37 : 0.363);
		const ry = portrait
			? Math.min(h * 0.252, w * 0.58)
			: Math.min(h * 0.215, w * 0.227);
		const tilt = portrait ? -0.115 : -Math.min(0.165, (0.26 * h) / w);
		const co = Math.cos(tilt),
			si = Math.sin(tilt);
		const sensitivity = Math.max(58, Math.min(144, Math.min(w, h) * 0.155));
		const radiusSquared = cursor.active ? sensitivity * sensitivity : 0;
		const respond = 1 - Math.exp(-dt / (cursor.active ? 0.068 : 0.16));
		const entering = this.elapsed < arrival;
		for (let i = 0; i < count; i++) {
			const k = i * 4;
			const lane = particles[k + 1],
				seed = particles[k + 2];
			const travel = entering ? ease((this.elapsed - 0.64 * seed) / 1.41) : 1;
			const angle =
				Math.PI +
				(particles[k] - Math.PI) * travel +
				this.phase +
				lane * 0.085 * Math.sin(2 * this.phase + seed * 3);
			const cos = Math.cos(angle),
				sin = Math.sin(angle);
			const depth =
				1 +
				lane * (0.22 + 0.055 * sin) +
				0.042 * Math.sin(3 * angle + seed * 3);
			const u = rx * depth * cos;
			const v = ry * depth * sin;
			let x = w * 0.5 + u * co - v * si;
			let y = h * 0.5 + u * si + v * co;
			if (travel < 1) {
				// Fan out from the left edge along opposite arcs. The cubic
				// approach has zero residual velocity once a particle is in orbit.
				const tail = 1 - travel;
				x -= (w * 0.5 - rx * 0.69 + font * 2) * tail * tail * tail;
				y += ry * tail * (lane * 0.51 + 0.22 * Math.sin(6 * seed + travel * 4));
			}
			const vx = x - cursor.x,
				vy = y - cursor.y;
			const squared = vx * vx + vy * vy;
			let push = 0;
			if (squared < radiusSquared) {
				const d = Math.sqrt(squared);
				// Contact's quadratic falloff and exponential recovery, applied
				// relative to the moving ellipse so the phase is never disturbed.
				push =
					(sensitivity * (0.32 + 0.22 * seed) * (1 - d / sensitivity) ** 2) /
					(d + 5);
			}
			const j = i * 2;
			offsets[j] += (vx * push - offsets[j]) * respond;
			offsets[j + 1] += (vy * push - offsets[j + 1]) * respond;
			points[k] = x + offsets[j] * free;
			points[k + 1] = y + offsets[j + 1] * free;
			points[k + 2] =
				particles[k + 3] *
				(0.82 + 0.18 * sin) *
				(1 - 0.58 * (1 - travel) * free);
		}
	}
}
