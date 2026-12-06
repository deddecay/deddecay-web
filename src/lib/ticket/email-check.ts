// 申し込みフォームのメールアドレス入力の補助（クライアントでも使う。サーバー専用の情報は置かない）。
//   suggestDomain   よくあるドメインの打ち間違い（gmial.com など）に「もしかして」を出す
//   isCarrierEmail  携帯キャリアのアドレス（パソコンからのメールを拒否する設定が多い）か
//   sameEmail       確認欄との一致（前後の空白・大文字小文字は無視）

const COMMON_DOMAINS = [
  "gmail.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "yahoo.com",
  "aol.com",
  "yahoo.co.jp",
  "ybb.ne.jp",
  "outlook.com",
  "outlook.jp",
  "hotmail.com",
  "hotmail.co.jp",
  "live.jp",
  "docomo.ne.jp",
  "ezweb.ne.jp",
  "au.com",
  "softbank.ne.jp",
  "i.softbank.jp",
  "ymobile.ne.jp",
  "rakumail.jp",
];

const CARRIER_DOMAINS = ["docomo.ne.jp", "ezweb.ne.jp", "au.com", "softbank.ne.jp", "i.softbank.jp", "ymobile.ne.jp", "rakumail.jp"];

const domainOf = (email: string): string => {
  const at = email.trim().lastIndexOf("@");
  return at < 0 ? "" : email.trim().slice(at + 1).toLowerCase();
};

// 編集距離（挿入・削除・置換・隣同士の入れ替えを 1 とする）
const distance = (a: string, b: string): number => {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
};

// 打ち間違いらしければ、正しいと思われるアドレス全体を返す。よくあるドメインそのもの・似ていないものは null
export const suggestDomain = (email: string): string | null => {
  const domain = domainOf(email);
  if (domain.length < 4 || COMMON_DOMAINS.includes(domain)) return null;
  let best: { domain: string; d: number } | null = null;
  for (const c of COMMON_DOMAINS) {
    const d = distance(domain, c);
    // 短いドメインほど、似た実在ドメインを誤って指摘しやすい。au.com・me.com などは提案に使わず、
    // 10 文字未満は 1 文字違いまで
    if (c.length < 7) continue;
    const limit = c.length < 10 ? 1 : 2;
    if (d <= limit && (!best || d < best.d)) best = { domain: c, d };
  }
  if (!best) return null;
  const local = email.trim().slice(0, email.trim().lastIndexOf("@"));
  return `${local}@${best.domain}`;
};

export const isCarrierEmail = (email: string): boolean => CARRIER_DOMAINS.includes(domainOf(email));

export const sameEmail = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();
