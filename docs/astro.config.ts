import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";

// https://starlight.astro.build/reference/configuration/
export default defineConfig({
	integrations: [
		starlight({
			title: "Knit Designer",
			description:
				"Documentation for Knit Designer, a desktop app for designing hand-knit garments.",
			social: [
				{
					icon: "github",
					label: "GitHub",
					href: "https://github.com/GThad/knit-designer",
				},
			],
			// Two top-level sections, each listing the pages in its folder of
			// src/content/docs/ automatically. A subfolder becomes a group of its
			// own, listed here so it gets a label: Starlight would label it with
			// the folder's name.
			sidebar: [
				{
					label: "User Guide",
					items: [{ autogenerate: { directory: "user" } }],
				},
				{
					label: "Developer Guide",
					items: [
						{ slug: "developer" },
						{
							label: "Pattern",
							items: [{ autogenerate: { directory: "developer/pattern" } }],
						},
					],
				},
			],
		}),
	],
});
