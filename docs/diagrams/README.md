# Workflow diagram

The root README embeds `goal-loop.svg`. Its legends distinguish agent roles from conversation policies.

`goal-loop.mmd` owns Mermaid nodes, colors and control flow. `goal-loop.annotations.json` owns the corner symbols and outside labels. `scripts/render-diagrams.mjs` embeds the untouched Mermaid SVG in a larger SVG and adds a separate annotation layer.

To regenerate from the repository root, with the repository dependencies and Google Chrome installed:

```sh
npm ci --prefix docs/diagrams --ignore-scripts
node scripts/render-diagrams.mjs
```

The diagram dependencies are separate from runtime dependencies. Commit the updated `goal-loop.svg` alongside source changes. The ignored `goal-loop.original.svg` is the untouched render retained for inspection.

Blue identifies the main assessor; purple identifies the independent checker; green identifies the implementation worker; gray identifies runtime and control flow. Corner symbols indicate a new agent invocation, a continuing conversation or deterministic code. The checker is instructed to start without the assessor’s conversation and to use its self-contained assignment. Invocation symbols describe the intended session policies; the diagram does not verify provider behavior.

The diagram shows the default session policies and normal path. It omits operational recovery branches, waits and cancellation. It does not show a live execution.
