
import { getNexoraStatus } from "@/lib/nexora/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { MainWorkerControls } from "@/components/main-worker-controls";

import {
  Activity,
  Bot,
  Clock3,
  Database,
  Server,
  Wifi
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function BotPage() {
  const status = await getNexoraStatus();

  let mainWorkerControl = null;

  try {
    const admin = createSupabaseAdminClient();

    const { data } = await admin
      .from("jarvis_main_worker_control")
      .select(
        "worker_status,stop_requested,lease_owner,active_run_id,lease_expires_at,last_heartbeat_at"
      )
      .eq("id", 1)
      .maybeSingle();

    mainWorkerControl = data;
  } catch (error) {
    console.error("Main Worker status unavailable:", error);
  }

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
            Monitor WhatsApp session and control
            the JARVIS Main Worker.
          </p>
        </div>
        <div className="date-chip">J.A.R.V.I.S. / LIVE</div>
      </div>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <div className="eyebrow">
              MAIN BOT CONTROL
            </div>
            <h2>JARVIS Main Worker</h2>
          </div>
          <Activity size={21} />
        </div>

        {mainWorkerControl ? (
          <MainWorkerControls
            control={mainWorkerControl}
          />
        ) : (
          <p>
            Main Worker control status is unavailable.
            Check the server environment and Supabase.
          </p>
        )}
      </section>

      <section className="stats-grid">
        <article className="stat-card">
          <div className="stat-top">
            <span>NEXORA WORKER</span>
            <Server size={19} />
          </div>
          <strong className="stat-value">
            {status.workerOnline ? "Online" : "Offline"}
          </strong>
          <span className="stat-note">
            Pairing and session generator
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
            NEXORA operating mode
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
          <span className="status-pill pending">
            {status.workerOnline ? "Online" : "Offline"}
          </span>
        </div>

        <div className="service-row">
          <Wifi size={19} />
          <div>
            <strong>WhatsApp Connection</strong>
            <span>{connectionLabel}</span>
          </div>
          <span className="status-pill pending">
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
          WhatsApp pairing and authentication storage
          remain managed by NEXORA Railway Worker.
          Main Worker shutdown does not delete saved
          WhatsApp authentication records.
        </p>
      </section>
    </div>
  );
}
