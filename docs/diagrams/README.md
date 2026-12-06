# Workflow diagram

The root README embeds `goal-loop.svg`. Its legends distinguish agent roles from conversation policies.

`goal-loop.mmd` owns Mermaid nodes, colors and control flow. `goal-loop.annotations.json` owns the corner symbols and outside labels. `scripts/render-diagrams.mjs` embeds the untouched Mermaid SVG in a larger SVG and adds a separate annotation layer.

To regenerate from the repository root, with the repository dependencies and Google Chrome installed:

```sh
npm ci --prefix docs/diagrams --ignore-scripts
node scripts/render-diagrams.mjs
```

The diagram dependencies are separate from runtime dependencies. Commit the updated `goal-loop.svg` alongside source changes. The ignored `goal-loop.original.svg` is the untouched render retained for inspection.

Blue identifies the main assessor; purple identifies the independent checker; green identifies the implementation worker; gray identifies runtime and control flow. Corner symbols indicate fresh, continuing or provider-dependent context, or deterministic code. The checker policy is provider-dependent because the provider decides the subagent context.

The diagram shows the default session policies and normal path. It omits operational recovery branches, provider waits and cancellation. It does not show a live execution.
