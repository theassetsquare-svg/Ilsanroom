import raw from '@/data/venue-own-text.json';

export interface OwnText {
  closed?: 'closed' | 'unclear';
  checked: string;
  title?: string;
  description?: string;
  answer: string;
  sections: { h: string; p: string[] }[];
  faq: { q: string; a: string }[];
}

export const OWN_TEXT = raw as unknown as Record<string, OwnText>;
