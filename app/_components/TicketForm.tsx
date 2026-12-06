"use client";

import { useState } from "react";
import Link from "next/link";
import { EVENT, CANCEL_NOTE_TAIL, CHANGE_NOTE, CONTACT_TICKET_PATH, TICKET_CANCEL_PATH, formatYen, totalPrice } from "@/src/lib/ticket/event";
import { isCarrierEmail, sameEmail, suggestDomain } from "@/src/lib/ticket/email-check";

// 12/6 フロアライブのチケット申し込みフォーム（注意事項 → 入力 → 確認 → 送信 → 完了）。
// 見た目は ContactForm に合わせる。会場の詳細はこの画面には出さない（自動返信メールでのみ案内）

type Step = "notice" | "input" | "confirm" | "complete";

const SOLD_OUT = "定員に達したため、チケットのお申し込み受付は終了しました。";

// 携帯キャリアのアドレスは、パソコンからのメールを受け取らない設定になっていることが多い
const CARRIER_NOTE =
  "携帯会社のメールアドレスをご利用の場合、受付完了メールが届かないことがあります。「deddecay.tokyo」からのメールを受信できるよう、迷惑メール設定をご確認ください。";

const isValidEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

const inputBase =
  "w-full bg-transparent border border-white/30 focus:border-white/50 text-white/85 text-xs placeholder:text-white/40 px-3 py-2 rounded-sm outline-none transition-colors duration-150";
const labelBase = "text-[10px] tracking-widest text-white/65";
const primaryButton =
  "text-[10px] tracking-[0.25em] border border-white/35 hover:border-white/65 active:border-white/40 text-white/60 hover:text-white/95 active:text-white/50 disabled:border-white/15 disabled:text-white/25 disabled:pointer-events-none px-5 py-2 rounded-sm transition-colors duration-150";

const newRequestId = () => crypto.randomUUID();

export default function TicketForm({ maxTickets: initialMax }: { maxTickets: number }) {
  const [maxTickets, setMaxTickets] = useState(initialMax);
  const [step, setStep] = useState<Step>("notice");
  const [agreed, setAgreed] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [emailConfirm, setEmailConfirm] = useState("");
  const [tickets, setTickets] = useState(0);
  const [website, setWebsite] = useState(""); // honeypot
  // 確認画面を開くたびに作る申し込み ID。二重送信・再送はサーバーで同じ申し込みとして扱われる
  const [requestId, setRequestId] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [mailSent, setMailSent] = useState(true);
  const [doneTickets, setDoneTickets] = useState(0);

  // 完売表示。残席が戻れば（定員の変更・キャンセル）この表示ごと消えてフォームに戻る
  if (maxTickets <= 0 && step !== "complete") {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-sm tracking-[0.15em] font-bold text-red-500">Thank you SOLD OUT!!</p>
        <p className="text-xs text-white/75 leading-relaxed">{SOLD_OUT}</p>
      </div>
    );
  }

  // 申し込み前の注意事項（確認してからフォームへ進む）
  if (step === "notice") {
    return (
      <div className="flex flex-col gap-6 border border-white/15 p-6">
        <p className="text-xs tracking-[0.15em] text-white/90">お申し込み前にご確認ください</p>
        <ul className="flex flex-col gap-2.5 list-disc pl-4 text-[11px] leading-relaxed text-white/70">
          <li>
            会場の詳細および行き方は、お申し込み完了後の自動返信メールでのみご案内いたします。メールアドレスはお間違いのないようご入力ください。
          </li>
          <li>携帯会社のメールアドレスをご利用の場合は、「deddecay.tokyo」からのメールを受信できるよう、迷惑メール設定をご確認ください。</li>
          <li>チケット料金は当日、会場にてお支払いください（現金を基本とし、クレジットカード・PayPayもご利用いただけます）。</li>
          <li>お申し込みは、1つのメールアドレスにつき1回、1回あたり最大{EVENT.maxPerOrder}枚までです。</li>
          <li className="text-white/85">{CHANGE_NOTE}</li>
          <li className="text-white/85">
            キャンセルは
            <Link href={TICKET_CANCEL_PATH} className="underline hover:text-white">「チケットのキャンセル」ページ</Link>
            からお手続きください。{CANCEL_NOTE_TAIL}
          </li>
          <li>当日は他のスタジオ利用者様もいらっしゃいますので、ビル前でのたむろや長時間の滞留はご遠慮ください。</li>
        </ul>
        <label className="flex items-center gap-2 text-[11px] text-white/80 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={agreed}
            onChange={(e) => setAgreed(e.target.checked)}
            className="accent-white w-3.5 h-3.5"
          />
          上記の内容を確認しました
        </label>
        <button onClick={() => setStep("input")} disabled={!agreed} className={`self-center ${primaryButton}`}>
          申し込みフォームへ進む
        </button>
      </div>
    );
  }

  const isReady =
    name.trim() !== "" && isValidEmail(email.trim()) && sameEmail(email, emailConfirm) && tickets >= 1 && tickets <= maxTickets;
  const suggestion = isValidEmail(email.trim()) ? suggestDomain(email) : null;

  const openConfirm = () => {
    setRequestId(newRequestId());
    setSendError("");
    setStep("confirm");
  };

  const handleSend = async () => {
    if (isSending) return;
    setIsSending(true);
    setSendError("");
    try {
      const res = await fetch(`/api/tickets/${EVENT.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId, name, email, tickets, website }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean; error?: string; remaining?: number; soldOut?: boolean; mailSent?: boolean; tickets?: number;
      };
      if (!res.ok || !data.ok) {
        if (typeof data.remaining === "number") {
          const next = Math.min(EVENT.maxPerOrder, data.remaining);
          setMaxTickets(next);
          if (tickets > next) setTickets(0);
          if (next <= 0 || data.soldOut) {
            setStep("input");
            return;
          }
          setStep("input");
        }
        throw new Error(data.error ?? "送信に失敗しました");
      }
      setMailSent(data.mailSent !== false);
      setDoneTickets(data.tickets ?? tickets);
      setStep("complete");
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "送信に失敗しました");
    } finally {
      setIsSending(false);
    }
  };

  if (step === "complete") {
    return (
      <div className="flex flex-col items-center gap-6 text-center border border-white/15 px-6 py-10">
        <p className="text-sm tracking-[0.15em] text-white/85">お申し込みを受け付けました。</p>
        <p className="text-xs text-white/65 leading-relaxed">
          チケット {doneTickets}枚（合計 {formatYen(totalPrice(doneTickets))}）
          <br />
          {mailSent ? (
            <>ご入力のメールアドレスに、会場のご案内を含む確認メールをお送りしました。</>
          ) : (
            <>
              確認メールの送信に失敗しました。お手数ですが、CONTACTの
              <Link href={CONTACT_TICKET_PATH} className="underline hover:text-white/90">『チケット関連』</Link>
              よりご連絡ください。
            </>
          )}
        </p>
        <p className="text-[10px] text-white/45 leading-relaxed">
          メールが届かない場合は、迷惑メールフォルダもご確認ください。
        </p>
        <Link href="/" className="text-[10px] tracking-[0.25em] text-white/55 hover:text-white/85 transition-colors duration-150">
          ← deddecay
        </Link>
      </div>
    );
  }

  if (step === "confirm") {
    return (
      <div className="flex flex-col gap-6 border border-white/15 p-6">
        <div className="flex flex-col gap-3.5">
          {[
            { label: "お名前", value: name.trim() },
            { label: "メールアドレス", value: email.trim() },
            { label: "チケット枚数", value: `${tickets}枚` },
            { label: "合計金額", value: formatYen(totalPrice(tickets)) },
          ].map(({ label, value }) => (
            <div key={label} className="flex flex-col gap-0.5">
              <span className="text-[10px] tracking-widest text-white/55">{label}</span>
              <span className="text-xs text-white/80 break-all">{value}</span>
            </div>
          ))}
        </div>

        <ul className="flex flex-col gap-1.5 list-disc pl-4 text-[11px] leading-relaxed text-white/60">
          <li className="text-white/80">
            メールアドレスにお間違いがないかご確認ください。会場のご案内はこのアドレスにのみお送りします。
          </li>
          {isCarrierEmail(email) && <li className="text-white/80">{CARRIER_NOTE}</li>}
          <li>会場の詳細および行き方は、お申し込み完了後の自動返信メールにてご案内いたします。</li>
          <li>チケット料金は当日、会場にてお支払いください。</li>
          <li>
            本公演に関するご質問・お問い合わせは、CONTACT内の
            <Link href={CONTACT_TICKET_PATH} className="underline hover:text-white/90">『チケット関連』</Link>
            よりご連絡ください。
          </li>
        </ul>

        <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
          {sendError && <p className="text-[10px] text-red-400/80 text-center pt-2">{sendError}</p>}
          <div className="flex items-center justify-between pt-2">
            <button
              onClick={() => { setStep("input"); setSendError(""); }}
              disabled={isSending}
              className="text-[10px] tracking-[0.2em] text-white/50 hover:text-white/80 active:text-white/40 disabled:opacity-40 transition-colors duration-150"
            >
              戻る
            </button>
            <button
              onClick={handleSend}
              disabled={isSending}
              className="text-[10px] tracking-[0.2em] border border-white/30 hover:border-white/65 active:border-white/35 text-white/65 hover:text-white active:text-white/50 disabled:opacity-40 disabled:pointer-events-none px-4 py-1.5 rounded-sm transition-colors duration-150"
            >
              {isSending ? "送信中..." : "申し込む"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 w-full">
      {sendError && <p className="text-[10px] text-red-400/80">{sendError}</p>}

      <label className="flex flex-col gap-1.5">
        <span className={labelBase}>お名前</span>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="お名前"
          maxLength={100}
          autoComplete="name"
          className={inputBase}
        />
      </label>

      <div className="flex flex-col gap-1.5">
        <label className="flex flex-col gap-1.5">
          <span className={labelBase}>メールアドレス</span>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="your@email.com"
            maxLength={254}
            autoComplete="email"
            inputMode="email"
            autoCapitalize="none"
            spellCheck={false}
            className={inputBase}
          />
        </label>
        {email !== "" && !isValidEmail(email.trim()) && (
          <span className="text-[10px] text-red-400/80">valid email required</span>
        )}
        {suggestion && (
          <p className="text-[10px] text-amber-300/85 leading-relaxed">
            もしかして{" "}
            <button
              type="button"
              onClick={() => { setEmail(suggestion); if (emailConfirm !== "") setEmailConfirm(suggestion); }}
              className="underline hover:text-amber-200 break-all"
            >
              {suggestion}
            </button>{" "}
            ですか？（押すと書き換えます）
          </p>
        )}
        {isCarrierEmail(email) && <p className="text-[10px] text-white/60 leading-relaxed">{CARRIER_NOTE}</p>}
      </div>

      <label className="flex flex-col gap-1.5">
        <span className={labelBase}>メールアドレス（確認）</span>
        <input
          type="email"
          value={emailConfirm}
          onChange={(e) => setEmailConfirm(e.target.value)}
          onPaste={(e) => e.preventDefault()}
          placeholder="もう一度入力してください"
          maxLength={254}
          autoComplete="off"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          className={inputBase}
        />
        {emailConfirm !== "" && !sameEmail(email, emailConfirm) && (
          <span className="text-[10px] text-red-400/80">メールアドレスが一致しません</span>
        )}
      </label>

      <label className="flex flex-col gap-1.5">
        <span className={labelBase}>チケット希望枚数</span>
        <select
          value={tickets === 0 ? "" : String(tickets)}
          onChange={(e) => setTickets(Number(e.target.value))}
          className={`${inputBase} appearance-none`}
        >
          <option value="" disabled hidden>選択してください</option>
          {Array.from({ length: maxTickets }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n} style={{ background: "#000", color: "#fff" }}>{n}枚</option>
          ))}
        </select>
      </label>

      <p className="text-[11px] text-white/65">
        合計金額：{tickets > 0 ? formatYen(totalPrice(tickets)) : "—"}
        <span className="text-white/40">（{formatYen(EVENT.pricePerTicket)} × 枚数・{EVENT.payment}）</span>
      </p>

      {/* honeypot: hidden from users, filled by bots */}
      <div style={{ position: "absolute", left: "-9999px", width: 0, height: 0, overflow: "hidden" }} aria-hidden="true">
        <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" />
      </div>

      <button onClick={openConfirm} disabled={!isReady} className={`mt-1 self-center ${primaryButton}`}>
        確認する
      </button>
    </div>
  );
}
