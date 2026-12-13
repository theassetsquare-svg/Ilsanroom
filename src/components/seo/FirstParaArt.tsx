import { useLocation } from 'react-router-dom';
import { pageFirstArtOf } from '@/lib/page-art';

/**
 * [7개 키워드 · 대표님 2026-12-13 10:13 · 작업지 C1 「첫 그림은 첫 문단 아래」]
 * 7쪽(강남 · 부산 · 해운대 · 의정부 호빠 · 노원룸 · 이태원클럽 · 홍대클럽)만 화면 첫 문단 바로 밑에 그 쪽 첫 그림 1장.
 * 다른 쪽은 그리지 않는다(pageFirstArtOf 가 null). 나머지 3장은 본문(SsrArticle) 안 자리 그대로.
 */
export default function FirstParaArt() {
  const { pathname } = useLocation();
  const art = pageFirstArtOf(pathname);
  if (!art) return null;
  const f = art.file;
  return (
    <figure className="mx-auto mb-6 mt-0 max-w-[560px]" data-kw-first-art>
      <picture>
        <source type="image/webp" srcSet={`/art/${f}-w600.webp 600w, /art/${f}-w1200.webp 1200w`} sizes="(max-width:600px) 100vw, 560px" />
        <img src={`/art/${f}.jpg`} alt={art.alt} width={1200} height={1200} loading="eager" fetchPriority="high" decoding="async" className="block w-full rounded-2xl bg-[#1b1b1b]" style={{ aspectRatio: '1 / 1', height: 'auto' }} />
      </picture>
      <figcaption className="mt-1.5 text-[13px] leading-normal text-[#555]">{art.caption}</figcaption>
    </figure>
  );
}
