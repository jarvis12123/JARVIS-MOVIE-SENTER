
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const workerUrl = process.env.WORKER_API_URL;

  if (!workerUrl) {
    return NextResponse.json(
      { success: false, status: "not_configured" },
      { status: 503 }
    );
  }

  try {
    const url = new URL("/health", workerUrl);

    const response = await fetch(url, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(5000)
    });

    if (!response.ok) {
      return NextResponse.json(
        { success: false, status: "unhealthy" },
        { status: 503 }
      );
    }

    const data = await response.json();

    return NextResponse.json({
      success: true,
      status: "healthy",
      service: data.service ?? "NEXORA Worker",
      timestamp: data.timestamp ?? null
    });
  } catch {
    return NextResponse.json(
      { success: false, status: "unavailable" },
      { status: 503 }
    );
  }
}
