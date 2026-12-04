import { createClient } from "microcms-js-sdk";
import type { MicroCMSListContent } from "microcms-js-sdk";

// ── Types ─────────────────────────────────────────────

export type EntryType = "news" | "live";

export type EntryExternalLink = {
  fieldId: string;
  url: string;
  label: string;
};

export type EntryAttachment = {
  fieldId: string;
  url: string;
  label?: string;
};

export type Entry = MicroCMSListContent & {
  title: string;
  slug?: string;
  type: EntryType | EntryType[];
  body?: string;
  thumbnail?: { url: string; width: number; height: number };
  externalLinks?: EntryExternalLink[];
  attachments?: EntryAttachment[]; // Phase2
  eventDate?: string;
};

export type EntryNav = {
  id: string;
  title: string;
};

export type Biography = {
  photo?: { url: string; width: number; height: number };
  title: string;
  body: string;
};

export type ReleaseType = "album" | "ep" | "single";

export type DiscographyRelease = MicroCMSListContent & {
  cover?: { url: string; width: number; height: number };
  title: string;
  subtitle?: string;
  releaseType?: ReleaseType | ReleaseType[];
  releaseDate?: string;
  subscriptionUrl?: string;
  buyUrl?: string;
  body?: string;
};

// ── Helpers ───────────────────────────────────────────

const getClient = () => {
  const serviceDomain = process.env.MICROCMS_SERVICE_DOMAIN;
  const apiKey = process.env.MICROCMS_API_KEY;
  if (!serviceDomain || !apiKey) return null;
  return createClient({ serviceDomain, apiKey });
};

// 日付は常に日本時間（Asia/Tokyo）の暦日で表示する。timeZone を指定しないと実行環境のタイムゾーン
// （Vercel のサーバーは UTC）で解釈され、JST 0:00〜8:59 の値が前日として表示される。
// microCMS の日時（eventDate / publishedAt）は ISO 8601（UTC）で返る。
const ENTRY_DATE_FORMAT = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export const formatEntryDate = (publishedAt: string | undefined): string => {
  if (!publishedAt) return "";
  const date = new Date(publishedAt);
  if (Number.isNaN(date.getTime())) return "";
  const part = (type: string) => ENTRY_DATE_FORMAT.formatToParts(date).find((p) => p.type === type)?.value ?? "";
  return `${part("year")}.${part("month")}.${part("day")}`;
};

const NEW_ENTRY_THRESHOLD_MS = 7 * 24 * 60 * 60 * 1000;

export const isNewEntry = (publishedAt: string | undefined): boolean => {
  if (!publishedAt) return false;
  const publishedTime = new Date(publishedAt).getTime();
  const now = Date.now();
  if (Number.isNaN(publishedTime)) return false;
  if (publishedTime > now) return false;
  return now - publishedTime < NEW_ENTRY_THRESHOLD_MS;
};

export const formatLiveDate = (entry: Pick<Entry, "eventDate" | "publishedAt">): string =>
  formatEntryDate(entry.eventDate ?? entry.publishedAt);

// ── LIVE の予定 / アーカイブ ──────────────────────────
// 開催日（eventDate、無ければ publishedAt）が日本時間の「今日」より前の暦日なら過去公演（アーカイブ）。
// 当日の公演はその日のうちは予定側に残す。

type LiveDated = Pick<Entry, "eventDate" | "publishedAt">;

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

// 日付が無い・壊れているものは予定側の末尾に回す
const liveTimeOf = (entry: LiveDated): number => {
  const value = entry.eventDate ?? entry.publishedAt;
  const time = value ? new Date(value).getTime() : Number.NaN;
  return Number.isNaN(time) ? Number.POSITIVE_INFINITY : time;
};

// 日本時間の今日 0:00 を UTC のミリ秒で返す
export const startOfTodayJst = (now: Date = new Date()): number => {
  const jst = new Date(now.getTime() + JST_OFFSET_MS);
  return Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate()) - JST_OFFSET_MS;
};

// upcoming: 開催日の近い順 / past: 開催日の新しい順
export const splitLives = <T extends LiveDated>(
  entries: T[],
  now: Date = new Date()
): { upcoming: T[]; past: T[] } => {
  const today = startOfTodayJst(now);
  const upcoming: T[] = [];
  const past: T[] = [];
  for (const entry of entries) {
    (liveTimeOf(entry) >= today ? upcoming : past).push(entry);
  }
  upcoming.sort((a, b) => liveTimeOf(a) - liveTimeOf(b));
  past.sort((a, b) => liveTimeOf(b) - liveTimeOf(a));
  return { upcoming, past };
};

// 並び順を保ったまま、日本時間の開催年ごとにまとめる
export const groupLivesByYear = <T extends LiveDated>(entries: T[]): { year: string; items: T[] }[] => {
  const groups: { year: string; items: T[] }[] = [];
  for (const entry of entries) {
    const year = formatLiveDate(entry).slice(0, 4) || "----";
    const last = groups[groups.length - 1];
    if (last && last.year === year) last.items.push(entry);
    else groups.push({ year, items: [entry] });
  }
  return groups;
};

// microCMS のセレクトは単一選択でも配列で返る。未設定は single 扱い
export const resolveReleaseType = (
  release: Pick<DiscographyRelease, "releaseType">
): ReleaseType => {
  const value = Array.isArray(release.releaseType) ? release.releaseType[0] : release.releaseType;
  return value ?? "single";
};

// ── Fetch ─────────────────────────────────────────────

export const getEntriesByType = async (
  type: "news" | "live",
  page: number,
  limit: number
): Promise<{ contents: Entry[]; totalCount: number }> => {
  const client = getClient();
  if (!client) return { contents: [], totalCount: 0 };
  try {
    const data = await client.getList<Entry>({
      endpoint: "entries",
      queries: {
        filters: `type[contains]${type}`,
        orders: "-publishedAt",
        limit,
        offset: (page - 1) * limit,
      },
    });
    return { contents: data.contents, totalCount: data.totalCount };
  } catch {
    return { contents: [], totalCount: 0 };
  }
};

export const getTopNews = async (): Promise<Entry[]> => {
  const client = getClient();
  if (!client) return [];
  try {
    const data = await client.getList<Entry>({
      endpoint: "entries",
      queries: {
        filters: "type[contains]news",
        orders: "-publishedAt",
        limit: 5,
      },
    });
    return data.contents;
  } catch {
    return [];
  }
};

export const getAdjacentEntries = async (
  publishedAt: string
): Promise<{ prev: EntryNav | null; next: EntryNav | null }> => {
  const client = getClient();
  if (!client) return { prev: null, next: null };
  const base = "type[contains]news";
  try {
    const [prevData, nextData] = await Promise.all([
      client.getList<Entry>({
        endpoint: "entries",
        queries: {
          filters: `${base}[and]publishedAt[greater_than]${publishedAt}`,
          orders: "publishedAt",
          limit: 1,
          fields: "id,title",
        },
      }),
      client.getList<Entry>({
        endpoint: "entries",
        queries: {
          filters: `${base}[and]publishedAt[less_than]${publishedAt}`,
          orders: "-publishedAt",
          limit: 1,
          fields: "id,title",
        },
      }),
    ]);
    return {
      prev: prevData.contents[0] ? { id: prevData.contents[0].id, title: prevData.contents[0].title } : null,
      next: nextData.contents[0] ? { id: nextData.contents[0].id, title: nextData.contents[0].title } : null,
    };
  } catch {
    return { prev: null, next: null };
  }
};

// トップ用: これからの LIVE を開催日の近い順に 5 件
export const getTopLives = async (): Promise<Entry[]> => {
  const { upcoming } = splitLives(await getAllLives());
  return upcoming.slice(0, 5);
};

// これからの LIVE（開催日の近い順）
export const getUpcomingLives = async (): Promise<Entry[]> => splitLives(await getAllLives()).upcoming;

// 過去の LIVE（開催日の新しい順）
export const getPastLives = async (): Promise<Entry[]> => splitLives(await getAllLives()).past;

// /live 用（これからの LIVE）
export const getLiveList = getUpcomingLives;

// Fan Upload 用: 過去分を含む全 LIVE（開催日の新しい順）。microCMS の entries を唯一の正本として参照する
export const getAllLives = async (): Promise<Entry[]> => {
  const client = getClient();
  if (!client) return [];
  const limit = 100;
  const all: Entry[] = [];
  try {
    for (let offset = 0; offset < 2000; offset += limit) {
      const data = await client.getList<Entry>({
        endpoint: "entries",
        queries: {
          filters: "type[contains]live",
          orders: "-eventDate",
          limit,
          offset,
          fields: "id,title,eventDate,publishedAt",
        },
      });
      all.push(...data.contents);
      if (all.length >= data.totalCount || data.contents.length === 0) break;
    }
    return all;
  } catch {
    return all;
  }
};

export const getLiveById = async (contentId: string, draftKey?: string): Promise<Entry | null> => {
  const client = getClient();
  if (!client) return null;
  try {
    const entry = await client.getListDetail<Entry>({
      endpoint: "entries",
      contentId,
      ...(draftKey ? { queries: { draftKey } } : {}),
    });
    const isLive = Array.isArray(entry.type) ? entry.type.includes("live") : entry.type === "live";
    if (!isLive) return null;
    return entry;
  } catch {
    return null;
  }
};

export const getAdjacentLiveEntries = async (
  publishedAt: string
): Promise<{ prev: EntryNav | null; next: EntryNav | null }> => {
  const client = getClient();
  if (!client) return { prev: null, next: null };
  const base = "type[contains]live";
  try {
    const [prevData, nextData] = await Promise.all([
      client.getList<Entry>({
        endpoint: "entries",
        queries: {
          filters: `${base}[and]publishedAt[greater_than]${publishedAt}`,
          orders: "publishedAt",
          limit: 1,
          fields: "id,title",
        },
      }),
      client.getList<Entry>({
        endpoint: "entries",
        queries: {
          filters: `${base}[and]publishedAt[less_than]${publishedAt}`,
          orders: "-publishedAt",
          limit: 1,
          fields: "id,title",
        },
      }),
    ]);
    return {
      prev: prevData.contents[0] ? { id: prevData.contents[0].id, title: prevData.contents[0].title } : null,
      next: nextData.contents[0] ? { id: nextData.contents[0].id, title: nextData.contents[0].title } : null,
    };
  } catch {
    return { prev: null, next: null };
  }
};

export const getDiscography = async (): Promise<DiscographyRelease[]> => {
  const client = getClient();
  if (!client) return [];
  try {
    const data = await client.getList<DiscographyRelease>({
      endpoint: "discography",
      queries: { orders: "-releaseDate", limit: 20 },
    });
    return data.contents.sort((a, b) => {
      const ad = a.releaseDate ?? a.publishedAt ?? "";
      const bd = b.releaseDate ?? b.publishedAt ?? "";
      return bd.localeCompare(ad);
    });
  } catch {
    return [];
  }
};

export const getDiscographyById = async (
  contentId: string,
  draftKey?: string
): Promise<DiscographyRelease | null> => {
  const client = getClient();
  if (!client) return null;
  try {
    return await client.getListDetail<DiscographyRelease>({
      endpoint: "discography",
      contentId,
      ...(draftKey ? { queries: { draftKey } } : {}),
    });
  } catch {
    return null;
  }
};

export const getBiography = async (): Promise<Biography | null> => {
  const client = getClient();
  if (!client) return null;
  try {
    return await client.getObject<Biography>({ endpoint: "biography" });
  } catch {
    return null;
  }
};

export const getEntryById = async (contentId: string, draftKey?: string): Promise<Entry | null> => {
  const client = getClient();
  if (!client) return null;
  try {
    return await client.getListDetail<Entry>({
      endpoint: "entries",
      contentId,
      ...(draftKey ? { queries: { draftKey } } : {}),
    });
  } catch {
    return null;
  }
};
