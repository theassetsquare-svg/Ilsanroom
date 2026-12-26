

import { useState, useEffect, useRef, useCallback } from 'react';
import { Link } from '../ui/SafeLink';
import { searchVenues, findGuide } from '@/lib/venue-search'; // 찾는 법은 한 자리
import type { Venue } from '@/types';
import ManagerBadge from '@/components/venue/ManagerBadge';
import GuideLink from '@/components/search/GuideLink';

const popularTerms = ['일산룸', '일산명월관요정', '강남호빠', '부산호빠', '이태원클럽', '홍대클럽', '노원룸', '의정부호빠', '부산나이트', '해운대고구려'];

function getCategoryHref(category: string, slug: string, region: string) {
  const pathMap: Record<string, string> = {
    club: `/clubs/${region}/${slug}/`,
    night: `/nights/${slug}/`,
    lounge: `/lounges/${slug}/`,
    room: `/rooms/${region}/${slug}/`,
    yojeong: `/yojeong/${region}/${slug}/`,
    hoppa: `/hoppa/${slug}/`,
  };
  return pathMap[category] || `/${category}/${slug}/`;
}

const catLabelMap: Record<string, string> = {
  club: '클럽', night: '나이트', lounge: '라운지', room: '룸', yojeong: '요정', hoppa: '호빠',
};

interface SearchOverlayProps {
  open: boolean;
  onClose: () => void;
}

export default function SearchOverlay({ open, onClose }: SearchOverlayProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Venue[]>([]);

  const search = useCallback((q: string) => setResults(q.trim() ? searchVenues(q).slice(0, 10) : []), []);
  const guide = findGuide(query);

  useEffect(() => {
    const timer = setTimeout(() => search(query), 200);
    return () => clearTimeout(timer);
  }, [query, search]);

  useEffect(() => {
    let focusTimer: ReturnType<typeof setTimeout>;
    if (open) {
      document.body.style.overflow = 'hidden';
      setQuery('');
      setResults([]);
      focusTimer = setTimeout(() => inputRef.current?.focus(), 100);
    } else {
      document.body.style.overflow = '';
    }
    return () => { document.body.style.overflow = ''; clearTimeout(focusTimer); };
  }, [open]);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    if (open) window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="animate-fade-in fixed inset-0 z-50 flex items-start justify-center bg-black/40 backdrop-blur-sm pt-24" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="w-full max-w-2xl px-4">
        <div className="mb-4 flex justify-end">
          <button onClick={onClose} className="flex h-11 w-11 items-center justify-center rounded-lg text-neon-text-muted transition-colors hover:text-neon-text" aria-label="검색 닫기">
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="relative">
          <svg className="absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-neon-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            ref={inputRef}
            type="text"
            inputMode="search"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="업소명, 지역, 카테고리 검색..."
            className="w-full rounded-xl border border-neon-border bg-neon-surface py-4 pr-4 pl-12 text-lg text-neon-text placeholder-[#666] outline-none transition-colors focus:border-neon-primary"
            style={{ WebkitAppearance: 'none' }}
          />
        </div>

        <GuideLink guide={guide} onClick={onClose} className="mt-3" />

        {/* Search Results */}
        {results.length > 0 && (
          <div className="mt-3 max-h-80 overflow-y-auto rounded-xl border border-neon-border bg-neon-surface">
            {results.map((v) => (
              <Link
                key={v.id || v.slug}
                to={getCategoryHref(v.category, v.slug, v.region)}
                onClick={onClose}
                className="flex items-center gap-3 border-b border-neon-border/50 px-4 py-3 transition-colors hover:bg-neon-surface-2 last:border-b-0"
              >
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-neon-primary/10 text-sm font-bold text-neon-primary">
                  {v.nameKo.charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-neon-text"><ManagerBadge slug={v.slug} />{v.nameKo}</p>
                  <p className="truncate text-xs text-neon-text-muted">
                    {v.regionKo} · {catLabelMap[v.category] || v.category}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}

        {query.trim() && results.length === 0 && !guide && (
          <div className="mt-3 rounded-xl border border-neon-border bg-neon-surface p-6 text-center">
            <p className="text-base text-neon-text-muted">맞는 가게가 없어요. 가게 이름이나 지역, 업종으로 다시 찾아 보세요.</p>
          </div>
        )}

        {/* Popular terms */}
        {!query.trim() && (
          <div className="mt-6">
            <h3 className="mb-3 text-sm font-medium text-neon-text-muted">추천 검색어</h3>
            <div className="flex flex-wrap gap-2">
              {popularTerms.map((term) => (
                <button
                  key={term}
                  onClick={() => setQuery(term)}
                  className="rounded-full border border-neon-border bg-neon-surface-2 px-3 py-1.5 text-sm text-neon-text-muted transition-colors hover:border-neon-primary/40 hover:text-neon-text"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
