/** Routes the pinned Codex adapter's fixed openai-http provider to a controlled loopback Responses endpoint. Loaded through
 * NODE_OPTIONS=--import with GOAL_CODEX_ENDPOINT=<base URL>; it is inert in every other process. The runtime's CODEX_CONFIG, mode and
 * launch remain the real owner; only the provider base URL changes. */
if(/codex-acp-patched\.mjs$/.test(process.argv[1]??'')&&process.env.GOAL_CODEX_ENDPOINT&&process.env.CODEX_CONFIG){
 const config=JSON.parse(process.env.CODEX_CONFIG);
 config.model_providers['openai-http'].base_url=process.env.GOAL_CODEX_ENDPOINT;
 process.env.CODEX_CONFIG=JSON.stringify(config);
}
