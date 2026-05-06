import type { ExtensionAPI } from "@mariozechner/pi-coding-agent";

type MoodAnalysis = {
  mood: string;
  emoji: string;
  headline: string;
  evidencia: string[];
  recomendacao: string;
  pontuacaoPorDia: Array<{
    data: string;
    score: number;
  }>;
};

type ApiError = {
  error: string;
};

const API_URL = process.env.GITMOOD_API_URL ?? "http://localhost:3005/api/analyze";

const ansi = {
  reset: "\x1b[0m",
  bold: "\x1b[1m",
  violet: "\x1b[38;5;135m",
  gray: "\x1b[90m",
  white: "\x1b[97m",
  red: "\x1b[31m",
  dim: "\x1b[2m",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isMoodAnalysis(value: unknown): value is MoodAnalysis {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.mood === "string" &&
    typeof value.emoji === "string" &&
    typeof value.headline === "string" &&
    Array.isArray(value.evidencia) &&
    value.evidencia.every((item) => typeof item === "string") &&
    typeof value.recomendacao === "string" &&
    Array.isArray(value.pontuacaoPorDia) &&
    value.pontuacaoPorDia.every(
      (item) =>
        isRecord(item) &&
        typeof item.data === "string" &&
        typeof item.score === "number",
    )
  );
}

function isApiError(value: unknown): value is ApiError {
  return isRecord(value) && typeof value.error === "string";
}

function formatAnalysis(analysis: MoodAnalysis, username: string): string {
  const evidence = analysis.evidencia
    .map((item) => `${ansi.gray}  • ${item}${ansi.reset}`)
    .join("\n");

  const scores = analysis.pontuacaoPorDia
    .map((item) => `${ansi.dim}${item.data}${ansi.reset} ${ansi.violet}${item.score}${ansi.reset}`)
    .join(`${ansi.gray}  |  ${ansi.reset}`);

  return [
    "",
    `${ansi.dim}GitMood analisou @${username}${ansi.reset}`,
    "",
    `        ${analysis.emoji}`,
    `        ${analysis.emoji}`,
    "",
    `${ansi.bold}${ansi.violet}${analysis.headline}${ansi.reset}`,
    `${ansi.violet}${analysis.mood}${ansi.reset}`,
    "",
    `${ansi.bold}${ansi.gray}Evidências${ansi.reset}`,
    evidence,
    "",
    `${ansi.bold}${ansi.gray}Pontuação por dia${ansi.reset}`,
    scores || `${ansi.gray}Sem pontos por dia retornados.${ansi.reset}`,
    "",
    `${ansi.bold}${ansi.white}Recomendação${ansi.reset}`,
    `${ansi.white}${analysis.recomendacao}${ansi.reset}`,
    "",
  ].join("\n");
}

export default function analyzeExtension(pi: ExtensionAPI) {
  pi.registerCommand("analyze", {
    description: "Analisa o humor de commits públicos de um usuário GitHub. Uso: /analyze username",
    handler: async (args, ctx) => {
      const username = args.trim();

      if (!username) {
        ctx.ui.notify("Uso: /analyze username", "error");
        return;
      }

      ctx.ui.notify(`Analisando @${username} no GitMood...`, "info");

      try {
        const response = await fetch(API_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ username }),
        });

        const responseText = await response.text();
        let data: unknown;

        try {
          data = JSON.parse(responseText);
        } catch {
          process.stdout.write(
            `\n${ansi.red}A resposta de ${API_URL} não veio em JSON. Verifique se o Next.js está rodando na porta correta.${ansi.reset}\n`,
          );
          return;
        }

        if (!response.ok) {
          const message = isApiError(data) ? data.error : "Falha ao chamar /api/analyze.";
          process.stdout.write(`\n${ansi.red}${message}${ansi.reset}\n`);
          return;
        }

        if (!isMoodAnalysis(data)) {
          process.stdout.write(`\n${ansi.red}A API retornou um formato inesperado.${ansi.reset}\n`);
          return;
        }

        process.stdout.write(formatAnalysis(data, username));
      } catch (error) {
        const message = error instanceof Error ? error.message : "Erro inesperado ao chamar o GitMood.";
        process.stdout.write(`\n${ansi.red}${message}${ansi.reset}\n`);
      }
    },
  });
}
