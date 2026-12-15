import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireMovieOwner } from "@/lib/cinesubz/server";

export const dynamic = "force-dynamic";

const QUALITIES = ["360p", "480p", "720p", "1080p", "1440p", "2160p", "other"] as const;

async function getContext() {
  await requireMovieOwner();
  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw new Error("Unauthorized.");
  return { supabase, user };
}

export async function GET(request: NextRequest) {
  try {
    const { supabase, user } = await getContext();
    const movieId = request.nextUrl.searchParams.get("movieId") || "";
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(movieId)) {
      return NextResponse.json({ success: false, message: "Invalid Main ID." }, { status: 400 });
    }

    const { data: movie, error: movieError } = await supabase
      .from("jarvis_movie_library").select("id").eq("id", movieId).eq("user_id", user.id).maybeSingle();
    if (movieError) throw movieError;
    if (!movie) return NextResponse.json({ success: false, message: "Movie not found." }, { status: 404 });

    const { data, error } = await supabase
      .from("jarvis_movie_quality_links")
      .select("id,movie_id,quality,media_url,created_at,updated_at")
      .eq("movie_id", movieId).eq("user_id", user.id).order("quality");
    if (error) throw error;
    return NextResponse.json({ success: true, links: data || [] });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load quality links.";
    return NextResponse.json({ success: false, message }, { status: message === "Unauthorized." ? 401 : 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const { supabase, user } = await getContext();
    const body = await request.json() as {
      movieId?: unknown; quality?: unknown; mediaUrl?: unknown; authorizationConfirmed?: unknown;
    };
    const movieId = typeof body.movieId === "string" ? body.movieId : "";
    const quality = typeof body.quality === "string" ? body.quality : "";
    const mediaUrl = typeof body.mediaUrl === "string" ? body.mediaUrl.trim() : "";

    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(movieId) ||
        !QUALITIES.includes(quality as typeof QUALITIES[number]) ||
        body.authorizationConfirmed !== true || mediaUrl.length > 4000) {
      return NextResponse.json({ success: false, message: "Check the movie, quality, URL and authorization confirmation." }, { status: 400 });
    }

    let parsed: URL;
    try { parsed = new URL(mediaUrl); } catch {
      return NextResponse.json({ success: false, message: "Enter a valid HTTPS URL." }, { status: 400 });
    }
    if (parsed.protocol !== "https:" || parsed.hostname.toLowerCase().replace(/^www\./, "") === "cinesubz.net") {
      return NextResponse.json({ success: false, message: "Only HTTPS links to media you own or are authorized to share can be saved." }, { status: 400 });
    }

    const { data: movie, error: movieError } = await supabase
      .from("jarvis_movie_library").select("id").eq("id", movieId).eq("user_id", user.id).maybeSingle();
    if (movieError) throw movieError;
    if (!movie) return NextResponse.json({ success: false, message: "Movie not found." }, { status: 404 });

    const { data, error } = await supabase
      .from("jarvis_movie_quality_links")
      .upsert({
        movie_id: movieId, user_id: user.id, quality, media_url: mediaUrl, updated_at: new Date().toISOString()
      }, { onConflict: "movie_id,quality" })
      .select("id,movie_id,quality,media_url,created_at,updated_at")
      .single();
    if (error) throw error;

    return NextResponse.json({ success: true, link: data });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save quality link.";
    return NextResponse.json({ success: false, message }, { status: message === "Unauthorized." ? 401 : 500 });
  }
}
