import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import TicketForm from "@/app/_components/TicketForm";
import { isCurrentEvent, ticketClosed, ticketEnabled } from "@/src/lib/ticket/flags";
import { EVENT, SITE_URL, TICKET_CANCEL_PATH, TICKET_PATH } from "@/src/lib/ticket/event";
import { summarize } from "@/src/lib/ticket/ledger";
import { getLedgerStore } from "@/src/lib/ticket/runtime";

// SNS で共有したときの画像は、フライヤーの写真部分を 1200×630 に切り出したもの（EVENT.ogImage。未設定ならサイト共通）
const OG_TITLE = `${EVENT.shortLabel} チケット申し込み | deddecay`;
const OG_IMAGE = EVENT.ogImage ?? "/og/og-default.jpg";

export const metadata: Metadata = {
  title: OG_TITLE,
  robots: { index: false, follow: false },
  openGraph: {
    title: OG_TITLE,
    description: `${EVENT.title} ${EVENT.dateLabel}`,
    url: `${SITE_URL}${TICKET_PATH}`,
    siteName: "deddecay",
    type: "website",
    images: [{ url: OG_IMAGE, width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: OG_TITLE,
    description: `${EVENT.title} ${EVENT.dateLabel}`,
    images: [OG_IMAGE],
  },
};

// 残席の取得。失敗したら null（フォームは出さず、準備中と表示する）
const readRemaining = async (): Promise<number | null> => {
  const store = getLedgerStore();
  if (!store) return null;
  try {
    const { ledger } = await store.read();
    return summarize(ledger, EVENT.capacity).remaining;
  } catch (err) {
    console.error("[ticket] ledger read error:", err);
    return null;
  }
};

// フロアライブ チケット申し込みフォーム（/tickets/<EVENT.id>。前の公演の URL は 404）。
// 公開前は 404（TICKET_<MMDD>_ENABLED=1 の環境でだけ表示する）。残席は毎回サーバーで数える（キャッシュしない）。
// 会場の正確な住所・行き方はこの画面には出さない（自動返信メールにだけ載せる）
export default async function TicketPage({ params }: { params: Promise<{ event: string }> }) {
  await connection();
  if (!ticketEnabled() || !isCurrentEvent((await params).event)) notFound();
  // 受付終了（開演時刻）後はフォームとキャンセルへのリンクを出さない
  const closed = ticketClosed();
  const remaining = closed ? null : await readRemaining();

  const rows: { label: string; value: string; note?: string }[] = [
    { label: "公演タイトル", value: EVENT.title },
    { label: "開催日", value: EVENT.dateLabel },
    { label: "OPEN / START", value: `${EVENT.open} / ${EVENT.start}` },
    {
      label: "会場",
      value: EVENT.publicArea,
      note: "※会場の詳細およびアクセス方法は、お申し込み完了後の自動返信メールにてご案内いたします。",
    },
    { label: "チケット料金", value: EVENT.pagePriceLabel },
    {
      label: "お支払い",
      value: EVENT.payment,
      note: "※現金でのお支払いを基本とし、クレジットカード・PayPayもご利用いただけます。ご協力をお願いいたします。",
    },
  ];

  return (
    <main className="min-h-screen bg-black text-white flex flex-col items-center px-8 pt-12 pb-16">
      <div className="w-full max-w-xs sm:max-w-sm flex flex-col gap-8">
        <Link
          href="/"
          className="text-[10px] tracking-widest text-white/45 hover:text-white/75 transition-colors duration-150"
        >
          ← deddecay
        </Link>

        <header className="flex flex-col gap-4">
          <h1 className="text-sm tracking-[0.15em] text-white/90">{EVENT.shortLabel} チケット申し込み</h1>
          <dl className="flex flex-col gap-2.5">
            {rows.map(({ label, value, note }) => (
              <div key={label} className="flex flex-col gap-0.5">
                <dt className="text-[10px] tracking-widest text-white/50">{label}</dt>
                <dd className="text-xs text-white/80">{value}</dd>
                {note && <dd className="text-[10px] leading-relaxed text-white/50">{note}</dd>}
              </div>
            ))}
          </dl>
        </header>

        {closed ? (
          <p className="text-xs text-white/75 leading-relaxed">
            本公演は終了しました。チケットのお申し込み・キャンセルの受付は終了しています。
          </p>
        ) : remaining === null ? (
          <p className="text-xs text-white/65 leading-relaxed">
            現在、受付を準備中です。時間をおいて再度アクセスしてください。
          </p>
        ) : (
          <TicketForm maxTickets={Math.min(EVENT.maxPerOrder, remaining)} />
        )}

        {!closed && (
          <Link
            href={TICKET_CANCEL_PATH}
            className="self-center text-[10px] tracking-[0.2em] text-white/55 hover:text-white/85 underline underline-offset-4 decoration-white/25 transition-colors duration-150"
          >
            チケットのキャンセルはこちら<span aria-hidden="true" className="ml-1">→</span>
          </Link>
        )}
      </div>
    </main>
  );
}
