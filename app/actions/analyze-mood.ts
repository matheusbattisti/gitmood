"use server";

import OpenAI from "openai";
import type { Mood, MoodAnalysis, PublicCommit } from "@/lib/types";

const moods: readonly Mood[] = [
  "ESTRESSADO",
  "PRODUTIVO",
  "CONFUSO",
  "CELEBRANDO",
  "EM_CHAMAS",
  "DESCANSADO",
  "EM_DEBITO_TECNICO",
];

const moodAnalysisSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "mood",
    "emoji",
    "headline",
    "evidencia",
    "recomendacao",
    "pontuacaoPorDia",
  ],
  properties: {
    mood: {
      type: "string",
      enum: moods,
    },
    emoji: {
      type: "string",
      minLength: 1,
      description: "Exatamente 1 emoji, sem texto adicional.",
    },
    headline: {
      type: "string",
      maxLength: 60,
      description: "Headline provocativa em português com no máximo 60 caracteres.",
    },
    evidencia: {
      type: "array",
      minItems: 3,
      maxItems: 5,
      items: {
        type: "string",
      },
      description: "De 3 a 5 frases curtas baseadas nas mensagens dos commits.",
    },
    recomendacao: {
      type: "string",
      description: "Um parágrafo em português, em tom de coach amigável.",
    },
    pontuacaoPorDia: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["data", "score"],
        properties: {
          data: {
            type: "string",
            pattern: "^\\d{4}-\\d{2}-\\d{2}$",
          },
          score: {
            type: "number",
            minimum: 0,
            maximum: 100,
          },
        },
      },
    },
  },
} as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isMood(value: unknown): value is Mood {
  return typeof value === "string" && moods.includes(value as Mood);
}

function isStringArray(value: unknown, min: number, max: number): value is string[] {
  return (
    Array.isArray(value) &&
    value.length >= min &&
    value.length <= max &&
    value.every((item) => typeof item === "string")
  );
}

function isDailyScore(value: unknown): value is MoodAnalysis["pontuacaoPorDia"][number] {
  if (!isRecord(value)) {
    return false;
  }

  return (
    typeof value.data === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value.data) &&
    typeof value.score === "number" &&
    value.score >= 0 &&
    value.score <= 100
  );
}

function isMoodAnalysis(value: unknown): value is MoodAnalysis {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isMood(value.mood) &&
    typeof value.emoji === "string" &&
    value.emoji.trim().length > 0 &&
    typeof value.headline === "string" &&
    value.headline.length <= 60 &&
    isStringArray(value.evidencia, 3, 5) &&
    typeof value.recomendacao === "string" &&
    Array.isArray(value.pontuacaoPorDia) &&
    value.pontuacaoPorDia.every(isDailyScore)
  );
}

function buildPrompt(commits: PublicCommit[]): string {
  const payload = commits.map((commit) => ({
    sha: commit.sha,
    message: commit.message,
    timestamp: commit.timestamp,
    author: commit.author.name,
  }));

  return `Analise o humor de um dev com base nas mensagens de commits públicos abaixo.

Regras:
- Responda somente no JSON do schema.
- Use português do Brasil.
- Seja provocativo, mas justo e útil.
- Não invente dados fora dos commits.
- A pontuação por dia deve refletir energia/produtividade aparente, de 0 a 100.
- Agrupe pontuacaoPorDia pela data YYYY-MM-DD extraída do timestamp.
- Se houver muitos commits de correção, retrabalho, bugs ou mensagens caóticas, considere estresse, confusão ou débito técnico.
- Se houver evolução consistente, features e limpeza, considere produtividade ou em chamas.

Commits:
${JSON.stringify(payload, null, 2)}`;
}

export async function analyzeMood(commits: PublicCommit[]): Promise<MoodAnalysis> {
  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    throw new Error(
      "OPENAI_API_KEY não configurada. Crie um arquivo .env.local na raiz do projeto com OPENAI_API_KEY=sua_chave_da_openai e reinicie o servidor.",
    );
  }

  if (commits.length === 0) {
    throw new Error("Nenhum commit disponível para análise.");
  }

  const client = new OpenAI({ apiKey });

  const completion = await client.chat.completions.create({
    model: "gpt-5.5",
    messages: [
      {
        role: "system",
        content:
          "Você é o GitMood, um analista de commits que deduz humor, energia e risco técnico a partir de mensagens de commit.",
      },
      {
        role: "user",
        content: buildPrompt(commits),
      },
    ],
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "gitmood_analysis",
        strict: true,
        schema: moodAnalysisSchema,
      },
    },
  });

  const content = completion.choices[0]?.message.content;

  if (!content) {
    throw new Error("A OpenAI não retornou conteúdo para a análise.");
  }

  const parsed: unknown = JSON.parse(content);

  if (!isMoodAnalysis(parsed)) {
    throw new Error("A OpenAI retornou um JSON fora do formato esperado.");
  }

  return parsed;
}
