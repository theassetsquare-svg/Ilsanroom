/**
 * [이미지 · 대표님 2026-12-11 01:04 · 01:12 「놀쿨 메인페이지 모든 페이지 그 페이지에 맞는 이미지를 넣으라고」]
 * 쪽마다 그 쪽에 맞는 그림 한 장(본문 첫 단락 묶음 바로 앞). 그림 안 글자 0 · 정사각 1200 · 가벼운 판 webp 600/1200.
 *  - 그림 = 무료 생성(vidIQ · 상업 사용 허용 약관 https://vidiq.com/terms/ · 확인 2026-12-11) — 실제 가게 사진이 아님을 그림 밑에 밝힌다.
 *  - 파일 이름은 바꾸지 않는다(새 그림 = 새 이름 · /art 도 30일 캐시).
 * 키 = pageKey(끝 / 하나) · 값 = { file, alt, caption }
 */
export const PAGE_ART = {
  '/yojeong/ilsan/ilsanmyeongwolgwanyojeong/': {
    file: 'ilsan-myeongwolgwan-tea-v1',
    alt: '한옥 방에서 한복 입은 여성이 손님 상에 차를 따르는 수묵 담채 그림',
    caption: '코스 끝 순서인 다도를 떠올려 그린 그림입니다. 실제 가게 사진은 아닙니다.',
  },
  '/yojeong/ilsan/': {
    file: 'ilsan-yojeong-gate-v1',
    alt: '등불 켜진 한옥 마당 대문 앞에서 한복 입은 여성이 손님을 맞는 그림',
    caption: '저녁에 손님을 맞는 요정 마당을 그린 그림입니다. 실제 가게 사진은 아닙니다.',
  },
  '/nights/': {
    file: 'nights-lady-v1',
    alt: '보랏빛 무대 조명 아래 바 앞에서 잔을 든 검은 원피스 차림 여성의 수채 그림',
    caption: '나이트 바 앞 저녁 분위기를 그린 그림입니다. 실제 가게 사진은 아닙니다.',
  },
  '/hoppa/': {
    file: 'hoppa-host-v1',
    alt: '금빛 조명 라운지에서 남색 정장을 입고 웃는 젊은 남성의 수채 그림',
    caption: '호빠 라운지의 손님 맞이 분위기를 그린 그림입니다. 실제 가게 사진은 아닙니다.',
  },
};

const key = (route) => { let r = String(route || ''); try { r = decodeURIComponent(r); } catch { /* 그대로 */ } return r === '/' ? '/' : r.replace(/\/*$/, '/'); };
export const pageArtOf = (route) => PAGE_ART[key(route)] || null;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** 본문에 넣을 그림 한 칸(HTML). 첫 화면 아래라 늦게 받는다(loading=lazy). */
export const pageArtHtml = (art) => `<figure class="nc-page-art" style="margin:0 0 20px;max-width:560px"><picture><source type="image/webp" srcset="/art/${art.file}-w600.webp 600w, /art/${art.file}-w1200.webp 1200w" sizes="(max-width:600px) 100vw, 560px"><img src="/art/${art.file}.jpg" alt="${esc(art.alt)}" width="1200" height="1200" loading="lazy" decoding="async" style="display:block;width:100%;height:auto;aspect-ratio:1/1;border-radius:14px;background:#1b1b1b"></picture><figcaption style="margin:6px 0 0;font-size:13px;color:#555;line-height:1.5">${esc(art.caption)}</figcaption></figure>`;
