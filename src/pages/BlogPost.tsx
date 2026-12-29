import SizingNextSteps from '@/components/SizingNextSteps';
import ShopTheLook from '@/components/ShopTheLook';
import { stripPausedCustomizationLinks } from '@/lib/pausedCollectionLinks.cjs';
import { canPromoteCollection } from '@/lib/collectionPromotion';
import { useMemo, useState, useEffect, useCallback } from 'react';
import { useParams, Link, Navigate } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import DOMPurify from 'dompurify';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import SEOHead from '@/components/seo/SEOHead';
import type { BlogPost as BlogPostType } from '@/data/blogPosts';
import { Calendar, Clock, User, ArrowLeft, ArrowRight, Share2, Facebook, Twitter, BookOpen, List, ChevronRight, RefreshCw, MessageCircle, ShoppingBag, BadgeCheck, ExternalLink } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleTrigger, CollapsibleContent } from '@/components/ui/collapsible';
import RelatedArticles from '@/components/blog/RelatedArticles';
import BlogPostVisual from '@/components/blog/BlogPostVisual';
import BlogEmbeddedProducts from '@/components/blog/BlogEmbeddedProducts';
import { getBlogCategoryGroup } from '@/data/blogCategories';
import { getAuthorByName } from '@/data/blogAuthors';

interface TocItem {
  id: string;
  text: string;
}

const stripHtml = (html: string) => html.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').trim();

const formatDateOnly = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('en-US', {
  month: 'long',
  day: 'numeric',
  year: 'numeric',
});

const categoryToShopLink: Record<string, { label: string; href: string }[]> = {
  'Bridal Guide': [
    { label: 'Lehengas', href: '/lehengas' },
    { label: 'Sarees', href: '/sarees' },
    { label: 'Suits', href: '/suits' },
  ],
  'Shopping Guide': [
    { label: 'Lehengas', href: '/lehengas' },
    { label: 'Sarees', href: '/sarees' },
    { label: 'Suits', href: '/suits' },
  ],
  'Styling Tips': [
    { label: 'Lehengas', href: '/lehengas' },
    { label: 'Sarees', href: '/sarees' },
    { label: 'Suits', href: '/suits' },
  ],
  'Wedding Guide': [
    { label: 'Lehengas', href: '/lehengas' },
    { label: 'Sarees', href: '/sarees' },
    { label: 'Suits', href: '/suits' },
  ],
  'Wedding Trends': [
    { label: 'Lehengas', href: '/lehengas' },
    { label: 'Sarees', href: '/sarees' },
    { label: 'Suits', href: '/suits' },
  ],
  'Care Guide': [
    { label: 'Sarees', href: '/sarees' },
    { label: 'Suits', href: '/suits' },
  ],
  'NRI Fashion': [
    { label: 'Lehengas', href: '/lehengas' },
    { label: 'Sarees', href: '/sarees' },
    { label: 'Suits', href: '/suits' },
  ],
  'Style Tips': [
    { label: 'Lehengas', href: '/lehengas' },
    { label: 'Sarees', href: '/sarees' },
    { label: 'Suits', href: '/suits' },
  ],
  'Wedding Style': [
    { label: 'Lehengas', href: '/lehengas' },
    { label: 'Sarees', href: '/sarees' },
    { label: 'Suits', href: '/suits' },
  ],
  'Festival Guide': [
    { label: 'Lehengas', href: '/lehengas' },
    { label: 'Suits', href: '/suits' },
  ],
  'Care & Styling': [
    { label: 'Sarees', href: '/sarees' },
    { label: 'Suits', href: '/suits' },
  ],
};

const postShopCta: Record<string, { eyebrow: string; heading: string; href: string; label: string }> = {
  'wedding-saree-for-mother-of-bride': { eyebrow: 'Shop the guide', heading: 'Compare sarees for the celebration.', href: '/sarees', label: 'Shop Sarees' },
  'wedding-guest-outfit-ideas': { eyebrow: 'Shop wedding guest looks', heading: 'Browse current outfits by ceremony and style.', href: '/collections/wedding-guest-outfits', label: 'Shop Wedding Guest Looks' },
  'accessorize-indian-ethnic-wear': { eyebrow: 'Complete the look', heading: 'Browse current jewelry styles.', href: '/jewelry', label: 'Shop Jewelry' },
  'fabric-guide-indian-ethnic-wear-georgette-silk-chiffon': { eyebrow: 'Compare current listings', heading: 'Use each product page to verify the exact fabric.', href: '/collections', label: 'Browse Collections' },
  'styling-indian-ethnic-wear-festive-occasions-abroad': { eyebrow: 'Shop festive looks', heading: 'Browse current occasionwear for U.S. celebrations.', href: '/collections', label: 'Shop Occasionwear' },
  'lehenga-vs-sharara-vs-anarkali-comparison': { eyebrow: 'Compare the silhouettes', heading: 'Start with current lehengas and suits.', href: '/lehengas', label: 'Shop Lehengas' },
  'how-to-drape-saree-beginner-guide': { eyebrow: 'Ready to choose a saree?', heading: 'Browse current sarees and verify included pieces.', href: '/sarees', label: 'Shop Sarees' },
  'how-to-choose-salwar-kameez-body-type': { eyebrow: 'Shop with fit confidence', heading: 'Compare your measurements with current suit options.', href: '/suits', label: 'Shop Suits' },
  'sherwani-vs-jodhpuri-vs-bandhgala-groom-guide': { eyebrow: 'Shop the menswear edit', heading: 'Browse current groom and occasion styles.', href: '/menswear', label: 'Shop Menswear' },
  'custom-bridesmaid-wedding-guest-lehenga-online-usa': { eyebrow: 'Shop customizable occasionwear', heading: 'Browse designs with currently verified customization options.', href: '/collections/customizable-indian-outfits', label: 'Shop Customizable Outfits' },
  'custom-deep-neckline-elbow-sleeve-saree-blouse-online-usa': { eyebrow: 'Check current options', heading: 'Start with outfits whose product pages identify customization.', href: '/collections/customizable-indian-outfits', label: 'Shop Customizable Outfits' },
  'sharara-vs-gharara-difference': { eyebrow: 'Compare both silhouettes', heading: 'Browse current sharara and gharara suits.', href: '/collections/sharara-suits', label: 'Shop Sharara Suits' },
  'ready-to-ship-vs-made-to-order-indian-outfits': { eyebrow: 'Shop by processing option', heading: 'Check each listing for its current processing status.', href: '/collections', label: 'Browse Current Catalog' },
  'does-a-saree-come-with-a-blouse': { eyebrow: 'Check current saree listings', heading: 'Compare included pieces before choosing a saree.', href: '/sarees', label: 'Shop Sarees' },
  'how-should-a-sherwani-fit-measurement-checklist': { eyebrow: 'Shop with measurements ready', heading: 'Browse current sherwanis and menswear.', href: '/menswear', label: 'Shop Menswear' },
  'how-to-buy-a-bridal-lehenga-online-checklist': { eyebrow: 'Use the checklist while you shop', heading: 'Compare current bridal lehengas listing by listing.', href: '/collections/bridal-lehengas', label: 'Shop Bridal Lehengas' },
  'indian-wedding-guest-outfits-under-100-usa': { eyebrow: 'Shop wedding guest looks', heading: 'Browse wedding guest outfits with U.S. delivery.', href: '/collections/wedding-guest-outfits', label: 'Shop Wedding Guest Outfits' },
  'what-to-wear-indian-sangeet-mehendi-usa': { eyebrow: 'Shop by wedding event', heading: 'Explore Sangeet and Mehendi outfits ready to ship.', href: '/collections/mehendi-outfits', label: 'Shop Mehendi & Sangeet Looks' },
};

const BlogPost = () => {
  const { slug } = useParams<{ slug: string }>();
  const [post, setPost] = useState<BlogPostType | undefined>(undefined);
  const [isDataLoading, setIsDataLoading] = useState(true);
  const [readingProgress, setReadingProgress] = useState(0);
  const [tocOpen, setTocOpen] = useState(true);

  useEffect(() => {
    import('@/data/blogPosts').then(m => {
      if (slug) {
        const found = m.getPostBySlug(slug);
        setPost(found);
      }
      setIsDataLoading(false);
    });
  }, [slug]);

  const handleScroll = useCallback(() => {
    const articleEl = document.getElementById('article-content');
    if (!articleEl) return;
    const rect = articleEl.getBoundingClientRect();
    const articleHeight = rect.height;
    const scrolledPast = -rect.top;
    const progress = Math.min(Math.max((scrolledPast / (articleHeight - window.innerHeight)) * 100, 0), 100);
    setReadingProgress(Math.round(progress));
  }, []);

  useEffect(() => {
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  // Sanitize blog HTML content to prevent XSS attacks.
  // Even though our blog content is authored internally, this protects against
  // supply-chain attacks if the content source is ever compromised.
  // NOTE: All hooks must be called before any conditional early returns
  // to comply with React's Rules of Hooks (fixes Error #310).
  const sanitizedContent = useMemo(
    () => DOMPurify.sanitize(stripPausedCustomizationLinks(post?.content ?? ''), {
      ALLOWED_TAGS: [
        'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'br', 'hr',
        'ul', 'ol', 'li', 'a', 'strong', 'em', 'b', 'i', 'u',
        'blockquote', 'pre', 'code', 'img', 'figure', 'figcaption',
        'table', 'thead', 'tbody', 'tr', 'th', 'td',
        'span', 'div', 'aside', 'sub', 'sup',
      ],
      ALLOWED_ATTR: [
        'href', 'target', 'rel', 'src', 'alt', 'title', 'class',
        'id', 'width', 'height', 'loading', 'decoding',
      ],
      ADD_ATTR: ['target'], // Allow target="_blank" for external links
    }),
    [post?.content]
  );

  // Extract h2 headings for TOC
  const tocItems: TocItem[] = useMemo(() => {
    if (!sanitizedContent) return [];
    const parser = new DOMParser();
    const doc = parser.parseFromString(sanitizedContent, 'text/html');
    const headings = doc.querySelectorAll('h2');
    const items: TocItem[] = [];
    headings.forEach((heading, index) => {
      const id = heading.id || `section-${index}`;
      if (!heading.id) {
        heading.id = id;
      }
      items.push({ id, text: heading.textContent || '' });
    });
    return items;
  }, [sanitizedContent]);

  // Inject IDs into h2 elements of sanitized content
  // Also inject loading="lazy" and decoding="async" on all inline images
  // for performance. The featured image (above the fold) is handled
  // separately with fetchPriority="high", so these inline images are
  // all below the fold and safe to lazy-load.
  const contentWithIds = useMemo(() => {
    if (!sanitizedContent) return '';
    let html = sanitizedContent;
    let h2Index = 0;
    html = html.replace(/<h2([^>]*)>/g, (_match, attrs) => {
      const existingIdMatch = attrs.match(/id="([^"]+)"/);
      if (existingIdMatch) return `<h2${attrs}>`;
      const id = `section-${h2Index}`;
      h2Index++;
      return `<h2 id="${id}"${attrs}>`;
    });
    // Inject lazy loading on inline <img> tags that don't already have it
    html = html.replace(/<img\s+(?![^>]*loading=)/g, '<img loading="lazy" decoding="async" ');
    return html;
  }, [sanitizedContent]);

  // Related category links based on post category and tags
  const relatedCategories = useMemo(() => {
    const links = categoryToShopLink[post?.category ?? ''] || [
      { label: 'Lehengas', href: '/lehengas' },
      { label: 'Sarees', href: '/sarees' },
      { label: 'Suits', href: '/suits' },
    ];
    // Deduplicate
    const seen = new Set<string>();
    return links.filter(l => {
      if (seen.has(l.href)) return false;
      seen.add(l.href);
      return true;
    });
  }, [post?.category]);

  if (isDataLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="flex items-center justify-center py-32">
          <div className="w-8 h-8 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
        </div>
        <Footer />
      </div>
    );
  }

  if (!post) {
    return <Navigate to="/blog" replace />;
  }

  // Estimate word count from stripped content
  const plainTextContent = stripHtml(post.content);
  const wordCount = plainTextContent.split(/\s+/).filter(Boolean).length;

  const articleSchema = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": post.title,
    "description": post.excerpt,
    "image": {
      "@type": "ImageObject",
      "url": post.image.startsWith("http") ? post.image : `https://luxemia.shop${post.image}`
    },
    "datePublished": post.publishedAt,
    "dateModified": post.updatedAt,
    "author": {
      "@type": "Organization",
      "name": "LuxeMia Editorial Team",
      "url": "https://luxemia.shop/authors/luxemia-editorial-team"
    },
    "publisher": {
      "@type": "Organization",
      "name": "LuxeMia",
      "logo": {
        "@type": "ImageObject",
        "url": "https://luxemia.shop/favicon.ico"
      }
    },
    "mainEntityOfPage": {
      "@id": `https://luxemia.shop/blog/${post.slug}`
    },
    "keywords": post.tags.join(", "),
    "inLanguage": "en-US",
    "genre": post.category,
    "wordCount": wordCount,
    "citation": post.sources.map(source => source.url),
    "isBasedOn": post.sources.map(source => ({
      "@type": "CreativeWork",
      "name": source.title,
      "publisher": { "@type": "Organization", "name": source.publisher },
      "url": source.url
    }))
  };

  const breadcrumbSchema = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    "itemListElement": [
      {
        "@type": "ListItem",
        "position": 1,
        "name": "Home",
        "item": "https://luxemia.shop"
      },
      {
        "@type": "ListItem",
        "position": 2,
        "name": "Blog",
        "item": "https://luxemia.shop/blog"
      },
      {
        "@type": "ListItem",
        "position": 3,
        "name": post.title,
        "item": `https://luxemia.shop/blog/${post.slug}`
      }
    ]
  };

  // Extract Q&A pairs from the post content for FAQPage schema.
  // Pattern: <h3>Question?</h3> followed by one or more <p>...</p> paragraphs.
  // This auto-generates FAQ rich result eligibility for any post that uses
  // the "Common Questions" H2 + H3 question + P answer structure.
  const extractFAQPairs = (html: string): { question: string; answer: string }[] => {
    const faqs: { question: string; answer: string }[] = [];
    // Match <h3>...</h3> followed by <p>...</p> (with optional whitespace/newlines between)
    // The H3 must look like a question (ends with ?)
    const pattern = /<h3[^>]*>([^<]+\?)<\/h3>\s*<p[^>]*>([\s\S]*?)<\/p>/gi;
    let match;
    while ((match = pattern.exec(html)) !== null && faqs.length < 20) {
      const question = match[1].trim();
      // Strip inline HTML tags from the answer for clean plain text
      const answerHtml = match[2].trim();
      const answerText = answerHtml
        .replace(/<[^>]+>/g, '')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/\s+/g, ' ')
        .trim();
      if (question.length > 10 && answerText.length > 30) {
        faqs.push({ question, answer: answerText });
      }
    }
    return faqs;
  };

  const faqPairs = extractFAQPairs(post.content);
  const faqSchema = faqPairs.length >= 3 ? {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    "mainEntity": faqPairs.map(faq => ({
      "@type": "Question",
      "name": faq.question,
      "acceptedAnswer": {
        "@type": "Answer",
        "text": faq.answer
      }
    }))
  } : null;

  const shareUrl = `https://luxemia.shop/blog/${post.slug}`;
  const isSizingArticle = /size|measurement|fit|plus-size/i.test(`${post.slug} ${post.title}`);
  const configuredShopCta = postShopCta[post.slug];
  const shopCta = (configuredShopCta && canPromoteCollection(configuredShopCta.href) ? configuredShopCta : null) || {
    eyebrow: 'Shop the guide',
    heading: 'Browse current Indian occasionwear.',
    href: '/collections',
    label: 'Browse Collections',
  };

  // Check if updated date differs from published date
  const showUpdatedDate = post.updatedAt && post.updatedAt !== post.publishedAt;

  const scrollToHeading = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <SEOHead
        // seoTitle/seoDescription are SERP-length head overrides only; the H1
        // and BlogPosting headline below keep post.title/post.excerpt. Passing
        // the bare value lets clampTitle append the ` | LuxeMia` suffix exactly
        // as the prerendered HTML does, instead of the old `| LuxeMia Blog`
        // input that clampTitle mangled into `… | Blog | LuxeMia`.
        title={post.seoTitle || post.title}
        description={post.seoDescription || post.excerpt}
        image={post.image}
        canonical={`https://luxemia.shop/blog/${post.slug}`}
      />
      <Helmet>
        <script type="application/ld+json">
          {JSON.stringify(articleSchema)}
        </script>
        <script type="application/ld+json">
          {JSON.stringify(breadcrumbSchema)}
        </script>
        {faqSchema && (
          <script type="application/ld+json">
            {JSON.stringify(faqSchema)}
          </script>
        )}
        {/* Preload real hero photos for LCP. Editorial cards use CSS only. */}
        {post.imagePresentation !== 'editorial' && (
          <link rel="preload" as="image" href={post.image} fetchPriority="high" />
        )}
        <meta property="article:published_time" content={post.publishedAt} />
        <meta property="article:modified_time" content={post.updatedAt} />
        <meta name="last-reviewed" content={post.factCheckedAt} />
        <meta property="article:author" content="LuxeMia Editorial Team" />
        <meta property="article:section" content={post.category} />
        {post.tags.map(tag => (
          <meta key={tag} property="article:tag" content={tag} />
        ))}
      </Helmet>
      <Header />
      
      <main className="pt-[88px] lg:pt-[130px]">
        {/* Reading Progress Bar */}
        <div className="fixed top-0 left-0 right-0 z-50 h-1 bg-muted/50">
          <div 
            className="h-full bg-primary transition-[width] duration-150 ease-out"
            style={{ width: `${readingProgress}%` }}
          />
        </div>

        {/* Breadcrumb */}
        <nav className="bg-muted/30 py-4 border-b border-border">
          <div className="container mx-auto px-4">
            <ol className="flex items-center gap-2 text-sm">
              <li><Link to="/" className="text-muted-foreground hover:text-primary">Home</Link></li>
              <li className="text-muted-foreground">/</li>
              <li><Link to="/blog" className="text-muted-foreground hover:text-primary">Blog</Link></li>
              <li className="text-muted-foreground">/</li>
              <li className="text-foreground truncate max-w-[200px]">{post.title}</li>
            </ol>
          </div>
        </nav>

        {/* Article Header */}
        <article className="py-12 lg:py-16">
          <div className="container mx-auto px-4">
            <div className="max-w-4xl mx-auto">
              {/* Back Button */}
              <Link 
                to="/blog" 
                className="inline-flex items-center gap-2 text-muted-foreground hover:text-primary mb-8 transition-colors"
              >
                <ArrowLeft className="w-4 h-4" />
                Back to Blog
              </Link>

              {/* Category & Meta */}
              <div className="flex items-center gap-2 mb-4">
                <Badge className="">{post.category}</Badge>
                <Badge variant="outline" className="flex items-center gap-1 text-xs">
                  <BookOpen className="w-3 h-3" />
                  {post.readTime} min read
                </Badge>
              </div>
              
              {/* Title */}
              <h1 className="text-3xl lg:text-4xl xl:text-5xl font-display font-bold text-foreground mb-6 leading-tight">
                {post.title}
              </h1>

              {/* Author & Date */}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted-foreground mb-2">
                <span className="flex items-center gap-2">
                  <User className="w-4 h-4" />
                  {(() => {
                    const authorProfile = getAuthorByName(post.author);
                    if (authorProfile) {
                      return (
                        <Link to={`/authors/${authorProfile.slug}`} className="hover:text-primary hover:underline transition-colors">
                          {authorProfile.name}
                        </Link>
                      );
                    }
                    return <span>{post.author}</span>;
                  })()}
                </span>
                {(() => {
                  const categoryGroup = getBlogCategoryGroup(post.slug);
                  if (categoryGroup) {
                    return (
                      <Link
                        to={`/blog/${categoryGroup.slug}`}
                        className="flex items-center gap-1 text-primary hover:underline"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        {categoryGroup.name}
                      </Link>
                    );
                  }
                  return null;
                })()}
                <span className="flex items-center gap-2">
                  <Calendar className="w-4 h-4" />
                  {formatDateOnly(post.publishedAt)}
                </span>
                <span className="flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  {post.readTime} min read
                </span>
              </div>
              {/* Last Updated Date */}
              {showUpdatedDate && (
                <p className="flex items-center gap-2 text-sm text-muted-foreground mb-8">
                  <RefreshCw className="w-3.5 h-3.5" />
                  Last updated: {formatDateOnly(post.updatedAt)}
                </p>
              )}

              <p className="mb-8 flex items-center gap-2 text-sm text-muted-foreground">
                <BadgeCheck className="h-4 w-4 text-primary" />
                Fact-checked against the sources below on {formatDateOnly(post.factCheckedAt)}
              </p>

              {/* Featured Image */}
              <div className="aspect-[16/9] rounded-lg overflow-hidden mb-6">
                <BlogPostVisual post={post} variant="hero" />
              </div>

              {/* Article Summary Box */}
              <div className="mb-10 border-l-4 border-primary bg-primary/5 rounded-r-lg px-5 py-4">
                <p className="text-sm font-semibold text-foreground mb-1">Article Summary</p>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {post.excerpt}
                </p>
              </div>

              {post.slug === 'indian-to-us-clothing-size-conversion-guide' ? <SizingNextSteps /> : <aside className="mb-10 rounded-xl border border-primary/20 bg-gradient-to-br from-primary/10 via-background to-primary/5 p-5 sm:p-6" aria-label="Shop LuxeMia styles related to this guide">
                <p className="mb-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
                  {shopCta.eyebrow}
                </p>
                <h2 className="mb-2 text-xl font-display font-semibold text-foreground">
                  {shopCta.heading}
                </h2>
                <p className="mb-5 text-sm leading-relaxed text-muted-foreground">
                  Check the exact listing for fabric or materials, included pieces, stitching status, size options, price and current availability. Review current destinations, rates and timing on the{' '}
                  <Link to="/shipping" className="font-medium text-primary hover:underline">
                    shipping page
                  </Link>.
                </p>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <Button asChild>
                    <Link to={shopCta.href} className="gap-2">
                      <ShoppingBag className="h-4 w-4" />
                      {shopCta.label}
                    </Link>
                  </Button>
                  <Button variant="outline" asChild>
                    <a
                      href={isSizingArticle
                        ? 'https://wa.me/12153419990?text=Hi%20LuxeMia%2C%20I%20need%20help%20clarifying%20the%20listed%20size%20before%20I%20order.'
                        : 'https://wa.me/12153419990?text=Hi%20LuxeMia%2C%20I%20have%20a%20question%20about%20a%20product%20before%20I%20order.'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="gap-2"
                    >
                      <MessageCircle className="h-4 w-4" />
                      {isSizingArticle ? 'Ask About Sizing' : 'Ask Before Ordering'}
                    </a>
                  </Button>
                </div>
              </aside>}

              {/* Table of Contents */}
              {tocItems.length > 0 && (
                <div className="mb-10">
                  <Collapsible open={tocOpen} onOpenChange={setTocOpen}>
                    <CollapsibleTrigger asChild>
                      <button className="flex items-center gap-2 text-sm font-semibold text-foreground hover:text-primary transition-colors w-full text-left mb-3">
                        <List className="w-4 h-4" />
                        Table of Contents
                        <ChevronRight className={`w-4 h-4 transition-transform ${tocOpen ? 'rotate-90' : ''}`} />
                      </button>
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <nav aria-label="Table of contents" className="rounded-lg border border-border bg-muted/30 p-4">
                        <ol className="space-y-2">
                          {tocItems.map((item, index) => (
                            <li key={item.id}>
                              <button
                                onClick={() => scrollToHeading(item.id)}
                                className="text-sm text-muted-foreground hover:text-primary transition-colors text-left flex items-start gap-2"
                              >
                                <span className="text-xs text-muted-foreground/60 mt-0.5 shrink-0">{index + 1}.</span>
                                <span>{item.text}</span>
                              </button>
                            </li>
                          ))}
                        </ol>
                      </nav>
                    </CollapsibleContent>
                  </Collapsible>
                </div>
              )}

              {/* Content */}
              {post.featuredProducts?.length && contentWithIds.includes('<div id="featured-shop-picks"></div>') ? (() => {
                const [beforeProducts, ...restParts] = contentWithIds.split('<div id="featured-shop-picks"></div>');
                const afterProducts = restParts.join('');
                return (
                  <div id="article-content">
                    <div
                      className="prose prose-lg max-w-none prose-headings:font-display prose-headings:font-semibold prose-h2:text-2xl prose-h3:text-xl prose-p:text-muted-foreground prose-li:text-muted-foreground prose-a:text-primary prose-strong:text-foreground"
                      dangerouslySetInnerHTML={{ __html: beforeProducts }}
                    />
                    <BlogEmbeddedProducts
                      products={post.featuredProducts}
                      heading={post.featuredProductsHeading}
                      subheading={post.featuredProductsSubheading}
                    />
                    {afterProducts && (
                      <div
                        className="prose prose-lg max-w-none prose-headings:font-display prose-headings:font-semibold prose-h2:text-2xl prose-h3:text-xl prose-p:text-muted-foreground prose-li:text-muted-foreground prose-a:text-primary prose-strong:text-foreground"
                        dangerouslySetInnerHTML={{ __html: afterProducts }}
                      />
                    )}
                  </div>
                );
              })() : (
                <>
                  <div
                    id="article-content"
                    className="prose prose-lg max-w-none prose-headings:font-display prose-headings:font-semibold prose-h2:text-2xl prose-h3:text-xl prose-p:text-muted-foreground prose-li:text-muted-foreground prose-a:text-primary prose-strong:text-foreground"
                    dangerouslySetInnerHTML={{ __html: contentWithIds }}
                  />
                  {post.featuredProducts?.length ? (
                    <BlogEmbeddedProducts
                      products={post.featuredProducts}
                      heading={post.featuredProductsHeading}
                      subheading={post.featuredProductsSubheading}
                    />
                  ) : null}
                </>
              )}

              {(post.slug === 'indian-to-us-clothing-size-conversion-guide' || post.slug === 'indian-wedding-terms-glossary-50-events-rituals-roles') && <ShopTheLook />}

              <section className="mt-10 rounded-xl border border-border bg-muted/20 p-5 sm:p-6" aria-labelledby="article-sources-heading">
                <div className="mb-3 flex items-center gap-2">
                  <BadgeCheck className="h-5 w-5 text-primary" />
                  <h2 id="article-sources-heading" className="text-xl font-display font-semibold text-foreground">
                    Sources and review basis
                  </h2>
                </div>
                <p className="mb-4 text-sm leading-relaxed text-muted-foreground">
                  Sources were checked on {formatDateOnly(post.factCheckedAt)}. Brand-owned sources are identified by publisher and are attributed as brand claims in the article.
                </p>
                <ul className="space-y-3">
                  {post.sources.map(source => (
                    <li key={source.url}>
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-start gap-2 text-sm font-medium text-primary hover:underline"
                      >
                        <span>
                          {source.title}
                          <span className="block font-normal text-muted-foreground">{source.publisher}</span>
                        </span>
                        <ExternalLink className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              </section>

              {/* Tags */}
              <div className="mt-10 pt-8 border-t border-border">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-medium text-foreground">Tags:</span>
                  {post.tags.map(tag => (
                    <Badge key={tag} variant="outline" className="text-xs">
                      {tag}
                    </Badge>
                  ))}
                </div>
              </div>

              {/* Related Categories */}
              <div className="mt-8 pt-8 border-t border-border">
                <h3 className="text-sm font-semibold text-foreground mb-3">Shop Related Categories</h3>
                <div className="flex flex-wrap gap-3">
                  {relatedCategories.map(cat => (
                    <Link
                      key={cat.href}
                      to={cat.href}
                      className="inline-flex items-center gap-1.5 rounded-md border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-primary/10 hover:border-primary/30 hover:text-primary transition-colors"
                    >
                      {cat.label}
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  ))}
                </div>
              </div>

              {/* Share */}
              <div className="mt-8 pt-8 border-t border-border">
                <div className="flex flex-wrap items-center gap-4">
                  <span className="text-sm font-medium text-foreground flex items-center gap-2">
                    <Share2 className="w-4 h-4" />
                    Share this article:
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      asChild
                    >
                      <a 
                        href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2"
                      >
                        <Facebook className="w-4 h-4" />
                        Facebook
                      </a>
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      asChild
                    >
                      <a 
                        href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent(post.title)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2"
                      >
                        <Twitter className="w-4 h-4" />
                        Twitter
                      </a>
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </article>

        {/* Related Articles — uses Utsavpedia-style category system */}
        <section className="py-12 lg:py-16 bg-muted/30">
          <div className="container mx-auto px-4 max-w-5xl">
            <RelatedArticles currentSlug={post.slug} limit={3} />
          </div>
        </section>

        {/* CTA */}
        <section className="py-12 lg:py-16 bg-primary/5">
          <div className="container mx-auto px-4 text-center">
            <h2 className="text-2xl font-display font-semibold text-foreground mb-4">
              Explore Our Collections
            </h2>
            <p className="text-muted-foreground mb-6 max-w-xl mx-auto">
              Discover beautiful pieces inspired by these fashion trends
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <Button asChild>
                <Link to="/lehengas">Shop Lehengas</Link>
              </Button>
              <Button variant="outline" asChild>
                <Link to="/sarees">Shop Sarees</Link>
              </Button>
            </div>
          </div>
        </section>
      </main>
      
      <Footer />
    </div>
  );
};

export default BlogPost;
