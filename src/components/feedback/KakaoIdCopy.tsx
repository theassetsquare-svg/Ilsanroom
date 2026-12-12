import { useState } from 'react';
import { trackKakaoCopy } from '@/lib/visitor-tracker';

const KAKAO_ID = 'besta12';

type Props = {
  /** 안내 글 색 — 놓이는 자리의 배경에 맞춘다 */
  statusColor?: string;
  align?: 'center' | 'start';
};

/**
 * 카카오톡 아이디를 눌러서 복사 (2026-12-13).
 * 휴대폰으로 걸어 본 결과 「사장님 문의 besta12」가 글자뿐이라 눌러서 문의할 길이 0개였다
 * → 외우지 않고 바로 붙여 넣게 한다.
 */
export default function KakaoIdCopy({ statusColor = 'rgba(255,255,255,0.9)', align = 'center' }: Props) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(KAKAO_ID);
      setState('copied');
      trackKakaoCopy(); // [상위89-1] 단추 복사는 copy 이벤트가 안 나 문의가 0번으로 세였다 — 직접 센다(아이디 값은 안 실음)
    } catch {
      // 권한이 없거나 오래된 브라우저 — 옛 방식으로 한 번 더
      try {
        const ta = document.createElement('textarea');
        ta.value = KAKAO_ID;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        setState(ok ? 'copied' : 'failed');
        if (ok) trackKakaoCopy();
      } catch {
        setState('failed');
      }
    }
  };

  return (
    <span className={`inline-flex flex-col gap-2 ${align === 'center' ? 'items-center text-center' : 'items-start text-left'}`}>
      <button
        type="button"
        onClick={copy}
        aria-label={`카카오톡 아이디 ${KAKAO_ID} 복사`}
        className="inline-flex items-center gap-2 rounded-full px-6 text-base font-bold"
        style={{ minHeight: 44, backgroundColor: '#FEE500', color: '#191600', letterSpacing: '0.02em' }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 3C6.48 3 2 6.58 2 10.9c0 2.78 1.86 5.22 4.66 6.6l-.96 3.56c-.08.3.26.54.52.37l4.26-2.82c.49.06.99.09 1.52.09 5.52 0 10-3.58 10-7.9S17.52 3 12 3z" fill="#191600" />
        </svg>
        {KAKAO_ID}
        <span className="rounded-full px-2 text-sm" style={{ backgroundColor: 'rgba(25,22,0,0.12)', fontWeight: 700, lineHeight: 1.7 }}>
          복사
        </span>
      </button>
      <span role="status" aria-live="polite" className="text-base" style={{ color: statusColor, lineHeight: 1.7 }}>
        {state === 'copied'
          ? '복사했어요. 카카오톡 → 친구 추가 → ID로 추가에 붙여 넣으세요.'
          : state === 'failed'
            ? `복사가 안 됐어요. 카카오톡 ID로 추가에 ${KAKAO_ID} 를 적어 주세요.`
            : '아이디를 누르면 복사돼요.'}
      </span>
    </span>
  );
}
