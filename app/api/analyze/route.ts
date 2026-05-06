import { NextResponse } from "next/server";
import { analyzeMood } from "@/app/actions/analyze-mood";
import { fetchCommits } from "@/app/actions/fetch-commits";

export const runtime = "nodejs";

type AnalyzeRequest = {
  username?: unknown;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json();
    const payload: AnalyzeRequest = isRecord(body) ? body : {};

    if (typeof payload.username !== "string" || !payload.username.trim()) {
      return NextResponse.json(
        { error: "Envie um JSON no formato { username: string }." },
        { status: 400 },
      );
    }

    const commits = await fetchCommits(payload.username);
    const analysis = await analyzeMood(commits);

    return NextResponse.json(analysis);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Erro inesperado ao analisar o usuário.";

    return NextResponse.json({ error: message }, { status: 500 });
  }
}
