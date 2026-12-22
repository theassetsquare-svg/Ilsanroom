import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import ROSTER from '@/data/advertisers.nolcool.json';
import { pageKey } from '@/lib/venue-file-ver';
import {
  EVENT_BANNER_H, EVENT_BANNER_W, EVENT_CLS, EVENT_IMG_SIZES, PHONE_ICON_D,
  eventBannerAlt, eventBannerOf, eventBannerSrc, eventSentence, type EventInfo,
} from '@/lib/event-banner';

/**
 * [놀쿨92-1 · 대표님 2026-12-23 02:17 「사이트들어가자마자 … 이미지로 만들어서 모든페이지에 넣어 한눈에 들어오게」]
 * 행사 그림이 있는 쪽(src/lib/event-banner.mjs 표)의 맨 위 — 그림 전체가 전화 링크, 옆(PC) · 아래(휴대폰)에 같은 말을 글자로 + 전화 단추.
 * 번호 · 닉네임 · 문장은 명단에서만 읽는다. 프리렌더 첫 화면(prerender-seo.mjs eventHeroHtml)과 같은 클래스라 갈아끼울 때 흔들리지 않는다.
 */
type EventAd = { nickname: string; phone: string; pages: string[]; event?: EventInfo };
const ADS = (ROSTER as { advertisers: EventAd[] }).advertisers.filter((a) => a.event);

/** 한국 시각 10:00 ~ 21:59 에만 저녁 10시까지 남은 시간 · 그 밖에는 빈 글 */
function leftUntilTen(): string {
  const now = new Date(Date.now() + 9 * 3600_000); // 한국은 여름 시간이 없어 언제나 +9시간
  const min = now.getUTCHours() * 60 + now.getUTCMinutes();
  if (min < 600 || min >= 1320) return '';
  const left = 1320 - min;
  const h = Math.floor(left / 60), m = left % 60;
  return `저녁 10시까지 ${[h ? `${h}시간` : '', m ? `${m}분` : ''].filter(Boolean).join(' ')} 남았습니다`;
}

function TimeLeft() {
  const [text, setText] = useState('');
  useEffect(() => {
    const tick = () => setText(leftUntilTen());
    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, []);
  return <div className={EVENT_CLS.left}>{text}</div>;
}

export default function PageEventBanner() {
  const { pathname } = useLocation();
  const banner = eventBannerOf(pathname);
  const ad = banner ? ADS.find((a) => a.pages.some((p) => pageKey(p) === pageKey(pathname))) : undefined;
  if (!banner || !ad || !ad.event) return null;
  const src = eventBannerSrc(banner.file);
  const tel = `tel:${ad.phone.replace(/\D/g, '')}`;
  const label = `${ad.nickname} ${ad.phone} 전화 걸기`;
  return (
    <section className={EVENT_CLS.wrap} aria-label="행사 안내" data-page-event>
      <div className={EVENT_CLS.grid}>
        <a href={tel} aria-label={label} className={EVENT_CLS.imgLink}>
          <picture>
            <source type="image/webp" srcSet={`${src.w600} 600w, ${src.w1200} 1200w`} sizes={EVENT_IMG_SIZES} />
            <img
              src={src.jpg}
              alt={eventBannerAlt(ad.event, ad.nickname, banner.shop)}
              width={EVENT_BANNER_W}
              height={EVENT_BANNER_H}
              fetchPriority="high"
              decoding="async"
              className={EVENT_CLS.img}
            />
          </picture>
        </a>
        <div>
          <p className={EVENT_CLS.text}>{eventSentence(ad.event)}</p>
          <p className={EVENT_CLS.age}>{ad.event.age}</p>
          <TimeLeft />
          <a href={tel} aria-label={label} className={EVENT_CLS.btn}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className={EVENT_CLS.icon}><path d={PHONE_ICON_D} /></svg>
            <span>{ad.nickname}</span>
            <span>{ad.phone}</span>
          </a>
        </div>
      </div>
    </section>
  );
}
