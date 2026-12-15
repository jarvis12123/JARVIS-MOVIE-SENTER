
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
        {
          success: false,
          message: "Enter a valid movie search."
        },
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
      .flatMap((raw) => {
        if (
          !raw ||
          typeof raw !== "object" ||
          Array.isArray(raw)
        ) {
          return [];
        }

        const item = raw as Record<string, unknown>;

        const title = stringValue(item.title);
        const sourceUrl = stringValue(item.url);

        if (!title || !isMovieUrl(sourceUrl)) {
          return [];
        }

        return [{
          id: sourceUrl,
          title,
          year: stringValue(item.year),
          rating: stringValue(item.rating),
          badge: stringValue(item.badge),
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
      error instanceof Error
        ? error.message
        : "Search failed.";

    const status =
      message === "Unauthorized." ? 401 : 500;

    return NextResponse.json(
      {
        success: false,
        message
      },
      { status }
    );
  }
}

function stringValue(value: unknown): string {
  if (
    typeof value === "string" ||
    typeof value === "number"
  ) {
    return String(value).trim().slice(0, 300);
  }

  return "";
}

function isMovieUrl(value: string): boolean {
  try {
    const url = new URL(value);

    return (
      url.protocol === "https:" &&
      url.hostname
        .toLowerCase()
        .replace(/^www\./, "") === "cinesubz.net" &&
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

    return url.protocol === "https:"
      ? url.toString()
      : "";
  } catch {
    return "";
  }
}
