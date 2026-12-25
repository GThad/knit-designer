/**
 * Whether a value is a plain object: an object that isn't `null` or an array.
 *
 * @param value - The value to check.
 * @returns `true` for an object other than `null` or an array.
 */
export const isObject = (
	value: unknown,
): value is Readonly<Record<string, unknown>> =>
	typeof value === "object" && value !== null && !Array.isArray(value);
