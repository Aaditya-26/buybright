/**
 * BuyBright 3-Banner Asymmetric Promotional Showcase Component.
 * Unified CSS Grid layout showcasing top marketplace collections:
 * - Card 1 (Top-Left): Electronics & Audio
 * - Card 2 (Bottom-Left): Beauty & Personal Care
 * - Card 3 (Right Spanned): Fashion & Apparel
 */

import React from 'react';
import { Link } from 'react-router-dom';
import type { ShowcaseItem } from '../../types';

interface ShowcaseCardsProps {
  id?: string;
  items?: ShowcaseItem[];
  banners?: {
    image: string;
    alt: string;
    title: string;
    link?: string;
  }[];
}

export const ShowcaseCards: React.FC<ShowcaseCardsProps> = ({ id = 'showcase', items, banners }) => {
  const b1 = banners?.[0] || {
    image: items?.[0]?.image || 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=900&auto=format&fit=crop&q=80',
    alt: 'Studio Wireless Audio & Smart Electronics',
    title: 'Shop Wireless Headphones & Tech Gear',
    link: '/shop?category=electronics',
  };

  const b2 = banners?.[1] || {
    image: items?.[1]?.image || 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=900&auto=format&fit=crop&q=80',
    alt: 'Everyday Skincare & Personal Care Essentials',
    title: 'Explore Beauty & Personal Care Deals',
    link: '/shop?category=beauty',
  };

  const b3 = banners?.[2] || {
    image: items?.[2]?.image || 'https://images.unsplash.com/photo-1445205170230-053b83016050?w=900&auto=format&fit=crop&q=80',
    alt: 'Curated Fashion, Footwear & Accessories',
    title: 'Shop Trending Fashion & Apparel',
    link: '/shop?category=fashion',
  };

  return (
    <section className="section promo-showcase-section" id={id}>
      <div className="promo-showcase-container">
        {/* 1. Card 1 (Top Left) */}
        <Link
          to={b1.link || '/shop'}
          className="promo-banner-card banner-medicept"
          title={b1.title}
        >
          <img
            src={b1.image}
            alt={b1.alt}
            loading="lazy"
          />
          <div className="promo-card-hover-overlay">
            <span className="btn-hover-shop">
              <span>SHOP NOW</span>
              <i className="fa-solid fa-arrow-right" />
            </span>
          </div>
        </Link>

        {/* 2. Card 2 (Bottom Left) */}
        <Link
          to={b2.link || '/shop'}
          className="promo-banner-card banner-flufic"
          title={b2.title}
        >
          <img
            src={b2.image}
            alt={b2.alt}
            loading="lazy"
          />
          <div className="promo-card-hover-overlay">
            <span className="btn-hover-shop">
              <span>SHOP NOW</span>
              <i className="fa-solid fa-arrow-right" />
            </span>
          </div>
        </Link>

        {/* 3. Card 3 (Right Full Height Span) */}
        <Link
          to={b3.link || '/shop'}
          className="promo-banner-card banner-3mespe"
          title={b3.title}
        >
          <img
            src={b3.image}
            alt={b3.alt}
            loading="lazy"
          />
          <div className="promo-card-hover-overlay">
            <span className="btn-hover-shop">
              <span>SHOP NOW</span>
              <i className="fa-solid fa-arrow-right" />
            </span>
          </div>
        </Link>
      </div>
    </section>
  );
};
