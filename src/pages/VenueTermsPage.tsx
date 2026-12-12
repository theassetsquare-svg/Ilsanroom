import NcH1 from '@/components/seo/NcH1';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import KakaoIdCopy from '@/components/feedback/KakaoIdCopy';

const sections = [
  {
    number: 1,
    title: "총칙",
    items: [
      '본 규정은 놀쿨(이하 "플랫폼")에 점포 상세사항를 게시하고자 하는 사업자(이하 "게시 업소")와 플랫폼 간의 권리, 소임 및 책임사항을 규정합니다.',
      "기재 영업장은 본 조항에 동의함으로써 운영사 기능을 이용할 수 있게 됩니다.",
      "본 규정에서 정하지 않은 사항은 관련 법적규범 및 사이트의 이용약관에 따릅니다.",
    ],
  },
  {
    number: 2,
    title: "요청 자격 및 절차",
    items: [
      "영업장 기재는 사업자등록증을 보유한 적법한 사업자만 신청 가능합니다.",
      "신청 접수 시 다음 상세사항를 제출해야 합니다: 사업자등록번호, 대표자명, 상호명, 소재지, 연락처, 영업 관련 인허가 서류.",
      "플랫폼은 제출된 상세사항를 검토한 후 승인 여부를 결정합니다. 심사 기간은 영업일 기준 3~5일입니다.",
      "허위 상세사항를 제출하거나 관련 법적규범을 불준수하는 장소는 접수가 거부되거나 사후에 삭제됩니다.",
    ],
  },
  {
    number: 3,
    title: "게시물 가이드라인",
    description:
      "신청 영업장이 사이트에 게시하는 모든 자료는 다음 가이드라인을 준수해야 됩니다.",
    subsections: [
      {
        subtitle: "필수 상세사항",
        items: [
          "상호명 (실제 상호와 일치해야 됩니다)",
          "정확한 소재지 및 영업시간",
          "업종 및 운영 서비스 설명",
          "대표 이미지 (실제 영업장 사진이어야 됩니다)",
        ],
      },
      {
        subtitle: "게시물 품질 기준",
        items: [
          "사진은 최소 800x600px 이상의 해상도가 권장됩니다",
          "가게 설명은 정확하고 성실하게 기재되어야 됩니다",
          "가격 상세사항는 실제 현장 가격과 일치하여야 됩니다",
          "허위 또는 과장된 상세사항를 게시할 수 없습니다",
        ],
      },
    ],
  },
  {
    number: 4,
    title: "금지 게시물",
    description:
      "다음에 해당하는 내용물은 게시가 엄격히 금지되며, 불준수 시 즉시 삭제 및 계정 제재 조치가 이루어집니다.",
    items: [
      "성적으로 노골적이거나 선정적인 자료",
      "불법 행위를 조장하거나 암시하는 내용물",
      "타인의 저작권, 초상권, 개인상세사항를 침해하는 소재",
      "인종, 성별, 종교, 장애 등에 대한 차별적 상세사항",
      "허위 리뷰 작성 또는 리뷰 조작을 유도하는 게시물",
      "경쟁 점포를 비방하거나 허위 사실을 유포하는 내용물",
      "개인 연락처(전화번호 등)를 노출하는 게시물 (공식 연락처 제외)",
    ],
  },
  {
    number: 5,
    title: "결제 및 이용 요금",
    subsections: [
      {
        subtitle: "요금 체계",
        items: [
          "기본 신청: 무료 (기본 가게 상세사항 게시)",
          "프리미엄 신청: 월 정액제 (놀쿨 내 우선 노출, 프로모션 배너, 상세 통계 포함)",
          "노출 상품: 별도 협의 (메인 페이지 노출, 이벤트 프로모션 등)",
        ],
      },
      {
        subtitle: "결제 조건",
        items: [
          "유료 서비스는 월 단위로 결제되며, 매월 동일 일자에 자동 결제됩니다.",
          "결제 수단: 신용카드, 계좌이체, 사업자 세금계산서 발행 가능",
          "환불: 결제일로부터 7일 이내, 서비스 미이용 시 전액 환불 가능",
          "이용 중 해지 시 당월 말까지 플랫폼 이용 후 종료",
        ],
      },
    ],
  },
  {
    number: 6,
    title: "매장 상세사항 관리 소임",
    items: [
      "접수 영업장은 영업시간, 가격, 운영 내용 등 상세사항에 갱신이 있을 경우 24시간 이내에 수정해야 합니다.",
      "임시 휴업 또는 폐업 시 즉시 본 시스템에 통보해야 합니다.",
      "상세사항 미갱신으로 인해 가맹점에게 발생하는 불편이나 손해에 대한 책임은 해당 장소에 귀속됩니다.",
      "운영사은 상세사항가 장기간 갱신되지 않은 가게를 비활성화 또는 삭제 처리합니다.",
    ],
  },
  {
    number: 7,
    title: "리뷰 및 평가 관리",
    items: [
      "해당 매장은 가맹점의 리뷰에 공식 답변을 작성할 권한이 부여됩니다.",
      "리뷰에 대한 답변은 정중하고 건설적으로 기재하여야 합니다.",
      "허위 리뷰에 대해서는 시스템에 신고할 수 있으며, 검토 후 조치됩니다.",
      "리뷰 조작(자작 리뷰, 대가성 리뷰 요청 등)이 확인될 경우 게시가 해지될 수 있습니다.",
    ],
  },
  {
    number: 8,
    title: "계약 해지 및 게시 삭제",
    items: [
      "접수 장소는 언제든지 게시 해지를 요청할 수 있으며, 요청 후 영업일 기준 3일 이내에 처리됩니다.",
      "다음 사유에 해당하는 경우 플랫폼은 사전 통보 후 기재를 해지합니다: 규정 불준수, 허위 상세사항 반복 기재, 관련 법적규범 불준수, 가맹점 민원 누적.",
      "중대한 불준수의 경우 즉시 게시 해지 및 향후 재신청이 제한될 수 있습니다.",
      "해지 시 미사용 유료 기능에 대해서는 일할 계산하여 환불드립니다.",
    ],
  },
  {
    number: 9,
    title: "지적재산권",
    items: [
      "등재 매장이 사이트에 게시한 자료의 저작권은 해당 영업장에 귀속됩니다.",
      "플랫폼은 사이트 운영 의도으로 해당 자료를 사용할 수 있는 비독점적, 무상의 라이선스를 갖습니다.",
      "게시 해지 후에도 이미 공개된 상세사항(이용자 리뷰 포함)는 사이트에 남아 있을 수 있어요.",
    ],
  },
  {
    number: 10,
    title: "면책 및 손해배상",
    items: [
      "운영사은 등재 매장과 이용자 간의 논쟁에 대해 중개 소임를 지지 않습니다.",
      "입점 영업장의 약관 불준수으로 인해 플랫폼에 손해가 발생한 경우, 해당 매장은 이에 대한 배상 책임이 있습니다.",
      "플랫폼의 시스템 장애로 인한 입점처의 손실에 대해 운영사은 해당 기간의 유료 이용료를 환불하는 것으로 배상됩니다.",
    ],
  },
];

export default function VenueTermsPage() {
  useDocumentMeta('업소 등록 및 게재 약관', '업소 게재 조건·환불 정책·삭제 기준 명시. 신청 절차, 콘텐츠 검수 기준, 부적절 게시물 처리, 분쟁 시 환불·중재 절차까지. 가게 등록 전에 반드시 읽으세요.');
  return (
    <div className="min-h-screen bg-neon-bg text-neon-text">
      <div className="mx-auto max-w-4xl px-4 py-16">
        {/* Header */}
        <div className="mb-12 text-center">
          <NcH1 className="mb-4 text-4xl font-bold">
            매장 입점 <span className="text-neon-primary-light">규정</span>
          </NcH1>
          <p className="text-lg text-neon-text-muted">
            놀쿨에 매장을 게시하기 위한 이용 조항
          </p>
        </div>

        {/* Updated date */}
        <div className="mb-10 rounded-xl border border-neon-border bg-neon-surface px-6 py-4 text-sm text-neon-text-muted">
          <span className="font-medium text-neon-text">최종 수정일:</span>{" "}
          2026년 3월 14일
        </div>

        {/* CTA for venue owners */}
        <div className="mb-10 rounded-2xl border border-violet-500/20 bg-neon-primary-light/5 p-6 md:p-8">
          <h2 className="mb-3 text-lg font-bold text-neon-primary-light">
            가게를 운영하시나요?
          </h2>
          <p className="mb-4 text-base leading-relaxed text-neon-text">
            놀쿨에 가게를 올리고 싶으시면 카카오톡으로 문의해 주세요. 신청하시기
            전에 아래 규정을 먼저 확인해 주세요.
          </p>
          {/* [상위89-1 · 2026-12-13] 「입점 문의하기」가 우리 것이 아닌 메일 주소(neon.com)로 가고 있었다 → 실제 문의 창구(카카오톡 아이디 복사)로 */}
          <div className="text-neon-text-muted">
            <KakaoIdCopy statusColor="inherit" align="start" />
          </div>
        </div>

        {/* Sections */}
        <div className="space-y-8">
          {sections.map((section) => (
            <article
              key={section.number}
              className="rounded-2xl border border-neon-border bg-neon-surface p-6 md:p-8"
            >
              <h2 className="mb-4 text-lg font-bold">
                <span className="flex items-center gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-neon-primary/20 text-sm font-bold text-neon-primary-light">
                    {section.number}
                  </span>
                  {section.title}
                </span>
              </h2>

              {section.description && (
                <p className="mb-4 text-sm leading-relaxed text-neon-text-muted">
                  {section.description}
                </p>
              )}

              {section.items && (
                <ul className="space-y-2.5">
                  {section.items.map((item, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-sm leading-relaxed text-neon-text"
                    >
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
                      {item}
                    </li>
                  ))}
                </ul>
              )}

              {section.subsections &&
                section.subsections.map((sub) => (
                  <div key={sub.subtitle} className="mb-5 last:mb-0">
                    <h3 className="mb-3 text-sm font-semibold text-neon-primary-light">
                      {sub.subtitle}
                    </h3>
                    <ul className="space-y-2.5">
                      {sub.items.map((item, i) => (
                        <li
                          key={i}
                          className="flex items-start gap-2 text-sm leading-relaxed text-neon-text"
                        >
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
                          {item}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
            </article>
          ))}
        </div>

        {/* Footer contact */}
        <div className="mt-12 rounded-xl border border-neon-border bg-neon-surface p-6 text-center">
          <p className="mb-3 text-base text-neon-text-muted" style={{ lineHeight: 1.7 }}>
            매장 입점 관련 문의는 카카오톡으로 받습니다.
          </p>
          <div className="text-neon-text-muted">
            <KakaoIdCopy statusColor="inherit" />
          </div>
        </div>
      </div>
    </div>
  );
}
