
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireMovieOwner } from "@/lib/cinesubz/server";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const NO_STORE = {
  "Cache-Control": "private, no-store",
};

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ taskId: string }> }
) {
  try {
    await requireMovieOwner();

    const { taskId } = await context.params;

    if (!UUID.test(taskId)) {
      return NextResponse.json(
        { success: false, message: "Invalid Task ID." },
        { status: 400, headers: NO_STORE }
      );
    }

    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { success: false, message: "Unauthorized." },
        { status: 401, headers: NO_STORE }
      );
    }

    const { data: task, error } = await supabase
      .from("jarvis_movie_delivery_tasks")
      .select(`
        task_id,
        recipient_jid,
        selected_qualities,
        status,
        created_at,
        updated_at,
        error_message
      `)
      .eq("task_id", taskId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) throw error;

    if (!task) {
      return NextResponse.json(
        { success: false, message: "Task not found." },
        { status: 404, headers: NO_STORE }
      );
    }

    return NextResponse.json(
      {
        success: true,
        task: {
          id: task.task_id,
          recipient: task.recipient_jid,
          qualities: task.selected_qualities,
          status: task.status,
          createdAt: task.created_at,
          updatedAt: task.updated_at,
          error: task.error_message,
        },
      },
      {
        status: 200,
        headers: NO_STORE,
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Could not load task status.";

    const status = message === "Unauthorized." ? 401 : 500;

    return NextResponse.json(
      { success: false, message },
      { status, headers: NO_STORE }
    );
  }
}
