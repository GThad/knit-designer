import { defineCollection } from "astro:content";
import { docsLoader } from "@astrojs/starlight/loaders";
import { docsSchema } from "@astrojs/starlight/schema";

// biome-ignore lint/style/useNamingConvention: Astro reads the collections from an export with this name.
export const collections = {
	docs: defineCollection({ loader: docsLoader(), schema: docsSchema() }),
};
