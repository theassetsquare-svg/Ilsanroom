import { useState, type ComponentType } from 'react';

/**
 * 바라는 점 · 불편한 점 한 줄 — 모든 쪽 바닥글 맨 위 (2026-12-13).
 * 칸(WishForm)은 「한 줄 적기」를 누를 때만 받는다 → 첫 화면 무게는 그대로.
 */
export default function WishBar() {
  const [open, setOpen] = useState(false);
  const [Form, setForm] = useState<ComponentType | null>(null);
  const [failed, setFailed] = useState(false);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && !Form) {
      setFailed(false);
      import('./WishForm')
        .then((m) => setForm(() => m.default))
        .catch(() => setFailed(true));
    }
  };

  return (
    <section
      aria-label="바라는 점 보내기"
      className="mb-6 rounded-2xl px-4 py-4"
      style={{ backgroundColor: '#fff', border: '1px solid #E5E7EB' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-base font-bold" style={{ color: '#111', lineHeight: 1.7 }}>
          바라는 점 · 불편한 점이 있나요?
        </p>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={open}
          aria-controls="wish-panel"
          className="rounded-full px-5 text-base font-bold"
          style={{ minHeight: 44, backgroundColor: '#7C3AED', color: '#fff' }}
        >
          {open ? '접기' : '한 줄 적기'}
        </button>
      </div>
      {open && (
        <div id="wish-panel" className="mt-4">
          {Form ? (
            <Form />
          ) : (
            <p role="status" className="text-base" style={{ color: '#555', lineHeight: 1.7 }}>
              {failed ? '칸을 불러오지 못했어요. 새로 고친 뒤 다시 눌러 주세요.' : '칸을 여는 중…'}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
