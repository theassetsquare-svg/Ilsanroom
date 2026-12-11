import { useLocation } from 'react-router-dom';
import { pageTopArtOf } from '@/lib/page-art';

/**
 * [놀쿨 12-11 13:52 말씀 「서론에 하나는 무조건 · 그 페이지에 맞는 사람 이미지 · 글자 이미지는 이미지가 아니야」]
 * 모든 쪽 화면 맨 위(본문 첫 자리)에 사람 그림 1장 + 글자 없는 분위기 그림 3장.
 * 나이트 · 클럽 · 룸 · 라운지 = 여성 · 호빠 = 남성 · 요정 = 한복 여성(src/lib/page-art.mjs HERO).
 * 홈 · 약관 같은 일반 쪽 · 회원 쪽은 그리지 않는다(pageTopArtOf 가 null).
 */
const src = (f: string) => ({ jpg: `/art/${f}.jpg`, webp: `/art/${f}-w600.webp 600w, /art/${f}-w1200.webp 1200w` });

export default function PageTopArt() {
  const { pathname } = useLocation();
  const art = pageTopArtOf(pathname);
  if (!art) return null;
  const h = src(art.hero.file);
  return (
    <section className="mx-auto max-w-[1200px] px-4 pt-3 sm:px-6" aria-label="이 쪽 분위기 그림" data-page-top-art>
      <figure className="mx-auto m-0 max-w-[640px]">
        <picture>
          <source type="image/webp" srcSet={h.webp} sizes="(max-width:640px) 100vw, 640px" />
          <img
            src={h.jpg}
            alt={art.hero.alt}
            width={1200}
            height={900}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className="block w-full rounded-2xl bg-[#1b1b1b] object-cover"
            style={{ aspectRatio: '4 / 3', objectPosition: '50% 22%', height: 'auto' }}
          />
        </picture>
        {art.moods.length > 0 && (
          <div className="mt-2 grid grid-cols-3 gap-2">
            {art.moods.map((m) => {
              const s = src(m.file);
              return (
                <picture key={m.file}>
                  <source type="image/webp" srcSet={s.webp} sizes="(max-width:640px) 33vw, 210px" />
                  <img src={s.jpg} alt={m.alt} width={1200} height={1200} loading="lazy" decoding="async" className="block w-full rounded-xl bg-[#1b1b1b]" style={{ aspectRatio: '1 / 1', height: 'auto' }} />
                </picture>
              );
            })}
          </div>
        )}
        <figcaption className="mt-1.5 text-center text-xs text-[#555]">이 쪽 분위기를 그린 그림입니다. 실제 가게 사진은 아닙니다.</figcaption>
      </figure>
    </section>
  );
}
