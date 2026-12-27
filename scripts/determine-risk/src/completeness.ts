// Whether CODEOWNERS owns every file that is repository tooling or public. The
// gate treats an owned file as high risk, so a new file of one of these kinds
// that nobody owns would slip through to the judge.

import { ownedFiles, parseCodeowners } from "./codeowners.ts";

// Shapes of file that must be owned wherever they appear. The owner is a
// placeholder: only the patterns matter.
const POLICY_SHAPES = parseCodeowners(`
*.config.* @policy
tsconfig*.json @policy
package.json @policy
*.yml @policy
*.yaml @policy
AGENTS.md @policy
CLAUDE.md @policy
README.md @policy
/.* @policy
/.npmrc @policy
/.pnpmfile.cjs @policy
/.vscode/ @policy
/.devcontainer/ @policy
*.sh @policy
Dockerfile* @policy
Makefile @policy
`);

/**
 * The files of a repository's tracked files that are of a shape CODEOWNERS
 * must own (configuration, manifests, workflows, agent instructions and
 * READMEs), but doesn't.
 *
 * @param codeowners - The text of the CODEOWNERS file.
 * @param files - The repository's tracked files.
 * @returns The files that match a shape and aren't owned.
 */
export const unownedPolicyFiles = (
	codeowners: string,
	files: readonly string[],
): string[] => {
	const shaped = ownedFiles(POLICY_SHAPES, files);
	const owned = new Set(ownedFiles(parseCodeowners(codeowners), shaped));
	return shaped.filter((file) => !owned.has(file));
};
