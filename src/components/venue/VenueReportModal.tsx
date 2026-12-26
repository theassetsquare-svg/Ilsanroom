import { useState, useEffect } from 'react';

/**
 * 시즌64 — venue 폐업/오정보 신고 모달 (anti-abuse 8중 방어와 정렬)
 *
 * 폼:
 *  - reason (closed/wrong_info/duplicate/scam/other)
 *  - evidenceUrl (URL 또는 사진 링크) 필수
 *  - memo (선택, 500자)
 *  - hp (honeypot, 화면에 안 보임)
 *  - fingerprint (자동 생성, localStorage 저장)
 *
 * 서버:
 *  POST /api/venue-report
 *  서버에서 rate limit / cooldown / threshold / shadowban 등 처리
 */

interface Props {
  venueSlug: string;
  venueName: string;
  onClose: () => void;
}

const REASONS: Array<{ value: string; label: string }> = [
  { value: 'closed', label: '폐업했어요' },
  { value: 'wrong_info', label: '정보가 잘못됐어요' },
  { value: 'duplicate', label: '같은 가게가 두 번 올라와 있어요' },
  { value: 'scam', label: '사기나 바가지가 의심돼요' },
  { value: 'other', label: '그 밖의 것' },
];

function getOrCreateFingerprint(): string {
  try {
    const KEY = 'nolcool_report_fp_v1';
    let fp = localStorage.getItem(KEY);
    if (fp && fp.length >= 12) return fp;
    const rand = crypto.getRandomValues(new Uint8Array(16));
    const ua = (navigator.userAgent || '').slice(0, 50);
    const tz = (Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC').slice(0, 30);
    const seed = Array.from(rand).map(b => b.toString(16).padStart(2, '0')).join('') + '|' + ua.length + '|' + tz;
    fp = btoa(unescape(encodeURIComponent(seed))).slice(0, 40);
    localStorage.setItem(KEY, fp);
    return fp;
  } catch {
    return 'fp-' + Math.random().toString(36).slice(2);
  }
}

export default function VenueReportModal({ venueSlug, venueName, onClose }: Props) {
  const [reason, setReason] = useState<string>('closed');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [memo, setMemo] = useState('');
  const [hp, setHp] = useState(''); // honeypot
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; msg: string } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [onClose]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (evidenceUrl.trim().length < 10 || !/^https?:\/\//i.test(evidenceUrl.trim())) {
      setResult({ ok: false, msg: 'https:// 로 시작하는 인터넷 주소를 넣어 주세요.' });
      return;
    }
    setBusy(true);
    setResult(null);
    try {
      const fingerprint = getOrCreateFingerprint();
      const res = await fetch('/api/venue-report', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          venueSlug,
          reason,
          evidenceUrl: evidenceUrl.trim(),
          memo: memo.trim(),
          hp,
          fingerprint,
        }),
      });
      const j = await res.json().catch(() => ({}));
      if (res.ok) {
        setResult({ ok: true, msg: j.message || '알려 주셔서 고맙습니다. 보통 1~3일 안에 확인합니다.' });
      } else {
        setResult({ ok: false, msg: j.error || '보내지 못했습니다. 잠시 뒤에 다시 눌러 주세요.' });
      }
    } catch {
      setResult({ ok: false, msg: '인터넷 연결이 끊겼습니다. 잠시 뒤에 다시 눌러 주세요.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#111]">{venueName} 정보 알리기</h2>
          <button onClick={onClose} aria-label="닫기" className="text-[#555] hover:text-[#111]" style={{ minWidth: 44, minHeight: 44 }}>✕</button>
        </div>

        <p className="mb-3 text-base leading-[1.6] text-[#444]">
          문을 닫았거나 정보가 다르면 알려 주세요. 보고 확인할 수 있는 인터넷 주소가 꼭 있어야 하고, 같은 가게는 7일에 한 번만 알릴 수 있습니다.
        </p>

        {result && (
          <div className={`mb-3 rounded-lg p-3 text-base ${result.ok ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'}`}>
            {result.msg}
          </div>
        )}

        {!result?.ok && (
          <form onSubmit={submit} className="space-y-3">
            {/* honeypot — 사용자에겐 안 보임. 봇만 채움 */}
            <input
              type="text"
              name="website"
              value={hp}
              onChange={(e) => setHp(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              style={{ position: 'absolute', left: '-9999px', width: 1, height: 1 }}
            />

            <div>
              <label className="mb-1 block text-base font-bold text-[#333]">무엇이 다른가요?</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-base text-[#111] outline-none focus:border-[#8B5CF6]"
                style={{ minHeight: 44 }}
              >
                {REASONS.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-base font-bold text-[#333]">확인할 수 있는 인터넷 주소 <span className="text-rose-500">*</span></label>
              <input
                type="url"
                value={evidenceUrl}
                onChange={(e) => setEvidenceUrl(e.target.value)}
                placeholder="https://"
                required
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-base text-[#111] outline-none focus:border-[#8B5CF6]"
                style={{ minHeight: 44 }}
              />
              <p className="mt-1 text-sm leading-normal text-[#666]">지도, 가게 공식 계정, 뉴스 기사처럼 보고 확인할 수 있는 주소</p>
            </div>

            <div>
              <label className="mb-1 block text-base font-bold text-[#333]">덧붙일 말 (선택)</label>
              <textarea
                value={memo}
                onChange={(e) => setMemo(e.target.value.slice(0, 500))}
                rows={3}
                placeholder="언제 어떻게 알게 됐는지(500자까지)"
                className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-base text-[#111] outline-none focus:border-[#8B5CF6]"
              />
              <p className="mt-0.5 text-sm text-[#666]">{memo.length} / 500</p>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 rounded-lg border border-gray-300 bg-white px-4 py-2 text-base font-bold text-[#333] hover:bg-gray-50"
                style={{ minHeight: 44 }}
              >취소</button>
              <button
                type="submit"
                disabled={busy}
                className="flex-1 rounded-lg bg-[#7C3AED] px-4 py-2 text-base font-bold text-white hover:bg-[#6D28D9] disabled:opacity-50"
                style={{ minHeight: 44 }}
              >{busy ? '보내는 중…' : '보내기'}</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
