
import { NextResponse } from "next/server";

import {
  createSupabaseServerClient
} from "@/lib/supabase/server";

import {
  createSupabaseAdminClient
} from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    // Verify the signed-in owner.
    const auth = await createSupabaseServerClient();

    const {
      data: { user },
      error: authError
    } = await auth.auth.getUser();

    const ownerEmail = process.env.JARVIS_OWNER_EMAIL
      ?.trim()
      .toLowerCase();

    const userEmail = user?.email
      ?.trim()
      .toLowerCase();

    if (
      authError ||
      !ownerEmail ||
      !userEmail ||
      userEmail !== ownerEmail
    ) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Service-role access stays server-side.
    const admin = createSupabaseAdminClient();

    const { data: control, error } = await admin
      .from("jarvis_main_worker_control")
      .select(
        "worker_status,stop_requested,lease_owner"
      )
      .eq("id", 1)
      .maybeSingle();

    if (error) throw error;

    if (!control) {
      return NextResponse.json(
        { error: "Worker control record not found" },
        { status: 404 }
      );
    }

    if (!control.lease_owner) {
      return NextResponse.json(
        { error: "No active Main Worker lease" },
        { status: 409 }
      );
    }

    if (
      control.worker_status === "stopping" &&
      control.stop_requested === true
    ) {
      return NextResponse.json({
        success: true,
        message: "Stop request is already active."
      });
    }

    if (
      !["running", "stopping"].includes(
        control.worker_status
      )
    ) {
      return NextResponse.json(
        { error: "Main Worker is not running" },
        { status: 409 }
      );
    }

    const { data: updated, error: updateError } =
      await admin
        .from("jarvis_main_worker_control")
        .update({
          worker_status: "stopping",
          stop_requested: true,
          updated_at: new Date().toISOString()
        })
        .eq("id", 1)
        .eq("lease_owner", control.lease_owner)
        .in("worker_status", ["running", "stopping"])
        .select("worker_status,stop_requested")
        .maybeSingle();

    if (updateError) throw updateError;

    if (!updated) {
      return NextResponse.json(
        {
          error:
            "Worker state changed. Refresh and try again."
        },
        { status: 409 }
      );
    }

    return NextResponse.json({
      success: true,
      message:
        "Graceful stop request sent successfully."
    });

  } catch (error) {
    console.error("Main Worker stop request failed:", error);

    return NextResponse.json(
      { error: "Unable to send stop request." },
      { status: 500 }
    );
  }
}
