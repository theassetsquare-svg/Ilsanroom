/** 글 목록의 미리보기 — 저장된 글은 HTML 이라 태그를 걷어 낸 글자만 보여 준다 */
export function excerpt(html: string, max = 100): string {
  const text = String(html || '')
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** 글 안에 사진이 있는가 */
export const hasPhoto = (html: string): boolean => /<img\b/i.test(String(html || ''));
