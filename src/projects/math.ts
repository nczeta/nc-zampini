export const clamp = (n: number) => Math.max(0, Math.min(1, n));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export function ease(n: number) {
	const t = clamp(n);
	return t * t * (3 - 2 * t);
}
export function random(seed: number) {
	let value = seed;
	return () => {
		value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
		return value / 4294967296;
	};
}
export type Point = { x: number; y: number; light: number };

// Partition both clouds along the same axis down to individual glyphs.
// Only the layout pass sorts. The renderer follows the resulting indices.
export function match(from: Point[], to: Point[]) {
	if (from.length !== to.length) throw Error("Mismatched glyph count");
	const result: Point[] = [];
	function split(ids: number[], dest: Point[], vertical: boolean) {
		if (ids.length === 1) {
			result[ids[0]] = dest[0];
			return;
		}
		const key = vertical ? "y" : "x";
		ids.sort((a, b) => from[a][key] - from[b][key]);
		dest.sort((a, b) => a[key] - b[key]);
		const mid = ids.length >> 1;
		split(ids.slice(0, mid), dest.slice(0, mid), !vertical);
		split(ids.slice(mid), dest.slice(mid), !vertical);
	}
	if (from.length)
		split(
			from.map((_, i) => i),
			to.slice(),
			true,
		);
	return result;
}

export const end = 5;
export const hold = 0.205;
export function rainPose(p: number) {
	return p === 0 ? 0 : p >= end - hold ? end : -1;
}
export function timeline(p: number) {
	const section = Math.min(4, Math.floor(p));
	const local = p - section;
	const begin = section === 0 ? 0 : hold;
	const finish = 1 - hold;
	return { section, t: clamp((local - begin) / (finish - begin)) };
}
export function visibility(distance: number) {
	return 1 - ease((Math.abs(distance) - hold + 0.04) / 0.125);
}

// Analytic critically damped step. Speed is in chapters per second.
// Limiting the chasing distance bounds velocity on wheel bursts without
// intercepting, slowing or altering the browser's own scroll position.
export class Playhead {
	value = 0;
	velocity = 0;
	reset(p: number) {
		this.value = p;
		this.velocity = 0;
	}
	step(raw: number, seconds: number) {
		const dt = Math.min(1 / 30, Math.max(0, seconds));
		const omega = 18;
		const gap = this.value - raw;
		const error = Math.max(-0.3, Math.min(0.3, gap));
		const combined = this.velocity + omega * error;
		const decay = Math.exp(-omega * dt);
		const movement = (error + combined * dt) * decay - error;
		this.velocity = (this.velocity - omega * combined * dt) * decay;
		this.value = Math.min(end, Math.max(0, this.value + movement));
		if (
			Math.abs(this.value - raw) < 0.000003 &&
			Math.abs(this.velocity) < 0.00008
		)
			this.reset(raw);
		return this.value;
	}
}
