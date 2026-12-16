# Prototype (design reference)

This is the source of the interactive app prototype, a Claude Design canvas
("App prototype v23: a men's vest in inches"):

- `project/Main.dc.html`: the prototype itself, with its UI, data model and logic
- `project/canvas.json`: the canvas layout and the design notes attached to it (what changed in
  each version, and the assumptions made)

**This is a design reference, not app code.** It shows the intended UX and lets you try the
interactions. It only runs inside the Claude Design canvas runtime, so it won't open on its own.

Its **geometry, sizing and stitch-derivation code** is the part worth keeping. That covers piece
outlines and shape editing, measurement tables and grading, and deriving stitches and rows from
shapes and gauge. Port that code into the app's TypeScript packages, rewritten to the
architecture in [../architecture.md](../architecture.md) and covered by tests. Don't ship it,
import it or copy it in as-is. Everything else in the file, such as its UI, styling and state
handling, is a sketch of the UX.

Copied from the canvas artifact at version `1797389502-999a`. If the prototype changes, copy
in a fresh version instead of editing these files.
