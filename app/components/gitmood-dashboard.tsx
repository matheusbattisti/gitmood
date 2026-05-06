"use client";

import { useState, useTransition } from "react";
import { motion } from "framer-motion";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { analyzeMood } from "@/app/actions/analyze-mood";
import { fetchCommits } from "@/app/actions/fetch-commits";
import type { MoodAnalysis } from "@/lib/types";

type ChartTooltipPayload = {
  value?: number;
  payload?: {
    data?: string;
  };
};

type ChartTooltipProps = {
  active?: boolean;
  payload?: ChartTooltipPayload[];
};

const moodLabels: Record<MoodAnalysis["mood"], string> = {
  ESTRESSADO: "Estressado",
  PRODUTIVO: "Produtivo",
  CONFUSO: "Confuso",
  CELEBRANDO: "Celebrando",
  EM_CHAMAS: "Em chamas",
  DESCANSADO: "Descansado",
  EM_DEBITO_TECNICO: "Em débito técnico",
};

const fadeUp = {
  initial: { opacity: 0, y: 18 },
  animate: { opacity: 1, y: 0 },
};

function DashboardSkeleton() {
  return (
    <motion.div
      {...fadeUp}
      className="mx-auto mt-10 grid w-full max-w-5xl gap-5"
      aria-label="Carregando análise"
    >
      <div className="overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900 p-7">
        <div className="h-24 w-24 animate-pulse rounded-3xl bg-zinc-800" />
        <div className="mt-7 h-9 w-3/4 animate-pulse rounded-full bg-zinc-800" />
        <div className="mt-4 h-5 w-44 animate-pulse rounded-full bg-violet-500/20" />
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="rounded-3xl border border-zinc-800 bg-zinc-900 p-6">
          <div className="h-5 w-32 animate-pulse rounded-full bg-zinc-800" />
          <div className="mt-6 space-y-3">
            <div className="h-4 animate-pulse rounded-full bg-zinc-800" />
            <div className="h-4 w-11/12 animate-pulse rounded-full bg-zinc-800" />
            <div className="h-4 w-10/12 animate-pulse rounded-full bg-zinc-800" />
            <div className="h-4 w-9/12 animate-pulse rounded-full bg-zinc-800" />
          </div>
        </div>
        <div className="rounded-3xl border border-zinc-800 bg-zinc-900 p-6">
          <div className="h-5 w-40 animate-pulse rounded-full bg-zinc-800" />
          <div className="mt-8 h-52 animate-pulse rounded-2xl bg-zinc-800/80" />
        </div>
      </div>
      <div className="rounded-3xl border border-violet-500/30 bg-violet-500/10 p-6">
        <div className="h-5 w-36 animate-pulse rounded-full bg-violet-400/20" />
        <div className="mt-5 h-4 animate-pulse rounded-full bg-zinc-800" />
        <div className="mt-3 h-4 w-5/6 animate-pulse rounded-full bg-zinc-800" />
      </div>
    </motion.div>
  );
}

function CustomTooltip({ active, payload }: ChartTooltipProps) {
  const item = payload?.[0];

  if (!active || !item?.payload?.data || typeof item.value !== "number") {
    return null;
  }

  return (
    <div className="rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm shadow-xl shadow-black/30">
      <p className="font-semibold text-zinc-100">{item.payload.data}</p>
      <p className="text-violet-300">Score {item.value}</p>
    </div>
  );
}

function MoodDashboard({ analysis }: { analysis: MoodAnalysis }) {
  return (
    <motion.section {...fadeUp} className="mx-auto mt-10 grid w-full max-w-5xl gap-5">
      <motion.div
        {...fadeUp}
        transition={{ duration: 0.45 }}
        className="rounded-3xl border border-zinc-800 bg-zinc-900 p-7 shadow-2xl shadow-black/30 md:p-9"
      >
        <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div>
            <div className="text-7xl leading-none md:text-8xl">{analysis.emoji}</div>
            <h2 className="mt-6 max-w-3xl text-3xl font-black tracking-[-0.04em] text-zinc-100 md:text-5xl">
              {analysis.headline}
            </h2>
          </div>
          <div className="w-fit rounded-full border border-violet-500/40 bg-violet-500/15 px-4 py-2 text-sm font-black uppercase tracking-[0.18em] text-violet-200">
            {moodLabels[analysis.mood]}
          </div>
        </div>
      </motion.div>

      <div className="grid gap-5 lg:grid-cols-[0.85fr_1.15fr]">
        <motion.div
          {...fadeUp}
          transition={{ delay: 0.08, duration: 0.45 }}
          className="rounded-3xl border border-zinc-800 bg-zinc-900 p-6"
        >
          <h3 className="text-lg font-black tracking-[-0.03em] text-zinc-100">Evidências</h3>
          <ul className="mt-5 space-y-4">
            {analysis.evidencia.map((evidencia) => (
              <li key={evidencia} className="flex gap-3 text-sm leading-6 text-zinc-300">
                <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-violet-500" />
                <span>{evidencia}</span>
              </li>
            ))}
          </ul>
        </motion.div>

        <motion.div
          {...fadeUp}
          transition={{ delay: 0.14, duration: 0.45 }}
          className="rounded-3xl border border-zinc-800 bg-zinc-900 p-6"
        >
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <h3 className="text-lg font-black tracking-[-0.03em] text-zinc-100">Pontuação por dia</h3>
              <p className="mt-1 text-sm text-zinc-500">Energia aparente nos commits</p>
            </div>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={analysis.pontuacaoPorDia} margin={{ left: -18, right: 8, top: 8, bottom: 0 }}>
                <CartesianGrid stroke="#27272a" strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="data" stroke="#a1a1aa" tick={{ fill: "#a1a1aa", fontSize: 12 }} tickLine={false} axisLine={false} />
                <YAxis domain={[0, 100]} stroke="#a1a1aa" tick={{ fill: "#a1a1aa", fontSize: 12 }} tickLine={false} axisLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Line
                  type="monotone"
                  dataKey="score"
                  stroke="#8b5cf6"
                  strokeWidth={3}
                  dot={{ r: 4, fill: "#8b5cf6", stroke: "#18181b", strokeWidth: 2 }}
                  activeDot={{ r: 6, fill: "#a78bfa" }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </motion.div>
      </div>

      <motion.div
        {...fadeUp}
        transition={{ delay: 0.2, duration: 0.45 }}
        className="rounded-3xl border border-violet-500/30 bg-gradient-to-br from-violet-500/20 to-zinc-900 p-7"
      >
        <p className="text-sm font-black uppercase tracking-[0.18em] text-violet-200">Recomendação</p>
        <p className="mt-4 text-lg font-semibold leading-8 text-zinc-100">{analysis.recomendacao}</p>
      </motion.div>
    </motion.section>
  );
}

export function GitMoodDashboard() {
  const [username, setUsername] = useState("");
  const [analysis, setAnalysis] = useState<MoodAnalysis | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    const submittedUsername = String(formData.get("username") ?? "").trim();

    setUsername(submittedUsername);
    setError(null);
    setAnalysis(null);

    startTransition(async () => {
      try {
        const commits = await fetchCommits(submittedUsername);
        const result = await analyzeMood(commits);
        setAnalysis(result);
      } catch (caughtError) {
        setError(caughtError instanceof Error ? caughtError.message : "Não foi possível concluir a análise.");
      }
    });
  }

  return (
    <main className="min-h-screen bg-zinc-950 px-5 py-10 text-zinc-100 md:px-8 md:py-16">
      <section className="mx-auto flex w-full max-w-3xl flex-col items-center text-center">
        <motion.div {...fadeUp} transition={{ duration: 0.45 }}>
          <div className="mx-auto mb-6 w-fit rounded-full border border-violet-500/30 bg-violet-500/10 px-4 py-2 text-xs font-black uppercase tracking-[0.2em] text-violet-200">
            GitMood
          </div>
          <h1 className="text-4xl font-black tracking-[-0.06em] text-zinc-100 md:text-7xl">
            Como anda o clima dos seus commits?
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-base font-medium leading-7 text-zinc-400 md:text-lg">
            Digite um usuário do GitHub e deixe a IA transformar commits públicos em diagnóstico de humor dev.
          </p>
        </motion.div>

        <motion.form
          action={handleSubmit}
          {...fadeUp}
          transition={{ delay: 0.08, duration: 0.45 }}
          className="mt-9 flex w-full flex-col gap-3 rounded-3xl border border-zinc-800 bg-zinc-900 p-3 shadow-2xl shadow-black/30 sm:flex-row"
        >
          <input
            name="username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            placeholder="username do GitHub"
            className="min-h-14 flex-1 rounded-2xl border border-transparent bg-zinc-950 px-5 text-base font-bold text-zinc-100 outline-none transition focus:border-violet-500 placeholder:text-zinc-600"
            disabled={isPending}
            required
          />
          <button
            type="submit"
            disabled={isPending}
            className="min-h-14 rounded-2xl bg-violet-500 px-7 text-base font-black text-white transition hover:bg-violet-400 disabled:cursor-not-allowed disabled:bg-violet-500/50"
          >
            {isPending ? "Analisando" : "Analisar"}
          </button>
        </motion.form>

        {error ? (
          <motion.p
            {...fadeUp}
            className="mt-5 rounded-2xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-200"
          >
            {error}
          </motion.p>
        ) : null}
      </section>

      {isPending ? <DashboardSkeleton /> : null}
      {analysis ? <MoodDashboard analysis={analysis} /> : null}
    </main>
  );
}
