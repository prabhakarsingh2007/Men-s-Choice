# MEN'S CHOICE — Modern & Premium Men's Fashion E-Commerce

> **Your Style, Your Choice.**

[![Brand](https://img.shields.io/badge/Brand-MEN'S%20CHOICE-111111?style=for-the-badge)](https://github.com/prabhakarsingh2007/Men-s-Choice.git)
[![Phase](https://img.shields.io/badge/Phase%201-Brand%20Identity%20%26%20Design%20System-16A34A?style=for-the-badge)](https://github.com/prabhakarsingh2007/Men-s-Choice.git)

---

## Overview

**MEN'S CHOICE** is an editorial, high-end men's fashion e-commerce platform built with modern architectural precision, clean typography, neutral luxury aesthetics, and reusable component foundations.

---

## Architecture & Project Structure

The codebase is organized into a clean, decoupled frontend and backend architecture:

```text
Men's Choice/
├── frontend/                        # Vite Multi-Page Application (MPA)
│   ├── src/
│   │   ├── assets/                 # Brand logos, photography, video campaigns
│   │   ├── css/                    # Modular CSS (base/, components/, pages/)
│   │   └── js/                     # Modular JS (pages/, components/, services/, data/, utils/)
│   ├── public/                     # Public static assets & media fallbacks
│   ├── index.html                  # Direct storefront homepage
│   ├── *.html                      # Clean HTML route entry points (shop, cart, checkout, etc.)
│   ├── package.json                # Frontend dependencies & scripts
│   └── vite.config.js              # Vite multi-page config & backend dev proxy
│
├── backend/                         # Django & Django REST Framework (DRF)
│   ├── config/                     # Django project settings & URL configuration
│   ├── store/                      # Core e-commerce app (models, views, serializers, delivery)
│   ├── migrations/                 # Applied database migrations
│   ├── media/                      # Uploaded product and category media
│   ├── db.sqlite3                  # SQLite relational database
│   ├── requirements.txt            # Python dependencies manifest
│   └── manage.py                   # Django CLI management utility
│
├── .gitignore                       # Multi-tier ignore rules (safeguarding .env, db, media)
└── README.md                        # Documentation & setup guide
```

---

## Getting Started & Setup

### 1. Backend Setup (Django + DRF)

1. Open a terminal and navigate to the `backend/` directory:
   ```bash
   cd backend
   ```
2. Activate the existing Python virtual environment:
   ```bash
   # Windows PowerShell / CMD:
   venv\Scripts\activate

   # macOS / Linux:
   source venv/bin/activate
   ```
3. Install dependencies (if not already installed):
   ```bash
   pip install -r requirements.txt
   ```
4. Verify Django system checks:
   ```bash
   python manage.py check
   ```
5. Start the development server (runs on `http://127.0.0.1:8000`):
   ```bash
   python manage.py runserver
   ```

### 2. Frontend Setup (Vite Multi-Page Application)

1. Open a second terminal and navigate to the `frontend/` directory:
   ```bash
   cd frontend
   ```
2. Install npm dependencies (if setting up fresh):
   ```bash
   npm install
   ```
3. Start the Vite development server (runs on `http://localhost:5173`):
   ```bash
   npm run dev
   ```
4. Build for production:
   ```bash
   npm run build
   ```

*During development, Vite automatically proxies `/api` and `/media` requests to `http://127.0.0.1:8000`, preserving authentication session cookies, CSRF tokens, and live database responses seamlessly.*

---

## 1. Brand Identity & Positioning

* **Brand Name:** MEN'S CHOICE
* **Tagline:** *Your Style, Your Choice.*
* **Positioning:** Modern, premium, and trustworthy men's fashion e-commerce brand.
* **Aesthetic Tone:** Tailored luxury, high contrast, clean editorial typography, and zero artificial clutter.

---

## 2. Logo System

Located in `src/assets/logo/`:

* **Desktop Logo (`logo-desktop.svg`):** Full brand lockup with monogram, primary wordmark, and official tagline.
* **White Logo (`logo-white.svg`):** Inverted version for dark backdrops and the footer.
* **Mobile Logo (`logo-mobile.svg`):** Compact horizontal lockup tailored for mobile viewports.
* **MC Monogram (`logo-monogram.svg`):** Interlocking architectural M and C emblem.
* **Favicon (`favicon.svg`):** Square vector icon ready for browser tabs and web clip icons.
* **Dark Logo (`logo-dark.svg`):** Crisp monochrome dark version.

---

## 3. Color System

Tokens defined in `src/css/tokens.css`:

| Token | CSS Variable | Hex Code | Description |
|---|---|---|---|
| **Primary** | `--color-primary` | `#111111` | Deep luxury black |
| **Secondary** | `--color-secondary` | `#2B2B2B` | Charcoal secondary |
| **Background** | `--color-bg` | `#FFFFFF` | Pure white canvas |
| **Soft Background**| `--color-bg-soft` | `#F7F7F7` | Neutral gray backdrop |
| **Primary Text** | `--color-text-primary`| `#111111` | High-contrast headline text |
| **Secondary Text**| `--color-text-secondary`| `#6B7280` | Muted descriptions & metadata |
| **Border** | `--color-border` | `#E5E7EB` | Subtle dividing lines |
| **Success** | `--color-success` | `#16A34A` | Validations and confirmations |
| **Error** | `--color-error` | `#DC2626` | Form errors & alerts |
| **Sale** | `--color-sale` | `#DC2626` | Promotional badges & price discounts |

---

## 4. Typography Scale

Powered by **Inter** and **Manrope** Google Fonts:

* **Display:** `clamp(2.5rem, 5vw, 3.5rem)` (56px) / Weight: 800 / Line height: 1.15
* **H1:** `clamp(2rem, 3.5vw, 2.5rem)` (40px) / Weight: 700 / Line height: 1.15
* **H2:** `clamp(1.5rem, 2.5vw, 2rem)` (32px) / Weight: 600 / Line height: 1.2
* **H3:** `clamp(1.25rem, 2vw, 1.5rem)` (24px) / Weight: 600 / Line height: 1.3
* **H4:** `1.125rem` (18px) / Weight: 600 / Line height: 1.4
* **Body:** `1rem` (16px) / Weight: 400 / Line height: 1.65
* **Small:** `0.875rem` (14px) / Weight: 400 / Line height: 1.5
* **Caption:** `0.75rem` (12px) / Weight: 600 / Letter-spacing: 0.15em (Uppercase)

---

## 5. Lucide Icon System

Unified 24x24 SVG icons with a consistent 1.75px stroke width:

* **Navigation & Commerce:** Search, User, Shopping Bag, Heart (outline & filled), Menu, Close
* **Directions & Filters:** Arrow Right, Arrow Left, Chevron Down, Filter, Sort
* **Ratings & Feedback:** Star (filled & outline), Check, Eye, Eye Off
* **Assurances & Actions:** Truck (Free Delivery), Return (15-Day Returns), Secure Payment (Encrypted), Location, Edit, Delete, Plus, Minus
* **Socials:** Instagram, Facebook, X (Twitter), YouTube

---

## 6. Component Architecture

* **Button System (`src/css/buttons.css`):**
  * Variants: Primary, Secondary, Outline, Ghost, Disabled
  * Sizes: `sm`, `md`, `lg`, icon-only, full-width
  * Supported states: Default, Hover, Active, Focus-visible, Disabled
* **Input System (`src/css/inputs.css`):**
  * Form controls: Text, Email, Password (with interactive eye toggle), Search (with icon), Select, Checkbox, Radio
  * Validation states: Default, Focus, Error, Disabled, Success
* **Badges (`src/css/badges.css`):**
  * `NEW`, `SALE`, `BEST SELLER`, `OUT OF STOCK`, dynamic `% OFF` discounts
* **Product Card (`src/css/product-card.css`, `src/js/components/product-card.js`):**
  * Multiple product angle previews (Front, Back, Side, Detail)
  * Interactive wishlist toggle
  * Star ratings and review count
  * Current price, strikethrough original price, discount percentage
  * Quick View and Add to Cart interactive states
* **Multi-Image Architecture (`src/js/data/products.js`):**
  * Prepared data structure for single products having 4 distinct angles (Front, Back, Side/Model, Detail/Close-up) without creating separate product entries. Ready for Phase 2+ Product Details page.
* **Category Card (`src/css/category-card.css`, `src/js/components/category-card.js`):**
  * 6 menswear categories: Jeans, T-Shirts, Shirts, Trousers, Jackets, Shoes
  * Scrim overlay, hover zoom, and animated arrow
* **Announcement Bar (`src/js/components/announcement-bar.js`):**
  * Free delivery threshold, return assurances, secure checkout, and order tracking
* **Navbar Component (`src/js/components/navbar.js`):**
  * Desktop navigation bar with category links and action badges
  * Responsive mobile drawer navigation with smooth slide-in transition
* **Footer Component (`src/js/components/footer.js`):**
  * Brand column, quick links, help links, legal links, newsletter subscription, and payment partner badges

---

## 7. Responsive Breakpoints

* **Desktop:** 1440px+ (4-column product grid, 6-column category cards, full horizontal nav)
* **Tablet:** 768px (2 to 3 column fluid grid, compact category layout, hamburger toggle)
* **Mobile:** 390px (Full slide-in drawer, stacked actions, 0 horizontal overflow)

---

## 9. Django REST Backend Integration (Phase 6)

The project features a full Python & Django REST Framework backend API in the `backend/` directory:

* **Authentication:** Real Django session & cookie authentication (`POST /api/auth/login/`, `POST /api/auth/register/`, `POST /api/auth/logout/`, `GET/PATCH /api/auth/profile/`, `POST /api/auth/change-password/`, `POST /api/auth/password-reset/`).
* **Database ORM:** SQLite database with models for `CustomerProfile`, `Category`, `Product`, `ProductImage`, `ProductVariant`, `Address`, `Cart`, `CartItem`, `Wishlist`, `Order`, `OrderItem`, and `Review`.
* **Product APIs:** `GET /api/products/`, `GET /api/products/<id_or_slug>/`, `GET /api/categories/` with filtering by category, price, size, search query, sorting, and pagination.
* **Cart & Wishlist APIs:** `GET/POST/PATCH/DELETE /api/cart/` and `/api/wishlist/toggle/`.
* **Django Admin Panel:** Comprehensive management dashboard for staff users.

### Quick Start Commands (PowerShell)

```powershell
# 1. Create and Activate Python Virtual Environment
python -m venv backend/venv
.\backend\venv\Scripts\Activate.ps1

# 2. Install Backend Dependencies
pip install django djangorestframework django-cors-headers python-dotenv pillow

# 3. Apply Database Migrations
python backend/manage.py migrate

# 4. Seed Categories and Product Catalog
python backend/manage.py seed_db

# 5. Create Superuser (Admin Access)
# Default admin credentials: admin / adminpassword123
python backend/manage.py shell -c "from django.contrib.auth.models import User; User.objects.filter(username='admin').exists() or User.objects.create_superuser('admin', 'admin@menschoice.com', 'adminpassword123')"

# 6. Start Django Backend Server (Port 8000)
python backend/manage.py runserver 8000

# 7. Start Frontend Development Server (Port 5173 / 5174) in a second terminal
npm run dev
```

## 10. Checkout & Order Management (Phase 7)

Phase 7 introduces end-to-end checkout, delivery address management, atomic database order placement, stock deduction/restoration, and order history:

* **Delivery Address Management (`GET/POST/PATCH/DELETE /api/addresses/`):** Full address form with server-side validation for Indian 10-digit mobile numbers and 6-digit pincodes. Customer data isolation guarantees customers can only view/edit their own addresses.
* **Atomic Order Placement (`POST /api/orders/create/`):**
  - Requires customer authentication.
  - Subtotal, delivery charges (Free >= ₹999, else ₹99), discounts, and totals calculated on the backend. Client-submitted prices are ignored.
  - Checks variant stock quantity and deducts stock within a single `transaction.atomic()` block.
  - Saves an immutable shipping address and item snapshot on the `Order` record.
  - Clears backend cart upon successful order creation.
* **Customer Order History & Details (`GET /api/orders/`, `GET /api/orders/<order_number>/`):** Real-time order status tracking with customer access control.
* **Order Cancellation (`POST /api/orders/<order_number>/cancel/`):** Order cancellation permitted for orders awaiting payment or processing; automatically restores item stock quantities to database inventory.

## 11. Razorpay Payment Integration (Phase 8)

Phase 8 implements official Razorpay Test Mode online payments using the Razorpay Python SDK and Checkout JS SDK:

* **Environment Configuration (`backend/.env`):**
  ```env
  RAZORPAY_KEY_ID=rzp_test_menschoicekey123
  RAZORPAY_KEY_SECRET=menschoicesecretkey123
  RAZORPAY_WEBHOOK_SECRET=menschoicewebhooksecret123
  ```
* **Razorpay Order Initialization (`POST /api/payments/create-razorpay-order/`):** Converts order total to smallest currency unit (paise), creates Razorpay Order via SDK, and stores `razorpay_order_id` on the database `Order` model.
* **Backend Signature Verification (`POST /api/payments/verify-signature/`):** Verifies HMAC-SHA256 signature using `client.utility.verify_payment_signature(...)`. Validates `razorpay_order_id` match. Upon verification, updates `payment_status = 'PAID'` and `status = 'PROCESSING'`.
* **Idempotent Webhooks (`POST /api/payments/webhook/`):** Verifies `X-Razorpay-Signature` against `RAZORPAY_WEBHOOK_SECRET` on raw request body. Automatically captures `payment.captured` and `order.paid` events.
* **Frontend Checkout Integration:** Launches Razorpay Checkout JS modal overlay (`https://checkout.razorpay.com/v1/checkout.js`) with prefilled customer details. Supports payment retries for pending orders without creating duplicate local orders.

### Local Webhook Setup Instructions
To test webhook events locally during development:
1. Install [ngrok](https://ngrok.com/) or localtunnel: `ngrok http 8000`
2. Add your ngrok URL in Razorpay Dashboard -> Settings -> Webhooks: `https://<your-ngrok-subdomain>.ngrok-free.app/api/payments/webhook/`
3. Set Secret: `menschoicewebhooksecret123` and select events `payment.captured`, `order.paid`, and `payment.failed`.

## 12. Admin Dashboard & Inventory Management (Phase 9)

Phase 9 implements an executive, protected Admin Dashboard (`/admin-dashboard.html`) for store administrators and staff:

* **Staff Security & Role-Based Permissions:**
  - Strict server-side permission checks using DRF `permissions.IsAdminUser` on all `/api/admin/` endpoints. Non-staff customers receive a `403 Forbidden` response.
  - Self-contained staff authentication form prefilled for quick administrative access.
  - Excludes customer passwords, secrets, or raw payment details from API responses.

* **Executive Dashboard & Real-Time Analytics (`GET /api/admin/dashboard-stats/`):**
  - KPI summary cards for Total Products, Active Catalogue, Low-Stock Alerts (`<= 10`), Out-of-Stock Count (`== 0`), Total Orders, Pending Orders, Confirmed Payments, and Verified Paid Revenue.
  - **Verified Sales Revenue Metric:** Calculated strictly from orders with `payment_status == 'PAID'`. Unpaid, pending, or COD orders not yet collected are excluded from revenue figures.
  - Visual SVG sales trend chart and order status breakdown distribution.

* **Product Catalogue Management (`/api/admin/products/`):**
  - Search, filter by category (Jeans, T-Shirts, Shirts, Trousers, Jackets, Accessories), and status (Active vs Archived).
  - Add and Edit products with server-side field, price (`> 0`), and category validations.
  - Upload multiple product images with server-side file type (JPG, PNG, WEBP) and file size (`<= 5MB`) validation serving from Django `MEDIA_ROOT`.

* **Variant Inventory & Stock History (`/api/admin/inventory/`):**
  - Track stock levels per size, color, and unique SKU.
  - Low-stock threshold alerts and out-of-stock indicators.
  - Stock Adjustment modal requiring reason (Restock, Audit Correction, Return, Write-off) and enforcing negative stock prevention (`new_quantity >= 0`).
  - **Audit Logging (`StockHistory`):** Records staff user, variant, previous quantity, new quantity, change delta (`+/-`), timestamp, and reason for every manual or automated stock change.
  - **Atomic Transaction & Locking (`select_for_update()`):** Uses row-level database locking during checkout to prevent concurrent over-purchasing and race conditions.

* **Order Fulfillment & Status History (`/api/admin/orders/`):**
  - Search orders by order number, customer name, email, or phone.
  - View immutable shipping snapshot, ordered items with size/color variants, and payment reference IDs.
  - Staff can update order status (`AWAITING_PAYMENT` -> `PROCESSING` -> `SHIPPED` -> `DELIVERED` / `CANCELLED`) with custom notes.
  - Status transitions are validated and logged in `OrderStatusHistory`. Payment status CANNOT be manually marked as paid from the order status selector.

* **Reports & CSV Export (`GET /api/admin/reports/`, `GET /api/admin/export-orders-csv/`):**
  - Date range filtering for orders and sales reports.
  - Top 10 best-selling products based on verified paid order items.
  - Restrict CSV export to authorized staff. CSV headers clearly distinguish order total amount from verified paid revenue.

---

## Repository

* **GitHub:** [https://github.com/prabhakarsingh2007/Men-s-Choice.git](https://github.com/prabhakarsingh2007/Men-s-Choice.git)


