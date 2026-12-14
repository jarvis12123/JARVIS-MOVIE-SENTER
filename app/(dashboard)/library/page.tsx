
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Clapperboard,
  Film,
  Search,
  Trash2,
} from "lucide-react";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  addMovieAction,
  deleteMovieAction,
} from "./actions";

export const dynamic = "force-dynamic";

type LibraryPageProps = {
  searchParams: Promise<{
    q?: string;
    saved?: string;
    deleted?: string;
    error?: string;
  }>;
};

export default async function LibraryPage({
  searchParams,
}: LibraryPageProps) {
  const params = await searchParams;
  const query = (params.q ?? "").trim().slice(0, 80);

  const ownerEmail = process.env.JARVIS_OWNER_EMAIL
    ?.trim()
    .toLowerCase();

  if (!ownerEmail) {
    redirect("/login");
  }

  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  const email = user?.email?.trim().toLowerCase();

  if (authError || !user || !email || email !== ownerEmail) {
    redirect("/login");
  }

  let moviesQuery = supabase
    .from("jarvis_movie_library")
    .select(
      "id,title,media_type,overview,release_date,created_at,provider"
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (query) {
    moviesQuery = moviesQuery.ilike("title", `%${query}%`);
  }

  const { data: movies, error } = await moviesQuery;

  return (
    <div className="page-stack">
      <section className="welcome-row">
        <div>
          <div className="eyebrow">MEDIA / COLLECTION</div>
          <h1>Movie Library</h1>
          <p>
            Your personal collection of saved movie and TV metadata.
          </p>
        </div>

        <div className="date-chip">
          {movies?.length ?? 0} RECORDS
        </div>
      </section>

      {params.saved === "1" && (
        <div className="library-message success">
          Movie successfully added to your library.
        </div>
      )}

      {params.deleted === "1" && (
        <div className="library-message success">
          Movie removed from your library.
        </div>
      )}

      {params.error && (
        <div className="library-message error">
          {params.error === "invalid" && "Please check the entered information."}
          {params.error === "save" && "Unable to save the movie."}
          {params.error === "delete" && "Unable to delete the movie."}
          {params.error === "notfound" && "Movie record was not found."}
          {!["invalid", "save", "delete", "notfound"].includes(params.error) &&
            "An unexpected error occurred."}
        </div>
      )}

      <section className="panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">COLLECTION MANAGER</div>
            <h2>Add a movie</h2>
          </div>
          <Clapperboard size={21} />
        </div>

        <form action={addMovieAction} className="library-form">
          <label htmlFor="movie-title">Movie / TV title</label>
          <input
            id="movie-title"
            name="title"
            type="text"
            maxLength={160}
            placeholder="Enter title..."
            required
          />

          <label htmlFor="media-type">Media type</label>
          <select id="media-type" name="media_type" defaultValue="movie">
            <option value="movie">Movie</option>
            <option value="tv">TV Series</option>
          </select>

          <label htmlFor="release-date">Release date</label>
          <input
            id="release-date"
            name="release_date"
            type="date"
          />

          <label htmlFor="movie-overview">Overview</label>
          <textarea
            id="movie-overview"
            name="overview"
            rows={4}
            maxLength={2000}
            placeholder="Short description..."
          />

          <button className="library-submit" type="submit">
            Add to library
          </button>
        </form>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">YOUR COLLECTION</div>
            <h2>Saved titles</h2>
          </div>
          <Film size={21} />
        </div>

        <form method="GET" action="/library" className="library-search">
          <Search size={18} />

          <input
            type="search"
            name="q"
            defaultValue={query}
            placeholder="Search your library..."
            maxLength={80}
          />

          <button type="submit">Search</button>

          {query && (
            <Link href="/library">Clear</Link>
          )}
        </form>

        {error ? (
          <p>Unable to load your movie library. Please try again.</p>
        ) : !movies || movies.length === 0 ? (
          <div className="library-empty">
            <Clapperboard size={30} />
            <h3>{query ? "No matching titles" : "Your library is empty"}</h3>
            <p>
              {query
                ? "Try another search term."
                : "Add your first movie using the form above."}
            </p>
          </div>
        ) : (
          <div className="library-list">
            {movies.map((movie) => (
              <article className="library-item" key={movie.id}>
                <div className="library-item-icon">
                  <Film size={22} />
                </div>

                <div className="library-item-info">
                  <strong>{movie.title}</strong>

                  <span>
                    {movie.media_type === "tv" ? "TV Series" : "Movie"}
                    {" · "}
                    {movie.provider.toUpperCase()}
                    {movie.release_date
                      ? ` · ${movie.release_date}`
                      : ""}
                  </span>

                  {movie.overview && (
                    <p>{movie.overview}</p>
                  )}
                </div>

                <form action={deleteMovieAction}>
                  <input
                    type="hidden"
                    name="movie_id"
                    value={movie.id}
                  />

                  <button
                    className="library-delete"
                    type="submit"
                    aria-label={`Delete ${movie.title}`}
                    title="Delete movie"
                  >
                    <Trash2 size={17} />
                  </button>
                </form>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
