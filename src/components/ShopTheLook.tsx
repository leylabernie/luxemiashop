import { Link } from 'react-router-dom';
import { SHOP_THE_LOOK_LINKS } from '@/data/sizingCalloutCopy';

/** Contextual internal links for sizing and wedding-terms articles. */
export default function ShopTheLook({ excludeHrefs = [] }: { excludeHrefs?: readonly string[] }) {
  return (
    <aside className="not-prose my-10 rounded-xl border border-primary/30 bg-primary/10 p-5 sm:p-6" aria-label="Shop the look">
      <p className="mb-3 text-sm leading-relaxed text-foreground"><strong>Shop the look</strong></p>
      <ul className="space-y-2 text-sm">
        {SHOP_THE_LOOK_LINKS.filter(link => !excludeHrefs.includes(link.href)).map(link => (
          <li key={link.href}>
            <Link className="text-primary underline" to={link.href}>{link.label}</Link>
          </li>
        ))}
      </ul>
    </aside>
  );
}
