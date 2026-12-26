#!/usr/bin/env node
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const VENUES_DIR = path.join(__dirname, '..', 'public', 'venues');
const OG_DIR = path.join(__dirname, '..', 'public', 'og');
const WIDTH = 1200;
const HEIGHT = 630;

// 수동 합성 og 보호 목록 — 여기 있는 slug는 이 스크립트가 절대 덮어쓰지 않는다.
// (전화번호 등 별도 오버레이가 합성된 og. 재생성하면 합성 내용이 유실됨)
// 파일명 버전(-v2 등)이 붙은 변형도 같은 기준 slug로 판정해 함께 보호한다.
const MANUAL_OG_SLUGS = new Set([
  'ilsanroom', // 2026-08-01 전화번호(010 4117 5556) 합성본, 현행 파일=og/ilsanroom-v2.jpg — backup/venue-images/20260801-ilsanroom-phone
  'ilsanmyeongwolgwanyojeong', // 2026-08-02 전화번호(010 4117 5556) 합성본, 현행 파일=og/ilsanmyeongwolgwanyojeong-v2.jpg — backup/venue-images/20260802-ilsanmyeongwolgwan-phone
]);
// slug 뒤 -v숫자 접미사를 떼고 보호 여부 판정 (예: 'ilsanroom-v2' → 'ilsanroom')
const isProtectedSlug = (slug) => MANUAL_OG_SLUGS.has(slug.replace(/-v\d+$/, ''));

// [2026-09-24 긴급 수원찬스돔] 값의 유일 기준 = naver-watch/data/advertisers.json. 옛 표의 틀린 값(성남샴푸·수원찬스돔·파주야당)을 고치고,
//   광고주가 아닌 가게(신림그랑프리·강남줄리아나)는 뺐다 — 비광고주 쪽에 닉네임 카드를 만들지 않는다(썸네일 표준 3줄).
const NICKNAME_MAP = {
  'ilsanmyeongwolgwanyojeong': '일산룸 총책임자',
  'ilsanroom': '일산룸 총책임자',
  'seongnamshampoonight': '이쁜이',
  'suwonchancenight': '박찬호',
  'cheongdamh2onight': '펩시맨',
  'pajuyadangskydomenight': '딸기',
  // 'ulsanchampionnight' — [놀쿨70-1 · 2026-11-09] 2026-10-25 광고 해지로 뺌(3줄 광고문의 판은 generate-og-name11.mjs)
  'daejeonsevennight': '', // [듀엣93-1 · 2026-12-27] 광고문의로 바뀜
  'daejeononenight': '',
};

function findImage(slug) {
  for (const ext of ['jpg', 'jpeg', 'webp', 'png']) {
    const p = path.join(VENUES_DIR, `${slug}-1.${ext}`);
    if (fs.existsSync(p)) return p;
  }
  return null;
}

async function generateOg(slug, nickname) {
  if (isProtectedSlug(slug)) { console.log(`SKIP ${slug}: manual og (보호 목록)`); return; }
  const imgPath = findImage(slug);
  if (!imgPath) { console.log(`SKIP ${slug}: no image`); return; }
  const outPath = path.join(OG_DIR, `${slug}.jpg`);

  try {
    const resized = await sharp(imgPath)
      .resize(WIDTH, HEIGHT, { fit: 'cover', position: 'center' })
      .toBuffer();

    const barHeight = Math.round(HEIGHT / 3);
    const barY = HEIGHT - barHeight;
    const fontSize = Math.round(barHeight * 0.55);

    const svgOverlay = `
      <svg width="${WIDTH}" height="${HEIGHT}" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="${barY}" width="${WIDTH}" height="${barHeight}" fill="rgba(0,0,0,0.65)"/>
        <text x="${WIDTH / 2}" y="${barY + barHeight / 2 + fontSize * 0.35}"
              text-anchor="middle"
              font-family="Pretendard"
              font-weight="900"
              font-size="${fontSize}"
              fill="white">${nickname}</text>
      </svg>`;

    await sharp(resized)
      .composite([{ input: Buffer.from(svgOverlay), top: 0, left: 0 }])
      .jpeg({ quality: 85 })
      .toFile(outPath);

    const size = fs.statSync(outPath).size;
    console.log(`OK ${slug} → ${nickname} (${Math.round(size / 1024)}KB)`);
  } catch (e) {
    console.log(`ERR ${slug}: ${e.message}`);
  }
}

async function main() {
  console.log(`Generating ${Object.keys(NICKNAME_MAP).length} OG images...`);
  for (const [slug, nickname] of Object.entries(NICKNAME_MAP)) {
    await generateOg(slug, nickname);
  }
  console.log('Done!');
}

main();
