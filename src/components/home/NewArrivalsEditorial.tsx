import { Link } from 'react-router-dom';
import './NewArrivalsEditorial.css';

/** Current product photograph, unchanged; styling is not a promise of included pieces. */
export default function NewArrivalsEditorial({ pageHero = false }: { pageHero?: boolean }) {
  const Heading = pageHero ? 'h1' : 'h2';
  return <div className="arrivals-editorial">
    <div className="arrivals-editorial__copy">
      <p className="arrivals-editorial__eyebrow">LuxeMia · The latest edit</p>
      <Heading>New Arrivals</Heading>
      <p>Discover current Indian wedding and celebration styles. Review each listing for included pieces, sizing and delivery estimates.</p>
      {pageHero
        ? <a className="arrivals-editorial__cta" href="#new-arrivals-products">Explore the collection</a>
        : <Link className="arrivals-editorial__cta" to="/new-arrivals">Explore the collection</Link>}
      <p className="arrivals-editorial__note">Featured: Midnight Navy Georgette & Crepe Silk Blend Embroidered Jacket-Style Shrug Lehenga Set.</p>
    </div>
    <Link className="arrivals-editorial__photo" to="/product/midnight-navy-georgette-crepe-silk-blend-embroidered-jacket-style-shrug-lehenga-set" aria-label="View the featured Midnight Navy Georgette & Crepe Silk Blend Embroidered Jacket-Style Shrug Lehenga Set">
      <picture><source srcSet="https://cdn.shopify.com/s/files/1/0746/4707/7035/files/midnight-navy-georgette-jacket-lehenga-front.jpg?v=1797727232&width=360&format=webp 360w, https://cdn.shopify.com/s/files/1/0746/4707/7035/files/midnight-navy-georgette-jacket-lehenga-front.jpg?v=1797727232&width=480&format=webp 480w, https://cdn.shopify.com/s/files/1/0746/4707/7035/files/midnight-navy-georgette-jacket-lehenga-front.jpg?v=1797727232&width=720&format=webp 720w" sizes="(max-width: 639px) 42vw, (max-width: 1023px) 33vw, 200px" type="image/webp" /><img src="https://cdn.shopify.com/s/files/1/0746/4707/7035/files/midnight-navy-georgette-jacket-lehenga-front.jpg?v=1797727232&width=480" alt="Midnight Navy Georgette & Crepe Silk Blend Embroidered Jacket-Style Shrug Lehenga Set" width={360} height={480} decoding="async" loading="eager" fetchPriority="high" className="h-full w-full aspect-[4/5] object-cover object-top" /></picture>
    </Link>
  </div>;
}
