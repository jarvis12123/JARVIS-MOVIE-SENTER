
import "server-only";

import { createSupabaseServerClient } from "@/lib/supabase/server";

const OWNER_EMAIL = process.env.JARVIS_OWNER_EMAIL
  ?.trim()
  .toLowerCase();

const API_KEY = process.env.MOCHI_API_KEY?.trim();

const API_BASE = (
  process.env.CINESUBZ_API_BASE_URL ||
  "https://mochi-apis.koyeb.app"
).replace(/\/+$/, "");

export async function requireMovieOwner() {
  if (!OWNER_EMAIL) {
    throw new Error("Owner configuration is missing.");
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();

  const email = data.user?.email?.trim().toLowerCase();

  if (error || !email || email !== OWNER_EMAIL) {
    throw new Error("Unauthorized.");
  }
}

export async function cinesubzRequest(
  endpoint: "search" | "info",
  params: Record<string, string>
) {
  if (!API_KEY) {
    throw new Error("MOCHI_API_KEY is not configured.");
  }

  const url = new URL(
    `${API_BASE}/api/movie/cinesubz/${endpoint}`
  );

  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value);
  }

  url.searchParams.set("api_key", API_KEY);

  const response = await fetch(url, {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store",
    signal: AbortSignal.timeout(20000)
  });

  if (!response.ok) {
    throw new Error(`Cinesubz API error: ${response.status}`);
  }

  const result: unknown = await response.json();

  if (
    !result ||
    typeof result !== "object" ||
    Array.isArray(result)
  ) {
    throw new Error("Invalid API response.");
  }

  const body = result as Record<string, unknown>;

  if (body.success === false) {
    throw new Error(
      typeof body.message === "string"
        ? body.message
        : "Cinesubz request failed."
    );
  }

  return body;
}

export function isCinesubzMovieUrl(value: string) {
  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      url.hostname.replace(/^www\./, "") === "cinesubz.net" &&
      !url.username &&
      !url.password &&
      !url.port &&
      url.pathname.startsWith("/movies/")
    );
  } catch {
    return false;
  }
}
