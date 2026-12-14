
import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const ownerEmail = process.env.JARVIS_OWNER_EMAIL
      ?.trim()
      .toLowerCase();

    if (!ownerEmail) {
      return NextResponse.json(
        {
          success: false,
          error: "Owner configuration is missing.",
        },
        {
          status: 503,
          headers: {
            "Cache-Control": "private, no-store",
          },
        }
      );
    }

    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    const userEmail = user?.email?.trim().toLowerCase() ?? "";

    if (authError || !userEmail || userEmail !== ownerEmail) {
      return NextResponse.json(
        {
          success: false,
          error: "Unauthorized.",
        },
        {
          status: 401,
          headers: {
            "Cache-Control": "private, no-store",
          },
        }
      );
    }

    const workerUrl = process.env.WORKER_API_URL?.trim();

    if (!workerUrl) {
      return NextResponse.json(
        {
          success: false,
          worker: "not_configured",
          error: "Worker URL is not configured.",
        },
        {
          status: 503,
          headers: {
            "Cache-Control": "private, no-store",
          },
        }
      );
    }

    const healthUrl = `${workerUrl.replace(/\/+$/, "")}/health`;

    const workerResponse = await fetch(healthUrl, {
      method: "GET",
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
      headers: {
        Accept: "application/json",
      },
    });

    if (!workerResponse.ok) {
      return NextResponse.json(
        {
          success: false,
          worker: "unhealthy",
          statusCode: workerResponse.status,
        },
        {
          status: 502,
          headers: {
            "Cache-Control": "private, no-store",
          },
        }
      );
    }

    const workerData = await workerResponse.json();

    return NextResponse.json(
      {
        success: true,
        worker: "healthy",
        data: workerData,
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  } catch {
    return NextResponse.json(
      {
        success: false,
        worker: "unreachable",
        error: "Unable to reach the worker.",
      },
      {
        status: 502,
        headers: {
          "Cache-Control": "private, no-store",
        },
      }
    );
  }
}
