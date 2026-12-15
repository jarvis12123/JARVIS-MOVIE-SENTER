import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireMovieOwner } from "@/lib/cinesubz/server";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const JID = /^[0-9]{5,20}@(s\.whatsapp\.net|g\.us|lid)$/;

export async function POST(request: NextRequest) {
  try {
    await requireMovieOwner();
    const body = await request.json() as {
      movieId?: unknown;
      recipientJid?: unknown;
      qualityLinkIds?: unknown;
    };

    const movieId = typeof body.movieId === "string" ? body.movieId : "";
    const recipientJid = typeof body.recipientJid === "string" ? body.recipientJid.trim() : "";
    const rawIds = Array.isArray(body.qualityLinkIds) ? body.qualityLinkIds : [];
    const qualityLinkIds = [...new Set(rawIds.map(Number).filter((id) => Number.isSafeInteger(id) && id > 0))];

    if (!UUID.test(movieId) || !JID.test(recipientJid) ||
        qualityLinkIds.length === 0 || qualityLinkIds.length > 20 ||
        qualityLinkIds.length !== rawIds.length) {
      return NextResponse.json(
        { success: false, message: "Check the Main ID, WhatsApp JID and selected qualities." },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return NextResponse.json({ success: false, message: "Unauthorized." }, { status: 401 });
    }

    const { data: movie, error: movieError } = await supabase
      .from("jarvis_movie_library")
      .select("id")
      .eq("id", movieId)
      .eq("user_id", user.id)
      .maybeSingle();
    if (movieError) throw movieError;
    if (!movie) {
      return NextResponse.json({ success: false, message: "Main ID not found." }, { status: 404 });
    }

    const { data: links, error: linksError } = await supabase
      .from("jarvis_movie_quality_links")
      .select("id,quality,media_url")
      .eq("movie_id", movieId)
      .eq("user_id", user.id)
      .in("id", qualityLinkIds);
    if (linksError) throw linksError;
    if (!links || links.length !== qualityLinkIds.length) {
      return NextResponse.json({ success: false, message: "One or more selected quality links are unavailable." }, { status: 400 });
    }

    const { data: saved, error: saveError } = await supabase
      .from("jarvis_movie_quality_send_requests")
      .insert({
        movie_id: movieId,
        user_id: user.id,
        recipient_jid: recipientJid,
        selected_qualities: links.map((link) => link.quality),
        quality_link_ids: links.map((link) => link.id),
        quality_links_snapshot: links.map((link) => ({
          quality_link_id: link.id,
          quality: link.quality,
          media_url: link.media_url,
        })),
        status: "queued",
      })
      .select("id,movie_id,recipient_jid,selected_qualities,quality_link_ids,quality_links_snapshot,status,created_at")
      .single();
    if (saveError) throw saveError;

    return NextResponse.json({
      success: true,
      request: saved,
      taskId: saved.id,
      message: "Task queued in Supabase. WhatsApp delivery requires the Railway worker send endpoint to be connected.",
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not save send request.";
    return NextResponse.json(
      { success: false, message },
      { status: message === "Unauthorized." ? 401 : 500 }
    );
  }
}
