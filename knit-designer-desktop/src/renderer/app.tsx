import { FORMAT_VERSION } from "@knit-designer/pattern-core";
import { useEffect, useState } from "react";

const text = {
	title: "Knit Designer",
	formatVersion: "Pattern format version",
	appVersion: "App version",
	loading: "…",
	unknown: "unknown",
};

export const App = () => {
	const [appVersion, setAppVersion] = useState(text.loading);

	useEffect(() => {
		globalThis.knit.getAppVersion().then(setAppVersion, () => {
			setAppVersion(text.unknown);
		});
	}, []);

	return (
		<main>
			<h1>{text.title}</h1>
			<p>{`${text.formatVersion} ${FORMAT_VERSION}`}</p>
			<p>{`${text.appVersion} ${appVersion}`}</p>
		</main>
	);
};
