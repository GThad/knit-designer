/** How serious a diagnostic is. Errors block what depends on them; warnings never do. */
type Severity = "error" | "warning";

/** A problem found in a pattern, pointing at where in the document it comes from. */
export interface Diagnostic {
	readonly severity: Severity;
	/** The rule that produced it, such as `format/shape`. */
	readonly rule: string;
	readonly message: string;
	/** A JSON Pointer into the document; the empty string is the whole document. */
	readonly path: string;
}
