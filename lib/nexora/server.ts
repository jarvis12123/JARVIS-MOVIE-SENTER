
import "server-only";

export type NexoraStatus = {
  available: boolean;
  workerOnline: boolean;
  whatsappConnected: boolean;
  sessionStatus: string;
  activeMode: string;
  heartbeatAt: string | null;
  connectedAt: string | null;
  lastSavedAt: string | null;
  error: string | null;
};

const unavailable: NexoraStatus = {
  available: false,
  workerOnline: false,
  whatsappConnected: false,
  sessionStatus: "unknown",
  activeMode: "unknown",
  heartbeatAt: null,
  connectedAt: null,
  lastSavedAt: null,
  error: "Worker status unavailable",
};

export async function getNexoraStatus(): Promise<NexoraStatus> {
  const baseUrl = process.env.WORKER_API_URL?.trim();
  const token = process.env.WORKER_API_TOKEN?.trim();

  if (!baseUrl || !token) {
    return {
      ...unavailable,
      error: "Worker environment configuration missing",
    };
  }

  try {
    const response = await fetch(
      `${baseUrl.replace(/\/+$/, "")}/status`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(7000),
      }
    );

    if (!response.ok) {
      return {
        ...unavailable,
        error: `Worker returned HTTP ${response.status}`,
      };
    }

    const result = await response.json();

    if (
      result?.success !== true ||
      typeof result?.worker !== "object" ||
      typeof result?.whatsapp !== "object"
    ) {
      return {
        ...unavailable,
        error: "Invalid worker status response",
      };
    }

    return {
      available: true,
      workerOnline: result.worker.status === "healthy",
      whatsappConnected:
        result.whatsapp.connected === true,
      sessionStatus:
        typeof result.whatsapp.session_status === "string"
          ? result.whatsapp.session_status
          : "unknown",
      activeMode:
        typeof result.worker.active_mode === "string"
          ? result.worker.active_mode
          : "unknown",
      heartbeatAt:
        result.worker.heartbeat_at ?? null,
      connectedAt:
        result.whatsapp.connected_at ?? null,
      lastSavedAt:
        result.whatsapp.last_saved_at ?? null,
      error: null,
    };
  } catch {
    return {
      ...unavailable,
      error: "Could not reach NEXORA Worker",
    };
  }
}
