
"use client";

import { useState, type FormEvent } from "react";
import { Search, Film, Star, Clock, UserRound, Loader2 } from "lucide-react";

type Movie = {
  id: string;
  title: string;
  year?: string;
  rating?: string;
  posterUrl?: string;
  sourceUrl: string;
};

type Details = {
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
  sourceUrl: string;
};

export default function MoviesPage() {
  const [query, setQuery] = useState("");
  const [movies, setMovies] = useState<Movie[]>([]);
  const [selected, setSelected] = useState<Details | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function searchMovies(event: FormEvent) {
    event.preventDefault();

    setLoading(true);
    setError("");
    setSelected(null);
    setMovies([]);

    try {
      const response = await fetch(
        `/api/movies/search?q=${encodeURIComponent(query.trim())}`,
        { cache: "no-store" }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Movie search failed.");
      }

      setMovies(data.movies || []);

      if (!data.movies?.length) {
        setError("No movies found.");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Search failed.");
    } finally {
      setLoading(false);
    }
  }

  async function openMovie(movie: Movie) {
    setLoading(true);
    setError("");
    setSelected(null);

    try {
      const response = await fetch(
        `/api/movies/details?url=${encodeURIComponent(movie.sourceUrl)}`,
        { cache: "no-store" }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Could not load details.");
      }

      setSelected(data.movie);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Details failed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-stack movie-discovery">
      <div className="welcome-row">
        <div>
          <div className="eyebrow">MEDIA / CINESUBZ API</div>
          <h1>Movie Search</h1>
          <p>Discover movies and view their available metadata.</p>
        </div>
        <div className="date-chip">CINESUBZ PROVIDER</div>
      </div>

      <section className="panel movie-search-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">MOVIE DISCOVERY</div>
            <h2>Find your movie</h2>
          </div>
          <Film size={23} />
        </div>

        <form className="movie-search-form" onSubmit={searchMovies}>
          <div className="movie-search-input">
            <Search size={19} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Movie name or IMDb ID..."
              minLength={2}
              maxLength={100}
              required
            />
          </div>

          <button disabled={loading} type="submit">
            {loading ? <Loader2 className="spin" size={17} /> : <Search size={17} />}
            Search
          </button>
        </form>

        {error && <div className="movie-error">{error}</div>}
      </section>

      {loading && (
        <div className="movie-loading">
          <Loader2 className="spin" size={23} />
          Loading movie information...
        </div>
      )}

      {movies.length > 0 && (
        <section className="movie-results-section">
          <div className="movie-section-heading">
            <div>
              <div className="eyebrow">SEARCH RESULTS</div>
              <h2>Movies found</h2>
            </div>
            <span>{movies.length} results</span>
          </div>

          <div className="movie-results-grid">
            {movies.map((movie) => (
              <button
                type="button"
                key={movie.id}
                className={`movie-card ${selected?.sourceUrl === movie.sourceUrl ? "selected" : ""}`}
                onClick={() => openMovie(movie)}
              >
                <div className="movie-poster">
                  {movie.posterUrl ? (
                    <img src={movie.posterUrl} alt={movie.title} />
                  ) : (
                    <Film size={34} />
                  )}
                </div>
                <div className="movie-card-info">
                  <strong>{movie.title}</strong>
                  <span>{movie.year || "Year unavailable"}</span>
                  {movie.rating && (
                    <small><Star size={13} /> {movie.rating}</small>
                  )}
                  <span className="movie-card-action">View details →</span>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {selected && (
        <section className="panel movie-details-panel">
          <div className="eyebrow">MOVIE DETAILS</div>

          <div className="movie-details-layout">
            <div className="movie-details-poster">
              {selected.posterUrl ? (
                <img src={selected.posterUrl} alt={selected.title} />
              ) : (
                <Film size={45} />
              )}
            </div>

            <div className="movie-details-content">
              <h2>{selected.title}</h2>

              <div className="movie-meta">
                {selected.year && <span>{selected.year}</span>}
                {selected.rating && <span><Star size={14} /> {selected.rating}</span>}
                {selected.runtime && <span><Clock size={14} /> {selected.runtime}</span>}
                {selected.ageRating && <span>{selected.ageRating}</span>}
              </div>

              {selected.overview && <p>{selected.overview}</p>}

              {selected.imdbId && (
                <div className="movie-detail-line">
                  <strong>IMDb:</strong> {selected.imdbId}
                </div>
              )}

              {selected.genres.length > 0 && (
                <div className="movie-tags">
                  {selected.genres.map((genre) => (
                    <span key={genre}>{genre}</span>
                  ))}
                </div>
              )}

              {selected.directors.length > 0 && (
                <div className="movie-detail-line">
                  <strong>Director:</strong> {selected.directors.join(", ")}
                </div>
              )}

              {selected.cast.length > 0 && (
                <div className="movie-detail-line">
                  <UserRound size={15} />
                  <strong>Cast:</strong> {selected.cast.join(", ")}
                </div>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
