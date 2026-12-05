import collectionIntros from '@/config/commercialCollectionIntros.json';

type CollectionIntro = {
  intro: string;
  links: Array<{ href: string; label: string }>;
};

const intros: Record<string, CollectionIntro | undefined> = collectionIntros;

/** Shared by the storefront and prerenderer so shopping links survive hydration. */
export default function CommercialCollectionIntro({
  pathname,
  showDescription = true,
}: {
  pathname: string;
  showDescription?: boolean;
}) {
  const collection = intros[pathname];
  if (!collection) return null;

  return (
    <section aria-label="Collection shopping guide" data-collection-intro={pathname} className="space-y-3 text-sm leading-relaxed text-muted-foreground">
      {showDescription && <p>{collection.intro}</p>}
      <nav aria-label="Related collections" className="flex flex-wrap justify-center gap-x-4 gap-y-2">
        {collection.links.map(({ href, label }) => (
          <a key={href} href={href} className="font-medium text-primary underline underline-offset-4 hover:no-underline">{label}</a>
        ))}
      </nav>
      <p>
        <strong className="text-foreground">Free U.S. shipping over $150.</strong>{' '}
        Stitching turnaround: 2–4 business days where offered, after measurements are confirmed.{' '}
        Ready-to-Ship standard sizes: estimated 6–9 business day U.S. delivery; custom orders take longer.{' '}
        Confirm the listing’s timing before ordering for an event.
      </p>
      <p>
        U.S. sizing support: <a href="tel:+12153419990" className="underline underline-offset-4">+1-215-341-9990</a>{' '}
        or <a href="mailto:hello@luxemia.shop" className="underline underline-offset-4">hello@luxemia.shop</a>.
      </p>
    </section>
  );
}
