import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isCinesubzMovieUrl, requireMovieOwner } from "@/lib/cinesubz/server";

export const dynamic = "force-dynamic";

type Payload = {
  sourceUrl?: unknown;
  year?: unknown;
  rating?: unknown;
  runtime?: unknown;
  posterUrl?: unknown;
  imdbId?: unknown;
  genres?: unknown;
  cast?: unknown;
  directors?: unknown;
  countries?: unknown;
};

function clean(value: unknown, max = 2000): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function stringArray(value: unknown, limit: number, itemLimit = 100): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim().slice(0, itemLimit))
    .filter(Boolean)
    .slice(0, limit);
}

function numeric(value: string): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function POST(request: NextRequest) {
  try {
    await requireMovieOwner();
    const body = (await request.json()) as Payload;
    const sourceUrl = clean(body.sourceUrl, 1000);
    const imdbId = clean(body.imdbId, 32);

    if (!isCinesubzMovieUrl(sourceUrl)) {
      return NextResponse.json(
        { success: false, message: "Invalid media reference." },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ success: false, message: "Unauthorized." }, { status: 401 });
    }

    // The source URL is used only in memory to derive a non-reversible lookup key.
    // Neither the URL nor the movie name is written to Supabase.
    const providerId = createHash("sha256").update(sourceUrl).digest("hex");

    const year = clean(body.year, 4);
    const releaseDate = /^\d{4}$/.test(year) ? `${year}-01-01` : null;
    const runtimeText = clean(body.runtime, 30);
    const runtimeMatch = runtimeText.match(/\d+/);
    const runtimeMinutes = runtimeMatch ? Number(runtimeMatch[0]) : null;
    const rating = numeric(clean(body.rating, 20));

    const metadata = {
      poster_url: clean(body.posterUrl, 2000),
      runtime: runtimeText,
      genres: stringArray(body.genres, 30),
      cast: stringArray(body.cast, 30),
      directors: stringArray(body.directors, 20),
      countries: stringArray(body.countries, 20),
    };

    const values = {
      user_id: user.id,
      provider: "manual",
      provider_id: providerId,
      imdb_id: imdbId || null,
      media_type: "movie",
      poster_path: null,
      backdrop_path: null,
      release_date: releaseDate,
      vote_average: rating !== null && rating >= 0 && rating <= 10 ? rating : null,
      runtime_minutes: runtimeMinutes !== null && runtimeMinutes >= 0 ? runtimeMinutes : null,
      metadata,
      updated_at: new Date().toISOString(),
    };

    const { data: existing, error: lookupError } = await supabase
      .from("jarvis_movie_library")
      .select("id")
      .eq("user_id", user.id)
      .eq("provider", "manual")
      .eq("provider_id", providerId)
      .maybeSingle();

    if (lookupError) throw lookupError;

    let movieId: string;
    let alreadySaved = false;

    if (existing?.id) {
      const { data, error } = await supabase
        .from("jarvis_movie_library")
        .update(values)
        .eq("id", existing.id)
        .eq("user_id", user.id)
        .select("id")
        .single();
      if (error || !data) throw error || new Error("Record update failed.");
      movieId = data.id;
      alreadySaved = true;
    } else {
      const { data, error } = await supabase
        .from("jarvis_movie_library")
        .insert(values)
        .select("id")
        .single();
      if (error || !data) throw error || new Error("Record insert failed.");
      movieId = data.id;
    }

    // Generic activity label only. Never include movie names, descriptions or source URLs.
    const { error: eventError } = await supabase.from("jarvis_activity_events").insert({
      user_id: user.id,
      event_type: alreadySaved ? "media_record_updated" : "media_record_created",
      title: alreadySaved ? "Media record updated" : "Media record created",
      description: null,
      metadata: { movie_id: movieId, provider: "manual" },
    });
    if (eventError) throw eventError;

    return NextResponse.json({ success: true, movieId, alreadySaved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Record save failed.";
    const status = message === "Unauthorized." ? 401 : 500;
    return NextResponse.json({ success: false, message }, { status });
  }
}
