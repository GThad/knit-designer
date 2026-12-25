/** How serious a diagnostic is: errors block what depends on them, warnings never do. */
type Severity = "error" | "warning";

/** A problem found in a pattern, pointing at where in the document it comes from. */
export interface Diagnostic {
	/** How serious the problem is. */
	readonly severity: Severity;
	/** The rule that found it, such as `format/shape`: stable, for code to match on. */
	readonly rule: string;
	/** What is wrong, for people. */
	readonly message: string;
	/** Where it is, as a JSON Pointer into the document; the empty string is the whole document. */
	readonly path: string;
}
