
"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Activity, RefreshCw, Square } from "lucide-react";

type WorkerControl = {
  worker_status: string;
  stop_requested: boolean;
  lease_owner: string | null;
  active_run_id: string | null;
  lease_expires_at: string | null;
  last_heartbeat_at: string | null;
};

export function MainWorkerControls({
  control
}: {
  control: WorkerControl | null;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const timer = setInterval(() => {
      router.refresh();
    }, 10000);

    return () => clearInterval(timer);
  }, [router]);

  async function requestStop() {
    if (
      !window.confirm(
        "Request a graceful stop for JARVIS Main Worker?"
      )
    ) {
      return;
    }

    setBusy(true);
    setMessage("");

    try {
      const response = await fetch(
        "/api/main-worker/stop",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          }
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.error || "Stop request failed"
        );
      }

      setMessage(result.message);
      router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "Unable to request stop"
      );
    } finally {
      setBusy(false);
    }
  }

  const status = control?.worker_status ?? "unavailable";
  const canStop =
    status === "running" || status === "stopping";

  return (
    <div className="main-worker-controls">
      <div className="worker-control-status">
        <span
          className={`worker-status-indicator ${status}`}
        />
        <strong>{status.toUpperCase()}</strong>
        {control?.stop_requested && (
          <span className="worker-stop-label">
            STOP REQUESTED
          </span>
        )}
      </div>

      <div className="worker-control-details">
        <div>
          <span>ACTIVE RUN</span>
          <strong>
            {control?.active_run_id ?? "None"}
          </strong>
        </div>

        <div>
          <span>LAST HEARTBEAT</span>
          <strong>
            {control?.last_heartbeat_at
              ? new Date(
                  control.last_heartbeat_at
                ).toLocaleString("en-LK")
              : "Unavailable"}
          </strong>
        </div>

        <div>
          <span>LEASE EXPIRY</span>
          <strong>
            {control?.lease_expires_at
              ? new Date(
                  control.lease_expires_at
                ).toLocaleString("en-LK")
              : "No active lease"}
          </strong>
        </div>
      </div>

      <button
        type="button"
        className="main-worker-stop-button"
        onClick={requestStop}
        disabled={!canStop || busy || status === "stopping"}
      >
        {busy ? (
          <RefreshCw size={17} className="spin" />
        ) : (
          <Square size={15} />
        )}

        {status === "stopping"
          ? "STOP REQUESTED"
          : busy
            ? "SENDING REQUEST..."
            : "STOP MAIN WORKER"}
      </button>

      {message && (
        <p className="worker-control-message">
          {message}
        </p>
      )}

      <p className="worker-control-note">
        Graceful shutdown only. The worker keeps its
        lease until shutdown and session-state saving
        are completed.
      </p>
    </div>
  );
}
