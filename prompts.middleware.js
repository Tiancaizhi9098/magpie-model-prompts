import { injectPrompt, selectRules } from "./lib/prompts.js";

// This hook runs after routing, in the caller's protocol. Each fallback receives
// a fresh body from Magpie, so a prompt cannot leak to the next provider.
export function onProvider(body, ctx) {
  let updated;
  for (const rule of selectRules(ctx)) {
    const result = injectPrompt(body, ctx.protocol, rule.prompt, rule.position);
    if (result !== undefined) updated = result;
  }
  return updated;
}
