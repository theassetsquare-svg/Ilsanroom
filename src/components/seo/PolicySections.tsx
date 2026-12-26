import type { PolicySection } from '@/data/policy-pages';

/** 약관 · 방침 쪽의 글 칸 — 글은 src/data/policy-pages.mjs 한 자리(프리렌더와 같은 글) */
export default function PolicySections({ sections, numbered = false }: { sections: PolicySection[]; numbered?: boolean }) {
  return (
    <div className="space-y-6">
      {sections.map((s, i) => (
        <article key={s.title} className="rounded-2xl border border-neon-border bg-neon-surface p-5 md:p-8">
          <h2 className="mb-3 text-lg font-bold text-neon-text">
            {numbered && <span className="text-neon-primary-light">{i + 1}. </span>}
            {s.title}
          </h2>
          {s.lead && <p className="mb-3 text-base leading-[1.7] text-neon-text">{s.lead}</p>}
          {s.items && <Items items={s.items} />}
          {s.groups?.map((g) => (
            <div key={g.subtitle} className="mt-4 first:mt-0">
              <h3 className="mb-2 text-base font-bold text-neon-primary-light">{g.subtitle}</h3>
              <Items items={g.items} />
            </div>
          ))}
        </article>
      ))}
    </div>
  );
}

function Items({ items }: { items: string[] }) {
  if (items.length === 1) return <p className="text-base leading-[1.7] text-neon-text">{items[0]}</p>;
  return (
    <ul className="list-disc space-y-2 pl-5 text-base leading-[1.7] text-neon-text">
      {items.map((t) => <li key={t}>{t}</li>)}
    </ul>
  );
}
