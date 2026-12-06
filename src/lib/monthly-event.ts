import { createClient } from '@/lib/supabase';

/**
 * [놀쿨 · 이달의 엘리트 · 2026-12-06] 공유 주소(?nc=코드)로 들어온 진짜 방문과 친구 가입을 센다.
 *  - 방문: 10초 넘게 이 쪽을 보고 있었을 때만 한 번 적는다(바로 나간 방문 0).
 *  - 블로그 · 카페 · 검색에서 온 방문은 세지 않는다(링크를 올려 점수 얻기 = 구글 링크 스팸 정책에 걸림).
 *  - 서버도 같은 날 같은 방문자는 1번 · 공유한 한 사람당 하루 10명까지만 센다.
 *  - 주소 뒤 ?nc= 는 적고 나서 지운다(쪽 주소는 그대로).
 *  - 친구: 코드를 7일 기억했다가 그 사이 새로 가입하면 한 번 적는다(서버는 가입 3일 안만 인정).
 */
const CODE_RE = /^[0-9a-f]{8}$/;
const K_REF = 'nc_ref';
const K_VT = 'nc_vt';
const K_MY = 'nc_my_code';
const REF_DAYS = 7;
const NOT_COUNTED_REFERRER = /(^|\.)(naver\.com|daum\.net|google\.[a-z.]+|bing\.com|tistory\.com|blogspot\.com|wordpress\.com|brunch\.co\.kr|velog\.io|medium\.com)$/i;

export const EVENT_SHARE_TEXT = '놀쿨 이벤트 참여';

function store(): Storage | null {
  try { return window.localStorage; } catch { return null; }
}

function visitorToken(): string {
  const s = store();
  let t = s?.getItem(K_VT) || '';
  if (!/^[0-9a-f]{16,64}$/.test(t)) {
    const a = new Uint8Array(12);
    crypto.getRandomValues(a);
    t = Array.from(a, (b) => b.toString(16).padStart(2, '0')).join('');
    s?.setItem(K_VT, t);
  }
  return t;
}

function fromBlogOrSearch(): boolean {
  try {
    if (!document.referrer) return false;
    const h = new URL(document.referrer).hostname;
    return h !== window.location.hostname && NOT_COUNTED_REFERRER.test(h);
  } catch { return false; }
}

export function cachedMyShareCode(): string | null {
  const c = store()?.getItem(K_MY);
  return c && CODE_RE.test(c) ? c : null;
}

export async function getMyShareCode(): Promise<string | null> {
  const cached = cachedMyShareCode();
  if (cached) return cached;
  const sb = createClient();
  if (!sb) return null;
  try {
    const { data } = await (sb.rpc('get_my_ref_code') as any);
    if (typeof data === 'string' && CODE_RE.test(data)) {
      store()?.setItem(K_MY, data);
      return data;
    }
  } catch { /* 다음에 다시 */ }
  return null;
}

/** 공유 주소에 내 코드를 붙인다(코드가 없으면 그대로). */
export function withShareCode(url: string, code: string | null): string {
  if (!code) return url;
  try {
    const u = new URL(url);
    u.searchParams.set('nc', code);
    return u.toString();
  } catch { return url; }
}

async function claimReferralIfAny(): Promise<void> {
  const s = store();
  const raw = s?.getItem(K_REF);
  if (!raw) return;
  let ref: { code?: string; at?: number } = {};
  try { ref = JSON.parse(raw); } catch { s?.removeItem(K_REF); return; }
  if (!ref.code || !CODE_RE.test(ref.code) || !ref.at || Date.now() - ref.at > REF_DAYS * 864e5) {
    s?.removeItem(K_REF);
    return;
  }
  const sb = createClient();
  if (!sb) return;
  try {
    const { data, error } = await (sb.rpc('claim_referral', { p_code: ref.code }) as any);
    if (!error && typeof data === 'boolean') s?.removeItem(K_REF); // 적었거나 대상이 아님 → 다시 할 까닭 없음
  } catch { /* 다음 로그인 때 다시 */ }
}

let installed = false;

/** App 에서 한 번 부른다. 돌려준 함수로 정리한다. */
export function installMonthlyEvent(): () => void {
  if (installed || typeof window === 'undefined') return () => {};
  installed = true;
  let timer: ReturnType<typeof setTimeout> | null = null;

  const url = new URL(window.location.href);
  const code = url.searchParams.get('nc');
  if (code !== null) {
    url.searchParams.delete('nc');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  }
  if (code && CODE_RE.test(code) && !fromBlogOrSearch()) {
    store()?.setItem(K_REF, JSON.stringify({ code, at: Date.now() }));
    const path = url.pathname;
    timer = setTimeout(() => {
      timer = null;
      if (document.visibilityState !== 'visible') return;
      const sb = createClient();
      if (!sb) return;
      (sb.rpc('record_share_visit', { p_code: code, p_visitor: visitorToken(), p_path: path }) as any)
        .then(() => {}, () => {});
    }, 10_000);
  }

  const sb = createClient();
  const sub = sb?.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') store()?.removeItem(K_MY);
    if (event === 'SIGNED_IN') {
      store()?.removeItem(K_MY);
      void claimReferralIfAny();
    }
    if (session && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) {
      setTimeout(() => { void getMyShareCode(); }, 0); // 인증 콜백 안에서 바로 부르지 않음(supabase 권고)
    }
  });

  return () => {
    if (timer) clearTimeout(timer);
    sub?.data.subscription.unsubscribe();
    installed = false;
  };
}

export interface EventInfo {
  month: string; min_posts: number; min_comments: number; min_share_visits: number; min_friends: number;
  prize_title: string | null; draw_method: string; participants: number; candidates: number; winner_nickname: string | null;
  vouchers?: number; // 이번 달 1등이 받을 룸 이용권 수(앞달 이월 포함)
}
export interface RankRow {
  rnk: number; nickname: string; temperature: number | null; posts: number; comments: number;
  share_visits: number; friends: number; score: number; qualified: boolean;
}
export interface MyProgress {
  month: string; posts: number; comments: number; share_visits: number; friends: number; score: number;
  min_posts: number; min_comments: number; min_share_visits: number; min_friends: number; qualified: boolean; my_rank: number | null;
}

/** 서버를 못 읽을 때 보여 줄 이달 기준(12월 숫자) — 홈 띠와 상자가 같이 쓴다 */
export const EVENT_RULES_DEFAULT = { min_posts: 5, min_comments: 15, min_share_visits: 10, min_friends: 1 };

/** 한국 시간 기준 이번 달(m) · 마지막 날(last) · 남은 날(left) */
export function kstMonth() {
  const now = new Date(Date.now() + 9 * 3600 * 1000);
  const y = now.getUTCFullYear();
  const m = now.getUTCMonth() + 1;
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { m, last, left: last - now.getUTCDate() };
}

type RpcRes = { data: any; error: any };
const safeRpc = (p: any): Promise<RpcRes> => Promise.resolve(p).then((x: any) => x, () => ({ data: null, error: true }));

// 이번 달 기준 · 순위는 홈 맨 위 띠와 아래 상자가 함께 쓰므로 1분에 한 번만 부른다
const once: Record<string, { t: number; p: Promise<RpcRes> }> = {};
function cachedRpc(name: string, args?: Record<string, unknown>): Promise<RpcRes> {
  const sb = createClient();
  if (!sb) return Promise.resolve({ data: null, error: true });
  const hit = once[name];
  if (hit && Date.now() - hit.t < 60_000) return hit.p;
  const p = safeRpc(sb.rpc(name, args) as any);
  once[name] = { t: Date.now(), p };
  return p;
}
const eventInfoRes = () => cachedRpc('monthly_event_info');
const rankingRes = () => cachedRpc('monthly_ranking', { p_limit: 5 });

export async function getEventInfo(): Promise<EventInfo | null> {
  const r = await eventInfoRes();
  return !r.error && Array.isArray(r.data) ? r.data[0] ?? null : null;
}
/** 지금 점수 1등(없으면 null) — 홈 맨 위 띠 */
export async function getLeader(): Promise<RankRow | null> {
  const r = await rankingRes();
  return !r.error && Array.isArray(r.data) ? r.data[0] ?? null : null;
}

export interface KingRow { month: string; nickname: string }

export async function loadMonthlyEvent(loggedIn: boolean): Promise<{ ok: boolean; info: EventInfo | null; top: RankRow[]; me: MyProgress | null; kings: KingRow[]; myKing: string | null; lucky: KingRow[]; myLucky: string | null }> {
  const sb = createClient();
  if (!sb) return { ok: false, info: null, top: [], me: null, kings: [], myKing: null, lucky: [], myLucky: null };
  const none = Promise.resolve({ data: null, error: null });
  const [i, r, m, k, mk, l, ml] = await Promise.all([
    eventInfoRes(),
    rankingRes(),
    loggedIn ? safeRpc(sb.rpc('my_monthly_progress') as any) : none,
    safeRpc(sb.rpc('monthly_kings', { p_limit: 6 }) as any),     // 놀쿨왕 명예의 전당
    loggedIn ? safeRpc(sb.rpc('my_king_months') as any) : none,  // 내가 놀쿨왕이 된 달 → 자랑하기
    safeRpc(sb.rpc('monthly_lucky', { p_limit: 6 }) as any),     // 1등이 없던 달의 양주 당첨
    loggedIn ? safeRpc(sb.rpc('my_lucky_months') as any) : none, // 내가 양주에 당첨된 달 → 자랑하기
  ]);
  const info: EventInfo | null = !i.error && Array.isArray(i.data) ? i.data[0] ?? null : null;
  const first = (x: RpcRes) => (Array.isArray(x.data) && x.data[0]?.month ? String(x.data[0].month) : null);
  return {
    ok: !i.error && !r.error && info !== null,
    info,
    top: Array.isArray(r.data) ? r.data : [],
    me: Array.isArray(m.data) ? m.data[0] ?? null : null,
    kings: Array.isArray(k.data) ? k.data : [],
    myKing: first(mk),
    lucky: Array.isArray(l.data) ? l.data : [],
    myLucky: first(ml),
  };
}
