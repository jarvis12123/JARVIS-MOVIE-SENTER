
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
  Send,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
} from "lucide-react";

type QualityLink = {
  label: string;
  url: string;
};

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
  qualityLinks: QualityLink[];
  sourceUrl: string;
};

type TaskStatus =
  | "queued"
  | "processing"
  | "sent"
  | "failed"
  | "cancelled";

type TaskResponse = {
  id: string;
  recipient: string;
  qualities: string[];
  status: TaskStatus;
  createdAt: string;
  updatedAt: string;
  error: string | null;
};

const FINAL_STATUSES: TaskStatus[] = [
  "sent",
  "failed",
  "cancelled",
];

const STATUS_LABELS: Record<TaskStatus, string> = {
  queued: "QUEUED",
  processing: "PROCESSING",
  sent: "SENT",
  failed: "FAILED",
  cancelled: "CANCELLED",
};

function safeText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function safeStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value.filter(
    (item): item is string =>
      typeof item === "string" && item.trim().length > 0
  );
}

function safeQualityLinks(value: unknown): QualityLink[] {
  if (!Array.isArray(value)) return [];

  return value
    .filter(
      (item): item is QualityLink =>
        !!item &&
        typeof item === "object" &&
        typeof item.label === "string" &&
        typeof item.url === "string"
    )
    .map((item) => ({
      label: item.label.trim(),
      url: item.url.trim(),
    }))
    .filter((item) => item.label.length > 0);
}

function formatDate(value: string): string {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleString();
}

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
  const [taskStatus, setTaskStatus] = useState<TaskStatus | "">("");
  const [taskError, setTaskError] = useState("");
  const [taskUpdatedAt, setTaskUpdatedAt] = useState("");

  const [checkingStatus, setCheckingStatus] = useState(false);
  const [statusError, setStatusError] = useState("");

  const availableQualities = useMemo(() => {
    if (!movie) return [];

    const source = movie.qualityLinks.length
      ? movie.qualityLinks
      : movie.qualities.map((label) => ({
          label,
          url: "",
        }));

    // The task API expects unique quality labels.
    // Make duplicate labels distinguishable before submission.
    const seen = new Map<string, number>();

    return source.map((item) => {
      const count = (seen.get(item.label) || 0) + 1;
      seen.set(item.label, count);

      return {
        ...item,
        selectionLabel:
          count === 1
            ? item.label
            : `${item.label} (Option ${count})`,
      };
    });
  }, [movie]);

  const allSelected =
    availableQualities.length > 0 &&
    availableQualities.every((item) =>
      selectedQualities.includes(item.selectionLabel)
    );

  // Load movie details.
  useEffect(() => {
    let active = true;

    async function loadDetails() {
      try {
        setLoading(true);
        setError("");

        const params = new URLSearchParams(window.location.search);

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
          {
            method: "GET",
            cache: "no-store",
          }
        );

        const data = await response.json();

        if (!response.ok || !data.success || !data.movie) {
          throw new Error(
            data.message || "Could not load movie details."
          );
        }

        if (!active) return;

        const result = data.movie;

        const normalizedMovie: MovieDetails = {
          title: safeText(result.title),
          year: safeText(result.year),
          overview: safeText(result.overview),
          rating: safeText(result.rating),
          runtime: safeText(result.runtime),
          ageRating: safeText(result.ageRating),
          posterUrl: safeText(result.posterUrl),
          imdbId: safeText(result.imdbId),
          genres: safeStringArray(result.genres),
          cast: safeStringArray(result.cast),
          directors: safeStringArray(result.directors),
          countries: safeStringArray(result.countries),
          subtitleBy: safeText(result.subtitleBy),
          qualities: safeStringArray(result.qualities),
          qualityLinks: safeQualityLinks(result.qualityLinks),
          sourceUrl: safeText(result.sourceUrl),
        };

        setMovie(normalizedMovie);
        setPoster(
          searchPoster || normalizedMovie.posterUrl || ""
        );
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Details loading failed."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadDetails();

    return () => {
      active = false;
    };
  }, []);

  // Toggle one quality.
  const toggleQuality = useCallback((label: string) => {
    setSelectedQualities((current) =>
      current.includes(label)
        ? current.filter((item) => item !== label)
        : [...current, label]
    );
  }, []);

  // Select or deselect all qualities.
  function toggleAllQualities() {
    if (allSelected) {
      setSelectedQualities([]);
      return;
    }

    setSelectedQualities(
      availableQualities.map((item) => item.selectionLabel)
    );
  }

  // Create a delivery task.
  async function createDeliveryTask() {
    if (!movie) return;

    if (!movie.sourceUrl) {
      setTaskMessage(
        "Movie source reference is missing. Reload the details page."
      );
      return;
    }

    if (!recipientJid.trim()) {
      setTaskMessage("Enter a WhatsApp JID.");
      return;
    }

    if (!selectedQualities.length) {
      setTaskMessage("Select at least one quality.");
      return;
    }

    setCreatingTask(true);
    setTaskMessage("");
    setTaskError("");
    setStatusError("");
    setTaskId("");
    setTaskStatus("");

    try {
      const response = await fetch("/api/movies/tasks", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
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

      if (!response.ok || !data.success || !data.task?.task_id) {
        throw new Error(
          data.message || "Could not create task."
        );
      }

      setTaskId(data.task.task_id);
      setTaskStatus(data.task.status || "queued");
      setTaskUpdatedAt(data.task.created_at || "");
      setTaskMessage("Task එක Supabase වෙත සාර්ථකව Queue කළා.");

    } catch (err) {
      setTaskMessage(
        err instanceof Error
          ? err.message
          : "Task creation failed."
      );
    } finally {
      setCreatingTask(false);
    }
  }

  // Read task status from the status API.
  const checkTaskStatus = useCallback(async () => {
    if (!taskId) return;

    setCheckingStatus(true);
    setStatusError("");

    try {
      const response = await fetch(
        `/api/movies/tasks/${encodeURIComponent(taskId)}`,
        {
          method: "GET",
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success || !data.task) {
        throw new Error(
          data.message || "Could not retrieve task status."
        );
      }

      const task = data.task as TaskResponse;

      const validStatuses: TaskStatus[] = [
        "queued",
        "processing",
        "sent",
        "failed",
        "cancelled",
      ];

      if (!validStatuses.includes(task.status)) {
        throw new Error("The server returned an unknown task status.");
      }

      setTaskStatus(task.status);
      setTaskError(task.error || "");
      setTaskUpdatedAt(task.updatedAt || "");
    } catch (err) {
      setStatusError(
        err instanceof Error
          ? err.message
          : "Task status check failed."
      );
    } finally {
      setCheckingStatus(false);
    }
  }, [taskId]);

  // Poll every five seconds while task is not finished.
  useEffect(() => {
    if (!taskId) return;

    let active = true;
    let timer: ReturnType<typeof setInterval> | null = null;

    async function poll() {
      if (!active) return;

      try {
        const response = await fetch(
          `/api/movies/tasks/${encodeURIComponent(taskId)}`,
          {
            method: "GET",
            cache: "no-store",
          }
        );

        const data = await response.json();

        if (!active) return;

        if (!response.ok || !data.success || !data.task) {
          throw new Error(
            data.message || "Could not retrieve task status."
          );
        }

        const task = data.task as TaskResponse;

        const validStatuses: TaskStatus[] = [
          "queued",
          "processing",
          "sent",
          "failed",
          "cancelled",
        ];

        if (!validStatuses.includes(task.status)) {
          throw new Error("Unknown task status.");
        }

        setTaskStatus(task.status);
        setTaskError(task.error || "");
        setTaskUpdatedAt(task.updatedAt || "");
        setStatusError("");

        if (FINAL_STATUSES.includes(task.status) && timer) {
          clearInterval(timer);
          timer = null;
        }
      } catch (err) {
        if (active) {
          setStatusError(
            err instanceof Error
              ? err.message
              : "Task status check failed."
          );
        }
      }
    }

    void poll();

    timer = setInterval(() => {
      void poll();
    }, 5000);

    return () => {
      active = false;

      if (timer) {
        clearInterval(timer);
      }
    };
  }, [taskId]);

  if (loading) {
    return (
      <div className="movie-loading">
        <Loader2 className="spin" size={25} />
        Loading movie details...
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
          <AlertCircle size={18} />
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

      {/* MOVIE INFORMATION */}

      <section className="panel movie-full-panel">
        <div className="eyebrow">
          MOVIE INFORMATION
        </div>

        <div className="movie-full-layout">
          <div className="movie-full-poster">
            {poster ? (
              <img
                src={poster}
                alt={movie.title || "Movie poster"}
                loading="lazy"
              />
            ) : (
              <Film size={50} />
            )}
          </div>

          <div className="movie-full-content">
            <div className="eyebrow">
              CINESUBZ MOVIE REVIEW
            </div>

            <h1>{movie.title || "Untitled Movie"}</h1>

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

      {/* QUALITY INFORMATION */}

      <section className="panel movie-quality-panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">
              REVIEW VIDEO INFORMATION
            </div>

            <h2>Available Qualities</h2>
          </div>

          <MonitorPlay size={23} />
        </div>

        {availableQualities.length > 0 ? (
          <>
            <p>
              Cinesubz වෙතින් ලැබුණු Quality options මෙහි
              පෙන්වයි. අවශ්‍ය options තෝරන්න.
            </p>

            <div className="movie-quality-list">
              {availableQualities.map((quality, index) => (
                <div
                  className="movie-quality-item"
                  key={`${quality.selectionLabel}-${index}`}
                >
                  <label>
                    <input
                      type="checkbox"
                      checked={selectedQualities.includes(
                        quality.selectionLabel
                      )}
                      onChange={() =>
                        toggleQuality(quality.selectionLabel)
                      }
                    />

                    <Film size={17} />

                    <strong>{quality.selectionLabel}</strong>
                  </label>

                  {quality.url && (
                    <a
                      href={quality.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="movie-quality-link"
                      aria-label={`Open ${quality.label} provider page`}
                    >
                      <ExternalLink size={16} />
                      Open
                    </a>
                  )}
                </div>
              ))}
            </div>

            {/* TASK FORM */}

            <div className="library-form">
              <button
                type="button"
                className="library-submit"
                onClick={toggleAllQualities}
              >
                {allSelected
                  ? "Deselect All"
                  : "Select All Qualities"}
              </button>

              <label htmlFor="recipient-jid">
                WhatsApp JID
              </label>

              <input
                id="recipient-jid"
                type="text"
                value={recipientJid}
                onChange={(event) =>
                  setRecipientJid(event.target.value)
                }
                placeholder="947XXXXXXXX@s.whatsapp.net"
                maxLength={40}
                autoComplete="off"
              />

              <button
                type="button"
                className="library-submit"
                onClick={createDeliveryTask}
                disabled={
                  creatingTask ||
                  !recipientJid.trim() ||
                  selectedQualities.length === 0
                }
              >
                {creatingTask ? (
                  <Loader2 className="spin" size={17} />
                ) : (
                  <Send size={17} />
                )}

                {creatingTask
                  ? "Creating Task..."
                  : "Queue WhatsApp Task"}
              </button>

              {taskMessage && (
                <div className="library-message">
                  {taskMessage}
                </div>
              )}
            </div>

            {/* TASK STATUS */}

            {taskId && (
              <div className="movie-task-status">
                <div className="movie-task-status-heading">
                  <strong>
                    <CheckCircle2 size={18} />
                    Delivery Task Status
                  </strong>

                  {taskStatus && (
                    <span
                      className={`task-status-badge ${taskStatus}`}
                    >
                      {STATUS_LABELS[taskStatus]}
                    </span>
                  )}
                </div>

                <div className="movie-task-id">
                  Task ID: <code>{taskId}</code>
                </div>

                {taskStatus === "queued" && (
                  <p>
                    Task එක Queue එකේ රැඳී තිබෙනවා.
                    Worker එක ලබාගන්නා තෙක් බලා සිටින්න.
                  </p>
                )}

                {taskStatus === "processing" && (
                  <p>
                    Task එක Worker එක විසින් Process
                    කරමින් පවතී.
                  </p>
                )}

                {taskStatus === "sent" && (
                  <p>
                    Task එක සාර්ථකව අවසන් කර තිබෙනවා.
                  </p>
                )}

                {taskStatus === "failed" && (
                  <p>
                    Task එක අසාර්ථකයි.
                    {taskError ? ` ${taskError}` : ""}
                  </p>
                )}

                {taskStatus === "cancelled" && (
                  <p>
                    Task එක අවලංගු කර තිබෙනවා.
                  </p>
                )}

                {statusError && (
                  <div className="movie-task-error">
                    <AlertCircle size={16} />
                    {statusError}
                  </div>
                )}

                <div className="movie-task-footer">
                  {taskUpdatedAt && (
                    <small>
                      Last updated: {formatDate(taskUpdatedAt)}
                    </small>
                  )}

                  {!FINAL_STATUSES.includes(taskStatus as TaskStatus) && (
                    <span>
                      Auto refresh: 5 seconds
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  className="movie-task-refresh"
                  onClick={() => void checkTaskStatus()}
                  disabled={checkingStatus}
                >
                  {checkingStatus ? (
                    <Loader2 className="spin" size={15} />
                  ) : (
                    <RefreshCw size={15} />
                  )}

                  Refresh Status
                </button>
              </div>
            )}

            <p className="movie-quality-notice">
              මෙම අදියරේදී provider quality pages සහ Task
              Status පමණක් කළමනාකරණය කරයි. Media file එකක්
              download කිරීමක් හෝ WhatsApp වෙත upload කිරීමක්
              තවම සිදු නොවේ.
            </p>
          </>
        ) : (
          <div className="movie-quality-empty">
            Quality information is not available.
          </div>
        )}
      </section>
    </div>
  );
}
