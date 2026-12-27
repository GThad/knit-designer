import { FORMAT_VERSION } from "@knit-designer/pattern-core";
import { useEffect, useState } from "react";

const TEXT = {
	title: "Knit Designer",
	formatVersion: "Pattern format version",
	appVersion: "App version",
	loading: "…",
	unknown: "unknown",
};

export function App() {
	const [appVersion, setAppVersion] = useState(TEXT.loading);

	useEffect(() => {
		globalThis.knit.getAppVersion().then(setAppVersion, () => {
			setAppVersion(TEXT.unknown);
		});
	}, []);

	return (
		<main>
			<h1>{TEXT.title}</h1>
			<p>{`${TEXT.formatVersion} ${FORMAT_VERSION}`}</p>
			<p>{`${TEXT.appVersion} ${appVersion}`}</p>
		</main>
	);
}
