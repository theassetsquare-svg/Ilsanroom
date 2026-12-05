import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { trackEvent } from '@/lib/visitor-tracker';
import { addUTMParams } from '@/lib/utm';
import { cachedMyShareCode, withShareCode, EVENT_SHARE_TEXT } from '@/lib/monthly-event';

/**
 * [놀쿨87 · 설계도 F] 모든 쪽의 첫 화면(머리띠)과 본문 끝에 두는 「공유」.
 *  - 주소 · 제목은 누르는 순간에 읽는다(지금 보고 있는 쪽 그대로 · 물음표 뒤는 빼고 그 쪽 주소만).
 *  - 휴대폰 = 기기 공유 창(카카오톡 등) · 공유 창이 없는 브라우저 = 주소 복사 · 복사도 막히면 주소를 보여 준다.
 *  - 공유로 들어온 방문은 utm_source=share 로 GA4 에서 따로 센다(지어내는 숫자 0).
 */
const PRIVATE = /^\/(login|auth|setup-nickname|my|profile|messages|onboarding|dashboard|billing|analytics|admin|lead|print|status|demo|hidden|waitlist)(\/|$)/;
const ICON = 'M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z';

export default function PageShare({ where }: { where: 'header' | 'page_end' }) {
  const { pathname } = useLocation();
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const share = async () => {
    // [이달의 엘리트] 로그인 회원은 내 공유 코드를 붙이고 「놀쿨 이벤트 참여」를 함께 보낸다(대가 있는 공유 표시)
    const code = cachedMyShareCode();
    const url = withShareCode(addUTMParams(window.location.origin + window.location.pathname, { source: 'share', medium: 'social', campaign: 'page_share', content: where }), code);
    const title = document.title;
    trackEvent('share_click', { channel: where });
    if (navigator.share) {
      try { await navigator.share({ title, text: code ? EVENT_SHARE_TEXT : undefined, url }); } catch { /* 공유 창을 닫음 */ }
      return;
    }
    try {
      await navigator.clipboard.writeText(code ? `${EVENT_SHARE_TEXT} ${url}` : url);
      setCopied(true);
      timer.current = setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('아래 주소를 길게 눌러 복사하세요', url);
    }
  };

  if (where === 'header') {
    return (
      <button type="button" onClick={share} aria-label={copied ? '주소 복사됨' : '이 페이지 공유'} title="이 페이지 공유" className="flex h-11 w-11 items-center justify-center rounded-lg text-gray-600 hover:bg-gray-50 active:bg-gray-100 transition" data-page-share="header">
        {copied
          ? <svg className="h-5 w-5 text-[#6D28D9]" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>
          : <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={ICON} /></svg>}
      </button>
    );
  }
  if (PRIVATE.test(pathname)) return null;
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-6 text-center" data-page-share="page_end">
      <p className="mb-3 text-base font-bold text-[#111]">친구한테 이 페이지 보내기</p>
      <button type="button" onClick={share} className="inline-flex items-center gap-2 rounded-xl bg-[#6D28D9] px-6 text-base font-bold text-white transition hover:bg-[#5B21B6] active:scale-[0.97]" style={{ minHeight: 48 }}>
        <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={ICON} /></svg>
        {copied ? '주소를 복사했어요' : '공유하기'}
      </button>
    </div>
  );
}
