import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isCinesubzMovieUrl, requireMovieOwner } from "@/lib/cinesubz/server";

export const dynamic = "force-dynamic";

type Payload = {
  title?: unknown;
  sourceUrl?: unknown;
  year?: unknown;
  overview?: unknown;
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

function numeric(value: string): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function POST(request: NextRequest) {
  try {
    await requireMovieOwner();
    const body = (await request.json()) as Payload;
    const title = clean(body.title, 160);
    const sourceUrl = clean(body.sourceUrl, 1000);
    const imdbId = clean(body.imdbId, 32);

    if (!title || !isCinesubzMovieUrl(sourceUrl)) {
      return NextResponse.json(
        { success: false, message: "Invalid movie metadata." },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ success: false, message: "Unauthorized." }, { status: 401 });
    }

    const year = clean(body.year, 4);
    const releaseDate = /^\d{4}$/.test(year) ? `${year}-01-01` : null;
    const runtimeText = clean(body.runtime, 30);
    const runtimeMatch = runtimeText.match(/\d+/);
    const runtimeMinutes = runtimeMatch ? Number(runtimeMatch[0]) : null;
    const rating = numeric(clean(body.rating, 20));

    const metadata = {
      source_url: sourceUrl,
      poster_url: clean(body.posterUrl, 2000),
      runtime: runtimeText,
      genres: Array.isArray(body.genres) ? body.genres.slice(0, 30) : [],
      cast: Array.isArray(body.cast) ? body.cast.slice(0, 30) : [],
      directors: Array.isArray(body.directors) ? body.directors.slice(0, 20) : [],
      countries: Array.isArray(body.countries) ? body.countries.slice(0, 20) : [],
    };

    const values = {
      user_id: user.id,
      provider: "manual",
      provider_id: sourceUrl,
      imdb_id: imdbId || null,
      title,
      original_title: title,
      media_type: "movie",
      overview: clean(body.overview, 2000) || null,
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
      .eq("provider_id", sourceUrl)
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
      if (error || !data) throw error || new Error("Movie update failed.");
      movieId = data.id;
      alreadySaved = true;
    } else {
      const { data, error } = await supabase
        .from("jarvis_movie_library")
        .insert(values)
        .select("id")
        .single();
      if (error || !data) throw error || new Error("Movie insert failed.");
      movieId = data.id;
    }

    await supabase.from("jarvis_activity_events").insert({
      user_id: user.id,
      event_type: alreadySaved ? "movie_metadata_updated" : "movie_imported",
      title: alreadySaved ? "Movie metadata updated" : "Movie imported",
      description: title,
      metadata: { movie_id: movieId, provider: "manual", source_url: sourceUrl },
    });

    return NextResponse.json({ success: true, movieId, alreadySaved });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Movie import failed.";
    const status = message === "Unauthorized." ? 401 : 500;
    return NextResponse.json({ success: false, message }, { status });
  }
}
