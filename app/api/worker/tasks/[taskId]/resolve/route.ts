
import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  cinesubzRequest,
  isCinesubzMovieUrl,
  isCinesubzQualityUrl
} from "@/lib/cinesubz/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type Context = {
  params: Promise<{ taskId: string }>;
};

type RecordData = Record<string, unknown>;

type WorkerTask = {
  task_id: string;
  source_url: string | null;
  recipient_jid: string;
  selected_qualities: unknown;
  status: string;
  worker_instance_id: string;
};

function record(value: unknown): RecordData {
  if (
    value &&
    typeof value === "object" &&
    !Array.isArray(value)
  ) {
    return value as RecordData;
  }

  return {};
}

function safeString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
    value
  );
}

function authorized(request: NextRequest): boolean {
  const expected = process.env.WORKER_API_TOKEN;
  const authorization = request.headers.get("authorization");

  if (!expected || !authorization) {
    return false;
  }

  const match = authorization.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    return false;
  }

  const provided = match[1];

  const expectedBuffer = Buffer.from(expected);
  const providedBuffer = Buffer.from(provided);

  if (expectedBuffer.length !== providedBuffer.length) {
    return false;
  }

  return timingSafeEqual(expectedBuffer, providedBuffer);
}

function validDirectUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const host = url.hostname.toLowerCase();

    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.port &&
      (
        host.endsWith(".r2.cloudflarestorage.com") ||
        host.endsWith(".r2.dev")
      )
    );
  } catch {
    return false;
  }
}

function getDownloadLinks(
  body: RecordData
): RecordData[] {
  const root = record(body.data);
  const info = record(root.data);

  const source =
    Object.keys(info).length > 0
      ? info
      : root;

  const links =
    source.downloadLinks ??
    source.download_links ??
    source.downloads;

  if (!Array.isArray(links)) {
    return [];
  }

  return links.map(record);
}

function getQualityLabel(
  item: RecordData
): string {
  return safeString(
    item.info ??
    item.quality ??
    item.label ??
    item.name
  );
}

function getDirectLink(
  body: RecordData
): RecordData | null {
  const data = record(body.data);

  if (!Array.isArray(data.dl_links)) {
    return null;
  }

  const links = data.dl_links.map(record);

  return (
    links.find(
      (item) =>
        safeString(item.type).toLowerCase() === "direct"
    ) ?? null
  );
}

export async function POST(
  request: NextRequest,
  context: Context
) {
  // 1. Authenticate Railway Worker.
  if (!authorized(request)) {
    return NextResponse.json(
      {
        success: false,
        message: "Unauthorized worker."
      },
      { status: 401 }
    );
  }

  try {
    // 2. Validate task and worker IDs.
    const { taskId } = await context.params;

    const workerId =
      request.headers.get("x-worker-instance-id")?.trim() ?? "";

    if (
      !isUuid(taskId) ||
      workerId.length < 3 ||
      workerId.length > 100
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid task or worker ID."
        },
        { status: 400 }
      );
    }

    // 3. Create Supabase admin client.
    const supabase = createSupabaseAdminClient();

    // 4. Retrieve task.
    const { data: taskData, error } = await supabase
      .from("jarvis_movie_delivery_tasks")
      .select(
        [
          "task_id",
          "source_url",
          "recipient_jid",
          "selected_qualities",
          "status",
          "worker_instance_id"
        ].join(",")
      )
      .eq("task_id", taskId)
      .eq("worker_instance_id", workerId)
      .in("status", ["processing", "sending"])
      .maybeSingle();

    // IMPORTANT:
    // Log database diagnostics without exposing them to the client.
    if (error) {
      console.error(
        "[Movie Worker] Supabase task lookup failed:",
        {
          taskId,
          workerId,
          code: error.code,
          message: error.message,
          details: error.details,
          hint: error.hint
        }
      );

      throw new Error("Could not retrieve delivery task.");
    }

    const task = taskData as unknown as WorkerTask | null;

    if (!task) {
      console.warn(
        "[Movie Worker] Task not found or worker assignment mismatch.",
        {
          taskId,
          workerId
        }
      );

      return NextResponse.json(
        {
          success: false,
          message: "Task not found or not assigned to this worker."
        },
        { status: 404 }
      );
    }

    // 5. Validate stored movie URL.
    if (
      !task.source_url ||
      !isCinesubzMovieUrl(task.source_url)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid or unavailable movie source."
        },
        { status: 400 }
      );
    }

    // 6. Validate selected qualities.
    if (
      !Array.isArray(task.selected_qualities) ||
      task.selected_qualities.length === 0 ||
      task.selected_qualities.length > 20
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid selected qualities."
        },
        { status: 400 }
      );
    }

    const selected = task.selected_qualities.filter(
      (value): value is string =>
        typeof value === "string" &&
        value.trim().length > 0
    );

    if (selected.length !== task.selected_qualities.length) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid quality selection."
        },
        { status: 400 }
      );
    }

    // 7. Fetch movie information from Cinesubz.
    const infoResponse = await cinesubzRequest("info", {
      url: task.source_url
    });

    const available = getDownloadLinks(infoResponse);

    if (!available.length) {
      console.error(
        "[Movie Worker] No quality links returned by provider.",
        { taskId }
      );

      throw new Error(
        "No quality links are available for this movie."
      );
    }

    // 8. Resolve selected qualities.
    const resolved: Array<{
      quality: string;
      fileName: string;
      size: string;
      directUrl: string;
    }> = [];

    for (const label of selected) {
      const match = available.find(
        (item) => getQualityLabel(item) === label
      );

      if (!match) {
        console.error(
          "[Movie Worker] Selected quality was not found.",
          {
            taskId,
            quality: label
          }
        );

        throw new Error(
          `Selected quality unavailable: ${label}`
        );
      }

      const providerUrl = safeString(
        match.link ?? match.url ?? match.href
      );

      if (!isCinesubzQualityUrl(providerUrl)) {
        throw new Error(
          "Provider returned an invalid quality URL."
        );
      }

      const downloadResponse = await cinesubzRequest(
        "download",
        {
          url: providerUrl,
          type: "movie"
        }
      );

      if (downloadResponse.success !== true) {
        throw new Error(
          `Download resolution failed for ${label}.`
        );
      }

      const direct = getDirectLink(downloadResponse);
      const directUrl = safeString(direct?.url);

      if (!direct || !validDirectUrl(directUrl)) {
        throw new Error(
          `No trusted Direct URL returned for ${label}.`
        );
      }

      const downloadData = record(downloadResponse.data);

      resolved.push({
        quality: label,
        fileName: safeString(downloadData.name).slice(0, 180),
        size: safeString(downloadData.size).slice(0, 40),
        directUrl
      });
    }

    // 9. Return temporary URLs to the authenticated worker only.
    return NextResponse.json(
      {
        success: true,
        taskId: task.task_id,
        recipientJid: task.recipient_jid,
        files: resolved
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, no-store, max-age=0",
          "Pragma": "no-cache"
        }
      }
    );

  } catch (error) {
    // Do not log provider URLs, API keys or signed download URLs.
    const message =
      error instanceof Error
        ? error.message
        : "Task resolution failed.";

    console.error(
      "[Movie Worker] Task resolution failed:",
      message
    );

    return NextResponse.json(
      {
        success: false,
        message: message.slice(0, 300)
      },
      { status: 500 }
    );
  }
}
