import { matrix } from "./hover/matrix";
import { halftones } from "./contact/halftone";
import { showcase } from "./projects/scroll";

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let controller = new AbortController();
function start() {
	controller.abort();
	controller = new AbortController();
	const { signal } = controller;
	if (reduced.matches) return;
	const mode = document.body.className;
	if (mode === "contact") halftones(signal);
	if (mode === "projects") {
		for (const link of document.querySelectorAll<HTMLAnchorElement>(".matrix"))
			matrix(link, signal);
		showcase(signal);
	}
}
start();
reduced.addEventListener("change", () => start());
window.addEventListener("pagehide", (event) => {
	if (!event.persisted) controller.abort();
});
window.addEventListener("pageshow", (event) => {
	if (event.persisted) window.dispatchEvent(new Event("resize"));
});
