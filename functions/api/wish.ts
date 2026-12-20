/**
 * 바라는 점 · 불편한 점 접수 (2026-12-13)
 * 대표님 2026-12-13 03:49: 「사람들이 사이트에 와서 원하는거 불편한거등등 사람들 의견을 받을수 있게 넣으라고」
 * POST /api/wish
 * Body (JSON): { kind, text, path?, fingerprint, hp?, consent? } — kind 'story'(나이트 사연)는 consent === true 일 때만 받는다
 *
 * 막는 것:
 *   0. Origin 이 우리 주소가 아니면 거절(다른 사이트의 폼 · 단순 봇)
 *   1. Honeypot: hp 가 채워져 있으면 저장 없이 성공처럼 답한다(봇)
 *   2. kind 화이트리스트 · 글 5~1000자
 *   3. 하루 5건 — 기기(fingerprint) · IP 해시 따로 센다
 *   4. 같은 기기가 같은 글을 또 보내면 저장 없이 성공처럼 답한다
 * 저장: site_wishes — service_role 로만 넣는다(손님은 읽기 · 쓰기 모두 불가).
 *   IP 는 그날만 통하는 HMAC 해시로 바꿔 넣는다(원래 IP 저장 0).
 * 메일: 받은 글을 관리자 메일(NOTIFICATION_EMAIL)로 보낸다 — 대표님 2026-12-13 04:57
 *   「사람들이 쓴글을 구글메일로 보내」. 하루 20통까지(넘으면 저장만).
 * 접수 성공 = 저장과 메일 가운데 하나라도 된 것(표가 아직 없거나 DB 가 안 돼도 메일로 글을 살린다).
 *
 * 환경: SUPABASE_URL(선택), SUPABASE_SERVICE_KEY(필수), RESEND_API_KEY · NOTIFICATION_EMAIL(메일용)
 */

interface Env {
  SUPABASE_URL?: string;
  SUPABASE_SERVICE_KEY: string;
  RESEND_API_KEY?: string;
  NOTIFICATION_EMAIL?: string;
}

const DEFAULT_URL = 'https://rkqnblbajhnehmxfnvri.supabase.co';
const KIND_LABEL: Record<string, string> = {
  inconvenient: '불편했어요',
  want: '이런 게 있으면 좋겠어요',
  wrong_info: '정보가 틀려요',
  other: '그 밖',
  story: '나이트 사연',
};
// 나이트 사연(2026-12-20): 표(site_wishes)의 kind 칸은 넷만 받으므로 'other' 로 넣고 글 앞에 표를 붙인다(표 고침 0).
const STORY_TAG = '[사연 · 이야기로 써도 됨] ';
const STORY_MAX = 950;
const DAILY_LIMIT = 5;
const MAIL_DAILY_CAP = 20; // 하루 메일 한도 — 메일함과 다른 알림 메일(같은 Resend 한도)을 지킨다
const mem = { day: '', n: 0 }; // DB 로 못 셀 때만 쓰는 임시 셈

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

// DB 가 느리거나 멈춰도(디스크 IO 한도 등) 손님 화면이 1분씩 「보내는 중…」에 걸리지 않게,
// 그리고 6)의 메일이 꼭 나가게 — DB 한 번 묻기는 4초, 메일 보내기는 8초까지만 기다린다.
const SB_TIMEOUT_MS = 4000;
const MAIL_TIMEOUT_MS = 8000;

function sb(url: string, key: string, path: string, init: RequestInit = {}) {
  return fetch(`${url}/rest/v1${path}`, {
    signal: AbortSignal.timeout(SB_TIMEOUT_MS),
    ...init,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      'content-type': 'application/json',
      ...((init.headers as Record<string, string>) || {}),
    },
  });
}

// 그날(UTC)만 통하는 해시 — 하루 횟수를 세는 데만 쓴다. 열쇠 없이는 IP 로 되돌릴 수 없다.
async function dayHash(secret: string, ip: string) {
  const enc = new TextEncoder();
  const k = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', k, enc.encode(`${new Date().toISOString().slice(0, 10)}|${ip}`));
  return Array.from(new Uint8Array(sig).slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
}

const esc = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

// 받은 글을 관리자 메일로 보낸다(보냈으면 true). IP · 기기 이름은 메일에 넣지 않는다.
async function mailWish(env: Env, url: string, key: string, since: string, kind: string, text: string, pagePath: string | null) {
  if (!env.RESEND_API_KEY || !env.NOTIFICATION_EMAIL) return false;
  const cnt = await sb(url, key, `/site_wishes?created_at=gte.${since}&select=id&limit=1`, {
    headers: { Prefer: 'count=exact' },
  }).catch(() => null);
  const today = Number((cnt?.headers.get('content-range') || '').split('/')[1]);
  if (Number.isNaN(today)) {
    // 표가 아직 없어 DB 로 못 셀 때 — 이 일꾼(isolate) 안에서만 세는 임시 한도(최선 노력)
    const d = new Date().toISOString().slice(0, 10);
    if (mem.day !== d) {
      mem.day = d;
      mem.n = 0;
    }
    if (++mem.n > MAIL_DAILY_CAP) return false;
  } else if (today > MAIL_DAILY_CAP) return false;

  const kst = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(5, 16).replace('T', ' ');
  let shown = pagePath || '';
  try {
    shown = decodeURI(shown);
  } catch {
    /* 깨진 주소는 받은 그대로 보여 준다 */
  }
  const html = [
    '<div style="font-family:sans-serif;font-size:16px;line-height:1.7;color:#111">',
    '<p><b>놀쿨에 손님이 글을 남겼습니다.</b></p>',
    `<p>종류: ${esc(KIND_LABEL[kind])}<br>`,
    kind === 'story' ? '이야기로 써도 됨: 예(손님이 직접 표시함 · 실제 이름 · 얼굴은 쓰지 않기로 안내함)<br>' : '',
    pagePath ? `쓴 쪽: <a href="https://nolcool.com${esc(pagePath)}">${esc(shown)}</a><br>` : '',
    `받은 때: ${kst} (한국 시각)</p>`,
    `<p style="white-space:pre-wrap;border-left:4px solid #7C3AED;padding:8px 12px;background:#F5F3FF">${esc(text)}</p>`,
    today === MAIL_DAILY_CAP ? `<p>오늘 ${MAIL_DAILY_CAP}번째 글입니다. 이 뒤에 오는 글은 오늘은 메일 없이 저장만 합니다.</p>` : '',
    '<p style="color:#666;font-size:14px">모든 쪽 아래 「바라는 점 · 불편한 점」 칸에서 온 글입니다. 이름 · 연락처는 받지 않습니다.</p>',
    '</div>',
  ].join('');
  const res = await fetch('https://api.resend.com/emails', {
    signal: AbortSignal.timeout(MAIL_TIMEOUT_MS),
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.RESEND_API_KEY}` },
    body: JSON.stringify({
      from: '놀쿨 <onboarding@resend.dev>',
      to: [env.NOTIFICATION_EMAIL],
      subject: kind === 'story' ? `[놀쿨] 손님 사연 — 나이트 사연 · ${kst}` : `[놀쿨] 손님 글 — ${KIND_LABEL[kind]} · ${kst}`,
      html,
    }),
  });
  if (!res.ok) console.error('wish mail failed:', res.status);
  return res.ok;
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const url = context.env.SUPABASE_URL || DEFAULT_URL;
  const key = context.env.SUPABASE_SERVICE_KEY;
  if (!key) return json({ error: '지금은 보낼 수 없어요. 잠시 후 다시 해 주세요.' }, 503);

  // 우리 쪽 화면에서 JSON 으로 보낸 것만 받는다 — 다른 사이트의 폼 · 단순 봇이 대신 보내는 것을 막는다
  const origin = context.request.headers.get('Origin') || '';
  if (!origin || !origin.endsWith('//' + new URL(context.request.url).host)) {
    return json({ error: '잘못된 요청 형식' }, 403);
  }
  if (!(context.request.headers.get('content-type') || '').includes('application/json')) {
    return json({ error: '잘못된 요청 형식' }, 400);
  }
  let body: any;
  try {
    body = await context.request.json();
  } catch {
    return json({ error: '잘못된 요청 형식' }, 400);
  }

  // 1) Honeypot
  if (String(body?.hp || '').length > 0) return json({ ok: true });

  // 2) 기본 검증
  const kind = String(body?.kind || '').trim();
  const text = String(body?.text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const rawPath = String(body?.path || '').trim().slice(0, 300);
  const pagePath = rawPath.startsWith('/') ? rawPath : null;
  const fingerprint = String(body?.fingerprint || '').trim().slice(0, 200);

  if (!Object.hasOwn(KIND_LABEL, kind)) return json({ error: '종류를 하나 골라 주세요.' }, 400);
  const len = Array.from(text).length;
  if (len < 5) return json({ error: '다섯 글자 이상 적어 주세요.' }, 400);
  if (len > 1000) return json({ error: '1,000자 안으로 적어 주세요.' }, 400);
  if (kind === 'story') {
    if (len > STORY_MAX) return json({ error: `사연은 ${STORY_MAX}자 안으로 적어 주세요.` }, 400);
    if (body?.consent !== true) return json({ error: '「유튜브 · 놀쿨에 이야기로 써도 됩니다」에 표시해 주세요.' }, 400);
  }
  const dbKind = kind === 'story' ? 'other' : kind;
  const dbBody = kind === 'story' ? STORY_TAG + text : text;
  if (fingerprint.length < 8) return json({ error: '잘못된 요청 형식' }, 400);

  // 3) 하루 5건 + 4) 같은 글
  const ip = context.request.headers.get('CF-Connecting-IP') || '0.0.0.0';
  const ipHash = await dayHash(key, ip);
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const [fpRes, ipRes] = await Promise.all([
    sb(url, key, `/site_wishes?fingerprint=eq.${encodeURIComponent(fingerprint)}&created_at=gte.${since}&select=body&limit=${DAILY_LIMIT}`).catch(() => null),
    sb(url, key, `/site_wishes?ip_hash=eq.${ipHash}&created_at=gte.${since}&select=id&limit=${DAILY_LIMIT}`).catch(() => null),
  ]);
  const tooMany = json({ error: '하루에 다섯 번까지 보낼 수 있어요. 내일 또 적어 주세요.', code: 'rate_limit' }, 429);
  if (fpRes?.ok) {
    const rows = (await fpRes.json().catch(() => [])) as Array<{ body: string }>;
    if (rows.some((r) => r.body === dbBody)) return json({ ok: true });
    if (rows.length >= DAILY_LIMIT) return tooMany;
  }
  if (ipRes?.ok) {
    const rows = (await ipRes.json().catch(() => [])) as unknown[];
    if (rows.length >= DAILY_LIMIT) return tooMany;
  }

  // 5) 저장 — 표가 아직 없거나 DB 가 잠깐 안 돼도 6)의 메일로 글을 살린다
  const ins = await sb(url, key, '/site_wishes', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ kind: dbKind, body: dbBody, page_path: pagePath, fingerprint, ip_hash: ipHash }),
  }).catch(() => null);
  const saved = !!ins?.ok;

  // 6) 메일
  const mailed = await mailWish(context.env, url, key, since, kind, text, pagePath).catch((e) => {
    console.error('wish mail error:', (e as Error)?.message);
    return false;
  });

  if (!saved && !mailed) return json({ error: '보내지 못했어요. 잠시 후 다시 해 주세요.' }, 500);
  return json({ ok: true });
};
