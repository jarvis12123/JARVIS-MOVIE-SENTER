
import { NextRequest, NextResponse } from "next/server";
import {
  cinesubzRequest,
  isCinesubzMovieUrl,
  requireMovieOwner
} from "@/lib/cinesubz/server";

export const dynamic = "force-dynamic";

type RecordData = Record<string, unknown>;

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

function stringValue(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") {
    return String(value).trim();
  }

  return "";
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

function getGenres(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => {
      if (typeof item === "string") return item;

      return stringValue(record(item).name);
    })
    .filter(Boolean);
}

function getCast(value: unknown): string[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((person) => {
      if (typeof person === "string") return person;

      const item = record(person);

      return stringValue(item.name || item.actor);
    })
    .filter(Boolean)
    .slice(0, 30);
}

function getDirectors(info: RecordData): string[] {
  const value = info.directors || info.director;

  if (Array.isArray(value)) {
    return value
      .map((item) => {
        if (typeof item === "string") return item;
        return stringValue(record(item).name);
      })
      .filter(Boolean);
  }

  const director = stringValue(value);

  return director ? [director] : [];
}

function getQualities(root: RecordData, info: RecordData) {
  const records: RecordData[] = [];
  const visited = new Set<RecordData>();

  function collect(item: RecordData, depth: number) {
    if (visited.has(item) || depth > 3) return;

    visited.add(item);
    records.push(item);

    for (const key of ["data", "result", "info"]) {
      const nested = record(item[key]);

      if (Object.keys(nested).length) {
        collect(nested, depth + 1);
      }
    }
  }

  collect(root, 0);
  collect(info, 0);

  const rawLinks: unknown[] = [];

  for (const item of records) {
    for (const key of [
      "downloadLinks",
      "download_links",
      "downloads"
    ]) {
      if (Array.isArray(item[key])) {
        rawLinks.push(...(item[key] as unknown[]));
      }
    }
  }

  const qualities = rawLinks
    .map((raw) => {
      const item = record(raw);

      const url = stringValue(
        item.link || item.url || item.href
      );

      const label = stringValue(
        item.info ||
        item.quality ||
        item.label ||
        item.name
      );

      if (!url || !label) return null;

      try {
        const parsed = new URL(url);

        const hostname = parsed.hostname
          .toLowerCase()
          .replace(/^www\./, "");

        if (
          parsed.protocol !== "https:" ||
          hostname !== "cinesubz.net" ||
          !parsed.pathname.startsWith("/")
        ) {
          return null;
        }

        return label.slice(0, 100);
      } catch {
        return null;
      }
    })
    .filter((item): item is string => Boolean(item));

  return [...new Set(qualities)].slice(0, 20);
}

export async function GET(request: NextRequest) {
  try {
    await requireMovieOwner();

    const movieUrl =
      request.nextUrl.searchParams.get("url") || "";

    if (!isCinesubzMovieUrl(movieUrl)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid movie URL."
        },
        { status: 400 }
      );
    }

    const body = await cinesubzRequest("info", {
      url: movieUrl
    });

    const root = record(body);
    const data = record(root.data);

    const info = Object.keys(data).length
      ? data
      : root;

    const title = stringValue(
      info.title || info.name
    );

    if (!title) {
      return NextResponse.json(
        {
          success: false,
          message: "Movie details unavailable."
        },
        { status: 404 }
      );
    }

    const duration = stringValue(info.duration);

    const qualities = getQualities(root, info);

    const movie = {
      title,
      year: stringValue(info.year),
      overview: stringValue(
        info.description || info.overview
      ),
      rating: stringValue(info.rating),
      runtime: duration,
      ageRating: stringValue(
        info.ageRating ||
        info.certification ||
        info.contentRating
      ),
      posterUrl: safePoster(
        info.poster || info.image
      ),
      imdbId: stringValue(info.imdbId || info.imdb_id),
      genres: getGenres(info.genres),
      cast: getCast(info.cast),
      directors: getDirectors(info),
      countries: Array.isArray(info.countries)
        ? info.countries.map(stringValue).filter(Boolean)
        : stringValue(info.country)
          ? [stringValue(info.country)]
          : [],
      subtitleBy: stringValue(info.subtitleBy),
      qualities,
      sourceUrl: movieUrl
    };

    return NextResponse.json({
      success: true,
      movie
    });
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Details failed.";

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
