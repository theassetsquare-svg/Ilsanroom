import { useLayoutEffect } from 'react';

const norm = (t: string | null | undefined) => (t || '').replace(/\s+/g, '');

type Shown = { titles: string[]; answer?: string; excerpt?: string; lead?: string };

/** 위에서 이미 그린 절 · 직답 · 한 줄 정리를 프리렌더 본문에서 뺀다(쪽마다 태그 이름이 달라 data-skel 로만 찾는다) */
export function dropRepeatedBody(host: ParentNode, s: Shown) {
  const art = host.querySelector('#nc-article[data-skel-type="magazine"]');
  if (!art) return;
  const titles = new Set(s.titles.map(norm));
  art.querySelectorAll('[data-skel="body"]').forEach((sec) => {
    const h = sec.querySelector('h2, h3') || sec.firstElementChild;
    if (!h || !titles.has(norm(h.textContent))) return;
    sec.querySelectorAll('figure').forEach((f) => sec.before(f)); // 그림은 남긴다
    sec.remove();
  });
  const sum = art.querySelector('[data-skel="summary"]');
  if (sum && ((s.excerpt && norm(sum.textContent).endsWith(norm(s.excerpt))) || titles.has(norm(sum.querySelector('h2')?.textContent)))) sum.remove();
  const said = [s.answer, s.lead].map(norm).filter(Boolean);
  art.querySelectorAll('[data-skel="answer"] *').forEach((d) => {
    const t = norm(d.textContent);
    if (t.length > 30 && said.some((w) => w.includes(t))) d.remove();
  });
}

/**
 * [2026-12-27] 매거진 글 — 화면에 같은 본문이 두 번 나오던 것을 한 번으로.
 *  이 쪽은 글을 직접 그리는데, 그 아래에 프리렌더 본문(SsrArticle)도 붙어 같은 글이 한 번 더 나왔다.
 *  위에서 이미 그린 절(제목이 같은 절) · 직답 · 한 줄 정리만 아래에서 빼고, 연락처 카드 · 글 정보 · 그림 · 「다음에 볼 곳」은 그대로 둔다.
 *  글이 다르면(제목이 안 맞으면) 아무것도 빼지 않는다. 받아 온 HTML(크롤러가 처음 받는 글)은 손대지 않는다.
 */
export function useDropRepeatedBody(shown: Shown | null) {
  const key = shown ? JSON.stringify(shown) : '';
  useLayoutEffect(() => {
    if (!key) return;
    const host = document.querySelector('[data-nc-ssr="adopted"]');
    if (!host) return;
    const s = JSON.parse(key) as Shown;
    const drop = () => dropRepeatedBody(host, s);
    drop();
    const mo = new MutationObserver(drop); // 사이트 안에서 옮겨 오면 본문이 나중에 들어온다
    mo.observe(host, { childList: true });
    return () => mo.disconnect();
  }, [key]);
}
