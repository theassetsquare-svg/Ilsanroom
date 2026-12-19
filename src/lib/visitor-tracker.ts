/**
 * 방문자 행동 추적 — 자체 시스템
 * 페이지뷰·스크롤깊이·체류시간·이탈·전환을 Supabase page_events에 기록.
 * 외부 SaaS 불필요. UTM/유입채널/디바이스/유저ID까지 자동 수집.
 */
import { createClient } from './supabase';
import { scrubPii, scrubUrl } from './pii-scrub';

type EventType =
  | 'view' | 'scroll_25' | 'scroll_50' | 'scroll_75' | 'scroll_100'
  | 'time_10s' | 'time_30s' | 'time_60s' | 'time_180s' | 'exit'
  | 'signup' | 'login' | 'share_click' | 'post_create' | 'invite_open'
  | 'search' | 'search_no_result' | 'phone_click' | 'cafe_click'
  // [놀쿨11-4] 10쪽 루프 측정 — scroll_90(세로 90%) · next_click(다음에 볼 곳 어느 모듈) · compare_open(비교 2곳↑) · search_use(홈 검색창)
  | 'scroll_90' | 'next_click' | 'compare_open' | 'search_use'
  // [놀쿨11-5] 회원 루프 — signup_start(가입 버튼) · signup(=GA4 sign_up · 가입 완료) · save(찜) · vote(주간 투표) · notify_optin(알림 켬) · share_click(=GA4 share)
  | 'signup_start' | 'save' | 'vote' | 'notify_optin'
  // [12-11 구글애즈 전환] kakao_copy = 사장님 문의 카톡 아이디(besta12) 복사
  | 'kakao_copy'
  // [상위89-1 · 2026-12-13] inquiry_click = 가게 쪽의 「입점 문의」 한 줄을 누름(from: venue_top · venue_bottom) — 문의 띠까지 내려간 사람 수(그 뒤 복사는 kakao_copy)
  | 'inquiry_click';

/* ── GA4(gtag) 전달 대상 이벤트 → GA4 권장 이벤트명 매핑 ──
 * 의미 있는 행동만 GA4로도 보냄(스크롤/체류/뷰는 GA4 향상측정이 이미 수집).
 * search_no_result = "검색했는데 없어서 못 찾음" = 만들어야 할 페이지 1순위 신호. */
const GA4_EVENT_NAME: Partial<Record<EventType, string>> = {
  signup: 'sign_up', login: 'login', share_click: 'share',
  post_create: 'post_create', invite_open: 'invite_open',
  search: 'search', search_no_result: 'search_no_result',
  phone_click: 'phone_click', cafe_click: 'cafe_click',
  // [놀쿨11-4] 페이지당 1회(scroll_90) · 클릭마다(next_click·compare_open·search_use) — 전부 send() 게이트(봇·관리자·내부 제외) 뒤에서만
  scroll_90: 'scroll_90', next_click: 'next_click', compare_open: 'compare_open', search_use: 'search_use',
  // [놀쿨11-5] 가입 시작·찜·투표·알림 동의 — 전부 send() 게이트 뒤
  signup_start: 'signup_start', save: 'save', vote: 'vote', notify_optin: 'notify_optin',
  kakao_copy: 'kakao_copy',
  inquiry_click: 'inquiry_click',
};

/* ── 구글애즈 전환 — [12-11 대표님 「작업해」] ──
 * 공식: support.google.com/google-ads/answer/6331304 (클릭 전환) · 7548399 (이미 있는 Google 태그에 config 한 줄).
 * 진짜 방문자(send() 게이트: 봇·관리자·내부 제외)의 전화 단추 클릭 · 카톡 아이디 복사만 전환으로 보낸다(가짜 0).
 * 번호 · 아이디 값은 싣지 않는다(PII 0). */
const GADS_CONVERSION: Partial<Record<EventType, string>> = {
  phone_click: 'AW-18616727614/xX_PCJD57skdEL7wkq1F',
  kakao_copy: 'AW-18616727614/3N7qCJP57skdEL7wkq1F',
};

/* ── page_path 정규화 — /clubs 와 /clubs/ 를 한 형태로 통합 ──
 * canonical·sitemap·prerender 는 항상 뒤 슬래시(/clubs/). 그런데 SPA 내부이동(SafeLink)·
 * location.pathname 은 슬래시 없음(/clubs). 직접/구글 유입은 /clubs/, 내부이동은 /clubs →
 * GA·page_events 에 같은 페이지가 2개 path 로 쪼개져 이탈·체류가 반토막. (수치 조작 아님: 동일 URL 병합)
 * canonical 형태(뒤 슬래시)로 통일 → 측정 신뢰 회복. */
function normalizePath(p: string): string {
  if (!p) return '/';
  const clean = p.split('?')[0].split('#')[0];
  if (clean === '/') return '/';
  return clean.endsWith('/') ? clean : `${clean}/`;
}

function forwardToGa4(eventType: EventType, meta?: Record<string, any>) {
  const gtag = (window as any).gtag;
  if (typeof gtag !== 'function') return;
  const pagePath = currentPath || normalizePath(window.location.pathname);
  // ★page_view는 send()의 봇·내부·관리자 게이트를 통과한 '진짜 방문자'에서만 발송.
  // index.html config는 send_page_view:false → 자동 발송 없음 → 감사봇/링크미리보기 오염 0.
  // ★모든 gtag 페이로드는 scrubPii() 단일 관문 통과 — 이메일/전화/URL 쿼리 PII가 GA4로 안 새게.
  //   (page_location=window.location.href 의 쿼리스트링이 PII 1순위 누출원이라 반드시 정화)
  if (eventType === 'view') {
    gtag('event', 'page_view', scrubPii({
      page_path: pagePath,
      page_title: typeof document !== 'undefined' ? document.title : undefined,
      page_location: window.location.href,
    }));
    return;
  }
  // ★끝까지읽기(scroll_100) — page_view와 ★동일한 send() 게이트(봇·관리자·내부 제외)를 통과한
  // 진짜 방문자가 페이지 끝(≥99%)까지 읽었을 때만, 페이지당 1회 발송. page_path를 명시해
  // 옵티마이저가 분자(끝까지읽기)·분모(page_view)를 ★같은 기준(게이트 통과 방문자)으로 나누게 한다
  // → scrollRate 100% 초과가 구조적으로 불가능(scroll_100 ≤ page_view). 향상측정 'scroll'(90%·게이트
  // 없음=봇 포함)은 더 이상 사용하지 않는다. 수치 조작 아님: 가짜 이벤트 주입 0, 진짜 방문자 1회만.
  if (eventType === 'scroll_100') {
    gtag('event', 'scroll_100', scrubPii({ page_path: pagePath, page_location: window.location.href }));
    return;
  }
  const name = GA4_EVENT_NAME[eventType];
  if (!name) return;
  gtag('event', name, scrubPii({ ...(meta || {}) }));
  const sendTo = GADS_CONVERSION[eventType];
  if (sendTo) gtag('event', 'conversion', scrubPii({ send_to: sendTo }));
}

type SourceType = 'google' | 'naver' | 'kakao' | 'daum' | 'bing' | 'twitter' | 'facebook' | 'instagram' | 'youtube' | 'direct' | 'internal' | 'other';
type DeviceType = 'mobile' | 'tablet' | 'desktop';

const SESSION_KEY = 'nc_session_id';
const ATTR_KEY = 'nc_session_attr'; // UTM/source 한 세션 동안 유지

/* ── 관리자/봇/개발 트래픽 제외 — "진짜 방문자"만 기록 ── */
const ADMIN_EMAILS = ['qotjsdnr123@naver.com', 'baesunwook513@gmail.com', 'theassetsquare@gmail.com'];
const BOT_UA_RE = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegram|googlebot|yeti|gptbot|claude|chatgpt|perplexity|headlesschrome|phantomjs|puppeteer|playwright|lighthouse|pagespeed/i;

function isBot(ua: string): boolean {
  if (BOT_UA_RE.test(ua)) return true;
  // 시즌161 — navigator.webdriver === true 인 자동화 트래픽 차단
  // 8개 audit 스크립트(browser-audit/perf-audit/prefetch-404/dup-card/mobile-fixed-overlap/lighthouse/season40/measure-pagespeed)가
  // 진짜 Chrome/Safari UA를 써서 BOT_UA_RE를 우회 → newPage()마다 fresh sessionStorage → 1세션=1path=Bounce 100%
  if (typeof navigator !== 'undefined' && (navigator as any).webdriver === true) return true;
  return false;
}

function isInternalHost(): boolean {
  if (typeof window === 'undefined') return true;
  const h = window.location.hostname;
  return h === 'localhost' || h === '127.0.0.1' || h.endsWith('.pages.dev') || h.startsWith('192.168.') || h.startsWith('10.');
}

let trackingDisabled = false; // 관리자 로그인 시 true

const sessionId = ((): string => {
  if (typeof window === 'undefined') return 'ssr';
  let id = sessionStorage.getItem(SESSION_KEY);
  if (!id) {
    id = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem(SESSION_KEY, id);
  }
  return id;
})();

/* ── 디바이스 타입 (UA 기반) ── */
function detectDevice(ua: string): DeviceType {
  const s = ua.toLowerCase();
  if (/ipad|tablet|kindle|silk|playbook/.test(s)) return 'tablet';
  if (/mobile|android|iphone|ipod|blackberry|opera mini|iemobile/.test(s)) return 'mobile';
  return 'desktop';
}

/* ── 유입 채널 카테고리 (referrer 호스트 기반) ── */
function detectSource(referrer: string): SourceType {
  if (!referrer) return 'direct';
  try {
    const host = new URL(referrer).hostname.toLowerCase();
    if (host.includes('nolcool')) return 'internal';
    if (host.includes('google')) return 'google';
    if (host.includes('naver')) return 'naver';
    if (host.includes('kakao') || host.includes('daum.net')) return 'kakao';
    if (host.includes('daum')) return 'daum';
    if (host.includes('bing')) return 'bing';
    if (host.includes('twitter') || host.includes('x.com') || host.includes('t.co')) return 'twitter';
    if (host.includes('facebook') || host.includes('fb.com')) return 'facebook';
    if (host.includes('instagram')) return 'instagram';
    if (host.includes('youtube') || host.includes('youtu.be')) return 'youtube';
    return 'other';
  } catch {
    return 'other';
  }
}

/* ── 세션 진입 시 1회만 캡처 (UTM + 첫 referrer + 첫 source) ── */
type SessionAttr = {
  source_type: SourceType;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  utm_term: string | null;
  device_type: DeviceType;
  landing_path: string;
  first_referrer: string;
};

function loadOrInitAttr(): SessionAttr {
  if (typeof window === 'undefined') {
    return {
      source_type: 'direct', utm_source: null, utm_medium: null, utm_campaign: null,
      utm_content: null, utm_term: null, device_type: 'desktop', landing_path: '/', first_referrer: '',
    };
  }
  try {
    const cached = sessionStorage.getItem(ATTR_KEY);
    if (cached) return JSON.parse(cached);
  } catch {}

  const params = new URLSearchParams(window.location.search);
  const referrer = document.referrer || '';
  const ua = navigator.userAgent || '';
  // UTM 우선, 없으면 referrer로 추정
  const utmSource = params.get('utm_source');
  const sourceType: SourceType = utmSource
    ? (detectSource(`https://${utmSource}.com`) === 'other' ? 'other' : detectSource(`https://${utmSource}.com`))
    : detectSource(referrer);

  const attr: SessionAttr = {
    source_type: sourceType,
    utm_source: utmSource,
    utm_medium: params.get('utm_medium'),
    utm_campaign: params.get('utm_campaign'),
    utm_content: params.get('utm_content'),
    utm_term: params.get('utm_term'),
    device_type: detectDevice(ua),
    landing_path: window.location.pathname,
    first_referrer: referrer,
  };
  try { sessionStorage.setItem(ATTR_KEY, JSON.stringify(attr)); } catch {}
  return attr;
}

const attr = loadOrInitAttr();

/* ── 유입 UTM 읽기(/cafe 단추 등 전환 이벤트용) ──
 * 현재 주소의 utm_* 이 있으면 그것(위성·유튜브·광고 → /cafe 직행), 없으면 세션 진입 시 잡아둔 값
 * (홈으로 들어와 /cafe 로 이동한 경우). 없는 키는 아예 넣지 않아 GA4 파라미터가 비지 않게 한다. */
export function getIncomingUtm(): { utm_source?: string; utm_medium?: string; utm_campaign?: string } {
  const out: { utm_source?: string; utm_medium?: string; utm_campaign?: string } = {};
  if (typeof window === 'undefined') return out;
  const params = new URLSearchParams(window.location.search);
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign'] as const) {
    const v = params.get(k) || attr[k];
    if (v) out[k] = v.slice(0, 100);
  }
  return out;
}

let currentPath = '';
let pageEnterTime = 0;
let firedEvents = new Set<EventType>();
let timers: number[] = [];
let currentUserId: string | null = null;

export function setTrackerUser(userId: string | null, email?: string | null) {
  currentUserId = userId;
  // 관리자 이메일이면 추적 비활성화 — 진짜 방문자 데이터만 남음
  if (email && ADMIN_EMAILS.includes(email)) {
    trackingDisabled = true;
    try { localStorage.setItem('nc_admin_skip', '1'); } catch {}
    // [상위89-1] 이 방문의 남은 자동 이벤트(향상측정 스크롤 · 주소 바뀜)도 GA4 「Internal Traffic」 필터가 걸러 내게 —
    //   다음 방문부터는 index.html 이 config 앞에서 같은 표시를 건다.
    try { (window as any).gtag?.('set', { traffic_type: 'internal' }); } catch {}
  }
}

const DB_SKIP_EVENTS = new Set<string>(['scroll_25', 'scroll_75', 'scroll_90', 'time_10s', 'time_30s', 'time_60s', 'time_180s']);

function send(eventType: EventType, opts?: { dwellMs?: number; meta?: Record<string, any>; once?: boolean }) {
  if (typeof window === 'undefined') return;
  // 관리자/봇/개발 트래픽 차단 — 진짜 방문자 데이터만 남김
  if (trackingDisabled) return;
  try { if (localStorage.getItem('nc_admin_skip') === '1') { trackingDisabled = true; return; } } catch {}
  if (isInternalHost()) return;
  if (isBot(navigator.userAgent || '')) return;
  const once = opts?.once !== false; // default = once per page
  if (once && firedEvents.has(eventType)) return;
  if (once) firedEvents.add(eventType);

  // GA4(gtag)에도 의미 이벤트 전달 — 관리자/봇/내부 제외 후라 깨끗한 방문자 데이터만 쌓임
  forwardToGa4(eventType, opts?.meta);

  const payload: Record<string, any> = {
    session_id: sessionId,
    user_id: currentUserId,
    path: currentPath || normalizePath(window.location.pathname),
    event_type: eventType,
    dwell_ms: opts?.dwellMs ?? null,
    referrer: document.referrer || null,
    viewport_w: window.innerWidth,
    viewport_h: window.innerHeight,
    user_agent: navigator.userAgent.slice(0, 200),
    source_type: attr.source_type,
    utm_source: attr.utm_source,
    utm_medium: attr.utm_medium,
    utm_campaign: attr.utm_campaign,
    device_type: attr.device_type,
    meta: opts?.meta ?? null,
  };
  // 2026-12-20 — 슈퍼베이스 「Disk IO 예산」 경고(12-19 다시 옴) 대응.
  // DB_SKIP_EVENTS 7개는 GA4 에는 그대로 보내고, 데이터베이스에는 쓰지 않는다.
  // 데이터베이스를 읽는 곳(방문 분석 · 체류시간 감시 · 바닥 쪽 진단 · 노스스타 점검)은
  // view · exit · scroll_50 · scroll_100 · share_click · signup 등만 쓰고 이 7개는 읽지 않는다.
  if (DB_SKIP_EVENTS.has(eventType)) return;
  const supabase = createClient();
  if (!supabase) return;
  supabase.from('page_events').insert(payload).then(() => {}, () => {});
}

/* ── 외부 트리거용 — 가입/공유/포스트 등 전환 이벤트 ── */
export function trackEvent(eventType: EventType, meta?: Record<string, any>) {
  send(eventType, { meta, once: false });
}

/* ── 카톡 아이디 복사 전환 — 복사 단추(KakaoIdCopy)와 손으로 긁어 복사가 한 곳을 거친다 ──
 *  [상위89-1 · 2026-12-13] 복사 단추는 navigator.clipboard.writeText 를 써서 문서의 copy 이벤트가 나지 않는다
 *  → 단추를 눌러 복사한 문의가 0번으로 세였다. 단추가 trackKakaoCopy() 를 직접 부른다.
 *  옛 브라우저 길(execCommand)은 copy 이벤트도 함께 나므로 2초 안의 겹침은 한 번으로 센다. 아이디 값은 싣지 않는다. */
let lastKakaoCopyAt = 0;
function sendKakaoCopy() {
  const now = Date.now();
  if (now - lastKakaoCopyAt < 2000) return;
  lastKakaoCopyAt = now;
  send('kakao_copy', { meta: { page: currentPath || normalizePath(window.location.pathname) }, once: false });
}
export function trackKakaoCopy() {
  if (typeof window === 'undefined') return;
  sendKakaoCopy();
}

function onScroll() {
  const h = document.documentElement;
  const scrolled = (h.scrollTop + window.innerHeight) / h.scrollHeight;
  if (scrolled >= 0.25) send('scroll_25');
  if (scrolled >= 0.50) send('scroll_50');
  if (scrolled >= 0.75) send('scroll_75');
  if (scrolled >= 0.90) send('scroll_90'); // [놀쿨11-4] GA4 향상측정 scroll(90%) 과 같은 문턱 · 게이트 통과 방문자만 · 페이지당 1회
  // [12-11] 끝까지읽기 = 본문 끝(data-read-end 표시)이 화면에 들어왔을 때도 — 본문 뒤 추천·바닥글까지
  //   99% 내려가야만 세던 탓에 80~170초 읽은 쪽도 0~7%로 나왔다. 표시가 없는 쪽은 예전처럼 99%.
  //   send() 게이트(봇·관리자·내부 제외)·페이지당 1회는 그대로.
  if (scrolled >= 0.99 || reachedReadEnd()) send('scroll_100');
}

function reachedReadEnd(): boolean {
  const end = document.querySelector('[data-read-end]');
  return !!end && end.getBoundingClientRect().top <= window.innerHeight;
}

function onExit() {
  if (!currentPath) return;
  const dwell = Date.now() - pageEnterTime;
  send('exit', { dwellMs: dwell, once: false });
}

export function trackPageView(path: string) {
  if (typeof window === 'undefined') return;
  const norm = normalizePath(path);
  if (currentPath && currentPath !== norm) {
    const dwell = Date.now() - pageEnterTime;
    send('exit', { dwellMs: dwell, once: false });
  }
  currentPath = norm;
  // ★PII 전역 덮어쓰기 — GA4 향상측정 자동 이벤트(scroll/click 등)는 scrubPii를 안 거치고
  //   document.location 을 page_location(dl)으로 보낸다. SPA 라우트 변경마다 gtag('set')으로
  //   ★정화된 page_location 을 전역 설정 → 이후 자동 이벤트도 현재 페이지의 PII 없는 URL을 쓴다.
  //   (게이트 무관: 자동 이벤트는 모든 방문자에서 발생 → 정화는 무조건 적용)
  const _gtag = (window as any).gtag;
  if (typeof _gtag === 'function') _gtag('set', { page_location: scrubUrl(window.location.href) });
  pageEnterTime = Date.now();
  firedEvents = new Set();
  timers.forEach(t => clearTimeout(t));
  timers = [];

  send('view');

  timers.push(window.setTimeout(() => send('time_10s', { dwellMs: 10_000 }), 10_000));
  timers.push(window.setTimeout(() => send('time_30s', { dwellMs: 30_000 }), 30_000));
  timers.push(window.setTimeout(() => send('time_60s', { dwellMs: 60_000 }), 60_000));
  timers.push(window.setTimeout(() => send('time_180s', { dwellMs: 180_000 }), 180_000));
}

let installed = false;
export function installVisitorTracker() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('beforeunload', onExit);
  window.addEventListener('pagehide', onExit);
  // ── 전화 클릭 전환 — 모든 tel: 링크 공통 (번호 자체는 페이로드에 안 실음: PII 0)
  document.addEventListener('click', (e) => {
    const t = e.target as Element | null;
    if (t?.closest?.('a[href^="tel:"]')) {
      send('phone_click', { meta: { page: currentPath || normalizePath(window.location.pathname) }, once: false });
    }
  }, true);
  // ── 카톡 아이디 복사 전환 — 바닥글 · 글 속 「카톡 besta12」를 손으로 긁어 복사한 경우(복사한 글자는 싣지 않음)
  document.addEventListener('copy', () => {
    const sel = String(window.getSelection?.() || '');
    if (sel.includes('besta12')) sendKakaoCopy();
  }, true);
}
