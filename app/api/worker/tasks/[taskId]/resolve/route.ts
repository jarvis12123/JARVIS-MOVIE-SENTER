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

function record(value: unknown): RecordData {
  return value &&
    typeof value === "object" &&
    !Array.isArray(value)
      ? value as RecordData
      : {};
}

function safeString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function authorized(request: NextRequest): boolean {
  const expected = process.env.WORKER_API_TOKEN;
  const provided = request.headers
    .get("authorization")
    ?.replace(/^Bearer\s+/i, "");

  if (!expected || !provided) return false;

  const a = Buffer.from(expected);
  const b = Buffer.from(provided);

  return a.length === b.length && timingSafeEqual(a, b);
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

function getDownloadLinks(body: RecordData): RecordData[] {
  const root = record(body.data);
  const info = record(root.data);
  const source = Object.keys(info).length ? info : root;

  const links = source.downloadLinks ||
    source.download_links ||
    source.downloads;

  return Array.isArray(links)
    ? links.map(record)
    : [];
}

function getDirectLink(body: RecordData): RecordData | null {
  const data = record(body.data);
  const links = Array.isArray(data.dl_links)
    ? data.dl_links.map(record)
    : [];

  return links.find(
    (item) => safeString(item.type).toLowerCase() === "direct"
  ) || null;
}

export async function POST(
  request: NextRequest,
  context: Context
) {
  if (!authorized(request)) {
    return NextResponse.json(
      { success: false, message: "Unauthorized." },
      { status: 401 }
    );
  }

  try {
    const { taskId } = await context.params;
    const workerId = request.headers.get("x-worker-instance-id") || "";

    const uuid =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuid.test(taskId) || workerId.length < 3 || workerId.length > 100) {
      return NextResponse.json(
        { success: false, message: "Invalid task or worker ID." },
        { status: 400 }
      );
    }

    const supabase = createSupabaseAdminClient();

    const { data: task, error } = await supabase
      .from("jarvis_movie_delivery_tasks")
      .select(
        "task_id,source_url,recipient_jid,selected_qualities,status,worker_instance_id"
      )
      .eq("task_id", taskId)
      .eq("worker_instance_id", workerId)
      .in("status", ["processing", "sending"])
      .maybeSingle();

    if (error) throw error;

    if (!task || !task.source_url) {
      return NextResponse.json(
        { success: false, message: "Task not found or source URL unavailable." },
        { status: 404 }
      );
    }

    if (!isCinesubzMovieUrl(task.source_url)) {
      return NextResponse.json(
        { success: false, message: "Invalid stored movie URL." },
        { status: 400 }
      );
    }

    const infoResponse = await cinesubzRequest("info", {
      url: task.source_url
    });

    const available = getDownloadLinks(infoResponse);

    const selected = task.selected_qualities as string[];

    if (!Array.isArray(selected) || selected.length === 0) {
      throw new Error("Task has no selected qualities.");
    }

    const resolved = [];

    for (const label of selected) {
      const match = available.find(
        (item) => safeString(item.info || item.quality || item.label || item.name) === label
      );

      if (!match) {
        throw new Error(`Selected quality is no longer available: ${label}`);
      }

      const providerUrl = safeString(
        match.link || match.url || match.href
      );

      if (!isCinesubzQualityUrl(providerUrl)) {
        throw new Error("Provider returned an invalid quality URL.");
      }

      const downloadResponse = await cinesubzRequest("download", {
        url: providerUrl,
        type: "movie"
      });

      if (downloadResponse.success !== true) {
        throw new Error(`Download resolution failed for ${label}.`);
      }

      const direct = getDirectLink(downloadResponse);

      const directUrl = safeString(direct?.url);

      if (!direct || !validDirectUrl(directUrl)) {
        throw new Error(`No trusted Direct URL returned for ${label}.`);
      }

      resolved.push({
        quality: label,
        fileName: safeString(
          record(downloadResponse.data).name
        ).slice(0, 180),
        size: safeString(
          record(downloadResponse.data).size
        ).slice(0, 40),
        directUrl
      });
    }

    return NextResponse.json(
      {
        success: true,
        taskId: task.task_id,
        recipientJid: task.recipient_jid,
        files: resolved
      },
      {
        headers: {
          "Cache-Control": "private, no-store, max-age=0"
        }
      }
    );
  } catch (error) {
    const message = error instanceof Error
      ? error.message
      : "Task resolution failed.";

    // Do not return signed URLs or provider response bodies in errors.
    return NextResponse.json(
      {
        success: false,
        message: message.slice(0, 300)
      },
      { status: 500 }
    );
  }
}
