// A row of glyphs becomes a single texture. Instance data is x, y, light,
// glyph index. No image of a project is stored in either rendering path.
export interface Sprites {
	resize(w: number, h: number, dpr: number, atlas: HTMLCanvasElement): void;
	draw(data: Float32Array, n: number): void;
	destroy(): void;
}

export function sprites(
	canvas: HTMLCanvasElement,
	capacity: number,
): Sprites | null {
	const gl = canvas.getContext("webgl2", {
		alpha: false,
		antialias: false,
		depth: false,
		stencil: false,
		preserveDrawingBuffer: true,
	});
	if (gl) return batch(gl, capacity);
	const ctx = canvas.getContext("2d");
	if (!ctx) return null;
	let atlas: HTMLCanvasElement,
		size = 0,
		tile = 0;
	return {
		resize(w, h, dpr, texture) {
			canvas.width = Math.round(w * dpr);
			canvas.height = Math.round(h * dpr);
			ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
			atlas = texture;
			tile = atlas.height;
			size = tile / dpr;
		},
		draw(data, n) {
			ctx.clearRect(0, 0, canvas.width, canvas.height);
			for (let j = 0; j < n * 4; j += 4) {
				ctx.globalAlpha = data[j + 2];
				ctx.drawImage(
					atlas,
					data[j + 3] * tile,
					0,
					tile,
					tile,
					data[j] - size / 2,
					data[j + 1] - size / 2,
					size,
					size,
				);
			}
			ctx.globalAlpha = 1;
		},
		destroy() {},
	};
}

function batch(gl: WebGL2RenderingContext, capacity: number): Sprites {
	const program = gl.createProgram();
	const buffer = gl.createBuffer();
	const texture = gl.createTexture();
	if (!program || !buffer || !texture)
		throw Error("Missing graphics resources");
	function attach(type: number, source: string) {
		const shader = gl.createShader(type);
		if (!shader) throw Error("Shader allocation");
		gl.shaderSource(shader, source);
		gl.compileShader(shader);
		gl.attachShader(program, shader);
		gl.deleteShader(shader);
	}
	attach(
		gl.VERTEX_SHADER,
		`#version 300 es
    layout(location=0) in vec4 instance;
    uniform vec4 layoutPx;
    out vec2 uv;
    out float light;
    void main(){
      vec2 corner=vec2(gl_VertexID & 1,gl_VertexID >> 1);
      vec2 pixel=instance.xy+(corner-.5)*layoutPx.z;
      gl_Position=vec4((pixel/layoutPx.xy-.5)*vec2(2.,-2.),0.,1.);
      uv=vec2((instance.w+corner.x)/layoutPx.w,corner.y);
      light=instance.z;
    }`,
	);
	attach(
		gl.FRAGMENT_SHADER,
		`#version 300 es
    precision highp float;
    uniform sampler2D atlas;
    in vec2 uv;
    in float light;
    out vec4 color;
    void main(){
      float a=texture(atlas,uv).a*light;
      color=vec4(a);
    }`,
	);
	gl.linkProgram(program);
	if (!gl.getProgramParameter(program, gl.LINK_STATUS))
		throw Error(gl.getProgramInfoLog(program) || "Glyph shader");
	gl.useProgram(program);
	const layout = gl.getUniformLocation(program, "layoutPx");
	gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
	gl.bufferData(gl.ARRAY_BUFFER, capacity * 16, gl.DYNAMIC_DRAW);
	gl.enableVertexAttribArray(0);
	gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
	gl.vertexAttribDivisor(0, 1);
	gl.bindTexture(gl.TEXTURE_2D, texture);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
	gl.enable(gl.BLEND);
	gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
	gl.clearColor(9 / 255, 9 / 255, 9 / 255, 1);
	return {
		resize(w, h, dpr, atlas) {
			gl.canvas.width = Math.round(w * dpr);
			gl.canvas.height = Math.round(h * dpr);
			gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
			gl.uniform4f(
				layout,
				w,
				h,
				atlas.height / dpr,
				atlas.width / atlas.height,
			);
			gl.texImage2D(
				gl.TEXTURE_2D,
				0,
				gl.RGBA,
				gl.RGBA,
				gl.UNSIGNED_BYTE,
				atlas,
			);
		},
		draw(data, n) {
			gl.clear(gl.COLOR_BUFFER_BIT);
			gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 4);
			gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
		},
		destroy() {
			gl.deleteTexture(texture);
			gl.deleteBuffer(buffer);
			gl.deleteProgram(program);
		},
	};
}
