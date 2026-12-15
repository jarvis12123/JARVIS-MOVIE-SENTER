
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Film,
  Star,
  Clock,
  UserRound,
  Loader2,
  Globe,
  MonitorPlay,
  Send
} from "lucide-react";

type MovieDetails = {
  title: string;
  year: string;
  overview: string;
  rating: string;
  runtime: string;
  ageRating: string;
  posterUrl: string;
  imdbId: string;
  genres: string[];
  cast: string[];
  directors: string[];
  countries: string[];
  subtitleBy: string;
  qualities: string[];
  sourceUrl: string;
};

export default function MovieDetailsPage() {
  const router = useRouter();

  const [movie, setMovie] = useState<MovieDetails | null>(null);
  const [poster, setPoster] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recipientJid, setRecipientJid] = useState("");
  const [selectedQualities, setSelectedQualities] = useState<string[]>([]);
  const [creatingTask, setCreatingTask] = useState(false);
  const [taskMessage, setTaskMessage] = useState("");
  const [taskId, setTaskId] = useState("");

  useEffect(() => {
    let active = true;

    async function loadDetails() {
      try {
        const params = new URLSearchParams(
          window.location.search
        );

        const movieUrl = params.get("url") || "";
        const searchPoster = params.get("poster") || "";

        if (!movieUrl) {
          throw new Error("Movie URL is missing.");
        }

        if (active) {
          setPoster(searchPoster);
        }

        const response = await fetch(
          `/api/movies/details?url=${encodeURIComponent(movieUrl)}`,
          { cache: "no-store" }
        );

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(
            data.message || "Could not load movie details."
          );
        }

        if (active) {
          setMovie(data.movie);

          // Search result poster takes priority.
          // Details API poster is used only as fallback.
          setPoster(
            searchPoster || data.movie.posterUrl || ""
          );
        }
      } catch (e) {
        if (active) {
          setError(
            e instanceof Error
              ? e.message
              : "Details loading failed."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadDetails();

    return () => {
      active = false;
    };
  }, []);

  function toggleAllQualities() {
    if (!movie) return;
    setSelectedQualities((current) => current.length === movie.qualities.length ? [] : [...movie.qualities]);
  }

  async function createDeliveryTask() {
    if (!movie) return;
    if (!movie.sourceUrl) {
      setTaskMessage("Movie source reference is missing. Go back to Movie Search and reopen the details page.");
      return;
    }
    if (!recipientJid.trim() || selectedQualities.length === 0) return;
    setCreatingTask(true);
    setTaskMessage("");
    setTaskId("");
    try {
      const response = await fetch("/api/movies/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceUrl: movie.sourceUrl,
          imdbId: movie.imdbId,
          recipientJid: recipientJid.trim(),
          selectedQualities,
          details: {
            year: movie.year,
            overview: movie.overview,
            rating: movie.rating,
            runtime: movie.runtime,
            ageRating: movie.ageRating,
            posterUrl: movie.posterUrl,
            genres: movie.genres,
            cast: movie.cast,
            directors: movie.directors,
            countries: movie.countries,
            subtitleBy: movie.subtitleBy,
          },
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Could not create task.");
      setTaskId(data.task.task_id);
      setTaskMessage("Task එක Supabase වෙත සාර්ථකව Queue කළා. WhatsApp delivery තවම සම්බන්ධ කර නැහැ.");
    } catch (e) {
      setTaskMessage(e instanceof Error ? e.message : "Task creation failed.");
    } finally {
      setCreatingTask(false);
    }
  }

  if (loading) {
    return (
      <div className="movie-loading">
        <Loader2 className="spin" size={25} />
        Loading full movie details...
      </div>
    );
  }

  if (error || !movie) {
    return (
      <div className="page-stack">
        <button
          className="movie-back-button"
          onClick={() => router.push("/movies")}
        >
          <ArrowLeft size={17} />
          Back to Movie Search
        </button>

        <div className="movie-error">
          {error || "Movie not found."}
        </div>
      </div>
    );
  }

  return (
    <div className="page-stack movie-details-page">
      <button
        className="movie-back-button"
        onClick={() => router.push("/movies")}
      >
        <ArrowLeft size={17} />
        Back to Movie Search
      </button>

      <section className="panel movie-full-panel">
        <div className="eyebrow">MOVIE INFORMATION</div>

        <div className="movie-full-layout">
          <div className="movie-full-poster">
            {poster ? (
              <img src={poster} alt={movie.title} />
            ) : (
              <Film size={50} />
            )}
          </div>

          <div className="movie-full-content">
            <div className="eyebrow">CINESUBZ MOVIE</div>

            <h1>{movie.title}</h1>

            <div className="movie-meta">
              {movie.year && <span>{movie.year}</span>}

              {movie.rating && (
                <span>
                  <Star size={14} />
                  {movie.rating}
                </span>
              )}

              {movie.runtime && (
                <span>
                  <Clock size={14} />
                  {movie.runtime}
                </span>
              )}

              {movie.ageRating && (
                <span>{movie.ageRating}</span>
              )}
            </div>

            {movie.overview && (
              <div className="movie-full-description">
                <h3>Overview</h3>
                <p>{movie.overview}</p>
              </div>
            )}

            {movie.genres.length > 0 && (
              <div className="movie-full-section">
                <h3>Genres</h3>
                <div className="movie-tags">
                  {movie.genres.map((genre, index) => (
                    <span key={`${genre}-${index}`}>
                      {genre}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {movie.imdbId && (
              <div className="movie-full-info-row">
                <strong>IMDb ID</strong>
                <span>{movie.imdbId}</span>
              </div>
            )}

            {movie.countries.length > 0 && (
              <div className="movie-full-info-row">
                <Globe size={15} />
                <strong>Country</strong>
                <span>{movie.countries.join(", ")}</span>
              </div>
            )}

            {movie.directors.length > 0 && (
              <div className="movie-full-info-row">
                <strong>Director</strong>
                <span>{movie.directors.join(", ")}</span>
              </div>
            )}

            {movie.cast.length > 0 && (
              <div className="movie-full-section">
                <h3>
                  <UserRound size={16} />
                  Cast
                </h3>

                <div className="movie-cast-list">
                  {movie.cast.map((person, index) => (
                    <span key={`${person}-${index}`}>
                      {person}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {movie.subtitleBy && (
              <div className="movie-full-info-row">
                <strong>Subtitles by</strong>
                <span>{movie.subtitleBy}</span>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="panel movie-quality-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">MEDIA INFORMATION</div>
            <h2>Available Qualities</h2>
          </div>

          <MonitorPlay size={23} />
        </div>

        {movie.qualities.length > 0 ? (
          <>
            <p>
              Quality options reported by the movie provider.
            </p>

            <div className="movie-quality-list">
              {movie.qualities.map((quality, index) => (
                <label className="movie-quality-item" key={`${quality}-${index}`}>
                  <input
                    type="checkbox"
                    checked={selectedQualities.includes(quality)}
                    onChange={(event) => setSelectedQualities((current) => event.target.checked ? [...current, quality] : current.filter((item) => item !== quality))}
                  />
                  <Film size={17} />
                  <strong>{quality}</strong>
                </label>
              ))}
            </div>
            <div className="library-form">
              <button type="button" className="library-submit" onClick={toggleAllQualities} disabled={!movie.qualities.length}>
                {selectedQualities.length === movie.qualities.length && movie.qualities.length ? "Deselect All" : "All Quality"}
              </button>
              <label htmlFor="recipient-jid">WhatsApp JID</label>
              <input id="recipient-jid" type="text" value={recipientJid} onChange={(event) => setRecipientJid(event.target.value)} placeholder="947XXXXXXXX@s.whatsapp.net" maxLength={40} />
              <button type="button" className="library-submit" onClick={createDeliveryTask} disabled={creatingTask || !recipientJid.trim() || selectedQualities.length === 0}>
                {creatingTask ? <Loader2 className="spin" size={17} /> : <Send size={17} />}
                {creatingTask ? "Creating Task..." : "Send to WhatsApp"}
              </button>
              {taskMessage && <div className="library-message">{taskMessage}</div>}
              {taskId && <div className="movie-full-info-row"><strong>Task ID</strong><code>{taskId}</code></div>}
            </div>
            <p>තෝරාගත් quality labels සහ අවසර ලත් review/details පමණක් Task එකට ඇතුළත් වේ. සම්පූර්ණ movie file එකක් හෝ download link එකක් නිර්මාණය කරන්නේ නැහැ.</p>
          </>
        ) : (
          <div className="movie-quality-empty">
            Quality information is not available in the API response.
          </div>
        )}
      </section>
    </div>
  );
}
