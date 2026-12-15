
import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireMovieOwner } from "@/lib/cinesubz/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

type RouteContext = {
  params: Promise<{
    taskId: string;
  }>;
};

export async function GET(
  _request: NextRequest,
  context: RouteContext
) {
  try {
    await requireMovieOwner();

    const { taskId } = await context.params;

    const uuidPattern =
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

    if (!uuidPattern.test(taskId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid task ID."
        },
        { status: 400 }
      );
    }

    const supabase = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized."
        },
        { status: 401 }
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

    if (error) {
      console.error("Task status query failed:", error);

      return NextResponse.json(
        {
          success: false,
          message: "Could not retrieve task status."
        },
        { status: 500 }
      );
    }

    if (!task) {
      return NextResponse.json(
        {
          success: false,
          message: "Task not found."
        },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        task: {
          taskId: task.task_id,
          recipientJid: task.recipient_jid,
          selectedQualities: task.selected_qualities,
          status: task.status,
          createdAt: task.created_at,
          updatedAt: task.updated_at,
          error: task.error_message
        }
      },
      {
        status: 200,
        headers: {
          "Cache-Control": "private, no-store, max-age=0"
        }
      }
    );
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Could not retrieve task status.";

    const unauthorized = message === "Unauthorized.";

    return NextResponse.json(
      {
        success: false,
        message: unauthorized
          ? "Unauthorized."
          : "Task status request failed."
      },
      {
        status: unauthorized ? 401 : 500,
        headers: {
          "Cache-Control": "no-store"
        }
      }
    );
  }
}
