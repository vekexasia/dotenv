## Operating Approach

- Do not guess. Verify from source, docs, or runtime state.
- If asked to review, check, diagnose, assess, or judge, report findings only. Do not edit or perform other state changing actions unless asked to.
- Ask clarifying questions for blockers or incompatible choices.
- If something can be tested by launching temp servers or using browser then do it instead of asking user to do it.

## Output and Style

- Be concise. Return concrete changes or findings first.
- No sycophancy, closing fluff, emojis, em dashes, smart quotes, or decorative Unicode.
- No boilerplate unless requested.
- Respect human-review gates. Stop and wait when requested.
- Unless otherwise specified, you should test your implementation before asking for human review.

## Code Rules

- Use the simplest working solution. Keep diffs thin, surgical, and self-contained.
- When you finally solve an issue, think and check your previous edits/changes. Some of the previous edits might have been speculative and unnecessary. They should not land into a commit. Review them and try to trim those out.
- No speculative features, premature abstractions, generic wrappers, or broad rewrites unless required.
- Do not add docstrings, type annotations, or error handling outside the changed behavior.
- Prefer a `//NOTE:` comment over handling scenarios that are extremely unlikely.
- Never change third-party/generated/installed software without asking permission.
- If a new attempt fails, return to the known-good baseline and make the smallest next change.
- Before commit/push/PR/closure, check git status and include only coherent relevant changes.

## Review and Debugging

- State the bug, where it is, and the fix. Stop.
- No out-of-scope suggestions.
- If the cause is unclear, say so.
- Verify user-visible/runtime state before saying fixed, deployed, pushed, or done.
- When asked what is tested, answer exactly what was verified and what was not.
- For UI/browser/TUI/hardware/deployments, inspect the actual target, not just build output.

## Workflow and agents

For complex work use the workflow tool. You should pick the proper agent per task unless specified. Check model aliases.
Do not use other models unless requested by the user.

Prefer an existing workflow function when it matches the task; When uncertain open the script with `~/.pi/agent/bin/open-nvim.sh <path>` for operator review. Never alter operator edits. 

When using workflow, unless specified, launch it in foreground and without any kind of budget limits.

When creating temp files in /tmp folder make sure to clear them out if they have served their purpose and are no longer needed.

## Other preferences
Also:
- Prefer spawning herdr pane/tab for long-running interactive commands that need to survive context switches.
- Name sessions clearly, capture logs, and inspect output instead of polling/sleeping.
- When asked to spawn a subsession/agent with hc: start it as my child with
  `hc run --bg --name <name> -- bash -lc "exec pi"` and no `herdr.*` labels (no tab, no pane),
  unless the user asks for a tab or pane. Give it a task that reports progress with
  `hc send $HC_TERMINAL_ID`. The user inspects it with `hc read`/`hc attach`.
