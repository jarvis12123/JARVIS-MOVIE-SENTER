
import { getNexoraStatus } from "@/lib/nexora/server";
import {
  Activity,
  Bot,
  Clock3,
  Database,
  Server,
  Wifi,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function BotPage() {
  const status = await getNexoraStatus();

  const connectionLabel = status.whatsappConnected
    ? "Connected"
    : status.workerOnline
      ? "Not connected"
      : "Unavailable";

  return (
    <div className="page-stack">
      <div className="welcome-row">
        <div>
          <div className="eyebrow">
            CONTROL CENTER / WHATSAPP
          </div>
          <h1>WhatsApp Bot</h1>
          <p>
            Monitor the existing NEXORA WhatsApp
            connection and saved session.
          </p>
        </div>

        <div className="date-chip">NEXORA / LIVE</div>
      </div>

      <section className="stats-grid">
        <article className="stat-card">
          <div className="stat-top">
            <span>WORKER STATUS</span>
            <Server size={19} />
          </div>
          <strong className="stat-value">
            {status.workerOnline ? "Online" : "Offline"}
          </strong>
          <span className="stat-note">
            NEXORA Railway Worker
          </span>
        </article>

        <article className="stat-card">
          <div className="stat-top">
            <span>WHATSAPP</span>
            <Wifi size={19} />
          </div>
          <strong className="stat-value">
            {connectionLabel}
          </strong>
          <span className="stat-note">
            Existing session
          </span>
        </article>

        <article className="stat-card">
          <div className="stat-top">
            <span>SESSION STATUS</span>
            <Database size={19} />
          </div>
          <strong className="stat-value">
            {status.sessionStatus}
          </strong>
          <span className="stat-note">
            Supabase session record
          </span>
        </article>

        <article className="stat-card">
          <div className="stat-top">
            <span>ACTIVE MODE</span>
            <Activity size={19} />
          </div>
          <strong className="stat-value">
            {status.activeMode}
          </strong>
          <span className="stat-note">
            Worker operating mode
          </span>
        </article>
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">
              CONNECTION DETAILS
            </div>
            <h2>Existing NEXORA session</h2>
          </div>
          <Bot size={21} />
        </div>

        <div className="service-row">
          <Server size={19} />
          <div>
            <strong>Railway Worker</strong>
            <span>
              {status.workerOnline
                ? "Worker is responding"
                : status.error ?? "Worker unavailable"}
            </span>
          </div>
          <span
            className={`status-pill ${
              status.workerOnline ? "success" : "pending"
            }`}
          >
            {status.workerOnline ? "Online" : "Offline"}
          </span>
        </div>

        <div className="service-row">
          <Wifi size={19} />
          <div>
            <strong>WhatsApp Connection</strong>
            <span>{connectionLabel}</span>
          </div>
          <span
            className={`status-pill ${
              status.whatsappConnected ? "success" : "pending"
            }`}
          >
            {status.whatsappConnected
              ? "Connected"
              : "Unavailable"}
          </span>
        </div>

        <div className="service-row">
          <Database size={19} />
          <div>
            <strong>Saved Session</strong>
            <span>
              {status.lastSavedAt
                ? new Date(status.lastSavedAt).toLocaleString("en-LK")
                : "Saved session timestamp unavailable"}
            </span>
          </div>
        </div>

        <div className="service-row">
          <Clock3 size={19} />
          <div>
            <strong>Last Heartbeat</strong>
            <span>
              {status.heartbeatAt
                ? new Date(status.heartbeatAt).toLocaleString("en-LK")
                : "Heartbeat unavailable"}
            </span>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="eyebrow">SESSION PROTECTION</div>
        <h2>Existing session preserved</h2>
        <p>
          Pairing, authentication storage and WhatsApp
          connection remain managed by NEXORA Railway
          Worker. This dashboard only reads status.
        </p>
      </section>
    </div>
  );
}
