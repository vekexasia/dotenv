import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

// Idle minutes after which the provider prompt cache is assumed expired.
// First regex matching "provider/modelId" wins. Without a match, the model's own
// pi `promptCache` lifetime is used (Anthropic models: 5m, or 60m with PI_CACHE_RETENTION=long).
// Without either, nothing happens.
// Sources: https://platform.claude.com/docs/en/build-with-claude/prompt-caching
//          https://developers.openai.com/api/docs/guides/prompt-caching
const CACHE_TTL_MINUTES: Array<[RegExp, number]> = [
	[/^cliproxyapi\/.*claude/i, 60], // CLIProxyAPI -> Anthropic: observed 1h TTL in local sessions
	[/gpt|codex/i, 30], // OpenAI GPT-5.6+: default prompt_cache_options.ttl "30m" (minimum)
];

export default function (pi: ExtensionAPI) {
	pi.on("input", async (event, ctx) => {
		if (event.source === "extension" || !ctx.isIdle() || !ctx.model) return { action: "continue" };

		const key = `${ctx.model.provider}/${ctx.model.id}`;
		const tier = process.env.PI_CACHE_RETENTION === "long" ? "long" : "short";
		const ttlMinutes =
			CACHE_TTL_MINUTES.find(([re]) => re.test(key))?.[1] ??
			(ctx.model.promptCache?.[tier] !== undefined ? ctx.model.promptCache[tier] / 60 : undefined);
		if (ttlMinutes === undefined) return { action: "continue" };

		// Last assistant reply on the branch; skip if a compaction already followed it.
		const branch = ctx.sessionManager.getBranch();
		let lastReply: number | undefined;
		for (let i = branch.length - 1; i >= 0; i--) {
			const entry = branch[i];
			if (entry.type === "compaction") return { action: "continue" };
			if (entry.type === "message" && entry.message.role === "assistant") {
				lastReply = entry.message.timestamp;
				break;
			}
		}
		if (lastReply === undefined) return { action: "continue" };

		const idleMinutes = (Date.now() - lastReply) / 60_000;
		if (idleMinutes < ttlMinutes) return { action: "continue" };

		// Same path as /compact (reason "manual"), so pi-vcc's session_before_compact handles it.
		// Notify after completion: a successful compaction rebuilds the chat and drops earlier notices.
		// Failures are already shown by pi's compaction UI; the prompt proceeds either way.
		const message = `cache scaduta (${Math.round(idleMinutes)}m), compattato`;
		await new Promise<void>((resolve) =>
			ctx.compact({
				onComplete: () => {
					if (ctx.hasUI) ctx.ui.notify(message, "info");
					resolve();
				},
				onError: () => resolve(),
			}),
		);
		return { action: "continue" };
	});
}
