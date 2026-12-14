
"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/lib/supabase/server";

async function getAuthorizedUser() {
  const ownerEmail = process.env.JARVIS_OWNER_EMAIL
    ?.trim()
    .toLowerCase();

  if (!ownerEmail) {
    return null;
  }

  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  const email = user?.email?.trim().toLowerCase();

  if (error || !user || !email || email !== ownerEmail) {
    return null;
  }

  return { supabase, user };
}

export async function addMovieAction(formData: FormData) {
  const context = await getAuthorizedUser();

  if (!context) {
    redirect("/login");
  }

  const title = String(formData.get("title") ?? "").trim();
  const mediaType = String(formData.get("media_type") ?? "movie");
  const overview = String(formData.get("overview") ?? "").trim();
  const releaseDate = String(formData.get("release_date") ?? "").trim();

  if (!title || title.length > 160) {
    redirect("/library?error=invalid");
  }

  if (mediaType !== "movie" && mediaType !== "tv") {
    redirect("/library?error=invalid");
  }

  if (overview.length > 2000) {
    redirect("/library?error=invalid");
  }

  if (releaseDate && !/^\d{4}-\d{2}-\d{2}$/.test(releaseDate)) {
    redirect("/library?error=invalid");
  }

  const { supabase, user } = context;

  const { data, error } = await supabase
    .from("jarvis_movie_library")
    .insert({
      user_id: user.id,
      provider: "manual",
      title,
      media_type: mediaType,
      overview: overview || null,
      release_date: releaseDate || null,
    })
    .select("id")
    .single();

  if (error || !data) {
    redirect("/library?error=save");
  }

  await supabase.from("jarvis_activity_events").insert({
    user_id: user.id,
    event_type: "movie_added",
    title: "Movie added to library",
    description: title,
    metadata: {
      movie_id: data.id,
    },
  });

  revalidatePath("/library");
  revalidatePath("/overview");

  redirect("/library?saved=1");
}

export async function deleteMovieAction(formData: FormData) {
  const context = await getAuthorizedUser();

  if (!context) {
    redirect("/login");
  }

  const movieId = String(formData.get("movie_id") ?? "").trim();

  if (
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      movieId
    )
  ) {
    redirect("/library?error=invalid");
  }

  const { supabase, user } = context;

  const { data: movie } = await supabase
    .from("jarvis_movie_library")
    .select("title")
    .eq("id", movieId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (!movie) {
    redirect("/library?error=notfound");
  }

  const { error } = await supabase
    .from("jarvis_movie_library")
    .delete()
    .eq("id", movieId)
    .eq("user_id", user.id);

  if (error) {
    redirect("/library?error=delete");
  }

  await supabase.from("jarvis_activity_events").insert({
    user_id: user.id,
    event_type: "movie_deleted",
    title: "Movie removed from library",
    description: movie.title,
    metadata: {
      movie_id: movieId,
    },
  });

  revalidatePath("/library");
  revalidatePath("/overview");

  redirect("/library?deleted=1");
}
