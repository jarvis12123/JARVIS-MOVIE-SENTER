
import { NextRequest, NextResponse } from "next/server";
import {
  cinesubzRequest,
  requireMovieOwner
} from "@/lib/cinesubz/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireMovieOwner();

    const query = request.nextUrl.searchParams
      .get("q")
      ?.trim() || "";

    if (query.length < 2 || query.length > 100) {
      return NextResponse.json(
        { success: false, message: "Enter a valid movie search." },
        { status: 400 }
      );
    }

    const body = await cinesubzRequest("search", {
      q: query,
      filter: "movie",
      page: "1"
    });

    const data =
      body.data && typeof body.data === "object"
        ? body.data as Record<string, unknown>
        : {};

    const rawMovies = Array.isArray(data.movies)
      ? data.movies
      : [];

    const movies = rawMovies
      .slice(0, 10)
      .flatMap((raw, index) => {
        if (!raw || typeof raw !== "object") return [];

        const item = raw as Record<string, unknown>;
        const title = String(item.title || "").trim();
        const sourceUrl = String(item.url || "").trim();

        if (!title || !isMovieUrl(sourceUrl)) return [];

        return [{
          id: sourceUrl,
          title,
          year: String(item.year || ""),
          rating: String(item.rating || ""),
          posterUrl: safePoster(item.image),
          sourceUrl
        }];
      });

    return NextResponse.json({
      success: true,
      movies
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Search failed.";

    const status = message === "Unauthorized." ? 401 : 500;

    return NextResponse.json(
      { success: false, message },
      { status }
    );
  }
}

function isMovieUrl(value: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      url.hostname.replace(/^www\./, "") === "cinesubz.net" &&
      !url.username &&
      !url.password &&
      !url.port &&
      url.pathname.startsWith("/movies/")
    );
  } catch {
    return false;
  }
}

function safePoster(value: unknown): string {
  if (typeof value !== "string") return "";

  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return "";
    return url.toString();
  } catch {
    return "";
  }
}
