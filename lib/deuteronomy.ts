import "server-only";

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ChapterContentSchema, type ChapterContent } from "@/lib/schemas";
import { padChapter } from "@/lib/utils";

export const DEUTERONOMY_BOOKS = {
  "deuteronomy": {
    slug: "deuteronomy",
    name: "Deuteronomy",
    chapterCount: 34,
    verseCounts: [46, 37, 29, 49, 33, 25, 26, 20, 29, 22, 32, 32, 18, 29, 23, 22, 20, 22, 21, 20, 23, 30, 25, 22, 19, 19, 26, 68, 29, 20, 30, 52, 29, 12]
  }
} as const;

export type DeuteronomyBookSlug = keyof typeof DEUTERONOMY_BOOKS;
export type DeuteronomyBookConfig = (typeof DEUTERONOMY_BOOKS)[DeuteronomyBookSlug];

export type ChapterAdjacency = {
  previous: number | null;
  next: number | null;
};

const contentRoot = join(process.cwd(), "content");

export function getDeuteronomyBookConfig(bookSlug: DeuteronomyBookSlug): DeuteronomyBookConfig {
  return DEUTERONOMY_BOOKS[bookSlug];
}

export function getDeuteronomyStaticParams(bookSlug: DeuteronomyBookSlug) {
  const { chapterCount } = getDeuteronomyBookConfig(bookSlug);
  return Array.from({ length: chapterCount }, (_, index) => ({ chapter: String(index + 1) }));
}

export function parseDeuteronomyChapterNumber(
  bookSlug: DeuteronomyBookSlug,
  chapter: number | string
): number | null {
  const rawChapter = String(chapter);
  if (!/^[1-9]\d*$/.test(rawChapter)) return null;

  const chapterNumber = Number(rawChapter);
  const { chapterCount } = getDeuteronomyBookConfig(bookSlug);
  if (!Number.isSafeInteger(chapterNumber) || chapterNumber > chapterCount) return null;

  return chapterNumber;
}

export function getDeuteronomyChapter(
  bookSlug: DeuteronomyBookSlug,
  chapter: number | string
): ChapterContent | null {
  const chapterNumber = parseDeuteronomyChapterNumber(bookSlug, chapter);
  if (chapterNumber === null) return null;

  const config = getDeuteronomyBookConfig(bookSlug);
  const chapterPath = join(contentRoot, config.slug, `chapter-${padChapter(chapterNumber)}.json`);
  if (!existsSync(chapterPath)) return null;

  const parsed = ChapterContentSchema.parse(JSON.parse(readFileSync(chapterPath, "utf8")));
  const expectedVerseCount = config.verseCounts[chapterNumber - 1];

  if (parsed.chapterNumber !== chapterNumber) {
    throw new Error(
      `${config.name} ${chapterNumber} loaded chapterNumber ${parsed.chapterNumber}.`
    );
  }

  if (parsed.verses.length !== expectedVerseCount) {
    throw new Error(
      `${config.name} ${chapterNumber} has ${parsed.verses.length} verses; expected ${expectedVerseCount}.`
    );
  }

  parsed.verses.forEach((verse, index) => {
    const expectedReference = `${config.name} ${chapterNumber}:${index + 1}`;
    if (verse.verse !== expectedReference) {
      throw new Error(
        `${config.name} ${chapterNumber} contains ${verse.verse}; expected ${expectedReference}.`
      );
    }
  });

  return parsed;
}

export function getDeuteronomyChapterAdjacency(
  bookSlug: DeuteronomyBookSlug,
  chapter: number | string
): ChapterAdjacency | null {
  const chapterNumber = parseDeuteronomyChapterNumber(bookSlug, chapter);
  if (chapterNumber === null) return null;

  const { chapterCount } = getDeuteronomyBookConfig(bookSlug);
  return {
    previous: chapterNumber > 1 ? chapterNumber - 1 : null,
    next: chapterNumber < chapterCount ? chapterNumber + 1 : null
  };
}
