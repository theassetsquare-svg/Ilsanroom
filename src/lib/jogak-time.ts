// 조각모임 모임 날짜 읽기 — 글에 적힌 날짜 · 시간이 「2026-07-01」 「7월 1일」 「오늘」 「2시」 「오후 9시 반」처럼 제각각이라
// new Date() 에 그대로 넣으면 Invalid Date → 「NaN분 후」가 화면에 나왔다(2026-12-22 예약 작업 기록).
// 읽을 수 있는 꼴만 날짜로 바꾸고, 못 읽으면 null(화면에 남은 시간을 그리지 않는다). 손님 글 · DB 줄은 건드리지 않는다.

const DAY = 24 * 60 * 60 * 1000;
/** 날짜를 못 읽는 글은 올린 지 이 기간이 지나면 「지난 모임」으로 본다 */
const UNREADABLE_OPEN_DAYS = 7;

function parseDay(meetDate: string, base: Date): Date | null {
  const s = meetDate.trim();
  let m = s.match(/^(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
  m = s.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일?/) || s.match(/^(\d{1,2})\s*[./-]\s*(\d{1,2})$/);
  if (m) {
    const d = new Date(base.getFullYear(), +m[1] - 1, +m[2]);
    if (d.getTime() < base.getTime() - 30 * DAY) d.setFullYear(d.getFullYear() + 1); // 12월에 쓴 「1월 3일」 = 다음 해
    return d;
  }
  const rel: Record<string, number> = { 오늘: 0, 내일: 1, 모레: 2 };
  for (const [k, n] of Object.entries(rel)) if (s.startsWith(k)) return new Date(base.getFullYear(), base.getMonth(), base.getDate() + n);
  return null;
}

function parseClock(meetTime: string): [number, number] | null {
  const s = meetTime.trim();
  let m = s.match(/(\d{1,2})\s*:\s*(\d{2})/);
  let h: number, min: number;
  if (m) { h = +m[1]; min = +m[2]; }
  else {
    m = s.match(/(\d{1,2})\s*시(?:\s*(\d{1,2})\s*분|\s*(반))?/);
    if (!m) return null;
    h = +m[1]; min = m[2] ? +m[2] : m[3] ? 30 : 0;
  }
  if (/(오후|저녁|밤)/.test(s) && h < 12) h += 12;
  if (h > 24 || min > 59) return null;
  return [h, min];
}

/** 모임 시각. 날짜를 못 읽으면 null. 시간을 못 읽으면 그날 22:00(원래 쓰던 기본값). */
export function jogakMeetAt(meetDate?: string, meetTime?: string, createdAt?: string): Date | null {
  if (!meetDate) return null;
  const base = createdAt && !Number.isNaN(Date.parse(createdAt)) ? new Date(createdAt) : new Date();
  const day = parseDay(meetDate, base);
  if (!day || Number.isNaN(day.getTime())) return null;
  // 「2시」처럼 오전 · 오후가 없는 시는 밤 모임 글이 대부분이라 그대로 둔다(지난 판도 그대로 읽었다)
  const clock = meetTime ? parseClock(meetTime) : null;
  const [h, min] = clock || [22, 0];
  day.setHours(h, min, 0, 0);
  return Number.isNaN(day.getTime()) ? null : day;
}

/** 지난 모임인가 — 날짜를 읽으면 그 시각, 못 읽으면 올린 날부터 7일 */
export function jogakIsPast(meetDate?: string, meetTime?: string, createdAt?: string, now: Date = new Date()): boolean {
  const at = jogakMeetAt(meetDate, meetTime, createdAt);
  if (at) return at.getTime() < now.getTime();
  if (createdAt && !Number.isNaN(Date.parse(createdAt))) return now.getTime() - Date.parse(createdAt) > UNREADABLE_OPEN_DAYS * DAY;
  return false;
}
