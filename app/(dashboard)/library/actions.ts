"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSupabaseServerClient } from "@/lib/supabase/server";

async function getAuthorizedUser() {
  const ownerEmail = process.env.JARVIS_OWNER_EMAIL?.trim().toLowerCase();
  if (!ownerEmail) return null;

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  const email = user?.email?.trim().toLowerCase();

  if (error || !user || !email || email !== ownerEmail) return null;
  return { supabase, user };
}

export async function addMovieAction(formData: FormData) {
  const context = await getAuthorizedUser();
  if (!context) redirect("/login");

  const mediaType = String(formData.get("media_type") ?? "movie");
  if (mediaType !== "movie" && mediaType !== "tv") {
    redirect("/library?error=invalid");
  }

  const { supabase, user } = context;
  const { data, error } = await supabase
    .from("jarvis_movie_library")
    .insert({
      user_id: user.id,
      provider: "manual",
      media_type: mediaType,
      metadata: {},
    })
    .select("id")
    .single();

  if (error || !data) redirect("/library?error=save");

  const { error: eventError } = await supabase.from("jarvis_activity_events").insert({
    user_id: user.id,
    event_type: "media_record_created",
    title: "Media record created",
    description: null,
    metadata: { movie_id: data.id },
  });
  if (eventError) redirect("/library?error=save");

  revalidatePath("/library");
  revalidatePath("/overview");
  redirect("/library?saved=1");
}

export async function deleteMovieAction(formData: FormData) {
  const context = await getAuthorizedUser();
  if (!context) redirect("/login");

  const movieId = String(formData.get("movie_id") ?? "").trim();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(movieId)) {
    redirect("/library?error=invalid");
  }

  const { supabase, user } = context;
  const { data: record } = await supabase
    .from("jarvis_movie_library")
    .select("id")
    .eq("id", movieId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!record) redirect("/library?error=notfound");

  const { error } = await supabase
    .from("jarvis_movie_library")
    .delete()
    .eq("id", movieId)
    .eq("user_id", user.id);

  if (error) redirect("/library?error=delete");

  // No movie title or descriptive text is stored in the activity event.
  await supabase.from("jarvis_activity_events").insert({
    user_id: user.id,
    event_type: "media_record_deleted",
    title: "Media record removed",
    description: null,
    metadata: {},
  });

  revalidatePath("/library");
  revalidatePath("/overview");
  redirect("/library?deleted=1");
}
