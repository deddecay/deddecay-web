"use client";

import { useState } from "react";
import { EVENT } from "@/src/lib/ticket/event";
import { isCarrierEmail, suggestDomain } from "@/src/lib/ticket/email-check";

// キャンセル受付：申し込み時のメールアドレスを入力 → そのアドレスへキャンセル手続きのリンクを送る。
// 予約の有無にかかわらず同じ完了表示にする（届かなければアドレスを確認して再送してもらう）

const isValidEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

const inputBase =
  "w-full bg-transparent border border-white/30 focus:border-white/50 text-white/85 text-xs placeholder:text-white/40 px-3 py-2 rounded-sm outline-none transition-colors duration-150";
const primaryButton =
  "text-[10px] tracking-[0.25em] border border-white/35 hover:border-white/65 active:border-white/40 text-white/60 hover:text-white/95 active:text-white/50 disabled:border-white/15 disabled:text-white/25 disabled:pointer-events-none px-5 py-2 rounded-sm transition-colors duration-150";

const CARRIER_NOTE =
  "携帯会社のメールアドレスをご利用の場合、メールが届かないことがあります。「deddecay.tokyo」からのメールを受信できるよう、迷惑メール設定をご確認ください。";

export default function TicketCancelRequestForm() {
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState(""); // honeypot
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState("");

  const ready = isValidEmail(email.trim());
  const suggestion = ready ? suggestDomain(email) : null;

  const handleSend = async () => {
    if (isSending || !ready) return;
    setIsSending(true);
    setError("");
    try {
      const res = await fetch(`/api/tickets/${EVENT.id}/cancel-request`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), website }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error ?? "送信に失敗しました");
      setSentTo(email.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : "送信に失敗しました");
    } finally {
      setIsSending(false);
    }
  };

  if (sentTo) {
    return (
      <div className="flex flex-col gap-5 border border-white/15 px-6 py-8">
        <p className="text-sm tracking-[0.15em] text-white/85 text-center">送信しました</p>
        <p className="text-xs text-white/70 leading-relaxed break-all">
          {sentTo} でお申し込みがある場合、このアドレスにキャンセル手続きのリンクをお送りしました。メール内のリンクからお手続きください。
        </p>
        <ul className="flex flex-col gap-1.5 list-disc pl-4 text-[11px] leading-relaxed text-white/60">
          <li>数分たってもメールが届かない場合は、迷惑メールフォルダをご確認ください。</li>
          <li>それでも届かない場合は、お申し込み時のメールアドレスかどうかをご確認のうえ、もう一度送信してください。</li>
        </ul>
        <button
          onClick={() => { setSentTo(""); setError(""); }}
          className="self-center text-[10px] tracking-[0.2em] text-white/55 hover:text-white/85 transition-colors duration-150"
        >
          アドレスを入力し直す
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-1.5 list-disc pl-4 text-[11px] leading-relaxed text-white/65">
        <li>お申し込み時のメールアドレスを入力してください。そのアドレスにキャンセル手続きのリンクをお送りします。</li>
        <li className="text-white/85">
          お申し込み時と異なるメールアドレスでは、キャンセル手続きのリンクは届かず、キャンセルは完了しません。
        </li>
        <li>リンクを開き、キャンセルする枚数を選んで確定すると、キャンセルが完了します。</li>
      </ul>

      <div className="flex flex-col gap-1.5">
        <label className="flex flex-col gap-1.5">
          <span className="text-[10px] tracking-widest text-white/65">お申し込み時のメールアドレス</span>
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
        {email !== "" && !ready && <span className="text-[10px] text-red-400/80">valid email required</span>}
        {suggestion && (
          <p className="text-[10px] text-amber-300/85 leading-relaxed">
            もしかして{" "}
            <button type="button" onClick={() => setEmail(suggestion)} className="underline hover:text-amber-200 break-all">
              {suggestion}
            </button>{" "}
            ですか？（押すと書き換えます）
          </p>
        )}
        {isCarrierEmail(email) && <p className="text-[10px] text-white/60 leading-relaxed">{CARRIER_NOTE}</p>}
      </div>

      {/* honeypot */}
      <div style={{ position: "absolute", left: "-9999px", width: 0, height: 0, overflow: "hidden" }} aria-hidden="true">
        <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" />
      </div>

      {error && <p className="text-[10px] text-red-400/80 text-center">{error}</p>}
      <button onClick={handleSend} disabled={!ready || isSending} className={`mt-1 self-center ${primaryButton}`}>
        {isSending ? "送信中..." : "キャンセル手続きのリンクを送る"}
      </button>
    </div>
  );
}
