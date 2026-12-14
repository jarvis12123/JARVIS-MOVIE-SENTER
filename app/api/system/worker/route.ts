
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const ownerEmail = process.env.JARVIS_OWNER_EMAIL?.trim().toLowerCase();

  if (!ownerEmail) {
    return NextResponse.json(
      { success: false, status: "not_configured" },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getClaims();

  const userEmail =
    typeof data?.claims?.email === "string"
      ? data.claims.email.toLowerCase()
      : "";

  if (error || !userEmail || userEmail !== ownerEmail) {
    return NextResponse.json(
      { success: false, status: "unauthorized" },
      { status: 401 }
    );
  }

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

    return NextResponse.json(
      {
        success: true,
        status: "healthy",
        service: data.service ?? "NEXORA Worker",
        timestamp: data.timestamp ?? null
      },
      {
        headers: {
          "Cache-Control": "private, no-store"
        }
      }
    );
  } catch {
    return NextResponse.json(
      { success: false, status: "unavailable" },
      { status: 503 }
    );
  }
}
