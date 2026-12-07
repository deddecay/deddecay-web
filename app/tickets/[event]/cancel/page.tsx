import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import TicketCancelForm from "@/app/_components/TicketCancelForm";
import TicketCancelRequestForm from "@/app/_components/TicketCancelRequestForm";
import { isCurrentEvent, ticketClosed, ticketEnabled } from "@/src/lib/ticket/flags";
import { EVENT, CONTACT_TICKET_PATH } from "@/src/lib/ticket/event";
import { verifyCancelToken } from "@/src/lib/ticket/cancel-link";
import { getLedgerStore } from "@/src/lib/ticket/runtime";

export const metadata: Metadata = {
  title: `${EVENT.shortLabel} キャンセル手続き | deddecay`,
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

// キャンセル受付・手続きページ。
//   ?t= なし  キャンセル受付：申し込み時のアドレスを入力すると、そのアドレスへ手続きのリンクを送る
//   ?t= あり  キャンセル手続き：署名付きトークンが正しいときだけ予約（お名前・枚数）を表示し、枚数を選んで確定する
// メールアドレス・会場は表示しない
export default async function TicketCancelPage({
  params,
  searchParams,
}: {
  params: Promise<{ event: string }>;
  searchParams: Promise<{ t?: string | string[] }>;
}) {
  await connection();
  if (!ticketEnabled() || !isCurrentEvent((await params).event)) notFound();
  const raw = (await searchParams).t;
  const token = typeof raw === "string" ? raw : "";
  const id = verifyCancelToken(EVENT.id, token);

  let body: React.ReactNode;
  if (ticketClosed()) {
    // 受付終了（開演時刻）後は、リンクの有無にかかわらず受付終了と表示する
    body = <Message>本公演は終了しました。キャンセルの受付は終了しています。</Message>;
  } else if (token === "") {
    // リンクなしで開いたとき：キャンセル受付（アドレスを入力してリンクを受け取る）
    body = <TicketCancelRequestForm />;
  } else if (!id) {
    body = <Message>リンクが無効か、有効期限が切れています。</Message>;
  } else {
    const store = getLedgerStore();
    const reservation = store ? (await store.read()).ledger.reservations.find((r) => r.id === id) : undefined;
    body = !store ? (
      <Message>現在、手続きを受け付けられません。時間をおいて再度アクセスしてください。</Message>
    ) : !reservation ? (
      <Message>このご予約はすでにキャンセルされています。</Message>
    ) : (
      <TicketCancelForm token={token} name={reservation.name} tickets={reservation.tickets} />
    );
  }

  return (
    <main className="min-h-screen bg-black text-white flex flex-col items-center px-8 pt-12 pb-16">
      <div className="w-full max-w-xs sm:max-w-sm flex flex-col gap-8">
        <Link href="/" className="text-[10px] tracking-widest text-white/45 hover:text-white/75 transition-colors duration-150">
          ← deddecay
        </Link>
        <header className="flex flex-col gap-2">
          <h1 className="text-sm tracking-[0.15em] text-white/90">{EVENT.shortLabel} キャンセル手続き</h1>
          <p className="text-xs text-white/70">
            {EVENT.title}　{EVENT.dateLabel}
          </p>
        </header>
        {body}
      </div>
    </main>
  );
}

function Message({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs text-white/75 leading-relaxed">{children}</p>
      <p className="text-[10px] text-white/50 leading-relaxed">
        ご不明な点は CONTACTの
        <Link href={CONTACT_TICKET_PATH} className="underline hover:text-white/80">『チケット関連』</Link>
        よりご連絡ください。
      </p>
    </div>
  );
}
