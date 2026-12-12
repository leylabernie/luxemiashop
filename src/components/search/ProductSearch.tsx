import { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, X, ArrowRight, SlidersHorizontal } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { getOptimizedImage } from '@/lib/imageUtils';
import { Slider } from '@/components/ui/slider';
import { fetchAllProducts } from '@/lib/shopify';
import { filterSearchResults, getSearchFabric, getSearchSizes } from '@/lib/productSearchFilters';

interface SearchResult {
  id: string;
  handle: string;
  title: string;
  category: string;
  price: string;
  image: string;
  fabric: string;
  sizes: string[];
  color: string;
}

interface ProductSearchProps {
  isOpen: boolean;
  onClose: () => void;
  initialQuery?: string;
}

const quickFilterOptions = {
  size: ['S', 'M', 'L', 'XL', '36', '38', '40', '42', '44'],
  fabric: ['Silk', 'Velvet', 'Georgette', 'Cotton', 'Chiffon'],
};

let cachedSearchProducts: SearchResult[] | null = null;

const ProductSearch = ({ isOpen, onClose, initialQuery = '' }: ProductSearchProps) => {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [showFilters, setShowFilters] = useState(false);
  const [priceRange, setPriceRange] = useState<[number, number]>([0, 1000]);
  const [selectedSizes, setSelectedSizes] = useState<string[]>([]);
  const [selectedFabrics, setSelectedFabrics] = useState<string[]>([]);
  const [allProducts, setAllProducts] = useState<SearchResult[]>(() => cachedSearchProducts ?? []);
  const [isLoading, setIsLoading] = useState(() => !cachedSearchProducts?.length);
  const [loadError, setLoadError] = useState(false);
  const [retryToken, setRetryToken] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  // Build the live search index only after a shopper opens search. This keeps
  // the full-catalog Storefront API request out of the initial page load.
  useEffect(() => {
    if (!isOpen) return;
    if (allProducts.length > 0) {
      setIsLoading(false);
      setLoadError(false);
      return;
    }
    if (cachedSearchProducts?.length) {
      setAllProducts(cachedSearchProducts);
      setIsLoading(false);
      setLoadError(false);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setLoadError(false);
    (async () => {
      try {
        const shopifyProducts = await fetchAllProducts();
        if (cancelled) return;
        const products: SearchResult[] = shopifyProducts.map(({ node }) => {
          const desc = (node.description || '').toLowerCase();
          const title = (node.title || '').toLowerCase();
          const type = (node.productType || '').toLowerCase();
          const tags = node.tags || [];

          // Determine category from explicit productType/title first so accessories and kids aren't mislabeled as Suits
          let category = 'Suits';
          if (/\b(?:jewel|jewellery|necklace|earring|bangle|choker|bracelet|tikka)\b/.test(`${type} ${title}`)) category = 'Jewelry';
          else if (/\bkids?\b/.test(`${type} ${title}`)) category = 'Kids';
          else if (type.includes('saree') || type.includes('sari') || title.includes('saree') || desc.includes('saree')) category = 'Sarees';
          else if (type.includes('lehenga') || title.includes('lehenga') || desc.includes('lehenga')) category = 'Lehengas';
          else if (/\b(?:sherwani|menswear)\b/.test(`${type} ${title} ${desc}`) || title.includes('kurta pajama') || desc.includes('kurta pajama')) category = 'Menswear';
          else if (/indo[-\s]?western/.test(`${type} ${title}`)) category = 'Indo-Western';

          const color = node.metadata?.color?.trim()
            || tags.filter(tag => /^color\s*:/i.test(tag)).map(tag => tag.replace(/^[^:]*:\s*/, '').trim()).filter(Boolean).join(', ');

          return {
            id: node.id,
            handle: node.handle,
            title: node.title,
            category,
            price: node.priceRange.minVariantPrice.amount,
            image: node.images.edges[0]?.node.url || '',
            fabric: getSearchFabric(node),
            sizes: getSearchSizes(node),
            color,
          };
        });
        if (cancelled) return;
        if (products.length === 0) {
          setLoadError(true);
          return;
        }
        cachedSearchProducts = products;
        setAllProducts(products);
      } catch (err) {
        console.error('ProductSearch: Failed to fetch products from Shopify:', err);
        if (!cancelled) setLoadError(true);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [allProducts.length, isOpen, retryToken]);

  // Filter products based on query and filters
  useEffect(() => {
    setResults(filterSearchResults(allProducts, { query, priceRange, selectedSizes, selectedFabrics }));
  }, [query, allProducts, priceRange, selectedSizes, selectedFabrics]);

  // Focus input when opened
  useEffect(() => {
    if (isOpen && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen]);

  // Close on escape
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleProductClick = (handle: string) => {
    navigate(`/product/${handle}`);
    onClose();
    setQuery('');
    clearFilters();
  };

  const clearFilters = () => {
    setPriceRange([0, 1000]);
    setSelectedSizes([]);
    setSelectedFabrics([]);
  };

  const toggleSize = (size: string) => {
    setSelectedSizes(prev =>
      prev.includes(size)
        ? prev.filter(s => s !== size)
        : [...prev, size]
    );
  };

  const toggleFabric = (fabric: string) => {
    setSelectedFabrics(prev =>
      prev.includes(fabric)
        ? prev.filter(f => f !== fabric)
        : [...prev, fabric]
    );
  };

  const hasActiveFilters = selectedSizes.length > 0 || selectedFabrics.length > 0 || priceRange[0] > 0 || priceRange[1] < 1000;

  const formatPrice = (amount: string) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
    }).format(parseFloat(amount));
  };

  // Get popular categories
  const popularCategories = [
    { name: 'Lehengas', href: '/lehengas', count: allProducts.filter(p => p.category === 'Lehengas').length },
    { name: 'Sarees', href: '/sarees', count: allProducts.filter(p => p.category === 'Sarees').length },
    { name: 'Menswear', href: '/menswear', count: allProducts.filter(p => p.category === 'Menswear').length },
    { name: 'Suits', href: '/suits', count: allProducts.filter(p => p.category === 'Suits').length },
  ];

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50"
            onClick={onClose}
          />

          {/* Search Modal */}
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
            className="fixed top-0 left-0 right-0 bg-background z-50 shadow-2xl border-b border-border max-h-[90vh] overflow-y-auto"
          >
            <div className="container mx-auto px-4 py-6">
              {/* Search Input */}
              <div className="relative max-w-3xl mx-auto">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
                <input
                  ref={inputRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search for lehengas, sarees, menswear, suits..."
                  className="w-full bg-card border border-border rounded-full py-4 pl-12 pr-24 text-base focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary placeholder:text-muted-foreground"
                />
                <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
                  <button
                    onClick={() => setShowFilters(!showFilters)}
                    className={`p-2 rounded-full transition-colors ${showFilters || hasActiveFilters ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'}`}
                    aria-label="Toggle filters"
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>
                  <button
                    onClick={onClose}
                    className="p-1 hover:bg-muted rounded-full transition-colors"
                    aria-label="Close search"
                  >
                    <X className="w-5 h-5 text-muted-foreground" />
                  </button>
                </div>
              </div>

              {/* Quick Filters */}
              <AnimatePresence>
                {showFilters && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2 }}
                    className="max-w-3xl mx-auto mt-4 overflow-hidden"
                  >
                    <div className="p-4 bg-card rounded-lg border border-border space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-medium">Quick Filters</h3>
                        {hasActiveFilters && (
                          <Button variant="ghost" size="sm" onClick={clearFilters} className="text-xs">
                            Clear All
                          </Button>
                        )}
                      </div>
                      
                      {/* Price Range */}
                      <div className="space-y-2">
                        <p className="text-sm text-muted-foreground">Price Range</p>
                        <Slider
                          value={priceRange}
                          onValueChange={(value) => setPriceRange(value as [number, number])}
                          min={0}
                          max={1000}
                          step={50}
                          className="py-2"
                        />
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>${priceRange[0]}</span>
                          <span>${priceRange[1]}</span>
                        </div>
                      </div>

                      {/* Size */}
                      <div className="space-y-2">
                        <p className="text-sm text-muted-foreground">Size</p>
                        <div className="flex flex-wrap gap-2">
                          {quickFilterOptions.size.map((size) => (
                            <button
                              key={size}
                              onClick={() => toggleSize(size)}
                              className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${
                                selectedSizes.includes(size)
                                  ? 'bg-primary text-primary-foreground border-primary'
                                  : 'border-border hover:bg-muted'
                              }`}
                            >
                              {size}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Fabric */}
                      <div className="space-y-2">
                        <p className="text-sm text-muted-foreground">Fabric</p>
                        <div className="flex flex-wrap gap-2">
                          {quickFilterOptions.fabric.map((fabric) => (
                            <button
                              key={fabric}
                              onClick={() => toggleFabric(fabric)}
                              className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${
                                selectedFabrics.includes(fabric)
                                  ? 'bg-primary text-primary-foreground border-primary'
                                  : 'border-border hover:bg-muted'
                              }`}
                            >
                              {fabric}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Results or Suggestions */}
              <div className="max-w-3xl mx-auto mt-6">
                {results.length > 0 ? (
                  <div className="space-y-4">
                    <p className="text-sm text-muted-foreground">
                      {results.length} result{results.length !== 1 ? 's' : ''} found
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                      {results.map((product) => (
                        <motion.button
                          key={product.id}
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          onClick={() => handleProductClick(product.handle)}
                          className="flex flex-col p-3 bg-card hover:bg-muted rounded-lg transition-colors text-left group"
                        >
                          <div className="aspect-[3/4] w-full overflow-hidden rounded-md mb-2">
                            <img
                              src={getOptimizedImage(product.image, 'card')}
                              alt={product.title}
                              width={300}
                              height={400}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          </div>
                          <p className="text-sm font-medium truncate group-hover:text-primary transition-colors">
                            {product.title}
                          </p>
                          <p className="text-xs text-muted-foreground">{product.category}</p>
                          <p className="text-sm font-medium text-primary mt-1">
                            {formatPrice(product.price)}
                          </p>
                        </motion.button>
                      ))}
                    </div>
                  </div>
                ) : isLoading && (query.trim().length >= 2 || hasActiveFilters) ? (
                  <div className="text-center py-8">
                    <p className="text-muted-foreground">Searching products...</p>
                  </div>
                ) : loadError && (query.trim().length >= 2 || hasActiveFilters) ? (
                  <div className="text-center py-8 space-y-3">
                    <p className="text-muted-foreground">
                      Unable to load products right now. Please try again.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setRetryToken(prev => prev + 1)}
                    >
                      Retry
                    </Button>
                  </div>
                ) : query.trim().length >= 2 || hasActiveFilters ? (
                  <div className="text-center py-8">
                    <p className="text-muted-foreground">No products found</p>
                    <p className="text-sm text-muted-foreground mt-2">
                      Try adjusting your search or filters
                    </p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <h3 className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                          Browse Categories
                        </h3>
                        {loadError && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setRetryToken(prev => prev + 1)}
                          >
                            Retry
                          </Button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {popularCategories.map((category) => (
                          <Link
                            key={category.name}
                            to={category.href}
                            onClick={onClose}
                            className="flex items-center justify-between p-4 bg-card hover:bg-muted rounded-lg transition-colors group"
                          >
                            <div>
                              <p className="font-medium group-hover:text-primary transition-colors">
                                {category.name}
                              </p>
                              <p className="text-xs text-muted-foreground">
                                {isLoading ? 'Loading...' : `${category.count} products`}
                              </p>
                            </div>
                            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
                          </Link>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 className="text-sm font-medium text-muted-foreground mb-3 uppercase tracking-wider">
                        Popular Searches
                      </h3>
                      <div className="flex flex-wrap gap-2">
                        {['Bridal Lehenga', 'Silk Saree', 'Sherwani', 'Anarkali', 'Velvet', 'Party Wear'].map((term) => (
                          <button
                            key={term}
                            onClick={() => setQuery(term)}
                            className="px-4 py-2 bg-card hover:bg-muted rounded-full text-sm transition-colors"
                          >
                            {term}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default ProductSearch;
