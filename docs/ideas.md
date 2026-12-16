<!-- Converted from the Knitting pattern format spec artifact (docs/spec.html). spec.html is the source; regenerate rather than hand-edit. -->

# Ideas

A verbatim log of ideas, from the Ideas tab of the spec page. Committed scope is in requirements.md.

- 2D rendering
  - Small cosmetic improvements to rendering the charts.
  - No further investment in the 2D loops rendering; it was removed. The purpose of more detailed views is to see how the garment would look realistically, and the 3D view is more realistic. The loops rendering mainly helps when learning specific stitches (how the yarn wraps around itself), which is not the intention of the application: it is for designing knit garments. The knitting chart is better for instructions.
- 3D rendering
  - Add 3d rendering of knit where we could "explode" it to see how things seam together as well.
  - Another 3d rendering style where the garment is laid on a virtual model and we can simulate how it lays in reality and against certain movements.
- Import and export
  - Export a pattern expressed in our data structure into written instructions (i.e. HTML or PDF).
  - Take an existing pattern (say in PDF) and then create the data structure from it.
  - There may be two kinds of import/export: one for hand knitting and one for machine knitting.
  - More "AI-first" import/export: rather than the application implementing import/export in a first-class manner, expose skills and some tools through an MCP, so AI agents can do it instead.
- Sizing and grading
  - Represent the gauge, and multiple sizes, so a pattern has instructions for creating things in multiple sizes.
  - Take a pattern made for a specific size and create different sized patterns for it automatically, in other words, support grading a knit garment.
  - Define aspects of the pattern with math, so instead of fixed sizes we put in desired measurements and the pattern is "recomputed" so different panels are adjusted to fit those measurements.
  - The knitting chart in the software has a size picker for now. Maybe this should be a toggle (showing several sizes on one chart) though, or maybe for chart export we could toggle.
  - Computing exact stitches for in-between sizes (for example between S and M), and grading rules that change across the size range (rule X for S, M and L, rule Y after L). Would need lengths inside expressions, choosing a rule by a condition on a measurement, and min and max. Not supported for now.
- Programmatic creation
  - Similar to the grading thing, programmatic creation of these patterns would be cool. Not sure how this would manifest.
  - It could be converting our knitting JSON to a DSL for knitting patterns.
  - Or it could be libraries made for popular programming languages, so one could write a program to create a knitting pattern. But then it would be a kind of separate thing that then gets imported into our application.
  - Compare this to first-class support in some manner.
- Reuse
  - Update the data structure with ways of defining specific panels, e.g. 2-color stripe in stockinette, and then that panel can be referenced. This is essentially a primitive for re-use.
  - There is a question of whether our data structure should define this level of complexity vs. letting something else do it (e.g. a programming language).
- Data structure versioning
  - We will eventually need to think about how we migrate one version of a pattern to another version of a pattern, as the data structure spec evolves.
- Editing
  - Edit knitting charts as well, which edits the underlying data structure. So basically an editor interface for the knitting chart.
  - In the same way that Photoshop has lots of tools for drawing, it would be great for our chart editor to have good UX on these tools for "drawing" these patterns.
- Platform
  - The application should be a local desktop application, but there is the potential for it to be a "local-first" application where we could have some server to save the patterns.
- Pattern lifecycle
  - In practice an application will need some things around lifecycle management for these patterns, i.e. storing it, sharing it, etc.
