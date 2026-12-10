/**
 * Questionnaire Tool - Unified tool for asking single or multiple questions
 *
 * Installed from pi example extension.
 * Asks each question in turn with pi's built-in select/input dialogs, which report
 * OSC 7501 `blocked` to the terminal (herdr-core) while they wait.
 */

import type {
  ExtensionAPI,
  ExtensionContext,
} from "@earendil-works/pi-coding-agent";
import { Text, truncateToWidth } from "@earendil-works/pi-tui";
import { Type } from "@sinclair/typebox";

interface QuestionOption {
  value: string;
  label: string;
  description?: string;
}

interface Question {
  id: string;
  label: string;
  prompt: string;
  recommendation?: string;
  options: QuestionOption[];
  allowOther: boolean;
}

interface Answer {
  id: string;
  value: string;
  label: string;
  wasCustom: boolean;
  index?: number;
}

interface QuestionnaireResult {
  questions: Question[];
  answers: Answer[];
  cancelled: boolean;
}

const QuestionOptionSchema = Type.Object({
  value: Type.String({ description: "The value returned when selected" }),
  label: Type.String({ description: "Display label for the option" }),
  description: Type.Optional(
    Type.String({ description: "Optional description shown below label" }),
  ),
});

const QuestionSchema = Type.Object({
  id: Type.String({ description: "Unique identifier for this question" }),
  label: Type.Optional(
    Type.String({
      description:
        "Short contextual label for tab bar, e.g. 'Scope', 'Priority' (defaults to Q1, Q2)",
    }),
  ),
  prompt: Type.String({ description: "The full question text to display" }),
  recommendation: Type.Optional(
    Type.String({ description: "Optional recommended answer or choice" }),
  ),
  options: Type.Array(QuestionOptionSchema, {
    description: "Available options to choose from",
  }),
  allowOther: Type.Optional(
    Type.Boolean({
      description: "Allow 'Type something' option (default: true)",
    }),
  ),
});

const QuestionnaireParams = Type.Object({
  questions: Type.Array(QuestionSchema, {
    description: "Questions to ask the user",
  }),
});

function errorResult(
  message: string,
  questions: Question[] = [],
): { content: { type: "text"; text: string }[]; details: QuestionnaireResult } {
  return {
    content: [{ type: "text", text: message }],
    details: { questions, answers: [], cancelled: true },
  };
}

export async function runQuestionnaire(
  _pi: ExtensionAPI,
  ctx: ExtensionContext,
  params: {
    questions: Array<{
      id: string;
      label?: string;
      prompt: string;
      recommendation?: string;
      options: QuestionOption[];
      allowOther?: boolean;
    }>;
  },
): Promise<{
  content: { type: "text"; text: string }[];
  details: QuestionnaireResult;
}> {
  if (!ctx.hasUI) {
    return errorResult(
      "Error: UI not available (running in non-interactive mode)",
    );
  }
  if (params.questions.length === 0) {
    return errorResult("Error: No questions provided");
  }

  const questions: Question[] = params.questions.map((q, i) => ({
    ...q,
    label: q.label || `Q${i + 1}`,
    allowOther: q.allowOther !== false,
  }));

  // NOTE: built-in select/input dialogs report OSC 7501 `blocked` to the terminal; ctx.ui.custom does not.
  const result: QuestionnaireResult = { questions, answers: [], cancelled: false };
  for (const [n, q] of questions.entries()) {
    const header = questions.length > 1 ? `[${n + 1}/${questions.length}] ${q.label}: ` : "";
    const title = `${header}${q.prompt}${q.recommendation ? `\nRecommendation: ${q.recommendation}` : ""}`;
    const choices = q.options.map(
      (opt, i) => `${i + 1}. ${opt.label}${opt.description ? ` - ${opt.description}` : ""}`,
    );
    if (q.allowOther) choices.push(`${choices.length + 1}. Type something.`);
    const picked = await ctx.ui.select(title, choices);
    const index = picked === undefined ? -1 : choices.indexOf(picked);
    if (index < 0) {
      result.cancelled = true;
      break;
    }
    const opt = q.options[index];
    if (opt) {
      result.answers.push({ id: q.id, value: opt.value, label: opt.label, wasCustom: false, index: index + 1 });
      continue;
    }
    const text = await ctx.ui.input(title);
    if (text === undefined) {
      result.cancelled = true;
      break;
    }
    const trimmed = text.trim() || "(no response)";
    result.answers.push({ id: q.id, value: trimmed, label: trimmed, wasCustom: true });
  }

  if (result.cancelled) {
    return {
      content: [{ type: "text", text: "User cancelled the questionnaire" }],
      details: result,
    };
  }

  const answerLines = result.answers.map((answer) => {
    const questionLabel =
      questions.find((question) => question.id === answer.id)?.label ||
      answer.id;
    if (answer.wasCustom) {
      return `${questionLabel}: user wrote: ${answer.label}`;
    }
    return `${questionLabel}: user selected: ${answer.index}. ${answer.label}`;
  });

  return {
    content: [{ type: "text", text: answerLines.join("\n") }],
    details: result,
  };
}

export default function questionnaire(pi: ExtensionAPI) {
  pi.registerTool({
    name: "questionnaire",
    label: "Questionnaire",
    description:
      "Ask the user one or more questions. Use for clarifying requirements, getting preferences, or confirming decisions. Each question is shown in turn as an option list.",
    parameters: QuestionnaireParams,

    async execute(_toolCallId, params, _signal, _onUpdate, ctx) {
      return runQuestionnaire(pi, ctx, params);
    },
    renderCall(args, theme) {
      const qs = (args.questions as Question[]) || [];
      const count = qs.length;
      const labels = qs
        .map((question) => question.label || question.id)
        .join(", ");
      let text = theme.fg("toolTitle", theme.bold("questionnaire "));
      text += theme.fg("muted", `${count} question${count !== 1 ? "s" : ""}`);
      if (labels) {
        text += theme.fg("dim", ` (${truncateToWidth(labels, 40)})`);
      }
      return new Text(text, 0, 0);
    },

    renderResult(result, _options, theme) {
      const details = result.details as QuestionnaireResult | undefined;
      if (!details) {
        const text = result.content[0];
        return new Text(text?.type === "text" ? text.text : "", 0, 0);
      }
      if (details.cancelled) {
        return new Text(theme.fg("warning", "Cancelled"), 0, 0);
      }
      const lines = details.answers.map((answer) => {
        if (answer.wasCustom) {
          return `${theme.fg("success", "✓ ")}${theme.fg("accent", answer.id)}: ${theme.fg("muted", "(wrote) ")}${answer.label}`;
        }
        const display = answer.index
          ? `${answer.index}. ${answer.label}`
          : answer.label;
        return `${theme.fg("success", "✓ ")}${theme.fg("accent", answer.id)}: ${display}`;
      });
      return new Text(lines.join("\n"), 0, 0);
    },
  });
}
