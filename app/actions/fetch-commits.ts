"use server";

import type { PublicCommit } from "@/lib/types";

type GitHubCommitAuthor = {
  name?: string;
  email?: string;
  date?: string;
};

type GitHubPushCommit = {
  sha?: string;
  message?: string;
  author?: GitHubCommitAuthor;
};

type GitHubPushPayload = {
  before?: string;
  head?: string;
  commits?: GitHubPushCommit[];
};

type GitHubEvent = {
  type?: string;
  created_at?: string;
  actor?: {
    login?: string;
  };
  repo?: {
    name?: string;
    url?: string;
  };
  payload?: GitHubPushPayload;
};

type GitHubCompareCommit = {
  sha?: string;
  commit?: {
    message?: string;
    author?: GitHubCommitAuthor;
  };
};

type GitHubCompareResponse = {
  commits?: GitHubCompareCommit[];
};

const GITHUB_EVENTS_PER_PAGE = 100;
const MAX_COMMITS = 100;
const ZERO_SHA = /^0+$/;

type GitHubErrorResponse = {
  message?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" ? value : undefined;
}

function formatRateLimitReset(value: string | null): string {
  if (!value) {
    return "em alguns minutos";
  }

  const timestamp = Number(value) * 1000;

  if (!Number.isFinite(timestamp)) {
    return "em alguns minutos";
  }

  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(timestamp));
}

async function getGitHubErrorMessage(response: Response, fallback: string): Promise<string> {
  const remaining = response.headers.get("x-ratelimit-remaining");

  if (response.status === 403 && remaining === "0") {
    return `Limite público da API do GitHub esgotado. Tente novamente após ${formatRateLimitReset(
      response.headers.get("x-ratelimit-reset"),
    )}.`;
  }

  try {
    const payload: unknown = await response.json();
    const error: GitHubErrorResponse = isRecord(payload) ? { message: optionalString(payload.message) } : {};

    if (error.message) {
      return `${fallback} GitHub respondeu: ${error.message}`;
    }
  } catch {
    return `${fallback} Status ${response.status}.`;
  }

  return `${fallback} Status ${response.status}.`;
}

function toPushCommit(value: unknown): GitHubPushCommit {
  if (!isRecord(value)) {
    return {};
  }

  const author = isRecord(value.author) ? value.author : undefined;

  return {
    sha: optionalString(value.sha),
    message: optionalString(value.message),
    author: author
      ? {
          name: optionalString(author.name),
          email: optionalString(author.email),
          date: optionalString(author.date),
        }
      : undefined,
  };
}

function toGitHubEvents(value: unknown): GitHubEvent[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.map((event): GitHubEvent => {
    if (!isRecord(event)) {
      return {};
    }

    const payload = isRecord(event.payload) ? event.payload : undefined;
    const actor = isRecord(event.actor) ? event.actor : undefined;
    const repo = isRecord(event.repo) ? event.repo : undefined;
    const commits = Array.isArray(payload?.commits)
      ? payload.commits.map(toPushCommit)
      : undefined;

    return {
      type: optionalString(event.type),
      created_at: optionalString(event.created_at),
      actor: actor
        ? {
            login: optionalString(actor.login),
          }
        : undefined,
      repo: repo
        ? {
            name: optionalString(repo.name),
            url: optionalString(repo.url),
          }
        : undefined,
      payload: payload
        ? {
            before: optionalString(payload.before),
            head: optionalString(payload.head),
            commits,
          }
        : undefined,
    };
  });
}

function toCompareResponse(value: unknown): GitHubCompareResponse {
  if (!isRecord(value) || !Array.isArray(value.commits)) {
    return {};
  }

  return {
    commits: value.commits.map((commit): GitHubCompareCommit => {
      if (!isRecord(commit)) {
        return {};
      }

      const commitData = isRecord(commit.commit) ? commit.commit : undefined;
      const author = isRecord(commitData?.author) ? commitData.author : undefined;

      return {
        sha: optionalString(commit.sha),
        commit: commitData
          ? {
              message: optionalString(commitData.message),
              author: author
                ? {
                    name: optionalString(author.name),
                    email: optionalString(author.email),
                    date: optionalString(author.date),
                  }
                : undefined,
            }
          : undefined,
      };
    }),
  };
}

function toPublicCommit(
  commit: GitHubPushCommit,
  timestamp: string,
  fallbackAuthor: string,
): PublicCommit[] {
  const message = commit.message?.trim();
  const sha = commit.sha?.trim();

  if (!message || !sha) {
    return [];
  }

  return [
    {
      sha,
      message,
      timestamp: commit.author?.date?.trim() || timestamp,
      author: {
        name: commit.author?.name?.trim() || fallbackAuthor,
        email: commit.author?.email?.trim() || "",
      },
    },
  ];
}

async function fetchCommitsFromCompare(event: GitHubEvent): Promise<GitHubPushCommit[]> {
  const before = event.payload?.before;
  const head = event.payload?.head;
  const repoUrl = event.repo?.url;

  if (!before || !head || !repoUrl || ZERO_SHA.test(before)) {
    return [];
  }

  const response = await fetch(`${repoUrl}/compare/${before}...${head}`, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "GitMood",
    },
    next: { revalidate: 60 },
  });

  if (!response.ok) {
    if (response.status === 403 && response.headers.get("x-ratelimit-remaining") === "0") {
      throw new Error(await getGitHubErrorMessage(response, "Não foi possível buscar detalhes dos commits."));
    }

    return [];
  }

  const data: unknown = await response.json();
  const compare = toCompareResponse(data);

  return (compare.commits ?? []).map((commit): GitHubPushCommit => ({
    sha: commit.sha,
    message: commit.commit?.message,
    author: commit.commit?.author,
  }));
}

export async function fetchCommits(username: string): Promise<PublicCommit[]> {
  const normalizedUsername = username.trim();

  if (!normalizedUsername) {
    throw new Error("Informe um username do GitHub.");
  }

  const response = await fetch(
    `https://api.github.com/users/${encodeURIComponent(
      normalizedUsername,
    )}/events/public?per_page=${GITHUB_EVENTS_PER_PAGE}`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        "User-Agent": "GitMood",
      },
      next: { revalidate: 60 },
    },
  );

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error("Usuário do GitHub não encontrado.");
    }

    throw new Error(
      await getGitHubErrorMessage(response, "Não foi possível buscar os eventos públicos do GitHub."),
    );
  }

  const data: unknown = await response.json();
  const events = toGitHubEvents(data).filter((event) => event.type === "PushEvent");
  const publicCommits: PublicCommit[] = [];

  for (const event of events) {
    if (publicCommits.length >= MAX_COMMITS) {
      break;
    }

    const timestamp = event.created_at;

    if (!timestamp) {
      continue;
    }

    const embeddedCommits = event.payload?.commits ?? [];
    const commits = embeddedCommits.length > 0 ? embeddedCommits : await fetchCommitsFromCompare(event);
    const fallbackAuthor = event.actor?.login || normalizedUsername;

    publicCommits.push(
      ...commits.flatMap((commit) => toPublicCommit(commit, timestamp, fallbackAuthor)),
    );
  }

  return publicCommits.slice(0, MAX_COMMITS);
}
