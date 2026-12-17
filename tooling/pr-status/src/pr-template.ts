const htmlComment = /<!--[\s\S]*?-->/gu;
const heading = /^## (?<name>.+)$/gmu;

const sectionsOf = (markdown: string): Map<string, string> => {
	const sections = new Map<string, string>();
	const matches = [...markdown.matchAll(heading)];
	for (const [index, match] of matches.entries()) {
		const start = match.index + match[0].length;
		const end = matches[index + 1]?.index ?? markdown.length;
		const { name = "" } = match.groups ?? {};
		sections.set(name.trim(), markdown.slice(start, end));
	}
	return sections;
};

/**
 * Lists what a pull request description is missing compared with the
 * template: every `## ` heading of the template must be present, with text
 * under it other than the template's placeholder comments.
 */
export const templateProblems = (template: string, body: string): string[] => {
	const filled = sectionsOf(body);
	const problems: string[] = [];
	for (const name of sectionsOf(template).keys()) {
		const content = filled.get(name);
		if (content === undefined) {
			problems.push(`Missing section "## ${name}".`);
		} else if (content.replace(htmlComment, "").trim() === "") {
			problems.push(`Section "## ${name}" is empty.`);
		}
	}
	return problems;
};
