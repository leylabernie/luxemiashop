import { CheckCircle2 } from 'lucide-react';
import {
  buildStructuredProductDescription,
  type StructuredProductDescriptionInput,
} from '@/lib/productDescriptionLayout';

interface StructuredProductDescriptionProps extends StructuredProductDescriptionInput {
  className?: string;
}

/**
 * Clean, scannable product description layout optimized for shopper conversions
 * and AI search extraction: a 2-sentence styling & occasion summary followed by
 * four structured bullets for Fabric, Embroidery/Work, Included Pieces, and
 * Stitching Status.
 */
export const StructuredProductDescription = ({
  className = '',
  ...input
}: StructuredProductDescriptionProps) => {
  const { summary, bullets } = buildStructuredProductDescription(input);

  return (
    <div
      data-testid="structured-product-description"
      className={`space-y-3 ${className}`.trim()}
    >
      <p className="text-sm leading-relaxed text-muted-foreground">
        {summary}
      </p>
      <ul className="space-y-1.5 rounded-sm border border-border/60 bg-secondary/25 p-3.5 text-sm">
        {bullets.map((bullet) => (
          <li key={bullet.label} className="flex items-start gap-2 leading-relaxed">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span className="text-muted-foreground">
              <strong className="font-medium text-foreground">{bullet.label}:</strong>{' '}
              {bullet.value}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default StructuredProductDescription;
