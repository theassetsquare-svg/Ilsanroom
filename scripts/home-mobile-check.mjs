#!/usr/bin/env node
/**
 * [휴대폰 홈 점검 · 대표님 2026-12-06 08:25 「휴대폰 모바일이 중요 … 확인은 무조건」 · 09:18 「한 달 동안 한 것 … 자동화」]
 * 날마다 nolcool.com 홈을 휴대폰 크기(390×844)로 열어, 오늘 손으로 확인한 것을 그대로 다시 본다(읽기 전용 · 사이트 쓰기 0).
 *  1. 놀쿨왕 띠가 맨 위에 있다 · 「글 쓰고 놀쿨왕 도전하기」 단추 · D-day 글자가 바탕과 또렷이 구분된다(대비 4.5:1 이상 — WCAG)
 *  2. 「시크릿 모드」 글자가 홈에 없다(08:42 「쓸모 없는 거는 제거」)
 *  3. 홈 길이가 휴대폰 화면 24장 이하다(12-06 정리 뒤 20장 — 다시 길어지면 알림)
 *  4. 「YYYY-MM-DD 기준」 날짜가 45일보다 오래되지 않았다(11-29 「날짜는 그날그날 데이터로」 · 멈춘 자동화 찾기)
 *  5. 홈에서 자바스크립트 오류 0
 *  6. /my/prize(내 당첨권)는 검색 제외(noindex)
 * 결과: 런 로그에 [HOME_CHECK_JSON] 한 줄. 측정만 한다: 걸린 것이 있어도 종료 코드 0(clarity-daily-watch 의 한 단계).
 * 메일(대표님 12-06 10:2x 「메일로만 알려줘」): 「새로 걸린」 줄이 있을 때만 [놀쿨] 메일 1통 — 어제도 걸렸던 줄은 다시 보내지 않는다.
 *   어제 결과 = HC_STATE 파일(워크플로가 actions/cache 로 이어 줌) · 받는 곳 = NOTIFY_TO(깃허브 비밀값) · RESEND_API_KEY 가 없으면 메일 0.
 */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.SITE || 'https://nolcool.com';
const CHROME = process.env.CHROME_PATH;
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';
const MAX_SCREENS = 24;
const MAX_DATE_AGE_DAYS = 45;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const results = [];
const check = (name, ok, detail) => { results.push({ name, ok, detail }); console.log(`${ok ? '✅' : '❌'} ${name} — ${detail}`); };

const browser = await puppeteer.launch({ executablePath: CHROME, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
try {
  const page = await browser.newPage();
  await page.setUserAgent(UA);
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const jsErrors = [];
  page.on('pageerror', (e) => jsErrors.push(String(e.message || e).slice(0, 160)));
  await page.goto(`${BASE}/?_cb=${Date.now()}`, { waitUntil: 'networkidle2', timeout: 90000 });
  await sleep(4000);

  const top = await page.evaluate(() => {
    // 색 글자(oklch 등 · Tailwind v4)는 캔버스에 한 점 찍어 sRGB 로 바꿔 잰다 — WCAG 상대 휘도 공식
    const cv = document.createElement('canvas'); cv.width = cv.height = 1;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    const rgba = (c) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); return [...cx.getImageData(0, 0, 1, 1).data]; };
    const lum = ([r, g, b]) => [r, g, b].map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; })
      .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
    const bgOf = (el) => { for (let a = el; a; a = a.parentElement) { const c = rgba(getComputedStyle(a).backgroundColor); if (c[3] >= 128) return c; } return [255, 255, 255, 255]; };
    const ratio = (el) => { const a = lum(rgba(getComputedStyle(el).color)), b = lum(bgOf(el)); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
    const st = document.querySelector('[data-nc-event="nolcool-king-strip"]');
    const cta = st && [...st.querySelectorAll('a')].find((a) => /글 쓰고/.test(a.textContent || ''));
    const pill = st && [...st.querySelectorAll('span')].find((s) => /D-/.test(s.textContent || ''));
    return {
      strip: !!st,
      stripTop: st ? Math.round(st.getBoundingClientRect().top) : -1,
      ctaRatio: cta ? Math.round(ratio(cta) * 10) / 10 : 0,
      pillRatio: pill ? Math.round(ratio(pill) * 10) / 10 : 0,
    };
  });
  check('놀쿨왕 띠가 첫 화면에 있다', top.strip && top.stripTop >= 0 && top.stripTop < 844, `띠 위치 y=${top.stripTop}`);
  check('「글 쓰고 놀쿨왕 도전하기」 단추 글자 대비 4.5 이상', top.ctaRatio >= 4.5, `대비 ${top.ctaRatio}:1`);
  check('D-day 글자 대비 4.5 이상', top.pillRatio >= 4.5, `대비 ${top.pillRatio}:1`);

  for (let i = 0; i < 70; i++) { await page.mouse.wheel({ deltaY: 900 }); await sleep(150); }
  await sleep(1500);
  const full = await page.evaluate(() => ({ docH: document.documentElement.scrollHeight, text: document.body.innerText }));
  check('홈에 「시크릿 모드」 글자 없음', !/시크릿\s*모드/.test(full.text), /시크릿\s*모드/.test(full.text) ? '있음' : '없음');
  const screens = Math.round((full.docH / 844) * 10) / 10;
  check(`홈 길이 휴대폰 화면 ${MAX_SCREENS}장 이하`, screens <= MAX_SCREENS, `${screens}장 (${full.docH}px)`);
  const now = Date.now();
  const stale = [...full.text.matchAll(/(20\d{2})-(\d{2})-(\d{2})\s*기준/g)]
    .map((m) => ({ s: m[0], age: Math.floor((now - Date.parse(`${m[1]}-${m[2]}-${m[3]}T00:00:00+09:00`)) / 86400000) }))
    .filter((x) => x.age > MAX_DATE_AGE_DAYS);
  check(`「기준」 날짜가 ${MAX_DATE_AGE_DAYS}일보다 오래되지 않음`, stale.length === 0, stale.length ? stale.map((x) => `${x.s}(${x.age}일 전)`).join(' · ') : '오래된 날짜 0');
  check('홈 자바스크립트 오류 0', jsErrors.length === 0, jsErrors.length ? jsErrors.slice(0, 3).join(' | ') : '0');

  await page.goto(`${BASE}/my/prize?_cb=${Date.now()}`, { waitUntil: 'networkidle2', timeout: 90000 });
  await sleep(2500);
  const robots = await page.evaluate(() => document.querySelector('meta[name="robots"]')?.getAttribute('content') || '');
  check('/my/prize 검색 제외(noindex)', /noindex/.test(robots), robots || '없음');
} finally {
  await browser.close();
}

const failed = results.filter((r) => !r.ok);
const ts = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 16).replace('T', ' ');

// 새로 걸린 줄 = 지금 걸렸는데 어제 결과에서는 걸리지 않았던 줄(어제 결과가 없으면 지금 걸린 줄 전부)
const statePath = process.env.HC_STATE || '';
let prevFailed = new Set();
if (statePath && fs.existsSync(statePath)) {
  try { prevFailed = new Set(JSON.parse(fs.readFileSync(statePath, 'utf8')).failedNames || []); } catch { /* 깨진 파일 = 어제 결과 없음 */ }
}
const newFails = failed.filter((r) => !prevFailed.has(r.name));
if (statePath) {
  fs.mkdirSync(path.dirname(statePath), { recursive: true });
  fs.writeFileSync(statePath, JSON.stringify({ ts, failedNames: failed.map((r) => r.name) }));
}
console.log(`[HOME_CHECK_JSON] ${JSON.stringify({ ts, site: BASE, failed: failed.length, newFailed: newFails.length, results })}`);
console.log(failed.length ? `❌ ${failed.length}개 걸림 (새로 걸림 ${newFails.length})` : '✅ 전부 통과');

if (newFails.length && process.env.RESEND_API_KEY && process.env.NOTIFY_TO) {
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  const subject = `[놀쿨] 📱 휴대폰 홈 점검 — 새로 걸림 ${newFails.length}`;
  const html = `<div style="font-family:sans-serif;font-size:16px;line-height:1.7">
<p>배선욱대표님, 휴대폰 크기(390×844)로 놀쿨 홈을 열어 보니 새로 걸린 것이 있어요. (${esc(ts)} 한국 시각)</p>
<ul>${newFails.map((r) => `<li><b>${esc(r.name)}</b> — ${esc(r.detail)}</li>`).join('')}</ul>
<p>고치려면 claude.ai 채팅에 <b>「고쳐」</b> 한마디만 보내 주세요.</p>
<p style="font-size:13px;color:#555">어제도 걸렸던 것은 다시 보내지 않아요. 전부 통과하면 메일은 오지 않아요.</p></div>`;
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: '놀쿨 알림 <onboarding@resend.dev>', to: [process.env.NOTIFY_TO], subject, html }),
    });
    console.log(`📧 새로 걸림 메일 HTTP ${r.status}`);
  } catch (e) {
    console.log(`📧 메일 못 보냄 — ${String(e.message || e).slice(0, 120)}`);
  }
}
