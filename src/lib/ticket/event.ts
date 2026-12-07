// 2026-12-06 フロアライブの公演情報（公開してよい情報だけを置く）。
// 正確な会場住所・アクセス動画 URL はここに書かない（サーバー専用の環境変数。mail.ts / runtime.ts を参照）。
//
// title は公演タイトル（申し込みページと自動返信メールの「公演タイトル」）。publicArea は公開してよい会場表記で、正確な住所は書かない。

export const EVENT = {
  id: "2026-12-06",
  dateLabel: "2026年12月6日（日）",
  shortLabel: "12月6日 フロアライブ",
  title: "deddecay 手創りフロアライブ",
  open: "18:00",
  start: "18:30",
  publicArea: "東京都世田谷区某所（小田急線沿線）",
  pricePerTicket: 2000,
  // 自動返信メール用（「／名」付き）と申し込みページ用
  priceLabel: "2,000円／名（ドリンク込み）",
  pagePriceLabel: "2,000円（ドリンク込み）",
  payment: "当日会場払い",
  capacity: 55,
  maxPerOrder: 2, // 1件（1アドレス）で申し込める枚数の上限
  // 受付終了（開演時刻）。これを過ぎると申し込み・キャンセルの導線を消し、受付終了と表示する（flags.ts の ticketClosed）
  closesAt: "2026-12-06T18:30:00+09:00",
} as const;

export const formatYen = (n: number): string => `${n.toLocaleString("ja-JP")}円`;

export const totalPrice = (tickets: number): number => tickets * EVENT.pricePerTicket;

// 申し込みフォームのパス（リンク元はすべてこれを使う）
export const TICKET_PATH = `/tickets/${EVENT.id}`;
// キャンセル受付（?t= なし：アドレス入力）／キャンセル手続き（?t= あり：枚数を選んで確定）
export const TICKET_CANCEL_PATH = `${TICKET_PATH}/cancel`;

// 「チケット関連」を選択済みにして CONTACT を開く TOP の URL
export const CONTACT_TICKET_PATH = "/?contact=ticket";

// 申し込み前の注意（申し込みページの注意事項・自動返信メールで同じ文言を使う）
// 枚数を増やすときは、定員を超えないよう追加分を新規の申し込みにしてもらう（同じアドレスでは申し込めないので別のアドレスで）
export const CHANGE_NOTE =
  "チケット枚数の変更はできません。減らす場合は「チケットのキャンセル」ページから一部キャンセルを、増やす場合は追加分を別のメールアドレス（同行される方のアドレスなど）で新規にお申し込みください（定員を超えないため。残席がない場合はお申し込みいただけません）。";
export const CANCEL_NOTE_TAIL = "お問い合わせ（CONTACT）ではキャンセルを受け付けておりません。";
export const SITE_URL = "https://deddecay.tokyo";
