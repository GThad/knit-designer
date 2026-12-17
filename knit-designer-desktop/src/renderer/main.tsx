import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app.tsx";

const container = document.querySelector("#root");
if (container === null) {
	throw new Error("The page has no #root element.");
}

createRoot(container).render(
	<StrictMode>
		<App />
	</StrictMode>,
);
