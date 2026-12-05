/**
 * 내부 라우팅 링크 정책 (2026-05-22 변경):
 * - 내부 링크(react-router) = 같은 탭 (target 없음) → SPA 네비, pageview/세션 증가, SEO/CWV 유리
 * - 외부 링크는 일반 <a> 태그로 작성하고 target="_blank" rel="noopener noreferrer" 유지
 * 호출부에서 target을 명시하면 명시값이 우선 (예예외 케이스 허용).
 *
 * 2026-05-24 추가: prefetch on hover/touchstart/visible → 다음 페이지 0초 전환.
 * 2026-12-06 [놀쿨88-2 · 대표님 「유료로 쓰지 않고 최적화 … 사이트에 아무 문제없이」]: 화면에 보이기만 해도 미리 받던 것(visible · IntersectionObserver)을 뺐다 —
 *   홈을 한 번 내리면 쪽 100개쯤을 미리 받아 Cloudflare Pages Functions 하루 요청 한도(10만)의 약 70% 를 이것이 썼다(잰 값 · docs/클라우드플레어_하루요청한도_원인과_고친것).
 *   손끝 미리 받기(hover · touchstart)는 그대로 — 누르려는 쪽만 받는다. 쪽 넘김은 SPA 가 하므로 화면에 달라지는 것은 없다.
 * - 한 번 prefetch 한 href는 sessionStorage Set으로 중복 차단
 * - external href / hash-only는 prefetch 안 함
 */
import { forwardRef } from 'react';
import { Link as RouterLink, LinkProps } from 'react-router-dom';

const prefetched = new Set<string>();

// ★ 시즌71 — prerender 없는 동적 라우트는 prefetch skip (404 회피)
// 일반 사용자 클릭 navigation은 SPA가 처리 (영향 없음)
const DYNAMIC_PREFETCH_SKIP = [
  /^\/community\/post\//,
  /^\/messages(\/|$)/,
  /^\/profile\/[^/]+$/,
  /^\/u\//,
];

function isDynamicSkip(href: string) {
  try {
    const path = href.startsWith('http') ? new URL(href).pathname : href.split('?')[0].split('#')[0];
    return DYNAMIC_PREFETCH_SKIP.some(re => re.test(path));
  } catch { return false; }
}

// ★ 시즌71 — HTTP/2 stream limit (CF Pages ~6 동시) 회피 — concurrency 4 + 250ms stagger
const MAX_CONCURRENT = 4;
let inflight = 0;
const queue: string[] = [];

function drain() {
  while (inflight < MAX_CONCURRENT && queue.length > 0) {
    const key = queue.shift()!;
    inflight++;
    try {
      fetch(key, { credentials: 'same-origin', priority: 'low' as any, mode: 'no-cors' })
        .catch(() => {})
        .finally(() => { inflight--; setTimeout(drain, 250); });
    } catch { inflight--; }
  }
}

function prefetch(href: string) {
  if (typeof window === 'undefined') return;
  if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) return;
  if (/^https?:\/\//i.test(href) && !href.includes(window.location.host)) return;
  if (isDynamicSkip(href)) return;
  const key = href.split('#')[0];
  if (prefetched.has(key)) return;
  prefetched.add(key);
  queue.push(key);
  drain();
}

export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(props, ref) {
  const { target, rel, to, onMouseEnter, onTouchStart, ...rest } = props;
  const safeRel = target === '_blank' ? (rel ?? 'noopener noreferrer') : rel;
  const handleMouseEnter = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (target !== '_blank' && typeof to === 'string') prefetch(to);
    onMouseEnter?.(e);
  };
  const handleTouchStart = (e: React.TouchEvent<HTMLAnchorElement>) => {
    if (target !== '_blank' && typeof to === 'string') prefetch(to);
    onTouchStart?.(e);
  };

  return (
    <RouterLink
      ref={ref}
      to={to}
      target={target}
      rel={safeRel}
      onMouseEnter={handleMouseEnter}
      onTouchStart={handleTouchStart}
      {...rest}
    />
  );
});

// NavLink는 라우트 일치 시 active 스타일이 필요한 헤더/탭 등에서만 사용. 같은 정책 적용.
export { NavLink } from 'react-router-dom';
