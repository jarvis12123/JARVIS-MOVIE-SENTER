
import {
  Activity,
  Bot,
  Clapperboard,
  CloudDownload,
  Database,
  Server
} from "lucide-react";

const stats = [
  {
    label: "MOVIES IN LIBRARY",
    value: "—",
    note: "Awaiting database integration",
    icon: Clapperboard
  },
  {
    label: "ACTIVE DOWNLOADS",
    value: "0",
    note: "No active tasks",
    icon: CloudDownload
  },
  {
    label: "WHATSAPP WORKER",
    value: "—",
    note: "Live status integration pending",
    icon: Bot
  },
  {
    label: "SYSTEM HEALTH",
    value: "—",
    note: "Awaiting live checks",
    icon: Activity
  }
];

export default function OverviewPage() {
  return (
    <div className="page-stack">
      <section className="welcome-row">
        <div>
          <div className="eyebrow">PERSONAL WORKSPACE / OVERVIEW</div>
          <h1>Your control center.</h1>
          <p>
            Manage your movie library, tasks and connected services
            from one workspace.
          </p>
        </div>

        <div className="date-chip">J.A.R.V.I.S. / 01</div>
      </section>

      <section className="stats-grid">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <article className="stat-card" key={stat.label}>
              <div className="stat-top">
                <span>{stat.label}</span>
                <Icon size={19} />
              </div>

              <strong className="stat-value">{stat.value}</strong>
              <span className="stat-note">{stat.note}</span>
            </article>
          );
        })}
      </section>

      <section className="dashboard-grid">
        <article className="panel welcome-panel">
          <div className="eyebrow">WORKSPACE</div>
          <h2>Everything in one place.</h2>
          <p>
            Your movie search, library, upload tasks and WhatsApp
            worker controls will be available here.
          </p>

          <div className="feature-list">
            <div><Clapperboard size={18} /> Movie discovery</div>
            <div><CloudDownload size={18} /> Task management</div>
            <div><Bot size={18} /> WhatsApp automation</div>
          </div>
        </article>

        <article className="panel">
          <div className="panel-heading">
            <div>
              <div className="eyebrow">CONNECTED SERVICES</div>
              <h2>Infrastructure</h2>
            </div>
            <Activity size={19} />
          </div>

          <div className="service-row">
            <Database size={19} />
            <div>
              <strong>Supabase</strong>
              <span>Connection check not configured</span>
            </div>
            <span className="status-pill pending">Pending</span>
          </div>

          <div className="service-row">
            <Server size={19} />
            <div>
              <strong>NEXORA Worker</strong>
              <span>Live health check not configured</span>
            </div>
            <span className="status-pill pending">Pending</span>
          </div>
        </article>
      </section>

      <section className="panel activity-panel">
        <div className="eyebrow">RECENT ACTIVITY</div>
        <h2>Activity timeline</h2>
        <p>
          Your recent system events will appear here after the
          database and task integrations are connected.
        </p>
      </section>
    </div>
  );
}
