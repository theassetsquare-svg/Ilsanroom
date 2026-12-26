import NcH1 from '@/components/seo/NcH1';
import { useState } from "react";
import {
  ChevronDown,
  Search,
  Mail,
  MessageCircle,
  HelpCircle,
  Clock,
  Users,
  Store,
  UserRound,
  Smartphone,
} from "lucide-react";
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import KakaoIdCopy from '@/components/feedback/KakaoIdCopy';
import { HELP_FAQ } from '@/data/policy-pages'; // 글은 프리렌더와 한 자리

const ICONS: Record<string, React.ElementType> = { help: HelpCircle, user: UserRound, users: Users, store: Store, code: Smartphone };
type FaqCategory = (typeof HELP_FAQ)[number];
const faqCategories = HELP_FAQ;

// 답은 접혀 있어도 문서 안에 있다(details) — 검색 로봇이 그린 화면에서도 답을 읽는다
function AccordionItem({ question, answer }: { question: string; answer: string }) {
  return (
    <details className="group border-b border-neon-border last:border-b-0">
      <summary className="flex min-h-[48px] w-full cursor-pointer list-none items-center justify-between py-4 text-left transition-colors hover:text-neon-primary-light [&::-webkit-details-marker]:hidden">
        <span className="pr-4 text-base font-bold leading-snug">{question}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-neon-text-muted transition-transform duration-200 group-open:rotate-180" />
      </summary>
      <p className="pb-5 text-base leading-[1.7] text-neon-text">{answer}</p>
    </details>
  );
}

function CategorySection({ category }: { category: FaqCategory }) {
  const Icon = ICONS[category.icon];

  return (
    <div className="mb-8">
      <div className="mb-4 flex items-center gap-3">
        <div className="inline-flex rounded-lg bg-neon-primary/20 p-2">
          <Icon className="h-4 w-4 text-neon-primary-light" />
        </div>
        <h3 className="text-lg font-bold">{category.name}</h3>
      </div>
      <div className="rounded-2xl border border-neon-border bg-neon-surface px-6">
        {category.items.map((item) => (
          <AccordionItem
            key={item.q}
            question={item.q}
            answer={item.a}
          />
        ))}
      </div>
    </div>
  );
}

export default function HelpPage() {
  useDocumentMeta('자주 묻는 질문, 여기 다 답해놨다', '나이 제한, 복장 규정, 예약 방법, 환불 정책, 회원 등급, 포인트 사용까지 자주 묻는 질문 한 번에 해결. 검색 한 번이면 답이 나오는 통합 FAQ 페이지.');
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string | null>(null);


  const filteredCategories = searchQuery
    ? faqCategories
        .map((cat) => ({
          ...cat,
          items: cat.items.filter(
            (item) =>
              item.q.includes(searchQuery) ||
              item.a.includes(searchQuery)
          ),
        }))
        .filter((cat) => cat.items.length > 0)
    : activeCategory
    ? faqCategories.filter((cat) => cat.name === activeCategory)
    : faqCategories;

  return (
    <div className="min-h-screen bg-neon-bg text-neon-text">
      <div className="mx-auto max-w-3xl px-4 py-16">
        {/* Header */}
        <div className="mb-12 text-center">
          <HelpCircle className="mx-auto mb-4 h-10 w-10 text-neon-primary-light" />
          <NcH1 className="mb-4 text-4xl font-bold">
            고객 <span className="text-neon-primary-light">센터</span>
          </NcH1>
          <p className="text-lg text-neon-text-muted">
            궁금한 말을 적어 찾거나, 아래에서 골라 보세요.
          </p>
        </div>

        {/* Search */}
        <div className="relative mb-8">
          <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-neon-text-muted" />
          <input
            type="text"
            placeholder="예: 탈퇴, 예약담당"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (e.target.value) setActiveCategory(null);
            }}
            className="w-full rounded-xl border border-neon-border bg-neon-surface py-3.5 pl-12 pr-4 text-sm text-neon-text placeholder-neutral-500 outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500"
          />
        </div>

        {/* Category Tabs */}
        {!searchQuery && (
          <div className="mb-8 flex flex-wrap gap-2">
            <button
              onClick={() => setActiveCategory(null)}
              className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                activeCategory === null
                  ? "bg-neon-primary text-neon-text"
                  : "bg-neon-surface-2 text-neon-text-muted hover:bg-neon-surface-2"
              }`}
            >
              전체
            </button>
            {faqCategories.map((cat) => (
              <button
                key={cat.name}
                onClick={() => setActiveCategory(cat.name)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
                  activeCategory === cat.name
                    ? "bg-neon-primary text-neon-text"
                    : "bg-neon-surface-2 text-neon-text-muted hover:bg-neon-surface-2"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        )}

        {/* FAQ Categories */}
        <div className="mb-16">
          {filteredCategories.length > 0 ? (
            filteredCategories.map((cat) => (
              <CategorySection key={cat.name} category={cat} />
            ))
          ) : (
            <div className="rounded-2xl border border-neon-border bg-neon-surface py-12 text-center">
              <Search className="mx-auto mb-3 h-8 w-8 text-neon-text-subtle" />
              <p className="text-sm text-neon-text-muted">
                &ldquo;{searchQuery}&rdquo;에 대한 검색 결과가 없습니다.
              </p>
              <p className="mt-1 text-xs text-neon-text-subtle">
                아래 연락처로 직접 연락해 주세요.
              </p>
            </div>
          )}
        </div>

        {/* Contact Section */}
        <div className="mb-8">
          <h2 className="mb-6 text-xl font-bold">
            직접 <span className="text-neon-primary-light">연락하기</span>
          </h2>
          <div className="grid gap-4 sm:grid-cols-3 mb-8">
            <button
              onClick={() => { window.location.href = 'mailto:qotjsdnr123@naver.com?subject=[놀쿨] 문의드립니다'; }}
              className="flex items-start gap-4 rounded-2xl border border-neon-border bg-neon-surface p-6 transition hover:border-neon-primary/40 text-left w-full"
              style={{ minHeight: 48 }}
            >
              <Mail className="mt-0.5 h-6 w-6 shrink-0 text-neon-primary-light" />
              <div>
                <h3 className="text-sm font-semibold" style={{ color: '#111' }}>메일 보내기</h3>
                <p className="mt-1 text-xs" style={{ color: '#7C3AED' }}>
                  qotjsdnr123@naver.com
                </p>
                <p className="mt-0.5 text-xs" style={{ color: '#555' }}>
                  확인하는대로 답장드립니다
                </p>
              </div>
            </button>
            <div className="flex items-start gap-4 rounded-2xl border border-neon-border bg-neon-surface p-6">
              <MessageCircle className="mt-0.5 h-6 w-6 shrink-0 text-neon-primary-light" />
              <div>
                <h3 className="text-sm font-semibold">입점 문의 카톡</h3>
                <div className="mt-2 text-neon-text-muted">
                  <KakaoIdCopy statusColor="inherit" align="start" />
                </div>
                <p className="mt-0.5 text-xs text-neon-text-subtle">
                  문의 및 상담
                </p>
              </div>
            </div>
            <div className="flex items-start gap-4 rounded-2xl border border-neon-border bg-neon-surface p-6">
              <Clock className="mt-0.5 h-6 w-6 shrink-0 text-neon-primary-light" />
              <div>
                <h3 className="text-sm font-semibold">답장하는 시간</h3>
                <p className="mt-1 text-xs text-neon-text-muted">
                  평일 10:00 ~ 18:00
                </p>
                <p className="mt-0.5 text-xs text-neon-text-subtle">
                  주말 및 공휴일 휴무
                </p>
              </div>
            </div>
          </div>

          {/* 메일 보내기 */}
          <div className="space-y-4">
            <button
              onClick={() => {
                const email = 'qotjsdnr123@naver.com';
                // 네이버 메일 웹으로 바로 열기
                window.open(`https://mail.naver.com/write?to=${email}&subject=${encodeURIComponent('[놀쿨] 문의드립니다')}`, '_blank', 'noopener,noreferrer');
              }}
              className="w-full rounded-2xl py-5 text-lg font-bold transition active:scale-[0.98]"
              style={{ backgroundColor: '#03C75A', color: '#FFFFFF', minHeight: 60 }}
            >
              📧 네이버 메일로 보내기
            </button>
            <button
              onClick={() => {
                const email = 'qotjsdnr123@naver.com';
                window.open(`https://mail.google.com/mail/?view=cm&to=${email}&su=${encodeURIComponent('[놀쿨] 문의드립니다')}`, '_blank', 'noopener,noreferrer');
              }}
              className="w-full rounded-2xl py-4 text-base font-bold transition active:scale-[0.98]"
              style={{ backgroundColor: '#EA4335', color: '#FFFFFF', minHeight: 52 }}
            >
              ✉️ Gmail로 보내기
            </button>
            <button
              onClick={() => {
                navigator.clipboard.writeText('qotjsdnr123@naver.com');
              }}
              className="w-full rounded-2xl py-4 text-base font-bold transition active:scale-[0.98]"
              style={{ backgroundColor: '#F3F4F6', color: '#111', minHeight: 52 }}
            >
              📋 이메일 주소 복사하기
            </button>
            <p className="text-sm text-center" style={{ color: '#555' }}>
              qotjsdnr123@naver.com · 확인하는대로 답장드립니다
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
