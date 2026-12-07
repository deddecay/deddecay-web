// チケット申し込みの「内部実装」と「公開状態」を分けるフラグ（サーバー側で評価する）。
// 環境変数の名前は公演ごとに変わる（EVENT.id の月日を入れる。2027-02-27 なら TICKET_0227_*）。
// 前の公演の変数が本番に残っていても、次の公演のページは勝手に開かない。
//
//   TICKET_<MMDD>_ENABLED=1  /tickets/<EVENT.id> とその API を有効にする。未設定なら 404（URL を知っていても申し込めない）
//   TICKET_<MMDD>_PUBLIC=1   TOP の CONTACT・LIVE 詳細に申し込みリンクを表示する（ENABLED も必要）
//   TICKET_<MMDD>_LIVE_ID    申し込みリンクを出す LIVE 詳細の microCMS contentId（未設定なら LIVE 詳細には出さない）
//
// Preview の検証では ENABLED だけを設定する（リンクは出さず、URL 直打ちで確認する）。
// 公開は本番に ENABLED と PUBLIC を設定して再デプロイするだけ。
// 受付終了（EVENT.closesAt）を過ぎたら、PUBLIC でもリンクは出さない。ページは「受付終了」の表示になる
// （台帳の確認・運営のキャンセル用 API は ENABLED のあいだ使える）。

import { EVENT } from "./event.ts";

type Env = Record<string, string | undefined>;

// "2027-02-27" → "TICKET_0227"
export const flagPrefix = (eventId: string = EVENT.id): string => `TICKET_${eventId.slice(5).replace("-", "")}`;

export const ticketEnabled = (env: Env = process.env): boolean => env[`${flagPrefix()}_ENABLED`] === "1";

export const ticketClosed = (now: number = Date.now()): boolean => now >= Date.parse(EVENT.closesAt);

export const ticketPublic = (env: Env = process.env, now: number = Date.now()): boolean =>
  ticketEnabled(env) && env[`${flagPrefix()}_PUBLIC`] === "1" && !ticketClosed(now);

export const ticketLiveId = (env: Env = process.env): string | null => env[`${flagPrefix()}_LIVE_ID`]?.trim() || null;

// URL の公演（/tickets/<event>）が今の公演か。前の公演の URL は 404 にする
export const isCurrentEvent = (event: string): boolean => event === EVENT.id;
