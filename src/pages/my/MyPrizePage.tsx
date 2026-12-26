import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from '@/components/ui/SafeLink';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { useAuth } from '@/hooks/useAuth';
import { createClient } from '@/lib/supabase';
import { loginHref } from '@/lib/auth-return';
import { HOME_AD_CARDS } from '@/lib/home-ad-cards';
import ManagerBadge from '@/components/venue/ManagerBadge';

/**
 * [내 당첨권 · 대표님 2026-12-06 09:01] 룸 이용권 · 양주를 휴대폰 화면으로 → 가게 담당에게 보여 주면 끝 · 한 장 = 한 번 · 캡처로는 못 쓰게
 *  - 사진 파일이 아니라 로그인한 본인만 보는 화면(카카오 선물하기 「같이쓰기」: 계정 안에서 사용 여부 실시간)
 *  - 살아 있는 화면: 서버 기준 초 시계 · 흐르는 무늬 · 15초마다 바뀌는 확인 숫자 · 누르면 반짝(티켓마스터 SafeTix · 구글 월렛 · 버스 표 애니메이션)
 *  - 웹은 캡처 자체를 막을 수 없다(캡처 막기 FLAG_SECURE 는 안드로이드 앱 전용) → 캡처 · 녹화본은 시계가 멈춰 있어 못 쓴다
 *  - 담당자가 「사용 완료」를 2초 꾹 → 서버가 적음 → 그 한 장은 끝(애플 월렛 1회용 쿠폰)
 */
type Voucher = {
  id: string; code: string; seed: string; month: string; kind: 'room' | 'liquor'; qty: number;
  venue_slug: string | null; status: 'issued' | 'used' | 'void'; issued_at: string; used_at: string | null;
  nickname: string | null; server_now: string;
};

const SHOPS = HOME_AD_CARDS.map((c) => ({ slug: c.slug, name: c.shop, regionKo: c.regionKo }));
const shopName = (slug: string | null) => SHOPS.find((s) => s.slug === slug)?.name || slug || '';
const kst = (ms: number, opt: Intl.DateTimeFormatOptions) => new Date(ms).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', ...opt });
function fnv(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

function VoucherCard({ v, offset, onChanged }: { v: Voucher; offset: number; onChanged: () => void }) {
  const [now, setNow] = useState(() => Date.now() + offset);
  const [flash, setFlash] = useState(false);
  const [hold, setHold] = useState(0); // 0~100 담당자 꾹 누르기
  const [msg, setMsg] = useState('');
  const [picking, setPicking] = useState(false);
  const holdTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { const t = setInterval(() => setNow(Date.now() + offset), 250); return () => clearInterval(t); }, [offset]);
  useEffect(() => () => { if (holdTimer.current) clearInterval(holdTimer.current); if (flashTimer.current) clearTimeout(flashTimer.current); }, []);

  const live = v.status === 'issued';
  const slot = Math.floor(now / 15000);
  const check = String(fnv(`${v.seed}:${slot}`) % 10000).padStart(4, '0');
  const left = 15 - Math.floor((now % 15000) / 1000);
  const time = kst(now, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
  const title = v.kind === 'room' ? `👑 ${Number(v.month.slice(5, 7))}월 놀쿨왕 · 룸 이용권 ${v.qty}장` : `🍾 ${Number(v.month.slice(5, 7))}월 양주 1병`;

  const tap = () => { setFlash(true); if (flashTimer.current) clearTimeout(flashTimer.current); flashTimer.current = setTimeout(() => setFlash(false), 600); };
  const stopHold = () => { if (holdTimer.current) { clearInterval(holdTimer.current); holdTimer.current = null; } setHold(0); };
  const startHold = () => {
    if (!live || !v.venue_slug || holdTimer.current) return;
    const t0 = Date.now();
    holdTimer.current = setInterval(async () => {
      const p = Math.min(100, ((Date.now() - t0) / 2000) * 100);
      setHold(p);
      if (p >= 100) {
        stopHold();
        const sb = createClient();
        const r = sb ? await (sb.rpc('use_event_voucher', { p_id: v.id }) as any) : { data: null };
        if (r?.data) onChanged(); else setMsg('이미 쓴 당첨권이거나, 가게를 아직 고르지 않았어요.');
      }
    }, 50);
  };
  const pick = async (slug: string) => {
    const sb = createClient();
    const r = sb ? await (sb.rpc('choose_voucher_venue', { p_id: v.id, p_slug: slug }) as any) : { data: false };
    if (r?.data) { setPicking(false); onChanged(); } else setMsg('가게를 고르지 못했어요. 다시 눌러 주세요.');
  };

  return (
    <div className="mb-5">
      <div
        onClick={tap}
        onContextMenu={(e) => e.preventDefault()}
        className={`relative overflow-hidden rounded-3xl border-2 p-4 ${live ? 'border-yellow-300 bg-[#14061f]' : 'border-gray-300 bg-gray-200'}`}
        style={{ userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none' } as React.CSSProperties}
        data-nc-voucher={v.status}
      >
        {/* 흐르는 무늬 — 캡처 · 녹화로는 따라 할 수 없게(움직임) */}
        {live && <div aria-hidden="true" className="nc-vch-band pointer-events-none absolute inset-0 opacity-60" />}
        {/* 닉네임 · 시각 물무늬 */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex flex-wrap content-start gap-x-6 gap-y-5 p-2 text-[13px] font-bold opacity-[0.10]" style={{ transform: 'rotate(-18deg) scale(1.4)', color: live ? '#fff' : '#333' }}>
          {Array.from({ length: 18 }).map((_, i) => <span key={i}>{v.nickname || '회원'} · {time}</span>)}
        </div>
        {flash && <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-white/60" />}

        <div className="relative">
          <p className="text-[15px] font-bold" style={{ color: live ? '#FFE066' : '#4b5563' }}>놀쿨 당첨권 · {v.code}</p>
          <p className={`mt-1 text-[22px] font-black leading-snug ${live ? 'text-white' : 'text-gray-700'}`}>{title}</p>
          <p className={`mt-1 text-[16px] ${live ? 'text-white/90' : 'text-gray-600'}`}>당첨자 {v.nickname || '회원'}</p>
          <p className={`mt-0.5 text-[16px] font-bold ${live ? 'text-white' : 'text-gray-700'}`}>가게: {v.venue_slug ? shopName(v.venue_slug) : '아직 안 골랐어요'}</p>

            <div className="mt-3 rounded-2xl bg-black/50 px-3 py-3 text-center">
              <p className="text-[44px] font-black leading-none tracking-wider text-white tabular-nums">{time}</p>
              <p className="mt-2 text-[15px] text-white/90">확인 숫자 <span className="text-[26px] font-black tracking-[0.3em] tabular-nums" style={{ color: '#FFE066' }}>{check}</span> · {left}초 뒤 바뀜</p>
              <p className="mt-1 text-[13px] text-white/70">화면을 누르면 반짝여요</p>
            </div>
        </div>
      </div>

      {live && (!v.venue_slug || picking) && (
        <div className="mt-3 rounded-2xl border border-neon-border bg-neon-surface p-3">
          <p className="mb-2 text-[16px] font-black text-neon-text">어느 가게에서 쓸까요? (「예약담당이 있는 가게」)</p>
          <div className="grid grid-cols-2 gap-2">
            {SHOPS.map((s) => (
              <button key={s.slug} type="button" onClick={() => pick(s.slug)} className="min-h-[48px] rounded-xl border border-neon-border bg-white px-2 text-[15px] font-bold text-[#111] active:bg-gray-50">
                <ManagerBadge slug={s.slug} />{s.name}
              </button>
            ))}
          </div>
        </div>
      )}
      {live && v.venue_slug && !picking && (
        <div className="mt-3 space-y-2">
          <button
            type="button"
            onPointerDown={startHold}
            onPointerUp={stopHold}
            onPointerLeave={stopHold}
            onPointerCancel={stopHold}
            className="relative flex min-h-[56px] w-full items-center justify-center overflow-hidden rounded-2xl bg-[#111] px-4 text-[17px] font-black text-white"
            style={{ touchAction: 'none' }}
          >
            <span aria-hidden="true" className="absolute inset-y-0 left-0 bg-emerald-500" style={{ width: `${hold}%` }} />
            <span className="relative">담당자님 — 「사용 완료」 2초 꾹 누르기</span>
          </button>
          <p className="text-[15px] leading-[1.6] text-neon-text-muted">누르면 이 한 장은 바로 끝나요. 다시 쓸 수 없어요.</p>
          <button type="button" onClick={() => setPicking(true)} className="min-h-[44px] text-[15px] font-bold text-neon-primary">가게 바꾸기</button>
        </div>
      )}
      {msg && <p className="mt-2 text-[15px] font-bold" style={{ color: '#e11d48' }}>{msg}</p>}
    </div>
  );
}

export default function MyPrizePage() {
  useDocumentMeta('내 당첨권 — 놀쿨왕 · 추첨 당첨권', '놀쿨왕 룸 이용권과 추첨 당첨권을 휴대폰 화면으로 보여 주는 곳입니다. 로그인한 당첨자 본인만 볼 수 있습니다.');
  const { user, loading } = useAuth();
  const [list, setList] = useState<Voucher[] | null>(null);
  const [offset, setOffset] = useState(0);

  // 검색에 안 나오게(로그인한 본인 쪽)
  useEffect(() => {
    let robots = document.querySelector('meta[name="robots"]');
    const prev = robots?.getAttribute('content') || null;
    if (!robots) { robots = document.createElement('meta'); robots.setAttribute('name', 'robots'); document.head.appendChild(robots); }
    robots.setAttribute('content', 'noindex, nofollow');
    return () => { if (prev !== null) robots!.setAttribute('content', prev); };
  }, []);

  const load = useCallback(async () => {
    const sb = createClient();
    if (!sb) { setList([]); return; }
    const r = await (sb.rpc('my_vouchers') as any).then((x: any) => x, () => ({ data: null }));
    const rows: Voucher[] = Array.isArray(r?.data) ? r.data : [];
    if (rows[0]?.server_now) setOffset(Date.parse(rows[0].server_now) - Date.now());
    setList(rows);
  }, []);

  useEffect(() => { if (user) load(); }, [user, load]);

  return (
    <div className="mx-auto max-w-md px-4 pb-24 pt-4">
      <h1 className="text-[24px] font-black text-neon-text">내 당첨권</h1>
      <div className="mt-3 rounded-2xl border border-yellow-300 bg-yellow-50 p-3 text-[15px] leading-[1.7] text-[#333]">
        <p className="font-black">가게 담당자님께 — 이렇게 확인해 주세요</p>
        <p>① 시계 초가 움직여요 ② 화면을 누르면 반짝여요 ③ 가게 이름이 맞아요</p>
        <p>맞으면 아래 「사용 완료」를 2초 꾹 눌러 주세요. 캡처 · 녹화 화면은 시계가 멈춰 있어요.</p>
      </div>

      <div className="mt-4">
        {loading ? (
          <p className="text-[16px] text-neon-text-muted">불러오는 중…</p>
        ) : !user ? (
          <a href={loginHref('/my/prize')} className="flex min-h-[48px] items-center justify-center rounded-xl bg-neon-primary px-4 text-[16px] font-black" style={{ color: '#fff' }}>로그인하면 내 당첨권이 보여요</a>
        ) : list === null ? (
          <p className="text-[16px] text-neon-text-muted">불러오는 중…</p>
        ) : list.length === 0 ? (
          <div className="rounded-2xl border border-neon-border p-4 text-[16px] leading-[1.7] text-neon-text">
            <p>아직 당첨권이 없어요.</p>
            <Link to="/" className="mt-2 inline-flex min-h-[44px] items-center font-black text-neon-primary">놀쿨왕 도전하러 가기 →</Link>
          </div>
        ) : (
          <>
            {list.filter((v) => v.status === 'issued').map((v) => <VoucherCard key={v.id} v={v} offset={offset} onChanged={load} />)}
            {list.every((v) => v.status !== 'issued') && <p className="mb-3 text-[16px] text-neon-text">지금 쓸 수 있는 당첨권이 없어요.</p>}
            {/* 쓴 · 폐기된 당첨권 = 화면에서는 큰 카드가 사라지고(대표님 「확인을 누르면 삭제」) 작은 기록 한 줄만 — 다툼이 생겨도 시각 · 가게가 남게 */}
            {list.some((v) => v.status !== 'issued') && (
              <div className="mt-2 rounded-2xl border border-gray-200 p-3">
                <p className="mb-1 text-[15px] font-black text-[#444]">지난 당첨권 (다시 쓸 수 없어요)</p>
                {list.filter((v) => v.status !== 'issued').map((v) => (
                  <p key={v.id} className="text-[15px] leading-[1.7] text-[#555]">
                    {v.kind === 'room' ? `👑 ${Number(v.month.slice(5, 7))}월 룸 이용권 ${v.qty}장` : `🍾 ${Number(v.month.slice(5, 7))}월 양주 1병`}
                    {' · '}
                    {v.status === 'used' && v.used_at ? `${shopName(v.venue_slug)} · ${kst(Date.parse(v.used_at), { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })} 사용` : '폐기됨'}
                  </p>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <style>{`
        .nc-vch-band { background: linear-gradient(115deg, transparent 0%, rgba(255,224,102,.0) 30%, rgba(255,224,102,.55) 45%, rgba(124,58,237,.55) 55%, transparent 70%); background-size: 300% 100%; animation: ncVchFlow 2.4s linear infinite; }
        @keyframes ncVchFlow { from { background-position: 100% 0; } to { background-position: -200% 0; } }
      `}</style>
    </div>
  );
}
