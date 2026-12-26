export interface PolicyGroup { subtitle: string; items: string[] }
export interface PolicySection { title: string; lead?: string; items?: string[]; groups?: PolicyGroup[] }
export const POLICY_FIXED: string;
export const TERMS: PolicySection[];
export const VENUE_TERMS: PolicySection[];
export const PRIVACY_INTRO: string;
export const PRIVACY: PolicySection[];
export const HELP_FAQ: { name: string; icon: 'help' | 'user' | 'users' | 'store' | 'code'; items: { q: string; a: string }[] }[];
export const RULES: {
  basic: string[]; banned: string[]; review: string[];
  steps: { step: string; text: string }[];
  temps: { emoji: string; name: string; from: number }[];
  tempUp: { what: string; up: string }[];
  points: { what: string; up: string }[];
};
export const DISCLAIMER: PolicySection[];
export const LEGAL: PolicySection[];
export const INFO_PAGES: Record<'/launch' | '/referral' | '/case-studies' | '/testimonials', { h1: string; lead: string; sections: PolicySection[]; links: [string, string][] }>;
export const POLICY_HTML: Record<string, () => string>;
export const POLICY_PATHS: string[];
