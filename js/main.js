/* ==========================================================================
   QuickBite — Core Application Logic (ES6+, IIFE, 100% Offline)
   ========================================================================== */

(function () {
  "use strict";

  const DATA = window.QUICKBITE_DATA || {};
  const MENU_DATA = DATA.MENU_DATA || [];
  const PROMO_CODES = DATA.PROMO_CODES || {};
  const FAQ_DATA = DATA.FAQ_DATA || [];
  const REVIEWS_DATA = DATA.REVIEWS_DATA || [];
  const ORDER_STAGES = DATA.ORDER_STAGES || [
    "Order Placed",
    "Preparing in Kitchen",
    "Out for Delivery",
    "Delivered"
  ];
  const DEFAULT_DEMO_ORDERS = DATA.DEFAULT_DEMO_ORDERS || [];
  const PRICING = DATA.PRICING || {
    FREE_DELIVERY_THRESHOLD: 499,
    DELIVERY_FEE: 40,
    TAX_RATE: 0.05
  };
  const DISH_ARTWORKS = DATA.DISH_ARTWORKS || {};

  const STORAGE_KEYS = {
    CART: "quickbite_cart",
    ORDERS: "quickbite_orders",
    THEME: "quickbite_theme",
    PROMO: "quickbite_promo",
    RIDER_NOTES: "quickbite_rider_instructions",
    NEWSLETTER: "quickbite_newsletter_email",
    USERS: "quickbite_users",
    SESSION: "quickbite_current_user"
  };

  const DEMO_USER = {
    name: "Demo Foodie",
    email: "demo@quickbite.in",
    phone: "9876543210",
    password: "QuickBite123",
    createdAt: "Pre-configured Demo Account"
  };

  /* ------------------------------------------------------------------------
     Security & Formatting Utilities
     ------------------------------------------------------------------------ */

  /**
   * Escapes special HTML characters to prevent Cross-Site Scripting (XSS)
   * when rendering user input into the DOM.
   */
  function escapeHTML(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatCurrency(amount) {
    const num = Number(amount) || 0;
    const rounded = Math.round(num * 100) / 100;
    return Number.isInteger(rounded) ? `₹${rounded}` : `₹${rounded.toFixed(2)}`;
  }

  function getDishArt(artKey) {
    return DISH_ARTWORKS[artKey] || DISH_ARTWORKS.pizza || "";
  }

  /* ------------------------------------------------------------------------
     localStorage Helpers
     ------------------------------------------------------------------------ */

  function readStorage(key, fallback) {
    try {
      const raw = window.localStorage.getItem(key);
      if (raw === null) return fallback;
      return JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      return false;
    }
  }

  function getCart() {
    const cart = readStorage(STORAGE_KEYS.CART, []);
    return Array.isArray(cart) ? cart : [];
  }

  function saveCart(cart) {
    writeStorage(STORAGE_KEYS.CART, cart);
    updateCartBadge();
  }

  function getOrders() {
    const existing = window.localStorage.getItem(STORAGE_KEYS.ORDERS);
    if (existing === null) {
      const cloned = JSON.parse(JSON.stringify(DEFAULT_DEMO_ORDERS));
      writeStorage(STORAGE_KEYS.ORDERS, cloned);
      return cloned;
    }
    const parsed = readStorage(STORAGE_KEYS.ORDERS, []);
    return Array.isArray(parsed) ? parsed : [];
  }

  function saveOrders(orders) {
    writeStorage(STORAGE_KEYS.ORDERS, orders);
  }

  /* ------------------------------------------------------------------------
     Session & Authentication Helpers (Resets on Every Refresh)
     ------------------------------------------------------------------------ */

  function isPageReload() {
    try {
      if (window.performance && typeof window.performance.getEntriesByType === "function") {
        const entries = window.performance.getEntriesByType("navigation");
        if (entries && entries.length > 0 && entries[0].type === "reload") {
          return true;
        }
      }
      if (window.performance && window.performance.navigation && window.performance.navigation.type === 1) {
        return true;
      }
    } catch (err) {
      // Ignore Navigation Timing API errors
    }
    return false;
  }

  function readUsers() {
    const parsed = readStorage(STORAGE_KEYS.USERS, null);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [DEMO_USER];
    }
    return parsed;
  }

  function saveUsers(users) {
    writeStorage(STORAGE_KEYS.USERS, users);
  }

  function getCurrentUser() {
    try {
      window.localStorage.removeItem(STORAGE_KEYS.SESSION);
      const raw = window.sessionStorage.getItem(STORAGE_KEYS.SESSION);
      return raw ? JSON.parse(raw) : null;
    } catch (err) {
      return null;
    }
  }

  function setCurrentUser(user) {
    try {
      window.localStorage.removeItem(STORAGE_KEYS.SESSION);
      window.sessionStorage.removeItem(STORAGE_KEYS.SESSION);
      if (user) {
        window.sessionStorage.setItem(
          STORAGE_KEYS.SESSION,
          JSON.stringify({
            name: user.name,
            email: user.email,
            phone: user.phone,
            createdAt: user.createdAt
          })
        );
      }
    } catch (err) {
      // Ignore storage errors in restricted modes
    }
  }

  /* ------------------------------------------------------------------------
     Cart State & Pricing Calculations
     ------------------------------------------------------------------------ */

  function addToCart(dishId, quantity = 1) {
    const dish = MENU_DATA.find((item) => item.id === dishId);
    if (!dish) return;

    const cart = getCart();
    const existing = cart.find((item) => item.id === dishId);
    if (existing) {
      existing.quantity += quantity;
    } else {
      cart.push({
        id: dish.id,
        name: dish.name,
        price: dish.price,
        category: dish.category,
        diet: dish.diet,
        artKey: dish.artKey,
        quantity
      });
    }

    saveCart(cart);
    showToast(`Added "${dish.name}" to your cart.`);
  }

  function updateCartItemQuantity(dishId, delta) {
    const cart = getCart();
    const target = cart.find((item) => item.id === dishId);
    if (!target) return;

    target.quantity += delta;
    const updated = cart.filter((item) => item.quantity > 0);
    saveCart(updated);
  }

  function removeCartItem(dishId) {
    const cart = getCart();
    const updated = cart.filter((item) => item.id !== dishId);
    saveCart(updated);
  }

  function calculateCartTotals(cart, promoCode) {
    const subtotal = cart.reduce(
      (sum, item) => sum + Number(item.price) * Number(item.quantity),
      0
    );

    const promo = promoCode ? PROMO_CODES[promoCode.toUpperCase()] : null;
    const discount = promo ? subtotal * (promo.discountPercent / 100) : 0;
    const discountedSubtotal = Math.max(0, subtotal - discount);

    const deliveryFee =
      subtotal === 0 || subtotal >= PRICING.FREE_DELIVERY_THRESHOLD
        ? 0
        : PRICING.DELIVERY_FEE;

    const tax = discountedSubtotal * PRICING.TAX_RATE;
    const total = discountedSubtotal + deliveryFee + tax;
    const remainingForFreeDelivery = Math.max(
      0,
      PRICING.FREE_DELIVERY_THRESHOLD - subtotal
    );

    return {
      subtotal,
      discount,
      deliveryFee,
      tax,
      total,
      remainingForFreeDelivery,
      appliedPromo: promo ? promo.code : null
    };
  }

  function updateCartBadge() {
    const badges = document.querySelectorAll("[data-cart-badge]");
    const totalCount = getCart().reduce((sum, item) => sum + item.quantity, 0);
    badges.forEach((badge) => {
      badge.textContent = String(totalCount);
      badge.setAttribute("aria-label", `${totalCount} items in cart`);
    });
  }

  /* ------------------------------------------------------------------------
     Shared UI: Toast, Theme Toggle, Mobile Hamburger Menu
     ------------------------------------------------------------------------ */

  function showToast(message) {
    let container = document.getElementById("toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "toast-container";
      container.className = "toast-container";
      container.setAttribute("aria-live", "polite");
      document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    container.appendChild(toast);

    window.setTimeout(() => {
      toast.remove();
    }, 2800);
  }

  function initThemeToggle() {
    const savedTheme = window.localStorage.getItem(STORAGE_KEYS.THEME);
    const isDark = savedTheme === "dark";
    document.body.classList.toggle("dark-theme", isDark);

    const toggleBtn = document.getElementById("theme-toggle");
    if (!toggleBtn) return;

    const syncIcon = (dark) => {
      toggleBtn.setAttribute("aria-pressed", String(dark));
      toggleBtn.setAttribute(
        "aria-label",
        dark ? "Switch to light theme" : "Switch to dark theme"
      );
      toggleBtn.innerHTML = dark
        ? `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>`
        : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
    };

    syncIcon(isDark);

    toggleBtn.addEventListener("click", () => {
      const nextDark = !document.body.classList.contains("dark-theme");
      document.body.classList.toggle("dark-theme", nextDark);
      try {
        window.localStorage.setItem(STORAGE_KEYS.THEME, nextDark ? "dark" : "light");
      } catch (err) {
        // Ignore storage errors in restricted modes
      }
      syncIcon(nextDark);
    });
  }

  function initMobileMenu() {
    const btn = document.getElementById("hamburger-btn");
    const navMenu = document.getElementById("primary-nav-menu");
    if (!btn || !navMenu) return;

    btn.addEventListener("click", () => {
      const expanded = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", String(!expanded));
      navMenu.classList.toggle("open", !expanded);
    });

    navMenu.addEventListener("click", (event) => {
      if (event.target.closest("a")) {
        btn.setAttribute("aria-expanded", "false");
        navMenu.classList.remove("open");
      }
    });
  }

  /* ------------------------------------------------------------------------
     Shared Dish Card Renderer & Modal
     ------------------------------------------------------------------------ */

  function renderDishCardHTML(dish) {
    const isVeg = dish.diet === "Veg";
    const dietClass = isVeg ? "veg" : "non-veg";

    return `
      <article class="dish-card" data-dish-id="${escapeHTML(dish.id)}">
        <div class="dish-thumb">
          <div class="dish-badges-top">
            <span class="diet-badge">
              <span class="diet-dot ${dietClass}" aria-hidden="true"></span>
              ${escapeHTML(dish.diet)}
            </span>
            <span class="rating-pill" aria-label="Rated ${dish.rating} out of 5">
              ★ ${dish.rating.toFixed(1)}
            </span>
          </div>
          ${getDishArt(dish.artKey)}
        </div>
        <div class="dish-body">
          <span class="dish-category">${escapeHTML(dish.category)}</span>
          <h3 class="dish-title">${escapeHTML(dish.name)}</h3>
          <p class="dish-desc">${escapeHTML(dish.description)}</p>
          <div class="dish-meta">
            <span>Prep: ${escapeHTML(dish.prepTime)}</span>
            <span>${escapeHTML(dish.calories)}</span>
          </div>
          <div class="dish-footer">
            <span class="dish-price">${formatCurrency(dish.price)}</span>
            <div class="dish-actions">
              <button
                type="button"
                class="btn btn-outline btn-sm"
                data-action="details"
                data-id="${escapeHTML(dish.id)}"
              >
                Details
              </button>
              <button
                type="button"
                class="btn btn-primary btn-sm"
                data-action="add-to-cart"
                data-id="${escapeHTML(dish.id)}"
              >
                + Add to Cart
              </button>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function createDishModalController() {
    const backdrop = document.getElementById("dish-modal");
    if (!backdrop) return null;

    const titleEl = document.getElementById("modal-dish-title");
    const bodyEl = document.getElementById("modal-dish-body");
    const closeBtn = document.getElementById("modal-close-btn");

    function close() {
      backdrop.classList.remove("open");
      backdrop.setAttribute("aria-hidden", "true");
    }

    function open(dishId) {
      const dish = MENU_DATA.find((item) => item.id === dishId);
      if (!dish || !titleEl || !bodyEl) return;

      const isVeg = dish.diet === "Veg";
      const ingredientsHTML = dish.ingredients
        .map((ing) => `<li>${escapeHTML(ing)}</li>`)
        .join("");

      titleEl.textContent = dish.name;
      bodyEl.innerHTML = `
        <div class="modal-art">${getDishArt(dish.artKey)}</div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; margin-bottom:0.75rem;">
          <span class="diet-badge">
            <span class="diet-dot ${isVeg ? "veg" : "non-veg"}" aria-hidden="true"></span>
            ${escapeHTML(dish.diet)} · ${escapeHTML(dish.category)}
          </span>
          <span class="rating-pill">★ ${dish.rating.toFixed(1)} · ${escapeHTML(dish.prepTime)}</span>
        </div>
        <p>${escapeHTML(dish.description)}</p>
        <p style="font-size:0.9rem; color:var(--text-secondary);"><strong>Calories:</strong> ${escapeHTML(dish.calories)}</p>
        <h4 style="margin-bottom:0.4rem;">Key Ingredients</h4>
        <ul style="padding-left:1.25rem; margin-bottom:1.25rem; color:var(--text-secondary);">
          ${ingredientsHTML}
        </ul>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:1rem; padding-top:1rem; border-top:1px solid var(--border-color);">
          <strong style="font-size:1.35rem;">${formatCurrency(dish.price)}</strong>
          <button type="button" class="btn btn-primary" data-modal-add="${escapeHTML(dish.id)}">
            + Add to Cart
          </button>
        </div>
      `;

      backdrop.classList.add("open");
      backdrop.setAttribute("aria-hidden", "false");
      if (closeBtn) closeBtn.focus();
    }

    if (closeBtn) {
      closeBtn.addEventListener("click", close);
    }

    backdrop.addEventListener("click", (event) => {
      if (event.target === backdrop) {
        close();
      }
      const addBtn = event.target.closest("[data-modal-add]");
      if (addBtn) {
        addToCart(addBtn.dataset.modalAdd);
        close();
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && backdrop.classList.contains("open")) {
        close();
      }
    });

    return { open, close };
  }

  /* ------------------------------------------------------------------------
     Validation Helpers (Used with novalidate Forms)
     ------------------------------------------------------------------------ */

  function setFieldError(inputEl, errorEl, message) {
    if (inputEl) {
      inputEl.classList.toggle("is-invalid", Boolean(message));
      inputEl.setAttribute("aria-invalid", message ? "true" : "false");
    }
    if (errorEl) {
      errorEl.textContent = message || "";
    }
  }

  function validateEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email).trim());
  }

  /* ------------------------------------------------------------------------
     Page 1: Home / Landing Page & Login Gate (index.html)
     ------------------------------------------------------------------------ */

  let homeInitialized = false;

  function renderNavAuthControl(onSignOut) {
    const navActions = document.querySelector(".nav-actions");
    const themeToggle = document.getElementById("theme-toggle");
    if (!navActions) return;

    const existing = document.getElementById("nav-user-pill");
    if (existing) existing.remove();

    const user = getCurrentUser();
    if (!user) return;

    const pill = document.createElement("div");
    pill.id = "nav-user-pill";
    pill.className = "nav-user-pill";
    pill.innerHTML = `
      <span class="nav-user-name" title="${escapeHTML(user.email)}">${escapeHTML(user.name)}</span>
      <button type="button" class="nav-signout-btn" id="nav-signout-btn">Sign Out</button>
    `;

    if (themeToggle && themeToggle.parentNode === navActions) {
      navActions.insertBefore(pill, themeToggle);
    } else {
      navActions.appendChild(pill);
    }

    const signoutBtn = document.getElementById("nav-signout-btn");
    if (signoutBtn) {
      signoutBtn.addEventListener("click", () => {
        setCurrentUser(null);
        if (typeof onSignOut === "function") {
          onSignOut();
        } else {
          window.location.replace("index.html");
        }
      });
    }
  }

  function initHomeAuthAndPage() {
    const authGateSection = document.getElementById("auth-gate-section");
    const homeContent = document.getElementById("home-content");

    if (!authGateSection || !homeContent) {
      document.body.classList.remove("auth-locked");
      initHomePage();
      return;
    }

    const tabSignin = document.getElementById("tab-signin");
    const tabRegister = document.getElementById("tab-register");
    const panelSignin = document.getElementById("panel-signin");
    const panelRegister = document.getElementById("panel-register");

    const signinForm = document.getElementById("signin-form");
    const registerForm = document.getElementById("register-form");
    const signinFeedback = document.getElementById("signin-feedback");
    const registerFeedback = document.getElementById("register-feedback");

    const fillDemoBtn = document.getElementById("fill-demo-btn");
    const forgotBtn = document.getElementById("forgot-password-btn");
    const regPasswordInput = document.getElementById("register-password");
    const strengthFill = document.getElementById("password-strength-fill");
    const strengthLabel = document.getElementById("password-strength-label");

    function resetPasswordToggles() {
      document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
        const targetId = btn.getAttribute("data-toggle-password");
        const input = document.getElementById(targetId);
        if (input) input.type = "password";
        btn.textContent = "Show";
        btn.setAttribute("aria-label", "Show password");
      });
    }

    function switchTab(mode) {
      const isSignin = mode === "signin";
      if (tabSignin && panelSignin) {
        tabSignin.classList.toggle("active", isSignin);
        tabSignin.setAttribute("aria-selected", String(isSignin));
        panelSignin.hidden = !isSignin;
      }
      if (tabRegister && panelRegister) {
        tabRegister.classList.toggle("active", !isSignin);
        tabRegister.setAttribute("aria-selected", String(!isSignin));
        panelRegister.hidden = isSignin;
      }
      resetPasswordToggles();
    }

    function lockToLoginView(showSignOutToast) {
      document.body.classList.add("auth-locked");
      authGateSection.hidden = false;
      homeContent.hidden = true;
      renderNavAuthControl();
      switchTab("signin");
      if (signinForm) signinForm.reset();
      if (registerForm) registerForm.reset();
      resetPasswordToggles();
      if (strengthFill && strengthLabel) {
        strengthFill.style.width = "0%";
        strengthLabel.textContent = "Enter password";
      }
      if (signinFeedback) {
        signinFeedback.className = "form-feedback";
        signinFeedback.textContent = "";
      }
      if (registerFeedback) {
        registerFeedback.className = "form-feedback";
        registerFeedback.textContent = "";
      }
      window.scrollTo({ top: 0, behavior: "auto" });
      if (showSignOutToast) {
        showToast("You have been signed out.");
      }
    }

    function unlockHomeView() {
      document.body.classList.remove("auth-locked");
      authGateSection.hidden = true;
      homeContent.hidden = false;
      renderNavAuthControl(() => lockToLoginView(true));
      if (!homeInitialized) {
        homeInitialized = true;
        initHomePage();
      }
      window.scrollTo({ top: 0, behavior: "auto" });
    }

    if (tabSignin) tabSignin.addEventListener("click", () => switchTab("signin"));
    if (tabRegister) tabRegister.addEventListener("click", () => switchTab("register"));

    document.querySelectorAll("[data-switch-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        switchTab(btn.getAttribute("data-switch-tab"));
      });
    });

    document.querySelectorAll("[data-toggle-password]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.getAttribute("data-toggle-password");
        const input = document.getElementById(targetId);
        if (!input) return;
        const isHidden = input.type === "password";
        input.type = isHidden ? "text" : "password";
        btn.textContent = isHidden ? "Hide" : "Show";
        btn.setAttribute("aria-label", isHidden ? "Hide password" : "Show password");
      });
    });

    if (regPasswordInput && strengthFill && strengthLabel) {
      regPasswordInput.addEventListener("input", () => {
        const val = regPasswordInput.value;
        let score = 0;
        if (val.length >= 6) score += 1;
        if (val.length >= 10) score += 1;
        if (/[A-Z]/.test(val) && /[a-z]/.test(val)) score += 1;
        if (/[0-9]/.test(val) || /[^A-Za-z0-9]/.test(val)) score += 1;

        if (!val) {
          strengthFill.style.width = "0%";
          strengthLabel.textContent = "Enter password";
          return;
        }

        const levels = [
          { width: "25%", color: "var(--danger-color)", text: "Weak" },
          { width: "50%", color: "var(--brand-accent)", text: "Fair" },
          { width: "75%", color: "var(--brand-primary)", text: "Good" },
          { width: "100%", color: "var(--success-color)", text: "Strong" }
        ];
        const level = levels[Math.max(0, score - 1)];
        strengthFill.style.width = level.width;
        strengthFill.style.backgroundColor = level.color;
        strengthLabel.textContent = level.text;
      });
    }

    if (fillDemoBtn) {
      fillDemoBtn.addEventListener("click", () => {
        switchTab("signin");
        const emailEl = document.getElementById("signin-email");
        const passEl = document.getElementById("signin-password");
        if (emailEl) emailEl.value = DEMO_USER.email;
        if (passEl) passEl.value = DEMO_USER.password;
        setFieldError(emailEl, document.getElementById("error-signin-email"), "");
        setFieldError(passEl, document.getElementById("error-signin-password"), "");
        if (signinFeedback) {
          signinFeedback.className = "form-feedback";
          signinFeedback.textContent = "";
        }
        showToast("Demo credentials filled. Click Sign In to continue.");
      });
    }

    if (forgotBtn) {
      forgotBtn.addEventListener("click", () => {
        const emailInput = document.getElementById("signin-email");
        const emailVal = emailInput ? emailInput.value.trim() : "";
        if (signinFeedback) {
          signinFeedback.className = "form-feedback visible success";
          signinFeedback.innerHTML = validateEmail(emailVal)
            ? `Offline demo: A password reset link would be sent to <strong>${escapeHTML(emailVal)}</strong>.`
            : "Offline demo: Enter your email above, or use the Quick Demo Sign-In button.";
        }
      });
    }

    if (signinForm) {
      signinForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const emailInput = document.getElementById("signin-email");
        const passInput = document.getElementById("signin-password");
        const emailErr = document.getElementById("error-signin-email");
        const passErr = document.getElementById("error-signin-password");

        let isValid = true;
        const emailVal = emailInput.value.trim().toLowerCase();
        const passVal = passInput.value;

        if (!validateEmail(emailVal)) {
          setFieldError(emailInput, emailErr, "Please enter a valid email address.");
          isValid = false;
        } else {
          setFieldError(emailInput, emailErr, "");
        }

        if (passVal.length < 6) {
          setFieldError(passInput, passErr, "Password must be at least 6 characters.");
          isValid = false;
        } else {
          setFieldError(passInput, passErr, "");
        }

        if (!isValid) return;

        const users = readUsers();
        const matched = users.find(
          (u) => u.email.toLowerCase() === emailVal && u.password === passVal
        );

        if (!matched) {
          if (signinFeedback) {
            signinFeedback.className = "form-feedback visible error";
            signinFeedback.textContent =
              "Invalid email or password. Please try again, register a new account, or use the Demo credentials.";
          }
          return;
        }

        setCurrentUser(matched);
        signinForm.reset();
        resetPasswordToggles();
        if (signinFeedback) {
          signinFeedback.className = "form-feedback";
          signinFeedback.textContent = "";
        }
        unlockHomeView();
        showToast(`Welcome back, ${matched.name}!`);
      });
    }

    if (registerForm) {
      registerForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const nameInput = document.getElementById("register-name");
        const emailInput = document.getElementById("register-email");
        const phoneInput = document.getElementById("register-phone");
        const passInput = document.getElementById("register-password");
        const confirmInput = document.getElementById("register-confirm");

        const nameErr = document.getElementById("error-register-name");
        const emailErr = document.getElementById("error-register-email");
        const phoneErr = document.getElementById("error-register-phone");
        const passErr = document.getElementById("error-register-password");
        const confirmErr = document.getElementById("error-register-confirm");

        let isValid = true;
        const nameVal = nameInput.value.trim();
        const emailVal = emailInput.value.trim().toLowerCase();
        const phoneVal = phoneInput.value.trim();
        const passVal = passInput.value;
        const confirmVal = confirmInput.value;

        if (nameVal.length < 2) {
          setFieldError(nameInput, nameErr, "Please enter your full name (at least 2 characters).");
          isValid = false;
        } else {
          setFieldError(nameInput, nameErr, "");
        }

        if (!validateEmail(emailVal)) {
          setFieldError(emailInput, emailErr, "Please enter a valid email address.");
          isValid = false;
        } else {
          setFieldError(emailInput, emailErr, "");
        }

        if (!/^\d{10}$/.test(phoneVal)) {
          setFieldError(phoneInput, phoneErr, "Enter a valid 10-digit mobile number.");
          isValid = false;
        } else {
          setFieldError(phoneInput, phoneErr, "");
        }

        if (passVal.length < 6) {
          setFieldError(passInput, passErr, "Password must be at least 6 characters.");
          isValid = false;
        } else {
          setFieldError(passInput, passErr, "");
        }

        if (confirmVal !== passVal || !confirmVal) {
          setFieldError(confirmInput, confirmErr, "Passwords do not match.");
          isValid = false;
        } else {
          setFieldError(confirmInput, confirmErr, "");
        }

        if (!isValid) return;

        const users = readUsers();
        if (users.some((u) => u.email.toLowerCase() === emailVal)) {
          setFieldError(emailInput, emailErr, "An account with this email already exists.");
          if (registerFeedback) {
            registerFeedback.className = "form-feedback visible error";
            registerFeedback.textContent = "This email is already registered. Try signing in instead.";
          }
          return;
        }

        const newUser = {
          name: nameVal,
          email: emailVal,
          phone: phoneVal,
          password: passVal,
          createdAt: `Joined ${new Date().toLocaleDateString([], { dateStyle: "medium" })}`
        };

        users.push(newUser);
        saveUsers(users);
        setCurrentUser(newUser);

        registerForm.reset();
        resetPasswordToggles();
        if (strengthFill && strengthLabel) {
          strengthFill.style.width = "0%";
          strengthLabel.textContent = "Enter password";
        }
        if (registerFeedback) {
          registerFeedback.className = "form-feedback";
          registerFeedback.textContent = "";
        }
        unlockHomeView();
        showToast(`Account created! Welcome to QuickBite, ${newUser.name}.`);
      });
    }

    window.addEventListener("pageshow", (event) => {
      if (event.persisted) {
        if (isPageReload() || !getCurrentUser()) {
          setCurrentUser(null);
          lockToLoginView(false);
        }
      }
    });

    if (getCurrentUser()) {
      unlockHomeView();
    } else {
      lockToLoginView(false);
    }
  }

  function initHomePage() {
    initStatCounters();
    renderFeaturedDishes();
    initReviewSwitcher();
    initNewsletterForm();
  }

  function initStatCounters() {
    const counters = document.querySelectorAll("[data-counter-target]");
    if (!counters.length) return;

    const animateCounter = (el) => {
      if (el.dataset.animated === "true") return;
      el.dataset.animated = "true";

      const target = Number(el.dataset.counterTarget) || 0;
      const suffix = el.dataset.counterSuffix || "";
      const decimals = Number(el.dataset.counterDecimals) || 0;
      const duration = 900;
      const startTime = performance.now();

      function tick(now) {
        const progress = Math.min((now - startTime) / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        const current = target * eased;
        el.textContent =
          (decimals > 0 ? current.toFixed(decimals) : Math.round(current)) + suffix;
        if (progress < 1) {
          window.requestAnimationFrame(tick);
        }
      }

      window.requestAnimationFrame(tick);
    };

    if ("IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              animateCounter(entry.target);
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.2 }
      );
      counters.forEach((el) => observer.observe(el));
    } else {
      counters.forEach(animateCounter);
    }
  }

  function renderFeaturedDishes() {
    const grid = document.getElementById("featured-dishes-grid");
    if (!grid) return;

    const featured = MENU_DATA.filter((dish) => dish.featured).slice(0, 4);
    grid.innerHTML = featured.map(renderDishCardHTML).join("");

    const modal = createDishModalController();
    grid.addEventListener("click", (event) => {
      const btn = event.target.closest("button[data-action]");
      if (!btn) return;
      const { action, id } = btn.dataset;
      if (action === "add-to-cart") {
        addToCart(id);
      } else if (action === "details" && modal) {
        modal.open(id);
      }
    });
  }

  function initReviewSwitcher() {
    const container = document.getElementById("review-card-content");
    const nextBtn = document.getElementById("next-review-btn");
    if (!container || !REVIEWS_DATA.length) return;

    let index = 0;

    function renderReview(idx) {
      const review = REVIEWS_DATA[idx];
      const stars = "★".repeat(review.rating);
      container.innerHTML = `
        <div style="color:var(--brand-accent); font-size:1.15rem; letter-spacing:2px;" aria-label="${review.rating} out of 5 stars">${stars}</div>
        <blockquote class="review-quote">"${escapeHTML(review.quote)}"</blockquote>
        <div class="reviewer-meta">
          <div class="reviewer-avatar" aria-hidden="true">${escapeHTML(review.initials)}</div>
          <div>
            <strong>${escapeHTML(review.name)}</strong>
            <div style="font-size:0.85rem; color:var(--text-muted);">${escapeHTML(review.location)} · Verified Order</div>
          </div>
        </div>
      `;
    }

    renderReview(index);

    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        index = (index + 1) % REVIEWS_DATA.length;
        renderReview(index);
      });
    }
  }

  function initNewsletterForm() {
    const form = document.getElementById("newsletter-form");
    if (!form) return;

    const emailInput = document.getElementById("newsletter-email");
    const errorEl = document.getElementById("newsletter-error");
    const feedbackEl = document.getElementById("newsletter-feedback");

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const rawEmail = emailInput ? emailInput.value.trim() : "";

      if (!validateEmail(rawEmail)) {
        setFieldError(emailInput, errorEl, "Please enter a valid email address (e.g., name@example.com).");
        if (feedbackEl) {
          feedbackEl.className = "form-feedback";
          feedbackEl.textContent = "";
        }
        return;
      }

      setFieldError(emailInput, errorEl, "");
      writeStorage(STORAGE_KEYS.NEWSLETTER, rawEmail);

      if (feedbackEl) {
        feedbackEl.className = "form-feedback visible success";
        feedbackEl.innerHTML = `Subscribed <strong>${escapeHTML(rawEmail)}</strong>! Use code <strong>FRESH20</strong> at checkout for 20% off.`;
      }
      form.reset();
    });
  }

  /* ------------------------------------------------------------------------
     Page 2: Food Menu Page (menu.html)
     ------------------------------------------------------------------------ */

  function initMenuPage() {
    const grid = document.getElementById("menu-grid");
    const categoryBar = document.getElementById("category-pills");
    const dietSelect = document.getElementById("diet-filter");
    const searchInput = document.getElementById("menu-search");
    const sortSelect = document.getElementById("menu-sort");
    const countEl = document.getElementById("menu-results-count");
    if (!grid) return;

    const modal = createDishModalController();

    const state = {
      category: "All",
      diet: "All",
      search: "",
      sort: "featured"
    };

    function getFilteredDishes() {
      const query = state.search.trim().toLowerCase();

      const filtered = MENU_DATA.filter((dish) => {
        const matchCategory = state.category === "All" || dish.category === state.category;
        const matchDiet = state.diet === "All" || dish.diet === state.diet;
        const matchSearch =
          !query ||
          dish.name.toLowerCase().includes(query) ||
          dish.description.toLowerCase().includes(query) ||
          dish.category.toLowerCase().includes(query);
        return matchCategory && matchDiet && matchSearch;
      });

      const sorted = [...filtered];
      if (state.sort === "price-asc") {
        sorted.sort((a, b) => a.price - b.price);
      } else if (state.sort === "price-desc") {
        sorted.sort((a, b) => b.price - a.price);
      } else if (state.sort === "rating-desc") {
        sorted.sort((a, b) => b.rating - a.rating);
      } else {
        sorted.sort((a, b) => Number(b.featured) - Number(a.featured));
      }

      return sorted;
    }

    function renderMenu() {
      const dishes = getFilteredDishes();

      if (countEl) {
        countEl.textContent = `Showing ${dishes.length} of ${MENU_DATA.length} dishes`;
      }

      if (!dishes.length) {
        grid.innerHTML = `
          <div class="empty-state" style="grid-column: 1 / -1;">
            <h3>No dishes match your filters</h3>
            <p style="color:var(--text-secondary);">Try clearing your search or switching category filters.</p>
            <button type="button" class="btn btn-secondary" id="reset-menu-filters">Reset Filters</button>
          </div>
        `;
        return;
      }

      grid.innerHTML = dishes.map(renderDishCardHTML).join("");
    }

    if (categoryBar) {
      categoryBar.addEventListener("click", (event) => {
        const pill = event.target.closest("[data-category]");
        if (!pill) return;

        state.category = pill.dataset.category;
        categoryBar.querySelectorAll("[data-category]").forEach((btn) => {
          const active = btn === pill;
          btn.classList.toggle("active", active);
          btn.setAttribute("aria-pressed", String(active));
        });
        renderMenu();
      });
    }

    if (dietSelect) {
      dietSelect.addEventListener("change", () => {
        state.diet = dietSelect.value;
        renderMenu();
      });
    }

    if (searchInput) {
      searchInput.addEventListener("input", () => {
        state.search = searchInput.value;
        renderMenu();
      });
    }

    if (sortSelect) {
      sortSelect.addEventListener("change", () => {
        state.sort = sortSelect.value;
        renderMenu();
      });
    }

    grid.addEventListener("click", (event) => {
      const resetBtn = event.target.closest("#reset-menu-filters");
      if (resetBtn) {
        state.category = "All";
        state.diet = "All";
        state.search = "";
        state.sort = "featured";
        if (dietSelect) dietSelect.value = "All";
        if (searchInput) searchInput.value = "";
        if (sortSelect) sortSelect.value = "featured";
        if (categoryBar) {
          categoryBar.querySelectorAll("[data-category]").forEach((btn) => {
            const isAll = btn.dataset.category === "All";
            btn.classList.toggle("active", isAll);
            btn.setAttribute("aria-pressed", String(isAll));
          });
        }
        renderMenu();
        return;
      }

      const actionBtn = event.target.closest("button[data-action]");
      if (!actionBtn) return;

      const { action, id } = actionBtn.dataset;
      if (action === "add-to-cart") {
        addToCart(id);
      } else if (action === "details" && modal) {
        modal.open(id);
      }
    });

    renderMenu();
  }

  /* ------------------------------------------------------------------------
     Page 3: Cart & Checkout Page (cart.html)
     ------------------------------------------------------------------------ */

  function initCartPage() {
    const cartListEl = document.getElementById("cart-items-list");
    const summaryEl = document.getElementById("cart-summary");
    const promoForm = document.getElementById("promo-form");
    const promoInput = document.getElementById("promo-code-input");
    const promoFeedback = document.getElementById("promo-feedback");
    const checkoutForm = document.getElementById("checkout-form");
    const checkoutFeedback = document.getElementById("checkout-feedback");

    if (!cartListEl || !summaryEl) return;

    let activePromo = readStorage(STORAGE_KEYS.PROMO, null);

    function renderCartUI() {
      const cart = getCart();
      const totals = calculateCartTotals(cart, activePromo);

      if (!cart.length) {
        cartListEl.innerHTML = `
          <div class="empty-state">
            <h3>Your cart is empty</h3>
            <p style="color:var(--text-secondary);">Add delicious dishes from our menu to start your order.</p>
            <a href="menu.html" class="btn btn-primary">Browse Menu</a>
          </div>
        `;
      } else {
        cartListEl.innerHTML = cart
          .map((item) => {
            const lineTotal = item.price * item.quantity;
            const isVeg = item.diet === "Veg";
            return `
              <div class="cart-item" data-item-id="${escapeHTML(item.id)}">
                <div class="cart-item-icon">${getDishArt(item.artKey)}</div>
                <div>
                  <div style="display:flex; align-items:center; gap:0.5rem; margin-bottom:0.2rem;">
                    <span class="diet-dot ${isVeg ? "veg" : "non-veg"}" aria-hidden="true"></span>
                    <strong>${escapeHTML(item.name)}</strong>
                  </div>
                  <div style="font-size:0.88rem; color:var(--text-secondary);">
                    ${formatCurrency(item.price)} each
                  </div>
                </div>
                <div class="cart-item-controls" style="display:flex; align-items:center; gap:0.85rem;">
                  <div class="qty-stepper" role="group" aria-label="Quantity for ${escapeHTML(item.name)}">
                    <button type="button" class="qty-btn" data-qty-action="dec" data-id="${escapeHTML(item.id)}" aria-label="Decrease quantity">-</button>
                    <span class="qty-value">${item.quantity}</span>
                    <button type="button" class="qty-btn" data-qty-action="inc" data-id="${escapeHTML(item.id)}" aria-label="Increase quantity">+</button>
                  </div>
                  <strong style="min-width:68px; text-align:right;">${formatCurrency(lineTotal)}</strong>
                  <button type="button" class="btn btn-danger-outline btn-sm" data-qty-action="remove" data-id="${escapeHTML(item.id)}" aria-label="Remove ${escapeHTML(item.name)}">Remove</button>
                </div>
              </div>
            `;
          })
          .join("");
      }

      const freeBanner =
        cart.length > 0
          ? totals.remainingForFreeDelivery === 0
            ? `<div class="free-delivery-banner">You unlocked FREE delivery!</div>`
            : `<div class="free-delivery-banner">Add ${formatCurrency(totals.remainingForFreeDelivery)} more for FREE delivery (Threshold: ${formatCurrency(PRICING.FREE_DELIVERY_THRESHOLD)}).</div>`
          : "";

      const discountRow =
        totals.discount > 0
          ? `<div class="summary-row" style="color:var(--success-color);">
               <span>Promo (${escapeHTML(totals.appliedPromo)} - 20%)</span>
               <span>-${formatCurrency(totals.discount)}</span>
             </div>`
          : "";

      summaryEl.innerHTML = `
        ${freeBanner}
        <div class="summary-row">
          <span>Subtotal</span>
          <span>${formatCurrency(totals.subtotal)}</span>
        </div>
        ${discountRow}
        <div class="summary-row">
          <span>Delivery Fee</span>
          <span>${totals.deliveryFee === 0 ? "FREE" : formatCurrency(totals.deliveryFee)}</span>
        </div>
        <div class="summary-row">
          <span>GST / Tax (5%)</span>
          <span>${formatCurrency(totals.tax)}</span>
        </div>
        <div class="summary-row total">
          <span>Total Payable</span>
          <span>${formatCurrency(totals.total)}</span>
        </div>
      `;

      if (promoInput && activePromo) {
        promoInput.value = activePromo;
      }
    }

    cartListEl.addEventListener("click", (event) => {
      const btn = event.target.closest("[data-qty-action]");
      if (!btn) return;
      const { qtyAction, id } = btn.dataset;

      if (qtyAction === "inc") {
        updateCartItemQuantity(id, 1);
      } else if (qtyAction === "dec") {
        updateCartItemQuantity(id, -1);
      } else if (qtyAction === "remove") {
        removeCartItem(id);
        showToast("Item removed from cart.");
      }
      renderCartUI();
    });

    if (promoForm) {
      promoForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const code = promoInput ? promoInput.value.trim().toUpperCase() : "";

        if (!code) {
          activePromo = null;
          writeStorage(STORAGE_KEYS.PROMO, null);
          if (promoFeedback) {
            promoFeedback.className = "form-feedback visible error";
            promoFeedback.textContent = "Promo code cleared. Enter FRESH20 to get 20% off.";
          }
          renderCartUI();
          return;
        }

        if (PROMO_CODES[code]) {
          activePromo = code;
          writeStorage(STORAGE_KEYS.PROMO, code);
          if (promoFeedback) {
            promoFeedback.className = "form-feedback visible success";
            promoFeedback.innerHTML = `Applied <strong>${escapeHTML(code)}</strong> — 20% discount activated!`;
          }
          renderCartUI();
        } else {
          if (promoFeedback) {
            promoFeedback.className = "form-feedback visible error";
            promoFeedback.textContent = "Invalid promo code. Try FRESH20 for 20% off.";
          }
        }
      });
    }

    if (checkoutForm) {
      checkoutForm.addEventListener("submit", (event) => {
        event.preventDefault();

        const cart = getCart();
        if (!cart.length) {
          if (checkoutFeedback) {
            checkoutFeedback.className = "form-feedback visible error";
            checkoutFeedback.textContent = "Your cart is empty. Please add items from the menu before placing an order.";
          }
          return;
        }

        const nameInput = document.getElementById("checkout-name");
        const phoneInput = document.getElementById("checkout-phone");
        const addressInput = document.getElementById("checkout-address");
        const pincodeInput = document.getElementById("checkout-pincode");
        const paymentSelect = document.getElementById("checkout-payment");

        const nameErr = document.getElementById("error-checkout-name");
        const phoneErr = document.getElementById("error-checkout-phone");
        const addressErr = document.getElementById("error-checkout-address");
        const pincodeErr = document.getElementById("error-checkout-pincode");

        let isValid = true;

        const nameVal = nameInput.value.trim();
        if (nameVal.length < 2) {
          setFieldError(nameInput, nameErr, "Please enter your full name (at least 2 characters).");
          isValid = false;
        } else {
          setFieldError(nameInput, nameErr, "");
        }

        const phoneVal = phoneInput.value.trim();
        if (!/^\d{10}$/.test(phoneVal)) {
          setFieldError(phoneInput, phoneErr, "Enter a valid 10-digit mobile number.");
          isValid = false;
        } else {
          setFieldError(phoneInput, phoneErr, "");
        }

        const addressVal = addressInput.value.trim();
        if (addressVal.length < 10) {
          setFieldError(addressInput, addressErr, "Please provide a complete street/apartment address.");
          isValid = false;
        } else {
          setFieldError(addressInput, addressErr, "");
        }

        const pincodeVal = pincodeInput.value.trim();
        if (!/^\d{6}$/.test(pincodeVal)) {
          setFieldError(pincodeInput, pincodeErr, "Enter a valid 6-digit postal/PIN code.");
          isValid = false;
        } else {
          setFieldError(pincodeInput, pincodeErr, "");
        }

        if (!isValid) return;

        const totals = calculateCartTotals(cart, activePromo);
        const orderId = `QB-${Math.floor(1000 + Math.random() * 9000)}`;
        const now = new Date();
        const placedAt = now.toLocaleString([], {
          dateStyle: "medium",
          timeStyle: "short"
        });

        const newOrder = {
          id: orderId,
          placedAt,
          customerName: nameVal,
          phone: phoneVal,
          address: `${addressVal}, PIN ${pincodeVal}`,
          paymentMethod: paymentSelect ? paymentSelect.value : "UPI / Instant Pay",
          stageIndex: 0,
          status: ORDER_STAGES[0],
          promoCode: totals.appliedPromo,
          subtotal: totals.subtotal,
          discount: totals.discount,
          deliveryFee: totals.deliveryFee,
          tax: totals.tax,
          total: totals.total,
          items: cart.map((c) => ({
            id: c.id,
            name: c.name,
            price: c.price,
            quantity: c.quantity
          }))
        };

        const orders = getOrders();
        orders.unshift(newOrder);
        saveOrders(orders);

        activePromo = null;
        writeStorage(STORAGE_KEYS.PROMO, null);
        saveCart([]);
        checkoutForm.reset();
        renderCartUI();

        if (checkoutFeedback) {
          checkoutFeedback.className = "form-feedback visible success";
          checkoutFeedback.innerHTML = `
            Order <strong>${escapeHTML(orderId)}</strong> placed for
            <strong>${escapeHTML(nameVal)}</strong>! Total paid:
            <strong>${formatCurrency(newOrder.total)}</strong>.
            <a href="orders.html" style="text-decoration:underline; font-weight:700; margin-left:0.4rem;">Track Order Live &rarr;</a>
          `;
        }
        showToast(`Order ${orderId} confirmed!`);
      });
    }

    renderCartUI();
  }

  /* ------------------------------------------------------------------------
     Page 4: Order Tracking & History Page (orders.html)
     ------------------------------------------------------------------------ */

  function initOrdersPage() {
    const activeTrackerEl = document.getElementById("active-order-tracker");
    const historyListEl = document.getElementById("orders-history-list");
    const advanceBtn = document.getElementById("advance-status-btn");
    const resetDemoBtn = document.getElementById("reset-demo-btn");
    const riderForm = document.getElementById("rider-instructions-form");
    const riderInput = document.getElementById("rider-instructions-input");
    const riderFeedback = document.getElementById("rider-instructions-feedback");

    if (!activeTrackerEl || !historyListEl) return;

    function renderOrdersUI() {
      const orders = getOrders();
      const latestOrder = orders[0] || null;

      if (!latestOrder) {
        activeTrackerEl.innerHTML = `
          <div class="empty-state">
            <h3>No active orders yet</h3>
            <p style="color:var(--text-secondary);">Place an order from the menu or restore demo orders to test live tracking.</p>
            <a href="menu.html" class="btn btn-primary">Order Food Now</a>
          </div>
        `;
        if (advanceBtn) advanceBtn.disabled = true;
      } else {
        const currentStage = Math.min(
          Math.max(Number(latestOrder.stageIndex) || 0, 0),
          ORDER_STAGES.length - 1
        );

        const stepsHTML = ORDER_STAGES.map((stageName, idx) => {
          let cls = "";
          if (idx < currentStage) cls = "completed";
          else if (idx === currentStage) cls = "current";

          return `
            <div class="tracker-step ${cls}">
              <div class="tracker-step-dot">${idx < currentStage ? "✓" : idx + 1}</div>
              <strong>${escapeHTML(stageName)}</strong>
            </div>
          `;
        }).join("");

        activeTrackerEl.innerHTML = `
          <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:0.75rem;">
            <div>
              <h3 style="margin-bottom:0.2rem;">Order #${escapeHTML(latestOrder.id)}</h3>
              <p style="color:var(--text-secondary); margin-bottom:0; font-size:0.92rem;">
                Placed: ${escapeHTML(latestOrder.placedAt)} · Deliver to: ${escapeHTML(latestOrder.customerName)} (${escapeHTML(latestOrder.address)})
              </p>
            </div>
            <span class="status-badge ${currentStage === ORDER_STAGES.length - 1 ? "delivered" : ""}">
              ${escapeHTML(ORDER_STAGES[currentStage])}
            </span>
          </div>
          <div class="tracker-steps" role="list" aria-label="Order progress stages">
            ${stepsHTML}
          </div>
          <div style="font-size:0.92rem; color:var(--text-secondary);">
            <strong>Items:</strong>
            ${latestOrder.items.map((it) => `${escapeHTML(it.name)} × ${it.quantity}`).join(", ")}
            · <strong>Total: ${formatCurrency(latestOrder.total)}</strong>
          </div>
        `;

        if (advanceBtn) {
          const isDelivered = currentStage >= ORDER_STAGES.length - 1;
          advanceBtn.disabled = isDelivered;
          advanceBtn.textContent = isDelivered ? "Order Delivered ✓" : "Advance Status (Demo)";
        }
      }

      if (!orders.length) {
        historyListEl.innerHTML = `<p style="color:var(--text-secondary);">No past orders saved in localStorage.</p>`;
        return;
      }

      historyListEl.innerHTML = orders
        .map((order) => {
          const isDelivered = order.stageIndex >= ORDER_STAGES.length - 1;
          const itemsMarkup = order.items
            .map(
              (item) =>
                `<li>${escapeHTML(item.name)} × ${item.quantity} — ${formatCurrency(item.price * item.quantity)}</li>`
            )
            .join("");

          return `
            <article class="order-card">
              <div class="order-card-header">
                <div>
                  <strong>Order #${escapeHTML(order.id)}</strong>
                  <div style="font-size:0.86rem; color:var(--text-muted);">${escapeHTML(order.placedAt)} · ${escapeHTML(order.paymentMethod)}</div>
                </div>
                <span class="status-badge ${isDelivered ? "delivered" : ""}">${escapeHTML(order.status)}</span>
              </div>
              <ul style="padding-left:1.2rem; margin-bottom:0.85rem; color:var(--text-secondary);">
                ${itemsMarkup}
              </ul>
              <div style="display:flex; flex-wrap:wrap; justify-content:space-between; gap:0.5rem; font-size:0.9rem;">
                <span style="color:var(--text-muted);">${escapeHTML(order.address)}</span>
                <strong>Paid: ${formatCurrency(order.total)}</strong>
              </div>
            </article>
          `;
        })
        .join("");
    }

    if (advanceBtn) {
      advanceBtn.addEventListener("click", () => {
        const orders = getOrders();
        if (!orders.length) return;
        const latest = orders[0];
        if (latest.stageIndex < ORDER_STAGES.length - 1) {
          latest.stageIndex += 1;
          latest.status = ORDER_STAGES[latest.stageIndex];
          saveOrders(orders);
          renderOrdersUI();
          showToast(`Order #${latest.id} updated to: ${latest.status}`);
        }
      });
    }

    if (resetDemoBtn) {
      resetDemoBtn.addEventListener("click", () => {
        const cloned = JSON.parse(JSON.stringify(DEFAULT_DEMO_ORDERS));
        saveOrders(cloned);
        writeStorage(STORAGE_KEYS.RIDER_NOTES, "Ring doorbell once and leave at the shoe rack.");
        if (riderInput) {
          riderInput.value = "Ring doorbell once and leave at the shoe rack.";
        }
        renderOrdersUI();
        showToast("Demo order data has been reset.");
      });
    }

    if (riderInput) {
      const savedNote = readStorage(STORAGE_KEYS.RIDER_NOTES, "");
      if (savedNote) riderInput.value = savedNote;
    }

    if (riderForm && riderInput) {
      riderForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const note = riderInput.value.trim();
        writeStorage(STORAGE_KEYS.RIDER_NOTES, note);
        if (riderFeedback) {
          riderFeedback.className = "form-feedback visible success";
          riderFeedback.innerHTML = note
            ? `Saved rider instructions: "<strong>${escapeHTML(note)}</strong>"`
            : "Rider instructions cleared.";
        }
        showToast("Rider delivery instructions saved.");
      });
    }

    renderOrdersUI();
  }

  /* ------------------------------------------------------------------------
     Page 5: Help, FAQ & Support Page (contact.html)
     ------------------------------------------------------------------------ */

  function initContactPage() {
    initFaqAccordion();
    initSupportForm();
  }

  function initFaqAccordion() {
    const faqContainer = document.getElementById("faq-accordion");
    if (!faqContainer) return;

    faqContainer.innerHTML = FAQ_DATA.map((item, idx) => {
      const expanded = idx === 0;
      return `
        <div class="faq-item">
          <button
            type="button"
            class="faq-trigger"
            aria-expanded="${expanded}"
            aria-controls="${escapeHTML(item.id)}-panel"
            id="${escapeHTML(item.id)}-btn"
          >
            <span>${escapeHTML(item.question)}</span>
            <svg class="faq-chevron" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
              <polyline points="6 9 12 15 18 9"></polyline>
            </svg>
          </button>
          <div
            class="faq-panel"
            id="${escapeHTML(item.id)}-panel"
            role="region"
            aria-labelledby="${escapeHTML(item.id)}-btn"
            ${expanded ? "" : "hidden"}
          >
            ${escapeHTML(item.answer)}
          </div>
        </div>
      `;
    }).join("");

    faqContainer.addEventListener("click", (event) => {
      const trigger = event.target.closest(".faq-trigger");
      if (!trigger) return;

      const isExpanded = trigger.getAttribute("aria-expanded") === "true";
      const panelId = trigger.getAttribute("aria-controls");
      const panel = panelId ? document.getElementById(panelId) : null;

      trigger.setAttribute("aria-expanded", String(!isExpanded));
      if (panel) {
        panel.hidden = isExpanded;
      }
    });
  }

  function initSupportForm() {
    const form = document.getElementById("support-form");
    if (!form) return;

    const nameInput = document.getElementById("support-name");
    const emailInput = document.getElementById("support-email");
    const topicSelect = document.getElementById("support-topic");
    const messageInput = document.getElementById("support-message");

    const nameErr = document.getElementById("error-support-name");
    const emailErr = document.getElementById("error-support-email");
    const messageErr = document.getElementById("error-support-message");
    const feedbackEl = document.getElementById("support-feedback");

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      let isValid = true;

      const nameVal = nameInput.value.trim();
      if (nameVal.length < 2) {
        setFieldError(nameInput, nameErr, "Please enter your name (at least 2 characters).");
        isValid = false;
      } else {
        setFieldError(nameInput, nameErr, "");
      }

      const emailVal = emailInput.value.trim();
      if (!validateEmail(emailVal)) {
        setFieldError(emailInput, emailErr, "Please enter a valid email address.");
        isValid = false;
      } else {
        setFieldError(emailInput, emailErr, "");
      }

      const msgVal = messageInput.value.trim();
      if (msgVal.length < 10) {
        setFieldError(messageInput, messageErr, "Please describe your issue in at least 10 characters.");
        isValid = false;
      } else {
        setFieldError(messageInput, messageErr, "");
      }

      if (!isValid) return;

      const topicVal = topicSelect ? topicSelect.value : "General Inquiry";
      const ticketId = `TKT-${Math.floor(10000 + Math.random() * 90000)}`;

      if (feedbackEl) {
        feedbackEl.className = "form-feedback visible success";
        feedbackEl.innerHTML = `
          Thank you, <strong>${escapeHTML(nameVal)}</strong>! Ticket
          <strong>${escapeHTML(ticketId)}</strong> (${escapeHTML(topicVal)}) has been logged for
          <strong>${escapeHTML(emailVal)}</strong>.<br />
          <em>Submitted message:</em> "${escapeHTML(msgVal)}"
        `;
      }

      form.reset();
      showToast(`Support ticket ${ticketId} submitted.`);
    });
  }

  /* ------------------------------------------------------------------------
     Bootstrap on DOMContentLoaded & Refresh-Reset Auth Guard
     ------------------------------------------------------------------------ */

  if (isPageReload()) {
    setCurrentUser(null);
  }

  const initialPage = document.body ? document.body.dataset.page : "";
  if (initialPage && initialPage !== "home" && !getCurrentUser()) {
    window.location.replace("index.html");
    return;
  }

  window.addEventListener("pageshow", (event) => {
    if (event.persisted) {
      if (isPageReload()) {
        setCurrentUser(null);
      }
      const currentPage = document.body ? document.body.dataset.page : "";
      if (currentPage && currentPage !== "home" && !getCurrentUser()) {
        window.location.replace("index.html");
      }
    }
  });

  document.addEventListener("DOMContentLoaded", () => {
    const page = document.body.dataset.page;

    if (page && page !== "home" && !getCurrentUser()) {
      window.location.replace("index.html");
      return;
    }

    initThemeToggle();
    initMobileMenu();
    updateCartBadge();

    if (page !== "home") {
      renderNavAuthControl();
    }

    const initializers = {
      home: initHomeAuthAndPage,
      menu: initMenuPage,
      cart: initCartPage,
      orders: initOrdersPage,
      contact: initContactPage
    };

    if (page && typeof initializers[page] === "function") {
      initializers[page]();
    }
  });
})();
