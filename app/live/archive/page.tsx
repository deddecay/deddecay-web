export const revalidate = 60;

import type { Metadata } from "next";
import Link from "next/link";
import { getPastLives, groupLivesByYear, formatLiveDate } from "@/src/lib/microcms";

export const metadata: Metadata = {
  title: "live archive | deddecay",
};

// 過去の LIVE。開催日の新しい順に、開催年（日本時間）ごとの見出しをつけて並べる
export default async function LiveArchivePage() {
  const groups = groupLivesByYear(await getPastLives());

  return (
    <main className="min-h-screen bg-black text-white flex flex-col items-center px-8 pt-12 pb-16">
      <div className="w-full max-w-xs sm:max-w-sm flex flex-col gap-8">

        <Link
          href="/entries?type=live"
          className="text-[10px] tracking-widest text-white/45 hover:text-white/75 transition-colors duration-150"
        >
          ← live
        </Link>

        <h1 className="text-xs tracking-widest text-white/90">LIVE ARCHIVE</h1>

        {groups.length === 0 ? (
          <p className="text-[10px] tracking-widest text-white/20">no entries</p>
        ) : (
          groups.map((group) => (
            <section key={group.year} className="flex flex-col gap-6">
              <h2 className="text-xs tracking-widest text-white/65 pb-2 border-b border-white/10">
                {group.year}
              </h2>
              <ul className="flex flex-col gap-6">
                {group.items.map((item) => (
                  <li key={item.id} className="flex flex-col gap-1">
                    <span className="text-[10px] tracking-widest text-white/45">
                      {formatLiveDate(item)}
                    </span>
                    <Link
                      href={`/live/${item.id}`}
                      className="text-xs sm:text-sm text-white/75 hover:text-white/95 transition-colors duration-150"
                    >
                      {item.title}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}

      </div>
    </main>
  );
}
