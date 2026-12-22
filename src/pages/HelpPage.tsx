"use client";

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
  CreditCard,
  Code,
  Store,
} from "lucide-react";
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import KakaoIdCopy from '@/components/feedback/KakaoIdCopy';

interface FaqItem {
  question: string;
  answer: string;
}

interface FaqCategory {
  name: string;
  icon: React.ElementType;
  items: FaqItem[];
}

const faqCategories: FaqCategory[] = [
  {
    name: "일반",
    icon: HelpCircle,
    items: [
      {
        question: "당사은 어떤 서비스인가요?",
        answer:
          "당사는 나이트라이프 매장(룸, 라운지, 클럽, 요정 등)를 위한 올인원 디지털 플랫폼입니다. 매장 검색, 방문후기, 예약, 커뮤니티 도구가 갖춰져 있고, 가게 계정에서는 게재 관리, 데이터 인사이트, 예약 체계 등 전문 수단도 쓸 수 있습니다.",
      },
      {
        question: "가입은 어떻게 하나요?",
        answer:
          "홈페이지 우측 상단의 '로그인' 버튼을 클릭하세요. 카카오, 네이버, 구글 소셜 계정으로 간편하게 시작할 수 존재합니다. 가입 후 바로 매장 검색, 방문후기 작성, 커뮤니티 참여가 허용합니다.",
      },
      {
        question: "무료로 이용할 수 있는 기능은 무엇인가요?",
        answer:
          "일반 사용자는 장소 검색, 방문후기 열람, 커뮤니티 글 읽기 등 모든 기초 도구를 무료로 이용할 수 존재합니다. 가게 계정의 경우 무료 플랜에서 상점 소개란 1개 생성, 기초 월간 지표 조회, 방문후기 알림 수신이 허용합니다.",
      },
      {
        question: "연락 방법이 궁금해요",
        answer:
          "이메일(support@nolcool.com) 또는 카카오톡 besta12로 연락하면 돼. 운영시간은 평일 10:00~18:00이고, 급한 건 24시간 접수해.",
      },
    ],
  },
  {
    name: "가게 계정",
    icon: Store,
    items: [
      {
        question: "상점는 어떻게 생성하나요?",
        answer:
          "가게 계정으로 로그인 후 관리화면에서 '상점 등록' 버튼을 클릭하세요. 상점명, 주소, 카테고리, 구동 시간, 사진 등을 입력하면 됩니다. 검토 후 24시간 이내에 등록이 완료됩니다.",
      },
      {
        question: "플랜·단가는 어떻게 안내되나요?",
        answer:
          "지역·업종·규모에 맞춰 단가를 협의 후 안내드립니다. 일률적인 요금표를 두지 않고, 필요한 노출만 선택하실 수 있도록 카카오톡 besta12로 상세 상담을 받습니다.",
      },
    ],
  },
  {
    name: "과금",
    icon: CreditCard,
    items: [
      {
        question: "처음 등록할 때 비용이 발생하나요?",
        answer:
          "업소 등록 자체는 무료이며, 위치·기간에 따라 노출 옵션을 별도로 선택할 수 있습니다. 자세한 단가는 카카오톡 besta12 상담을 통해 안내드립니다.",
      },
      {
        question: "결제는 어떻게 진행되나요?",
        answer:
          "현재 카드 결제 시스템은 준비 중입니다. 가게 등록은 카카오톡 besta12 상담 후 개별 안내로 진행됩니다.",
      },
    ],
  },
  {
    name: "커뮤니티",
    icon: Users,
    items: [
      {
        question: "커뮤니티에 글을 쓰려면 어떻게 하나요?",
        answer:
          "로그인 후 커뮤니티 페이지에서 '글쓰기' 버튼을 클릭하세요. 카테고리를 고르기하고 제목과 내용을 작성하면 됩니다. 이미지 첨부도 허용합니다. 첫 글 작성 시 커뮤니티 가이드라인을 조회해 주세요.",
      },
      {
        question: "부적절한 게시글이나 댓글을 신고하려면?",
        answer:
          "해당 게시글 또는 댓글의 우측 상단 '...' 메뉴에서 '신고하기'를 고르기하세요. 신고 사유를 고르기하면 구동팀이 검토 후 조치합니다. 일반적으로 1~3 영업일 이내에 진행됩니다.",
      },
      {
        question: "레벨 체계은 어떻게 작동하나요?",
        answer:
          "활동에 따라 경험치가 쌓이고 레벨이 올라갑니다. 글 작성(+10), 댓글(+5), 좋아요 받기(+2) 등으로 경험치를 얻게 됩니다. 레벨이 높아지면 소개란 마크, 특별 이모지, 우선 게재 등 혜택이 주어집니다.",
      },
    ],
  },
  {
    name: "기술",
    icon: Code,
    items: [
      {
        question: "어떤 브라우저를 지원하나요?",
        answer:
          "Chrome, Safari, Firefox, Edge의 최신 2개 버전을 공식 받습니다. 모바일에서는 iOS Safari와 Android Chrome을 받습니다. Internet Explorer는 지원하지 않습니다.",
      },
      {
        question: "모바일 앱은 언제 출시되나요?",
        answer:
          "모바일 앱은 현재 개발 중이며 2026년 상반기 출시를 목표로 합니다. 출시 전까지는 모바일 웹 브라우저에서 최적화된 환경으로 이용하실 수 존재합니다. 앱 출시 알림을 받으시려면 뉴스레터를 구독해 주세요.",
      },
      {
        question: "API를 사용할 수 있나요?",
        answer:
          "커스텀형 플랜에서 REST API를 쓸 수 있습니다. 상점 정보 조회, 예약 관리, 방문후기 데이터 연동 등이 허용합니다. API 문서는 커스텀형 가입 후 관리화면에서 확인할 수 있으며, 전담 어드바이저가 연동을 받습니다.",
      },
    ],
  },
];

function AccordionItem({
  question,
  answer,
}: {
  question: string;
  answer: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="border-b border-neon-border last:border-b-0">
      <button
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between py-5 text-left transition-colors hover:text-neon-primary-light"
      >
        <span className="pr-4 text-sm font-medium">{question}</span>
        <ChevronDown
          className={`h-4 w-4 shrink-0 text-neon-text-muted transition-transform duration-200 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>
      {open && (
        <div className="pb-5">
          <p className="text-sm leading-relaxed text-neon-text-muted">{answer}</p>
        </div>
      )}
    </div>
  );
}

function CategorySection({ category }: { category: FaqCategory }) {
  const Icon = category.icon;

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
            key={item.question}
            question={item.question}
            answer={item.answer}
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

  const allItems = faqCategories.flatMap((cat) =>
    cat.items.map((item) => ({ ...item, category: cat.name }))
  );

  const filteredCategories = searchQuery
    ? faqCategories
        .map((cat) => ({
          ...cat,
          items: cat.items.filter(
            (item) =>
              item.question.includes(searchQuery) ||
              item.answer.includes(searchQuery)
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
            궁금한 점을 검색하거나 카테고리별 자주 묻는 질문 모아뒀어.
          </p>
        </div>

        {/* Search */}
        <div className="relative mb-8">
          <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-neon-text-muted" />
          <input
            type="text"
            placeholder="질문을 검색하세요..."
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
                <h3 className="text-sm font-semibold">구동시간</h3>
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
