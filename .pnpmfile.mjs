// TypeDoc reads code through TypeScript's compiler API, which TypeScript 7
// no longer ships, so TypeDoc gets TypeScript 6 of its own. pnpm links a peer
// dependency to the version the workspace uses, so the peer becomes a
// dependency here.
const TYPEDOC_TYPESCRIPT = "6.0.3";

// biome-ignore lint/style/useNamingConvention: pnpm reads the hooks from an export with this name.
export const hooks = {
	readPackage: (manifest) => {
		if (manifest.name !== "typedoc") {
			return manifest;
		}
		const { typescript: _, ...peerDependencies } =
			manifest.peerDependencies ?? {};
		return {
			...manifest,
			peerDependencies,
			dependencies: {
				...manifest.dependencies,
				typescript: TYPEDOC_TYPESCRIPT,
			},
		};
	},
};
