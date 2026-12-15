import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isCinesubzMovieUrl, requireMovieOwner } from "@/lib/cinesubz/server";

export const dynamic = "force-dynamic";

const JID = /^([0-9]{5,20})(?::[0-9]{1,5})?@(s\.whatsapp\.net|g\.us|lid)$/;
const QUALITY = /^[\p{L}\p{N} ._+()•-]{1,120}$/u;

function cleanString(value: unknown, max = 500): string | null {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;
}

export async function POST(request: NextRequest) {
  try {
    await requireMovieOwner();
    const body = await request.json() as Record<string, unknown>;
    const sourceUrl = cleanString(body.sourceUrl, 4000);
    const rawRecipientJid = cleanString(body.recipientJid, 40);
    // Baileys may expose device-qualified JIDs (number:device@s.whatsapp.net).
    // Store the canonical user/group JID without the device suffix.
    const jidMatch = rawRecipientJid?.match(JID);
    const recipientJid = jidMatch ? `${jidMatch[1]}@${jidMatch[2]}` : null;
    const rawQualities = Array.isArray(body.selectedQualities) ? body.selectedQualities : [];
    const selectedQualities = [...new Set(rawQualities.map((item) => cleanString(item, 120)).filter((item): item is string => !!item && QUALITY.test(item)))];
    const detailsInput = body.details && typeof body.details === "object" ? body.details as Record<string, unknown> : {};

    if (!sourceUrl || !isCinesubzMovieUrl(sourceUrl)) {
      return NextResponse.json({ success: false, message: "Movie source reference is missing or invalid. Reload the movie details page and try again." }, { status: 400 });
    }
    if (!recipientJid) {
      return NextResponse.json({ success: false, message: "WhatsApp JID is invalid. Use a number like 947XXXXXXXX@s.whatsapp.net." }, { status: 400 });
    }
    if (!selectedQualities.length || selectedQualities.length !== rawQualities.length || selectedQualities.length > 20) {
      return NextResponse.json({ success: false, message: "Select at least one valid quality." }, { status: 400 });
    }

    // Persist only a one-way reference hash. Never store movie title or provider URL.
    const movieReference = createHash("sha256").update(sourceUrl).digest("hex");
    const details = {
      imdb_id: cleanString(body.imdbId, 24),
      year: cleanString(detailsInput.year, 12),
      overview: cleanString(detailsInput.overview, 3000),
      rating: cleanString(detailsInput.rating, 20),
      runtime: cleanString(detailsInput.runtime, 40),
      age_rating: cleanString(detailsInput.ageRating, 20),
      poster_url: cleanString(detailsInput.posterUrl, 2000),
      genres: Array.isArray(detailsInput.genres) ? detailsInput.genres.filter((v): v is string => typeof v === "string").slice(0, 30) : [],
      cast: Array.isArray(detailsInput.cast) ? detailsInput.cast.filter((v): v is string => typeof v === "string").slice(0, 40) : [],
      directors: Array.isArray(detailsInput.directors) ? detailsInput.directors.filter((v): v is string => typeof v === "string").slice(0, 20) : [],
      countries: Array.isArray(detailsInput.countries) ? detailsInput.countries.filter((v): v is string => typeof v === "string").slice(0, 20) : [],
      subtitle_by: cleanString(detailsInput.subtitleBy, 200),
    };

    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) return NextResponse.json({ success: false, message: "Unauthorized." }, { status: 401 });

    const { data: task, error } = await supabase
      .from("jarvis_movie_delivery_tasks")
      .insert({
        user_id: user.id,
        movie_reference: movieReference,
        imdb_id: details.imdb_id,
        recipient_jid: recipientJid,
        selected_qualities: selectedQualities,
        details,
        status: "queued",
      })
      .select("task_id,recipient_jid,selected_qualities,status,created_at")
      .single();
    if (error) throw error;

    return NextResponse.json({ success: true, task, message: "Task queued in Supabase." });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create task.";
    return NextResponse.json({ success: false, message }, { status: message === "Unauthorized." ? 401 : 500 });
  }
}
