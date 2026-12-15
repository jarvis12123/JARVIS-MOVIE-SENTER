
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
  Save,
  ExternalLink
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
  const [mainId, setMainId] = useState("");
  const [savingMovie, setSavingMovie] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");
  const [selectedQuality, setSelectedQuality] = useState("720p");
  const [authorizedUrl, setAuthorizedUrl] = useState("");
  const [authorizedConfirmed, setAuthorizedConfirmed] = useState(false);
  const [savingLink, setSavingLink] = useState(false);
  const [qualityLinks, setQualityLinks] = useState<Array<{id:number;quality:string;media_url:string}>>([]);
  const [linkMessage, setLinkMessage] = useState("");
  const [selectedQualityLinkIds, setSelectedQualityLinkIds] = useState<number[]>([]);
  const [recipientJid, setRecipientJid] = useState("");
  const [savingSendRequest, setSavingSendRequest] = useState(false);
  const [sendRequestMessage, setSendRequestMessage] = useState("");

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

  async function saveMovieToLibrary() {
    if (!movie) return;
    setSavingMovie(true);
    setSaveMessage("");
    try {
      const response = await fetch("/api/movies/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceUrl: movie.sourceUrl,
          year: movie.year,
          rating: movie.rating,
          runtime: movie.runtime,
          posterUrl: movie.posterUrl,
          imdbId: movie.imdbId,
          genres: movie.genres,
          cast: movie.cast,
          directors: movie.directors,
          countries: movie.countries,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Movie save failed.");
      setMainId(data.movieId);
      setSaveMessage(data.alreadySaved ? "Existing Main ID updated." : "Anonymous Main ID created.");
      const linksResponse = await fetch(`/api/movies/quality-links?movieId=${encodeURIComponent(data.movieId)}`, { cache: "no-store" });
      const linksData = await linksResponse.json();
      if (linksResponse.ok && linksData.success) {
        const loadedLinks = linksData.links || [];
        setQualityLinks(loadedLinks);
        setSelectedQualityLinkIds(loadedLinks.map((link: { id: number }) => link.id));
      }
    } catch (e) {
      setSaveMessage(e instanceof Error ? e.message : "Movie save failed.");
    } finally {
      setSavingMovie(false);
    }
  }

  async function saveSendRequest() {
    if (!mainId || !recipientJid.trim() || selectedQualityLinkIds.length === 0) return;
    setSavingSendRequest(true);
    setSendRequestMessage("");
    try {
      const response = await fetch("/api/movies/quality-links/send-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movieId: mainId,
          recipientJid: recipientJid.trim(),
          qualityLinkIds: selectedQualityLinkIds,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) {
        throw new Error(data.message || "Send request save failed.");
      }
      setSendRequestMessage(`Task #${data.taskId} created. ${data.message || "Queued."}`);
    } catch (e) {
      setSendRequestMessage(e instanceof Error ? e.message : "Send request save failed.");
    } finally {
      setSavingSendRequest(false);
    }
  }

  async function saveAuthorizedQualityLink() {
    if (!mainId) return;
    setSavingLink(true);
    setLinkMessage("");
    try {
      const response = await fetch("/api/movies/quality-links", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          movieId: mainId,
          quality: selectedQuality,
          mediaUrl: authorizedUrl,
          authorizationConfirmed: authorizedConfirmed,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || "Quality link save failed.");
      const nextLinks = [
        ...qualityLinks.filter((item) => item.quality !== data.link.quality),
        data.link,
      ].sort((a, b) => a.quality.localeCompare(b.quality));
      setQualityLinks(nextLinks);
      setSelectedQualityLinkIds(nextLinks.map((item) => item.id));
      setAuthorizedUrl("");
      setAuthorizedConfirmed(false);
      setLinkMessage("Authorized quality link saved.");
    } catch (e) {
      setLinkMessage(e instanceof Error ? e.message : "Quality link save failed.");
    } finally {
      setSavingLink(false);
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
            <div className="eyebrow">SUPABASE MOVIE LIBRARY</div>
            <h2>Anonymous Main ID & Authorized Quality Links</h2>
          </div>
          <Save size={22} />
        </div>
        <p>
          Create an anonymous Main ID. Movie names and source URLs are not saved. You can then add separate quality links
          only for media you own or are authorized to distribute.
        </p>
        <button type="button" className="library-submit" onClick={saveMovieToLibrary} disabled={savingMovie}>
          {savingMovie ? <Loader2 className="spin" size={17} /> : <Save size={17} />}
          {savingMovie ? "Saving..." : mainId ? "Update Main ID" : "Create Main ID"}
        </button>
        {saveMessage && <div className="library-message">{saveMessage}</div>}
        {mainId && (
          <>
            <div className="movie-full-info-row">
              <strong>Main ID</strong>
              <code>{mainId}</code>
            </div>
            <div className="library-form">
              <label htmlFor="quality-choice">Quality</label>
              <select id="quality-choice" value={selectedQuality} onChange={(event) => setSelectedQuality(event.target.value)}>
                {["360p","480p","720p","1080p","1440p","2160p","other"].map((quality) => (
                  <option value={quality} key={quality}>{quality}</option>
                ))}
              </select>
              <label htmlFor="authorized-media-url">Authorized HTTPS media URL</label>
              <input
                id="authorized-media-url"
                type="url"
                value={authorizedUrl}
                onChange={(event) => setAuthorizedUrl(event.target.value)}
                placeholder="https://your-authorized-media-host/..."
                maxLength={4000}
              />
              <label className="library-checkbox-label">
                <input
                  type="checkbox"
                  checked={authorizedConfirmed}
                  onChange={(event) => setAuthorizedConfirmed(event.target.checked)}
                />
                I own this media or have permission to distribute it.
              </label>
              <button type="button" className="library-submit" onClick={saveAuthorizedQualityLink} disabled={savingLink || !authorizedUrl || !authorizedConfirmed}>
                {savingLink ? "Saving link..." : "Save quality link"}
              </button>
              {linkMessage && <div className="library-message">{linkMessage}</div>}
            </div>
            <h3>Saved quality links ({qualityLinks.length})</h3>
            {qualityLinks.length ? (
              <div className="movie-quality-list">
                {qualityLinks.map((link) => (
                  <div className="movie-quality-item" key={link.id}>
                    <Film size={16} />
                    <strong>{link.quality}</strong>
                    <a href={link.media_url} target="_blank" rel="noreferrer" aria-label={`Open ${link.quality} media link`}>
                      <ExternalLink size={16} />
                    </a>
                  </div>
                ))}
              </div>
            ) : <p>No authorized quality links saved yet.</p>}
            <div className="library-form">
              <h3>Select qualities for a saved request</h3>
              <button
                type="button"
                className="library-submit"
                disabled={qualityLinks.length === 0}
                onClick={() => setSelectedQualityLinkIds(
                  selectedQualityLinkIds.length === qualityLinks.length
                    ? []
                    : qualityLinks.map((item) => item.id)
                )}
              >
                {selectedQualityLinkIds.length === qualityLinks.length ? "Deselect All" : "Select All"}
              </button>
              {qualityLinks.map((link) => (
                <label className="library-checkbox-label" key={link.id}>
                  <input
                    type="checkbox"
                    checked={selectedQualityLinkIds.includes(link.id)}
                    onChange={(event) => setSelectedQualityLinkIds((current) =>
                      event.target.checked
                        ? [...current, link.id]
                        : current.filter((id) => id !== link.id)
                    )}
                  />
                  {link.quality} · Link ID {link.id}
                </label>
              ))}
              <label htmlFor="recipient-jid">WhatsApp JID</label>
              <input
                id="recipient-jid"
                type="text"
                value={recipientJid}
                onChange={(event) => setRecipientJid(event.target.value)}
                placeholder="947XXXXXXXX@s.whatsapp.net"
                maxLength={40}
              />
              <button
                type="button"
                className="library-submit"
                onClick={saveSendRequest}
                disabled={savingSendRequest || !recipientJid.trim() || selectedQualityLinkIds.length === 0}
              >
                {savingSendRequest ? "Creating task..." : "Send to WhatsApp"}
              </button>
              {sendRequestMessage && <div className="library-message">{sendRequestMessage}</div>}
              <p>මෙය තෝරාගත් authorized quality links, ඒවායේ URLs, JID සහ Task ID එක Supabase වෙත ස්වයංක්‍රීයව queue කරයි. Railway Worker Send API එක සම්බන්ධ කළ පසු පමණක් WhatsApp delivery සිදුවේ.</p>
            </div>
          </>
        )}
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
                <div
                  className="movie-quality-item"
                  key={`${quality}-${index}`}
                >
                  <Film size={17} />
                  <strong>{quality}</strong>
                </div>
              ))}
            </div>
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
