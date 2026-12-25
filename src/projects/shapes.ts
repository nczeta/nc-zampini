// In the original coordinate systems. These paths serve as sampling masks only.
export const shapes = [
	{ box: [-1, -1, 2, 2], path: "M-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0" },
	// ie74/messe-openday, brand-mark.svg, foreground (GPL-3.0).
	{
		box: [93, 161, 326, 190],
		path: "M93 351V165h58v24c13-18 33-28 59-28 29 0 50 12 62 34 16-22 39-34 70-34 49 0 77 30 77 80v110h-62V249c0-29-12-44-35-44-24 0-39 18-39 46v100h-62V249c0-29-12-44-35-44-24 0-39 18-39 46v100Z",
	},
	// RUNE, frontend/index.html, loader-svg. Original axes and endpoints.
	{
		box: [25, 5, 56, 130],
		path: "M30 10L30 130 M30 10L72 34 M72 34L30 60 M30 62L76 130",
		stroke: 9,
	},
	{
		box: [0, 0, 120, 98],
		path: "M3 3V95H117 M15 75L39 49L55 61L78 25L91 35L114 8",
		stroke: 5,
	},
];
