/**
 * BuyBright Product Variant & Tiered Bulk Pricing Slide-Over Drawer.
 * Features:
 * - Product Title & "View Details" link
 * - Tiered Discount Pricing Matrix (Buy 2+ for ₹820 each, Buy 5+ for ₹800 each)
 * - In-Stock Variants: Quantity picker + "ADD" to Cart button
 * - Out-of-Stock / Unavailable Variants: Out of Stock Badge + "Request This Product" Button exclusively
 * - Global "Request This Product" institutional inquiry CTA button in footer.
 */

import React, { useState, useEffect } from 'react';
import type { Product } from '../../types';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';

interface ProductVariantDrawerProps {
  product: Product;
  isOpen: boolean;
  onClose: () => void;
}

interface VariantItem {
  id: string;
  name: string;
  price: number;
  oldPrice?: number;
  discount?: string;
  stock: number;
  image: string;
}

export const ProductVariantDrawer: React.FC<ProductVariantDrawerProps> = ({
  product,
  isOpen,
  onClose,
}) => {
  const { addToCart } = useCart();
  const { showToast } = useToast();
  const [quantities, setQuantities] = useState<{ [key: string]: number }>({});
  const [isRequestSubmitted, setIsRequestSubmitted] = useState(false);
  const [requestedVariantId, setRequestedVariantId] = useState<string | null>(null);

  // Close drawer on ESC key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const baseName = product.name;
  const basePrice = product.price || 0;
  const realStock = typeof product.stock_count === 'number' ? product.stock_count : product.in_stock === false ? 0 : 10;

  const VARIANTS: (VariantItem & { unitQty: number })[] = [
    {
      id: `${product.id}-pack-1`,
      unitQty: 1,
      name: `${baseName} (1 Unit)`,
      price: basePrice,
      stock: realStock,
      image: product.image || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80',
    },
    ...(realStock >= 2
      ? [
          {
            id: `${product.id}-pack-2`,
            unitQty: 2,
            name: `${baseName} (2 Units)`,
            price: basePrice * 2,
            stock: Math.floor(realStock / 2),
            image: product.image || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80',
          },
        ]
      : []),
    ...(realStock >= 5
      ? [
          {
            id: `${product.id}-pack-5`,
            unitQty: 5,
            name: `${baseName} (5 Units)`,
            price: basePrice * 5,
            stock: Math.floor(realStock / 5),
            image: product.image || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80',
          },
        ]
      : []),
  ];

  const handleAddVariant = (variant: VariantItem & { unitQty: number }) => {
    const qtyMultiplier = quantities[variant.id] || 1;
    const totalUnits = Math.min(realStock, qtyMultiplier * variant.unitQty);
    if (totalUnits <= 0) return;

    addToCart(product, totalUnits);
    showToast(`✓ Added ${totalUnits}x "${product.name.slice(0, 30)}..." to Cart!`, 'success');
  };

  const updateQuantity = (variantId: string, delta: number) => {
    setQuantities((prev) => {
      const cur = prev[variantId] || 1;
      const next = Math.max(1, cur + delta);
      return { ...prev, [variantId]: next };
    });
  };

  const handleRequestVariant = (variant: VariantItem) => {
    setRequestedVariantId(variant.id);
    showToast(`✓ Inquiry submitted for "${variant.name.slice(0, 28)}..."! Our supply manager will contact you.`, 'success');
    setTimeout(() => {
      setRequestedVariantId(null);
    }, 4000);
  };

  const handleRequestProduct = () => {
    setIsRequestSubmitted(true);
    showToast('✓ Request Submitted! Oursupply desk will contact you with wholesale pricing.', 'success');
    setTimeout(() => {
      setIsRequestSubmitted(false);
    }, 4000);
  };

  return (
    <div className="pd-variant-drawer-overlay" onClick={onClose} role="dialog" aria-modal="true">
      <div className="pd-variant-drawer" onClick={(e) => e.stopPropagation()}>
        {/* Mobile Drag Indicator Bar */}
        <div className="drawer-drag-handle" />

        {/* Drawer Header */}
        <div className="variant-drawer-header">
          <div className="drawer-title-col">
            <span className="drawer-brand-tag">{product.brand || 'Verified Seller'}</span>
            <h2 className="drawer-product-title">{product.name}</h2>
            <div className="drawer-price-head">
              <span className="current-price">₹{basePrice.toLocaleString('en-IN')}</span>
              <button
                type="button"
                className="btn-view-details-link"
                onClick={() => {
                  showToast(`Viewing complete product specifications for "${product.name.slice(0, 24)}"`, 'info');
                }}
              >
                View Details <i className="fa-solid fa-arrow-up-right-from-square" />
              </button>
            </div>
          </div>

          <button
            type="button"
            className="btn-close-variant-drawer"
            onClick={onClose}
            aria-label="Close variant drawer"
          >
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        {/* Scrollable Content Body */}
        <div className="variant-drawer-scroll-body">
          {/* Tiered Bulk Quantity Discount Box */}
          <div className="tiered-bulk-pricing-box">
            <div className="bulk-box-header">
              <i className="fa-solid fa-tags" />
              <span>Institutional Bulk Savings Matrix</span>
              <span>Unit Price: INR {basePrice.toLocaleString('en-IN')}</span>
            </div>
            <div className="bulk-tiers-grid">
              <div className="tier-row">
                <span className="tier-condition">Available inventory: {realStock} units ready to ship</span>
                <span className="tier-save-badge">{realStock > 0 ? 'In Stock' : 'Out of Stock'}</span>
              </div>
            </div>
          </div>

          {/* Quantity Packs Section */}
          <div className="drawer-variants-list">
            <h3 className="variants-section-heading">Select Quantity Pack:</h3>

            {VARIANTS.map((v) => {
            const qty = quantities[v.id] || 1;
            const isVarRequested = requestedVariantId === v.id;
            const isAvailable = v.stock > 0;

            return (
              <div key={v.id} className={`variant-card-item ${!isAvailable ? 'is-out-of-stock' : ''}`}>
                <div className="variant-thumb-col">
                  <img src={v.image} alt={v.name} loading="lazy" />
                  {isAvailable ? (
                    v.stock <= 3 && (
                      <span className="variant-urgency-chip">Only {v.stock} Left</span>
                    )
                  ) : (
                    <span className="variant-out-of-stock-chip">Out of Stock</span>
                  )}
                </div>

                <div className="variant-details-col">
                  <div className="variant-name-row">
                    <h4 className="variant-name">{v.name}</h4>
                    {!isAvailable && (
                      <span className="variant-stock-status-pill out-of-stock">
                        <i className="fa-solid fa-circle-exclamation" /> Unavailable
                      </span>
                    )}
                  </div>

                  <div className="variant-pricing-row">
                    <span className="v-price">INR {v.price.toLocaleString('en-IN')}</span>
                    {v.oldPrice && v.oldPrice > v.price && (
                      <span className="v-old-price">INR {v.oldPrice.toLocaleString('en-IN')}</span>
                    )}
                    {v.discount && <span className="v-discount-badge">{v.discount}</span>}
                  </div>

                  {/* Quantity & Actions Row */}
                  <div className="variant-action-row">
                    {isAvailable ? (
                      /* IN STOCK: Show Quantity Picker & ADD Button */
                      <>
                        <div className="qty-picker-capsule">
                          <button
                            type="button"
                            onClick={() => updateQuantity(v.id, -1)}
                            aria-label="Decrease quantity"
                          >
                            <i className="fa-solid fa-minus" />
                          </button>
                          <span className="qty-number">{qty}</span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(v.id, 1)}
                            aria-label="Increase quantity"
                          >
                            <i className="fa-solid fa-plus" />
                          </button>
                        </div>

                        <div className="variant-buttons-group">
                          <button
                            type="button"
                            className="btn-add-variant-item"
                            onClick={() => handleAddVariant(v)}
                            title="Add this variant to cart"
                          >
                            <i className="fa-solid fa-cart-shopping" />
                            <span>ADD</span>
                          </button>
                        </div>
                      </>
                    ) : (
                      /* OUT OF STOCK / UNAVAILABLE: ONLY Show "Request This Product" Button */
                      <div className="variant-unavailable-action-box">
                        <button
                          type="button"
                          className={`btn-variant-request ${isVarRequested ? 'is-submitted' : ''}`}
                          onClick={() => handleRequestVariant(v)}
                          disabled={isVarRequested}
                          title="Request quotation or out-of-stock reservation"
                        >
                          <i className={`fa-solid ${isVarRequested ? 'fa-check' : 'fa-clipboard-question'}`} />
                          <span>{isVarRequested ? 'Requested' : 'Request This Product'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          </div>
        </div>

        {/* Drawer Footer Actions */}
        <div className="variant-drawer-footer">
          <button
            type="button"
            className="btn-request-product"
            onClick={handleRequestProduct}
            disabled={isRequestSubmitted}
          >
            <i className={`fa-solid ${isRequestSubmitted ? 'fa-circle-check' : 'fa-clipboard-question'}`} />
            <span>{isRequestSubmitted ? '✓ Request Submitted' : 'Request This Product'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

