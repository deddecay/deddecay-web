import { NextRequest, NextResponse } from "next/server";
import { ticketClosed, ticketEnabled, isCurrentEvent } from "@/src/lib/ticket/flags";
import { EVENT, TICKET_CANCEL_PATH } from "@/src/lib/ticket/event";
import { findByEmail } from "@/src/lib/ticket/ledger";
import { buildCancelLinkMail } from "@/src/lib/ticket/mail";
import { createCancelToken } from "@/src/lib/ticket/cancel-link";
import { getLedgerStore, sendMail } from "@/src/lib/ticket/runtime";
import { clientIp, consume } from "@/src/lib/fan-upload/ratelimit";

export const dynamic = "force-dynamic";

const CLOSED_MSG = "キャンセルの受付は終了しました。";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// キャンセル受付（キャンセル受付ページから呼ぶ）。{ email }
// そのアドレスの予約があれば、予約のアドレスへキャンセル手続きのリンクを送る。
// 予約があってもなくても同じ応答を返す（どのアドレスで予約があるかを外から調べられないように）。
// 運営への通知はしない（キャンセルが完了したときだけ self-cancel から通知する）
export async function POST(req: NextRequest, { params }: { params: Promise<{ event: string }> }) {
  if (!ticketEnabled() || !isCurrentEvent((await params).event)) return NextResponse.json({ error: "Not Found" }, { status: 404 });
  // 受付終了（EVENT.closesAt）後は受け付けない
  if (ticketClosed()) return NextResponse.json({ error: CLOSED_MSG, closed: true }, { status: 410 });

  const origin = req.headers.get("origin");
  if (origin && new URL(origin).host !== req.headers.get("host")) {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 403 });
  }

  let body: { email?: unknown; website?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "不正なリクエストです" }, { status: 400 });
  }
  if (body.website) return NextResponse.json({ ok: true }); // honeypot

  const email = typeof body.email === "string" ? body.email.trim() : "";
  if (!EMAIL_RE.test(email) || email.length > 254) {
    return NextResponse.json({ error: "メールアドレスを正しく入力してください" }, { status: 400 });
  }

  // 連続送信の制限（IP ごと・アドレスごと）。同じ人の受信箱にリンクを大量に送らせない
  const byIp = await consume(`ticket-cancel-req:${EVENT.id}:ip:${clientIp(req)}`, 10, 3600);
  const byEmail = await consume(`ticket-cancel-req:${EVENT.id}:mail:${email.toLowerCase()}`, 3, 3600);
  if (!byIp.allowed || !byEmail.allowed) {
    return NextResponse.json({ error: "しばらく時間をおいてから再度お試しください" }, { status: 429 });
  }

  const store = getLedgerStore();
  if (!store) return NextResponse.json({ error: "現在、受付を準備中です" }, { status: 503 });

  const r = findByEmail((await store.read()).ledger, email);
  if (r) {
    const token = createCancelToken(EVENT.id, r.id);
    if (!token) {
      console.error("[ticket] キャンセル手続きリンクの鍵（TICKET_OPS_SECRET）が未設定です");
      return NextResponse.json({ error: "現在、受付を準備中です" }, { status: 503 });
    }
    const base = process.env.VERCEL_ENV === "production" ? "https://deddecay.tokyo" : req.nextUrl.origin;
    const url = `${base}${TICKET_CANCEL_PATH}?t=${encodeURIComponent(token)}`;
    if (!process.env.VERCEL_ENV) console.info(`[ticket] cancel link (local only): ${url}`);
    const to = process.env.CONTACT_TO_EMAIL;
    const ok = await sendMail(r.email, { ...buildCancelLinkMail(r, url, "request"), ...(to ? { replyTo: to } : {}) });
    if (!ok) console.error(`[ticket] キャンセル手続きリンクの送信に失敗しました (reservation ${r.id})`);
  }
  return NextResponse.json({ ok: true });
}
