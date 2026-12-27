import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app.tsx";

const CONTAINER = document.querySelector("#root");
if (CONTAINER === null) {
	throw new Error("The page has no #root element.");
}

createRoot(CONTAINER).render(
	<StrictMode>
		<App />
	</StrictMode>,
);
