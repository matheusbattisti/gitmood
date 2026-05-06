export type CommitAuthor = {
  name: string;
  email: string;
};

export type PublicCommit = {
  sha: string;
  message: string;
  timestamp: string;
  author: CommitAuthor;
};

export type Mood =
  | "ESTRESSADO"
  | "PRODUTIVO"
  | "CONFUSO"
  | "CELEBRANDO"
  | "EM_CHAMAS"
  | "DESCANSADO"
  | "EM_DEBITO_TECNICO";

export type DailyMoodScore = {
  data: string;
  score: number;
};

export type MoodAnalysis = {
  mood: Mood;
  emoji: string;
  headline: string;
  evidencia: string[];
  recomendacao: string;
  pontuacaoPorDia: DailyMoodScore[];
};
