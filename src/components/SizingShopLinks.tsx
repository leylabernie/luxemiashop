import { Link } from 'react-router-dom';

/** Shopping destinations to explore after taking measurements. */
export default function SizingShopLinks({ includeReadyToShip = true, includeWeddingGuests = true }: { includeReadyToShip?: boolean; includeWeddingGuests?: boolean }) {
  return (
    <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
      Shop{' '}
      {includeWeddingGuests && <><Link className="text-primary underline" to="/collections/wedding-guest-outfits">wedding guest outfits</Link>,{' '} </>}
      <Link className="text-primary underline" to="/collections/wedding-sarees">wedding sarees</Link>,{' '}
      {includeReadyToShip && <><Link className="text-primary underline" to="/ready-to-ship">ready-to-ship outfits</Link>,{' '}</>}
      and <Link className="text-primary underline" to="/suits">suits</Link>. Check the individual listing for sizing and availability.
    </p>
  );
}
