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

/**
 * The pull request description in a GitHub Actions `pull_request` event
 * payload (the JSON file at `GITHUB_EVENT_PATH`). A description left empty is
 * `null` in the payload and comes back as `""`; a payload without a pull
 * request gives `undefined`.
 */
export const eventBody = (event: unknown): string | undefined => {
	if (
		typeof event !== "object" ||
		event === null ||
		!("pull_request" in event)
	) {
		return;
	}
	const { pull_request: pullRequest } = event;
	if (typeof pullRequest !== "object" || pullRequest === null) {
		return;
	}
	if ("body" in pullRequest && typeof pullRequest.body === "string") {
		return pullRequest.body;
	}
	return "";
};
