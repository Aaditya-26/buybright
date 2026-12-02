/**
 * BuyBright Promotional Banners Grid Component (Second Advertisement - Limit 3).
 * Features:
 * - Up to 3 responsive promotional banners with custom target links
 * - Hover "SHOP NOW" overlay with smooth elevation
 */

import React from 'react';
import { Link } from 'react-router-dom';

interface PromoBannerItem {
  image: string;
  alt: string;
  title: string;
  link?: string;
  order?: number;
}

interface PromoBannersProps {
  id?: string;
  banners?: PromoBannerItem[];
}

export const PromoBanners: React.FC<PromoBannersProps> = ({ id = 'promo-banners', banners }) => {
  const defaultBanners: PromoBannerItem[] = [
    {
      image: 'https://images.unsplash.com/photo-1498049794561-7780e7231661?w=900&auto=format&fit=crop&q=80',
      alt: 'BuyBright Consumer Electronics & Smart Devices',
      title: 'Shop Consumer Electronics & Smart Tech',
      link: '/shop?category=electronics',
      order: 1,
    },
    {
      image: 'https://images.unsplash.com/photo-1556911220-e15b29be8c8f?w=900&auto=format&fit=crop&q=80',
      alt: 'Modern Home & Kitchen Essentials',
      title: 'Upgrade Home Appliances & Kitchenware',
      link: '/shop?category=home-kitchen',
      order: 2,
    },
    {
      image: 'https://images.unsplash.com/photo-1517838277536-f5f99be501cd?w=900&auto=format&fit=crop&q=80',
      alt: 'Sports, Fitness & Active Gear',
      title: 'Explore Sports Gear & Fitness Essentials',
      link: '/shop?category=sports',
      order: 3,
    },
  ];

  const activeBanners = (banners && banners.length > 0 ? banners : defaultBanners).slice(0, 3);

  return (
    <section className="section dual-promo-banner-section" id={id}>
      <div
        className={`dual-promo-container ${activeBanners.length === 3 ? 'promo-cols-3' : ''}`}
      >
        {activeBanners.map((b, idx) => (
          <Link
            key={idx}
            to={b.link || '/shop'}
            className="dual-promo-card"
            title={b.title}
          >
            <img
              src={b.image}
              alt={b.alt || b.title}
              loading="lazy"
            />
            <div className="dual-promo-hover-overlay">
              <span className="btn-hover-shop">
                <span>SHOP NOW</span>
                <i className="fa-solid fa-arrow-right" />
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
};

