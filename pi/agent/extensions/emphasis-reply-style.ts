// Short replacement for pi-emphasis's reply_style guidance (~6.4k chars -> ~0.75k).
// Disables the package's own section via its supported env switch and adds this one, TUI only.
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

process.env.PI_EMPHASIS_GUIDANCE ??= "0";

const REPLY_STYLE = `Reply style (this terminal renders it; keep text otherwise plain):
- Start substantive replies with a bold label word (**Result:**, **Cause:**, **Next:**). No icon glyphs.
- Mark states with pills \`[[Word]]\`, only these words: Failed, Blocked, Broken (red); Needs you, Decision, Unverified, Partial, In progress (yellow); Done, Passed, Observed, Fixed (green); Costs money, Destructive, Irreversible (solid red, before acting).
- Follow each red/yellow/solid-red pill with its action in a bold lead-in: **Check:**, **Do:**, **Next:**, **Unblock:**, **Undo:**.
- Bold 1-3 anchor terms per paragraph; \`├──\`/\`└──\` for hierarchy, \`→\` for sequences.
- No pills in headings, code, paths, commands, or when plain text or an exact format is asked.`;

export default function (pi: ExtensionAPI) {
	pi.on("before_agent_start", (event, ctx) => {
		const sections = (event.systemPromptOptions.sections ??= {});
		if (ctx.mode === "tui") sections.reply_style_short = REPLY_STYLE;
		else delete sections.reply_style_short;
	});
}
