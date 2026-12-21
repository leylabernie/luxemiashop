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
      <picture className="block h-full w-full">
        <source
          srcSet="https://cdn.shopify.com/s/files/1/0746/4707/7035/files/midnight-navy-georgette-jacket-lehenga-front.jpg?v=1797727232&width=640&format=webp 640w, https://cdn.shopify.com/s/files/1/0746/4707/7035/files/midnight-navy-georgette-jacket-lehenga-front.jpg?v=1797727232&width=960&format=webp 960w, https://cdn.shopify.com/s/files/1/0746/4707/7035/files/midnight-navy-georgette-jacket-lehenga-front.jpg?v=1797727232&width=1280&format=webp 1280w"
          sizes="(max-width: 639px) 100vw, 38vw"
          type="image/webp"
        />
        <img
          src="https://cdn.shopify.com/s/files/1/0746/4707/7035/files/midnight-navy-georgette-jacket-lehenga-front.jpg?v=1797727232&width=960&format=webp"
          alt="Midnight Navy Georgette & Crepe Silk Blend Embroidered Jacket-Style Shrug Lehenga Set"
          width={960}
          height={1280}
          decoding="async"
          loading="eager"
          fetchPriority="high"
          className="h-full w-full object-cover object-top"
        />
      </picture>
    </Link>
  </div>;
}
