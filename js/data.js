/* ==========================================================================
   QuickBite — Structured Application Data (100% Offline, No Backend)
   ========================================================================== */

(function (global) {
  "use strict";

  /**
   * Inline SVG dish illustrations keyed by artKey so zero external image URLs
   * or CDNs are required.
   */
  const DISH_ARTWORKS = {
    pizza: `
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="52" fill="#f9dcc4" stroke="#e85d04" stroke-width="4"/>
        <circle cx="60" cy="60" r="42" fill="#ffb703"/>
        <circle cx="45" cy="44" r="7" fill="#d62828"/>
        <circle cx="74" cy="48" r="8" fill="#d62828"/>
        <circle cx="58" cy="73" r="7" fill="#d62828"/>
        <circle cx="78" cy="74" r="5" fill="#2d6a4f"/>
        <circle cx="42" cy="68" r="5" fill="#2d6a4f"/>
        <line x1="60" y1="18" x2="60" y2="102" stroke="#e85d04" stroke-width="2" opacity="0.45"/>
        <line x1="18" y1="60" x2="102" y2="60" stroke="#e85d04" stroke-width="2" opacity="0.45"/>
      </svg>`,
    pasta: `
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <ellipse cx="60" cy="74" rx="46" ry="24" fill="#ffffff" stroke="#d4c5b6" stroke-width="4"/>
        <path d="M26 66 Q42 36 60 62 T94 64" fill="none" stroke="#ffb703" stroke-width="8" stroke-linecap="round"/>
        <path d="M32 72 Q52 46 68 68 T90 70" fill="none" stroke="#f48c06" stroke-width="7" stroke-linecap="round"/>
        <circle cx="52" cy="58" r="6" fill="#d62828"/>
        <circle cx="71" cy="60" r="5" fill="#2d6a4f"/>
      </svg>`,
    burger: `
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <path d="M22 52 C22 28 98 28 98 52 Z" fill="#f4a261" stroke="#b5651d" stroke-width="3"/>
        <circle cx="44" cy="39" r="2.5" fill="#fff3cd"/>
        <circle cx="62" cy="35" r="2.5" fill="#fff3cd"/>
        <circle cx="77" cy="41" r="2.5" fill="#fff3cd"/>
        <path d="M20 57 Q34 65 48 57 T76 57 T100 57" fill="none" stroke="#40916c" stroke-width="6" stroke-linecap="round"/>
        <rect x="20" y="62" width="80" height="14" rx="7" fill="#6f371b"/>
        <polygon points="34,62 60,72 86,62" fill="#ffb703"/>
        <rect x="24" y="78" width="72" height="14" rx="7" fill="#e99652" stroke="#b5651d" stroke-width="3"/>
      </svg>`,
    indian: `
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <ellipse cx="60" cy="78" rx="44" ry="20" fill="#d8e2dc" stroke="#6c757d" stroke-width="3"/>
        <ellipse cx="60" cy="66" rx="38" ry="16" fill="#e85d04"/>
        <circle cx="48" cy="64" r="6" fill="#f4a261"/>
        <circle cx="67" cy="67" r="7" fill="#ffba08"/>
        <path d="M52 58 Q60 50 68 58" fill="none" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
        <circle cx="76" cy="58" r="4" fill="#2d6a4f"/>
      </svg>`,
    biryani: `
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <path d="M22 64 C22 98 98 98 98 64 Z" fill="#495057" stroke="#212529" stroke-width="3"/>
        <ellipse cx="60" cy="62" rx="38" ry="14" fill="#ffd166"/>
        <circle cx="46" cy="60" r="4" fill="#e85d04"/>
        <circle cx="64" cy="58" r="5" fill="#d62828"/>
        <circle cx="76" cy="63" r="4" fill="#2d6a4f"/>
        <path d="M46 42 Q49 32 45 24 M60 40 Q64 30 60 22 M74 42 Q78 32 74 24" fill="none" stroke="#adb5bd" stroke-width="2.5" stroke-linecap="round"/>
      </svg>`,
    dessert: `
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <rect x="28" y="54" width="64" height="36" rx="10" fill="#5c3317"/>
        <path d="M28 56 Q44 68 60 56 T92 56 L92 46 Q60 36 28 46 Z" fill="#3a1f0d"/>
        <circle cx="60" cy="36" r="10" fill="#d62828"/>
        <path d="M60 26 Q66 18 72 20" fill="none" stroke="#2d6a4f" stroke-width="3" stroke-linecap="round"/>
      </svg>`,
    drink: `
      <svg viewBox="0 0 120 120" aria-hidden="true">
        <polygon points="36,34 84,34 76,98 44,98" fill="#ffb703" stroke="#e85d04" stroke-width="3"/>
        <line x1="68" y1="16" x2="58" y2="54" stroke="#d62828" stroke-width="5" stroke-linecap="round"/>
        <circle cx="52" cy="56" r="6" fill="#fff3cd" opacity="0.8"/>
        <circle cx="66" cy="70" r="7" fill="#fff3cd" opacity="0.8"/>
        <circle cx="55" cy="82" r="5" fill="#fff3cd" opacity="0.8"/>
      </svg>`
  };

  /**
   * 12 curated dishes across 4 menu categories with Veg / Non-Veg tags,
   * ratings, prep times, calories, and ingredients.
   */
  const MENU_DATA = [
    {
      id: "qb-101",
      name: "Margherita Classica Pizza",
      category: "Pizza & Pasta",
      diet: "Veg",
      price: 299,
      rating: 4.8,
      prepTime: "20 min",
      calories: "640 kcal",
      featured: true,
      artKey: "pizza",
      description: "Wood-fired thin crust topped with San Marzano tomato sauce, fresh mozzarella, and sweet basil.",
      ingredients: ["Artisan Flour Dough", "Mozzarella", "San Marzano Tomatoes", "Fresh Basil", "Extra Virgin Olive Oil"]
    },
    {
      id: "qb-102",
      name: "Smoky Pepperoni Feast",
      category: "Pizza & Pasta",
      diet: "Non-Veg",
      price: 389,
      rating: 4.9,
      prepTime: "22 min",
      calories: "790 kcal",
      featured: true,
      artKey: "pizza",
      description: "Double-layered crispy chicken pepperoni over rich herb marinara and aged cheddar-mozzarella blend.",
      ingredients: ["Hand-Tossed Crust", "Chicken Pepperoni", "Aged Mozzarella", "Oregano Marinara"]
    },
    {
      id: "qb-103",
      name: "Creamy Pesto Penne Pasta",
      category: "Pizza & Pasta",
      diet: "Veg",
      price: 279,
      rating: 4.6,
      prepTime: "18 min",
      calories: "580 kcal",
      featured: false,
      artKey: "pasta",
      description: "Al dente penne tossed in basil-pine nut pesto cream with roasted cherry tomatoes and parmesan.",
      ingredients: ["Durum Wheat Penne", "Basil Pesto", "Parmesan", "Cherry Tomatoes", "Garlic Bread"]
    },
    {
      id: "qb-201",
      name: "Crispy Paneer Crunch Burger",
      category: "Burgers",
      diet: "Veg",
      price: 219,
      rating: 4.7,
      prepTime: "15 min",
      calories: "540 kcal",
      featured: true,
      artKey: "burger",
      description: "Spiced panko-crusted cottage cheese patty, chipotle mayo, pickled jalapenos, and crisp lettuce in a brioche bun.",
      ingredients: ["Brioche Bun", "Spiced Paneer Patty", "Chipotle Mayo", "Cheddar Slice", "Iceberg Lettuce"]
    },
    {
      id: "qb-202",
      name: "Double Smash Chicken Burger",
      category: "Burgers",
      diet: "Non-Veg",
      price: 269,
      rating: 4.8,
      prepTime: "16 min",
      calories: "690 kcal",
      featured: true,
      artKey: "burger",
      description: "Two seared herb-chicken patties stacked with caramelized onions, melted cheese, and smoky barbecue glaze.",
      ingredients: ["Sesame Brioche", "Double Chicken Patty", "Smoky BBQ Glaze", "Caramelized Onions", "Cheddar"]
    },
    {
      id: "qb-203",
      name: "Classic Herb Veg Sliders (2 pcs)",
      category: "Burgers",
      diet: "Veg",
      price: 189,
      rating: 4.5,
      prepTime: "14 min",
      calories: "460 kcal",
      featured: false,
      artKey: "burger",
      description: "Two mini toasted potato-brioche sliders packed with garden-herb vegetable patties and garlic aioli.",
      ingredients: ["Mini Brioche", "Garden Veg Patty", "Garlic Aioli", "Gherkins"]
    },
    {
      id: "qb-301",
      name: "Butter Chicken & Garlic Naan",
      category: "Indian Meals",
      diet: "Non-Veg",
      price: 349,
      rating: 4.9,
      prepTime: "25 min",
      calories: "780 kcal",
      featured: true,
      artKey: "indian",
      description: "Char-grilled tandoori chicken simmered in velvety tomato-butter gravy served with two warm garlic naans.",
      ingredients: ["Tandoori Chicken", "Tomato Makhani Gravy", "Butter & Cream", "2 Garlic Naans", "Pickled Onions"]
    },
    {
      id: "qb-302",
      name: "Paneer Tikka Masala Bowl",
      category: "Indian Meals",
      diet: "Veg",
      price: 299,
      rating: 4.7,
      prepTime: "20 min",
      calories: "620 kcal",
      featured: false,
      artKey: "indian",
      description: "Smoky roasted paneer cubes in spiced onion-tomato masala paired with fragrant jeera basmati rice.",
      ingredients: ["Tandoori Paneer", "Spiced Masala Gravy", "Jeera Basmati Rice", "Mint Chutney"]
    },
    {
      id: "qb-303",
      name: "Hyderabadi Dum Biryani",
      category: "Indian Meals",
      diet: "Non-Veg",
      price: 329,
      rating: 4.8,
      prepTime: "24 min",
      calories: "740 kcal",
      featured: true,
      artKey: "biryani",
      description: "Slow-cooked saffron basmati rice layered with marinated chicken, fried onions, and cool cucumber raita.",
      ingredients: ["Aged Basmati Rice", "Saffron & Whole Spices", "Marinated Chicken", "Cucumber Raita"]
    },
    {
      id: "qb-401",
      name: "Belgian Choco Lava Cake",
      category: "Desserts & Drinks",
      diet: "Veg",
      price: 149,
      rating: 4.9,
      prepTime: "12 min",
      calories: "410 kcal",
      featured: false,
      artKey: "dessert",
      description: "Warm dark-chocolate sponge with a molten fudge center dusted with cocoa powder.",
      ingredients: ["70% Dark Chocolate", "Cocoa Sponge", "Molten Ganache", "Vanilla Sugar"]
    },
    {
      id: "qb-402",
      name: "Mango Mint Cooler",
      category: "Desserts & Drinks",
      diet: "Veg",
      price: 119,
      rating: 4.6,
      prepTime: "8 min",
      calories: "180 kcal",
      featured: false,
      artKey: "drink",
      description: "Chilled Alphonso mango puree muddled with fresh mint leaves, lime zest, and sparkling soda.",
      ingredients: ["Alphonso Mango", "Fresh Mint", "Lime Juice", "Sparkling Soda"]
    },
    {
      id: "qb-403",
      name: "Cold Brew Hazelnut Latte",
      category: "Desserts & Drinks",
      diet: "Veg",
      price: 159,
      rating: 4.7,
      prepTime: "8 min",
      calories: "210 kcal",
      featured: false,
      artKey: "drink",
      description: "18-hour steeped Arabica cold brew blended with roasted hazelnut syrup and velvety chilled milk.",
      ingredients: ["Arabica Cold Brew", "Roasted Hazelnut", "Chilled Milk", "Ice"]
    }
  ];

  /**
   * Promo code table — extensible key/value lookup.
   */
  const PROMO_CODES = {
    FRESH20: {
      code: "FRESH20",
      discountPercent: 20,
      description: "20% off your food subtotal"
    }
  };

  /**
   * Customer reviews displayed on the home page.
   */
  const REVIEWS_DATA = [
    {
      name: "Aarav Mehta",
      initials: "AM",
      location: "Indiranagar, Bengaluru",
      rating: 5,
      quote: "Ordered Butter Chicken and Margherita Pizza at 9 PM — arrived piping hot in 23 minutes with zero spillage!"
    },
    {
      name: "Priya Nair",
      initials: "PN",
      location: "Koregaon Park, Pune",
      rating: 5,
      quote: "The veg/non-veg filter and live order tracker make ordering dinner after work effortless. FRESH20 saved me ₹140!"
    }
  ];

  /**
   * Dynamic FAQ items for contact.html accordion.
   */
  const FAQ_DATA = [
    {
      id: "faq-1",
      question: "How fast does QuickBite deliver my order?",
      answer: "Most orders arrive within 25 to 30 minutes. You can follow every stage live from Order Placed to Delivered on our Track Orders page."
    },
    {
      id: "faq-2",
      question: "How do I qualify for free delivery?",
      answer: "Orders with a subtotal of ₹499 or more automatically receive free delivery. Below ₹499, a flat ₹40 delivery fee applies."
    },
    {
      id: "faq-3",
      question: "How do I apply the FRESH20 promo code?",
      answer: "Visit the Cart & Checkout page, type FRESH20 into the Promo Code field, and click Apply to get an instant 20% discount on your subtotal."
    },
    {
      id: "faq-4",
      question: "Can I leave custom delivery instructions for the rider?",
      answer: "Yes! On the Track Orders page, you can enter and save rider instructions (such as gate codes or contactless drop-off) directly to your browser storage."
    },
    {
      id: "faq-5",
      question: "Does QuickBite work offline for this demo?",
      answer: "Yes. All menu data, cart persistence, placed orders, theme preferences, and FAQs run 100% locally in your browser using JavaScript and localStorage."
    }
  ];

  /**
   * Four-stage order tracking pipeline.
   */
  const ORDER_STAGES = [
    "Order Placed",
    "Preparing in Kitchen",
    "Out for Delivery",
    "Delivered"
  ];

  /**
   * Default demo orders seeded on first visit or when "Reset Demo Data" is clicked.
   */
  const DEFAULT_DEMO_ORDERS = [
    {
      id: "QB-9042",
      placedAt: "Today, 07:45 PM",
      customerName: "Rohan Sharma",
      phone: "9876543210",
      address: "42 Parkview Residency, Sector 14, Bengaluru - 560038",
      paymentMethod: "UPI / Instant Pay",
      stageIndex: 1,
      status: "Preparing in Kitchen",
      promoCode: "FRESH20",
      subtotal: 648,
      discount: 129.6,
      deliveryFee: 0,
      tax: 25.92,
      total: 544.32,
      items: [
        { id: "qb-301", name: "Butter Chicken & Garlic Naan", price: 349, quantity: 1 },
        { id: "qb-101", name: "Margherita Classica Pizza", price: 299, quantity: 1 }
      ]
    },
    {
      id: "QB-8819",
      placedAt: "Yesterday, 01:15 PM",
      customerName: "Rohan Sharma",
      phone: "9876543210",
      address: "42 Parkview Residency, Sector 14, Bengaluru - 560038",
      paymentMethod: "Cash on Delivery",
      stageIndex: 3,
      status: "Delivered",
      promoCode: null,
      subtotal: 368,
      discount: 0,
      deliveryFee: 40,
      tax: 18.4,
      total: 426.4,
      items: [
        { id: "qb-201", name: "Crispy Paneer Crunch Burger", price: 219, quantity: 1 },
        { id: "qb-401", name: "Belgian Choco Lava Cake", price: 149, quantity: 1 }
      ]
    }
  ];

  global.QUICKBITE_DATA = {
    DISH_ARTWORKS,
    MENU_DATA,
    PROMO_CODES,
    REVIEWS_DATA,
    FAQ_DATA,
    ORDER_STAGES,
    DEFAULT_DEMO_ORDERS,
    PRICING: {
      FREE_DELIVERY_THRESHOLD: 499,
      DELIVERY_FEE: 40,
      TAX_RATE: 0.05
    }
  };
})(window);
