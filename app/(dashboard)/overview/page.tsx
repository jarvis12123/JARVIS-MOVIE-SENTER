
import {
  Activity,
  Bot,
  Clapperboard,
  CloudDownload,
  Database,
  Server,
} from "lucide-react";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getNexoraStatus } from "@/lib/nexora/server";

export const dynamic = "force-dynamic";

export default async function OverviewPage() {
  const supabase = await createSupabaseServerClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  let movieCount = 0;
  let activeTaskCount = 0;

  let recentEvents: Array<{
    id: string;
    title: string;
    description: string | null;
    event_type: string;
    created_at: string;
  }> = [];

  let databaseConnected = false;

  if (user) {
    const [movies, tasks, events] = await Promise.all([
      supabase
        .from("jarvis_movie_library")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id),

      supabase
        .from("jarvis_media_tasks")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .in("status", ["queued", "processing"]),

      supabase
        .from("jarvis_activity_events")
        .select("id,title,description,event_type,created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(5),
    ]);

    databaseConnected =
      !movies.error &&
      !tasks.error &&
      !events.error;

    if (!movies.error) {
      movieCount = movies.count ?? 0;
    }

    if (!tasks.error) {
      activeTaskCount = tasks.count ?? 0;
    }

    if (!events.error && events.data) {
      recentEvents = events.data;
    }
  }

  // Read live NEXORA Worker status server-side
  const nexora = await getNexoraStatus();

  const whatsappLabel = nexora.whatsappConnected
    ? "Connected"
    : nexora.workerOnline
      ? "Not connected"
      : "Offline";

  const workerLabel = nexora.workerOnline
    ? "Online"
    : "Offline";

  const stats = [
    {
      label: "MOVIES IN LIBRARY",
      value: databaseConnected
        ? String(movieCount)
        : "—",
      note: databaseConnected
        ? "Saved movie records"
        : "Database unavailable",
      icon: Clapperboard,
    },
    {
      label: "ACTIVE TASKS",
      value: databaseConnected
        ? String(activeTaskCount)
        : "—",
      note: "Queued and processing",
      icon: CloudDownload,
    },
    {
      label: "WHATSAPP WORKER",
      value: whatsappLabel,
      note: nexora.workerOnline
        ? `NEXORA Worker ${workerLabel}`
        : "Worker unavailable",
      icon: Bot,
    },
    {
      label: "SYSTEM HEALTH",
      value: databaseConnected
        ? "OK"
        : "Attention",
      note: databaseConnected
        ? "Database queries successful"
        : "Database check unavailable",
      icon: Activity,
    },
  ];

  return (
    <div className="page-stack">
      <section className="welcome-row">
        <div>
          <div className="eyebrow">
            PERSONAL WORKSPACE / OVERVIEW
          </div>

          <h1>Your control center.</h1>

          <p>
            Manage your movie library, tasks and connected
            services from one workspace.
          </p>
        </div>

        <div className="date-chip">
          J.A.R.V.I.S. / 01
        </div>
      </section>

      {/* Dashboard statistics */}
      <section className="stats-grid">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <article
              className="stat-card"
              key={stat.label}
            >
              <div className="stat-top">
                <span>{stat.label}</span>
                <Icon size={19} />
              </div>

              <strong className="stat-value">
                {stat.value}
              </strong>

              <span className="stat-note">
                {stat.note}
              </span>
            </article>
          );
        })}
      </section>

      {/* Workspace and connected services */}
      <section className="dashboard-grid">
        <article className="panel welcome-panel">
          <div className="eyebrow">
            WORKSPACE
          </div>

          <h2>Everything in one place.</h2>

          <p>
            Your movie search, library, authorized media
            tasks and WhatsApp worker controls.
          </p>

          <div className="feature-list">
            <div>
              <Clapperboard size={18} />
              Movie discovery
            </div>

            <div>
              <CloudDownload size={18} />
              Task management
            </div>

            <div>
              <Bot size={18} />
              WhatsApp automation
            </div>
          </div>
        </article>

        <article className="panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">
                CONNECTED SERVICES
              </div>

              <h2>Infrastructure</h2>
            </div>

            <Activity size={19} />
          </div>

          {/* Supabase */}
          <div className="service-row">
            <Database size={19} />

            <div>
              <strong>Supabase</strong>

              <span>
                {databaseConnected
                  ? "Database queries successful"
                  : "Connection check unavailable"}
              </span>
            </div>

            <span className="status-pill pending">
              {databaseConnected
                ? "Connected"
                : "Pending"}
            </span>
          </div>

          {/* NEXORA Worker */}
          <div className="service-row">
            <Server size={19} />

            <div>
              <strong>NEXORA Worker</strong>

              <span>
                {nexora.workerOnline
                  ? "Railway worker responding"
                  : nexora.error ??
                    "Worker status unavailable"}
              </span>
            </div>

            <span className="status-pill pending">
              {nexora.workerOnline
                ? "Online"
                : "Offline"}
            </span>
          </div>

          {/* WhatsApp session */}
          <div className="service-row">
            <Bot size={19} />

            <div>
              <strong>WhatsApp Session</strong>

              <span>
                {nexora.whatsappConnected
                  ? "Existing session connected"
                  : `Session: ${nexora.sessionStatus}`}
              </span>
            </div>

            <span className="status-pill pending">
              {nexora.whatsappConnected
                ? "Connected"
                : "Not connected"}
            </span>
          </div>
        </article>
      </section>

      {/* Recent activity */}
      <section className="panel activity-panel">
        <div className="eyebrow">
          RECENT ACTIVITY
        </div>

        <h2>Activity timeline</h2>

        {recentEvents.length === 0 ? (
          <p>
            No activity events have been recorded yet.
          </p>
        ) : (
          <div className="activity-list">
            {recentEvents.map((event) => (
              <div
                className="activity-item"
                key={event.id}
              >
                <span className="activity-dot" />

                <div>
                  <strong>{event.title}</strong>

                  {event.description && (
                    <p>{event.description}</p>
                  )}

                  <small>
                    {new Date(
                      event.created_at
                    ).toLocaleString("en-LK")}
                  </small>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
