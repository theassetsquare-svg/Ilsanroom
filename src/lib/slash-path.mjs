/**
 * 사이트 안 주소 끝에 `/` 를 붙인다. (2026-12-13)
 *
 * 왜 있나
 *  - 구글에 알려 준 주소(사이트맵 · canonical · 미리 그린 HTML 의 링크)는 전부 끝에 `/` 가 있다.
 *  - 그런데 화면 안 링크(`to="/nights"`)와 구조화 데이터 주소는 `/` 없이 나가서
 *    ① 서버가 한 번 더 돌려보내고(308) — 구글 로봇 요청의 28% 가 이 답이었다(서치콘솔 크롤링 통계 90일)
 *    ② GA4 · 클래리티에서 한 쪽이 `/nights` 와 `/nights/` 두 줄로 갈렸다(GA4 페이지 보고서 28일: 807 과 760).
 *  - 그래서 주소를 내보내는 자리(링크 · 쪽 옮기기 · 구조화 데이터)가 모두 이 파일을 거친다.
 *
 * 붙이지 않는 것
 *  - `/` 하나(홈) · 이미 `/` 로 끝나는 주소
 *  - 파일 주소(마지막 토막이 `.xml` `.txt` `.webp` … 로 끝남) · `/api/` 아래
 *  - 밖 주소(`https:` `mailto:` `tel:` `//host`) · `#…` · `?…` · 상대 경로(`detail` · `../x`)
 *
 * React 쪽은 src/lib/react-router-slash.tsx 가, 미리 그리는 쪽은 scripts/prerender-seo.mjs 가 쓴다.
 * 시험: node scripts/slash-path-test.mjs
 */

const FILE_EXT = /\.(?:xml|txt|json|webmanifest|html?|js|mjs|css|map|webp|png|jpe?g|gif|svg|ico|avif|pdf|mp4|webm|woff2?)$/i;
const SKIP_PREFIX = ['/api/'];

/** 경로만(쿼리 · 해시 없음) — 사이트 안 절대 경로면 끝에 `/` 를 붙여 돌려준다. 그 밖은 받은 그대로. */
export function withSlash(pathname) {
  if (typeof pathname !== 'string' || pathname.length < 2) return pathname;      // '' · '/' · 글자가 아닌 것
  if (pathname[0] !== '/' || pathname[1] === '/') return pathname;               // 상대 경로 · //host
  if (pathname.endsWith('/')) return pathname;
  if (SKIP_PREFIX.some((p) => pathname.startsWith(p))) return pathname;
  if (FILE_EXT.test(pathname)) return pathname;
  return pathname + '/';
}

/** 주소 글자(쿼리 · 해시가 붙어 있어도 됨) — `/search?q=a` → `/search/?q=a`. 사이트 안 절대 경로가 아니면 받은 그대로. */
export function slashHref(href) {
  if (typeof href !== 'string' || href[0] !== '/' || href[1] === '/') return href;
  const cut = href.search(/[?#]/);
  return cut === -1 ? withSlash(href) : withSlash(href.slice(0, cut)) + href.slice(cut);
}

/** react-router 의 `to`(글자 또는 { pathname, search, hash }) — 경로만 다듬고 나머지는 그대로. */
export function slashTo(to) {
  if (typeof to === 'string') return slashHref(to);
  if (to && typeof to === 'object' && typeof to.pathname === 'string') {
    const p = withSlash(to.pathname);
    return p === to.pathname ? to : { ...to, pathname: p };
  }
  return to;
}

/**
 * 구조화 데이터(JSON-LD) 안의 우리 주소 — 값 전체가 `origin` 으로 시작하는 주소 한 개일 때만 다듬는다.
 * 글 속에 주소가 섞인 문장(description 등)은 건드리지 않는다. 받은 것을 고치지 않고 새 값을 돌려준다.
 */
export function slashLdUrls(node, origin = 'https://nolcool.com') {
  if (typeof node === 'string') {
    if (!node.startsWith(origin + '/') || /\s/.test(node)) return node;
    return origin + slashHref(node.slice(origin.length));
  }
  if (Array.isArray(node)) return node.map((v) => slashLdUrls(v, origin));
  if (node && typeof node === 'object') {
    const out = {};
    for (const k of Object.keys(node)) out[k] = slashLdUrls(node[k], origin);
    return out;
  }
  return node;
}
