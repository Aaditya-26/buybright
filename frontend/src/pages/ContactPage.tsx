/**
 * BuyBright Dedicated Contact Us Page View.
 * Implements:
 * 1. Breadcrumbs & Modern Marketplace Hero Header with Live Support Status
 * 2. 4 Fast-Action Communication Channel Cards (Call, WhatsApp, Email, Hubs)
 * 3. Interactive Multi-Category Inquiry & Bulk RFQ Form with Validation & Instant Confirmation
 * 4. Marketplace Concierge & Strategic Logistics Depot Highlights
 * 5. Interactive Categorized FAQ Accordion
 * 6. Responsive Map & Hub Location Suite
 * 7. Fast-Track WhatsApp CTA Banner
 */

import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../context/ToastContext';
import { communityService } from '../services/communityService';
import { SEO } from '../components/common/SEO';
import { MathCaptcha } from '../components/common/MathCaptcha';

const DEFAULT_CONTACT_SETTINGS = {
  breadcrumbCurrent: 'Contact Us',
  heroBadge: 'BUYBRIGHT CUSTOMER SUPPORT • RESPONSE TIME < 15 MINS',
  heroTitle: "We're Here to Help Your Shopping & Selling Journey with Genuine Products & Fast Support",
  heroSubtitle:
    'Direct support for customer orders, seller onboarding, bulk orders, and tracking. Connect directly with our marketplace team.',
  phoneTag: 'Customer & Seller Helpline',
  phoneNumber: '+91 88064 88054',
  phoneTiming: 'Mon – Sat: 8:30 AM – 8:00 PM',
  whatsappTag: 'Instant WhatsApp Desk',
  whatsappNumber: '+91 88064 88054',
  whatsappTiming: 'Instant replies in < 5 mins',
  emailTag: 'Official Inquiries & Support',
  emailAddress: 'support@buybright.com',
  emailTiming: 'Orders & Seller Onboarding',
  hubsTag: 'Fulfillment Hubs',
  hubsTitle: 'Mumbai & Pune Hubs',
  hubsTiming: 'Same-Day Dispatch Centers',
  formPill: 'SEND US A MESSAGE',
  formTitle: 'Have a Question or Need Help?',
  formSubtitle: 'Fill in your details below and our support team will assist you.',
  conciergeBadge: 'FAST-TRACK DESK',
  conciergeTitle: 'Need Quick Assistance?',
  conciergeDescription: 'Reach our support team directly on WhatsApp for order status or seller inquiries.',
  conciergeFeature1: 'Order & delivery assistance',
  conciergeFeature2: 'Seller onboarding guidance',
  conciergeFeature3: 'Product & return support',
  hubsCardTitle: 'Our Fulfillment Hubs',
  hubs: [] as Array<{ id?: string; city: string; state: string; address: string; phone: string; email: string; timing: string; tag: string; mapLink?: string; isPrimary?: boolean }>,
  mapBadge: 'HEADQUARTERS',
  mapHeading: 'BuyBright Mumbai Operations Hub',
  mapAddress: 'Unit 402, BuyBright Headquarters, MIDC Central Road, Andheri East, Mumbai 400069',
  mapExternalUrl: 'https://maps.google.com/?q=Andheri+East+Mumbai',
  mapEmbedUrl: 'https://www.google.com/maps?q=Andheri+East+Mumbai&output=embed',
  faqPill: 'HELP CENTER',
  faqHeading: 'Frequently Asked Questions',
  faqSubheading: 'Quick answers about shipping, orders, and marketplace policies.',
  faqs: [] as FAQItem[],
  ctaPill: 'DIRECT SUPPORT',
  ctaTitle: 'Still Have Questions?',
  ctaSubtitle: 'Chat with our marketplace support desk on WhatsApp.',
  ctaWhatsAppNumber: '+918806488054',
};

interface FAQItem {
  id: string;
  category: 'delivery' | 'bulk' | 'gst' | 'quality';
  question: string;
  answer: string;
}

const FAQS_DATA: FAQItem[] = [
  {
    id: 'faq-1',
    category: 'delivery',
    question: 'How fast does BuyBright dispatch customer orders?',
    answer:
      'All verified orders placed before 3:00 PM IST on working days (Mon–Sat) are dispatched the same day via express logistics partners (BlueDart / Delhivery / Ekart). Major metro cities receive delivery in 24 to 48 hours, while Tier-2 and Tier-3 cities receive shipments in 48 to 72 hours.',
  },
  {
    id: 'faq-2',
    category: 'delivery',
    question: 'How are fragile electronics and luxury items packaged for transit?',
    answer:
      'We enforce tamper-evident, multi-layer shockproof bubble packaging with tamper-evident security tape. All high-value items require OTP verification upon doorstep delivery to ensure absolute transit safety.',
  },
  {
    id: 'faq-3',
    category: 'bulk',
    question: 'Do you provide bulk purchase discounts for corporate and wholesale buyers?',
    answer:
      'Yes! We offer tiered volume matrix discounts (up to 15% automatic checkout savings) and dedicated institutional bulk contracts with net-credit terms for enterprise procurement. Contact our corporate desk directly for custom quotes.',
  },
  {
    id: 'faq-4',
    category: 'gst',
    question: 'Can I claim GST Input Tax Credit (ITC) on business purchases?',
    answer:
      'Absolutely. Every purchase on BuyBright comes with a GST-compliant tax invoice featuring your verified business GSTIN and standard HSN codes. You can claim full ITC (typically 12% to 18% depending on product classification).',
  },
  {
    id: 'faq-5',
    category: 'quality',
    question: 'How do you guarantee 100% authenticity against counterfeit products?',
    answer:
      'BuyBright onboarded sellers are verified before listing products. Items include verifiable seller details and standard marketplace buyer protection.',
  },
  {
    id: 'faq-6',
    category: 'quality',
    question: 'What is your return policy for broken transit seals or defective products?',
    answer:
      'We provide a hassle-free 7-day Replacement & Return Guarantee. If any shipment arrives damaged or with broken seals, we initiate an immediate reverse pickup and dispatch a replacement or full refund at zero extra cost.',
  },
];

const HUB_LOCATIONS = [
  {
    city: 'Mumbai Central Logistics Hub',
    state: 'Maharashtra',
    address: 'Unit 402, BuyBright Headquarters, MIDC Central Road, Andheri East, Mumbai 400069',
    phone: '+91 88064 88054',
    email: 'mumbai.hub@buybright.com',
    timing: 'Mon – Sat: 8:30 AM – 8:00 PM',
    tag: 'Primary Fulfillment Center',
    icon: 'fa-solid fa-warehouse',
    isPrimary: true,
  },
  {
    city: 'Pune Express Logistics Center',
    state: 'Maharashtra',
    address: 'Plot 18, Phase 1 Commercial Spine, Rajiv Gandhi Infotech Park, Hinjewadi, Pune 411057',
    phone: '+91 88064 88054',
    email: 'pune.desk@buybright.com',
    timing: 'Mon – Sat: 9:00 AM – 7:30 PM',
    tag: 'Express Air Hub',
    icon: 'fa-solid fa-truck-fast',
    isPrimary: false,
  },
];

export const ContactPage: React.FC = () => {
  const { showToast } = useToast();
  const contactSettings = DEFAULT_CONTACT_SETTINGS;

  // Scroll to top on load
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    document.title = 'Contact & Support Desk | BuyBright Supplies';
  }, []);

  // Form State
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    mobileNo: '',
    email: '',
    commentOrMessage: '',
    agreedToContact: false,
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [isCaptchaValid, setIsCaptchaValid] = useState<boolean>(false);
  const [captchaError, setCaptchaError] = useState<string | undefined>();
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isSubmitted, setIsSubmitted] = useState<boolean>(false);
  const [submittedTicketNumber, setSubmittedTicketNumber] = useState<string>('');

  // FAQ Active Category and Open Accordions
  const [activeFaqCategory, setActiveFaqCategory] = useState<'all' | 'delivery' | 'bulk' | 'gst' | 'quality'>('all');
  const [openFaqIds, setOpenFaqIds] = useState<string[]>(['faq-1', 'faq-4']);

  const handleToggleFaq = (id: string) => {
    setOpenFaqIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const allFaqs = contactSettings.faqs && contactSettings.faqs.length > 0 ? contactSettings.faqs : FAQS_DATA;

  const filteredFaqs =
    activeFaqCategory === 'all'
      ? allFaqs
      : allFaqs.filter((faq) => faq.category === activeFaqCategory);

  // Single field validation rule
  const validateSingleField = (name: string, value: string | boolean): string => {
    switch (name) {
      case 'firstName':
        if (typeof value !== 'string' || !value.trim()) return 'First name is required.';
        if (value.trim().length < 2) return 'First name must be at least 2 characters.';
        return '';
      case 'lastName':
        if (typeof value !== 'string' || !value.trim()) return 'Last name is required.';
        return '';
      case 'mobileNo': {
        if (typeof value !== 'string') return 'Mobile number is required.';
        const clean = value.replace(/[^0-9]/g, '');
        if (!clean) return 'Mobile number is required.';
        if (clean.length < 10) return 'Please enter a valid 10-digit mobile number.';
        return '';
      }
      case 'email':
        if (typeof value !== 'string' || !value.trim()) return 'Email address is required.';
        if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(value.trim())) {
          return 'Please enter a valid email format (e.g. name@example.com).';
        }
        return '';
      case 'commentOrMessage':
        if (typeof value !== 'string' || !value.trim()) return 'Please enter your comment or message.';
        if (value.trim().length < 5) return 'Message must be at least 5 characters.';
        return '';
      case 'agreedToContact':
        if (!value) return 'Please accept the consent checkbox to continue.';
        return '';
      default:
        return '';
    }
  };

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value, type } = e.target;
    const nextVal = type === 'checkbox' ? (e.target as HTMLInputElement).checked : value;

    setFormData((prev) => ({ ...prev, [name]: nextVal }));

    // If already touched, validate in real time
    if (touched[name]) {
      const fieldError = validateSingleField(name, nextVal);
      setErrors((prev) => ({ ...prev, [name]: fieldError }));
    }
  };

  const handleBlur = (name: string) => {
    setTouched((prev) => ({ ...prev, [name]: true }));
    const val = formData[name as keyof typeof formData];
    const fieldError = validateSingleField(name, val);
    setErrors((prev) => ({ ...prev, [name]: fieldError }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate all fields
    const allErrors: Record<string, string> = {
      firstName: validateSingleField('firstName', formData.firstName),
      lastName: validateSingleField('lastName', formData.lastName),
      mobileNo: validateSingleField('mobileNo', formData.mobileNo),
      email: validateSingleField('email', formData.email),
      commentOrMessage: validateSingleField('commentOrMessage', formData.commentOrMessage),
      agreedToContact: validateSingleField('agreedToContact', formData.agreedToContact),
    };

    // Filter to active error messages
    const activeErrors: Record<string, string> = {};
    Object.keys(allErrors).forEach((key) => {
      if (allErrors[key]) activeErrors[key] = allErrors[key];
    });

    setErrors(activeErrors);
    setTouched({
      firstName: true,
      lastName: true,
      mobileNo: true,
      email: true,
      commentOrMessage: true,
      agreedToContact: true,
    });

    let hasCaptchaError = false;
    if (!isCaptchaValid) {
      setCaptchaError('Please solve the security math challenge correctly.');
      hasCaptchaError = true;
    } else {
      setCaptchaError(undefined);
    }

    if (Object.keys(activeErrors).length > 0 || hasCaptchaError) {
      showToast('Please correct the highlighted errors and solve the math challenge.', 'danger', 'Validation Error');
      return;
    }

    setIsSubmitting(true);
    try {
      const fullName = `${formData.firstName} ${formData.lastName}`.trim();
      const created = await communityService.createTicket({
        requester_name: fullName,
        requester_email: formData.email.trim(),
        category: 'General Support',
        subject: `Contact Desk Inquiry (${fullName})`,
        message: `Phone: ${formData.mobileNo}\n\n${formData.commentOrMessage.trim()}`,
      });
      setSubmittedTicketNumber(created.ticket_number);
      setIsSubmitted(true);
      showToast(
        `Ticket ${created.ticket_number} created! Our support desk will respond shortly.`,
        'success',
        'Ticket Created'
      );
    } catch (err: any) {
      showToast(
        err?.response?.data?.detail || 'Unable to submit support ticket right now.',
        'danger',
        'Submission Failed'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setFormData({
      firstName: '',
      lastName: '',
      mobileNo: '',
      email: '',
      commentOrMessage: '',
      agreedToContact: false,
    });
    setErrors({});
    setTouched({});
    setIsSubmitted(false);
  };

    return (
      <div className="contact-page-wrapper">
        <SEO
          title="Contact Customer Support &amp; Seller Desk"
          description="Contact BuyBright support team for customer orders, seller onboarding, order status, express delivery queries, and GST invoicing."
          canonicalUrl="https://buybright.com/contact"
          keywords="contact buybright, customer support, seller onboarding, marketplace help, track order"
          jsonLd={{
            "@context": "https://schema.org",
            "@type": "ContactPage",
            "name": "BuyBright Support Desk",
            "url": "https://buybright.com/contact",
            "description": "Customer and seller support desk for BuyBright.",
            "mainEntity": {
              "@type": "Organization",
              "name": "BuyBright Marketplace",
              "telephone": "+91 88064 88054",
              "contactPoint": {
                "@type": "ContactPoint",
                "telephone": "+91 88064 88054",
                "contactType": "Customer Support",
                "availableLanguage": ["English", "Hindi", "Marathi"]
              }
            }
          }}
        />

        {/* 1. Breadcrumb Bar */}
        <div className="contact-breadcrumb-bar">
          <div className="contact-container">
            <nav className="contact-breadcrumb" aria-label="Breadcrumb">
              <Link to="/" className="breadcrumb-link">
                <i className="fa-solid fa-house" />
                <span>Home</span>
              </Link>
              <i className="fa-solid fa-chevron-right breadcrumb-separator" />
              <span className="breadcrumb-active">Contact &amp; Support Desk</span>
            </nav>
          </div>
        </div>

        {/* 2. Hero Section */}
        <section className="contact-hero-section">
          {/* Decorative Ambient Glows matching Shop Banner */}
          <div className="banner-ambient-glow glow-1" />
          <div className="banner-ambient-glow glow-2" />

          <div className="contact-container">
            <div className="contact-hero-content">
              <div className="contact-hero-badge">
                <span className="live-pulse-dot" />
                <span>{contactSettings.heroBadge || 'BUYBRIGHT CUSTOMER SUPPORT • RESPONSE TIME < 15 MINS'}</span>
              </div>

              <h1 className="contact-hero-title">
                {contactSettings.heroTitle || (
                  <>
                    We're Here to Help Your Shopping &amp; Selling Journey with{' '}
                    <span className="text-gradient">Genuine Products &amp; Fast Support</span>
                  </>
                )}
              </h1>

              <p className="contact-hero-lead">
                {contactSettings.heroSubtitle ||
                  'Direct access for order assistance, seller onboarding, shipment tracking, and GST tax invoicing. Connect directly with our marketplace team.'}
              </p>

              {/* Quick Channel Cards Matrix */}
              <div className="hero-channel-cards-grid">
                {/* Channel 1: Phone */}
                <a href={`tel:${contactSettings.phoneNumber?.replace(/[^0-9+]/g, '') || '+918806488054'}`} className="channel-card">
                  <div className="channel-icon-wrap phone-icon">
                    <i className="fa-solid fa-phone-volume" />
                  </div>
                  <div className="channel-card-body">
                    <span className="channel-tag">{contactSettings.phoneTag || 'Customer & Seller Helpline'}</span>
                    <strong className="channel-title">{contactSettings.phoneNumber || '+91 88064 88054'}</strong>
                    <span className="channel-timing">{contactSettings.phoneTiming || 'Mon – Sat: 8:30 AM – 8:00 PM'}</span>
                  </div>
                  <div className="channel-action-btn">
                    <span>Call Now</span>
                    <i className="fa-solid fa-arrow-right" />
                  </div>
                </a>

                {/* Channel 2: WhatsApp */}
                <a
                  href={`https://wa.me/${contactSettings.whatsappNumber?.replace(/[^0-9]/g, '') || '918806488054'}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="channel-card whatsapp-channel"
                >
                  <div className="channel-icon-wrap whatsapp-icon">
                    <i className="fa-brands fa-whatsapp" />
                  </div>
                  <div className="channel-card-body">
                    <span className="channel-tag">{contactSettings.whatsappTag || 'Instant WhatsApp Desk'}</span>
                    <strong className="channel-title">{contactSettings.whatsappNumber || '+91 88064 88054'}</strong>
                    <span className="channel-timing">{contactSettings.whatsappTiming || 'Instant replies in < 5 mins'}</span>
                  </div>
                  <div className="channel-action-btn">
                    <span>Chat on WhatsApp</span>
                    <i className="fa-solid fa-arrow-right" />
                  </div>
                </a>

                {/* Channel 3: Email */}
                <a href={`mailto:${contactSettings.emailAddress || 'support@buybright.com'}`} className="channel-card">
                  <div className="channel-icon-wrap email-icon">
                    <i className="fa-solid fa-envelope-open-text" />
                  </div>
                  <div className="channel-card-body">
                    <span className="channel-tag">{contactSettings.emailTag || 'Official Inquiries & Support'}</span>
                    <strong className="channel-title">{contactSettings.emailAddress || 'support@buybright.com'}</strong>
                    <span className="channel-timing">{contactSettings.emailTiming || 'GST Billing & Seller Inquiries'}</span>
                  </div>
                  <div className="channel-action-btn">
                    <span>Send Email</span>
                    <i className="fa-solid fa-arrow-right" />
                  </div>
                </a>

                {/* Channel 4: Fulfillment Hubs */}
                <div className="channel-card">
                  <div className="channel-icon-wrap hub-icon">
                    <i className="fa-solid fa-building" />
                  </div>
                  <div className="channel-card-body">
                    <span className="channel-tag">{contactSettings.hubsTag || 'Fulfillment Network'}</span>
                    <strong className="channel-title">{contactSettings.hubsTitle || 'Mumbai & Pune Hubs'}</strong>
                    <span className="channel-timing">{contactSettings.hubsTiming || '  Dispatches Pan-India'}</span>
                  </div>
                  <div className="channel-action-btn">
                    <span>View Locations</span>
                    <i className="fa-solid fa-arrow-down" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Main Inquiry Suite & Concierge Highlights */}
        <section className="contact-main-suite-section">
          <div className="contact-container">
            <div className="contact-suite-grid">
              {/* Left Column: Interactive Inquiry & Bulk RFQ Form */}
              <div className="contact-form-card">
                <div className="form-card-header">
                  <div className="header-pill">
                    <i className="fa-solid fa-paper-plane text-teal" />
                    <span>{contactSettings.formPill || 'DIRECT INQUIRY'}</span>
                  </div>
                  <h2 className="form-title">{contactSettings.formTitle || 'Send Us an Inquiry'}</h2>
                  <p className="form-subtitle">
                    {contactSettings.formSubtitle ||
                      'Fill in the details below. Our customer support team will respond with product pricing, batch details, and delivery timelines.'}
                  </p>
                </div>

                {isSubmitted ? (
                  <div className="form-success-state">
                    <div className="success-icon-circle">
                      <i className="fa-solid fa-circle-check" />
                    </div>
                    <h3>Thank You, {formData.firstName ? `${formData.firstName} ${formData.lastName}`.trim() : 'Valued Customer'}!</h3>
                    <p>
                      Your inquiry has been assigned to our dedicated customer support desk. We have received your message and will contact you at <strong>{formData.mobileNo}</strong> and <strong>{formData.email}</strong> shortly.
                    </p>
                    <div className="success-ticket-box">
                      <span className="ticket-label">Reference ID:</span>
                      <strong className="ticket-number">{submittedTicketNumber || 'BB-TKT-SUBMITTED'}</strong>
                    </div>
                    <button type="button" className="btn-send-another" onClick={handleResetForm}>
                      <i className="fa-solid fa-rotate-left" /> Send Another Inquiry
                    </button>
                  </div>
                ) : (
                  <form className="contact-actual-form" onSubmit={handleSubmit} noValidate>
                    {/* Field 1: Name * (First & Last) */}
                    <div className="form-field-group">
                      <label>
                        Name <span className="req-star">*</span>
                      </label>
                      <div className="form-row-2">
                        <div className="name-sub-field">
                          <div className={`input-with-icon ${errors.firstName && touched.firstName ? 'has-error' : ''}`}>
                            <i className="fa-solid fa-user field-icon" />
                            <input
                              type="text"
                              id="firstName"
                              name="firstName"
                              placeholder="First Name"
                              value={formData.firstName}
                              onChange={handleInputChange}
                              onBlur={() => handleBlur('firstName')}
                              className={errors.firstName && touched.firstName ? 'has-error' : ''}
                            />
                          </div>
                           {errors.firstName && touched.firstName && (
                            <span className="contact-field-error">
                              <i className="fa-solid fa-circle-exclamation" /> {errors.firstName}
                            </span>
                          )}
                        </div>

                        <div className="name-sub-field">
                          <div className={`input-with-icon ${errors.lastName && touched.lastName ? 'has-error' : ''}`}>
                            <i className="fa-solid fa-user field-icon" />
                            <input
                              type="text"
                              id="lastName"
                              name="lastName"
                              placeholder="Last Name"
                              value={formData.lastName}
                              onChange={handleInputChange}
                              onBlur={() => handleBlur('lastName')}
                              className={errors.lastName && touched.lastName ? 'has-error' : ''}
                            />
                          </div>
                           {errors.lastName && touched.lastName && (
                            <span className="contact-field-error">
                              <i className="fa-solid fa-circle-exclamation" /> {errors.lastName}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Field 2 & 3: Mobile No. * | Email * */}
                    <div className="form-row-2">
                      <div className="form-field-group">
                        <label htmlFor="mobileNo">
                          Mobile No. <span className="req-star">*</span>
                        </label>
                        <div className={`input-with-icon ${errors.mobileNo && touched.mobileNo ? 'has-error' : ''}`}>
                          <span className="phone-prefix">+91</span>
                          <input
                            type="tel"
                            id="mobileNo"
                            name="mobileNo"
                            placeholder="9876543210"
                            value={formData.mobileNo}
                            onChange={handleInputChange}
                            onBlur={() => handleBlur('mobileNo')}
                            className={errors.mobileNo && touched.mobileNo ? 'has-error' : ''}
                          />
                        </div>
                        {errors.mobileNo && touched.mobileNo && (
                          <span className="contact-field-error">
                            <i className="fa-solid fa-circle-exclamation" /> {errors.mobileNo}
                          </span>
                        )}
                      </div>

                      <div className="form-field-group">
                        <label htmlFor="email">
                          Email <span className="req-star">*</span>
                        </label>
                        <div className={`input-with-icon ${errors.email && touched.email ? 'has-error' : ''}`}>
                          <i className="fa-solid fa-envelope field-icon" />
                          <input
                            type="email"
                            id="email"
                            name="email"
                            placeholder="customer@example.com"
                            value={formData.email}
                            onChange={handleInputChange}
                            onBlur={() => handleBlur('email')}
                            className={errors.email && touched.email ? 'has-error' : ''}
                          />
                        </div>
                        {errors.email && touched.email && (
                          <span className="contact-field-error">
                            <i className="fa-solid fa-circle-exclamation" /> {errors.email}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Field 4: Comment or Message * */}
                    <div className="form-field-group">
                      <label htmlFor="commentOrMessage">
                        Comment or Message <span className="req-star">*</span>
                      </label>
                      <textarea
                        id="commentOrMessage"
                        name="commentOrMessage"
                        rows={4}
                        placeholder="Please enter your comment or message here..."
                        value={formData.commentOrMessage}
                        onChange={handleInputChange}
                        onBlur={() => handleBlur('commentOrMessage')}
                        className={errors.commentOrMessage && touched.commentOrMessage ? 'has-error' : ''}
                      />
                      {errors.commentOrMessage && touched.commentOrMessage && (
                        <span className="contact-field-error">
                          <i className="fa-solid fa-circle-exclamation" /> {errors.commentOrMessage}
                        </span>
                      )}
                    </div>

                    {/* Consent Agreement */}
                    <div className={`form-checkbox-group ${errors.agreedToContact && touched.agreedToContact ? 'has-error' : ''}`}>
                      <label className="checkbox-label" htmlFor="agreedToContact">
                        <input
                          type="checkbox"
                          id="agreedToContact"
                          name="agreedToContact"
                          checked={formData.agreedToContact}
                          onChange={handleInputChange}
                          onBlur={() => handleBlur('agreedToContact')}
                        />
                        <span className="custom-checkbox-box" />
                        <span className="checkbox-text">
                          I agree to be contacted regarding my inquiry
                        </span>
                      </label>
                      {errors.agreedToContact && touched.agreedToContact && (
                        <span className="contact-field-error" style={{ marginLeft: '28px' }}>
                          <i className="fa-solid fa-circle-exclamation" /> {errors.agreedToContact}
                        </span>
                      )}
                    </div>

                    {/* Security Math Captcha */}
                    <MathCaptcha
                      id="contact-security-captcha"
                      onValidChange={(valid) => {
                        setIsCaptchaValid(valid);
                        if (valid) setCaptchaError(undefined);
                      }}
                      error={captchaError}
                    />

                    {/* Submit Button */}
                    <div className="form-footer-action-row">
                      <div className="form-trust-badges">
                        <span>
                          <i className="fa-solid fa-shield-check text-teal" /> 100% Secure &amp; Confidential
                        </span>
                        <span>
                          <i className="fa-solid fa-bolt text-gold" /> Rapid &lt; 15 Min Turnaround
                        </span>
                      </div>

                      <button
                        type="submit"
                        className={`btn-submit-inquiry ${isSubmitting ? 'submitting' : ''}`}
                        disabled={isSubmitting}
                      >
                        {isSubmitting ? (
                          <>
                            <span className="btn-spinner" />
                            <span>Sending Message...</span>
                          </>
                        ) : (
                          <>
                            <span>Send Message</span>
                            <i className="fa-solid fa-paper-plane" />
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Right Column: Support Concierge & Guarantees */}
              <div className="contact-sidebar-suite">
                {/* Card 1: Fast-Track WhatsApp Concierge */}
                <div className="sidebar-concierge-card">
                  <div className="concierge-badge">
                    <i className="fa-brands fa-whatsapp" />
                    <span>{contactSettings.conciergeBadge || 'FAST-TRACK WHATSAPP DESK'}</span>
                  </div>
                  <h3>{contactSettings.conciergeTitle || 'Need Instant Stock Availability or Batch Photos?'}</h3>
                  <p>
                    {contactSettings.conciergeDescription ||
                      'Connect directly with our senior product specialist and logistics coordinator on WhatsApp for instant batch expiry verification, quotation generation, and real-time shipment updates.'}
                  </p>
                  <div className="concierge-feature-list">
                    <div className="feature-item">
                      <i className="fa-solid fa-circle-check text-teal" />
                      <span>{contactSettings.conciergeFeature1 || 'Real-time photo of batch manufacturing date & expiry'}</span>
                    </div>
                    <div className="feature-item">
                      <i className="fa-solid fa-circle-check text-teal" />
                      <span>{contactSettings.conciergeFeature2 || 'Instant Proforma Invoice (PI) generation foraccounting'}</span>
                    </div>
                    <div className="feature-item">
                      <i className="fa-solid fa-circle-check text-teal" />
                      <span>{contactSettings.conciergeFeature3 || 'Live GPS air tracking link on dispatch'}</span>
                    </div>
                  </div>
                  <a
                    href={`https://wa.me/${contactSettings.whatsappNumber?.replace(/[^0-9]/g, '') || '918806488054'}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-whatsapp-direct"
                  >
                    <i className="fa-brands fa-whatsapp" />
                    <span>Chat on WhatsApp ({contactSettings.whatsappNumber || '+91 88064 88054'})</span>
                  </a>
                </div>

                {/* Card 2: Strategic Hubs & Logistics */}
                <div className="sidebar-hubs-card">
                  <div className="hubs-card-header">
                    <i className="fa-solid fa-truck-fast text-teal" />
                    <h4>{contactSettings.hubsCardTitle || 'Nationwide Fulfillment & Cold-Chain Hubs'}</h4>
                  </div>

                  <div className="hubs-list">
                    {(contactSettings.hubs || HUB_LOCATIONS).map((hub, index) => (
                      <div key={index} className={`hub-item ${hub.isPrimary ? 'primary-hub' : ''}`}>
                        <div className="hub-top-row">
                          <span className="hub-tag">{hub.tag}</span>
                          <span className="hub-city">{hub.city}</span>
                        </div>
                        <p className="hub-address">
                          <a
                            href={hub.mapLink || `https://maps.google.com/?q=${encodeURIComponent(hub.address)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: 'inherit', textDecoration: 'none', display: 'inline-flex', alignItems: 'flex-start', gap: '6px' }}
                            title="Open hub location in Google Maps"
                          >
                            <i className="fa-solid fa-location-dot" style={{ color: '#0d9488', marginTop: '3px' }} />
                            <span>{hub.address}</span>
                          </a>
                        </p>
                        <div className="hub-contact-row">
                          <span>
                            <i className="fa-solid fa-phone" /> {hub.phone}
                          </span>
                          <span>
                            <i className="fa-solid fa-clock" /> {hub.timing}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                
              </div>
            </div>
          </div>
        </section>

        {/* 4. Interactive Categorized FAQ Section */}
        <section className="contact-faq-section">
          <div className="contact-container">
            <div className="faq-section-header">
              <span className="section-pill">{contactSettings.faqPill || 'FREQUENTLY ASKED QUESTIONS'}</span>
              <h2 className="faq-heading">{contactSettings.faqHeading || 'Frequently Asked Questions'}</h2>
              <p className="faq-subheading">
                {contactSettings.faqSubheading ||
                  'Quick answers about shipping timelines, temperature control, bulk hospital discounts, and GST tax invoice claims.'}
              </p>

              {/* Category Filter Buttons */}
              <div className="faq-filter-chips">
                {[
                  { id: 'all', label: 'All FAQs', icon: 'fa-list-check' },
                  { id: 'delivery', label: 'Delivery & Cold-Chain', icon: 'fa-truck' },
                  { id: 'bulk', label: 'Bulk & Institutional Quotes', icon: 'fa-boxes-stacked' },
                  { id: 'gst', label: 'GST Invoicing & ITC', icon: 'fa-receipt' },
                  { id: 'quality', label: 'Authenticity & Returns', icon: 'fa-shield-halved' },
                ].map((btn) => (
                  <button
                    key={btn.id}
                    type="button"
                    className={`faq-chip-btn ${activeFaqCategory === btn.id ? 'active' : ''}`}
                    onClick={() => setActiveFaqCategory(btn.id as any)}
                  >
                    <i className={`fa-solid ${btn.icon}`} />
                    <span>{btn.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="faq-accordion-container">
              {filteredFaqs.map((faq) => {
                const isOpen = openFaqIds.includes(faq.id);
                return (
                  <div key={faq.id} className={`faq-card-item ${isOpen ? 'open' : ''}`}>
                    <button
                      type="button"
                      className="faq-question-btn"
                      onClick={() => handleToggleFaq(faq.id)}
                      aria-expanded={isOpen}
                    >
                      <span className="faq-q-text">{faq.question}</span>
                      <span className="faq-toggle-icon">
                        <i className={`fa-solid ${isOpen ? 'fa-minus' : 'fa-plus'}`} />
                      </span>
                    </button>

                    {isOpen && (
                      <div className="faq-answer-pane">
                        <p>{faq.answer}</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* 5. Live Interactive Google Maps & Logistics Hub */}
        <section className="contact-map-section">
          <div className="contact-container">
            <div className="map-card-wrapper">
              <div className="map-card-header">
                <div className="map-header-left">
                  <span className="map-badge">
                    <i className="fa-solid fa-map-location-dot" /> {contactSettings.mapBadge || 'PRIMARY FULFILLMENT HEADQUARTERS'}
                  </span>
                  <h3>{contactSettings.mapHeading || 'Visit BuyBright Western Hub or Contact Our Corporate Team'}</h3>
                  <p>{contactSettings.mapAddress || 'Unit 402, BuyBright Headquarters, MIDC Central Road, Andheri East, Mumbai 400069, Maharashtra'}</p>
                </div>
                <div className="map-header-right">
                  <a
                    href={contactSettings.mapExternalUrl || 'https://maps.google.com/?q=MIDC+Central+Road+Andheri+East+Mumbai'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-google-maps"
                  >
                    <i className="fa-solid fa-diamond-turn-right" />
                    <span>Open in Google Maps</span>
                  </a>
                </div>
              </div>

              <div className="map-iframe-container">
                <iframe
                  title="BuyBright Headquarters Map"
                  src={
                    contactSettings.mapEmbedUrl ||
                    'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3769.7561845610815!2d72.86873527589332!3d19.11831825064563!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x3be7c83c27e852bb%3A0xc07ce9b0579e00ec!2sMIDC%20Central%20Road%2C%20Andheri%20East%2C%20Mumbai%2C%20Maharashtra!5e0!3m2!1sen!2sin!4v1700000000000!5m2!1sen!2sin'
                  }
                  width="100%"
                  height="380"
                  style={{ border: 0 }}
                  allowFullScreen={false}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 6. High-Converting Bottom Action CTA Strip */}
        <section className="contact-bottom-cta-section">
          <div className="contact-container">
            <div className="bottom-cta-banner">
              <div className="cta-content-col">
                <span className="cta-pill">{contactSettings.ctaPill || 'START SHOPPING ON BUYBRIGHT'}</span>
                <h2>{contactSettings.ctaTitle || 'Ready to Experience 100% Genuine Marketplace Shopping?'}</h2>
                <p>
                  {contactSettings.ctaSubtitle ||
                    'Join over 50,000+ satisfied customers and 1,200+ verified sellers across India.'}
                </p>
              </div>
              <div className="cta-actions-col">
                
                <a
                  href={`https://wa.me/${contactSettings.ctaWhatsAppNumber?.replace(/[^0-9]/g, '') || '918806488054'}?text=Hello%20BuyBright%2C%20I%20would%20like%20to%20place%20an%20order.`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-cta-whatsapp"
                >
                  <i className="fa-brands fa-whatsapp" />
                  <span>Quick WhatsApp Order</span>
                </a>
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  };
