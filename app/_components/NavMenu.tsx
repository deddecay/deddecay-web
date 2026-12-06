"use client";

import { Fragment, useEffect, useState, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import ContactForm from "./ContactForm";
import { formatEntryDate, isNewEntry, resolveReleaseType, type Entry, type Biography, type DiscographyRelease } from "@/src/lib/microcms";
import { BIOGRAPHY } from "@/src/data/biography";
import { EVENT, TICKET_CANCEL_PATH, TICKET_PATH } from "@/src/lib/ticket/event";

// ── Types ────────────────────────────────────────────

type Section = "news" | "live" | "biography" | "discography" | "contact";

// DISCOGRAPHY のカテゴリ切替（表示名と内部値は分離）
type DiscoTab = "albumEp" | "single";

const DISCO_TABS: { key: DiscoTab; label: string }[] = [
  { key: "albumEp", label: "ALBUM / EP" },
  { key: "single",  label: "SINGLE" },
];

// ── Styles ───────────────────────────────────────────

const labelStyle =
  "text-sm tracking-[0.15em] text-white/90 hover:text-white active:opacity-70 transition-colors duration-150";

const andMoreStyle =
  "text-[10px] tracking-[0.25em] text-white/55 hover:text-white/85 active:text-white/65 transition-colors duration-150";

// チケット申し込みリンク（CONTACT パネルの先頭）。問い合わせフォームより目立つよう、枠付きのボタンにする
const ticketLinkStyle =
  "group flex flex-col items-center gap-1 w-full border border-white/60 hover:border-white/90 hover:bg-white/[0.06] active:bg-white/[0.03] px-4 py-3 rounded-sm transition-colors duration-150";

// contact パネルは他より高さが必要（チケット申し込みリンクを出すときはそのボタン分を足す）。
// メールアドレスの確認欄・「もしかして」・注意書きが全部出たときも切れない高さにしておく
const panelMaxH = (section: Section, withTicketLink = false) =>
  section === "contact" ? (withTicketLink ? "max-h-[840px]" : "max-h-[720px]") : "max-h-80 sm:max-h-96";

// ── Types ────────────────────────────────────────────

type Props = {
  newsItems: Entry[];
  liveItems: Entry[];
  biography: Biography | null;
  discographyItems: DiscographyRelease[];
  // Fan moments への導線を表示するか（公開前は false）
  showFanMoments?: boolean;
  // 12/6 フロアライブ チケット申し込みへの導線を CONTACT 内に表示するか（公開前は false）
  showTicketLink?: boolean;
};

// ── Helpers ───────────────────────────────────────────

// 日付表示は他ページと共通の formatEntryDate（常に日本時間の暦日）を使う
const formatDate = formatEntryDate;

const matchesDiscoTab = (item: DiscographyRelease, tab: DiscoTab) => {
  const releaseType = resolveReleaseType(item);
  return tab === "albumEp"
    ? releaseType === "album" || releaseType === "ep"
    : releaseType === "single";
};

// ── Component ────────────────────────────────────────

export default function NavMenu({ newsItems, liveItems, biography, discographyItems, showFanMoments = false, showTicketLink = false }: Props) {
  const [open, setOpen] = useState<Section | null>(null);
  // `/?contact=ticket` で来たら CONTACT を開き、種別「チケット関連」を選択済みにする
  const [contactPreset, setContactPreset] = useState<string | undefined>(undefined);
  // ALBUM / EP が0件のうちは SINGLE から開始する
  const [discoTab, setDiscoTab] = useState<DiscoTab>(() =>
    discographyItems.some((item) => matchesDiscoTab(item, "albumEp")) ? "albumEp" : "single"
  );
  const itemRefs    = useRef<Partial<Record<Section, HTMLLIElement>>>({});
  const scrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrollTo = (section: Section) => {
    if (scrollTimer.current) clearTimeout(scrollTimer.current);
    scrollTimer.current = setTimeout(() => {
      const el = itemRefs.current[section];
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const targetY = window.innerHeight * 0.15;
      window.scrollTo({ top: window.scrollY + rect.top - targetY, behavior: "smooth" });
    }, 380);
  };

  const toggle = (section: Section) => {
    if (open === section) {
      setOpen(null);
    } else if (open !== null) {
      setOpen(null);
      setTimeout(() => {
        setOpen(section);
        scrollTo(section);
      }, 220);
    } else {
      setOpen(section);
      scrollTo(section);
    }
  };

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("contact") !== "ticket") return;
    const timer = setTimeout(() => {
      setContactPreset("TICKET");
      setOpen("contact");
      scrollTo("contact");
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const renderContent = (section: Section): ReactNode => {
    switch (section) {
      case "news":
        return (
          <ul className="mt-6 flex flex-col items-center gap-4">
            {newsItems.map((item) => (
              <li key={item.id} className="flex flex-col items-center gap-1">
                <span className="flex items-center gap-1.5">
                  {isNewEntry(item.publishedAt) && (
                    <span className="text-[9px] tracking-widest text-white/35">new</span>
                  )}
                  <span className="text-[10px] sm:text-xs tracking-widest text-white/45">
                    {formatDate(item.eventDate ?? item.publishedAt)}
                  </span>
                </span>
                <Link
                  href={`/news/${item.id}`}
                  className="text-xs sm:text-sm text-white/75 hover:text-white/95 transition-colors duration-150"
                >
                  {item.title}
                </Link>
              </li>
            ))}
            <li className="mt-1">
              <Link href="/entries?type=news" className={andMoreStyle}>and more...</Link>
            </li>
          </ul>
        );

      case "live":
        return (
          <ul className="mt-6 flex flex-col items-center gap-4">
            {liveItems.map((item) => (
              <li key={item.id} className="flex flex-col items-center gap-1">
                <span className="flex items-center gap-1.5">
                  {isNewEntry(item.publishedAt) && (
                    <span className="text-[9px] tracking-widest text-white/35">new</span>
                  )}
                  <span className="text-[10px] sm:text-xs tracking-widest text-white/45">
                    {formatDate(item.eventDate ?? item.publishedAt)}
                  </span>
                </span>
                <Link
                  href={`/live/${item.id}`}
                  className="text-xs sm:text-sm text-white/75 hover:text-white/95 transition-colors duration-150"
                >
                  {item.title}
                </Link>
              </li>
            ))}
            <li className="mt-1">
              <Link href="/entries?type=live" className={andMoreStyle}>and more...</Link>
            </li>
          </ul>
        );

      case "biography": {
        const photo = biography?.photo;
        const title = biography?.title ?? BIOGRAPHY.name;
        const body = biography?.body ?? BIOGRAPHY.description;
        return (
          <div className="mt-5 flex flex-col items-center gap-3">
            {photo ? (
              <Image
                src={photo.url}
                alt={title}
                width={photo.width}
                height={photo.height}
                className="h-32 sm:h-36 w-auto max-w-full object-contain bg-black"
              />
            ) : (
              <div className="w-32 h-32 sm:w-36 sm:h-36 bg-white/10" />
            )}
            <div className="flex flex-col items-center gap-1.5 text-center">
              <span className="text-xs sm:text-sm tracking-widest text-white/70">{title}</span>
              {biography ? (
                <div
                  className="text-[10px] sm:text-xs leading-relaxed text-white/65"
                  dangerouslySetInnerHTML={{ __html: body }}
                />
              ) : (
                <p className="text-[10px] sm:text-xs leading-relaxed text-white/65">{body}</p>
              )}
            </div>
          </div>
        );
      }

      case "discography": {
        if (discographyItems.length > 0) {
          const items = discographyItems.filter((item) => matchesDiscoTab(item, discoTab));
          return (
            <div className="mt-5 flex flex-col gap-4 w-full px-2">
              {/* カテゴリ切替 */}
              <div className="flex items-center justify-center gap-3">
                {DISCO_TABS.map(({ key, label }, i) => (
                  <Fragment key={key}>
                    {i > 0 && (
                      <span className="text-[10px] text-white/20 select-none">/</span>
                    )}
                    <button
                      onClick={() => setDiscoTab(key)}
                      aria-pressed={discoTab === key}
                      className={`text-[10px] tracking-[0.25em] transition-colors duration-150
                        ${discoTab === key ? "text-white/85" : "text-white/35 hover:text-white/65"}`}
                    >
                      {label}
                    </button>
                  </Fragment>
                ))}
              </div>

              {/* 作品一覧：パネル上限（max-h-80 / sm:max-h-96）から mt-5・切替行・gap 分を引いた高さでスクロール */}
              {items.length > 0 && (
              <div className="flex flex-col gap-4 w-full max-h-[260px] sm:max-h-[324px] overflow-y-auto overscroll-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {items.map((item) => (
                <div key={item.id} className="flex items-start gap-3 w-full">
                  <Link href={`/discography/${item.id}`} className="flex-shrink-0">
                    {item.cover ? (
                      <Image
                        src={item.cover.url}
                        alt={item.title}
                        width={item.cover.width}
                        height={item.cover.height}
                        className="w-14 h-14 sm:w-16 sm:h-16 object-cover"
                      />
                    ) : (
                      <div className="w-14 h-14 sm:w-16 sm:h-16 bg-white/10" />
                    )}
                  </Link>
                  <Link href={`/discography/${item.id}`} className="flex flex-col gap-0.5 flex-1 min-w-0">
                    <span className="text-xs sm:text-sm text-white/80 leading-snug">{item.title}</span>
                    {item.subtitle && (
                      <span className="text-[10px] sm:text-xs text-white/55">{item.subtitle}</span>
                    )}
                  </Link>
                  <div className="flex flex-col gap-1 items-end flex-shrink-0 pt-0.5">
                    {item.subscriptionUrl ? (
                      <a href={item.subscriptionUrl} target="_blank" rel="noopener noreferrer"
                        className="text-[10px] tracking-widest text-white/55 hover:text-white/85 transition-colors duration-150">
                        listen
                      </a>
                    ) : (
                      <span className="text-[10px] tracking-widest text-white/20">listen</span>
                    )}
                    {item.buyUrl ? (
                      <a href={item.buyUrl} target="_blank" rel="noopener noreferrer"
                        className="text-[10px] tracking-widest text-white/55 hover:text-white/85 transition-colors duration-150">
                        buy
                      </a>
                    ) : (
                      <span className="text-[10px] tracking-widest text-white/20">buy</span>
                    )}
                  </div>
                </div>
              ))}
              </div>
              )}

              {items.length === 0 && (
                <p className="text-[10px] tracking-[0.25em] text-white/30 text-center select-none">
                  COMING SOON
                </p>
              )}
            </div>
          );
        }
        return (
          <p className="mt-5 text-[10px] tracking-[0.25em] text-white/30 text-center select-none">
            COMING SOON
          </p>
        );
      }

      case "contact":
        return (
          <>
            {/* 12/6 フロアライブ チケット申し込み — 通常の問い合わせ種別とは独立した導線（公開前は非表示） */}
            {showTicketLink && (
              <div className="mt-5 px-1">
                <Link href={TICKET_PATH} className={ticketLinkStyle}>
                  <span className="text-[9px] tracking-[0.35em] text-white/55 group-hover:text-white/75 transition-colors duration-150">
                    TICKET
                  </span>
                  <span className="text-[11px] tracking-[0.2em] text-white/90 group-hover:text-white transition-colors duration-150">
                    {EVENT.shortLabel} チケット申し込み<span aria-hidden="true" className="ml-1.5">→</span>
                  </span>
                </Link>
                <Link
                  href={TICKET_CANCEL_PATH}
                  className="mt-2.5 block text-center text-[10px] tracking-[0.2em] text-white/55 hover:text-white/85 underline underline-offset-4 decoration-white/25 transition-colors duration-150"
                >
                  チケットのキャンセルはこちら<span aria-hidden="true" className="ml-1">→</span>
                </Link>
              </div>
            )}
            <ContactForm key={contactPreset ?? "default"} initialCategory={contactPreset} showTicketNote={showTicketLink} />
          </>
        );
    }
  };

  const renderExpandable = (section: Section) => {
    const isOpen = open === section;
    return (
      <li
        key={section}
        ref={(el) => { if (el) itemRefs.current[section] = el; }}
        className="flex flex-col items-center w-full"
      >
        <button
          onClick={() => toggle(section)}
          aria-expanded={isOpen}
          className={labelStyle}
        >
          {section.toUpperCase()}
        </button>

        {/* 下線 */}
        <div
          className={`h-px w-full bg-white/20 mt-2 origin-center
            transition-transform duration-200 ease-out
            ${isOpen ? "scale-x-100" : "scale-x-[0.075]"}`}
        />

        {/* 展開パネル */}
        <div
          className={`w-full overflow-hidden transition-all ease-out
            ${isOpen
              ? `${panelMaxH(section, showTicketLink)} opacity-100 duration-300 delay-150`
              : "max-h-0 opacity-0 duration-150 delay-0"
            }`}
        >
          {renderContent(section)}
        </div>
      </li>
    );
  };

  return (
    <nav aria-label="Main navigation">
      <ul className="flex flex-col items-center gap-5 w-full">
        {renderExpandable("news")}
        {renderExpandable("live")}
        {renderExpandable("biography")}
        {renderExpandable("discography")}

        {/* Fan moments — DISCOGRAPHY の直下。メインページ /fan-moments への導線（公開前は非表示。/upload へは直接遷移しない）。
            文字は切れかけの電球のように、不規則に短くちらつく（prefers-reduced-motion では静止） */}
        {showFanMoments && (
          <li className="flex flex-col items-center">
            <Link href="/fan-moments" className={`${labelStyle} fan-moments-flicker`}>
              <span className="fan-moments-flicker-b">Fan moments</span>
            </Link>
            <div className="h-px w-6 bg-white/20 mt-2" />
          </li>
        )}

        {renderExpandable("contact")}

        {/* STORE — 外部リンクのみ残す */}
        <li className="flex flex-col items-center">
          <a
            href="https://deddecay.base.shop/"
            target="_blank"
            rel="noopener noreferrer"
            className={labelStyle}
          >
            STORE
          </a>
          <div className="h-px w-6 bg-white/20 mt-2" />
        </li>
      </ul>
    </nav>
  );
}
