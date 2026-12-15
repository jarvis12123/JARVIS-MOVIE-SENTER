import { redirect } from "next/navigation";
import { Clapperboard, Film, Trash2 } from "lucide-react";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { addMovieAction, deleteMovieAction } from "./actions";

export const dynamic = "force-dynamic";

type LibraryPageProps = {
  searchParams: Promise<{
    saved?: string;
    deleted?: string;
    error?: string;
  }>;
};

export default async function LibraryPage({ searchParams }: LibraryPageProps) {
  const params = await searchParams;
  const ownerEmail = process.env.JARVIS_OWNER_EMAIL?.trim().toLowerCase();
  if (!ownerEmail) redirect("/login");

  const supabase = await createSupabaseServerClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  const email = user?.email?.trim().toLowerCase();
  if (authError || !user || !email || email !== ownerEmail) redirect("/login");

  const { data: records, error } = await supabase
    .from("jarvis_movie_library")
    .select("id,media_type,created_at,provider")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  return (
    <div className="page-stack">
      <section className="welcome-row">
        <div>
          <div className="eyebrow">MEDIA / COLLECTION</div>
          <h1>Movie Library</h1>
          <p>Anonymous records identified only by Main ID. Movie names are not stored.</p>
        </div>
        <div className="date-chip">{records?.length ?? 0} RECORDS</div>
      </section>

      {params.saved === "1" && <div className="library-message success">Anonymous record created.</div>}
      {params.deleted === "1" && <div className="library-message success">Record removed.</div>}
      {params.error && (
        <div className="library-message error">
          {params.error === "invalid" && "Please check the submitted information."}
          {params.error === "save" && "Unable to save the record."}
          {params.error === "delete" && "Unable to delete the record."}
          {params.error === "notfound" && "Record was not found."}
          {!["invalid", "save", "delete", "notfound"].includes(params.error) && "An unexpected error occurred."}
        </div>
      )}

      <section className="panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">COLLECTION MANAGER</div>
            <h2>Create anonymous Main ID</h2>
          </div>
          <Clapperboard size={21} />
        </div>
        <p>This creates a UUID record only. No title, overview, source URL or movie name is submitted.</p>
        <form action={addMovieAction} className="library-form">
          <label htmlFor="media-type">Record type</label>
          <select id="media-type" name="media_type" defaultValue="movie">
            <option value="movie">Movie record</option>
            <option value="tv">TV record</option>
          </select>
          <button className="library-submit" type="submit">Create Main ID</button>
        </form>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">YOUR COLLECTION</div>
            <h2>Saved Main IDs</h2>
          </div>
          <Film size={21} />
        </div>

        {error ? (
          <p>Unable to load records. Please try again.</p>
        ) : !records?.length ? (
          <div className="library-empty">
            <Clapperboard size={30} />
            <h3>Your library is empty</h3>
            <p>Create an anonymous Main ID above. No movie name is required.</p>
          </div>
        ) : (
          <div className="library-list">
            {records.map((record) => (
              <article className="library-item" key={record.id}>
                <div className="library-item-icon"><Film size={22} /></div>
                <div className="library-item-info">
                  <strong>Main ID</strong>
                  <code>{record.id}</code>
                  <span>
                    {record.media_type === "tv" ? "TV record" : "Movie record"}
                    {" · "}{record.provider.toUpperCase()}
                    {" · "}{new Date(record.created_at).toLocaleString("en-LK")}
                  </span>
                </div>
                <form action={deleteMovieAction}>
                  <input type="hidden" name="movie_id" value={record.id} />
                  <button className="library-delete" type="submit" aria-label="Delete anonymous record" title="Delete record">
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
