// TextEncoder and TextDecoder are globals in every runtime pattern-core runs
// in (browsers, workers, Node, Deno, Bun), but TypeScript declares them only in
// its DOM library and @types/node, which pattern-core leaves out so that it
// can't use any other DOM or Node API. So it declares the parts it uses.

interface TextDecoder {
	readonly decode: (input: Uint8Array) => string;
}

// biome-ignore lint/style/useNamingConvention: the runtime's global is named TextDecoder.
declare const TextDecoder: new (
	label?: string,
	options?: { readonly fatal?: boolean },
) => TextDecoder;

interface TextEncoder {
	readonly encode: (input: string) => Uint8Array;
}

// biome-ignore lint/style/useNamingConvention: the runtime's global is named TextEncoder.
declare const TextEncoder: new () => TextEncoder;
