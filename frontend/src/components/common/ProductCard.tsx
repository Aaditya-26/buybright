/**
 * BuyBright Reusable Product Card Component.
 * Features:
 * - Top-left tags: Sale (Discount) and Bestseller
 * - Top-right action tools: Wishlist, Compare, Search Preview
 * - Bottom-Right of Image: Floating distinct "ADD" badge button displaying stock quantity (e.g. "2 Left", "5 Left")
 *   -> Clicking it opens the ProductVariantDrawer (Rubber Dam Sheet variants, bulk tiers, Request This Product)
 * - Full-width bottom "Add to Cart" procurement button intact as requested
 */

import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Product, ViewMode } from '../../types';
import { useCart } from '../../context/CartContext';
import { useWishlist } from '../../context/WishlistContext';
import { useToast } from '../../context/ToastContext';
import { Rating } from './Rating';
import { Badge } from './Badge';
import { QuickViewModal } from './QuickViewModal';
import { ProductVariantDrawer } from './ProductVariantDrawer';
import { SimilarProductsModal } from './SimilarProductsModal';
import { getProductExpiryDate } from '../../utils/formatters';

interface ProductCardProps {
  product: Product;
  brandColor?: string;
  viewMode?: ViewMode;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product, brandColor, viewMode = 'grid' }) => {
  const { addToCart } = useCart();
  const { isInWishlist, toggleWishlist } = useWishlist();
  const { showToast } = useToast();
  const isWishlisted = isInWishlist(product.id);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isVariantDrawerOpen, setIsVariantDrawerOpen] = useState(false);
  const [isSimilarModalOpen, setIsSimilarModalOpen] = useState(false);

  // Stock & Options count for marketplace product variants (e.g. 2 options, 3 options, 4 options)
  // Actual inventory count from backend product payload
  const stockCount = typeof product.stock_count === 'number' ? product.stock_count : product.in_stock === false ? 0 : 10;

  // Bright Points estimate based on default rule (1 pt per 100 INR)
  const brightPoints = Math.floor(product.price / 100);

  const expiryDate = getProductExpiryDate(product);

  // Discount badge ONLY when genuine old_price > price exists on product
  const discountText =
    product.discount ||
    (product.old_price && product.old_price > product.price
      ? `${Math.round(((product.old_price - product.price) / product.old_price) * 100)}% Off`
      : null);

  const handleWishlist = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleWishlist(product);
  };

  const handleOpenPreview = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsPreviewOpen(true);
  };

  const handleOpenVariantDrawer = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsVariantDrawerOpen(true);
  };

  const handleOpenSimilarModal = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsSimilarModalOpen(true);
  };

  const handleAddToCart = (e: React.MouseEvent) => {
    e.stopPropagation();
    addToCart(product, 1);
    showToast(`✓ Added "${product.name.slice(0, 22)}..." to Cart!`, 'success');
  };

  return (
    <>
      <div className={`product-card ${viewMode === 'list' ? 'is-list-card' : ''}`}>
        {/* Product Media & Image Badges */}
        <div className="product-media">
          {/* Top-Left Sale & Bestseller Badges */}
          {discountText && <Badge variant="sale">{discountText}</Badge>}
          {product.is_bestseller && <Badge variant="bestseller">Bestseller</Badge>}

          {/* Floating Hover Action Tool Stack (Top-Right) */}
          <div className="product-card-actions-stack">
            {/* 1. Wishlist Button */}
            <button
              type="button"
              className={`card-action-circle-btn ${isWishlisted ? 'active-wishlist' : ''}`}
              onClick={handleWishlist}
              title={isWishlisted ? 'Remove from Wishlist' : 'Add to Wishlist'}
              aria-label="Wishlist toggle"
            >
              <i className={isWishlisted ? 'fa-solid fa-heart' : 'fa-regular fa-heart'} />
            </button>

            {/* 2. Search / Preview Button */}
            <button
              type="button"
              className="card-action-circle-btn preview-search-btn"
              onClick={handleOpenPreview}
              title="Quick Preview Details"
              aria-label={`Preview ${product.name}`}
            >
              <i className="fa-solid fa-magnifying-glass-plus" />
            </button>
          </div>

          <Link to={`/shop/${product.id}`} className="product-card-img-link" title={`View details for ${product.name}`}>
            <img
              src={product.image}
              alt={product.name}
              loading="lazy"
              decoding="async"
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.dataset.fallbackApplied) {
                  img.dataset.fallbackApplied = '1';
                  img.src = 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80';
                }
              }}
            />
          </Link>

          {/* Floating Stock & Quick-Add Badge on Bottom-Right of Image */}
          <div
            className="floating-image-add-badge"
            onClick={handleOpenVariantDrawer}
            title={`Quick quantity selector (${stockCount} in stock)`}
          >
            <span className="floating-stock-tag">
              <i className="fa-solid fa-box" />
              {stockCount > 0 ? `${stockCount} In Stock` : 'Out of Stock'}
            </span>
            <button
              type="button"
              className="btn-floating-add"
              onClick={handleOpenVariantDrawer}
              aria-label={`Quick add quantities for ${product.name}`}
              disabled={stockCount <= 0}
            >
              <span>QTY</span>
              <i className="fa-solid fa-plus" />
            </button>
          </div>
        </div>

        {/* Product Info */}
        <div className="product-info">
          <div className="product-info-primary">
            <div className="product-brand" style={brandColor ? { color: brandColor } : undefined}>
              {product.brand}
            </div>

            {/* Star Rating */}
            <Rating rating={product.rating} reviewsCount={product.reviews_count} />

            {/* Product Title Linked to Detail */}
            <h3 className="product-name" title={product.name}>
              <Link to={`/shop/${product.id}`} className="product-title-link">
                {product.name}
              </Link>
            </h3>

            {/* Stock Availability Badge */}
            <div className="product-delivery-badge badge-delivery-standard">
              <i className="fa-solid fa-truck-fast" />
              <span>
                {stockCount > 0 ? <>In Stock: <strong>{stockCount} units</strong></> : <strong>Out of Stock</strong>}
              </span>
            </div>

            {/* Optional Expiry Date Badge only when product actually defines one */}
            {expiryDate && (
              <div className="product-expiry-badge">
                <span className="expiry-icon-wrap">
                  <i className="fa-regular fa-calendar-check" />
                </span>
                <span className="expiry-label">Exp:</span>
                <strong className="expiry-val">{expiryDate}</strong>
              </div>
            )}

            {/* Bright Points Loyalty Rewards Badge */}
            {brightPoints > 0 && (
              <div
                className="product-bright-points-badge"
                title={`Earn approx. ${brightPoints} Bright Points on this purchase`}
              >
                <span className="bright-points-coin-wrap">
                  <i className="fa-solid fa-coins" />
                </span>
                <span className="bright-points-text">Bright Points:</span>
                <span className="bright-points-val">{brightPoints}</span>
              </div>
            )}
          </div>

          <div className="product-info-actions">
            {/* Price Row */}
            <div className="product-price-row">
              <span className="product-price">INR {product.price.toLocaleString('en-IN')}</span>
              {product.old_price && (
                <span className="product-price-old">
                  INR {product.old_price.toLocaleString('en-IN')}
                </span>
              )}
            </div>

            {/* Standard Add To Cart CTA Button */}
            <button
              type="button"
              className="btn-add-cart"
              onClick={handleAddToCart}
              aria-label={`Add ${product.name} to cart`}
            >
              <i className="fa-solid fa-cart-shopping" />
              <span>Add to Cart</span>
            </button>

            {/* Dynamic Blinking "View Similar" Button */}
            <button
              type="button"
              className="btn-view-similar-blinking"
              onClick={handleOpenSimilarModal}
              title={`View similar & alternative marketplace products for ${product.name}`}
              aria-label={`View similar products for ${product.name}`}
            >
              <span className="live-blink-orb" />
              <i className="fa-solid fa-wand-magic-sparkles blink-icon-sparkle" />
              <span>View Similar</span>
            </button>
          </div>
        </div>
      </div>


      {/* Quick Search Preview Modal */}
      <QuickViewModal
        product={product}
        isOpen={isPreviewOpen}
        onClose={() => setIsPreviewOpen(false)}
      />

      {/* Product Variant & Bulk Pricing Slide-Over Drawer */}
      <ProductVariantDrawer
        product={product}
        isOpen={isVariantDrawerOpen}
        onClose={() => setIsVariantDrawerOpen(false)}
      />

      {/* Similar & Alternative Products Modal */}
      <SimilarProductsModal
        product={product}
        isOpen={isSimilarModalOpen}
        onClose={() => setIsSimilarModalOpen(false)}
      />
    </>
  );
};
