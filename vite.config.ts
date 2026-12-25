import { defineConfig, type Connect } from "vite";
import { page } from "./src/layout";

const routes: Connect.NextHandleFunction = (req, _res, next) => {
	if (req.url)
		req.url = req.url.replace(
			/^\/(projects|contact)(?=\?|$)/,
			"/$1/index.html",
		);
	next();
};
export default defineConfig({
	appType: "mpa",
	plugins: [
		{
			name: "portfolio-pages",
			configureServer(server) {
				server.middlewares.use(routes);
			},
			configurePreviewServer(server) {
				server.middlewares.use(routes);
			},
			transformIndexHtml: {
				order: "pre",
				handler(html, ctx) {
					const route = ctx.path.split("/")[1];
					const { title, content, id } = page(route);
					return html
						.replaceAll("__TITLE__", title)
						.replace("__PAGE__", id)
						.replace("<!--layout-->", () => content);
				},
			},
		},
	],
	build: {
		rollupOptions: {
			input: ["index.html", "projects/index.html", "contact/index.html"],
		},
	},
});
