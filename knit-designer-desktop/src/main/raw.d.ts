// Vite's `?raw` imports give a file's text.
declare module "*?raw" {
	const text: string;
	// biome-ignore lint/style/noDefaultExport: Vite gives a ?raw import's text as its default export.
	export default text;
}
