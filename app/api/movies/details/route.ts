
import { NextRequest, NextResponse } from "next/server";
import {
  cinesubzRequest,
  isCinesubzMovieUrl,
  requireMovieOwner
} from "@/lib/cinesubz/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    await requireMovieOwner();

    const movieUrl =
      request.nextUrl.searchParams.get("url") || "";

    if (!isCinesubzMovieUrl(movieUrl)) {
      return NextResponse.json(
        { success: false, message: "Invalid movie URL." },
        { status: 400 }
      );
    }

    const body = await cinesubzRequest("info", {
      url: movieUrl
    });

    const info =
      body.data && typeof body.data === "object"
        ? body.data as Record<string, unknown>
        : body;

    const title = String(info.title || info.name || "").trim();

    if (!title) {
      return NextResponse.json(
        { success: false, message: "Movie details unavailable." },
        { status: 404 }
      );
    }

    const cast = Array.isArray(info.cast)
      ? info.cast.map((person) => {
          if (typeof person === "string") return person;
          if (person && typeof person === "object") {
            const item = person as Record<string, unknown>;
            return String(item.name || item.actor || "");
          }
          return "";
        }).filter(Boolean).slice(0, 20)
      : [];

    const genres = Array.isArray(info.genres)
      ? info.genres.map((genre) => {
          if (typeof genre === "string") return genre;
          if (genre && typeof genre === "object") {
            return String(
              (genre as Record<string, unknown>).name || ""
            );
          }
          return "";
        }).filter(Boolean)
      : [];

    return NextResponse.json({
      success: true,
      movie: {
        title,
        year: String(info.year || ""),
        overview: String(info.description || ""),
        rating: String(info.rating || ""),
        runtime: String(info.duration || ""),
        ageRating: String(
          info.ageRating || info.certification || ""
        ),
        posterUrl: safePoster(info.poster || info.image),
        imdbId: String(info.imdbId || ""),
        genres,
        cast,
        directors: info.director
          ? [String(info.director)]
          : [],
        sourceUrl: movieUrl
      }
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Details failed.";

    const status = message === "Unauthorized." ? 401 : 500;

    return NextResponse.json(
      { success: false, message },
      { status }
    );
  }
}

function safePoster(value: unknown): string {
  if (typeof value !== "string") return "";

  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.toString() : "";
  } catch {
    return "";
  }
}
