import { useEffect, useState } from 'react';
import { Link } from '@/components/ui/SafeLink';
import { createClient } from '@/lib/supabase';

/**
 * [마이페이지 「내 당첨권」 입구 · 대표님 2026-12-06 09:09 「회원이니깐 그회원 마이페이지에 다가 주면 되잖아」]
 *  - 아직 안 쓴 당첨권이 있으면 크게(몇 장인지) · 없으면 작은 한 줄. 누르면 /my/prize(본인만 보는 당첨권 화면).
 */
export default function MyPrizeEntry() {
  const [unused, setUnused] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    const sb = createClient();
    if (!sb) { setUnused(0); return; }
    (sb.rpc('my_vouchers') as any).then(
      (r: any) => { if (alive) setUnused(Array.isArray(r?.data) ? r.data.filter((v: any) => v.status === 'issued').length : 0); },
      () => { if (alive) setUnused(0); },
    );
    return () => { alive = false; };
  }, []);

  if (unused && unused > 0) {
    return (
      <Link to="/my/prize" className="mb-4 flex min-h-[56px] items-center justify-between rounded-2xl border-2 border-yellow-300 bg-black px-4 py-3" style={{ color: '#fff' }} data-nc-prize-entry="has">
        <span className="text-[17px] font-black" style={{ color: '#fff' }}>🎟️ 내 당첨권 {unused}장</span>
        <span className="text-[15px] font-bold" style={{ color: '#FFE066' }}>가게에서 보여 주기 →</span>
      </Link>
    );
  }
  return (
    <Link to="/my/prize" className="mb-4 flex min-h-[48px] items-center justify-between rounded-2xl border border-gray-200 px-4 text-[16px] font-bold" style={{ color: '#222' }} data-nc-prize-entry="none">
      <span>🎟️ 내 당첨권 (놀쿨왕 · 양주)</span>
      <span aria-hidden="true">→</span>
    </Link>
  );
}
