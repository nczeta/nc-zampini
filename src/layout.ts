import { readFileSync } from "node:fs";
import { bio, closing, contacts, nav, projects } from "./content";
import { shapes } from "./projects/shapes";

function roll(text: string, href: string) {
	const letters = Array.from(
		text,
		(letter, i) =>
			`<span aria-hidden="true" data-letter="${letter}" style="--i:${i}"></span>`,
	).join("");
	return `<a href="${href}" class="roll" aria-label="${text}">${letters}</a>`;
}
const back = `<header>${roll(nav.home, "/")}</header>`;
const about = `<main><div class="page-copy">
  <h1>${bio.name}</h1>
  <p>${bio.description}</p>
  <nav>${roll(nav.projects, "/projects")}${roll(nav.contact, "/contact")}</nav>
</div></main><footer>${bio.rights}</footer>`;

// Static versions are in the initial document. Motion progressively enhances them.
function still(i: number) {
	const { box, path, stroke } = shapes[i];
	const [x, y, w, h] = box;
	const factor = 420 / Math.max(w, h);
	const u = 11;
	const paint = stroke
		? `stroke="url(#ink${i})" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" fill="none"`
		: `fill="url(#ink${i})"`;
	return `<svg class="still" aria-hidden="true" viewBox="0 0 ${w * factor} ${h * factor}">
   <defs><pattern id="ink${i}" patternUnits="userSpaceOnUse" width="${u * 5}" height="${u * 2}" patternTransform="translate(${x} ${y}) scale(${1 / factor})">
    <text fill="white" style="font:500 ${u}px monospace;letter-spacing:0" y="${u * 0.85}">7X01#=8@<tspan x="0" dy="${u}">+4/N:9*A</tspan></text>
   </pattern></defs><path transform="scale(${factor}) translate(${-x} ${-y})" d="${path}" ${paint}/></svg>`;
}
const showcase = `${back}<main><h1 class="sr">${nav.projects}</h1>
  <div class="track"><div class="stage">
    <canvas aria-hidden="true"></canvas>
    <div class="orbit-intro">
      <p>A home for what I've built so far.</p>
      <span class="orbit-cue" aria-hidden="true">SCROLL DOWN</span>
    </div>
    ${projects
			.map(
				(
					{ title, description, url, action },
					i,
				) => `<article aria-labelledby="name${i}">${still(i)}
      <div class="copy">
        <h2 id="name${i}">${title}</h2><p>${description}</p>
        <a class="matrix" href="${url}" target="_blank" rel="noopener noreferrer" aria-label="${action} — ${title}"><span aria-hidden="true">${action}</span></a>
      </div></article>`,
			)
			.join("")}
    <p class="closing">${closing}</p>
  </div></div></main>`;

const address = `${back}<main><h1 class="sr">${nav.contact}</h1>
  ${contacts
		.map(({ icon, url, name }) => {
			const svg = readFileSync(
				`node_modules/bootstrap-icons/icons/${icon}.svg`,
				"utf8",
			);
			const d = svg.match(/<path d="([^"]+)"/)?.[1];
			if (!d) throw new Error(`Missing silhouette ${icon}`);
			return `<a class="channel" href="${url}" ${url.startsWith("http") ? 'target="_blank" rel="noopener noreferrer"' : ""}>
      <div class="symbol" aria-hidden="true">
        <svg viewBox="0 0 16 16">
          <defs><pattern id="${icon}" width=".4" height=".4" patternUnits="userSpaceOnUse"><circle cx=".2" cy=".2" r=".166" /></pattern></defs>
          <path fill="url(#${icon})" d="${d}"/>
        </svg><canvas></canvas>
      </div>
      <span class="curtain">${name}</span></a>`;
		})
		.join("")}</main>`;

export function page(route: string) {
	if (route === "projects")
		return {
			title: bio.name,
			content: showcase,
			id: "projects",
		};
	if (route === "contact")
		return {
			title: bio.name,
			content: address,
			id: "contact",
		};
	return { title: bio.name, content: about, id: "home" };
}
