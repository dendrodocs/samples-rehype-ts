# DendroDocs Rehype TypeScript Sample

This is the TypeScript version of the Rehype renderer sample.

It renders DendroDocs intermediary JSON into a richer static HTML page by building a typed `hast` tree, transforming it with Rehype plugins, and serializing it to HTML.

This version intentionally leans into TypeScript: the JSON subset, analysis result, message-card view model, and HAST return values are all explicit types. The files split along those boundaries so a reader can follow one responsibility at a time.

```text
pitstop.analyzed.json -> typed renderer -> hast tree -> rehype plugins -> pitstop.generated.html
```

## Run

```shell
npm install
npm run generate
```

Open `dist/pitstop.generated.html` in a browser.

Use this command for a compile and output smoke test:

```shell
npm run check
```

## Repository Layout

```text
samples-rehype-ts/
  data/
    pitstop.analyzed.json   copied DendroDocs input used by the sample
  src/
    generate.ts             CLI entry point that reads data, runs Rehype, and writes HTML
    analyze.ts              DendroDocs normalization, grouping, and message summaries
    render.ts               typed HAST document and page component rendering
    rehype-heading-ids-and-toc.ts
                            custom Rehype plugin for heading IDs and sidebar contents
    dendro-types.ts         TypeScript interfaces for the JSON subset used here
    text.ts                 shared naming, display text, and slug helpers
    assertions.ts           generated HTML smoke-test assertions
    client-script.ts        inline browser-side filter script
    styles.css              page styling injected into the generated HTML
  build/                    compiled JavaScript, ignored by git
  dist/                     generated output, ignored by git
```

## What The Sample Shows

- Commands and events grouped by message name.
- Services detected from namespaces.
- Payload tables with inherited message fields.
- Warnings for commands without a detected handler.
- A live filter that reports matches, hides empty sections, and can be cleared with one button.
- Original full type names, so readers can see exactly where each message was defined.
- Cross-links from payload types to known analyzed types.
- Aggregate summaries for the workshop aggregate root.
- A Rehype plugin that adds heading IDs and generates the sidebar table of contents.
- TypeScript interfaces for the subset of the DendroDocs JSON schema used by this renderer.

## How It Works

The renderer has three main stages:

1. Read `data/pitstop.analyzed.json` into the explicit `DendroType` subset and normalize it.
2. Build a typed HAST document with `hastscript`.
3. Run Rehype plugins and serialize the final tree to HTML.

Important files and functions:

- `src/generate.ts` wires the file IO, analysis, HAST rendering, Rehype pipeline, and smoke check.
- `buildDocument()` in `src/render.ts` composes the page sections.
- `messageSummary()` in `src/analyze.ts` turns DendroDocs type groups into the view model used by cards.
- `populateInheritedBaseTypes()` and `populateInheritedMembers()` in `src/analyze.ts` mimic the workshop helper behavior.
- `serviceFromType()` in `src/text.ts` maps Pitstop namespaces to readable service names.
- `rehypeHeadingIdsAndToc()` in `src/rehype-heading-ids-and-toc.ts` is the custom Rehype plugin that modifies the HAST tree.

## Adapting It

For another project, start here:

1. Replace `data/pitstop.analyzed.json` with your DendroDocs output.
2. Extend the TypeScript interfaces when you need more of the DendroDocs JSON schema.
3. Update `COMMAND_BASE`, `EVENT_BASE`, and `AGGREGATE_BASE` if your domain uses different base types.
4. Update `knownServiceNames` and `serviceFromType()` to match your namespace or package structure.
5. Change `renderMessageCard()` and `renderAggregateSection()` in `src/render.ts` to render the documentation your stakeholders need.
6. Add additional Rehype plugins after `rehypeHeadingIdsAndToc()` if you want more AST transformations.

The sample emits a single self-contained HTML file. That makes it easy to publish as a CI artifact or attach to generated documentation output.

Explore [DendroDocs](https://github.com/dendrodocs) for more tools, libraries, and documentation resources.
