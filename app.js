// ====================================================================
// Hamza Flow - Hand Embroidery Production & Inventory SaaS
// Main Application Controller & View Renderer
// Multi-Line Inward/Outward Challans & Strict (Style + Category) Mapping
// ====================================================================

document.addEventListener("DOMContentLoaded", () => {
  initApp();
});

function initApp() {
  // 1. Initialize Theme, Auth System & User Management FIRST (Guaranteed Login availability)
  try { initTheme(); } catch (e) { console.error("Theme init error:", e); }
  try { initAuthSystem(); } catch (e) { console.error("Auth init error:", e); }
  try { initUserManagementHandlers(); } catch (e) { console.error("User Mgmt init error:", e); }
  try { initGlobalInputFormatters(); } catch (e) { console.error("Input formatters init error:", e); }

  // 2. Initialize Navigation & View Handlers (Isolated so no single view failure blocks the app)
  try { initNavigation(); } catch (e) { console.error("Navigation init error:", e); }
  try { initDashboardView(); } catch (e) { console.error("Dashboard init error:", e); }
  try { initMasterInventoryView(); } catch (e) { console.error("Master Inventory init error:", e); }
  try { initReceivingLogView(); } catch (e) { console.error("Receiving Log init error:", e); }
  try { initDispatchLogView(); } catch (e) { console.error("Dispatch Log init error:", e); }
  try { initDesignerSamplesView(); } catch (e) { console.error("Designer Samples init error:", e); }
  try { initDesignerSampleModal(); } catch (e) { console.error("Designer Modal init error:", e); }
  try { initPendingStylesView(); } catch (e) { console.error("Pending Styles init error:", e); }
  try { initPendingStyleModal(); } catch (e) { console.error("Pending Style Modal init error:", e); }
  try { initGlobalUndoRedo(); } catch (e) { console.error("Undo/Redo init error:", e); }
  try { initFloatingCalculator(); } catch (e) { console.error("Calculator init error:", e); }
  try { initFinalStyleView(); } catch (e) { console.error("Final Style init error:", e); }
  try { initContractorsView(); } catch (e) { console.error("Contractors init error:", e); }
  try { initPaymentSheetView(); } catch (e) { console.error("Payment Sheet init error:", e); }
  try { initContractorWagesView(); } catch (e) { console.error("Contractor Wages init error:", e); }
  try { initWorkDistributionView(); } catch (e) { console.error("Work Distribution init error:", e); }
  try { initNeonSyncView(); } catch (e) { console.error("Neon Sync init error:", e); }
  try { initModalHandlers(); } catch (e) { console.error("Modal Handlers init error:", e); }
  try { initPaymentModalHandlers(); } catch (e) { console.error("Payment Modal Handlers init error:", e); }
  try { initPrintStudio(); } catch (e) { console.error("Print Studio init error:", e); }
  try { initFormKeyboardNavigation(); } catch (e) { console.error("Keyboard nav init error:", e); }
  try { initDailyArrivalsTracker(); } catch (e) { console.error("Arrivals Tracker init error:", e); }
  try { initTrashView(); } catch (e) { console.error("Trash View init error:", e); }
  try { initParchaEventListeners(); } catch (e) { console.error("Parcha init error:", e); }

  // 3. If a valid session exists, apply permissions and render
  try {
    const currentUser = (window.db && typeof window.db.getCurrentUser === "function")
      ? window.db.getCurrentUser()
      : null;
    const sessionActive = sessionStorage.getItem("craftflow_session_active") === "true";
    const lastActivity = parseInt(localStorage.getItem("craftflow_last_activity") || "0", 10);
    const isExpired = !lastActivity || (Date.now() - lastActivity >= 5 * 60 * 1000);

    if (currentUser && sessionActive && !isExpired) {
      // Restore active tab from before refresh BEFORE applying permission auto-fallback
      const savedTab = sessionStorage.getItem("craftflow_current_tab") || localStorage.getItem("craftflow_current_tab");
      const canAccessSavedTab = savedTab && (typeof window.db.canUserAccessTab === "function") && window.db.canUserAccessTab(savedTab.replace(/-/g, '_'), currentUser);
      let targetInitialTab = "dashboard";
      if (canAccessSavedTab) {
        targetInitialTab = savedTab;
      } else if (!window.db.canUserAccessTab("dashboard", currentUser)) {
        const tabs = ["master-inventory", "receiving-log", "dispatch-log", "designer-samples", "final-style", "work-distribution", "pending-styles", "payment-sheet", "contractor-wages", "contractors"];
        const allowed = tabs.find(t => window.db.canUserAccessTab(t.replace(/-/g, '_'), currentUser));
        targetInitialTab = allowed || "master-inventory";
      }

      const startupCfg = window.db.getConfig();
      window._initialNeonSyncDone = !(startupCfg && (startupCfg.neonConnectionString || startupCfg.neonEndpointUrl));

      switchTab(targetInitialTab);
      applyUserPermissions(currentUser);
      renderAll();
      try { if (typeof initMultiStyleFilterController === "function") initMultiStyleFilterController(); } catch (e) { }
      try { if (typeof initWhatsAppTableController === "function") initWhatsAppTableController(); } catch (e) { }
      try { if (typeof updateUndoRedoButtonsUI === "function") updateUndoRedoButtonsUI(); } catch (e) { }
      checkNeonStatus();
      startLiveNeonConnection();
      initInactivityTimer();

      // Real-time cross-tab & background change listener
      window.addEventListener("storage", (e) => {
        if (!e.key || e.key.startsWith("craftflow_") || e.key.startsWith("hand_emb_")) {
          if (window.db && typeof window.db.clearCache === "function") window.db.clearCache();
          renderAll();
        }
      });
      window.addEventListener("craftflow-local-change", () => {
        if (window.db && typeof window.db.clearCache === "function") window.db.clearCache();
        renderAll();
      });
    }
  } catch (e) {
    console.error("Session restoration error:", e);
  }
}

// -------------------------------------------------------------
// High-Performance Debounce Utility (Silky Smooth UI Typing & Navigation)
// -------------------------------------------------------------
function debounce(fn, delay = 120) {
  let timer = null;
  return function (...args) {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      fn.apply(this, args);
    }, delay);
  };
}

// -------------------------------------------------------------
// Global Toast System
// -------------------------------------------------------------
function showToast(message, type = "success", action = null) {
  const container = document.getElementById("toast-container");
  if (!container) return;

  const toast = document.createElement("div");
  toast.className = `toast ${type}`;

  let icon = `✓`;
  if (type === "error") icon = `✕`;
  if (type === "info") icon = `ℹ`;

  let actionHtml = '';
  if (action && action.text) {
    actionHtml = `<button type="button" class="toast-action-btn" style="margin-left: 0.75rem; background: rgba(255,255,255,0.22); border: 1px solid rgba(255,255,255,0.45); color: #fff; padding: 2px 8px; border-radius: 4px; font-weight: 700; cursor: pointer; font-size: 0.78rem;">${action.text}</button>`;
  }

  toast.innerHTML = `<span>${icon}</span><span style="flex: 1;">${message}</span>${actionHtml}`;
  container.appendChild(toast);

  if (action && typeof action.onClick === "function") {
    const btn = toast.querySelector(".toast-action-btn");
    if (btn) {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        action.onClick();
        toast.remove();
      });
    }
  }

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateX(50px)";
    setTimeout(() => toast.remove(), 250);
  }, action ? 6500 : 3500);
}

// -------------------------------------------------------------
// Comprehensive Theme Management (Emerald Green & Royal Blue Sets)
// Presets:
// 1. emerald-dark : Midnight Slate & Vivid Emerald Green
// 2. emerald-light: Crisp White & Rich Emerald Green
// 3. blue-dark   : Midnight Sapphire Navy & Vivid Solid Royal Blue
// 4. blue-light  : Crisp White & Solid Deep Royal Blue (NOT pale/washed out)
// -------------------------------------------------------------

function getStoredThemeSettings() {
  const storedThemeKey = localStorage.getItem("hand_emb_theme_key");
  if (storedThemeKey) {
    if (storedThemeKey === "blue-light") return { mode: "light", palette: "blue", key: "blue-light" };
    if (storedThemeKey === "blue-dark") return { mode: "dark", palette: "blue", key: "blue-dark" };
    if (storedThemeKey === "emerald-light") return { mode: "light", palette: "emerald", key: "emerald-light" };
    if (storedThemeKey === "emerald-dark") return { mode: "dark", palette: "emerald", key: "emerald-dark" };
  }

  // Fallback to legacy keys
  const legacyMode = localStorage.getItem("hand_emb_theme") || "dark";
  const legacyPalette = localStorage.getItem("hand_emb_palette") || "emerald";
  const key = `${legacyPalette}-${legacyMode}`;
  return { mode: legacyMode, palette: legacyPalette, key };
}

function applyThemeSettings(themeKey, showToastMsg = false) {
  let mode = "dark";
  let palette = "emerald";

  if (themeKey === "blue-light") {
    mode = "light";
    palette = "blue";
    themeKey = "blue-light";
  } else if (themeKey === "blue-dark") {
    mode = "dark";
    palette = "blue";
    themeKey = "blue-dark";
  } else if (themeKey === "emerald-light" || themeKey === "light") {
    mode = "light";
    palette = "emerald";
    themeKey = "emerald-light";
  } else {
    mode = "dark";
    palette = "emerald";
    themeKey = "emerald-dark";
  }

  // Set DOM attributes
  document.documentElement.setAttribute("data-theme", mode);
  document.documentElement.setAttribute("data-palette", palette);
  document.documentElement.setAttribute("data-app-theme", themeKey);

  // Save to localStorage
  localStorage.setItem("hand_emb_theme_key", themeKey);
  localStorage.setItem("hand_emb_theme", mode);
  localStorage.setItem("hand_emb_palette", palette);

  // Update icons and UI indicators
  updateThemeControlsUI(mode, palette, themeKey);

  // Update meta theme-color for browser address bar
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    if (themeKey === "blue-dark") metaTheme.setAttribute("content", "#080d1a");
    else if (themeKey === "blue-light") metaTheme.setAttribute("content", "#f8fafc");
    else if (themeKey === "emerald-light") metaTheme.setAttribute("content", "#f8fafc");
    else metaTheme.setAttribute("content", "#0b0f19");
  }

  if (showToastMsg && typeof showToast === "function") {
    const labels = {
      "blue-light": "Royal Blue (Light) Theme Lag Gaya Hai",
      "blue-dark": "Royal Blue (Dark) Theme Lag Gaya Hai",
      "emerald-light": "Emerald Green (Light) Theme Lag Gaya Hai",
      "emerald-dark": "Emerald Green (Dark) Theme Lag Gaya Hai",
    };
    showToast(labels[themeKey] || `Theme: ${themeKey}`, "info");
  }
}

function updateThemeControlsUI(mode, palette, themeKey) {
  // Update Mode Icon in header toggle button
  updateThemeIcon(mode);

  // Update Palette Indicator Dot & Label
  const dot = document.getElementById("palette-indicator-dot");
  if (dot) {
    dot.style.background = palette === "blue" ? "#2563eb" : "#10b981";
    dot.style.boxShadow = palette === "blue" ? "0 0 8px rgba(37, 99, 235, 0.7)" : "0 0 8px rgba(16, 185, 129, 0.7)";
  }

  const label = document.getElementById("palette-picker-label");
  if (label) {
    label.textContent = palette === "blue" ? "Blue" : "Green";
  }

  const activeBadge = document.getElementById("theme-active-label");
  const titles = {
    "blue-light": "Royal Blue Light",
    "blue-dark": "Royal Blue Dark",
    "emerald-light": "Emerald Light",
    "emerald-dark": "Emerald Dark",
  };
  if (activeBadge) {
    activeBadge.textContent = titles[themeKey] || themeKey;
  }
  const mobileActiveBadge = document.getElementById("mobile-theme-active-label");
  if (mobileActiveBadge) {
    mobileActiveBadge.textContent = titles[themeKey] || themeKey;
  }

  // Update active state on menu theme cards
  document.querySelectorAll(".theme-card-btn").forEach((card) => {
    const cardId = card.getAttribute("data-theme-id");
    if (cardId === themeKey) {
      card.classList.add("active");
    } else {
      card.classList.remove("active");
    }
  });
}

function initTheme() {
  const current = getStoredThemeSettings();
  applyThemeSettings(current.key, false);

  // 1. Light/Dark Mode Quick Toggle (retains currently chosen palette!)
  const toggleBtn = document.getElementById("btn-theme-toggle");
  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      const active = getStoredThemeSettings();
      const nextMode = active.mode === "dark" ? "light" : "dark";
      const nextKey = `${active.palette}-${nextMode}`;
      applyThemeSettings(nextKey, true);
    });
  }

  // 2. Palette Picker Button (Toggles Popover Menu)
  const palettePickerBtn = document.getElementById("btn-palette-picker");
  const paletteMenu = document.getElementById("theme-palette-menu");

  if (palettePickerBtn && paletteMenu) {
    palettePickerBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      const isOpen = paletteMenu.style.display !== "none";
      if (isOpen) {
        paletteMenu.style.display = "none";
        palettePickerBtn.classList.remove("active");
      } else {
        paletteMenu.style.display = "block";
        palettePickerBtn.classList.add("active");
      }
    });

    // Close when clicking outside
    document.addEventListener("click", (e) => {
      if (!paletteMenu.contains(e.target) && !palettePickerBtn.contains(e.target)) {
        paletteMenu.style.display = "none";
        palettePickerBtn.classList.remove("active");
      }
    });

    // Close on Escape key
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && paletteMenu.style.display !== "none") {
        paletteMenu.style.display = "none";
        palettePickerBtn.classList.remove("active");
      }
    });
  }

  // 3. Theme Card Options in Menu
  document.querySelectorAll(".theme-card-btn").forEach((card) => {
    card.addEventListener("click", () => {
      const selectedKey = card.getAttribute("data-theme-id");
      if (selectedKey) {
        applyThemeSettings(selectedKey, true);
        if (paletteMenu) {
          paletteMenu.style.display = "none";
        }
        if (palettePickerBtn) {
          palettePickerBtn.classList.remove("active");
        }
      }
    });
  });

  // 4. Quick Footer Buttons inside Menu
  const btnQuickPalette = document.getElementById("btn-quick-toggle-palette");
  if (btnQuickPalette) {
    btnQuickPalette.addEventListener("click", () => {
      const active = getStoredThemeSettings();
      const nextPalette = active.palette === "blue" ? "emerald" : "blue";
      const nextKey = `${nextPalette}-${active.mode}`;
      applyThemeSettings(nextKey, true);
    });
  }

  const btnQuickMode = document.getElementById("btn-quick-toggle-mode");
  if (btnQuickMode) {
    btnQuickMode.addEventListener("click", () => {
      const active = getStoredThemeSettings();
      const nextMode = active.mode === "dark" ? "light" : "dark";
      const nextKey = `${active.palette}-${nextMode}`;
      applyThemeSettings(nextKey, true);
    });
  }

  // Mobile Drawer Theme Controls
  const mobileBtnPalette = document.getElementById("mobile-btn-toggle-palette");
  if (mobileBtnPalette) {
    mobileBtnPalette.addEventListener("click", () => {
      const active = getStoredThemeSettings();
      const nextPalette = active.palette === "blue" ? "emerald" : "blue";
      const nextKey = `${nextPalette}-${active.mode}`;
      applyThemeSettings(nextKey, true);
    });
  }

  const mobileBtnMode = document.getElementById("mobile-btn-toggle-mode");
  if (mobileBtnMode) {
    mobileBtnMode.addEventListener("click", () => {
      const active = getStoredThemeSettings();
      const nextMode = active.mode === "dark" ? "light" : "dark";
      const nextKey = `${active.palette}-${nextMode}`;
      applyThemeSettings(nextKey, true);
    });
  }
}

function updateThemeIcon(theme) {
  const icon = document.getElementById("theme-icon");
  if (!icon) return;
  if (theme === "dark") {
    icon.innerHTML = `
      <circle cx="12" cy="12" r="5"></circle>
      <line x1="12" y1="1" x2="12" y2="3"></line>
      <line x1="12" y1="21" x2="12" y2="23"></line>
      <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
      <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
      <line x1="1" y1="12" x2="3" y2="12"></line>
      <line x1="21" y1="12" x2="23" y2="12"></line>
      <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
      <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
    `;
  } else {
    icon.innerHTML = `
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
    `;
  }
}

// -------------------------------------------------------------
// Navigation Tabs & Mobile Drawer
// -------------------------------------------------------------
function initNavigation() {
  const tabBtns = document.querySelectorAll(".nav-tab-btn");
  tabBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      const targetTab = btn.getAttribute("data-tab");
      switchTab(targetTab);
    });
  });

  // Allow vertical mouse-wheel scrolling to smoothly scroll overflowed nav tabs horizontally
  const mainNavTabs = document.getElementById("main-nav-tabs");
  if (mainNavTabs) {
    mainNavTabs.addEventListener("wheel", (e) => {
      if (mainNavTabs.scrollWidth > mainNavTabs.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        mainNavTabs.scrollLeft += e.deltaY;
      }
    }, { passive: false });
  }

  const neonPill = document.getElementById("neon-quick-status");
  if (neonPill) {
    neonPill.addEventListener("click", () => switchTab("neon-sync"));
  }

  // Keyboard tab navigation (Chrome-safe shortcuts):
  // 1) Alt + PageDown / Alt + PageUp
  // 2) Ctrl + ] / Ctrl + [
  // 3) Ctrl + Alt + ArrowRight / ArrowLeft (plus Ctrl + PageUp/Down in PWA/App mode)
  window.addEventListener("keydown", (e) => {
    if (e.shiftKey || e.metaKey) return;

    let step = 0;
    if ((e.altKey || e.ctrlKey) && !(e.ctrlKey && e.altKey) && (e.key === "PageDown" || e.key === "PageUp")) {
      step = e.key === "PageDown" ? 1 : -1;
    } else if (e.ctrlKey && !e.altKey && (e.key === "]" || e.key === "[" || e.code === "BracketRight" || e.code === "BracketLeft")) {
      step = (e.key === "]" || e.code === "BracketRight") ? 1 : -1;
    } else if (e.ctrlKey && e.altKey && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
      step = e.key === "ArrowRight" ? 1 : -1;
    }

    if (step === 0) return;

    const authOverlay = document.getElementById("auth-screen-overlay");
    const isAuthOpen = authOverlay && (
      typeof getComputedStyle === "function"
        ? getComputedStyle(authOverlay).display !== "none"
        : (authOverlay.style.display === "flex" || authOverlay.style.display === "block")
    );
    if (isAuthOpen) return;

    e.preventDefault();
    e.stopPropagation();
    stepVisibleNavTab(step);
  }, true);

  initMobileNav();
}

function stepVisibleNavTab(step = 1) {
  const visibleBtns = Array.from(document.querySelectorAll(".nav-tab-btn"))
    .filter(btn => btn.getAttribute("data-tab") && btn.style.display !== "none");
  if (visibleBtns.length <= 1) return false;

  const activeId = (typeof getActiveTabId === "function") ? getActiveTabId() : "";
  let curIdx = visibleBtns.findIndex(btn => btn.classList && btn.classList.contains("active"));
  if (curIdx === -1) curIdx = visibleBtns.findIndex(btn => btn.getAttribute("data-tab") === activeId);
  if (curIdx === -1) curIdx = 0;

  const nextIdx = (curIdx + step + visibleBtns.length) % visibleBtns.length;
  const targetTab = visibleBtns[nextIdx].getAttribute("data-tab");
  if (targetTab) {
    switchTab(targetTab);
    return true;
  }
  return false;
}
window.stepVisibleNavTab = stepVisibleNavTab;

function initMobileNav() {
  const toggleBtn = document.getElementById("btn-mobile-menu-toggle");
  const closeBtn = document.getElementById("btn-close-mobile-nav");
  const backdrop = document.getElementById("mobile-nav-backdrop");
  const drawer = document.getElementById("mobile-nav-drawer");
  const chipBtn = document.getElementById("mobile-current-tab-chip");
  const mobileNewEntryBtn = document.getElementById("btn-open-new-entry-mobile");
  const drawerNewEntryBtn = document.getElementById("btn-drawer-new-entry");

  function openDrawer() {
    if (drawer) drawer.classList.add("open");
    if (backdrop) backdrop.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function closeDrawer() {
    if (drawer) drawer.classList.remove("open");
    if (backdrop) backdrop.classList.remove("open");
    document.body.style.overflow = "";
  }

  if (toggleBtn) toggleBtn.addEventListener("click", openDrawer);
  if (closeBtn) closeBtn.addEventListener("click", closeDrawer);
  if (backdrop) backdrop.addEventListener("click", closeDrawer);
  if (chipBtn) chipBtn.addEventListener("click", openDrawer);

  document.querySelectorAll(".mobile-nav-item").forEach(item => {
    item.addEventListener("click", () => {
      const targetTab = item.getAttribute("data-tab");
      if (targetTab) {
        switchTab(targetTab);
        closeDrawer();
      }
    });
  });

  // Mobile Bottom Navigation Dock Item Click Listeners
  document.querySelectorAll(".mobile-bottom-nav-item").forEach(item => {
    item.addEventListener("click", () => {
      const targetTab = item.getAttribute("data-tab");
      if (targetTab) {
        switchTab(targetTab);
      }
    });
  });

  if (mobileNewEntryBtn) {
    mobileNewEntryBtn.addEventListener("click", () => {
      const mainBtn = document.getElementById("btn-open-new-entry");
      if (mainBtn) mainBtn.click();
    });
  }

  if (drawerNewEntryBtn) {
    drawerNewEntryBtn.addEventListener("click", () => {
      closeDrawer();
      const mainBtn = document.getElementById("btn-open-new-entry");
      if (mainBtn) mainBtn.click();
    });
  }
}

// -------------------------------------------------------------
// View State & Lazy Rendering Manager (Zero Lag & Instant Tab Switch)
// -------------------------------------------------------------
const dirtyViews = new Set([
  "dashboard",
  "master-inventory",
  "receiving-log",
  "dispatch-log",
  "designer-samples",
  "pending-styles",
  "final-style",
  "contractors",
  "work-distribution",
  "payment-sheet",
  "trash"
]);

function markViewsDirty(tabId = null) {
  if (tabId) {
    dirtyViews.add(tabId);
  } else {
    ["dashboard", "master-inventory", "receiving-log", "dispatch-log", "designer-samples", "pending-styles", "final-style", "contractors", "work-distribution", "payment-sheet", "contractor-wages", "trash"].forEach(t => dirtyViews.add(t));
  }
}

function getActiveTabId() {
  const activeView = document.querySelector(".tab-view.active");
  if (activeView && activeView.id) {
    return activeView.id.replace("-view", "");
  }
  return "dashboard";
}

function renderTargetView(tabId) {
  try {
    if (tabId === "dashboard") renderDashboardView();
    else if (tabId === "master-inventory") renderMasterInventory();
    else if (tabId === "receiving-log") renderReceivingLog();
    else if (tabId === "dispatch-log") renderDispatchLog();
    else if (tabId === "designer-samples") renderDesignerSamples();
    else if (tabId === "pending-styles") renderPendingStylesView();
    else if (tabId === "final-style") {
      const curDate = window.db.getReportDate();
      if (typeof window.db.loadFinalStylesForDate === "function") {
        window.db.loadFinalStylesForDate(curDate).then(() => {
          renderFinalStyleSheet();
          updateDailySheetArrivalsBanner();
        });
      }
      renderFinalStyleSheet();
    }
    else if (tabId === "contractors") renderContractorsView();
    else if (tabId === "work-distribution") {
      populateDistributionPeriods();
      renderWorkDistribution();
    }
    else if (tabId === "payment-sheet") {
      populateRateApprovalPeriods();
      renderPaymentSheet();
    }
    else if (tabId === "contractor-wages") {
      populateContractorWagesPeriods();
      renderContractorWagesView();
    }
    else if (tabId === "trash") {
      renderTrashView();
    }
    dirtyViews.delete(tabId);
  } catch (err) {
    console.warn("Target view render error:", tabId, err);
  }
}

function switchTab(tabId) {
  if (!tabId) return;
  const permKey = tabId.replace(/-/g, '_');
  if (!window.db.canUserAccessTab(permKey)) {
    showToast("Access Restricted: You do not have permission to view this tab.", "error");
    return;
  }

  // Persist current active tab across page refreshes
  try {
    sessionStorage.setItem("craftflow_current_tab", tabId);
    localStorage.setItem("craftflow_current_tab", tabId);
  } catch (e) { }

  document.querySelectorAll(".nav-tab-btn").forEach(b => {
    const isActive = b.getAttribute("data-tab") === tabId;
    b.classList.toggle("active", isActive);
    if (isActive && typeof b.scrollIntoView === "function") {
      try {
        b.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
      } catch (e) { }
    }
  });

  document.querySelectorAll(".mobile-nav-item").forEach(item => {
    item.classList.toggle("active", item.getAttribute("data-tab") === tabId);
  });

  document.querySelectorAll(".mobile-bottom-nav-item").forEach(item => {
    item.classList.toggle("active", item.getAttribute("data-tab") === tabId);
  });

  const tabTitles = {
    "dashboard": "⚡ Dashboard",
    "master-inventory": "📦 Master Inventory",
    "receiving-log": "📥 Receiving Log",
    "dispatch-log": "📤 Dispatch Log",
    "designer-samples": "🎨 Designer Pcs",
    "final-style": "📋 Daily Sheet",
    "work-distribution": "📑 Work Distribution",
    "pending-styles": "⏳ Pending Styles",
    "payment-sheet": "💰 Payment Sheet",
    "contractor-wages": "🧮 Wages & Split",
    "contractors": "👥 Contractors Hub",
    "neon-sync": "☁️ Neon Cloud",
    "trash": "🗑️ Trash Bin"
  };
  const activeTabNameEl = document.getElementById("mobile-active-tab-name");
  if (activeTabNameEl) {
    activeTabNameEl.textContent = tabTitles[tabId] || tabId;
  }

  // 1. Instantly switch visibility in DOM (0ms response, zero white screen)
  document.querySelectorAll(".tab-view").forEach(view => {
    view.classList.remove("active");
    view.setAttribute("aria-hidden", "true");
    view.style.display = "none";
  });

  const activeView = document.getElementById(`${tabId}-view`);
  if (activeView) {
    activeView.classList.add("active");
    activeView.setAttribute("aria-hidden", "false");
    activeView.style.display = "block";
    activeView.style.opacity = "1";
    activeView.style.visibility = "visible";
  }

  // Safe universal scroll reset across all mobile & desktop browsers
  try { window.scrollTo(0, 0); } catch (e) { }
  try { document.documentElement.scrollTop = 0; } catch (e) { }
  try { document.body.scrollTop = 0; } catch (e) { }

  // 2. Render target view immediately
  if (dirtyViews.has(tabId)) {
    try {
      renderTargetView(tabId);
    } catch (err) {
      console.warn("renderTargetView error:", tabId, err);
    }
  }

  if (tabId === "neon-sync") {
    try { updateNeonStorageMeter(); } catch (e) { }
  }

  try {
    if (typeof updateUndoRedoVisibility === "function") {
      updateUndoRedoVisibility(null, tabId);
    }
  } catch (e) { }
}

// -------------------------------------------------------------
// Master Render Orchestrator
// -------------------------------------------------------------
function renderAll(forceAll = false) {
  // Lightweight global updates: KPIs, Dropdowns and Permissions
  try { renderKPIs(); } catch (e) { console.error("renderKPIs error:", e); }
  try { populateDropdowns(); } catch (e) { console.error("populateDropdowns error:", e); }
  try { populateDistributionPeriods(); } catch (e) { console.error("populateDistributionPeriods error:", e); }
  try { populateRateApprovalPeriods(); } catch (e) { console.error("populateRateApprovalPeriods error:", e); }
  try { renderNavigation(); } catch (e) { console.error("renderNavigation error:", e); }

  // Mark all tabs dirty so inactive tabs don't re-render until opened
  markViewsDirty();

  const currentTab = getActiveTabId();

  if (forceAll) {
    ["dashboard", "master-inventory", "receiving-log", "dispatch-log", "designer-samples", "pending-styles", "final-style", "contractors", "work-distribution", "payment-sheet", "contractor-wages", "trash"].forEach(t => {
      renderTargetView(t);
    });
  } else {
    // Render only the active tab immediately
    renderTargetView(currentTab);
  }
}

function renderNavigation() {
  const currentUser = (window.db && typeof window.db.getCurrentUser === "function")
    ? window.db.getCurrentUser()
    : null;
  if (currentUser) {
    applyUserPermissions(currentUser);
  }
}

// -------------------------------------------------------------
// KPI Summary Calculations
// -------------------------------------------------------------
function renderKPIs() {
  const master = window.db.getMasterInventory();
  const recLogs = window.db.getReceivingLogs();
  const disLogs = window.db.getDispatchLogs();

  let totalCut = 0;
  let totalReceived = 0;
  let totalDispatched = 0;
  let totalBalHemb = 0;
  let totalBalStock = 0;

  master.forEach(item => {
    totalCut += item.cut_qty;
    totalReceived += item.received_qty;
    totalDispatched += item.dispatch_from_hemb;
    totalBalHemb += item.balance_from_hemb;
    totalBalStock += item.balance_from_stock;
  });

  document.getElementById("kpi-total-cut").textContent = totalCut.toLocaleString();
  document.getElementById("kpi-total-received").textContent = totalReceived.toLocaleString();
  document.getElementById("kpi-total-dispatched").textContent = totalDispatched.toLocaleString();
  document.getElementById("kpi-total-balance-hemb").textContent = totalBalHemb.toLocaleString();
  document.getElementById("kpi-total-balance-stock").textContent = totalBalStock.toLocaleString();

  // Navigation Badges (Desktop & Mobile Drawer Sync)
  const setBadgeText = (id, count) => {
    const el = document.getElementById(id);
    if (el) el.textContent = count;
  };

  setBadgeText("badge-master-count", master.length);
  setBadgeText("badge-master-count-mobile", master.length);
  setBadgeText("mobile-bottom-badge-master", master.length);

  setBadgeText("badge-rec-count", recLogs.length);
  setBadgeText("badge-rec-count-mobile", recLogs.length);
  setBadgeText("mobile-bottom-badge-rec", recLogs.length);

  setBadgeText("badge-dis-count", disLogs.length);
  setBadgeText("badge-dis-count-mobile", disLogs.length);
  setBadgeText("mobile-bottom-badge-dis", disLogs.length);

  setBadgeText("badge-final-count", window.db.getFinalStyles().length);
  setBadgeText("badge-final-count-mobile", window.db.getFinalStyles().length);
  setBadgeText("mobile-bottom-badge-final", window.db.getFinalStyles().length);

  setBadgeText("badge-payment-count", window.db.getPaymentSheets().length);
  setBadgeText("badge-payment-count-mobile", window.db.getPaymentSheets().length);

  // Trash Badges Sync
  const trashItems = (window.db && typeof window.db.getTrashItems === "function") ? window.db.getTrashItems() : [];
  setBadgeText("nav-trash-count", trashItems.length);
  setBadgeText("mobile-nav-trash-count", trashItems.length);
  const navTrashBadge = document.getElementById("nav-trash-count");
  if (navTrashBadge) navTrashBadge.style.display = trashItems.length > 0 ? "inline-flex" : "none";
  const mobileTrashBadge = document.getElementById("mobile-nav-trash-count");
  if (mobileTrashBadge) mobileTrashBadge.style.display = trashItems.length > 0 ? "inline-flex" : "none";
  setBadgeText("trash-kpi-count-badge", `${trashItems.length} Items`);
}

// =============================================================
// TAB 0: EXECUTIVE DASHBOARD & REAL-TIME OPERATIONS CENTER
// =============================================================
let currentDashboardStreamFilter = "all";

function initDashboardView() {
  // Quick Action: New Style Entry
  const btnNewStyle = document.getElementById("dash-act-new-style");
  if (btnNewStyle) {
    btnNewStyle.addEventListener("click", () => {
      if (typeof openMasterEntryModal === "function") {
        openMasterEntryModal();
      } else {
        const topBtn = document.getElementById("btn-open-new-entry");
        if (topBtn) topBtn.click();
      }
    });
  }

  // Quick Action: Log Inward Challan
  const btnReceiving = document.getElementById("dash-act-receiving");
  if (btnReceiving) {
    btnReceiving.addEventListener("click", () => {
      if (typeof openMasterEntryModal === "function") {
        openMasterEntryModal(null, "receiving");
      } else {
        switchTab("receiving-log");
      }
    });
  }

  // Quick Action: Log Outward Challan
  const btnDispatch = document.getElementById("dash-act-dispatch");
  if (btnDispatch) {
    btnDispatch.addEventListener("click", () => {
      if (typeof openMasterEntryModal === "function") {
        openMasterEntryModal(null, "dispatch");
      } else {
        switchTab("dispatch-log");
      }
    });
  }

  // Quick Action: Daily Floor Sheet
  const btnDailySheet = document.getElementById("dash-act-daily-sheet");
  if (btnDailySheet) {
    btnDailySheet.addEventListener("click", () => {
      switchTab("final-style");
    });
  }

  // Quick Action: Refresh
  const btnRefresh = document.getElementById("btn-dash-refresh");
  if (btnRefresh) {
    btnRefresh.addEventListener("click", () => {
      renderDashboardView();
      showToast("Dashboard metrics refreshed!", "info");
    });
  }

  // KPI Cards Click to Jump
  const kpiCards = document.querySelectorAll(".dash-kpi-card[data-jump]");
  kpiCards.forEach(card => {
    card.addEventListener("click", () => {
      const target = card.getAttribute("data-jump");
      if (target) switchTab(target);
    });
  });

  // Recent Activity Stream Filter Pills
  const filterPills = document.querySelectorAll("#dash-stream-filter-pills .dash-pill-btn");
  filterPills.forEach(pill => {
    pill.addEventListener("click", () => {
      filterPills.forEach(p => p.classList.remove("active"));
      pill.classList.add("active");
      currentDashboardStreamFilter = pill.getAttribute("data-stream") || "all";
      renderDashboardRecentActivity();
    });
  });
}

function renderDashboardView() {
  try {
    const master = window.db.getMasterInventory() || [];
    const recLogs = window.db.getReceivingLogs() || [];
    const disLogs = window.db.getDispatchLogs() || [];
    const finalStyles = window.db.getFinalStyles() || [];
    const contractors = window.db.getContractors() || [];
    const workloads = (typeof window.db.getContractorWorkload === "function")
      ? window.db.getContractorWorkload()
      : [];

    // 1. GREETING & METADATA
    const currentUser = (window.db && typeof window.db.getCurrentUser === "function")
      ? window.db.getCurrentUser()
      : null;
    const greetingEl = document.getElementById("dash-greeting-text");
    if (greetingEl) {
      const name = currentUser ? (currentUser.full_name || currentUser.username) : "Operations Team";
      const now = new Date();
      const hr = now.getHours();
      let timeOfDay = "Good morning";
      if (hr >= 12 && hr < 17) timeOfDay = "Good afternoon";
      else if (hr >= 17) timeOfDay = "Good evening";
      greetingEl.innerHTML = `${timeOfDay}, <strong>${escapeHtml(name)}</strong>. Real-time factory overview of cutting demand, embroidery floor WIP, and contractor workloads.`;
    }

    const dateEl = document.getElementById("dash-current-date");
    if (dateEl) {
      const options = { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' };
      dateEl.textContent = `📅 ${new Date().toLocaleDateString('en-GB', options)}`;
    }

    // 2. PRIMARY KPIS
    let totalCut = 0;
    let totalReceived = 0;
    let totalDispatched = 0;
    let totalBalHemb = 0;
    let totalBalStock = 0;

    master.forEach(item => {
      totalCut += (parseInt(item.cut_qty, 10) || 0);
      totalReceived += (parseInt(item.received_qty, 10) || 0);
      totalDispatched += (parseInt(item.dispatch_from_hemb, 10) || 0);
      totalBalHemb += (parseInt(item.balance_from_hemb, 10) || 0);
      totalBalStock += (parseInt(item.balance_from_stock, 10) || 0);
    });

    const elCut = document.getElementById("dash-kpi-cut");
    if (elCut) elCut.textContent = totalCut.toLocaleString();

    const elStylesCount = document.getElementById("dash-kpi-styles-count");
    if (elStylesCount) elStylesCount.textContent = `${master.length} Styles`;

    const elRec = document.getElementById("dash-kpi-received");
    if (elRec) elRec.textContent = totalReceived.toLocaleString();

    const elRecPct = document.getElementById("dash-kpi-rec-pct");
    const recPct = totalCut > 0 ? ((totalReceived / totalCut) * 100).toFixed(1) : "0";
    if (elRecPct) elRecPct.textContent = `${recPct}% of Cut`;

    const elRecChallans = document.getElementById("dash-kpi-rec-challans");
    if (elRecChallans) elRecChallans.textContent = `${recLogs.length} Inward Challans`;

    const elDis = document.getElementById("dash-kpi-dispatched");
    if (elDis) elDis.textContent = totalDispatched.toLocaleString();

    const elFulfillment = document.getElementById("dash-kpi-fulfillment-rate");
    const disPct = totalCut > 0 ? ((totalDispatched / totalCut) * 100).toFixed(1) : "0";
    if (elFulfillment) elFulfillment.textContent = `${disPct}% Fulfilled`;

    const elDisChallans = document.getElementById("dash-kpi-dis-challans");
    if (elDisChallans) elDisChallans.textContent = `${disLogs.length} Outward Challans`;

    const elWip = document.getElementById("dash-kpi-wip");
    if (elWip) elWip.textContent = totalBalHemb.toLocaleString();

    const elStockBal = document.getElementById("dash-kpi-stock-bal");
    if (elStockBal) elStockBal.textContent = totalBalStock.toLocaleString();

    const elStockPct = document.getElementById("dash-kpi-stock-pct");
    const stockPct = totalCut > 0 ? ((totalBalStock / totalCut) * 100).toFixed(1) : "0";
    if (elStockPct) elStockPct.textContent = `${stockPct}% Pending`;

    const elContractors = document.getElementById("dash-kpi-contractors");
    if (elContractors) elContractors.textContent = contractors.length;

    const activeWorkloadContractors = workloads.filter(w => w.total_balance > 0);
    const elContActive = document.getElementById("dash-kpi-cont-active");
    if (elContActive) elContActive.textContent = `${activeWorkloadContractors.length} With WIP`;

    // 3. PRODUCTION PIPELINE MULTI-SEGMENT PROGRESS BAR
    const barDis = document.getElementById("dash-bar-dispatched");
    const barWip = document.getElementById("dash-bar-wip");
    const barStock = document.getElementById("dash-bar-stock");

    const totalPipelineVolume = Math.max(1, totalDispatched + Math.max(0, totalBalHemb) + Math.max(0, totalBalStock));
    const pctDis = ((totalDispatched / totalPipelineVolume) * 100).toFixed(1);
    const pctWip = ((Math.max(0, totalBalHemb) / totalPipelineVolume) * 100).toFixed(1);
    const pctStock = ((Math.max(0, totalBalStock) / totalPipelineVolume) * 100).toFixed(1);

    if (barDis) barDis.style.width = `${pctDis}%`;
    if (barWip) barWip.style.width = `${pctWip}%`;
    if (barStock) barStock.style.width = `${pctStock}%`;

    const legDis = document.getElementById("dash-legend-dispatched");
    if (legDis) legDis.textContent = `${totalDispatched.toLocaleString()} pcs (${pctDis}%)`;

    const legWip = document.getElementById("dash-legend-wip");
    if (legWip) legWip.textContent = `${Math.max(0, totalBalHemb).toLocaleString()} pcs (${pctWip}%)`;

    const legStock = document.getElementById("dash-legend-stock");
    if (legStock) legStock.textContent = `${Math.max(0, totalBalStock).toLocaleString()} pcs (${pctStock}%)`;

    const doneTag = document.getElementById("dash-metric-done-tag");
    if (doneTag) doneTag.textContent = `Completed: ${pctDis}%`;

    const wipTag = document.getElementById("dash-metric-wip-tag");
    if (wipTag) wipTag.textContent = `Floor WIP: ${pctWip}%`;

    // 3.5 FLOOR DELIVERY DEADLINES & OVERDUE ALERTS
    renderDashboardOverdueAlerts();

    // 4. CONTRACTOR WORKLOAD MATRIX
    renderDashboardContractorWorkload(workloads, totalBalHemb);

    // 5. FLOOR REMARKS & BOTTLENECK ALERTS
    renderDashboardFloorRemarks(finalStyles, master);

    // 6. GARMENT CATEGORY BREAKDOWN
    renderDashboardCategoryBreakdown(master);

    // 7. RECENT ACTIVITY STREAM
    renderDashboardRecentActivity();

  } catch (err) {
    console.error("renderDashboardView error:", err);
  }
}

// -------------------------------------------------------------
// Sub-Renderer: Contractor Workload Matrix
// -------------------------------------------------------------
function renderDashboardContractorWorkload(workloads, totalBalHemb) {
  const container = document.getElementById("dash-contractor-workload-list");
  if (!container) return;

  if (!workloads || workloads.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 2.5rem 1rem; color: var(--text-muted);">
        <div style="font-size: 2rem; margin-bottom: 0.5rem;">👥</div>
        <strong style="color: var(--text-main);">No Contractor Workload Available</strong>
        <p style="font-size: 0.775rem; margin-top: 4px;">Assign cut pieces to contractors in Work Distribution or Master Inventory.</p>
      </div>
    `;
    return;
  }

  // Sort by total balance pieces descending
  const sorted = [...workloads].sort((a, b) => (b.total_balance || 0) - (a.total_balance || 0));

  container.innerHTML = sorted.map(c => {
    const bal = c.total_balance || 0;
    const stylesCount = (c.styles || []).length;
    const safeTotalBal = Math.max(1, totalBalHemb);
    const pctOfFloor = bal > 0 ? Math.min(100, Math.round((bal / safeTotalBal) * 100)) : 0;
    const initial = (c.name || "C").charAt(0).toUpperCase();

    return `
      <div class="dash-cont-card" onclick="switchTab('contractors')" style="cursor: pointer;" title="View ${escapeHtml(c.name)} details in Contractors Hub">
        <div class="dash-cont-avatar">
          ${initial}
        </div>
        <div class="dash-cont-info">
          <div class="dash-cont-name-row">
            <span class="dash-cont-name">${escapeHtml(c.name)}</span>
            <span class="dash-cont-styles-badge">${stylesCount} Style${stylesCount === 1 ? '' : 's'}</span>
          </div>
          <div class="dash-cont-bar-track">
            <div class="dash-cont-bar-fill" style="width: ${pctOfFloor}%;"></div>
          </div>
          <div style="display: flex; justify-content: space-between; font-size: 0.675rem; color: var(--text-muted); margin-top: 3px;">
            <span>${pctOfFloor}% of Floor WIP</span>
            <span>${c.phone ? escapeHtml(c.phone) : 'Direct'}</span>
          </div>
        </div>
        <div class="dash-cont-right">
          ${bal > 0
        ? `<div class="dash-cont-pcs">${bal.toLocaleString()} pcs</div>
               <div class="dash-cont-pcs-sub">Pending WIP</div>`
        : `<div class="dash-cont-pcs-zero">✓ 0 pcs</div>
               <div class="dash-cont-pcs-sub" style="color: var(--primary);">Cleared</div>`
      }
        </div>
      </div>
    `;
  }).join("");
}

// -------------------------------------------------------------
// Sub-Renderer: Floor Remarks & Bottlenecks
// -------------------------------------------------------------
function renderDashboardFloorRemarks(finalStyles, master) {
  const container = document.getElementById("dash-floor-remarks-list");
  if (!container) return;

  const alerts = [];
  const seenKeys = new Set();

  // 1. Gather explicit floor remarks from Final Styles Daily Sheet
  finalStyles.forEach(item => {
    const remarks = (item.time_remarks || "").trim();
    const styleCode = (item.style_code || "").trim();
    const category = (item.category || "").trim();
    const key = `${styleCode.toUpperCase()}|${category.toUpperCase()}`;

    if (remarks && !seenKeys.has(key)) {
      seenKeys.add(key);
      let issueType = "inline";
      const rUpper = remarks.toUpperCase();
      if (rUpper.includes("MATERIAL NOT AVAILABLE") || rUpper.includes("MATERIAL ISSUE") || rUpper.includes("NOT AVAILABLE")) {
        issueType = "mat";
      } else if (rUpper.includes("ALTER") || rUpper.includes("REPAIR") || rUpper.includes("REWORK")) {
        issueType = "alter";
      }

      alerts.push({
        style_code: styleCode,
        category: category,
        contractor: item.contractor_name || "Contractor",
        balance: (item.balance_from_hemb != null) ? item.balance_from_hemb : 0,
        remarks: remarks,
        issueType: issueType,
        source: "Daily Sheet"
      });
    }
  });

  // 2. Gather top pending WIP styles from Master Inventory
  const activeMaster = master
    .filter(m => (m.balance_from_hemb || 0) > 0)
    .sort((a, b) => (b.balance_from_hemb || 0) - (a.balance_from_hemb || 0));

  activeMaster.forEach(item => {
    const key = `${(item.style_code || "").trim().toUpperCase()}|${(item.category || "").trim().toUpperCase()}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      let issueType = "inline";
      const rUpper = (item.remarks || "").toUpperCase();
      if (rUpper.includes("MATERIAL")) issueType = "mat";
      else if (rUpper.includes("ALTER")) issueType = "alter";

      alerts.push({
        style_code: item.style_code,
        category: item.category,
        contractor: item.contractor_name || "Floor",
        balance: item.balance_from_hemb || 0,
        remarks: item.remarks || "Active Production on Adda",
        issueType: issueType,
        source: "Master WIP"
      });
    }
  });

  if (alerts.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 2.5rem 1rem; color: var(--text-muted);">
        <div style="font-size: 2rem; margin-bottom: 0.5rem;">✨</div>
        <strong style="color: var(--primary);">✓ All Floor Operations Running Smoothly</strong>
        <p style="font-size: 0.775rem; margin-top: 4px;">Zero material bottlenecks or alterations flagged today.</p>
      </div>
    `;
    return;
  }

  // Sort issues first (mat, then alter, then inline), then by balance descending
  const priorityRank = { mat: 1, alter: 2, inline: 3 };
  alerts.sort((a, b) => {
    const rankDiff = (priorityRank[a.issueType] || 4) - (priorityRank[b.issueType] || 4);
    if (rankDiff !== 0) return rankDiff;
    return (b.balance || 0) - (a.balance || 0);
  });

  // Display top 8 critical alerts
  const displayAlerts = alerts.slice(0, 8);

  container.innerHTML = displayAlerts.map(a => {
    let tagText = "Inline";
    if (a.issueType === "mat") tagText = "Material Issue";
    else if (a.issueType === "alter") tagText = "Alter / Rework";

    return `
      <div class="dash-alert-row issue-${a.issueType}" onclick="switchTab('final-style')" style="cursor: pointer;" title="View ${escapeHtml(a.style_code)} in Daily Sheet">
        <div class="dash-alert-left">
          <span class="dash-alert-tag ${a.issueType}">${tagText}</span>
          <div class="dash-alert-details">
            <span class="dash-alert-style-title">${escapeHtml(a.style_code)} <span style="font-size: 0.72rem; color: var(--text-muted); font-weight: normal;">[${escapeHtml(a.category)}]</span></span>
            <span class="dash-alert-meta">${escapeHtml(a.contractor)} • <em>${escapeHtml(a.remarks)}</em></span>
          </div>
        </div>
        <div class="dash-alert-right">
          <div class="dash-alert-bal">${a.balance.toLocaleString()} pcs</div>
          <span style="font-size: 0.65rem; color: var(--text-muted); text-transform: uppercase;">WIP Balance</span>
        </div>
      </div>
    `;
  }).join("");
}

// -------------------------------------------------------------
// Sub-Renderer: Garment Category Breakdown
// -------------------------------------------------------------
function renderDashboardCategoryBreakdown(master) {
  const container = document.getElementById("dash-category-breakdown-grid");
  if (!container) return;

  const catMap = new Map();

  master.forEach(item => {
    const cat = (item.category || "OTHER").trim().toUpperCase();
    if (!catMap.has(cat)) {
      catMap.set(cat, {
        category: cat,
        cut: 0,
        received: 0,
        dispatched: 0,
        wip: 0,
        stock_bal: 0,
        styles: 0
      });
    }

    const data = catMap.get(cat);
    data.cut += (parseInt(item.cut_qty, 10) || 0);
    data.received += (parseInt(item.received_qty, 10) || 0);
    data.dispatched += (parseInt(item.dispatch_from_hemb, 10) || 0);
    data.wip += (parseInt(item.balance_from_hemb, 10) || 0);
    data.stock_bal += (parseInt(item.balance_from_stock, 10) || 0);
    data.styles += 1;
  });

  const list = Array.from(catMap.values()).sort((a, b) => b.cut - a.cut);

  if (list.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 2rem 1rem; color: var(--text-muted); grid-column: 1 / -1;">
        No category breakdown available.
      </div>
    `;
    return;
  }

  container.innerHTML = list.map(c => {
    const pctCompleted = c.cut > 0 ? Math.min(100, Math.round((c.dispatched / c.cut) * 100)) : 0;
    return `
      <div class="dash-cat-card" onclick="switchTab('master-inventory')" style="cursor: pointer;" title="View ${escapeHtml(c.category)} in Master Inventory">
        <div class="dash-cat-header">
          <span class="dash-cat-name">${escapeHtml(c.category)}</span>
          <span class="dash-cat-styles">${c.styles} Styles</span>
        </div>
        <div class="dash-cat-main-val">
          ${c.cut.toLocaleString()} <span style="font-size: 0.72rem; color: var(--text-muted); font-weight: normal;">pcs cut</span>
        </div>
        <div class="dash-cat-bar-track">
          <div class="dash-cat-bar-fill" style="width: ${pctCompleted}%;"></div>
        </div>
        <div class="dash-cat-footer">
          <span>✓ ${c.dispatched.toLocaleString()} done (${pctCompleted}%)</span>
          <span style="color: var(--accent-rose); font-weight: 700;">${c.wip.toLocaleString()} WIP</span>
        </div>
      </div>
    `;
  }).join("");
}

// -------------------------------------------------------------
// Sub-Renderer: Recent Activity Stream (Inward & Outward)
// -------------------------------------------------------------
function renderDashboardRecentActivity() {
  const container = document.getElementById("dash-activity-stream-list");
  if (!container) return;

  const recLogs = window.db.getReceivingLogs() || [];
  const disLogs = window.db.getDispatchLogs() || [];

  const stream = [];

  recLogs.forEach(r => {
    stream.push({
      type: "rec",
      date: r.date_receive || "Today",
      challan: r.challan_rec || `REC-${r.id}`,
      style_code: r.style_code,
      category: r.category,
      qty: parseInt(r.received_qty, 10) || 0,
      contractor: r.contractor_name || "Stock/Cutting",
      remarks: r.remarks || "Inward from stock",
      id: r.id || 0
    });
  });

  disLogs.forEach(d => {
    stream.push({
      type: "dis",
      date: d.date_dispatch || "Today",
      challan: d.challan_dis || `DIS-${d.id}`,
      style_code: d.style_code,
      category: d.category,
      qty: parseInt(d.dispatch_qty, 10) || 0,
      contractor: d.contractor_name || "Embroidery Floor",
      remarks: d.remarks || "Outward to unit",
      id: d.id || 0
    });
  });

  // Filter based on active tab
  let filtered = stream;
  if (currentDashboardStreamFilter === "rec") {
    filtered = stream.filter(s => s.type === "rec");
  } else if (currentDashboardStreamFilter === "dis") {
    filtered = stream.filter(s => s.type === "dis");
  }

  // Sort latest first (by id descending)
  filtered.sort((a, b) => (b.id || 0) - (a.id || 0));

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 2.5rem 1rem; color: var(--text-muted);">
        <div style="font-size: 2rem; margin-bottom: 0.5rem;">📋</div>
        <strong style="color: var(--text-main);">No Challan Activity Recorded</strong>
        <p style="font-size: 0.775rem; margin-top: 4px;">Log an inward or outward challan using the quick action buttons above.</p>
      </div>
    `;
    return;
  }

  // Display latest 8 activity records
  const recent = filtered.slice(0, 8);

  container.innerHTML = recent.map(act => {
    const isRec = act.type === "rec";
    const icon = isRec ? "📥" : "📤";
    const typeLabel = isRec ? "Inward Received" : "Outward Dispatched";
    const targetTab = isRec ? "receiving-log" : "dispatch-log";

    return `
      <div class="dash-stream-row" onclick="switchTab('${targetTab}')" style="cursor: pointer;" title="View in ${isRec ? 'Receiving' : 'Dispatch'} Log">
        <div class="dash-stream-left">
          <div class="dash-stream-icon-box ${act.type}">
            ${icon}
          </div>
          <div class="dash-stream-info">
            <div class="dash-stream-title">
              <strong>${escapeHtml(act.style_code)}</strong>
              <span style="font-size: 0.72rem; color: var(--text-muted); font-weight: normal;">[${escapeHtml(act.category)}]</span>
              <span class="badge-tag inline" style="font-size: 0.65rem; margin-left: 4px;">#${escapeHtml(act.challan)}</span>
            </div>
            <div class="dash-stream-sub">
              ${escapeHtml(act.contractor)} • <span style="color: var(--text-faint);">${typeLabel}</span>
            </div>
          </div>
        </div>
        <div class="dash-stream-right">
          <div class="dash-stream-qty ${act.type}">
            ${isRec ? '+' : '-'}${act.qty.toLocaleString()} pcs
          </div>
          <div class="dash-stream-date">${escapeHtml(act.date)}</div>
        </div>
      </div>
    `;
  }).join("");
}

// ==============================================================
// DYNAMIC WORK DISTRIBUTION PREVIEW (Next to Search Input)
// Live Contractor, Pieces, Rate indicator matching Work Distribution table
// ==============================================================
function renderWorkDistributionSearchPreview(query, containerId = "master-search-dist-preview") {
  const container = document.getElementById(containerId);
  if (!container) return;

  const rawQuery = (query || "").trim();
  if (!rawQuery || rawQuery.length < 2 || parseMultiStyleQuery(rawQuery).isMulti) {
    container.style.display = "none";
    container.innerHTML = "";
    return;
  }

  const cleanQuery = rawQuery.toLowerCase();
  const distList = (window.db && typeof window.db.getWorkDistribution === "function")
    ? window.db.getWorkDistribution()
    : [];

  // Determine active category filter based on container view
  let activeFilterCat = "";
  if (containerId === "master-search-dist-preview") {
    activeFilterCat = (document.getElementById("filter-category")?.value || "").trim().toLowerCase();
  } else if (containerId === "rec-search-dist-preview") {
    activeFilterCat = (document.getElementById("filter-rec-category")?.value || "").trim().toLowerCase();
  } else if (containerId === "dis-search-dist-preview") {
    activeFilterCat = (document.getElementById("filter-dis-category")?.value || "").trim().toLowerCase();
  }

  // Match priority:
  // 1. Exact match on style_code
  let matches = distList.filter(d => (d.style_code || "").trim().toLowerCase() === cleanQuery);

  // 2. Contains style_code
  if (matches.length === 0) {
    matches = distList.filter(d => (d.style_code || "").toLowerCase().includes(cleanQuery));
  }

  // 3. Fallback: match on contractor if user searched contractor name
  if (matches.length === 0) {
    matches = distList.filter(d => (d.contractor_name || "").toLowerCase().includes(cleanQuery));
  }

  // Filter by category if a specific category is selected (not "All Categories" / empty)
  const isFilteringSpecificCat = Boolean(activeFilterCat && activeFilterCat !== "all" && activeFilterCat !== "all categories");
  if (isFilteringSpecificCat) {
    matches = matches.filter(d => {
      const cat = (d.item || d.category || "").trim().toLowerCase();
      return cat === activeFilterCat || cat.includes(activeFilterCat) || activeFilterCat.includes(cat);
    });
  }

  if (matches.length === 0) {
    if (rawQuery.length >= 3) {
      const catNotice = isFilteringSpecificCat ? ` for [${activeFilterCat.toUpperCase()}]` : "";
      container.innerHTML = `
        <div class="dist-live-card empty-notice" title="Style not recorded in Work Distribution${catNotice}">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="12" y1="8" x2="12" y2="12"></line>
            <line x1="12" y1="16" x2="12.01" y2="16"></line>
          </svg>
          <span>Dist: <em>Not Found in Distribution${catNotice}</em></span>
        </div>
      `;
      container.style.display = "flex";
    } else {
      container.style.display = "none";
      container.innerHTML = "";
    }
    return;
  }

  // When All Categories is selected, display up to 4 items so Shirt, Trouser, Dupatta all show side-by-side!
  // When a specific category is chosen, display up to 3 matches.
  const maxDisplay = isFilteringSpecificCat ? 3 : 4;
  const displayMatches = matches.slice(0, maxDisplay);
  const remainingCount = matches.length - displayMatches.length;

  const cardsHtml = displayMatches.map(m => {
    const contractor = m.contractor_name || "Unassigned";
    const pcs = Number(m.pcs_qty) || 0;
    const rate = Number(m.rate) || 0;
    const style = m.style_code || "";
    const category = (m.item || m.category || "SHIRT").toUpperCase();

    let icon = "👕";
    if (category.includes("TROUSER") || category.includes("PANT")) icon = "👖";
    else if (category.includes("DUPATTA")) icon = "🧣";
    else if (category.includes("GALA")) icon = "✨";

    return `
      <div class="dist-live-card" title="Style: ${escapeHtml(style)} | Category: ${escapeHtml(category)} | Contractor: ${escapeHtml(contractor)} | ${pcs.toLocaleString()} Pcs">
        <span class="dist-live-label">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
            <polyline points="20 6 9 17 4 12"></polyline>
          </svg>
          <span>Dist:</span>
        </span>
        <span class="dist-live-chip cat" title="Item Category">
          <span>${icon} ${escapeHtml(category)}</span>
        </span>
        <span class="dist-live-contractor">
          <span class="contractor-name">👤 ${escapeHtml(contractor)}</span>
        </span>
        <span class="dist-live-chip pcs" title="Distributed Pieces">
          <span class="chip-lbl">Pcs:</span>
          <strong>${pcs.toLocaleString()}</strong>
        </span>
      </div>
    `;
  }).join("");

  const moreBadge = remainingCount > 0
    ? `<span class="dist-live-more" title="${remainingCount} more entries in Work Distribution">+${remainingCount} more</span>`
    : "";

  container.innerHTML = cardsHtml + moreBadge;
  container.style.display = "flex";
}

// -------------------------------------------------------------
// GLOBAL MULTI-STYLE FILTER ENGINE & SHARED SEARCH MATCHER
// -------------------------------------------------------------
function escapeMultiStyleRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeMultiStyleInputString(raw) {
  return String(raw || "")
    .replace(/[\r\n\t;|]+/g, ", ")
    .replace(/\s*,\s*/g, ", ")
    .replace(/^(,\s*)+|(,\s*)+$/g, "");
}

function parseMultiStyleQuery(rawQuery) {
  const raw = String(rawQuery || "").trim();
  const rawLower = raw.toLowerCase();
  if (!rawLower) return { tokens: [], isMulti: false, rawLower: "", matchPhraseFirst: false };

  const hasDelimiter = /[,;\n\r|\t]/.test(rawLower);
  if (hasDelimiter) {
    const seen = new Set();
    rawLower.split(/[,;\n\r|\t]+/).forEach(part => {
      const t = part.trim();
      if (t) seen.add(t);
    });
    const tokens = Array.from(seen);
    return { tokens, isMulti: tokens.length > 0, rawLower, matchPhraseFirst: false };
  }

  const wsTokens = rawLower.split(/\s+/).filter(Boolean);
  if (
    wsTokens.length >= 2 &&
    wsTokens.every(t => /^[a-z0-9][a-z0-9\-_/]*$/i.test(t) && (/\d/.test(t) || /-/.test(t)))
  ) {
    return { tokens: Array.from(new Set(wsTokens)), isMulti: true, rawLower, matchPhraseFirst: true };
  }

  return { tokens: [rawLower], isMulti: false, rawLower, matchPhraseFirst: false };
}

function tokenMatchesField(haystack, tok, useStrictCodeBoundary = false) {
  if (!tok) return true;
  const h = String(haystack || "").toLowerCase();
  if (!h) return false;
  if (h === tok) return true;
  if (useStrictCodeBoundary && /^[a-z0-9]+-[a-z0-9-]+$/i.test(tok) && /\d$/.test(tok)) {
    const rx = new RegExp(`(^|[^a-z0-9])${escapeMultiStyleRegex(tok)}(?=$|[^a-z0-9])`, "i");
    return rx.test(h);
  }
  return h.includes(tok);
}

function isStyleCodeQueryToken(tok) {
  const s = String(tok || "").trim();
  if (!s) return false;
  return /^[a-z0-9]+-[a-z0-9-]+$/i.test(s) && /[a-z]/i.test(s) && /\d{2,}/.test(s);
}

function isShortStyleNumberToken(tok) {
  return /^\d{2,4}$/.test(String(tok || "").trim());
}

function matchesMultiStyleSearch(rawQuery, fields = [], options = {}) {
  const parsed = parseMultiStyleQuery(rawQuery);
  if (!parsed.rawLower || parsed.tokens.length === 0) return true;
  const hasStyleCode = options.hasStyleCode !== false;
  const normalizedFields = (Array.isArray(fields) ? fields : [fields])
    .map(f => String(f == null ? "" : f).toLowerCase());
  const styleCodeField = hasStyleCode ? (normalizedFields[0] || "") : "";

  if (!parsed.isMulti) {
    if (hasStyleCode && isStyleCodeQueryToken(parsed.rawLower)) {
      return styleCodeField.includes(parsed.rawLower);
    }
    return normalizedFields.some(h => h.includes(parsed.rawLower));
  }

  const useStrictBoundary = parsed.tokens.length >= 2;
  if (
    parsed.matchPhraseFirst &&
    !parsed.tokens.every(t => isStyleCodeQueryToken(t) || isShortStyleNumberToken(t)) &&
    normalizedFields.some(h => h.includes(parsed.rawLower))
  ) {
    return true;
  }

  return parsed.tokens.some(tok => {
    if (hasStyleCode && (isStyleCodeQueryToken(tok) || isShortStyleNumberToken(tok))) {
      return tokenMatchesField(styleCodeField, tok, useStrictBoundary || isStyleCodeQueryToken(tok));
    }
    return normalizedFields.some(h => tokenMatchesField(h, tok, useStrictBoundary));
  });
}

function resolveLogContractor(item) {
  const direct = (item?.contractor_name || "").trim();
  if (direct && direct !== "-") return direct;
  const dist = (window.db && typeof window.db.getContractorForStyle === "function")
    ? window.db.getContractorForStyle(item?.style_code, item?.category)
    : null;
  return (dist && dist.contractor_name) ? dist.contractor_name.trim() : "";
}

function collectUniqueStylesForPicker(items, extractFn) {
  const map = new Map();
  (items || []).forEach(raw => {
    const info = extractFn(raw);
    const code = String(info?.style_code || "").trim().toUpperCase();
    if (!code) return;
    if (!map.has(code)) {
      map.set(code, {
        style_code: code,
        categories: new Set(),
        contractors: new Set(),
        qty: 0
      });
    }
    const entry = map.get(code);
    if (info.category && info.category !== "-") entry.categories.add(String(info.category).toUpperCase());
    if (info.contractor && info.contractor !== "-" && info.contractor.toLowerCase() !== "unassigned") {
      entry.contractors.add(info.contractor);
    }
    entry.qty += Number(info.qty) || 0;
  });

  return Array.from(map.values()).map(entry => ({
    style_code: entry.style_code,
    categoryText: Array.from(entry.categories).join(", ") || "STYLE",
    contractorText: Array.from(entry.contractors).join(", "),
    qty: entry.qty
  }));
}

const MULTI_STYLE_TABLE_CONFIGS = {
  master: {
    title: "Master Inventory — Multi-Style Filter",
    inputId: "master-search-input",
    waSheet: "master",
    render: () => { if (typeof renderMasterInventory === "function") renderMasterInventory(); },
    getStyles: () => collectUniqueStylesForPicker(window.db?.getMasterInventory?.() || [], m => ({
      style_code: m.style_code,
      category: m.category,
      contractor: resolveLogContractor(m),
      qty: m.cut_qty
    }))
  },
  receiving: {
    title: "Receiving Log — Multi-Style Filter",
    inputId: "rec-search-input",
    waSheet: "receiving",
    render: () => { if (typeof renderReceivingLog === "function") renderReceivingLog(); },
    getStyles: () => collectUniqueStylesForPicker(window.db?.getReceivingLogs?.() || [], r => ({
      style_code: r.style_code,
      category: r.category,
      contractor: resolveLogContractor(r),
      qty: r.received_qty
    }))
  },
  dispatch: {
    title: "Dispatch Log — Multi-Style Filter",
    inputId: "dis-search-input",
    waSheet: "dispatch",
    render: () => { if (typeof renderDispatchLog === "function") renderDispatchLog(); },
    getStyles: () => collectUniqueStylesForPicker(window.db?.getDispatchLogs?.() || [], d => ({
      style_code: d.style_code,
      category: d.category,
      contractor: resolveLogContractor(d),
      qty: d.dispatch_qty
    }))
  },
  designer: {
    title: "Designer Pcs — Multi-Style Filter",
    inputId: "ds-search-input",
    waSheet: "designer",
    render: () => { if (typeof renderDesignerSamples === "function") renderDesignerSamples(); },
    getStyles: () => collectUniqueStylesForPicker(window.db?.getDesignerSamples?.() || [], s => ({
      style_code: s.style_code,
      category: s.item_type,
      contractor: s.challan_no ? `Challan #${s.challan_no}` : "",
      qty: s.qty
    }))
  },
  daily: {
    title: "Daily Sheet — Multi-Style Filter",
    inputId: "daily-search-input",
    waSheet: "daily",
    render: () => { if (typeof renderFinalStyleSheet === "function") renderFinalStyleSheet(); },
    getStyles: () => collectUniqueStylesForPicker(window.db?.getFinalStyles?.() || [], f => ({
      style_code: f.style_code,
      category: f.category,
      contractor: resolveLogContractor(f),
      qty: f.cut_qty
    }))
  },
  distribution: {
    title: "Work Distribution — Multi-Style Filter",
    inputId: "search-dist-input",
    waSheet: "distribution",
    render: () => { if (typeof renderWorkDistribution === "function") renderWorkDistribution(); },
    getStyles: () => collectUniqueStylesForPicker(window.db?.getWorkDistribution?.() || [], w => ({
      style_code: w.style_code,
      category: w.item,
      contractor: w.contractor_name,
      qty: w.pcs_qty
    }))
  },
  pending_styles: {
    title: "Pending Styles — Multi-Style Filter",
    inputId: "ps-search-input",
    waSheet: "pending_styles",
    render: () => { if (typeof renderPendingStylesView === "function") renderPendingStylesView(); },
    getStyles: () => collectUniqueStylesForPicker(window.db?.getPendingStylesPipeline?.() || [], p => ({
      style_code: p.style_code,
      category: p.category,
      contractor: p.contractor_name,
      qty: p.expected_qty
    }))
  },
  payment: {
    title: "Payment Sheet — Multi-Style Filter",
    inputId: "payment-search-input",
    waSheet: "payment",
    render: () => { if (typeof renderPaymentSheet === "function") renderPaymentSheet(); },
    getStyles: () => collectUniqueStylesForPicker(window.db?.getPaymentSheets?.() || [], p => ({
      style_code: p.style_code,
      category: p.working || p.category,
      contractor: p.contractor_name,
      qty: p.prod_pcs_qty || p.cut_qty
    }))
  },
  wages: {
    title: "Wages & Split — Multi-Style Filter",
    inputId: "wages-search-input",
    waSheet: "wages",
    render: () => { if (typeof renderContractorWagesView === "function") renderContractorWagesView(); },
    getStyles: () => {
      const period = (typeof getActiveWagesPeriod === "function") ? getActiveWagesPeriod() : "";
      const splits = window.db?.getContractorPaySplits?.(period, "all") || [];
      const joints = (typeof getJointPaymentEntriesForPeriod === "function") ? getJointPaymentEntriesForPeriod(period) : [];
      return collectUniqueStylesForPicker([...splits, ...joints], w => ({
        style_code: w.style_code,
        category: w.category,
        contractor: w.contractor_name || w.raw_contractor,
        qty: w.pcs_qty || w.prod_pcs_qty
      }));
    }
  }
};

let _multiStyleControllerInit = false;
let _activeMultiStyleTableKey = "master";
let _activeMultiStyleSourceMode = "table"; // "table" | "whatsapp"
let _activeMultiStyleSelected = new Set();
let _activeMultiStyleCatalog = [];

function updateMultiStyleButtonBadges() {
  document.querySelectorAll(".btn-multi-style-trigger").forEach(btn => {
    const inputId = btn.getAttribute("data-input");
    const val = inputId ? (document.getElementById(inputId)?.value || "") : "";
    const parsed = parseMultiStyleQuery(val);
    const count = parsed.isMulti ? parsed.tokens.length : 0;
    btn.classList.toggle("has-multi-active", count > 0);
    if (count > 0) {
      btn.innerHTML = `<span>🎯</span> <span>Multi-Style</span> <span class="multi-style-count-pill">${count}</span>`;
    } else {
      btn.innerHTML = `<span>🎯</span> <span>Multi-Style</span>`;
    }
  });
  const dailyClear = document.getElementById("btn-clear-daily-filter");
  if (dailyClear) {
    const hasDailyQuery = Boolean((document.getElementById("daily-search-input")?.value || "").trim());
    dailyClear.style.display = hasDailyQuery ? "inline-flex" : "none";
  }
}

function renderMultiStylePickerChecklist() {
  const container = document.getElementById("multi-style-checklist");
  const searchInp = document.getElementById("multi-style-picker-search");
  const selectedOnlyChk = document.getElementById("multi-style-selected-only");
  const countBadge = document.getElementById("multi-style-selected-count");
  if (!container) return;

  if (countBadge) {
    countBadge.textContent = `${_activeMultiStyleSelected.size} selected`;
  }

  const filterText = (searchInp?.value || "").trim().toLowerCase();
  const onlySelected = Boolean(selectedOnlyChk?.checked);

  const visibleItems = _activeMultiStyleCatalog.filter(item => {
    const isSel = _activeMultiStyleSelected.has(item.style_code);
    if (onlySelected && !isSel) return false;
    if (!filterText) return true;
    return (
      item.style_code.toLowerCase().includes(filterText) ||
      item.categoryText.toLowerCase().includes(filterText) ||
      item.contractorText.toLowerCase().includes(filterText)
    );
  });

  if (visibleItems.length === 0) {
    container.innerHTML = `<div style="grid-column: 1 / -1; text-align: center; padding: 1.5rem; color: var(--text-muted); font-size: 0.84rem;">Koi style list se match nahi hua. Upar box mein directly paste ya type karein.</div>`;
    return;
  }

  container.innerHTML = visibleItems.map(item => {
    const checked = _activeMultiStyleSelected.has(item.style_code);
    const subParts = [item.categoryText, item.contractorText, item.qty ? `${item.qty.toLocaleString()} pcs` : ""].filter(Boolean);
    return `
      <label class="multi-style-option-card ${checked ? "checked" : ""}" data-style="${escapeHtml(item.style_code)}">
        <input type="checkbox" value="${escapeHtml(item.style_code)}" ${checked ? "checked" : ""}>
        <span class="multi-style-option-meta">
          <span class="multi-style-option-code">${escapeHtml(item.style_code)}</span>
          <span class="multi-style-option-sub" title="${escapeHtml(subParts.join(" • "))}">${escapeHtml(subParts.join(" • "))}</span>
        </span>
      </label>
    `;
  }).join("");
}

function syncMultiStylePasteBoxFromSelection() {
  const pasteBox = document.getElementById("multi-style-paste-input");
  if (!pasteBox) return;
  const knownUpper = new Set(_activeMultiStyleCatalog.map(s => s.style_code.toUpperCase()));
  const extraTokens = [];
  parseMultiStyleQuery(pasteBox.value).tokens.forEach(tok => {
    const up = tok.toUpperCase();
    if (!knownUpper.has(up) && !_activeMultiStyleSelected.has(up)) {
      extraTokens.push(up);
    }
  });
  const combined = [...Array.from(_activeMultiStyleSelected), ...extraTokens];
  pasteBox.value = combined.join(", ");
  const countBadge = document.getElementById("multi-style-selected-count");
  if (countBadge) countBadge.textContent = `${combined.length} selected`;
}

function syncMultiStyleSelectionFromPasteBox() {
  const pasteBox = document.getElementById("multi-style-paste-input");
  if (!pasteBox) return;
  const parsed = parseMultiStyleQuery(pasteBox.value);
  const tokensUpper = new Set(parsed.tokens.map(t => t.toUpperCase()));
  _activeMultiStyleSelected = new Set();
  _activeMultiStyleCatalog.forEach(item => {
    if (tokensUpper.has(item.style_code.toUpperCase())) {
      _activeMultiStyleSelected.add(item.style_code.toUpperCase());
    }
  });
  renderMultiStylePickerChecklist();
  const countBadge = document.getElementById("multi-style-selected-count");
  if (countBadge) countBadge.textContent = `${Math.max(tokensUpper.size, _activeMultiStyleSelected.size)} selected`;
}

function applyMultiStyleSelectionToTarget(andOpenWhatsApp = false) {
  const cfg = MULTI_STYLE_TABLE_CONFIGS[_activeMultiStyleTableKey];
  if (!cfg) return;
  const pasteBox = document.getElementById("multi-style-paste-input");
  const normalizedQuery = normalizeMultiStyleInputString(pasteBox?.value || Array.from(_activeMultiStyleSelected).join(", "));

  const targetInput = document.getElementById(cfg.inputId);
  if (targetInput) {
    targetInput.value = normalizedQuery;
  }

  if (_activeMultiStyleSourceMode === "whatsapp") {
    const waInp = document.getElementById("whatsapp-multistyle-input");
    if (waInp) waInp.value = normalizedQuery;
  }

  cfg.render();
  updateMultiStyleButtonBadges();
  closeModal("modal-multi-style-filter");

  if (andOpenWhatsApp) {
    openWhatsAppTableImageModal(cfg.waSheet || "master", { presetStyleQuery: normalizedQuery });
  } else if (_activeMultiStyleSourceMode === "whatsapp" && typeof renderWhatsAppTableImage === "function") {
    renderWhatsAppTableImage();
  } else {
    const tokCount = parseMultiStyleQuery(normalizedQuery).tokens.length;
    showToast(tokCount > 0 ? `🎯 ${tokCount} style filter apply ho gaya!` : "Style filter clear ho gaya.", tokCount > 0 ? "success" : "info");
  }
}

function openMultiStyleFilterModal(tableKey = "master", sourceMode = "table") {
  initMultiStyleFilterController();
  if (!MULTI_STYLE_TABLE_CONFIGS[tableKey]) tableKey = "master";
  _activeMultiStyleTableKey = tableKey;
  _activeMultiStyleSourceMode = sourceMode;

  const cfg = MULTI_STYLE_TABLE_CONFIGS[tableKey];
  const titleEl = document.getElementById("multi-style-modal-title");
  if (titleEl) titleEl.textContent = `🎯 ${cfg.title}`;

  _activeMultiStyleCatalog = cfg.getStyles();
  const currentVal = sourceMode === "whatsapp"
    ? (document.getElementById("whatsapp-multistyle-input")?.value || document.getElementById(cfg.inputId)?.value || "")
    : (document.getElementById(cfg.inputId)?.value || "");

  const pasteBox = document.getElementById("multi-style-paste-input");
  const searchInp = document.getElementById("multi-style-picker-search");
  const selOnlyChk = document.getElementById("multi-style-selected-only");
  if (pasteBox) pasteBox.value = normalizeMultiStyleInputString(currentVal);
  if (searchInp) searchInp.value = "";
  if (selOnlyChk) selOnlyChk.checked = false;

  syncMultiStyleSelectionFromPasteBox();
  if (_activeMultiStyleSelected.size > 0) {
    _activeMultiStyleCatalog.sort((a, b) => {
      const aSel = _activeMultiStyleSelected.has(a.style_code) ? 0 : 1;
      const bSel = _activeMultiStyleSelected.has(b.style_code) ? 0 : 1;
      return aSel - bSel;
    });
  }
  renderMultiStylePickerChecklist();
  openModal("modal-multi-style-filter");
  setTimeout(() => { document.getElementById("multi-style-picker-search")?.focus(); }, 60);
}
window.openMultiStyleFilterModal = openMultiStyleFilterModal;

function initMultiStyleFilterController() {
  if (_multiStyleControllerInit) return;
  _multiStyleControllerInit = true;

  // Clicking any Multi-Style button across tabs
  document.addEventListener("click", (e) => {
    const trigger = e.target.closest(".btn-multi-style-trigger");
    if (trigger) {
      const tableKey = trigger.getAttribute("data-table") || "master";
      openMultiStyleFilterModal(tableKey, "table");
    }
  });

  // Auto-normalize pasted newlines/tabs to commas inside any table search input
  document.addEventListener("paste", (e) => {
    const target = e.target;
    if (!target || target.tagName !== "INPUT") return;
    const isTableSearch = Object.values(MULTI_STYLE_TABLE_CONFIGS).some(c => c.inputId === target.id) ||
      target.id === "whatsapp-multistyle-input";
    if (!isTableSearch) return;
    const rawPaste = e.clipboardData?.getData("text") || "";
    if (/[\r\n\t;]/.test(rawPaste)) {
      e.preventDefault();
      const cleaned = normalizeMultiStyleInputString(rawPaste);
      const start = target.selectionStart != null ? target.selectionStart : target.value.length;
      const end = target.selectionEnd != null ? target.selectionEnd : target.value.length;
      const existingPrefix = target.value.slice(0, start).trim();
      const existingSuffix = target.value.slice(end).trim();
      const parts = [existingPrefix, cleaned, existingSuffix].filter(Boolean);
      target.value = parts.join(", ");
      target.dispatchEvent(new Event("input", { bubbles: true }));
      updateMultiStyleButtonBadges();
    }
  });

  // Keep badges in sync when user types commas/spaces directly
  document.addEventListener("input", (e) => {
    const id = e.target?.id;
    if (id && Object.values(MULTI_STYLE_TABLE_CONFIGS).some(c => c.inputId === id)) {
      updateMultiStyleButtonBadges();
    }
  });

  document.getElementById("multi-style-checklist")?.addEventListener("change", (e) => {
    const chk = e.target.closest("input[type='checkbox']");
    if (!chk) return;
    const code = chk.value.toUpperCase();
    if (chk.checked) _activeMultiStyleSelected.add(code);
    else _activeMultiStyleSelected.delete(code);
    chk.closest(".multi-style-option-card")?.classList.toggle("checked", chk.checked);
    syncMultiStylePasteBoxFromSelection();
  });

  document.getElementById("multi-style-paste-input")?.addEventListener("input", () => {
    syncMultiStyleSelectionFromPasteBox();
  });

  document.getElementById("multi-style-picker-search")?.addEventListener("input", () => {
    renderMultiStylePickerChecklist();
  });

  document.getElementById("multi-style-selected-only")?.addEventListener("change", () => {
    renderMultiStylePickerChecklist();
  });

  document.getElementById("btn-multi-style-select-visible")?.addEventListener("click", () => {
    document.querySelectorAll("#multi-style-checklist input[type='checkbox']").forEach(chk => {
      chk.checked = true;
      _activeMultiStyleSelected.add(chk.value.toUpperCase());
      chk.closest(".multi-style-option-card")?.classList.add("checked");
    });
    syncMultiStylePasteBoxFromSelection();
  });

  document.getElementById("btn-multi-style-uncheck-all")?.addEventListener("click", () => {
    _activeMultiStyleSelected.clear();
    const pasteBox = document.getElementById("multi-style-paste-input");
    if (pasteBox) pasteBox.value = "";
    renderMultiStylePickerChecklist();
  });

  document.getElementById("btn-multi-style-clear")?.addEventListener("click", () => {
    _activeMultiStyleSelected.clear();
    const pasteBox = document.getElementById("multi-style-paste-input");
    if (pasteBox) pasteBox.value = "";
    applyMultiStyleSelectionToTarget(false);
  });

  document.getElementById("btn-multi-style-apply")?.addEventListener("click", () => {
    applyMultiStyleSelectionToTarget(false);
  });

  document.getElementById("btn-multi-style-whatsapp")?.addEventListener("click", () => {
    applyMultiStyleSelectionToTarget(true);
  });
}

function getFilteredMasterInventory(override = null) {
  const searchQuery = override && override.searchQuery !== undefined
    ? String(override.searchQuery || "").trim()
    : (document.getElementById("master-search-input")?.value || "").trim();
  const selectedContractor = override && override.selectedContractor !== undefined
    ? String(override.selectedContractor || "").trim()
    : (document.getElementById("filter-contractor")?.value || "").trim();
  const selectedCategory = override && override.selectedCategory !== undefined
    ? String(override.selectedCategory || "").trim()
    : (document.getElementById("filter-category")?.value || "").trim();
  const selectedBalance = override && override.selectedBalance !== undefined
    ? String(override.selectedBalance || "").trim()
    : (document.getElementById("filter-balance-status")?.value || "").trim();
  const selectedDeadline = override && override.selectedDeadline !== undefined
    ? String(override.selectedDeadline || "").trim()
    : (document.getElementById("filter-master-deadline")?.value || "").trim();

  let list = window.db?.getMasterInventory ? window.db.getMasterInventory() : [];
  list = list.filter(item => {
    const resolvedCont = resolveLogContractor(item);
    const queryPassed = matchesMultiStyleSearch(searchQuery, [
      item.style_code,
      item.category,
      item.contractor_name,
      resolvedCont,
      item.challan_rec,
      item.challan_dis,
      item.date_receive,
      item.date_dispatch,
      item.remarks
    ]);

    const contractorPassed = !selectedContractor ||
      (item.contractor_name || "").toLowerCase() === selectedContractor.toLowerCase() ||
      resolvedCont.toLowerCase() === selectedContractor.toLowerCase();
    const categoryPassed = !selectedCategory || (item.category || "").toLowerCase() === selectedCategory.toLowerCase();

    let balancePassed = true;
    if (selectedBalance === "pending_hemb") balancePassed = item.balance_from_hemb > 0;
    if (selectedBalance === "pending_stock") balancePassed = item.balance_from_stock > 0;
    if (selectedBalance === "completed") balancePassed = item.balance_from_hemb === 0 && item.balance_from_stock === 0;

    let deadlinePassed = true;
    if (selectedDeadline) {
      const status = item.overdue_info ? item.overdue_info.status : "";
      if (selectedDeadline === "overdue") deadlinePassed = (status === "overdue");
      else if (selectedDeadline === "due_soon") deadlinePassed = (status === "due_soon" || status === "due_today");
      else if (selectedDeadline === "on_track") deadlinePassed = (status === "on_schedule");
    }

    return queryPassed && contractorPassed && categoryPassed && balancePassed && deadlinePassed;
  });

  return list;
}

// -------------------------------------------------------------
// TAB 1: MASTER INVENTORY TABLE (Aggregated per Style + Category)
// -------------------------------------------------------------
function initMasterInventoryView() {
  initMultiStyleFilterController();
  const searchInput = document.getElementById("master-search-input");
  const contractorFilter = document.getElementById("filter-contractor");
  const categoryFilter = document.getElementById("filter-category");
  const balanceFilter = document.getElementById("filter-balance-status");

  const debouncedRenderMaster = debounce(() => renderMasterInventory(), 120);

  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      renderWorkDistributionSearchPreview(e.target.value, "master-search-dist-preview");
      debouncedRenderMaster();
    });
  }
  [contractorFilter, categoryFilter, balanceFilter].forEach(el => {
    if (el) {
      el.addEventListener("change", () => renderMasterInventory());
    }
  });

  document.getElementById("btn-export-master-csv")?.addEventListener("click", exportMasterInventoryToCSV);
  document.getElementById("btn-print-master-inventory")?.addEventListener("click", () => {
    openPrintStudio("master");
  });

  // Navigation buttons inside toolbar
  document.getElementById("btn-goto-receiving")?.addEventListener("click", () => switchTab("receiving-log"));
  document.getElementById("btn-goto-dispatch")?.addEventListener("click", () => switchTab("dispatch-log"));

  // Quick Open Modal
  document.getElementById("btn-quick-receiving")?.addEventListener("click", () => {
    openMasterEntryModal(null, "receiving");
  });

  document.getElementById("btn-quick-dispatch")?.addEventListener("click", () => {
    openMasterEntryModal(null, "dispatch");
  });

  document.getElementById("btn-open-new-entry")?.addEventListener("click", () => {
    openMasterEntryModal(null, "receiving");
  });

  // Clear all data (Locally and on Neon)
  document.getElementById("btn-clear-all")?.addEventListener("click", async () => {
    if (confirm("Are you sure you want to clear all data? This will wipe the local cache AND truncate Neon cloud database tables so both stay completely in sync.")) {
      await window.db.clearAllData(true);
      renderAll();
      showToast("All data cleared from local cache and Neon Cloud database!", "info");
      syncLiveFromNeon(true);
    }
  });
}

function renderMasterInventory() {
  const tbody = document.getElementById("tbody-master-inventory");
  if (!tbody) return;

  const canEdit = window.db.canUserPerformAction("can_edit");
  const canDelete = window.db.canUserPerformAction("can_delete");
  const canCreate = window.db.canUserPerformAction("can_create");

  const searchQuery = (document.getElementById("master-search-input")?.value || "").trim();
  renderWorkDistributionSearchPreview(searchQuery, "master-search-dist-preview");
  const selectedContractor = document.getElementById("filter-contractor")?.value || "";
  const selectedCategory = document.getElementById("filter-category")?.value || "";
  const selectedBalance = document.getElementById("filter-balance-status")?.value || "";
  const selectedDeadline = document.getElementById("filter-master-deadline")?.value || "";

  const list = getFilteredMasterInventory();

  const totalFilteredCount = list.length;
  const isSearchActive = Boolean(searchQuery);
  const displayLimit = isSearchActive ? 500 : 50;
  const displayList = list.slice(0, displayLimit);

  // Update records count badge in toolbar
  const masterBadge = document.getElementById("master-records-badge");
  if (masterBadge) {
    if (isSearchActive) {
      masterBadge.textContent = `Search results: ${displayList.length} of ${totalFilteredCount}`;
    } else if (totalFilteredCount > displayLimit) {
      masterBadge.textContent = `Showing latest 50 of ${totalFilteredCount} records (use search for older)`;
    } else {
      masterBadge.textContent = `Showing all ${totalFilteredCount} records`;
    }
  }

  updateMultiStyleButtonBadges();

  if (list.length === 0) {
    const isFiltered = !!(searchQuery || selectedContractor || selectedCategory || selectedBalance || selectedDeadline);
    const isSyncLoading = !isFiltered && window._initialNeonSyncDone === false;
    tbody.innerHTML = `
      <tr>
        <td colspan="15" style="text-align: center; padding: 3rem 1.5rem; color: var(--text-muted);">
          <div style="font-size: 1.05rem; font-weight: 700; color: var(--text-main); margin-bottom: 0.35rem;">
            ${isSyncLoading ? "⏳ Loading live data from Neon Cloud..." : (isFiltered ? "No matching styles or categories found" : "No styles in Master Inventory yet")}
          </div>
          <p style="font-size: 0.85rem; margin-bottom: 1rem;">
            ${isSyncLoading ? "Fetching styles, receiving challans & dispatch logs directly from cloud database." : (isFiltered ? "Try clearing search or filter selections." : "Ready for fresh entries! Click '+ New Style Entry' to record your styles, cut pieces & challans.")}
          </p>
          ${!isSyncLoading && !isFiltered && canCreate ? `<button class="btn btn-primary btn-sm" onclick="openMasterEntryModal(null, 'receiving')">📥 + Record Receiving</button>` : ""}
        </td>
      </tr>
    `;
    return;
  }

  tbody.innerHTML = displayList.map(item => {
    const balStockClass = item.balance_from_stock > 0 ? "balance-highlight-pink" : "balance-zero-green";
    const balHembClass = item.balance_from_hemb > 0 ? "balance-highlight-pink" : "balance-zero-green";
    const totalBalClass = item.total_balance > 0 ? "balance-highlight-pink" : "balance-zero-green";

    const explicitMasterCont = (item.contractor_name || "").trim();
    const distInfo = (!explicitMasterCont || explicitMasterCont === "Unassigned" || explicitMasterCont === "-")
      ? window.db.getContractorForStyle(item.style_code, item.category)
      : null;
    const displayCont = (explicitMasterCont && explicitMasterCont !== "Unassigned" && explicitMasterCont !== "-")
      ? explicitMasterCont
      : ((distInfo && distInfo.contractor_name) ? distInfo.contractor_name : "Unassigned");

    const odInfo = item.overdue_info;
    let deadlineBadgeHtml = "";
    if (odInfo && (item.balance_from_hemb > 0 || item.total_balance > 0)) {
      if (odInfo.status === "overdue") {
        deadlineBadgeHtml = `<button type="button" class="badge-tag rose inline" style="cursor: pointer; font-size: 0.65rem; padding: 1px 5px; margin-top: 3px;" onclick="openUpdateDeadlineModal(${item.id})" title="Overdue! Click to change delivery deadline">${odInfo.badgeText}</button>`;
      } else if (odInfo.status === "due_soon" || odInfo.status === "due_today") {
        deadlineBadgeHtml = `<button type="button" class="badge-tag amber inline" style="cursor: pointer; font-size: 0.65rem; padding: 1px 5px; margin-top: 3px;" onclick="openUpdateDeadlineModal(${item.id})" title="Due Soon! Click to change delivery deadline">${odInfo.badgeText}</button>`;
      } else if (item.target_date) {
        deadlineBadgeHtml = `<button type="button" class="badge-tag inline" style="cursor: pointer; font-size: 0.65rem; padding: 1px 5px; margin-top: 3px;" onclick="openUpdateDeadlineModal(${item.id})" title="Target: ${item.target_date}">${odInfo.badgeText}</button>`;
      } else {
        deadlineBadgeHtml = `<button type="button" class="badge-tag inline" style="cursor: pointer; font-size: 0.62rem; padding: 1px 4px; margin-top: 3px; opacity: 0.7;" onclick="openUpdateDeadlineModal(${item.id})" title="Click to set delivery deadline">+ Set Due Date</button>`;
      }
    }

    return `
      <tr>
        <td style="text-align: center; font-weight: 700; color: var(--text-muted); font-family: var(--font-mono);">${item.sr_no || item.id}</td>
        <td>
          <div style="display: flex; flex-direction: column; align-items: flex-start; gap: 2px;">
            <span class="style-code-badge">${escapeHtml(item.style_code)}</span>
            ${deadlineBadgeHtml}
          </div>
        </td>
        <td><span class="badge-tag inline">${escapeHtml(item.category)}</span></td>
        <td style="font-weight: 700; font-family: var(--font-mono);">${item.cut_qty.toLocaleString()}</td>
        
        <!-- Receiving Summary -->
        <td class="cell-rec-qty">${item.received_qty.toLocaleString()}</td>
        <td class="${balStockClass}">${item.balance_from_stock.toLocaleString()}</td>
        <td style="min-width: 90px; max-width: 130px;">${formatMultiCellContent(item.date_receive, 'receiving', item.style_code, item.category, 'date')}</td>
        <td style="min-width: 90px; max-width: 130px;">${formatMultiCellContent(item.challan_rec, 'receiving', item.style_code, item.category, 'challan')}</td>
        
        <!-- Dispatch Summary -->
        <td class="cell-dis-qty">${item.dispatch_from_hemb.toLocaleString()}</td>
        <td class="${balHembClass}">${item.balance_from_hemb.toLocaleString()}</td>
        <td class="${totalBalClass}">${item.total_balance.toLocaleString()}</td>
        <td style="min-width: 90px; max-width: 130px;">${formatMultiCellContent(item.date_dispatch, 'dispatch', item.style_code, item.category, 'date')}</td>
        <td style="min-width: 90px; max-width: 130px;">${formatMultiCellContent(item.challan_dis, 'dispatch', item.style_code, item.category, 'challan')}</td>
        <td>
          <span class="contractor-tag">
            <span class="avatar-dot"></span>
            ${escapeHtml(displayCont)}
          </span>
        </td>
        
        <td style="text-align: center;">
          <div style="display: flex; gap: 0.35rem; justify-content: center; align-items: center;">
            ${canEdit ? `<button class="btn btn-secondary btn-sm" onclick="editMasterEntry(${item.id})" title="Edit style entry">Edit</button>` : ''}
            ${canDelete ? `<button class="btn btn-secondary btn-sm" style="color: var(--accent-rose);" onclick="deleteMasterEntry(${item.id})" title="Delete entry">✕</button>` : ''}
            ${!canEdit && !canDelete ? `<span style="color: var(--text-faint); font-size: 0.75rem;">View Only</span>` : ''}
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

// -------------------------------------------------------------
// MULTI-CHALLAN COMPACT 2-LINE DISPLAY & MODAL QUICK-VIEW
// -------------------------------------------------------------
function formatMultiCellContent(rawString, type, styleCode, category, fieldKind = 'challan') {
  if (!rawString || rawString === "-" || String(rawString).trim() === "") {
    return `<span style="color: var(--text-faint); font-size: 0.76rem;">-</span>`;
  }

  const cleanStr = String(rawString).trim();
  const items = cleanStr.split('/').map(s => s.trim()).filter(Boolean);
  const isMono = fieldKind === 'challan';
  const fontStyle = isMono ? 'font-family: var(--font-mono); font-size: 0.76rem; font-weight: 700;' : 'font-size: 0.76rem; color: var(--text-muted);';

  if (items.length <= 1) {
    return `<div style="${fontStyle} line-height: 1.25;" title="${escapeHtml(cleanStr)}">${escapeHtml(cleanStr)}</div>`;
  }

  // Multi-item formatting:
  // Break only at slash boundaries with non-breaking items so challan numbers / dates NEVER cut in half!
  const formattedHtml = items.map(escapeHtml).join(' <span style="color: var(--text-muted); opacity: 0.65;">/</span> ');
  const badgeClass = type === 'dispatch' ? 'badge-dispatch' : '';
  const countBadge = `<span class="multi-cell-badge ${badgeClass}" title="${items.length} items. Click cell to view all in window">${items.length} ↗</span>`;

  return `
    <div class="multi-cell-clickable" onclick="openChallanHistoryModal('${escapeHtml(styleCode)}', '${escapeHtml(category)}', '${type}')" title="Click to view all ${items.length} ${type} ${fieldKind}s in popup window">
      <div class="multi-cell-scroll" style="${fontStyle}">
        ${formattedHtml} ${countBadge}
      </div>
    </div>
  `;
}

function openChallanHistoryModal(styleCode, category, type = "receiving") {
  const cleanCode = (styleCode || "").trim();
  const cleanCat = (category || "Shirt").trim();
  const isReceiving = type === "receiving";

  const modal = document.getElementById("modal-challan-history");
  if (!modal) return;

  const iconBox = document.getElementById("challan-history-icon-box");
  const titleEl = document.getElementById("challan-history-title");
  const styleTag = document.getElementById("challan-history-style-tag");
  const catTag = document.getElementById("challan-history-cat-tag");
  const countBadge = document.getElementById("challan-history-count-badge");
  const totalQtyEl = document.getElementById("challan-history-total-qty");
  const contractorEl = document.getElementById("challan-history-contractor");
  const tbody = document.getElementById("challan-history-tbody");
  const copyChallansInput = document.getElementById("challan-history-copy-challans");
  const copyDatesInput = document.getElementById("challan-history-copy-dates");

  // Fetch all matching logs
  let logs = [];
  if (isReceiving) {
    logs = window.db.getReceivingLogs().filter(r =>
      (r.style_code || "").trim().toLowerCase() === cleanCode.toLowerCase() &&
      (r.category || "").trim().toLowerCase() === cleanCat.toLowerCase()
    );
    if (typeof window.db.sortLogsChronologically === "function") {
      logs = window.db.sortLogsChronologically(logs, 'date_receive');
    }
  } else {
    logs = window.db.getDispatchLogs().filter(d =>
      (d.style_code || "").trim().toLowerCase() === cleanCode.toLowerCase() &&
      (d.category || "").trim().toLowerCase() === cleanCat.toLowerCase()
    );
    if (typeof window.db.sortLogsChronologically === "function") {
      logs = window.db.sortLogsChronologically(logs, 'date_dispatch');
    }
  }

  // Master record for fallbacks
  const master = window.db.findMasterByStyleAndCategory(cleanCode, cleanCat);

  // Update Header
  if (iconBox) {
    iconBox.innerHTML = isReceiving ? "📥" : "📤";
    iconBox.style.background = isReceiving ? "rgba(16, 185, 129, 0.15)" : "rgba(168, 85, 247, 0.15)";
    iconBox.style.borderColor = isReceiving ? "rgba(16, 185, 129, 0.4)" : "rgba(168, 85, 247, 0.4)";
  }
  if (titleEl) {
    titleEl.innerHTML = `<span>${isReceiving ? "📥 Inward Receiving Challan History" : "📤 Outward Dispatch Challan History"}</span>`;
  }
  if (styleTag) styleTag.textContent = cleanCode;
  if (catTag) catTag.textContent = cleanCat;

  const contractorName = (master && master.contractor_name) || (logs[0] && logs[0].contractor_name) || "Unassigned";
  if (contractorEl) {
    contractorEl.innerHTML = `Contractor: <strong style="color: var(--text-main);">${escapeHtml(contractorName)}</strong>`;
  }

  let totalQty = 0;
  let challanList = [];
  let dateList = [];

  if (logs.length > 0) {
    tbody.innerHTML = logs.map((log, idx) => {
      const challan = isReceiving ? (log.challan_rec || '-') : (log.challan_dis || '-');
      const dateVal = isReceiving ? (log.date_receive || '-') : (log.date_dispatch || '-');
      const qty = isReceiving ? (parseInt(log.received_qty, 10) || 0) : (parseInt(log.dispatch_qty, 10) || 0);
      totalQty += qty;

      if (challan && challan !== '-') challanList.push(challan);
      if (dateVal && dateVal !== '-') dateList.push(dateVal);

      return `
        <tr style="border-bottom: 1px solid var(--border-color); ${idx % 2 === 1 ? 'background: rgba(255,255,255,0.02);' : ''}">
          <td style="padding: 6px 10px; text-align: center; color: var(--text-muted); font-family: var(--font-mono); font-weight: 700;">${idx + 1}</td>
          <td style="padding: 6px 10px; font-family: var(--font-mono); font-weight: 700; color: ${isReceiving ? '#38bdf8' : '#c084fc'};">${escapeHtml(challan)}</td>
          <td style="padding: 6px 10px; color: var(--text-muted);">${escapeHtml(dateVal)}</td>
          <td style="padding: 6px 10px; text-align: right; font-family: var(--font-mono); font-weight: 800; color: var(--text-main);">${qty.toLocaleString()} pcs</td>
          <td style="padding: 6px 10px; color: var(--text-muted); font-size: 0.75rem;">${escapeHtml(log.remarks || '-')}</td>
        </tr>
      `;
    }).join("");
  } else {
    // If no individual logs found, parse from master record
    const rawChallans = isReceiving ? (master?.challan_rec || '') : (master?.challan_dis || '');
    const rawDates = isReceiving ? (master?.date_receive || '') : (master?.date_dispatch || '');
    totalQty = isReceiving ? (master?.received_qty || 0) : (master?.dispatch_from_hemb || 0);

    const cArr = rawChallans.split('/').map(s => s.trim()).filter(Boolean);
    const dArr = rawDates.split('/').map(s => s.trim()).filter(Boolean);
    challanList = cArr;
    dateList = dArr;

    const maxRows = Math.max(cArr.length, dArr.length, 1);
    let rowsHtml = '';
    for (let i = 0; i < maxRows; i++) {
      rowsHtml += `
        <tr style="border-bottom: 1px solid var(--border-color);">
          <td style="padding: 6px 10px; text-align: center; color: var(--text-muted); font-family: var(--font-mono);">${i + 1}</td>
          <td style="padding: 6px 10px; font-family: var(--font-mono); font-weight: 700; color: ${isReceiving ? '#38bdf8' : '#c084fc'};">${escapeHtml(cArr[i] || '-')}</td>
          <td style="padding: 6px 10px; color: var(--text-muted);">${escapeHtml(dArr[i] || '-')}</td>
          <td style="padding: 6px 10px; text-align: right; font-family: var(--font-mono);">-</td>
          <td style="padding: 6px 10px; color: var(--text-muted);">-</td>
        </tr>
      `;
    }
    tbody.innerHTML = rowsHtml;
  }

  const countVal = logs.length > 0 ? logs.length : Math.max(challanList.length, 1);
  if (countBadge) countBadge.textContent = `${countVal} ${countVal === 1 ? 'Challan' : 'Challans'}`;
  if (totalQtyEl) totalQtyEl.textContent = `${totalQty.toLocaleString()} pcs`;

  if (copyChallansInput) copyChallansInput.value = challanList.join('/');
  if (copyDatesInput) copyDatesInput.value = dateList.join('/');

  openModal("modal-challan-history");
}

function copyChallanHistoryString(inputId, label) {
  const input = document.getElementById(inputId);
  if (!input || !input.value) {
    showToast(`No ${label} to copy!`, "info");
    return;
  }
  navigator.clipboard.writeText(input.value).then(() => {
    showToast(`✓ Copied ${label}: ${input.value}`);
  }).catch(() => {
    input.select();
    document.execCommand("copy");
    showToast(`✓ Copied ${label}!`);
  });
}

window.openChallanHistoryModal = openChallanHistoryModal;
window.copyChallanHistoryString = copyChallanHistoryString;

// -------------------------------------------------------------
// HELPER: Date Presets & Filter Matching for Log Views
// -------------------------------------------------------------
function getLogDatePresetRange(preset) {
  const now = new Date();
  const formatYMD = (d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  if (preset === "today") {
    const t = formatYMD(now);
    return { from: t, to: t };
  } else if (preset === "yesterday") {
    const yest = new Date(now.getTime() - 86400000);
    const y = formatYMD(yest);
    return { from: y, to: y };
  } else if (preset === "this_week") {
    const dayOfWeek = now.getDay();
    const diffToMonday = (dayOfWeek === 0 ? 6 : dayOfWeek - 1);
    const monday = new Date(now.getTime() - diffToMonday * 86400000);
    return { from: formatYMD(monday), to: formatYMD(now) };
  }
  return { from: "", to: "" };
}

function matchesLogDateFilter(itemDateStr, fromDateStr, toDateStr) {
  if (!fromDateStr && !toDateStr) return true;
  if (!itemDateStr || itemDateStr === "-" || itemDateStr === "Today") {
    if (itemDateStr === "Today") {
      itemDateStr = new Date().toISOString().slice(0, 10);
    } else {
      return false;
    }
  }

  const itemTs = (window.db && window.db.parseDateToTimestamp)
    ? window.db.parseDateToTimestamp(itemDateStr)
    : 0;
  if (!itemTs) return false;

  let fromTs = 0;
  let toTs = Infinity;

  if (fromDateStr) {
    fromTs = window.db.parseDateToTimestamp(fromDateStr);
  }

  if (toDateStr) {
    toTs = window.db.parseDateToTimestamp(toDateStr) + 86399999;
  } else if (fromDateStr) {
    // Single date match: match that whole 24-hr day
    toTs = fromTs + 86399999;
  }

  return itemTs >= fromTs && itemTs <= toTs;
}

// -------------------------------------------------------------
// TAB 2: INWARD RECEIVING LOG VIEW (Discrete Challan Lines)
// -------------------------------------------------------------
function initReceivingLogView() {
  const searchInput = document.getElementById("rec-search-input");
  const catFilter = document.getElementById("filter-rec-category");
  const contFilter = document.getElementById("filter-rec-contractor");
  const datePreset = document.getElementById("filter-rec-date-preset");
  const dateFrom = document.getElementById("filter-rec-date-from");
  const dateTo = document.getElementById("filter-rec-date-to");
  const dateClear = document.getElementById("btn-clear-rec-date");
  const dateSep = document.getElementById("filter-rec-date-sep");

  const debouncedRenderRec = debounce(() => renderReceivingLog(), 120);

  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      renderWorkDistributionSearchPreview(e.target.value, "rec-search-dist-preview");
      debouncedRenderRec();
    });
  }
  [catFilter, contFilter].forEach(el => {
    if (el) el.addEventListener("change", () => renderReceivingLog());
  });

  if (datePreset) {
    datePreset.addEventListener("change", (e) => {
      const val = e.target.value;
      const wrap = document.getElementById("rec-date-filter-wrap");
      if (val === "all") {
        if (dateFrom) { dateFrom.value = ""; dateFrom.style.display = "none"; }
        if (dateTo) { dateTo.value = ""; dateTo.style.display = "none"; }
        if (dateSep) dateSep.style.display = "none";
        if (dateClear) dateClear.style.display = "none";
        if (wrap) wrap.classList.remove("has-active-range");
      } else if (val === "custom") {
        if (dateFrom) dateFrom.style.display = "inline-block";
        if (dateTo) dateTo.style.display = "inline-block";
        if (dateSep) dateSep.style.display = "inline";
        if (dateClear) dateClear.style.display = "inline-flex";
        if (wrap) wrap.classList.add("has-active-range");
      } else {
        const range = getLogDatePresetRange(val);
        if (dateFrom) { dateFrom.value = range.from; dateFrom.style.display = "inline-block"; }
        if (dateTo) { dateTo.value = range.to; dateTo.style.display = "inline-block"; }
        if (dateSep) dateSep.style.display = "inline";
        if (dateClear) dateClear.style.display = "inline-flex";
        if (wrap) wrap.classList.add("has-active-range");
      }
      renderReceivingLog();
    });
  }

  [dateFrom, dateTo].forEach(el => {
    if (el) {
      el.addEventListener("change", () => {
        if (datePreset && datePreset.value !== "custom" && datePreset.value !== "all") {
          datePreset.value = "custom";
        }
        const hasDates = Boolean(dateFrom?.value || dateTo?.value);
        if (dateClear) {
          dateClear.style.display = hasDates ? "inline-flex" : "none";
        }
        const wrap = document.getElementById("rec-date-filter-wrap");
        if (wrap) {
          if (hasDates || (datePreset && datePreset.value !== "all")) wrap.classList.add("has-active-range");
          else wrap.classList.remove("has-active-range");
        }
        renderReceivingLog();
      });
    }
  });

  if (dateClear) {
    dateClear.addEventListener("click", () => {
      if (datePreset) datePreset.value = "all";
      if (dateFrom) { dateFrom.value = ""; dateFrom.style.display = "none"; }
      if (dateTo) { dateTo.value = ""; dateTo.style.display = "none"; }
      if (dateSep) dateSep.style.display = "none";
      dateClear.style.display = "none";
      document.getElementById("rec-date-filter-wrap")?.classList.remove("has-active-range");
      renderReceivingLog();
    });
  }

  document.getElementById("btn-open-rec-modal")?.addEventListener("click", () => {
    openMasterEntryModal(null, "receiving");
  });

  document.getElementById("btn-export-rec-csv")?.addEventListener("click", exportReceivingLogToCSV);
}

function renderReceivingLog() {
  const tbody = document.getElementById("tbody-receiving-log");
  const tfoot = document.getElementById("tfoot-receiving-log");
  if (!tbody) return;

  const canEdit = window.db.canUserPerformAction("can_edit");
  const canDelete = window.db.canUserPerformAction("can_delete");

  const searchQuery = (document.getElementById("rec-search-input")?.value || "").trim();
  renderWorkDistributionSearchPreview(searchQuery, "rec-search-dist-preview");
  const selectedCat = document.getElementById("filter-rec-category")?.value || "";
  const selectedCont = document.getElementById("filter-rec-contractor")?.value || "";
  const dateFromVal = document.getElementById("filter-rec-date-from")?.value || "";
  const dateToVal = document.getElementById("filter-rec-date-to")?.value || "";

  let list = window.db.getReceivingLogs();

  // Filter
  list = list.filter(item => {
    const resolvedCont = resolveLogContractor(item);
    const queryPassed = matchesMultiStyleSearch(searchQuery, [
      item.style_code,
      item.category,
      item.challan_rec,
      item.contractor_name,
      resolvedCont,
      item.remarks,
      item.date_receive
    ]);

    const catPassed = !selectedCat || (item.category || "").toLowerCase() === selectedCat.toLowerCase();
    const contPassed = !selectedCont ||
      (item.contractor_name || "").toLowerCase() === selectedCont.toLowerCase() ||
      resolvedCont.toLowerCase() === selectedCont.toLowerCase();
    const datePassed = matchesLogDateFilter(item.date_receive, dateFromVal, dateToVal);

    return queryPassed && catPassed && contPassed && datePassed;
  });

  // Ensure latest / updated entries are first (descending by SR or ID)
  list.sort((a, b) => (parseInt(b.sr_no, 10) || parseInt(b.id, 10) || 0) - (parseInt(a.sr_no, 10) || parseInt(a.id, 10) || 0));

  const totalFilteredCount = list.length;
  const isFilterActive = Boolean(searchQuery || selectedCat || selectedCont || dateFromVal || dateToVal);
  const displayLimit = isFilterActive ? 500 : 50;
  const displayList = list.slice(0, displayLimit);
  updateMultiStyleButtonBadges();

  // Update records count badge in toolbar
  const recBadge = document.getElementById("rec-records-badge");
  if (recBadge) {
    if (isFilterActive) {
      recBadge.textContent = `Filtered: ${displayList.length < totalFilteredCount ? `showing ${displayList.length} of ${totalFilteredCount}` : totalFilteredCount} records`;
    } else if (totalFilteredCount > displayLimit) {
      recBadge.textContent = `Showing latest 50 of ${totalFilteredCount} records (use search for older)`;
    } else {
      recBadge.textContent = `Showing all ${totalFilteredCount} records`;
    }
  }

  // KPIs
  const allLogs = window.db.getReceivingLogs();
  const totalPieces = allLogs.reduce((acc, r) => acc + (parseInt(r.received_qty, 10) || 0), 0);
  const distinctVarieties = new Set(allLogs.map(r => `${r.style_code}:::${r.category}`)).size;

  const elEntries = document.getElementById("rec-kpi-entries");
  if (elEntries) elEntries.textContent = allLogs.length.toLocaleString();
  const elPieces = document.getElementById("rec-kpi-pieces");
  if (elPieces) elPieces.textContent = totalPieces.toLocaleString();
  const elDistinct = document.getElementById("rec-kpi-distinct");
  if (elDistinct) elDistinct.textContent = distinctVarieties.toLocaleString();
  const elBadge = document.getElementById("rec-kpi-count-badge");
  if (elBadge) elBadge.textContent = `${allLogs.length} Challans`;

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="10" style="text-align: center; padding: 2.5rem; color: var(--text-muted);">
          No receiving challan entries found${isFilterActive ? " matching your filter criteria" : ""}. Click <strong>"📥 + New Receiving Entry"</strong> to record incoming goods from cutting.
        </td>
      </tr>
    `;
    if (tfoot) tfoot.innerHTML = "";
    return;
  }

  // Calculate sum across all filtered items
  const sumCut = list.reduce((acc, item) => acc + (parseInt(item.cut_qty, 10) || 0), 0);
  const sumRec = list.reduce((acc, item) => acc + (parseInt(item.received_qty, 10) || 0), 0);

  tbody.innerHTML = displayList.map((item) => {
    const explicitCont = (item.contractor_name || "").trim();
    const distInfo = (!explicitCont || explicitCont === "-")
      ? window.db.getContractorForStyle(item.style_code, item.category)
      : null;
    const displayCont = (explicitCont && explicitCont !== "-")
      ? explicitCont
      : ((distInfo && distInfo.contractor_name) ? distInfo.contractor_name : "-");

    return `
      <tr>
        <td style="text-align: center; font-weight: 700; color: var(--text-muted); font-family: var(--font-mono);">${item.sr_no || item.id}</td>
        <td style="font-size: 0.8rem; color: var(--text-muted);">${escapeHtml(item.date_receive || '-')}</td>
        <td class="cell-challan-rec">${escapeHtml(item.challan_rec || '-')}</td>
        <td><span class="style-code-badge">${escapeHtml(item.style_code)}</span></td>
        <td><span class="badge-tag inline">${escapeHtml(item.category)}</span></td>
        <td>
          <span class="contractor-tag">
            <span class="avatar-dot"></span>
            ${escapeHtml(displayCont)}
          </span>
        </td>
        <td style="text-align: right; font-family: var(--font-mono); font-weight: 600;">${(item.cut_qty || 0).toLocaleString()}</td>
        <td class="cell-rec-qty">${(item.received_qty || 0).toLocaleString()}</td>
        <td style="font-size: 0.8rem; color: var(--text-muted);">${escapeHtml(item.remarks || '-')}</td>
        <td style="text-align: center; white-space: nowrap;">
          ${canEdit ? `<button class="btn btn-secondary btn-sm" style="color: var(--primary); padding: 2px 8px; margin-right: 4px;" onclick="editReceivingLogEntry(${item.id})" title="Edit receiving challan">✏️ Edit</button>` : ''}
          ${canDelete ? `<button class="btn btn-secondary btn-sm" style="color: var(--accent-rose); padding: 2px 7px;" onclick="deleteReceivingLogEntry(${item.id})" title="Delete receiving challan">✕</button>` : ''}
          ${!canEdit && !canDelete ? `<span style="color: var(--text-faint); font-size: 0.75rem;">View Only</span>` : ''}
        </td>
      </tr>
    `;
  }).join("");

  if (tfoot) {
    tfoot.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: right; text-transform: uppercase; letter-spacing: 0.05em; font-size: 0.8rem; padding: 0.85rem 1rem;">Filtered Totals (${displayList.length < totalFilteredCount ? `Showing latest ${displayList.length} of ${totalFilteredCount}` : totalFilteredCount} Challans):</td>
        <td style="text-align: right; font-family: var(--font-mono);">${sumCut.toLocaleString()}</td>
        <td class="cell-rec-qty">${sumRec.toLocaleString()}</td>
        <td colspan="2"></td>
      </tr>
    `;
  }
}

async function deleteReceivingLogEntry(id) {
  if (!window.db.canUserPerformAction("can_delete")) {
    showToast("Permission Denied: You do not have permission to delete receiving challans.", "error");
    return;
  }
  const item = window.db.getReceivingLogs().find(r => Number(r.id) === Number(id));
  const desc = item ? `Challan #${item.challan_rec || item.id} (Style ${item.style_code})` : "this receiving challan";
  if (confirm(`Move ${desc} to Trash?\nMaster inventory balance will update automatically, and you can restore it anytime from the Trash tab.`)) {
    try {
      window.lastUserActionTime = Date.now();
      const trashed = await window.db.deleteReceivingLog(id);
      renderAll();
      pushTrashDeleteHistory(`Delete Receiving (${item ? item.style_code : "#" + id})`, trashed, () => window.db.deleteReceivingLog(id));
      showToast("Receiving challan moved to Trash.", "info", {
        text: "Undo",
        onClick: async () => {
          if (trashed && trashed.id) {
            await window.db.restoreFromTrash(trashed.id);
            renderAll();
            showToast("Receiving challan restored!", "success");
          }
        }
      });
    } catch (err) {
      showToast(`Error deleting receiving challan: ${err.message}`, "error");
    }
  }
}

// -------------------------------------------------------------
// TAB 3: OUTWARD DISPATCH LOG VIEW (Discrete Challan Lines)
// -------------------------------------------------------------
function initDispatchLogView() {
  const searchInput = document.getElementById("dis-search-input");
  const catFilter = document.getElementById("filter-dis-category");
  const contFilter = document.getElementById("filter-dis-contractor");
  const datePreset = document.getElementById("filter-dis-date-preset");
  const dateFrom = document.getElementById("filter-dis-date-from");
  const dateTo = document.getElementById("filter-dis-date-to");
  const dateClear = document.getElementById("btn-clear-dis-date");
  const dateSep = document.getElementById("filter-dis-date-sep");

  const debouncedRenderDis = debounce(() => renderDispatchLog(), 120);

  if (searchInput) {
    searchInput.addEventListener("input", (e) => {
      renderWorkDistributionSearchPreview(e.target.value, "dis-search-dist-preview");
      debouncedRenderDis();
    });
  }
  [catFilter, contFilter].forEach(el => {
    if (el) el.addEventListener("change", () => renderDispatchLog());
  });

  if (datePreset) {
    datePreset.addEventListener("change", (e) => {
      const val = e.target.value;
      const wrap = document.getElementById("dis-date-filter-wrap");
      if (val === "all") {
        if (dateFrom) { dateFrom.value = ""; dateFrom.style.display = "none"; }
        if (dateTo) { dateTo.value = ""; dateTo.style.display = "none"; }
        if (dateSep) dateSep.style.display = "none";
        if (dateClear) dateClear.style.display = "none";
        if (wrap) wrap.classList.remove("has-active-range");
      } else if (val === "custom") {
        if (dateFrom) dateFrom.style.display = "inline-block";
        if (dateTo) dateTo.style.display = "inline-block";
        if (dateSep) dateSep.style.display = "inline";
        if (dateClear) dateClear.style.display = "inline-flex";
        if (wrap) wrap.classList.add("has-active-range");
      } else {
        const range = getLogDatePresetRange(val);
        if (dateFrom) { dateFrom.value = range.from; dateFrom.style.display = "inline-block"; }
        if (dateTo) { dateTo.value = range.to; dateTo.style.display = "inline-block"; }
        if (dateSep) dateSep.style.display = "inline";
        if (dateClear) dateClear.style.display = "inline-flex";
        if (wrap) wrap.classList.add("has-active-range");
      }
      renderDispatchLog();
    });
  }

  [dateFrom, dateTo].forEach(el => {
    if (el) {
      el.addEventListener("change", () => {
        if (datePreset && datePreset.value !== "custom" && datePreset.value !== "all") {
          datePreset.value = "custom";
        }
        const hasDates = Boolean(dateFrom?.value || dateTo?.value);
        if (dateClear) {
          dateClear.style.display = hasDates ? "inline-flex" : "none";
        }
        const wrap = document.getElementById("dis-date-filter-wrap");
        if (wrap) {
          if (hasDates || (datePreset && datePreset.value !== "all")) wrap.classList.add("has-active-range");
          else wrap.classList.remove("has-active-range");
        }
        renderDispatchLog();
      });
    }
  });

  if (dateClear) {
    dateClear.addEventListener("click", () => {
      if (datePreset) datePreset.value = "all";
      if (dateFrom) { dateFrom.value = ""; dateFrom.style.display = "none"; }
      if (dateTo) { dateTo.value = ""; dateTo.style.display = "none"; }
      if (dateSep) dateSep.style.display = "none";
      dateClear.style.display = "none";
      document.getElementById("dis-date-filter-wrap")?.classList.remove("has-active-range");
      renderDispatchLog();
    });
  }

  document.getElementById("btn-open-dis-modal")?.addEventListener("click", () => {
    openMasterEntryModal(null, "dispatch");
  });

  document.getElementById("btn-export-dis-csv")?.addEventListener("click", exportDispatchLogToCSV);
}

function renderDispatchLog() {
  const tbody = document.getElementById("tbody-dispatch-log");
  const tfoot = document.getElementById("tfoot-dispatch-log");
  if (!tbody) return;

  const canEdit = window.db.canUserPerformAction("can_edit");
  const canDelete = window.db.canUserPerformAction("can_delete");

  const searchQuery = (document.getElementById("dis-search-input")?.value || "").trim();
  renderWorkDistributionSearchPreview(searchQuery, "dis-search-dist-preview");
  const selectedCat = document.getElementById("filter-dis-category")?.value || "";
  const selectedCont = document.getElementById("filter-dis-contractor")?.value || "";
  const dateFromVal = document.getElementById("filter-dis-date-from")?.value || "";
  const dateToVal = document.getElementById("filter-dis-date-to")?.value || "";

  let list = window.db.getDispatchLogs();

  // Filter
  list = list.filter(item => {
    const resolvedCont = resolveLogContractor(item);
    const queryPassed = matchesMultiStyleSearch(searchQuery, [
      item.style_code,
      item.category,
      item.challan_dis,
      item.contractor_name,
      resolvedCont,
      item.remarks,
      item.date_dispatch
    ]);

    const catPassed = !selectedCat || (item.category || "").toLowerCase() === selectedCat.toLowerCase();
    const contPassed = !selectedCont ||
      (item.contractor_name || "").toLowerCase() === selectedCont.toLowerCase() ||
      resolvedCont.toLowerCase() === selectedCont.toLowerCase();
    const datePassed = matchesLogDateFilter(item.date_dispatch, dateFromVal, dateToVal);

    return queryPassed && catPassed && contPassed && datePassed;
  });

  // Ensure latest / updated entries are first (descending by SR or ID)
  list.sort((a, b) => (parseInt(b.sr_no, 10) || parseInt(b.id, 10) || 0) - (parseInt(a.sr_no, 10) || parseInt(a.id, 10) || 0));

  const totalFilteredCount = list.length;
  const isFilterActive = Boolean(searchQuery || selectedCat || selectedCont || dateFromVal || dateToVal);
  const displayLimit = isFilterActive ? 500 : 50;
  const displayList = list.slice(0, displayLimit);
  updateMultiStyleButtonBadges();

  // Update records count badge in toolbar
  const disBadge = document.getElementById("dis-records-badge");
  if (disBadge) {
    if (isFilterActive) {
      disBadge.textContent = `Filtered: ${displayList.length < totalFilteredCount ? `showing ${displayList.length} of ${totalFilteredCount}` : totalFilteredCount} records`;
    } else if (totalFilteredCount > displayLimit) {
      disBadge.textContent = `Showing latest 50 of ${totalFilteredCount} records (use search for older)`;
    } else {
      disBadge.textContent = `Showing all ${totalFilteredCount} records`;
    }
  }

  // KPIs
  const allLogs = window.db.getDispatchLogs();
  const totalPieces = allLogs.reduce((acc, d) => acc + (parseInt(d.dispatch_qty, 10) || 0), 0);
  const distinctVarieties = new Set(allLogs.map(d => `${d.style_code}:::${d.category}`)).size;

  const elEntries = document.getElementById("dis-kpi-entries");
  if (elEntries) elEntries.textContent = allLogs.length.toLocaleString();
  const elPieces = document.getElementById("dis-kpi-pieces");
  if (elPieces) elPieces.textContent = totalPieces.toLocaleString();
  const elDistinct = document.getElementById("dis-kpi-distinct");
  if (elDistinct) elDistinct.textContent = distinctVarieties.toLocaleString();
  const elBadge = document.getElementById("dis-kpi-count-badge");
  if (elBadge) elBadge.textContent = `${allLogs.length} Challans`;

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="10" style="text-align: center; padding: 2.5rem; color: var(--text-muted);">
          No dispatch challan entries found${isFilterActive ? " matching your filter criteria" : ""}. Click <strong>"📤 + New Dispatch Entry"</strong> to record finished embroidery dispatches.
        </td>
      </tr>
    `;
    if (tfoot) tfoot.innerHTML = "";
    return;
  }

  const masterList = (window.db && window.db.getMasterInventory) ? window.db.getMasterInventory() : [];
  const sumCut = list.reduce((acc, item) => {
    const mMatch = masterList.find(m =>
      (m.style_code || "").trim().toLowerCase() === (item.style_code || "").trim().toLowerCase() &&
      (m.category || "").trim().toLowerCase() === (item.category || "").trim().toLowerCase()
    );
    const cutQty = (item.cut_qty != null && item.cut_qty !== "") ? Number(item.cut_qty) : (mMatch ? (mMatch.cut_qty || 0) : 0);
    return acc + cutQty;
  }, 0);
  const sumDis = list.reduce((acc, item) => acc + (parseInt(item.dispatch_qty, 10) || 0), 0);

  tbody.innerHTML = displayList.map((item) => {
    const mMatch = masterList.find(m =>
      (m.style_code || "").trim().toLowerCase() === (item.style_code || "").trim().toLowerCase() &&
      (m.category || "").trim().toLowerCase() === (item.category || "").trim().toLowerCase()
    );
    const cutQty = (item.cut_qty != null && item.cut_qty !== "") ? Number(item.cut_qty) : (mMatch ? (mMatch.cut_qty || 0) : 0);

    let remarkBadge = "";
    const rLower = (item.remarks || "").toLowerCase();
    if (rLower.includes("alter")) remarkBadge = `<span class="badge-tag alter">ALTER</span> `;
    else if (rLower.includes("inline")) remarkBadge = `<span class="badge-tag inline">INLINE</span> `;
    else if (rLower.includes("issue") || rLower.includes("m-na")) remarkBadge = `<span class="badge-tag issue">ISSUE</span> `;

    const explicitCont = (item.contractor_name || "").trim();
    const distInfo = (!explicitCont || explicitCont === "-")
      ? window.db.getContractorForStyle(item.style_code, item.category)
      : null;
    const displayCont = (explicitCont && explicitCont !== "-")
      ? explicitCont
      : ((distInfo && distInfo.contractor_name) ? distInfo.contractor_name : "-");

    return `
      <tr>
        <td style="text-align: center; font-weight: 700; color: var(--text-muted); font-family: var(--font-mono);">${item.sr_no || item.id}</td>
        <td style="font-size: 0.8rem; color: var(--text-muted);">${escapeHtml(item.date_dispatch || '-')}</td>
        <td class="cell-challan-dis">${escapeHtml(item.challan_dis || '-')}</td>
        <td><span class="style-code-badge">${escapeHtml(item.style_code)}</span></td>
        <td><span class="badge-tag inline">${escapeHtml(item.category)}</span></td>
        <td>
          <span class="contractor-tag">
            <span class="avatar-dot"></span>
            ${escapeHtml(displayCont)}
          </span>
        </td>
        <td style="text-align: right; font-family: var(--font-mono); font-weight: 600;">${cutQty > 0 ? cutQty.toLocaleString() : '-'}</td>
        <td class="cell-dis-qty">${(item.dispatch_qty || 0).toLocaleString()}</td>
        <td style="font-size: 0.8rem;">${remarkBadge}${escapeHtml(item.remarks || '-')}</td>
        <td style="text-align: center; white-space: nowrap;">
          ${canEdit ? `<button class="btn btn-secondary btn-sm" style="color: var(--primary); padding: 2px 8px; margin-right: 4px;" onclick="editDispatchLogEntry(${item.id})" title="Edit dispatch challan">✏️ Edit</button>` : ''}
          ${canDelete ? `<button class="btn btn-secondary btn-sm" style="color: var(--accent-rose); padding: 2px 7px;" onclick="deleteDispatchLogEntry(${item.id})" title="Delete dispatch challan">✕</button>` : ''}
          ${!canEdit && !canDelete ? `<span style="color: var(--text-faint); font-size: 0.75rem;">View Only</span>` : ''}
        </td>
      </tr>
    `;
  }).join("");

  if (tfoot) {
    tfoot.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: right; text-transform: uppercase; letter-spacing: 0.05em; font-size: 0.8rem; padding: 0.85rem 1rem;">Filtered Totals (${displayList.length < totalFilteredCount ? `Showing latest ${displayList.length} of ${totalFilteredCount}` : totalFilteredCount} Challans):</td>
        <td style="text-align: right; font-family: var(--font-mono); font-weight: 800; font-size: 0.9rem;">${sumCut.toLocaleString()}</td>
        <td class="cell-dis-qty">${sumDis.toLocaleString()}</td>
        <td colspan="2"></td>
      </tr>
    `;
  }
}

async function deleteDispatchLogEntry(id) {
  if (!window.db.canUserPerformAction("can_delete")) {
    showToast("Permission Denied: You do not have permission to delete dispatch challans.", "error");
    return;
  }
  const item = window.db.getDispatchLogs().find(d => Number(d.id) === Number(id));
  const desc = item ? `Challan #${item.challan_dis || item.id} (Style ${item.style_code})` : "this dispatch challan";
  if (confirm(`Move ${desc} to Trash?\nMaster inventory balance will update automatically, and you can restore it anytime from the Trash tab.`)) {
    try {
      window.lastUserActionTime = Date.now();
      const trashed = await window.db.deleteDispatchLog(id);
      renderAll();
      pushTrashDeleteHistory(`Delete Dispatch (${item ? item.style_code : "#" + id})`, trashed, () => window.db.deleteDispatchLog(id));
      showToast("Dispatch challan moved to Trash.", "info", {
        text: "Undo",
        onClick: async () => {
          if (trashed && trashed.id) {
            await window.db.restoreFromTrash(trashed.id);
            renderAll();
            showToast("Dispatch challan restored!", "success");
          }
        }
      });
    } catch (err) {
      showToast(`Error deleting dispatch challan: ${err.message}`, "error");
    }
  }
}

// -------------------------------------------------------------
// TAB 3B: DESIGNER PCS / SAMPLES & STOCK TRANSFER VIEW
// -------------------------------------------------------------
function initDesignerSamplesView() {
  const searchInput = document.getElementById("ds-search-input");
  const itemFilter = document.getElementById("filter-ds-item");
  const statusFilter = document.getElementById("filter-ds-status");
  const datePreset = document.getElementById("filter-ds-date-preset");
  const dateFrom = document.getElementById("filter-ds-date-from");
  const dateTo = document.getElementById("filter-ds-date-to");
  const dateClear = document.getElementById("btn-clear-ds-date");
  const dateSep = document.getElementById("filter-ds-date-sep");

  const debouncedRenderDs = debounce(() => renderDesignerSamples(), 120);

  if (searchInput) {
    searchInput.addEventListener("input", () => debouncedRenderDs());
  }
  [itemFilter, statusFilter].forEach(el => {
    if (el) el.addEventListener("change", () => renderDesignerSamples());
  });

  if (datePreset) {
    datePreset.addEventListener("change", (e) => {
      const val = e.target.value;
      const wrap = document.getElementById("ds-date-filter-wrap");
      if (val === "all") {
        if (dateFrom) { dateFrom.value = ""; dateFrom.style.display = "none"; }
        if (dateTo) { dateTo.value = ""; dateTo.style.display = "none"; }
        if (dateSep) dateSep.style.display = "none";
        if (dateClear) dateClear.style.display = "none";
        if (wrap) wrap.classList.remove("has-active-range");
      } else if (val === "custom") {
        if (dateFrom) dateFrom.style.display = "inline-block";
        if (dateTo) dateTo.style.display = "inline-block";
        if (dateSep) dateSep.style.display = "inline";
        if (dateClear) dateClear.style.display = "inline-flex";
        if (wrap) wrap.classList.add("has-active-range");
      } else {
        const range = getLogDatePresetRange(val);
        if (dateFrom) { dateFrom.value = range.from; dateFrom.style.display = "inline-block"; }
        if (dateTo) { dateTo.value = range.to; dateTo.style.display = "inline-block"; }
        if (dateSep) dateSep.style.display = "inline";
        if (dateClear) dateClear.style.display = "inline-flex";
        if (wrap) wrap.classList.add("has-active-range");
      }
      renderDesignerSamples();
    });
  }

  [dateFrom, dateTo].forEach(el => {
    if (el) {
      el.addEventListener("change", () => {
        if (datePreset && datePreset.value !== "custom" && datePreset.value !== "all") {
          datePreset.value = "custom";
        }
        const hasDates = Boolean(dateFrom?.value || dateTo?.value);
        if (dateClear) dateClear.style.display = hasDates ? "inline-flex" : "none";
        const wrap = document.getElementById("ds-date-filter-wrap");
        if (wrap) {
          if (hasDates || (datePreset && datePreset.value !== "all")) wrap.classList.add("has-active-range");
          else wrap.classList.remove("has-active-range");
        }
        renderDesignerSamples();
      });
    }
  });

  if (dateClear) {
    dateClear.addEventListener("click", () => {
      if (datePreset) datePreset.value = "all";
      if (dateFrom) { dateFrom.value = ""; dateFrom.style.display = "none"; }
      if (dateTo) { dateTo.value = ""; dateTo.style.display = "none"; }
      if (dateSep) dateSep.style.display = "none";
      dateClear.style.display = "none";
      document.getElementById("ds-date-filter-wrap")?.classList.remove("has-active-range");
      renderDesignerSamples();
    });
  }

  document.getElementById("btn-open-ds-modal")?.addEventListener("click", () => {
    openDesignerSampleModal(null);
  });

  document.getElementById("btn-export-ds-csv")?.addEventListener("click", exportDesignerSamplesToCSV);
}

function getFilteredDesignerSamples(searchOverride = undefined) {
  const searchQuery = searchOverride !== undefined
    ? String(searchOverride || "").trim()
    : (document.getElementById("ds-search-input")?.value || "").trim();
  const selectedItem = document.getElementById("filter-ds-item")?.value || "";
  const selectedStatus = document.getElementById("filter-ds-status")?.value || "";
  const dateFromVal = document.getElementById("filter-ds-date-from")?.value || "";
  const dateToVal = document.getElementById("filter-ds-date-to")?.value || "";
  const isFilterActive = Boolean(searchQuery || selectedItem || selectedStatus || dateFromVal || dateToVal);

  let list = window.db.getDesignerSamples();
  list = list.filter(item => {
    const queryPassed = matchesMultiStyleSearch(searchQuery, [
      item.style_code,
      item.item_type,
      item.challan_no,
      item.remarks,
      item.entry_date
    ]);

    const itemPassed = !selectedItem || (item.item_type || "").toLowerCase() === selectedItem.toLowerCase();
    const statusPassed = !selectedStatus || (selectedStatus === "moved" ? Boolean(item.moved_to_stock) : !Boolean(item.moved_to_stock));
    const datePassed = matchesLogDateFilter(item.entry_date, dateFromVal, dateToVal);

    return queryPassed && itemPassed && statusPassed && datePassed;
  });

  list.sort((a, b) => (parseInt(b.sr_no, 10) || parseInt(b.id, 10) || 0) - (parseInt(a.sr_no, 10) || parseInt(a.id, 10) || 0));
  return { list, isFilterActive };
}

function renderDesignerSamples() {
  const tbody = document.getElementById("tbody-designer-samples");
  const tfoot = document.getElementById("tfoot-designer-samples");
  if (!tbody) return;

  const canEdit = window.db.canUserPerformAction("can_edit");
  const canDelete = window.db.canUserPerformAction("can_delete");

  const { list, isFilterActive } = getFilteredDesignerSamples();
  const totalFilteredCount = list.length;
  const displayLimit = isFilterActive ? 500 : 100;
  const displayList = list.slice(0, displayLimit);
  updateMultiStyleButtonBadges();

  const badgeEl = document.getElementById("ds-records-badge");
  if (badgeEl) {
    if (isFilterActive) {
      badgeEl.textContent = `Filtered: ${displayList.length < totalFilteredCount ? `showing ${displayList.length} of ${totalFilteredCount}` : totalFilteredCount} records`;
    } else if (totalFilteredCount > displayLimit) {
      badgeEl.textContent = `Showing latest ${displayLimit} of ${totalFilteredCount} records`;
    } else {
      badgeEl.textContent = `Showing all ${totalFilteredCount} records`;
    }
  }

  // Update KPI Cards across all records
  const allEntries = window.db.getDesignerSamples();
  const totalQty = allEntries.reduce((acc, r) => acc + (parseInt(r.qty, 10) || 0), 0);
  const movedQty = allEntries.filter(r => Boolean(r.moved_to_stock)).reduce((acc, r) => acc + (parseInt(r.qty, 10) || 0), 0);
  const pendingQty = totalQty - movedQty;

  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setTxt("ds-kpi-entries", allEntries.length.toLocaleString());
  setTxt("ds-kpi-pieces", totalQty.toLocaleString());
  setTxt("ds-kpi-moved", movedQty.toLocaleString());
  setTxt("ds-kpi-pending", pendingQty.toLocaleString());
  setTxt("ds-kpi-count-badge", `${allEntries.length} Entries`);

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="9" style="text-align: center; padding: 2.5rem; color: var(--text-muted);">
          No designer sample entries found${isFilterActive ? " matching your filter criteria" : ""}. Click <strong>"🎨 + New Designer Entry"</strong> to record designer pcs &amp; track stock transfers.
        </td>
      </tr>
    `;
    if (tfoot) tfoot.innerHTML = "";
    return;
  }

  const sumQty = list.reduce((acc, item) => acc + (parseInt(item.qty, 10) || 0), 0);
  const sumMoved = list.filter(i => i.moved_to_stock).reduce((acc, i) => acc + (parseInt(i.qty, 10) || 0), 0);
  const sumPending = sumQty - sumMoved;

  tbody.innerHTML = displayList.map((item) => {
    const moved = Boolean(item.moved_to_stock);
    const statusBadgeHtml = moved
      ? `<button type="button" class="badge-tag inline" ${canEdit ? `onclick="toggleDesignerSampleStockAction(${item.id})"` : 'disabled'} title="${canEdit ? 'Click to mark as Pending' : 'Moved to Stock'}" style="background: rgba(16, 185, 129, 0.16); color: #10b981; border: 1px solid rgba(16, 185, 129, 0.4); cursor: ${canEdit ? 'pointer' : 'default'}; font-weight: 700; padding: 4px 10px;">✅ Moved to Stock${item.moved_date ? ` (${escapeHtml(item.moved_date)})` : ''}</button>`
      : `<button type="button" class="badge-tag alter" ${canEdit ? `onclick="toggleDesignerSampleStockAction(${item.id})"` : 'disabled'} title="${canEdit ? 'Click to mark as Moved to Stock' : 'Pending move to Stock'}" style="background: rgba(245, 158, 11, 0.16); color: #f59e0b; border: 1px solid rgba(245, 158, 11, 0.45); cursor: ${canEdit ? 'pointer' : 'default'}; font-weight: 700; padding: 4px 10px;">⏳ Pending Move</button>`;

    const itemCat = (item.item_type || "Shirt").trim();
    const itemColor = itemCat.toLowerCase() === "dupatta"
      ? "background: rgba(168, 85, 247, 0.14); color: #c084fc;"
      : (itemCat.toLowerCase() === "trouser"
        ? "background: rgba(14, 165, 233, 0.14); color: #38bdf8;"
        : "background: rgba(16, 185, 129, 0.14); color: #34d399;");

    return `
      <tr>
        <td style="text-align: center; font-weight: 700; color: var(--text-muted); font-family: var(--font-mono);">${item.sr_no || item.id}</td>
        <td style="font-size: 0.8rem; color: var(--text-muted); white-space: nowrap;">${escapeHtml(item.entry_date || '-')}</td>
        <td class="cell-challan-rec" style="font-family: var(--font-mono); font-weight: 600;">${escapeHtml(item.challan_no || '-')}</td>
        <td><span class="style-code-badge">${escapeHtml(item.style_code)}</span></td>
        <td><span class="badge-tag inline" style="${itemColor}">${escapeHtml(itemCat)}</span></td>
        <td class="cell-rec-qty" style="text-align: right; font-family: var(--font-mono); font-weight: 800;">${(parseInt(item.qty, 10) || 1).toLocaleString()}</td>
        <td style="text-align: center;">${statusBadgeHtml}</td>
        <td style="font-size: 0.8rem; color: var(--text-muted);">${escapeHtml(item.remarks || 'Designer Sample')}</td>
        <td style="text-align: center; white-space: nowrap;">
          ${canEdit ? `<button class="btn btn-secondary btn-sm" style="color: var(--primary); padding: 2px 8px; margin-right: 4px;" onclick="openDesignerSampleModal(${item.id})" title="Edit designer entry">✏️ Edit</button>` : ''}
          ${canDelete ? `<button class="btn btn-secondary btn-sm" style="color: var(--accent-rose); padding: 2px 7px;" onclick="deleteDesignerSampleAction(${item.id})" title="Delete designer entry">✕</button>` : ''}
          ${!canEdit && !canDelete ? `<span style="color: var(--text-faint); font-size: 0.75rem;">View Only</span>` : ''}
        </td>
      </tr>
    `;
  }).join("");

  if (tfoot) {
    tfoot.innerHTML = `
      <tr>
        <td colspan="5" style="text-align: right; text-transform: uppercase; letter-spacing: 0.05em; font-size: 0.8rem; padding: 0.85rem 1rem;">
          Filtered Totals (${displayList.length < totalFilteredCount ? `Showing latest ${displayList.length} of ${totalFilteredCount}` : totalFilteredCount} Entries):
        </td>
        <td class="cell-rec-qty" style="text-align: right; font-family: var(--font-mono); font-weight: 800;">${sumQty.toLocaleString()}</td>
        <td style="text-align: center; font-size: 0.75rem;">
          <span style="color: #10b981;">Moved: ${sumMoved}</span> • <span style="color: #f59e0b;">Pending: ${sumPending}</span>
        </td>
        <td colspan="2"></td>
      </tr>
    `;
  }
}

function showDesignerModalAlert(msg, type = "error") {
  const box = document.getElementById("ds-modal-alert");
  if (!box) return;
  box.style.display = "block";
  if (type === "error") {
    box.style.background = "rgba(244, 63, 94, 0.15)";
    box.style.border = "1px solid #f43f5e";
    box.style.color = "#fda4af";
  } else {
    box.style.background = "rgba(16, 185, 129, 0.15)";
    box.style.border = "1px solid #10b981";
    box.style.color = "#34d399";
  }
  box.textContent = msg;
}

function openDesignerSampleModal(id = null) {
  const permAction = id ? "can_edit" : "can_create";
  if (!window.db.canUserPerformAction(permAction)) {
    showToast(`Permission Denied: You do not have permission to ${id ? "edit" : "create"} designer entries.`, "error");
    return;
  }

  const alertBox = document.getElementById("ds-modal-alert");
  if (alertBox) alertBox.style.display = "none";
  const badge = document.getElementById("ds-modal-saved-badge");
  if (badge) badge.style.display = "none";

  const idInput = document.getElementById("ds-entry-id");
  const dateInput = document.getElementById("ds-entry-date");
  const challanInput = document.getElementById("ds-entry-challan");
  const styleInput = document.getElementById("ds-entry-style");
  const itemSelect = document.getElementById("ds-entry-item");
  const qtyInput = document.getElementById("ds-entry-qty");
  const movedSelect = document.getElementById("ds-entry-moved");
  const remarksInput = document.getElementById("ds-entry-remarks");
  const titleEl = document.getElementById("modal-ds-title");
  const saveNextBtn = document.getElementById("btn-ds-save-next");

  const todayStr = new Date().toISOString().split("T")[0];

  if (id) {
    const item = window.db.getDesignerSamples().find(d => Number(d.id) === Number(id));
    if (!item) return;
    if (titleEl) titleEl.textContent = `✏️ Edit Designer Pcs Entry (#${item.sr_no || item.id})`;
    if (idInput) idInput.value = item.id;
    if (dateInput) dateInput.value = item.entry_date || todayStr;
    if (challanInput) challanInput.value = item.challan_no || "";
    if (styleInput) styleInput.value = (item.style_code || "").toUpperCase();
    if (itemSelect) itemSelect.value = item.item_type || "Shirt";
    if (qtyInput) qtyInput.value = parseInt(item.qty, 10) || 1;
    if (movedSelect) movedSelect.value = item.moved_to_stock ? "true" : "false";
    if (remarksInput) remarksInput.value = item.remarks || "Designer Sample";
    if (saveNextBtn) {
      saveNextBtn.style.display = "inline-flex";
      saveNextBtn.textContent = "✓ Update Entry";
    }
  } else {
    if (titleEl) titleEl.textContent = "🎨 New Designer Pcs & Stock Transfer Entry";
    if (idInput) idInput.value = "";
    if (dateInput) dateInput.value = todayStr;
    if (challanInput) challanInput.value = "";
    if (styleInput) styleInput.value = "";
    if (itemSelect) itemSelect.value = "Shirt";
    if (qtyInput) qtyInput.value = 1;
    if (movedSelect) movedSelect.value = "true";
    if (remarksInput) remarksInput.value = "Designer Sample";
    if (saveNextBtn) {
      saveNextBtn.style.display = "inline-flex";
      saveNextBtn.textContent = "✓ Save & Add Next";
    }
  }

  openModal("modal-designer-sample");
  setTimeout(() => {
    if (styleInput) {
      styleInput.focus();
      styleInput.select();
    }
  }, 80);
}
window.openDesignerSampleModal = openDesignerSampleModal;

async function handleSaveDesignerSample(keepOpenForNext = false) {
  const idVal = (document.getElementById("ds-entry-id")?.value || "").trim();
  const entryDate = (document.getElementById("ds-entry-date")?.value || "").trim();
  const challanNo = (document.getElementById("ds-entry-challan")?.value || "").trim().toUpperCase();
  const styleCode = (document.getElementById("ds-entry-style")?.value || "").trim().toUpperCase();
  const itemType = (document.getElementById("ds-entry-item")?.value || "Shirt").trim();
  const qty = parseInt(document.getElementById("ds-entry-qty")?.value || "1", 10) || 1;
  const movedToStock = document.getElementById("ds-entry-moved")?.value === "true";
  const remarks = (document.getElementById("ds-entry-remarks")?.value || "").trim() || "Designer Sample";

  if (!entryDate) {
    showDesignerModalAlert("Please select a valid Date.");
    return;
  }
  if (!styleCode) {
    showDesignerModalAlert("Please enter Style Number (e.g. JLS-26-1008).");
    document.getElementById("ds-entry-style")?.focus();
    return;
  }

  const closeBtn = document.getElementById("btn-ds-save-close");
  const nextBtn = document.getElementById("btn-ds-save-next");
  if (closeBtn) closeBtn.disabled = true;
  if (nextBtn) nextBtn.disabled = true;

  try {
    window.lastUserActionTime = Date.now();
    const payload = {
      entry_date: entryDate,
      challan_no: challanNo,
      style_code: styleCode,
      item_type: itemType,
      qty: qty,
      moved_to_stock: movedToStock,
      remarks: remarks
    };

    if (idVal) {
      const beforeRec = window.db.getDesignerSamples().find(d => Number(d.id) === Number(idVal));
      const beforeSnap = beforeRec ? JSON.parse(JSON.stringify(beforeRec)) : null;
      const updatedRec = await window.db.updateDesignerSample(Number(idVal), payload);
      const afterSnap = updatedRec ? JSON.parse(JSON.stringify(updatedRec)) : JSON.parse(JSON.stringify(payload));
      if (beforeSnap) {
        window.undoRedoManager?.record({
          label: `Edit Designer (${styleCode})`,
          undo: async () => { await window.db.updateDesignerSample(Number(idVal), beforeSnap); },
          redo: async () => { await window.db.updateDesignerSample(Number(idVal), afterSnap); }
        });
      }
      showToast(`✓ Updated Designer Entry (${styleCode} - ${itemType})`, "success");
    } else {
      const savedRec = await window.db.addDesignerSample(payload);
      pushAddRecordHistory(`Add Designer (${styleCode})`, "designer_sample", savedRec);
      showToast(`✓ Saved Designer Entry (${styleCode} - ${itemType})`, "success");
    }

    renderAll();

    if (keepOpenForNext && !idVal) {
      const styleInp = document.getElementById("ds-entry-style");
      const qtyInp = document.getElementById("ds-entry-qty");
      if (styleInp) {
        styleInp.value = "";
        styleInp.focus();
      }
      if (qtyInp) qtyInp.value = 1;
      const alertBox = document.getElementById("ds-modal-alert");
      if (alertBox) alertBox.style.display = "none";
      const badge = document.getElementById("ds-modal-saved-badge");
      if (badge) {
        badge.style.display = "inline-flex";
        badge.className = "badge-tag inline";
        badge.textContent = `✓ Saved: ${styleCode} (${itemType})`;
      }
    } else {
      closeModal("modal-designer-sample");
    }
  } catch (err) {
    showDesignerModalAlert(`Error saving entry: ${err.message}`);
  } finally {
    if (closeBtn) closeBtn.disabled = false;
    if (nextBtn) nextBtn.disabled = false;
  }
}

function initDesignerSampleModal() {
  const form = document.getElementById("form-designer-sample");

  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const idVal = (document.getElementById("ds-entry-id")?.value || "").trim();
      await handleSaveDesignerSample(!idVal);
    });
  }
}

async function toggleDesignerSampleStockAction(id) {
  if (!window.db.canUserPerformAction("can_edit")) {
    showToast("Permission Denied: You do not have permission to update stock status.", "error");
    return;
  }
  try {
    window.lastUserActionTime = Date.now();
    const beforeRec = window.db.getDesignerSamples().find(d => Number(d.id) === Number(id));
    const prevMoved = beforeRec ? Boolean(beforeRec.moved_to_stock) : false;
    const prevDate = beforeRec ? (beforeRec.moved_date || "") : "";
    const updated = await window.db.toggleDesignerSampleStockStatus(id);
    window.undoRedoManager?.record({
      label: `Designer Stock (${updated.style_code})`,
      undo: async () => {
        await window.db.updateDesignerSample(Number(id), { moved_to_stock: prevMoved, moved_date: prevDate });
      },
      redo: async () => {
        await window.db.updateDesignerSample(Number(id), { moved_to_stock: Boolean(updated.moved_to_stock), moved_date: updated.moved_date || "" });
      }
    });
    renderDesignerSamples();
    showToast(
      updated.moved_to_stock
        ? `✅ Marked "${updated.style_code} (${updated.item_type})" as Moved to Stock`
        : `⏳ Marked "${updated.style_code} (${updated.item_type})" as Pending Move`,
      updated.moved_to_stock ? "success" : "info"
    );
  } catch (err) {
    showToast(`Error updating stock status: ${err.message}`, "error");
  }
}
window.toggleDesignerSampleStockAction = toggleDesignerSampleStockAction;

async function deleteDesignerSampleAction(id) {
  if (!window.db.canUserPerformAction("can_delete")) {
    showToast("Permission Denied: You do not have permission to delete designer entries.", "error");
    return;
  }
  const item = window.db.getDesignerSamples().find(d => Number(d.id) === Number(id));
  const desc = item ? `Style ${item.style_code} [${item.item_type}]` : "this designer entry";
  if (confirm(`Move ${desc} to Trash?\nYou can restore it anytime from the Trash tab.`)) {
    try {
      window.lastUserActionTime = Date.now();
      const trashed = await window.db.deleteDesignerSample(id);
      renderAll();
      pushTrashDeleteHistory(`Delete Designer (${item ? item.style_code : "#" + id})`, trashed, () => window.db.deleteDesignerSample(id));
      showToast("Designer entry moved to Trash.", "info", {
        text: "Undo",
        onClick: async () => {
          if (trashed && trashed.id) {
            await window.db.restoreFromTrash(trashed.id);
            renderAll();
            showToast("Designer entry restored!", "success");
          }
        }
      });
    } catch (err) {
      showToast(`Error deleting designer entry: ${err.message}`, "error");
    }
  }
}
window.deleteDesignerSampleAction = deleteDesignerSampleAction;

function exportDesignerSamplesToCSV() {
  const { list, isFilterActive } = getFilteredDesignerSamples();
  if (list.length === 0) {
    showToast("No designer sample entries to export", "info");
    return;
  }
  const headers = ["SR", "DATE", "CHALLAN / S.N#", "STYLE NUMBER", "ITEM", "QTY", "STOCK STATUS", "MOVED DATE", "REMARKS"];
  const rows = list.map(item => [
    item.sr_no || item.id,
    `"${item.entry_date || ''}"`,
    `"${item.challan_no || ''}"`,
    `"${item.style_code || ''}"`,
    `"${item.item_type || 'Shirt'}"`,
    parseInt(item.qty, 10) || 1,
    item.moved_to_stock ? `"Moved to Stock"` : `"Pending"`,
    `"${item.moved_date || ''}"`,
    `"${(item.remarks || '').replace(/"/g, '""')}"`
  ]);
  const fileName = isFilterActive ? "Designer_Samples_Stock_Filtered.csv" : "Designer_Samples_Stock.csv";
  downloadCSV(fileName, [headers, ...rows]);
  showToast(`Exported ${rows.length} designer entries to CSV`, "success");
}

// -------------------------------------------------------------
// TAB: PENDING STYLES & ZERO-CHALLAN TRACKER
// Shows:
// 1) Distributed styles with 0 receiving entry yet
// 2) Received styles with 0 pcs stock dispatch challan yet
// 3) Manually added pending styles
// -------------------------------------------------------------
function initPendingStylesView() {
  const searchInput = document.getElementById("ps-search-input");
  const stageFilter = document.getElementById("filter-ps-stage");
  const catFilter = document.getElementById("filter-ps-category");
  const contFilter = document.getElementById("filter-ps-contractor");
  const resetBtn = document.getElementById("btn-clear-ps-filters");

  const debouncedRenderPs = debounce(() => renderPendingStylesView(), 120);

  if (searchInput) {
    searchInput.addEventListener("input", () => debouncedRenderPs());
  }
  [stageFilter, catFilter, contFilter].forEach(el => {
    if (el) el.addEventListener("change", () => renderPendingStylesView());
  });

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      if (searchInput) searchInput.value = "";
      if (stageFilter) stageFilter.value = "active";
      if (catFilter) catFilter.value = "";
      if (contFilter) contFilter.value = "";
      renderPendingStylesView();
    });
  }

  document.getElementById("btn-open-ps-modal")?.addEventListener("click", () => {
    openPendingStyleModal(null);
  });

  document.getElementById("btn-print-pending-styles")?.addEventListener("click", () => {
    openPrintStudio("pending_styles");
  });

  document.getElementById("btn-export-ps-csv")?.addEventListener("click", exportPendingStylesToCSV);
}

function populatePendingContractorFilter(pipelineRows = []) {
  const select = document.getElementById("filter-ps-contractor");
  if (!select) return;
  const curVal = select.value;
  const reg = (window.db && window.db.getContractors) ? window.db.getContractors().map(c => c.name).filter(Boolean) : [];
  const rowConts = pipelineRows.map(r => r.contractor_name).filter(c => c && c !== "-" && c.toLowerCase() !== "unassigned");
  const unique = [...new Set([...reg, ...rowConts].map(n => toProperCase(n.trim())))].filter(Boolean).sort();
  select.innerHTML = `<option value="">All Contractors</option>` +
    unique.map(name => `<option value="${escapeHtml(name)}">${escapeHtml(name)}</option>`).join("");
  if (curVal && unique.some(n => n.toLowerCase() === curVal.toLowerCase())) {
    const match = unique.find(n => n.toLowerCase() === curVal.toLowerCase());
    select.value = match || curVal;
  } else {
    select.value = "";
  }
}

function getFilteredPendingStyles(searchOverride = undefined) {
  const searchQuery = searchOverride !== undefined
    ? String(searchOverride || "").trim()
    : (document.getElementById("ps-search-input")?.value || "").trim();
  const stageVal = document.getElementById("filter-ps-stage")?.value || "active";
  const catVal = (document.getElementById("filter-ps-category")?.value || "").toLowerCase().trim();
  const contVal = (document.getElementById("filter-ps-contractor")?.value || "").toLowerCase().trim();
  const isFilterActive = Boolean(searchQuery || (stageVal && stageVal !== "active") || catVal || contVal);

  const allRows = (window.db && typeof window.db.getPendingStylesPipeline === "function")
    ? window.db.getPendingStylesPipeline()
    : [];

  const filtered = allRows.filter(item => {
    if (stageVal === "active") {
      if (item.stage === "resolved" || item.is_resolved) return false;
    } else if (stageVal === "not_received") {
      if (item.stage !== "not_received") return false;
    } else if (stageVal === "no_challan") {
      if (item.stage !== "no_challan") return false;
    } else if (stageVal === "manual_only") {
      if (!item.is_manual || item.is_resolved) return false;
    } else if (stageVal === "resolved") {
      if (!item.is_resolved && item.stage !== "resolved") return false;
    }

    const qMatch = matchesMultiStyleSearch(searchQuery, [
      item.style_code,
      item.category,
      item.contractor_name,
      item.floor,
      item.ref_date,
      item.challan_rec,
      item.remarks
    ]);

    const catMatch = !catVal || (item.category || "").toLowerCase() === catVal;
    const contMatch = !contVal || (item.contractor_name || "").toLowerCase().includes(contVal);

    return qMatch && catMatch && contMatch;
  });

  if (typeof updateMultiStyleButtonBadges === "function" && searchOverride === undefined) {
    updateMultiStyleButtonBadges();
  }
  return { list: filtered, allRows, isFilterActive };
}

function getPendingStageBadgeHtml(item) {
  let mainBadge = "";
  if (item.stage === "not_received") {
    mainBadge = `<span class="badge-tag ps-stage-not-received">🔴 Not Received Yet</span>`;
  } else if (item.stage === "no_challan") {
    mainBadge = `<span class="badge-tag ps-stage-no-challan">📦 0 Stock Challan</span>`;
  } else if (item.stage === "dispatched_ready") {
    mainBadge = `<span class="badge-tag ps-stage-dispatched">✅ Challan Sent (${(item.dispatch_qty || 0).toLocaleString()})</span>`;
  } else if (item.stage === "resolved") {
    mainBadge = `<span class="badge-tag ps-stage-resolved">✓ Resolved</span>`;
  } else {
    mainBadge = `<span class="badge-tag ps-stage-manual-hold">⏳ Pending Follow-up</span>`;
  }

  const manualChip = item.is_manual
    ? `<span class="badge-tag ps-source-manual" title="Manually added in Pending Styles">✍️ Manual</span>`
    : "";

  return `<div style="display: flex; align-items: center; gap: 4px; flex-wrap: wrap;">${mainBadge}${manualChip}</div>`;
}

function renderPendingStylesView() {
  const tbody = document.getElementById("tbody-pending-styles");
  const tfoot = document.getElementById("tfoot-pending-styles");
  if (!tbody) return;

  const canCreate = window.db.canUserPerformAction("can_create");
  const canEdit = window.db.canUserPerformAction("can_edit");
  const canDelete = window.db.canUserPerformAction("can_delete");
  const canEditRemarks = window.db.canUserAccessTab("pending_styles");
  const canAddPendingManual = canEditRemarks;

  const { list, allRows, isFilterActive } = getFilteredPendingStyles();
  populatePendingContractorFilter(allRows);

  const activeItems = allRows.filter(r => !r.is_resolved && r.stage !== "resolved");
  const notRecItems = activeItems.filter(r => r.stage === "not_received");
  const noChallanItems = activeItems.filter(r => r.stage === "no_challan");
  const manualItems = activeItems.filter(r => r.is_manual);

  const notRecPcs = notRecItems.reduce((s, r) => s + (Number(r.expected_qty) || 0), 0);
  const noChallanPcs = noChallanItems.reduce((s, r) => s + (Number(r.received_qty) || 0), 0);
  const manualPcs = manualItems.reduce((s, r) => s + (Number(r.manual_qty || r.expected_qty) || 0), 0);

  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setTxt("ps-kpi-total", activeItems.length.toLocaleString());
  setTxt("ps-kpi-not-received", notRecItems.length.toLocaleString());
  setTxt("ps-kpi-not-received-pcs", `${notRecPcs.toLocaleString()} pcs awaiting receiving`);
  setTxt("ps-kpi-no-challan", noChallanItems.length.toLocaleString());
  setTxt("ps-kpi-no-challan-pcs", `${noChallanPcs.toLocaleString()} pcs received (0 dispatched)`);
  setTxt("ps-kpi-manual", manualItems.length.toLocaleString());
  setTxt("ps-kpi-manual-pcs", `${manualPcs.toLocaleString()} pcs manually tracked`);
  setTxt("ps-kpi-count-badge", `${activeItems.length} Pending`);

  const badgeEl = document.getElementById("ps-records-badge");
  if (badgeEl) {
    badgeEl.textContent = isFilterActive
      ? `Filtered: ${list.length} of ${allRows.length} styles`
      : `Showing all ${list.length} records`;
  }

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="11" style="text-align: center; padding: 2.75rem 1.25rem; color: var(--text-muted);">
          <div style="font-size: 2rem; margin-bottom: 0.45rem;">✅</div>
          <div style="font-weight: 700; font-size: 1rem; color: var(--text-main); margin-bottom: 0.25rem;">
            ${isFilterActive ? "No matching pending styles found" : "Sab distributed & received styles ka stock challan ho chuka hai!"}
          </div>
          <p style="font-size: 0.82rem; margin-bottom: 1rem;">
            ${isFilterActive ? "Try adjusting your search or filter selections." : "Koi bhi distributed style receiving ke bagair ya 0 stock challan ke sath pending nahi hai. Aap '+ Add Manual Style' se manual style bhi add kar sakte hain."}
          </p>
          ${canAddPendingManual ? `<button type="button" class="btn btn-primary btn-sm" onclick="openPendingStyleModal(null)">⏳ + Add Manual Style</button>` : ""}
        </td>
      </tr>
    `;
    if (tfoot) tfoot.innerHTML = "";
    return;
  }

  let sumExpected = 0;
  let sumReceived = 0;
  let sumDispatched = 0;

  tbody.innerHTML = list.map((item, idx) => {
    const expQty = Number(item.expected_qty) || 0;
    const recQty = Number(item.received_qty) || 0;
    const disQty = Number(item.dispatch_qty) || 0;

    sumExpected += expQty;
    sumReceived += recQty;
    sumDispatched += disQty;

    const dateFloorHtml = `
      <div class="ps-date-floor-cell">
        <span style="font-size: 0.78rem; color: var(--text-muted); white-space: nowrap;">${escapeHtml(item.ref_date || "-")}</span>
        ${item.floor ? `<span class="badge-tag inline" style="font-size: 0.66rem; padding: 1px 5px; width: fit-content;">Fl: ${escapeHtml(item.floor)}</span>` : ""}
        ${item.challan_rec ? `<span style="font-size: 0.68rem; font-family: var(--font-mono); color: #38bdf8;">CH: ${escapeHtml(item.challan_rec)}</span>` : ""}
      </div>
    `;

    const disCellHtml = disQty > 0
      ? `<span style="color: #10b981; font-weight: 800;">${disQty.toLocaleString()}</span>`
      : `<span class="balance-highlight-pink" style="padding: 2px 8px; border-radius: 4px; font-weight: 800;">0</span>`;

    const safeCodeAttr = escapeHtml(item.style_code).replace(/'/g, "\\'");
    const safeCatAttr = escapeHtml(item.category).replace(/'/g, "\\'");
    const safeContAttr = escapeHtml(item.contractor_name || "").replace(/'/g, "\\'");

    const quickFlowBtn = (!item.is_resolved && disQty === 0 && canCreate)
      ? (recQty === 0
        ? `<button type="button" class="btn btn-secondary btn-sm" style="color: #38bdf8; padding: 2px 7px; font-size: 0.74rem;" onclick="openPendingQuickReceiveOrDispatch('${safeCodeAttr}', '${safeCatAttr}', 'receiving', '${safeContAttr}', ${expQty})" title="Record Inward Receiving Challan">📥 Rec</button>`
        : `<button type="button" class="btn btn-secondary btn-sm" style="color: #10b981; padding: 2px 7px; font-size: 0.74rem;" onclick="openPendingQuickReceiveOrDispatch('${safeCodeAttr}', '${safeCatAttr}', 'dispatch', '${safeContAttr}', ${item.cut_qty || expQty})" title="Create Stock Dispatch Challan">📤 Dis</button>`)
      : "";

    const manualControlsHtml = item.manual_id
      ? `
        ${canEdit ? `<button type="button" class="btn btn-secondary btn-sm" style="color: var(--primary); padding: 2px 7px; font-size: 0.74rem;" onclick="openPendingStyleModal(${item.manual_id})" title="Edit manual entry">✏️</button>` : ""}
        ${canEdit ? `<button type="button" class="btn btn-secondary btn-sm" style="color: ${item.is_resolved ? '#f59e0b' : '#10b981'}; padding: 2px 7px; font-size: 0.74rem;" onclick="togglePendingManualResolvedAction(${item.manual_id})" title="${item.is_resolved ? 'Reopen as Pending' : 'Mark Resolved / Done'}">${item.is_resolved ? '↩️' : '✓'}</button>` : ""}
        ${canDelete ? `<button type="button" class="btn btn-secondary btn-sm" style="color: var(--accent-rose); padding: 2px 7px; font-size: 0.74rem;" onclick="deletePendingManualAction(${item.manual_id})" title="Move manual entry to Trash">✕</button>` : ""}
      `
      : "";

    return `
      <tr>
        <td style="text-align: center; font-weight: 700; color: var(--text-muted); font-family: var(--font-mono);">${idx + 1}</td>
        <td>${getPendingStageBadgeHtml(item)}</td>
        <td style="cursor: pointer;" onclick="runSmartStyleAudit('${safeCodeAttr}', '${safeCatAttr}', true)" title="Click to audit style">
          <span class="style-code-badge">${escapeHtml(item.style_code)}</span>
        </td>
        <td><span class="badge-tag inline">${escapeHtml(item.category)}</span></td>
        <td>
          <span class="contractor-tag">
            <span class="avatar-dot"></span>
            ${escapeHtml(item.contractor_name || "Unassigned")}
          </span>
        </td>
        <td>${dateFloorHtml}</td>
        <td style="text-align: right; font-family: var(--font-mono); font-weight: 700;">${expQty > 0 ? expQty.toLocaleString() : "-"}</td>
        <td class="cell-rec-qty" style="text-align: right; font-family: var(--font-mono); font-weight: 800; color: ${recQty > 0 ? '#38bdf8' : 'var(--text-muted)'};">${recQty.toLocaleString()}</td>
        <td style="text-align: right; font-family: var(--font-mono);">${disCellHtml}</td>
        <td style="max-width: 240px;">
          ${canEditRemarks
        ? `<input type="text"
                      class="inline-remark-input ps-remark-input"
                      value="${escapeHtml(item.remarks || "")}"
                      placeholder="+ Click to add remark..."
                      data-row-key="${escapeHtml(item.row_key)}"
                      data-style="${escapeHtml(item.style_code)}"
                      data-cat="${escapeHtml(item.category)}"
                      data-is-auto="${item.is_auto ? "1" : "0"}"
                      data-manual-id="${item.manual_id || ""}"
                      data-saved-val="${escapeHtml(item.remarks || "")}"
                      autocomplete="off"
                      title="Click to type remarks — auto-saves automatically"
                      onfocus="handlePendingRemarkFocus(this)"
                      oninput="handlePendingRemarkInput(this)"
                      onblur="handlePendingRemarkBlur(this)"
                      onkeydown="handlePendingRemarkKey(event, this, ${idx})">`
        : `<span style="font-size: 0.78rem; color: var(--text-muted);">${escapeHtml(item.remarks || "-")}</span>`}
        </td>
        <td style="text-align: center; white-space: nowrap;">
          <div style="display: flex; gap: 4px; justify-content: center; align-items: center;">
            ${quickFlowBtn}
            ${manualControlsHtml}
            ${!quickFlowBtn && !manualControlsHtml ? `<span style="color: var(--text-faint); font-size: 0.74rem;">Auto</span>` : ""}
          </div>
        </td>
      </tr>
    `;
  }).join("");

  if (tfoot) {
    tfoot.innerHTML = `
      <tr>
        <td colspan="6" style="text-align: right; text-transform: uppercase; letter-spacing: 0.05em; font-size: 0.8rem; padding: 0.85rem 1rem;">
          Filtered Totals (${list.length} Styles):
        </td>
        <td style="text-align: right; font-family: var(--font-mono); font-weight: 800;">${sumExpected.toLocaleString()}</td>
        <td class="cell-rec-qty" style="text-align: right; font-family: var(--font-mono); font-weight: 800;">${sumReceived.toLocaleString()}</td>
        <td style="text-align: right; font-family: var(--font-mono); font-weight: 800;">${sumDispatched.toLocaleString()}</td>
        <td colspan="2"></td>
      </tr>
    `;
  }
}

function showPendingStyleModalAlert(msg, type = "error") {
  const box = document.getElementById("ps-modal-alert");
  if (!box) return;
  box.style.display = "block";
  if (type === "error") {
    box.style.background = "rgba(244, 63, 94, 0.15)";
    box.style.border = "1px solid #f43f5e";
    box.style.color = "#fda4af";
  } else {
    box.style.background = "rgba(16, 185, 129, 0.15)";
    box.style.border = "1px solid #10b981";
    box.style.color = "#34d399";
  }
  box.textContent = msg;
}

function updatePendingModalLiveHint() {
  const hintEl = document.getElementById("ps-live-system-hint");
  const styleVal = (document.getElementById("ps-entry-style")?.value || "").trim().toUpperCase();
  const catVal = (document.getElementById("ps-entry-item")?.value || "Shirt").trim();
  const idVal = (document.getElementById("ps-entry-id")?.value || "").trim();

  if (!hintEl) return;
  if (!styleVal || styleVal.length < 2) {
    hintEl.style.display = "none";
    return;
  }

  const distList = window.db.getWorkDistribution ? window.db.getWorkDistribution() : [];
  const recLogs = window.db.getReceivingLogs ? window.db.getReceivingLogs() : [];
  const disLogs = window.db.getDispatchLogs ? window.db.getDispatchLogs() : [];
  const master = window.db.findMasterByStyleAndCategory ? window.db.findMasterByStyleAndCategory(styleVal, catVal) : null;

  const sLow = styleVal.toLowerCase();
  const cLow = catVal.toLowerCase();

  const distMatches = distList.filter(w =>
    (w.style_code || "").trim().toLowerCase() === sLow &&
    ((w.item || "SHIRT").trim().toLowerCase() === cLow)
  );
  const recMatches = recLogs.filter(r =>
    (r.style_code || "").trim().toLowerCase() === sLow &&
    ((r.category || "Shirt").trim().toLowerCase() === cLow)
  );
  const disMatches = disLogs.filter(d =>
    (d.style_code || "").trim().toLowerCase() === sLow &&
    ((d.category || "Shirt").trim().toLowerCase() === cLow)
  );

  const distQty = distMatches.reduce((s, w) => s + (Number(w.pcs_qty) || 0), 0);
  const recQty = Math.max(
    recMatches.reduce((s, r) => s + (parseInt(r.received_qty, 10) || 0), 0),
    master ? (parseInt(master.received_qty, 10) || 0) : 0
  );
  const disQty = Math.max(
    disMatches.reduce((s, d) => s + (parseInt(d.dispatch_qty, 10) || parseInt(d.dispatch_from_hemb, 10) || 0), 0),
    master ? (parseInt(master.dispatch_from_hemb, 10) || 0) : 0
  );

  if (!idVal) {
    const contInp = document.getElementById("ps-entry-contractor");
    const qtyInp = document.getElementById("ps-entry-qty");
    const floorInp = document.getElementById("ps-entry-floor");
    const stageSel = document.getElementById("ps-entry-stage");

    const distInfo = window.db.getContractorForStyle ? window.db.getContractorForStyle(styleVal, catVal) : null;
    if (contInp && !contInp.value.trim() && distInfo && distInfo.contractor_name) {
      contInp.value = toProperCase(distInfo.contractor_name);
    }
    if (qtyInp && (!qtyInp.value || Number(qtyInp.value) === 0)) {
      const autoQty = distQty || (master ? (parseInt(master.cut_qty, 10) || 0) : 0);
      if (autoQty > 0) qtyInp.value = autoQty;
    }
    if (floorInp && !floorInp.value.trim() && distInfo && distInfo.floor) {
      floorInp.value = distInfo.floor;
    }
    if (stageSel) {
      if (recQty > 0 && disQty === 0) stageSel.value = "no_challan";
      else if (distMatches.length > 0 && recQty === 0) stageSel.value = "not_received";
    }
  }

  if (distMatches.length > 0 || recQty > 0 || disQty > 0) {
    hintEl.style.display = "block";
    hintEl.textContent = `📌 Live System Record (${styleVal} [${catVal}]): Distributed: ${distQty.toLocaleString()} pcs • Received: ${recQty.toLocaleString()} pcs • Dispatched: ${disQty.toLocaleString()} pcs`;
  } else {
    hintEl.style.display = "block";
    hintEl.textContent = `✍️ "${styleVal} [${catVal}]" abhi system logs mein nahi hai — yeh Manual entry ke taur par save hoga.`;
  }
}

function openPendingStyleModal(id = null) {
  const isAllowed = id
    ? window.db.canUserPerformAction("can_edit")
    : window.db.canUserAccessTab("pending_styles");
  if (!isAllowed) {
    showToast(`Permission Denied: You do not have permission to ${id ? "edit" : "create"} pending style entries.`, "error");
    return;
  }

  populateDropdowns();

  const alertBox = document.getElementById("ps-modal-alert");
  if (alertBox) alertBox.style.display = "none";
  const savedBadge = document.getElementById("ps-modal-saved-badge");
  if (savedBadge) savedBadge.style.display = "none";
  const hintEl = document.getElementById("ps-live-system-hint");
  if (hintEl) hintEl.style.display = "none";

  const idInput = document.getElementById("ps-entry-id");
  const dateInput = document.getElementById("ps-entry-date");
  const styleInput = document.getElementById("ps-entry-style");
  const itemSelect = document.getElementById("ps-entry-item");
  const contInput = document.getElementById("ps-entry-contractor");
  const qtyInput = document.getElementById("ps-entry-qty");
  const stageSelect = document.getElementById("ps-entry-stage");
  const floorInput = document.getElementById("ps-entry-floor");
  const remarksInput = document.getElementById("ps-entry-remarks");
  const titleEl = document.getElementById("modal-ps-title");
  const saveNextBtn = document.getElementById("btn-ps-save-next");
  const saveCloseBtn = document.getElementById("btn-ps-save-close");

  const todayStr = new Date().toISOString().split("T")[0];

  if (id) {
    const item = window.db.getPendingManualEntries().find(p => Number(p.id) === Number(id));
    if (!item) return;
    if (titleEl) titleEl.textContent = `✏️ Edit Manual Pending Style (#${item.sr_no || item.id})`;
    if (idInput) idInput.value = item.id;
    if (dateInput) dateInput.value = item.entry_date || todayStr;
    if (styleInput) styleInput.value = (item.style_code || "").toUpperCase();
    if (itemSelect) itemSelect.value = item.category || "Shirt";
    if (contInput) contInput.value = item.contractor_name || "";
    if (qtyInput) qtyInput.value = parseInt(item.qty, 10) || 0;
    if (stageSelect) stageSelect.value = item.pending_stage || "not_received";
    if (floorInput) floorInput.value = item.floor || "";
    if (remarksInput) remarksInput.value = item.remarks || "";
    if (saveNextBtn) saveNextBtn.style.display = "none";
    if (saveCloseBtn) saveCloseBtn.textContent = "✓ Update Entry";
    updatePendingModalLiveHint();
  } else {
    if (titleEl) titleEl.textContent = "⏳ Add Manual Pending Style";
    if (idInput) idInput.value = "";
    if (dateInput) dateInput.value = todayStr;
    if (styleInput) styleInput.value = "";
    if (itemSelect) itemSelect.value = "Shirt";
    if (contInput) contInput.value = "";
    if (qtyInput) qtyInput.value = 0;
    if (stageSelect) stageSelect.value = "not_received";
    if (floorInput) floorInput.value = "";
    if (remarksInput) remarksInput.value = "";
    if (saveNextBtn) {
      saveNextBtn.style.display = "inline-flex";
      saveNextBtn.textContent = "✓ Save & Add Next";
    }
    if (saveCloseBtn) saveCloseBtn.textContent = "✓ Save & Close";
  }

  openModal("modal-pending-style");
  setTimeout(() => {
    if (styleInput) {
      styleInput.focus();
      styleInput.select();
    }
  }, 80);
}
window.openPendingStyleModal = openPendingStyleModal;

async function handleSavePendingStyle(keepOpenForNext = false) {
  const idVal = (document.getElementById("ps-entry-id")?.value || "").trim();
  const isAllowed = idVal
    ? window.db.canUserPerformAction("can_edit")
    : window.db.canUserAccessTab("pending_styles");
  if (!isAllowed) {
    showToast(`Permission Denied: You do not have permission to ${idVal ? "edit" : "create"} pending style entries.`, "error");
    return;
  }
  const entryDate = (document.getElementById("ps-entry-date")?.value || "").trim();
  const styleCode = (document.getElementById("ps-entry-style")?.value || "").trim().toUpperCase();
  const category = (document.getElementById("ps-entry-item")?.value || "Shirt").trim();
  const contractorName = toProperCase((document.getElementById("ps-entry-contractor")?.value || "").trim());
  const qty = Math.max(0, parseInt(document.getElementById("ps-entry-qty")?.value || "0", 10) || 0);
  const pendingStage = (document.getElementById("ps-entry-stage")?.value || "not_received").trim();
  const floor = (document.getElementById("ps-entry-floor")?.value || "").trim().toUpperCase();
  const remarks = (document.getElementById("ps-entry-remarks")?.value || "").trim();

  if (!entryDate) {
    showPendingStyleModalAlert("Please select a valid Date.");
    return;
  }
  if (!styleCode) {
    showPendingStyleModalAlert("Please enter Style Code (e.g. JLS-27-001).");
    document.getElementById("ps-entry-style")?.focus();
    return;
  }

  const closeBtn = document.getElementById("btn-ps-save-close");
  const nextBtn = document.getElementById("btn-ps-save-next");
  if (closeBtn) closeBtn.disabled = true;
  if (nextBtn) nextBtn.disabled = true;

  try {
    window.lastUserActionTime = Date.now();
    const payload = {
      entry_date: entryDate,
      style_code: styleCode,
      category: category,
      contractor_name: contractorName,
      qty: qty,
      pending_stage: pendingStage,
      floor: floor,
      remarks: remarks
    };

    if (idVal) {
      const beforeRec = window.db.getPendingManualEntries().find(p => Number(p.id) === Number(idVal));
      const beforeSnap = beforeRec ? JSON.parse(JSON.stringify(beforeRec)) : null;
      const updatedRec = await window.db.updatePendingManualEntry(Number(idVal), payload);
      const afterSnap = updatedRec ? JSON.parse(JSON.stringify(updatedRec)) : JSON.parse(JSON.stringify(payload));
      if (beforeSnap) {
        window.undoRedoManager?.record({
          label: `Edit Pending Style (${styleCode})`,
          undo: async () => { await window.db.updatePendingManualEntry(Number(idVal), beforeSnap); },
          redo: async () => { await window.db.updatePendingManualEntry(Number(idVal), afterSnap); }
        });
      }
      showToast(`✓ Updated Pending Style (${styleCode} - ${category})`, "success");
    } else {
      const savedRec = await window.db.addPendingManualEntry(payload);
      pushAddRecordHistory(`Add Pending Style (${styleCode})`, "pending_manual", savedRec);
      showToast(`✓ Added Manual Pending Style (${styleCode} - ${category})`, "success");
    }

    renderAll();

    if (keepOpenForNext && !idVal) {
      const styleInp = document.getElementById("ps-entry-style");
      const contInp = document.getElementById("ps-entry-contractor");
      const qtyInp = document.getElementById("ps-entry-qty");
      const floorInp = document.getElementById("ps-entry-floor");
      const remInp = document.getElementById("ps-entry-remarks");
      const hintEl = document.getElementById("ps-live-system-hint");
      if (styleInp) {
        styleInp.value = "";
        styleInp.focus();
      }
      if (contInp) contInp.value = "";
      if (qtyInp) qtyInp.value = 0;
      if (floorInp) floorInp.value = "";
      if (remInp) remInp.value = "";
      if (hintEl) hintEl.style.display = "none";

      const alertBox = document.getElementById("ps-modal-alert");
      if (alertBox) alertBox.style.display = "none";
      const badge = document.getElementById("ps-modal-saved-badge");
      if (badge) {
        badge.style.display = "inline-flex";
        badge.className = "badge-tag inline";
        badge.textContent = `✓ Saved: ${styleCode} (${category})`;
      }
    } else {
      closeModal("modal-pending-style");
    }
  } catch (err) {
    showPendingStyleModalAlert(`Error saving entry: ${err.message}`);
  } finally {
    if (closeBtn) closeBtn.disabled = false;
    if (nextBtn) nextBtn.disabled = false;
  }
}

function initPendingStyleModal() {
  const form = document.getElementById("form-pending-style");
  const saveCloseBtn = document.getElementById("btn-ps-save-close");
  const styleInp = document.getElementById("ps-entry-style");
  const catSel = document.getElementById("ps-entry-item");

  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const idVal = (document.getElementById("ps-entry-id")?.value || "").trim();
      await handleSavePendingStyle(!idVal);
    });
  }

  if (saveCloseBtn) {
    saveCloseBtn.addEventListener("click", async () => {
      await handleSavePendingStyle(false);
    });
  }

  const debouncedHint = debounce(() => updatePendingModalLiveHint(), 120);
  if (styleInp) styleInp.addEventListener("input", debouncedHint);
  if (catSel) catSel.addEventListener("change", () => updatePendingModalLiveHint());
}

async function togglePendingManualResolvedAction(id) {
  if (!window.db.canUserPerformAction("can_edit")) {
    showToast("Permission Denied: You do not have permission to update pending entries.", "error");
    return;
  }
  try {
    window.lastUserActionTime = Date.now();
    const beforeRec = window.db.getPendingManualEntries().find(p => Number(p.id) === Number(id));
    const prevResolved = beforeRec ? Boolean(beforeRec.is_resolved) : false;
    const prevResolvedDate = beforeRec ? (beforeRec.resolved_date || "") : "";
    const updated = await window.db.togglePendingManualResolved(id);
    window.undoRedoManager?.record({
      label: `${updated.is_resolved ? "Resolve" : "Reopen"} Pending (${updated.style_code})`,
      undo: async () => {
        await window.db.updatePendingManualEntry(Number(id), { is_resolved: prevResolved, resolved_date: prevResolvedDate });
      },
      redo: async () => {
        await window.db.updatePendingManualEntry(Number(id), { is_resolved: Boolean(updated.is_resolved), resolved_date: updated.resolved_date || "" });
      }
    });
    renderPendingStylesView();
    showToast(
      updated.is_resolved
        ? `✅ Marked "${updated.style_code} (${updated.category})" as Resolved`
        : `⏳ Reopened "${updated.style_code} (${updated.category})" as Active Pending`,
      updated.is_resolved ? "success" : "info"
    );
  } catch (err) {
    showToast(`Error updating status: ${err.message}`, "error");
  }
}
window.togglePendingManualResolvedAction = togglePendingManualResolvedAction;

async function deletePendingManualAction(id) {
  if (!window.db.canUserPerformAction("can_delete")) {
    showToast("Permission Denied: You do not have permission to delete manual pending entries.", "error");
    return;
  }
  const item = window.db.getPendingManualEntries().find(p => Number(p.id) === Number(id));
  const desc = item ? `Style ${item.style_code} [${item.category}]` : "this manual entry";
  if (confirm(`Move ${desc} to Trash?\nYou can restore it anytime from the Trash tab.`)) {
    try {
      window.lastUserActionTime = Date.now();
      const trashed = await window.db.deletePendingManualEntry(id);
      renderAll();
      pushTrashDeleteHistory(`Delete Pending Style (${item ? item.style_code : "#" + id})`, trashed, () => window.db.deletePendingManualEntry(id));
      showToast("Manual pending style moved to Trash.", "info", {
        text: "Undo",
        onClick: async () => {
          if (trashed && trashed.id) {
            await window.db.restoreFromTrash(trashed.id);
            renderAll();
            showToast("Manual pending style restored!", "success");
          }
        }
      });
    } catch (err) {
      showToast(`Error deleting entry: ${err.message}`, "error");
    }
  }
}
window.deletePendingManualAction = deletePendingManualAction;

function openPendingQuickReceiveOrDispatch(styleCode, category, mode = "receiving", contractor = "", cutQty = 0) {
  openMasterEntryModal(null, mode, mode === "dispatch" ? "dispatch" : "receiving");
  const styleEl = document.getElementById("entry-style-code");
  const catEl = document.getElementById("entry-category");
  const contEl = document.getElementById("entry-contractor");
  const cutEl = document.getElementById("entry-cut-qty");

  if (styleEl) styleEl.value = (styleCode || "").toUpperCase();
  if (catEl) {
    const cleanCat = toProperCase(category || "Shirt");
    const matchingOpt = Array.from(catEl.options).find(o => o.value.toLowerCase() === cleanCat.toLowerCase());
    if (matchingOpt) catEl.value = matchingOpt.value;
  }

  handleLiveStyleFetch();

  if (contEl && !contEl.value.trim() && contractor && contractor.toLowerCase() !== "unassigned" && contractor !== "-") {
    contEl.value = toProperCase(contractor);
  }
  if (cutEl && (!cutEl.value || Number(cutEl.value) === 0) && Number(cutQty) > 0) {
    cutEl.value = Number(cutQty);
  }
  updateModalPreviewBalances();
}
window.openPendingQuickReceiveOrDispatch = openPendingQuickReceiveOrDispatch;

// -------------------------------------------------------------
// PENDING STYLES INLINE AUTO-SAVE REMARKS
// -------------------------------------------------------------
const pendingRemarkDrafts = new Map();
let activePendingRemarkSaveChain = Promise.resolve();

function flashPendingRemarkSaved(el) {
  if (!el || !el.classList) return;
  el.classList.add("is-saved");
  if (el._savedFlashTimer) clearTimeout(el._savedFlashTimer);
  el._savedFlashTimer = setTimeout(() => {
    el.classList.remove("is-saved");
  }, 1100);
}

async function writePendingRemarkToDb(meta, remarkText) {
  if (!window.db) return;
  const cleanText = String(remarkText ?? "").trim();
  window.lastUserActionTime = Date.now();

  if (meta.isAuto) {
    await window.db.savePendingStyleNote(meta.styleCode, meta.category, cleanText);
    if (meta.manualId) {
      await window.db.updatePendingManualEntry(Number(meta.manualId), { remarks: cleanText }).catch(() => null);
    }
  } else if (meta.manualId) {
    await window.db.updatePendingManualEntry(Number(meta.manualId), { remarks: cleanText });
  } else {
    await window.db.savePendingStyleNote(meta.styleCode, meta.category, cleanText);
  }
}

function enqueuePendingRemarkSave(meta, targetVal, { isFinalCommit = false, flash = true } = {}) {
  const cleanTarget = String(targetVal ?? "").trim();

  activePendingRemarkSaveChain = activePendingRemarkSaveChain.then(async () => {
    try {
      if (cleanTarget !== String(meta.lastSavedVal ?? "").trim()) {
        await writePendingRemarkToDb(meta, cleanTarget);
        meta.lastSavedVal = cleanTarget;
        if (meta.el && meta.el.dataset) meta.el.dataset.savedVal = cleanTarget;
        if (flash) flashPendingRemarkSaved(meta.el);
      }
      if (isFinalCommit && String(meta.lastSavedVal ?? "").trim() !== String(meta.initialVal ?? "").trim()) {
        const beforeVal = meta.initialVal;
        const afterVal = meta.lastSavedVal;
        const snapshotMeta = {
          styleCode: meta.styleCode,
          category: meta.category,
          isAuto: meta.isAuto,
          manualId: meta.manualId
        };
        window.undoRedoManager?.record({
          label: `Pending Remark (${meta.styleCode})`,
          undo: async () => { await writePendingRemarkToDb(snapshotMeta, beforeVal); },
          redo: async () => { await writePendingRemarkToDb(snapshotMeta, afterVal); }
        });
        meta.initialVal = afterVal;
      }
    } catch (err) {
      if (typeof showToast === "function") {
        showToast(`Error auto-saving remark: ${err.message}`, "error");
      }
    }
  });

  return activePendingRemarkSaveChain;
}

async function flushActivePendingRemarkDraft() {
  for (const [key, meta] of pendingRemarkDrafts.entries()) {
    if (meta.timer) {
      clearTimeout(meta.timer);
      meta.timer = null;
    }
    const currentVal = meta.el ? meta.el.value : meta.lastSavedVal;
    await enqueuePendingRemarkSave(meta, currentVal, { isFinalCommit: true, flash: false });
    pendingRemarkDrafts.delete(key);
  }
  await activePendingRemarkSaveChain;
}

function handlePendingRemarkFocus(el) {
  if (!el) return;
  const rowKey = el.dataset.rowKey || `${el.dataset.style || ""}:::${el.dataset.cat || ""}`;
  if (!pendingRemarkDrafts.has(rowKey)) {
    const baseline = el.dataset.savedVal !== undefined
      ? el.dataset.savedVal
      : (el.defaultValue !== undefined ? el.defaultValue : (el.value || ""));
    pendingRemarkDrafts.set(rowKey, {
      el,
      rowKey,
      styleCode: el.dataset.style || "",
      category: el.dataset.cat || "Shirt",
      isAuto: el.dataset.isAuto === "1",
      manualId: el.dataset.manualId || "",
      initialVal: String(baseline).trim(),
      lastSavedVal: String(baseline).trim(),
      timer: null
    });
  }
}
window.handlePendingRemarkFocus = handlePendingRemarkFocus;

function handlePendingRemarkInput(el) {
  if (!el) return;
  if (!window.db.canUserAccessTab("pending_styles")) return;
  window.lastUserActionTime = Date.now();
  handlePendingRemarkFocus(el);
  const rowKey = el.dataset.rowKey || `${el.dataset.style || ""}:::${el.dataset.cat || ""}`;
  const meta = pendingRemarkDrafts.get(rowKey);
  if (!meta) return;

  meta.el = el;
  if (meta.timer) clearTimeout(meta.timer);
  const valSnapshot = el.value;
  meta.timer = setTimeout(() => {
    meta.timer = null;
    enqueuePendingRemarkSave(meta, valSnapshot, { isFinalCommit: false, flash: true });
  }, 450);
}
window.handlePendingRemarkInput = handlePendingRemarkInput;

function handlePendingRemarkBlur(el) {
  if (!el) return;
  const rowKey = el.dataset.rowKey || `${el.dataset.style || ""}:::${el.dataset.cat || ""}`;
  const meta = pendingRemarkDrafts.get(rowKey);
  if (!meta) return;

  if (meta.timer) {
    clearTimeout(meta.timer);
    meta.timer = null;
  }
  const finalVal = el.value;
  enqueuePendingRemarkSave(meta, finalVal, { isFinalCommit: true, flash: true }).finally(() => {
    if (document.activeElement !== meta.el) {
      pendingRemarkDrafts.delete(rowKey);
    }
  });
}
window.handlePendingRemarkBlur = handlePendingRemarkBlur;

function handlePendingRemarkKey(e, el, idx) {
  if (!el) return;
  const rowKey = el.dataset.rowKey || `${el.dataset.style || ""}:::${el.dataset.cat || ""}`;
  const meta = pendingRemarkDrafts.get(rowKey);

  if (e.key === "Escape") {
    e.preventDefault();
    if (meta) {
      if (meta.timer) {
        clearTimeout(meta.timer);
        meta.timer = null;
      }
      el.value = meta.initialVal;
      enqueuePendingRemarkSave(meta, meta.initialVal, { isFinalCommit: false, flash: false }).finally(() => {
        pendingRemarkDrafts.delete(rowKey);
      });
    }
    el.blur();
    return;
  }

  if (e.key === "Enter" || e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    const allInputs = Array.from(document.querySelectorAll("#tbody-pending-styles .ps-remark-input"));
    const curIndex = allInputs.indexOf(el);
    const nextIndex = (e.key === "ArrowUp") ? curIndex - 1 : curIndex + 1;
    if (meta) {
      if (meta.timer) {
        clearTimeout(meta.timer);
        meta.timer = null;
      }
      enqueuePendingRemarkSave(meta, el.value, { isFinalCommit: true, flash: true });
    }
    if (curIndex >= 0 && nextIndex >= 0 && nextIndex < allInputs.length) {
      allInputs[nextIndex].focus();
      allInputs[nextIndex].select();
    } else if (e.key === "Enter") {
      el.blur();
    }
  }
}
window.handlePendingRemarkKey = handlePendingRemarkKey;

// -------------------------------------------------------------
// GLOBAL UNDO / REDO MANAGER & SHARED HISTORY HELPERS
// -------------------------------------------------------------
class UndoRedoManager {
  constructor(maxSize = 50) {
    this.maxSize = maxSize;
    this.undoStack = [];
    this.redoStack = [];
    this._isApplying = false;
  }

  record(entry) {
    if (this._isApplying || !entry || typeof entry.undo !== "function" || typeof entry.redo !== "function") return;
    this.undoStack.push({
      label: entry.label || "Change",
      undo: entry.undo,
      redo: entry.redo
    });
    if (this.undoStack.length > this.maxSize) {
      this.undoStack.shift();
    }
    this.redoStack = [];
    updateUndoRedoButtonsUI();
  }

  canUndo() {
    return !this._isApplying && this.undoStack.length > 0;
  }

  canRedo() {
    return !this._isApplying && this.redoStack.length > 0;
  }

  async performUndo() {
    await flushActivePendingRemarkDraft();
    if (!this.canUndo()) return false;
    this._isApplying = true;
    updateUndoRedoButtonsUI();
    const action = this.undoStack.pop();
    try {
      window.lastUserActionTime = Date.now();
      await action.undo();
      this.redoStack.push(action);
      if (typeof renderAll === "function") renderAll();
      if (typeof showToast === "function") showToast(`↩️ Undo: ${action.label}`, "info");
      return true;
    } catch (err) {
      this.undoStack.push(action);
      if (typeof showToast === "function") showToast(`Undo failed: ${err.message}`, "error");
      return false;
    } finally {
      this._isApplying = false;
      updateUndoRedoButtonsUI();
    }
  }

  async performRedo() {
    await flushActivePendingRemarkDraft();
    if (!this.canRedo()) return false;
    this._isApplying = true;
    updateUndoRedoButtonsUI();
    const action = this.redoStack.pop();
    try {
      window.lastUserActionTime = Date.now();
      await action.redo();
      this.undoStack.push(action);
      if (typeof renderAll === "function") renderAll();
      if (typeof showToast === "function") showToast(`↪️ Redo: ${action.label}`, "success");
      return true;
    } catch (err) {
      this.redoStack.push(action);
      if (typeof showToast === "function") showToast(`Redo failed: ${err.message}`, "error");
      return false;
    } finally {
      this._isApplying = false;
      updateUndoRedoButtonsUI();
    }
  }
}

window.undoRedoManager = new UndoRedoManager(50);

function canCurrentUserUseUndoRedo(user = null, activeTabId = null) {
  if (!window.db) return false;
  const u = user || window.db.getCurrentUser();
  const tab = activeTabId || (typeof getActiveTabId === "function" ? getActiveTabId() : "");
  const canAnyEdit =
    window.db.canUserPerformAction("can_create", u) ||
    window.db.canUserPerformAction("can_edit", u) ||
    window.db.canUserPerformAction("can_delete", u);
  const canPendingTab =
    tab === "pending-styles" && window.db.canUserAccessTab("pending_styles", u);
  return Boolean(canAnyEdit || canPendingTab);
}

function updateUndoRedoVisibility(user = null, activeTabId = null) {
  const group = document.getElementById("undo-redo-group") || document.querySelector(".undo-redo-group");
  if (!group) return;
  group.style.display = canCurrentUserUseUndoRedo(user, activeTabId) ? "inline-flex" : "none";
}
window.updateUndoRedoVisibility = updateUndoRedoVisibility;

function updateUndoRedoButtonsUI() {
  const undoBtn = document.getElementById("btn-global-undo");
  const redoBtn = document.getElementById("btn-global-redo");
  const mgr = window.undoRedoManager;
  updateUndoRedoVisibility();
  if (!mgr) return;

  if (undoBtn) {
    const canU = mgr.canUndo();
    undoBtn.disabled = !canU;
    const topU = mgr.undoStack[mgr.undoStack.length - 1];
    undoBtn.title = canU && topU ? `Undo: ${topU.label} (Ctrl+Z)` : "Nothing to undo (Ctrl+Z)";
  }
  if (redoBtn) {
    const canR = mgr.canRedo();
    redoBtn.disabled = !canR;
    const topR = mgr.redoStack[mgr.redoStack.length - 1];
    redoBtn.title = canR && topR ? `Redo: ${topR.label} (Ctrl+Y)` : "Nothing to redo (Ctrl+Y)";
  }
}
window.updateUndoRedoButtonsUI = updateUndoRedoButtonsUI;

function initGlobalUndoRedo() {
  const undoBtn = document.getElementById("btn-global-undo");
  const redoBtn = document.getElementById("btn-global-redo");

  if (undoBtn) {
    undoBtn.addEventListener("click", () => window.undoRedoManager.performUndo());
  }
  if (redoBtn) {
    redoBtn.addEventListener("click", () => window.undoRedoManager.performRedo());
  }

  document.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    if (!canCurrentUserUseUndoRedo()) return;
    const active = document.activeElement;
    const tag = active ? active.tagName.toUpperCase() : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (active && active.isContentEditable)) {
      return;
    }
    const keyLow = (e.key || "").toLowerCase();
    if (keyLow === "z" && !e.shiftKey) {
      if (window.undoRedoManager.canUndo()) {
        e.preventDefault();
        window.undoRedoManager.performUndo();
      }
    } else if (keyLow === "y" || (keyLow === "z" && e.shiftKey)) {
      if (window.undoRedoManager.canRedo()) {
        e.preventDefault();
        window.undoRedoManager.performRedo();
      }
    }
  });

  updateUndoRedoButtonsUI();
}
window.initGlobalUndoRedo = initGlobalUndoRedo;

// -------------------------------------------------------------
// DRAGGABLE FLOATING CALCULATOR WINDOW (Ctrl+Q & Header Button)
// -------------------------------------------------------------
const calcState = {
  isOpen: false,
  display: "0",
  prevVal: null,
  pendingOp: null,
  waitingForNext: false,
  lastRepeatOp: null,
  lastRepeatOperand: null,
  justEvaluated: false,
  exprText: "",
  history: []
};

function formatCalcDisplayNumber(rawStr) {
  const str = String(rawStr ?? "0");
  if (str === "Error" || str === "-Error") return "Error";
  if (str.endsWith(".")) {
    const intPart = str.slice(0, -1);
    const n = Number(intPart);
    return (isNaN(n) ? intPart : n.toLocaleString("en-US")) + ".";
  }
  if (str.includes(".")) {
    const [intPart, decPart] = str.split(".");
    const sign = intPart.startsWith("-") ? "-" : "";
    const absInt = sign ? intPart.slice(1) : intPart;
    const formattedInt = absInt ? Number(absInt).toLocaleString("en-US") : "0";
    return `${sign}${formattedInt}.${decPart}`;
  }
  const num = Number(str);
  if (!isFinite(num)) return "Error";
  return num.toLocaleString("en-US", { maximumFractionDigits: 10 });
}

function formatCalcOpSymbol(op) {
  if (op === "*") return "×";
  if (op === "/") return "÷";
  if (op === "-") return "−";
  return op || "";
}

function computeCalcBinary(a, op, b) {
  const x = Number(a);
  const y = Number(b);
  if (!isFinite(x) || !isFinite(y)) return NaN;
  let res = y;
  if (op === "+") res = x + y;
  else if (op === "-") res = x - y;
  else if (op === "*") res = x * y;
  else if (op === "/") {
    if (y === 0) return NaN;
    res = x / y;
  }
  return parseFloat(res.toFixed(10));
}

function renderFloatingCalculator() {
  const mainEl = document.getElementById("calc-main-display");
  const exprEl = document.getElementById("calc-expr-display");
  const histEl = document.getElementById("calc-history-strip");

  if (mainEl) mainEl.textContent = formatCalcDisplayNumber(calcState.display);
  if (exprEl) exprEl.textContent = calcState.exprText || "\u00A0";

  if (histEl) {
    if (calcState.history.length > 0) {
      histEl.classList.add("has-items");
      histEl.innerHTML = calcState.history.map((h, i) => `
        <button type="button" class="calc-hist-chip" onclick="useCalcHistoryItem(${i})" title="Click to reuse ${escapeHtml(h.result)}">
          ${escapeHtml(h.expr)} = <strong>${escapeHtml(formatCalcDisplayNumber(h.result))}</strong>
        </button>
      `).join("");
    } else {
      histEl.classList.remove("has-items");
      histEl.innerHTML = "";
    }
  }
}

window.useCalcHistoryItem = function (idx) {
  const item = calcState.history[idx];
  if (!item) return;
  calcState.display = String(item.result);
  calcState.waitingForNext = false;
  calcState.justEvaluated = true;
  renderFloatingCalculator();
};

function handleCalcAction(action, val = "") {
  if (calcState.display === "Error" && action !== "clear") {
    calcState.display = "0";
    calcState.prevVal = null;
    calcState.pendingOp = null;
    calcState.exprText = "";
  }

  if (action === "digit") {
    const d = String(val);
    if (calcState.waitingForNext || calcState.justEvaluated) {
      calcState.display = d;
      calcState.waitingForNext = false;
      calcState.justEvaluated = false;
    } else {
      if (calcState.display === "0") calcState.display = d;
      else if (calcState.display === "-0") calcState.display = "-" + d;
      else if (calcState.display.length < 16) calcState.display += d;
    }
  } else if (action === "doublezero") {
    if (calcState.waitingForNext || calcState.justEvaluated) {
      calcState.display = "0";
      calcState.waitingForNext = false;
      calcState.justEvaluated = false;
    } else if (calcState.display !== "0" && calcState.display.length < 15) {
      calcState.display += "00";
    }
  } else if (action === "decimal") {
    if (calcState.waitingForNext || calcState.justEvaluated) {
      calcState.display = "0.";
      calcState.waitingForNext = false;
      calcState.justEvaluated = false;
    } else if (!calcState.display.includes(".")) {
      calcState.display += ".";
    }
  } else if (action === "sign") {
    if (calcState.display !== "0") {
      calcState.display = calcState.display.startsWith("-") ? calcState.display.slice(1) : "-" + calcState.display;
    }
  } else if (action === "backspace") {
    if (calcState.waitingForNext || calcState.justEvaluated) return;
    if (calcState.display.length <= 1 || (calcState.display.length === 2 && calcState.display.startsWith("-"))) {
      calcState.display = "0";
    } else {
      calcState.display = calcState.display.slice(0, -1);
    }
  } else if (action === "ce") {
    calcState.display = "0";
    calcState.justEvaluated = false;
  } else if (action === "clear") {
    calcState.display = "0";
    calcState.prevVal = null;
    calcState.pendingOp = null;
    calcState.waitingForNext = false;
    calcState.lastRepeatOp = null;
    calcState.lastRepeatOperand = null;
    calcState.justEvaluated = false;
    calcState.exprText = "";
  } else if (action === "clear-history") {
    calcState.history = [];
  } else if (action === "percent") {
    const cur = Number(calcState.display);
    if (!isFinite(cur)) return;
    let res;
    if (calcState.prevVal != null && (calcState.pendingOp === "+" || calcState.pendingOp === "-")) {
      res = parseFloat(((calcState.prevVal * cur) / 100).toFixed(10));
    } else {
      res = parseFloat((cur / 100).toFixed(10));
    }
    calcState.display = String(res);
    calcState.waitingForNext = false;
  } else if (action === "op") {
    const cur = Number(calcState.display);
    if (!isFinite(cur)) return;
    if (calcState.pendingOp && !calcState.waitingForNext) {
      const computed = computeCalcBinary(calcState.prevVal, calcState.pendingOp, cur);
      if (isNaN(computed)) {
        calcState.display = "Error";
        calcState.prevVal = null;
        calcState.pendingOp = null;
        calcState.exprText = "";
        renderFloatingCalculator();
        return;
      }
      calcState.prevVal = computed;
      calcState.display = String(computed);
    } else {
      calcState.prevVal = cur;
    }
    calcState.pendingOp = val;
    calcState.waitingForNext = true;
    calcState.justEvaluated = false;
    calcState.exprText = `${formatCalcDisplayNumber(calcState.prevVal)} ${formatCalcOpSymbol(val)}`;
  } else if (action === "equals") {
    const cur = Number(calcState.display);
    if (!isFinite(cur)) return;
    let left, op, right;
    if (calcState.pendingOp) {
      left = calcState.prevVal;
      op = calcState.pendingOp;
      right = cur;
      calcState.lastRepeatOp = op;
      calcState.lastRepeatOperand = right;
      calcState.pendingOp = null;
    } else if (calcState.justEvaluated && calcState.lastRepeatOp) {
      left = cur;
      op = calcState.lastRepeatOp;
      right = calcState.lastRepeatOperand;
    } else {
      return;
    }

    const result = computeCalcBinary(left, op, right);
    if (isNaN(result)) {
      calcState.display = "Error";
      calcState.prevVal = null;
      calcState.exprText = "";
    } else {
      const exprStr = `${formatCalcDisplayNumber(left)} ${formatCalcOpSymbol(op)} ${formatCalcDisplayNumber(right)}`;
      calcState.exprText = `${exprStr} =`;
      calcState.display = String(result);
      calcState.prevVal = result;
      calcState.waitingForNext = false;
      calcState.justEvaluated = true;
      calcState.history.unshift({ expr: exprStr, result: String(result) });
      if (calcState.history.length > 6) calcState.history.pop();
    }
  }

  renderFloatingCalculator();
}
window.handleCalcAction = handleCalcAction;

function clampCalculatorPosition(left, top, winEl) {
  const vw = typeof window.innerWidth === "number" && window.innerWidth > 0 ? window.innerWidth : 1280;
  const vh = typeof window.innerHeight === "number" && window.innerHeight > 0 ? window.innerHeight : 720;
  const w = (winEl && winEl.offsetWidth) ? winEl.offsetWidth : 298;
  const maxLeft = Math.max(8, vw - w - 8);
  const maxTop = Math.max(8, vh - 80);
  return {
    left: Math.min(Math.max(8, Math.round(left)), maxLeft),
    top: Math.min(Math.max(8, Math.round(top)), maxTop)
  };
}

function applySavedCalculatorPosition(winEl) {
  if (!winEl) return;
  try {
    const raw = localStorage.getItem("craftflow_calc_pos_v1");
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.left === "number" && typeof parsed.top === "number") {
        const clamped = clampCalculatorPosition(parsed.left, parsed.top, winEl);
        winEl.style.left = `${clamped.left}px`;
        winEl.style.top = `${clamped.top}px`;
        winEl.style.right = "auto";
        return;
      }
    }
  } catch (e) { }
  winEl.style.left = "";
  winEl.style.top = "74px";
  winEl.style.right = "22px";
}

function resetCalculatorPosition() {
  try { localStorage.removeItem("craftflow_calc_pos_v1"); } catch (e) { }
  const winEl = document.getElementById("floating-calculator-window");
  if (winEl) {
    winEl.style.left = "";
    winEl.style.top = "74px";
    winEl.style.right = "22px";
  }
}

function toggleFloatingCalculator(forceOpen = null) {
  const winEl = document.getElementById("floating-calculator-window");
  const headerBtn = document.getElementById("btn-toggle-calculator");
  if (!winEl) return false;

  const authOverlay = document.getElementById("auth-screen-overlay");
  const isAuthOpen = authOverlay && (
    typeof getComputedStyle === "function"
      ? getComputedStyle(authOverlay).display !== "none"
      : (authOverlay.style.display === "flex" || authOverlay.style.display === "block")
  );
  if (isAuthOpen && forceOpen !== false) return false;

  const nextState = (forceOpen === null) ? !calcState.isOpen : Boolean(forceOpen);
  calcState.isOpen = nextState;

  if (nextState) {
    winEl.style.display = "block";
    winEl.setAttribute("aria-hidden", "false");
    applySavedCalculatorPosition(winEl);
    renderFloatingCalculator();
    if (headerBtn) {
      headerBtn.classList.add("active");
      headerBtn.setAttribute("aria-expanded", "true");
    }
    setTimeout(() => { try { winEl.focus(); } catch (e) { } }, 20);
  } else {
    winEl.style.display = "none";
    winEl.setAttribute("aria-hidden", "true");
    if (headerBtn) {
      headerBtn.classList.remove("active");
      headerBtn.setAttribute("aria-expanded", "false");
    }
  }
  return calcState.isOpen;
}
window.toggleFloatingCalculator = toggleFloatingCalculator;

function initFloatingCalculator() {
  const winEl = document.getElementById("floating-calculator-window");
  const headerBtn = document.getElementById("btn-toggle-calculator");
  const dragHandle = document.getElementById("calc-drag-handle");

  if (headerBtn) {
    headerBtn.addEventListener("click", () => toggleFloatingCalculator());
  }
  document.getElementById("btn-calc-close")?.addEventListener("click", () => toggleFloatingCalculator(false));
  document.getElementById("btn-calc-reset-pos")?.addEventListener("click", resetCalculatorPosition);

  document.getElementById("btn-calc-copy")?.addEventListener("click", () => {
    const raw = calcState.display === "Error" ? "0" : calcState.display;
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      navigator.clipboard.writeText(raw).then(() => {
        showToast(`📋 Copied ${formatCalcDisplayNumber(raw)} to clipboard`, "success");
      }).catch(() => {});
    }
  });

  // Keypad & util buttons via delegation
  const handleBtnClick = (e) => {
    const btn = e.target && e.target.closest ? e.target.closest("[data-calc-action]") : null;
    if (!btn) return;
    handleCalcAction(btn.dataset.calcAction, btn.dataset.calcVal || "");
    try { winEl?.focus(); } catch (err) { }
  };
  document.getElementById("calc-keypad-grid")?.addEventListener("click", handleBtnClick);
  winEl?.querySelector(".calc-util-row")?.addEventListener("click", handleBtnClick);

  // Drag-to-move window mechanics (Mouse + Touch)
  if (dragHandle && winEl) {
    let dragging = false;
    let offsetX = 0;
    let offsetY = 0;

    const getPoint = (evt) => (evt.touches && evt.touches[0]) ? evt.touches[0] : evt;

    const startDrag = (evt) => {
      if (evt.target && evt.target.closest && evt.target.closest("button")) return;
      const pt = getPoint(evt);
      const rect = winEl.getBoundingClientRect();
      dragging = true;
      offsetX = pt.clientX - rect.left;
      offsetY = pt.clientY - rect.top;
      winEl.classList.add("is-dragging");
      winEl.style.left = `${rect.left}px`;
      winEl.style.top = `${rect.top}px`;
      winEl.style.right = "auto";
      if (evt.cancelable) evt.preventDefault();
    };

    const moveDrag = (evt) => {
      if (!dragging) return;
      const pt = getPoint(evt);
      const clamped = clampCalculatorPosition(pt.clientX - offsetX, pt.clientY - offsetY, winEl);
      winEl.style.left = `${clamped.left}px`;
      winEl.style.top = `${clamped.top}px`;
    };

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      winEl.classList.remove("is-dragging");
      const left = parseFloat(winEl.style.left);
      const top = parseFloat(winEl.style.top);
      if (!isNaN(left) && !isNaN(top)) {
        try { localStorage.setItem("craftflow_calc_pos_v1", JSON.stringify({ left, top })); } catch (e) { }
      }
    };

    dragHandle.addEventListener("mousedown", startDrag);
    dragHandle.addEventListener("touchstart", startDrag, { passive: false });
    window.addEventListener("mousemove", moveDrag);
    window.addEventListener("touchmove", moveDrag, { passive: false });
    window.addEventListener("mouseup", endDrag);
    window.addEventListener("touchend", endDrag);
  }

  // Ctrl+Q global toggle + Keyboard calculator entry when Calculator is open and user isn't typing in an app form field
  window.addEventListener("keydown", (e) => {
    if (e.ctrlKey && !e.altKey && !e.metaKey && (e.key || "").toLowerCase() === "q") {
      e.preventDefault();
      e.stopPropagation();
      toggleFloatingCalculator();
      return;
    }

    if (!calcState.isOpen) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;

    const active = document.activeElement;
    const tag = active ? active.tagName.toUpperCase() : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (active && active.isContentEditable)) {
      return;
    }

    const k = e.key;
    if (/^[0-9]$/.test(k)) {
      e.preventDefault();
      handleCalcAction("digit", k);
    } else if (k === ".") {
      e.preventDefault();
      handleCalcAction("decimal");
    } else if (k === "+" || k === "-" || k === "*" || k === "/") {
      e.preventDefault();
      handleCalcAction("op", k);
    } else if (k === "%") {
      e.preventDefault();
      handleCalcAction("percent");
    } else if (k === "Enter" || k === "=") {
      e.preventDefault();
      handleCalcAction("equals");
    } else if (k === "Backspace") {
      e.preventDefault();
      handleCalcAction("backspace");
    } else if (k === "Delete") {
      e.preventDefault();
      handleCalcAction("clear");
    } else if (k === "Escape") {
      const calcFocused = Boolean(winEl && (active === winEl || (typeof winEl.contains === "function" && winEl.contains(active))));
      const hasOpenModal = Boolean(document.querySelector && document.querySelector(".modal-backdrop.open"));
      if (calcFocused || !hasOpenModal) {
        e.preventDefault();
        e.stopPropagation();
        handleCalcAction("clear");
      }
    }
  }, true);
}
window.initFloatingCalculator = initFloatingCalculator;

function pushTrashDeleteHistory(label, initialTrashItem, reDeleteFn) {
  let currentTrashId = initialTrashItem && initialTrashItem.id ? initialTrashItem.id : null;
  if (!currentTrashId) return;
  window.undoRedoManager?.record({
    label,
    undo: async () => {
      if (currentTrashId) {
        await window.db.restoreFromTrash(currentTrashId);
      }
    },
    redo: async () => {
      const nextTrashed = await reDeleteFn();
      if (nextTrashed && nextTrashed.id) {
        currentTrashId = nextTrashed.id;
      }
    }
  });
}

function pushAddRecordHistory(label, entityType, savedRecord, options = {}) {
  if (!savedRecord) return;
  const snapshot = JSON.parse(JSON.stringify(savedRecord));
  window.undoRedoManager?.record({
    label,
    undo: async () => {
      await window.db.undoAddedRecord(entityType, snapshot, options);
    },
    redo: async () => {
      await window.db.redoAddedRecord(entityType, snapshot);
    }
  });
}

function exportPendingStylesToCSV() {
  const { list, isFilterActive } = getFilteredPendingStyles();
  if (list.length === 0) {
    showToast("No pending styles to export", "info");
    return;
  }
  const headers = ["SR", "STAGE", "SOURCE", "STYLE CODE", "CATEGORY", "CONTRACTOR", "DATE", "FLOOR", "DIST / CUT QTY", "RECEIVED QTY", "STOCK CHALLAN QTY", "REMARKS"];
  const stageLabels = {
    not_received: "Not Received Yet",
    no_challan: "Arrived - 0 Stock Challan",
    dispatched_ready: "Challan Dispatched",
    resolved: "Resolved",
    manual_hold: "Manual Pending"
  };
  const rows = list.map((item, idx) => [
    idx + 1,
    `"${stageLabels[item.stage] || item.stage}"`,
    item.is_manual ? (item.is_auto ? `"Auto + Manual"` : `"Manual"`) : `"Auto"`,
    `"${item.style_code || ''}"`,
    `"${item.category || 'Shirt'}"`,
    `"${item.contractor_name || 'Unassigned'}"`,
    `"${item.ref_date || ''}"`,
    `"${item.floor || ''}"`,
    Number(item.expected_qty) || 0,
    Number(item.received_qty) || 0,
    Number(item.dispatch_qty) || 0,
    `"${(item.remarks || '').replace(/"/g, '""')}"`
  ]);
  const fileName = isFilterActive ? "Pending_Styles_Zero_Challan_Filtered.csv" : "Pending_Styles_Zero_Challan.csv";
  downloadCSV(fileName, [headers, ...rows]);
  showToast(`Exported ${rows.length} pending styles to CSV`, "success");
}

// -------------------------------------------------------------
// TAB 4: DAILY FINAL STYLE REPORT (Strict Style + Category)
// -------------------------------------------------------------
function initFinalStyleView() {
  const datePicker = document.getElementById("report-date-picker");
  if (datePicker) {
    datePicker.value = window.db.getReportDate();
    updateDateDisplay(datePicker.value);

    const onDateChange = async (e) => {
      const selectedDate = e.target.value;
      if (!selectedDate) return;
      window.db.setReportDate(selectedDate);
      updateDateDisplay(selectedDate);
      if (typeof window.db.loadFinalStylesForDate === "function") {
        await window.db.loadFinalStylesForDate(selectedDate);
      }
      renderFinalStyleSheet();
      updateDailySheetArrivalsBanner();
    };

    datePicker.addEventListener("change", onDateChange);
    datePicker.addEventListener("input", onDateChange);
  }

  const btnClearDaily = document.getElementById("btn-clear-daily-sheet");
  if (btnClearDaily) {
    btnClearDaily.addEventListener("click", clearDailySheetAction);
  }

  const dailySearchInp = document.getElementById("daily-search-input");
  const debouncedRenderDaily = debounce(() => renderFinalStyleSheet(), 120);
  if (dailySearchInp) {
    dailySearchInp.addEventListener("input", () => debouncedRenderDaily());
  }
  document.getElementById("btn-clear-daily-filter")?.addEventListener("click", () => {
    if (dailySearchInp) dailySearchInp.value = "";
    renderFinalStyleSheet();
  });

  // Live Style Code autocomplete & category update for Daily Sheet quick add
  const quickStyleInput = document.getElementById("quick-style-input");
  const quickSelect = document.getElementById("quick-style-select"); // backward compatibility if present

  const handleQuickStyleChange = (val) => {
    const selectedCode = (val || "").trim().toUpperCase();
    if (selectedCode) {
      const categories = window.db.getCategoriesForStyle(selectedCode);
      const catSelect = document.getElementById("quick-category-select");
      if (catSelect && categories.length > 0) {
        catSelect.value = categories[0];
      }
    }
  };

  if (quickStyleInput) {
    attachUppercaseInputHandler("quick-style-input");
    quickStyleInput.addEventListener("input", (e) => handleQuickStyleChange(e.target.value));
    quickStyleInput.addEventListener("change", (e) => handleQuickStyleChange(e.target.value));
  }
  if (quickSelect) {
    quickSelect.addEventListener("change", (e) => handleQuickStyleChange(e.target.value));
  }

  // Add to daily sheet button (Strict Duplication Prevention)
  document.getElementById("btn-add-final-style")?.addEventListener("click", () => {
    const styleInp = document.getElementById("quick-style-input");
    const styleSelect = document.getElementById("quick-style-select");
    const catSelect = document.getElementById("quick-category-select");
    const remarksInput = document.getElementById("quick-remarks-input");

    const code = (styleInp ? styleInp.value : (styleSelect ? styleSelect.value : "")).trim().toUpperCase();
    const cat = catSelect?.value?.trim() || "Shirt";
    const remarks = toProperCase(remarksInput?.value?.trim() || "");

    if (!code) {
      showToast("Please enter or select a Style Code first!", "error");
      styleInp?.focus();
      return;
    }

    const res = window.db.addFinalStyle(code, cat, remarks);
    if (res && res.isNew) {
      pushAddRecordHistory(`Add Daily Style (${code})`, "final_style", {
        style_code: code,
        category: cat,
        time_remarks: remarks,
        report_date: window.db.getReportDate() || new Date().toISOString().split("T")[0]
      });
    }
    renderFinalStyleSheet();
    updateDailySheetArrivalsBanner();

    if (res && res.isNew === false) {
      showToast(`Style "${code}" (${cat}) pehle se Daily Sheet mein mojood hai (Duplicate add nahi kiya gaya).`, "info");
    } else {
      showToast(`✓ Style "${code}" (${cat}) Daily Sheet mein add ho gaya!`);
    }

    if (styleInp) {
      styleInp.value = "";
      styleInp.focus();
    }
    if (remarksInput) remarksInput.value = "";
  });

  // Auto-populate active styles with pending H-Emb balance
  document.getElementById("btn-auto-populate-active")?.addEventListener("click", () => {
    const master = window.db.getMasterInventory();
    const activeStyles = master.filter(m => m.balance_from_hemb > 0);

    if (activeStyles.length === 0) {
      showToast("No active styles with pending H-Emb balance found.", "info");
      return;
    }

    const currentFinal = window.db.getFinalStyles();
    let addedCount = 0;

    activeStyles.forEach(s => {
      // STRICT MATCH on both style_code AND category
      const alreadyInSheet = currentFinal.some(f =>
        (f.style_code || "").trim().toUpperCase() === (s.style_code || "").trim().toUpperCase() &&
        (f.category || "Shirt").trim().toUpperCase() === (s.category || "Shirt").trim().toUpperCase()
      );
      if (!alreadyInSheet) {
        const res = window.db.addFinalStyle(s.style_code, s.category, s.remarks || "");
        if (res && res.isNew) addedCount++;
      }
    });

    renderFinalStyleSheet();
    updateDailySheetArrivalsBanner();
    showToast(`Added ${addedCount} active running styles to Daily Sheet! (Duplicates skipped)`);
  });

  // Print button
  document.getElementById("btn-print-report")?.addEventListener("click", () => {
    openPrintStudio("daily");
  });

  // Export report
  document.getElementById("btn-export-final-csv")?.addEventListener("click", exportFinalStylesToCSV);
}

function updateDateDisplay(dateStr) {
  if (!dateStr) return;
  const parts = dateStr.split("-");
  if (parts.length === 3) {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const monthName = months[parseInt(parts[1], 10) - 1] || parts[1];
    const formatted = `${parts[2]}-${monthName}-${parts[0]}`;
    document.getElementById("report-formatted-date").textContent = formatted;
    document.getElementById("print-date-display").textContent = `Date: ${formatted}`;
  }
}

function setQuickRemark(tag) {
  const input = document.getElementById("quick-remarks-input");
  if (input) {
    input.value = toProperCase(tag);
    input.focus();
  }
}

function getFilteredDailyStyles(searchOverride = undefined) {
  const dailyQuery = searchOverride !== undefined
    ? String(searchOverride || "").trim()
    : (document.getElementById("daily-search-input")?.value || "").trim();
  const allList = window.db?.getFinalStyles ? window.db.getFinalStyles() : [];
  if (!dailyQuery) return { list: allList, allList, dailyQuery: "" };

  const filtered = allList.filter(item => {
    const resolvedCont = resolveLogContractor(item);
    return matchesMultiStyleSearch(dailyQuery, [
      item.style_code,
      item.category,
      item.contractor_name,
      resolvedCont,
      item.remarks,
      item.time_remarks
    ]);
  });
  return { list: filtered, allList, dailyQuery };
}

function renderFinalStyleSheet() {
  const tbody = document.getElementById("tbody-final-styles");
  const tfoot = document.getElementById("tfoot-final-styles");
  if (!tbody) return;

  const canEdit = window.db.canUserPerformAction("can_edit");
  const canDelete = window.db.canUserPerformAction("can_delete");

  const { list, allList, dailyQuery } = getFilteredDailyStyles();

  const totalFilteredCount = list.length;
  const displayLimit = dailyQuery ? 500 : 50;
  const displayList = list.slice(0, displayLimit);

  const finalBadge = document.getElementById("final-records-badge");
  if (finalBadge) {
    if (dailyQuery) {
      finalBadge.textContent = `Filtered: ${totalFilteredCount} of ${allList.length} styles`;
    } else if (totalFilteredCount > displayLimit) {
      finalBadge.textContent = `Showing 50 of ${totalFilteredCount} styles`;
    } else {
      finalBadge.textContent = `${totalFilteredCount} Active Styles`;
    }
  }
  updateMultiStyleButtonBadges();

  if (list.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="11" style="text-align: center; padding: 2.5rem; color: var(--text-muted);">
          ${dailyQuery ? `No daily sheet styles match "${escapeHtml(dailyQuery)}".` : `No styles added to this sheet yet. Select a Style Code & Category above or click <strong>"Auto-Add Active Styles"</strong>.`}
        </td>
      </tr>
    `;
    if (tfoot) tfoot.innerHTML = "";
    renderContractorSummarySidebar();
    return;
  }

  let totalCut = 0;
  let totalRec = 0;
  let totalBalStock = 0;
  let totalDisHemb = 0;
  let totalBalHemb = 0;

  tbody.innerHTML = displayList.map((item, index) => {
    const cut = Number(item.cut_qty) || 0;
    const rec = Number(item.received_qty) || 0;
    const balStock = Number(item.balance_from_stock) || 0;
    const disQty = Number(item.dispatch_from_hemb) || 0;
    const balHemb = Number(item.balance_from_hemb) || 0;

    totalCut += cut;
    totalRec += rec;
    totalBalStock += balStock;
    totalDisHemb += disQty;
    totalBalHemb += balHemb;

    const balStockClass = balStock > 0 ? "balance-highlight-pink" : "";
    const balHembClass = balHemb > 0 ? "balance-highlight-pink" : "";

    const explicitCont = (item.contractor_name || "").trim();
    const distInfo = (!explicitCont || explicitCont === "-")
      ? window.db.getContractorForStyle(item.style_code, item.category)
      : null;
    const displayCont = (explicitCont && explicitCont !== "-")
      ? explicitCont
      : ((distInfo && distInfo.contractor_name) ? distInfo.contractor_name : "-");

    const masterItem = window.db.findMasterByStyleAndCategory(item.style_code, item.category);
    let finalOdBadge = "";
    if (masterItem && masterItem.overdue_info && (balHemb > 0 || balStock > 0)) {
      const clickableAttr = canEdit ? `onclick="openUpdateDeadlineModal(${masterItem.id})" style="cursor: pointer; font-size: 0.65rem; padding: 1px 4px; margin-top: 2px;"` : `style="font-size: 0.65rem; padding: 1px 4px; margin-top: 2px;"`;
      if (masterItem.overdue_info.status === "overdue") {
        finalOdBadge = `<span class="badge-tag rose inline" style="font-size: 0.65rem; padding: 1px 4px; margin-top: 2px;" title="Overdue">${masterItem.overdue_info.badgeText}</span>`;
        finalOdBadge = `<button type="button" class="badge-tag rose inline" ${clickableAttr} title="Overdue! Click to update due date">${masterItem.overdue_info.badgeText}</button>`;
      } else if (masterItem.overdue_info.status === "due_soon" || masterItem.overdue_info.status === "due_today") {
        finalOdBadge = `<span class="badge-tag amber inline" style="font-size: 0.65rem; padding: 1px 4px; margin-top: 2px;" title="Due Soon">${masterItem.overdue_info.badgeText}</span>`;
        finalOdBadge = `<button type="button" class="badge-tag amber inline" ${clickableAttr} title="Due Soon! Click to update due date">${masterItem.overdue_info.badgeText}</button>`;
      } else if (masterItem.target_date) {
        finalOdBadge = `<button type="button" class="badge-tag inline" ${clickableAttr} title="Target Due Date: ${escapeHtml(masterItem.target_date)}">${masterItem.overdue_info.badgeText}</button>`;
      }
    }

    let dueDateActionBtn = "";
    if (canEdit && masterItem) {
      let btnLabel = "📅 Set Due Date";
      let btnStyle = "color: #38bdf8; border-color: rgba(56, 189, 248, 0.35); padding: 2px 7px; font-size: 0.72rem; font-weight: 700;";
      let btnTitle = "Click to set delivery due date";

      if (masterItem.target_date) {
        const parts = String(masterItem.target_date).split("-");
        const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const shortDate = parts.length === 3
          ? `${parts[2]}-${months[parseInt(parts[1], 10) - 1] || parts[1]}`
          : masterItem.target_date;
        btnLabel = `📅 ${shortDate}`;
        btnTitle = `Due Date: ${masterItem.target_date} (Click to update)`;
        if (masterItem.overdue_info?.status === "overdue" && (balHemb > 0 || balStock > 0)) {
          btnStyle = "color: #f43f5e; border-color: rgba(244, 63, 94, 0.45); background: rgba(244, 63, 94, 0.08); padding: 2px 7px; font-size: 0.72rem; font-weight: 700;";
        } else if ((masterItem.overdue_info?.status === "due_soon" || masterItem.overdue_info?.status === "due_today") && (balHemb > 0 || balStock > 0)) {
          btnStyle = "color: #f59e0b; border-color: rgba(245, 158, 11, 0.45); background: rgba(245, 158, 11, 0.08); padding: 2px 7px; font-size: 0.72rem; font-weight: 700;";
        } else {
          btnStyle = "color: #10b981; border-color: rgba(16, 185, 129, 0.4); background: rgba(16, 185, 129, 0.08); padding: 2px 7px; font-size: 0.72rem; font-weight: 700;";
        }
      }

      dueDateActionBtn = `
        <button type="button" class="btn btn-secondary btn-sm" style="${btnStyle}" onclick="openUpdateDeadlineModal(${masterItem.id})" title="${escapeHtml(btnTitle)}">
          ${escapeHtml(btnLabel)}
        </button>`;
    }

    const editBtn = (canEdit && masterItem)
      ? `<button type="button" class="btn btn-secondary btn-sm" style="padding: 2px 8px; font-size: 0.72rem; font-weight: 600;" onclick="editMasterEntry(${masterItem.id}, 'daily')" title="Edit style entry in Master">✏️ Edit</button>`
      : '';
    const deleteBtn = canDelete
      ? `<button type="button" class="btn btn-secondary btn-sm" style="color: var(--accent-rose); padding: 2px 7px; font-size: 0.72rem; font-weight: 700;" onclick="removeFinalStyleRow(${item.s_no})" title="Remove from Daily Sheet">✕</button>`
      : '';

    return `
      <tr>
        <td style="text-align: center; font-weight: 700; font-family: var(--font-mono); color: var(--text-muted);">${item.s_no || index + 1}</td>
        <td>
          <div style="display: flex; flex-direction: column; align-items: flex-start; gap: 2px;">
            <span class="style-code-badge">${escapeHtml(item.style_code)}</span>
            ${finalOdBadge}
          </div>
        </td>
        <td><span class="badge-tag inline">${escapeHtml(item.category)}</span></td>
        <td style="font-weight: 600;">
          <span class="contractor-tag">
            <span class="avatar-dot"></span>
            ${escapeHtml(displayCont)}
          </span>
        </td>
        <td style="font-weight: 700; font-family: var(--font-mono); text-align: right;">${cut.toLocaleString()}</td>
        <td style="font-weight: 600; font-family: var(--font-mono); text-align: right;">${rec.toLocaleString()}</td>
        <td class="${balStockClass}" style="text-align: right; font-family: var(--font-mono);">${balStock.toLocaleString()}</td>
        <td style="text-align: right; font-family: var(--font-mono); font-weight: 700; color: #818cf8; background: rgba(99, 102, 241, 0.05);">${disQty.toLocaleString()}</td>
        <td class="${balHembClass}" style="text-align: right; font-family: var(--font-mono);">${balHemb.toLocaleString()}</td>
        <td style="min-width: 220px;">
          <input 
            type="text" 
            class="inline-remark-input final-style-remark" 
            data-index="${index}"
            data-sno="${item.s_no}"
            value="${escapeHtml(toProperCase(item.time_remarks || ''))}" 
            placeholder="${canEdit ? 'Type remarks here (Enter for next row)...' : 'Read only'}" 
            ${!canEdit ? 'disabled' : ''}
            oninput="handleFinalStyleRemarkInput(this)"
            onchange="updateFinalStyleRemark(${item.s_no}, this.value)"
            onblur="updateFinalStyleRemark(${item.s_no}, this.value)"
            onkeydown="handleFinalStyleRemarkKey(event, ${index}, ${item.s_no})"
          >
        </td>
        <td style="text-align: center; white-space: nowrap;">
          <div style="display: flex; align-items: center; justify-content: center; gap: 0.35rem;">
            ${dueDateActionBtn}
            ${editBtn}
            ${deleteBtn}
            ${(!dueDateActionBtn && !editBtn && !deleteBtn) ? `<span style="color: var(--text-faint); font-size: 0.75rem;">—</span>` : ''}
          </div>
        </td>
      </tr>
    `;
  }).join("");

  if (tfoot) {
    tfoot.innerHTML = `
      <tr>
        <td colspan="4" style="text-align: right; text-transform: uppercase; letter-spacing: 0.05em; font-size: 0.8rem; padding: 0.85rem 1rem;">Total Styles (${list.length}):</td>
        <td style="text-align: right; font-family: var(--font-mono);">${totalCut.toLocaleString()}</td>
        <td style="text-align: right; font-family: var(--font-mono);">${totalRec.toLocaleString()}</td>
        <td style="text-align: right; font-family: var(--font-mono);">${totalBalStock.toLocaleString()}</td>
        <td style="text-align: right; font-family: var(--font-mono); font-weight: 700; color: #818cf8;">${totalDisHemb.toLocaleString()}</td>
        <td style="text-align: right; font-family: var(--font-mono); color: var(--accent-rose);">${totalBalHemb.toLocaleString()}</td>
        <td colspan="2"></td>
      </tr>
    `;
  }

  renderContractorSummarySidebar();
  updateDailySheetArrivalsBanner();
}

function updateFinalStyleRemark(sNo, val) {
  if (!window.db.canUserPerformAction("can_edit")) {
    showToast("Permission Denied: You do not have permission to edit remarks.", "error");
    return;
  }
  const prevItem = window.db.getFinalStyles().find(f => f.s_no === sNo);
  const prevRemark = prevItem ? (prevItem.time_remarks || "") : "";
  const formatted = toProperCase(val);
  const inputEl = document.querySelector(`.final-style-remark[data-sno="${sNo}"]`);
  if (inputEl && inputEl.value !== formatted) {
    inputEl.value = formatted;
  }
  window.db.updateFinalStyleRemarks(sNo, formatted);
  if (prevItem && prevRemark !== formatted) {
    const targetCode = (prevItem.style_code || "").trim().toUpperCase();
    const targetCat = (prevItem.category || "Shirt").trim().toUpperCase();
    const findSNo = () => {
      const hit = (window.db.getFinalStyles() || []).find(f =>
        (f.style_code || "").trim().toUpperCase() === targetCode &&
        (f.category || "Shirt").trim().toUpperCase() === targetCat
      );
      return hit ? hit.s_no : sNo;
    };
    window.undoRedoManager?.record({
      label: `Daily Remark (${targetCode})`,
      undo: () => { window.db.updateFinalStyleRemarks(findSNo(), prevRemark); },
      redo: () => { window.db.updateFinalStyleRemarks(findSNo(), formatted); }
    });
  }
}
window.updateFinalStyleRemark = updateFinalStyleRemark;

function handleFinalStyleRemarkInput(el) {
  if (!el) return;
  const start = el.selectionStart;
  const end = el.selectionEnd;
  const oldVal = el.value;
  const proper = toProperCase(oldVal);
  if (oldVal !== proper) {
    el.value = proper;
    if (start !== null && end !== null) {
      el.setSelectionRange(start, end);
    }
  }
}
window.handleFinalStyleRemarkInput = handleFinalStyleRemarkInput;

function handleFinalStyleRemarkKey(e, index, sNo) {
  if (e.key === "Enter") {
    e.preventDefault();
    const formatted = toProperCase(e.target.value);
    e.target.value = formatted;
    updateFinalStyleRemark(sNo, formatted);
    const allInputs = document.querySelectorAll("#tbody-final-styles .final-style-remark");
    if (allInputs && index + 1 < allInputs.length) {
      allInputs[index + 1].focus();
      allInputs[index + 1].select();
    } else {
      e.target.blur();
    }
  } else if (e.key === "ArrowDown") {
    const allInputs = document.querySelectorAll("#tbody-final-styles .final-style-remark");
    if (allInputs && index + 1 < allInputs.length) {
      e.preventDefault();
      const formatted = toProperCase(e.target.value);
      e.target.value = formatted;
      updateFinalStyleRemark(sNo, formatted);
      allInputs[index + 1].focus();
      allInputs[index + 1].select();
    }
  } else if (e.key === "ArrowUp") {
    const allInputs = document.querySelectorAll("#tbody-final-styles .final-style-remark");
    if (allInputs && index > 0) {
      e.preventDefault();
      const formatted = toProperCase(e.target.value);
      e.target.value = formatted;
      updateFinalStyleRemark(sNo, formatted);
      allInputs[index - 1].focus();
      allInputs[index - 1].select();
    }
  }
}
window.handleFinalStyleRemarkKey = handleFinalStyleRemarkKey;

function removeFinalStyleRow(sNo) {
  if (!window.db.canUserPerformAction("can_delete")) {
    showToast("Permission Denied: You do not have permission to remove rows.", "error");
    return;
  }
  const item = window.db.getFinalStyles().find(f => f.s_no === sNo);
  const desc = item ? `Style ${item.style_code} [${item.category}]` : `Row #${sNo}`;
  if (confirm(`Move ${desc} from Daily Sheet to Trash?\nYou can restore it anytime from the Trash tab.`)) {
    window.db.removeFinalStyle(sNo);
    const trashItem = item ? (window.db.getTrashItems() || []).find(t =>
      t.entity_type === "final_style" &&
      (t.data?.style_code || "").trim().toUpperCase() === (item.style_code || "").trim().toUpperCase() &&
      (t.data?.category || "Shirt").trim().toUpperCase() === (item.category || "Shirt").trim().toUpperCase()
    ) : null;
    if (trashItem) {
      pushTrashDeleteHistory(`Delete Daily Style (${item.style_code})`, trashItem, () => {
        const cur = (window.db.getFinalStyles() || []).find(f =>
          (f.style_code || "").trim().toUpperCase() === (item.style_code || "").trim().toUpperCase() &&
          (f.category || "Shirt").trim().toUpperCase() === (item.category || "Shirt").trim().toUpperCase()
        );
        if (cur) window.db.removeFinalStyle(cur.s_no);
        return (window.db.getTrashItems() || []).find(t =>
          t.entity_type === "final_style" &&
          (t.data?.style_code || "").trim().toUpperCase() === (item.style_code || "").trim().toUpperCase()
        );
      });
    }
    renderAll();
    showToast("Style moved from Daily Sheet to Trash.", "info");
  }
}

async function clearDailySheetAction() {
  if (!window.db.canUserPerformAction("can_delete")) {
    showToast("Permission Denied: You do not have permission to delete data.", "error");
    return;
  }

  const currentDate = window.db.getReportDate() || new Date().toISOString().split("T")[0];
  const currentList = window.db.getFinalStyles() || [];

  if (currentList.length === 0) {
    const wipeAll = confirm(
      `Current Daily Sheet (${currentDate}) is already empty.\n\n` +
      `Do you want to permanently delete ALL styles across ALL dates from the Neon Cloud final_style_report table?`
    );
    if (wipeAll) {
      await window.db.clearAllFinalStylesFromNeon();
      renderAll();
      showToast("All final style records wiped from Neon Cloud table!", "info");
    }
    return;
  }

  const choice = confirm(
    `⚠️ DELETE DAILY SHEET DATA\n\n` +
    `• Click [OK] to delete all ${currentList.length} styles from this sheet (${currentDate}) and move them to Trash.\n` +
    `• Click [Cancel] if you want to wipe the ENTIRE final_style_report table across ALL dates from Neon.`
  );

  if (choice) {
    await window.db.clearFinalStylesForDate(currentDate);
    renderAll();
    showToast(`Daily Sheet data for ${currentDate} cleared and moved to Trash.`, "info");
  } else {
    const wipeAll = confirm(
      `⚠️ WIPE ENTIRE FINAL STYLE CLOUD TABLE?\n\n` +
      `Are you sure you want to permanently delete ALL styles across ALL dates from the Neon Cloud final_style_report table?\n\n` +
      `This action cannot be undone.`
    );
    if (wipeAll) {
      await window.db.clearAllFinalStylesFromNeon();
      renderAll();
      showToast("All final style records wiped from Neon Cloud table!", "info");
    }
  }
}
window.clearDailySheetAction = clearDailySheetAction;

function renderContractorSummarySidebar() {
  const container = document.getElementById("contractor-summary-list");
  const countBadge = document.getElementById("cont-summary-count");
  if (!container) return;

  const summaries = window.db.getContractorSummaries();
  const activeWithBalance = summaries.filter(c => c.balanceInHemb > 0);

  if (countBadge) {
    countBadge.textContent = `${activeWithBalance.length} Active Conts`;
  }

  if (activeWithBalance.length === 0) {
    container.innerHTML = `<div style="font-size: 0.8rem; color: var(--text-muted); text-align: center; padding: 1.5rem;">No contractors with pending embroidery balance.</div>`;
    return;
  }

  container.innerHTML = activeWithBalance.map(c => `
    <div class="summary-item">
      <div>
        <div style="font-weight: 700; font-size: 0.875rem;">${escapeHtml(c.name)}</div>
        <div style="font-size: 0.725rem; color: var(--text-faint);">${c.styleCount || 0} Styles | Cut: ${(c.totalCut || 0).toLocaleString()}</div>
      </div>
      <div style="text-align: right;">
        <div style="font-weight: 800; font-family: var(--font-mono); color: var(--accent-rose); font-size: 0.95rem;">
          ${(c.balanceInHemb || 0).toLocaleString()}
        </div>
        <div style="font-size: 0.7rem; color: var(--text-muted);">Pcs in H-Emb</div>
      </div>
    </div>
  `).join("");
}

// ==============================================================
// DAILY INWARD ARRIVALS & BALANCE TRACKER CONTROLLER
// ==============================================================
let _currentArrivalsDate = "";
let _arrivalsFilterQuery = "";

function initDailyArrivalsTracker() {
  const modalDateInput = document.getElementById("arrivals-modal-date");
  const modalSearchInput = document.getElementById("arrivals-modal-search");
  const reportDatePicker = document.getElementById("report-date-picker");

  // Set default date to reportDatePicker value or today
  const todayStr = new Date().toISOString().slice(0, 10);
  _currentArrivalsDate = reportDatePicker?.value || todayStr;
  if (modalDateInput) modalDateInput.value = _currentArrivalsDate;

  // Open modal buttons
  document.getElementById("btn-open-daily-arrivals")?.addEventListener("click", () => {
    openDailyArrivalsModal();
  });
  document.getElementById("btn-banner-open-arrivals")?.addEventListener("click", () => {
    openDailyArrivalsModal();
  });
  document.getElementById("btn-rec-open-arrivals")?.addEventListener("click", () => {
    openDailyArrivalsModal();
  });
  document.getElementById("dash-act-daily-arrivals")?.addEventListener("click", () => {
    openDailyArrivalsModal();
  });

  // Date input change in modal
  modalDateInput?.addEventListener("change", (e) => {
    _currentArrivalsDate = e.target.value;
    renderDailyArrivalsModal();
    updateDailySheetArrivalsBanner();
  });

  // Search input in modal
  modalSearchInput?.addEventListener("input", (e) => {
    _arrivalsFilterQuery = e.target.value.trim().toLowerCase();
    renderDailyArrivalsModal();
  });

  // Quick date shortcuts in modal
  document.getElementById("btn-arrivals-quick-today")?.addEventListener("click", () => {
    const today = new Date().toISOString().slice(0, 10);
    _currentArrivalsDate = today;
    if (modalDateInput) modalDateInput.value = today;
    renderDailyArrivalsModal();
    updateDailySheetArrivalsBanner();
  });

  document.getElementById("btn-arrivals-quick-yesterday")?.addEventListener("click", () => {
    const yest = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    _currentArrivalsDate = yest;
    if (modalDateInput) modalDateInput.value = yest;
    renderDailyArrivalsModal();
    updateDailySheetArrivalsBanner();
  });

  document.getElementById("btn-arrivals-quick-latest")?.addEventListener("click", () => {
    const rep = window.db.getArrivalsReportByDate("");
    if (rep && rep.availableDates && rep.availableDates.length > 0) {
      _currentArrivalsDate = rep.availableDates[0];
      if (modalDateInput) modalDateInput.value = _currentArrivalsDate;
      renderDailyArrivalsModal();
      updateDailySheetArrivalsBanner();
      showToast(`Latest receiving date: ${_currentArrivalsDate}`);
    } else {
      showToast("No receiving dates recorded yet.", "info");
    }
  });

  // Bulk add to Daily Sheet from modal
  document.getElementById("btn-arrivals-bulk-add")?.addEventListener("click", () => {
    addIncomingArrivalsToDailySheet(true);
  });

  // One-click add all from Daily Sheet banner
  document.getElementById("btn-banner-auto-add-arrivals")?.addEventListener("click", () => {
    addIncomingArrivalsToDailySheet(true);
  });

  // "Daily Sheet Par Jayein" in modal footer
  document.getElementById("btn-arrivals-go-to-sheet")?.addEventListener("click", () => {
    closeModal("modal-daily-arrivals");
    switchTab("final-style");
  });

  // When the Daily Sheet date picker changes, synchronize arrivals banner
  reportDatePicker?.addEventListener("change", (e) => {
    if (e.target.value) {
      _currentArrivalsDate = e.target.value;
      if (modalDateInput) modalDateInput.value = _currentArrivalsDate;
      updateDailySheetArrivalsBanner();
    }
  });

  // Initial banner update
  updateDailySheetArrivalsBanner();
}

function openDailyArrivalsModal() {
  const reportDatePicker = document.getElementById("report-date-picker");
  const modalDateInput = document.getElementById("arrivals-modal-date");
  if (reportDatePicker && reportDatePicker.value) {
    _currentArrivalsDate = reportDatePicker.value;
  } else if (!_currentArrivalsDate) {
    _currentArrivalsDate = new Date().toISOString().slice(0, 10);
  }

  if (modalDateInput) modalDateInput.value = _currentArrivalsDate;
  openModal("modal-daily-arrivals");
  renderDailyArrivalsModal();
}

function renderDailyArrivalsModal() {
  const rep = window.db.getArrivalsReportByDate(_currentArrivalsDate);
  const kpiContainer = document.getElementById("arrivals-kpi-container");
  const tbody = document.getElementById("tbody-daily-arrivals");
  const tfoot = document.getElementById("tfoot-daily-arrivals");
  const badgeCount = document.getElementById("badge-incoming-arrivals-count");

  if (badgeCount) {
    badgeCount.textContent = rep.totalStylesCount;
  }

  // 1. Render 6 KPI Summary Cards
  if (kpiContainer) {
    kpiContainer.innerHTML = `
      <div class="dash-kpi-card" style="padding: 0.85rem; border: 1px solid var(--border-color); background: var(--bg-card);">
        <div class="dash-kpi-top">
          <span class="dash-kpi-label">Styles on Date</span>
          <div class="dash-kpi-icon amber" style="width: 28px; height: 28px; font-size: 0.9rem;">🏷️</div>
        </div>
        <div class="dash-kpi-num text-amber" style="font-size: 1.45rem;">${rep.totalStylesCount}</div>
        <div class="dash-kpi-bottom">
          <span class="dash-kpi-pill amber">${rep.missingFromDailySheetCount} Not in Sheet</span>
        </div>
      </div>

      <div class="dash-kpi-card" style="padding: 0.85rem; border: 1px solid var(--border-color); background: var(--bg-card);">
        <div class="dash-kpi-top">
          <span class="dash-kpi-label">Received on Date</span>
          <div class="dash-kpi-icon emerald" style="width: 28px; height: 28px; font-size: 0.9rem;">📥</div>
        </div>
        <div class="dash-kpi-num text-emerald" style="font-size: 1.45rem;">${rep.totalDatePcs.toLocaleString()}</div>
        <div class="dash-kpi-bottom">
          <span class="dash-kpi-pill emerald">Date Inward</span>
        </div>
      </div>

      <div class="dash-kpi-card" style="padding: 0.85rem; border: 1px solid var(--border-color); background: var(--bg-card);">
        <div class="dash-kpi-top">
          <span class="dash-kpi-label">Total Received</span>
          <div class="dash-kpi-icon emerald" style="width: 28px; height: 28px; font-size: 0.9rem;">📊</div>
        </div>
        <div class="dash-kpi-num" style="font-size: 1.45rem; color: #10b981;">${rep.totalCumulativeReceived.toLocaleString()}</div>
        <div class="dash-kpi-bottom">
          <span class="dash-kpi-hint">Total: ${rep.totalCutPcs.toLocaleString()} Cut</span>
        </div>
      </div>

      <div class="dash-kpi-card" style="padding: 0.85rem; border: 1px solid var(--border-color); background: var(--bg-card);">
        <div class="dash-kpi-top">
          <span class="dash-kpi-label">Dispatched Units</span>
          <div class="dash-kpi-icon cyan" style="width: 28px; height: 28px; font-size: 0.9rem;">📤</div>
        </div>
        <div class="dash-kpi-num" style="font-size: 1.45rem; color: #06b6d4;">${(rep.totalDispatchedPcs || 0).toLocaleString()}</div>
        <div class="dash-kpi-bottom">
          <span class="dash-kpi-pill cyan">Unit Dispatch</span>
        </div>
      </div>

      <div class="dash-kpi-card" style="padding: 0.85rem; border: 1px solid var(--border-color); background: var(--bg-card);">
        <div class="dash-kpi-top">
          <span class="dash-kpi-label">Stock In-House</span>
          <div class="dash-kpi-icon amber" style="width: 28px; height: 28px; font-size: 0.9rem;">📦</div>
        </div>
        <div class="dash-kpi-num text-amber" style="font-size: 1.45rem;">${(rep.totalStockBalancePcs || 0).toLocaleString()}</div>
        <div class="dash-kpi-bottom">
          <span class="dash-kpi-pill amber">Factory Stock</span>
        </div>
      </div>

      <div class="dash-kpi-card highlight-rose" style="padding: 0.85rem; border: 1px solid rgba(244, 63, 94, 0.3); background: var(--bg-card);">
        <div class="dash-kpi-top">
          <span class="dash-kpi-label">Pending from Stock</span>
          <div class="dash-kpi-icon rose" style="width: 28px; height: 28px; font-size: 0.9rem;">⏳</div>
        </div>
        <div class="dash-kpi-num text-rose" style="font-size: 1.45rem;">${rep.totalPendingPieces.toLocaleString()}</div>
        <div class="dash-kpi-bottom">
          <span class="dash-kpi-pill rose">Cut - Received</span>
        </div>
      </div>
    `;
  }

  // Filter list by search query if any
  let displayList = rep.styles;
  if (_arrivalsFilterQuery) {
    displayList = displayList.filter(s =>
      s.style_code.toLowerCase().includes(_arrivalsFilterQuery) ||
      s.category.toLowerCase().includes(_arrivalsFilterQuery) ||
      s.contractors.toLowerCase().includes(_arrivalsFilterQuery) ||
      s.challans.toLowerCase().includes(_arrivalsFilterQuery)
    );
  }

  // 2. Render Table Body
  if (!tbody) return;

  if (displayList.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="11" style="text-align: center; padding: 2.5rem 1rem; color: var(--text-muted);">
          <div style="font-size: 2rem; margin-bottom: 0.5rem;">📭</div>
          <strong style="font-size: 0.95rem; color: var(--text-main);">No receiving entries found for date (${rep.targetDate}).</strong>
          <p style="margin: 0.5rem 0 1rem 0; font-size: 0.8rem;">
            Select another date from above or click 'Latest Arrival'.
          </p>
          ${rep.availableDates.length > 0 ? `
            <div style="display: flex; gap: 0.4rem; justify-content: center; flex-wrap: wrap;">
              <span style="font-size: 0.78rem; align-self: center; color: var(--text-muted);">Available Dates:</span>
              ${rep.availableDates.slice(0, 6).map(d => `
                <button type="button" class="btn btn-secondary btn-xs" onclick="selectArrivalsDate('${d}')">${d}</button>
              `).join("")}
            </div>
          ` : ''}
        </td>
      </tr>
    `;
    if (tfoot) tfoot.innerHTML = "";
    return;
  }

  let sumDatePcs = 0;
  let sumCut = 0;
  let sumRec = 0;
  let sumDis = 0;
  let sumStockBal = 0;
  let sumPending = 0;

  tbody.innerHTML = displayList.map((item, idx) => {
    sumDatePcs += item.date_received_qty;
    sumCut += item.cut_qty;
    sumRec += item.total_received;
    sumDis += (item.total_dispatched || 0);
    sumStockBal += (item.balance_from_stock || 0);
    if (item.balance_pending > 0) sumPending += item.balance_pending;

    let pendingBadge = "";
    if (item.balance_pending > 0) {
      pendingBadge = `<span class="badge-tag" style="background: rgba(239, 68, 68, 0.15); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.35); font-weight: 800; font-family: var(--font-mono); font-size: 0.82rem;">${item.balance_pending.toLocaleString()} Pending</span>`;
    } else if (item.balance_pending === 0) {
      pendingBadge = `<span class="badge-tag" style="background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.35); font-weight: 700; font-size: 0.78rem;">✓ Complete (0)</span>`;
    } else {
      pendingBadge = `<span class="badge-tag" style="background: rgba(59, 130, 246, 0.15); color: #60a5fa; border: 1px solid rgba(59, 130, 246, 0.35); font-weight: 700; font-size: 0.78rem;">+${Math.abs(item.balance_pending)} Excess</span>`;
    }

    let statusCol = "";
    if (item.in_daily_sheet) {
      statusCol = `
        <span style="color: #10b981; font-size: 0.8rem; font-weight: 700; display: inline-flex; align-items: center; justify-content: center; gap: 4px; padding: 4px 8px; background: rgba(16, 185, 129, 0.1); border-radius: var(--radius-sm); border: 1px solid rgba(16, 185, 129, 0.3);">
          ✓ In Daily Sheet
        </span>
      `;
    } else {
      statusCol = `
        <button type="button" class="btn btn-warning btn-xs btn-add-incoming-to-sheet" 
          data-style="${escapeHtml(item.style_code)}" 
          data-cat="${escapeHtml(item.category)}" 
          data-rec="${item.date_received_qty}"
          style="font-weight: 800; color: #000; background: linear-gradient(135deg, #f59e0b, #d97706); border: none; padding: 4px 10px; width: 100%;">
          + Add to Daily Sheet
        </button>
      `;
    }

    return `
      <tr>
        <td style="text-align: center; color: var(--text-muted); font-size: 0.8rem;">${idx + 1}</td>
        <td>
          <div style="font-weight: 800; color: var(--primary); font-family: var(--font-mono); font-size: 0.9rem;">
            ${escapeHtml(item.style_code)}
          </div>
        </td>
        <td>
          <span class="badge-tag category-badge ${item.category ? item.category.toLowerCase() : ''}" style="font-size: 0.75rem;">
            ${escapeHtml(item.category)}
          </span>
        </td>
        <td>
          <div style="font-size: 0.825rem; font-weight: 600; color: var(--text-main);">
            ${escapeHtml(item.contractors)}
          </div>
          <div style="font-size: 0.725rem; color: var(--text-muted); font-family: var(--font-mono);">
            CH: ${escapeHtml(item.challans)}
          </div>
        </td>
        <td style="text-align: right; background: rgba(245, 158, 11, 0.08);">
          <span style="font-family: var(--font-mono); font-weight: 800; font-size: 0.95rem; color: #f59e0b;">
            +${item.date_received_qty.toLocaleString()}
          </span>
        </td>
        <td style="text-align: right; font-family: var(--font-mono); font-size: 0.85rem; color: var(--text-muted);">
          ${item.cut_qty ? item.cut_qty.toLocaleString() : '-'}
        </td>
        <td style="text-align: right; background: rgba(16, 185, 129, 0.05); font-family: var(--font-mono); font-weight: 700; color: #10b981;">
          ${item.total_received.toLocaleString()}
        </td>
        <td style="text-align: right; background: rgba(6, 182, 212, 0.05); font-family: var(--font-mono); font-weight: 700; color: #06b6d4;">
          ${(item.total_dispatched || 0).toLocaleString()}
        </td>
        <td style="text-align: right; background: rgba(245, 158, 11, 0.08); font-family: var(--font-mono); font-weight: 800; color: #f59e0b; font-size: 0.92rem;">
          ${(item.balance_from_stock || 0).toLocaleString()}
        </td>
        <td style="text-align: right; background: rgba(239, 68, 68, 0.05);">
          ${pendingBadge}
        </td>
        <td style="text-align: center;">
          ${statusCol}
        </td>
      </tr>
    `;
  }).join("");

  // 3. Render Totals in tfoot
  if (tfoot) {
    tfoot.innerHTML = `
      <tr>
        <td colspan="4" style="text-align: right; text-transform: uppercase; letter-spacing: 0.05em; font-size: 0.8rem; padding: 0.85rem 1rem;">
          Total Incoming (${displayList.length} Styles):
        </td>
        <td style="text-align: right; font-family: var(--font-mono); color: #f59e0b; font-size: 0.95rem;">
          +${sumDatePcs.toLocaleString()}
        </td>
        <td style="text-align: right; font-family: var(--font-mono);">
          ${sumCut.toLocaleString()}
        </td>
        <td style="text-align: right; font-family: var(--font-mono); color: #10b981;">
          ${sumRec.toLocaleString()}
        </td>
        <td style="text-align: right; font-family: var(--font-mono); color: #06b6d4;">
          ${sumDis.toLocaleString()}
        </td>
        <td style="text-align: right; font-family: var(--font-mono); color: #f59e0b; font-weight: 800;">
          ${sumStockBal.toLocaleString()}
        </td>
        <td style="text-align: right; font-family: var(--font-mono); color: #ef4444;">
          ${sumPending.toLocaleString()} Pending
        </td>
        <td style="text-align: center;">
          <button type="button" class="btn btn-secondary btn-xs" onclick="addIncomingArrivalsToDailySheet(true)" style="font-weight: 700;">
            + Add All Missing
          </button>
        </td>
      </tr>
    `;
  }


  // 4. Attach click listeners for individual '+ Add to Daily Sheet' buttons
  tbody.querySelectorAll(".btn-add-incoming-to-sheet").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const code = e.currentTarget.getAttribute("data-style");
      const cat = e.currentTarget.getAttribute("data-cat");
      const rec = e.currentTarget.getAttribute("data-rec");

      const remark = `Rec: ${rec} pcs on ${_currentArrivalsDate}`;
      window.db.addFinalStyle(code, cat, remark);
      renderFinalStyleSheet();
      renderDailyArrivalsModal();
      updateDailySheetArrivalsBanner();
      showToast(`✓ Added ${code} (${cat}) to Daily Sheet!`);
    });
  });
}

function selectArrivalsDate(dateStr) {
  _currentArrivalsDate = dateStr;
  const modalDateInput = document.getElementById("arrivals-modal-date");
  if (modalDateInput) modalDateInput.value = dateStr;
  renderDailyArrivalsModal();
  updateDailySheetArrivalsBanner();
}

function addIncomingArrivalsToDailySheet(showFeedback = true) {
  const rep = window.db.getArrivalsReportByDate(_currentArrivalsDate);
  const missing = rep.styles.filter(s => !s.in_daily_sheet);

  if (missing.length === 0) {
    if (showFeedback) showToast("All incoming styles are already added to Daily Sheet!", "info");
    return;
  }

  let count = 0;
  missing.forEach(s => {
    const remark = `Rec: ${s.date_received_qty} pcs on ${_currentArrivalsDate}`;
    window.db.addFinalStyle(s.style_code, s.category, remark);
    count++;
  });

  renderFinalStyleSheet();
  renderDailyArrivalsModal();
  updateDailySheetArrivalsBanner();

  if (showFeedback) {
    showToast(`✓ ${count} style(s) successfully added to Daily Sheet!`);
  }
}

function updateDailySheetArrivalsBanner() {
  const reportDatePicker = document.getElementById("report-date-picker");
  const targetDate = reportDatePicker?.value || _currentArrivalsDate || new Date().toISOString().slice(0, 10);

  const rep = window.db.getArrivalsReportByDate(targetDate);
  const badgeCount = document.getElementById("badge-incoming-arrivals-count");
  const summaryText = document.getElementById("sheet-arrivals-summary-text");
  const banner = document.getElementById("daily-sheet-arrivals-banner");

  if (badgeCount) {
    badgeCount.textContent = rep.totalStylesCount;
  }

  if (summaryText) {
    if (rep.totalStylesCount === 0) {
      summaryText.innerHTML = `No inward receiving entries found for date (${targetDate}).`;
    } else {
      summaryText.innerHTML = `
        <strong>${rep.totalStylesCount} incoming styles</strong> (Total <strong>${rep.totalDatePcs.toLocaleString()} pcs</strong>). 
        ${rep.missingFromDailySheetCount > 0
          ? `<span style="color: #fbbf24; font-weight: 700;">${rep.missingFromDailySheetCount} styles not yet in Daily Sheet.</span>`
          : `<span style="color: #34d399; font-weight: 700;">✓ All incoming styles are in Daily Sheet.</span>`}
      `;
    }
  }

  if (banner) {
    banner.style.display = "flex";
  }
}

// Global window bindings for inline HTML onclick handlers
window.openDailyArrivalsModal = openDailyArrivalsModal;
window.selectArrivalsDate = selectArrivalsDate;
window.addIncomingArrivalsToDailySheet = addIncomingArrivalsToDailySheet;
window.updateDailySheetArrivalsBanner = updateDailySheetArrivalsBanner;

// -------------------------------------------------------------
// TAB 5: CONTRACTORS DIRECTORY VIEW

// -------------------------------------------------------------
// TAB 5: CONTRACTORS WORKLOAD & DIRECTORY VIEW
// -------------------------------------------------------------
let currentContractorFilterMode = "both"; // "workload", "directory", "both"

function initContractorsView() {
  document.getElementById("btn-open-new-contractor")?.addEventListener("click", () => {
    document.getElementById("form-contractor").reset();
    const title = document.getElementById("modal-cont-title");
    if (title) title.textContent = "Add New Contractor";
    const alertBox = document.getElementById("modal-cont-alert");
    if (alertBox) alertBox.style.display = "none";
    openModal("modal-contractor");
  });

  // Filter mode toggle buttons
  document.getElementById("btn-cont-mode-workload")?.addEventListener("click", () => {
    currentContractorFilterMode = "workload";
    updateContractorModeButtons();
    renderContractorsView();
  });
  document.getElementById("btn-cont-mode-directory")?.addEventListener("click", () => {
    currentContractorFilterMode = "directory";
    updateContractorModeButtons();
    renderContractorsView();
  });
  document.getElementById("btn-cont-mode-both")?.addEventListener("click", () => {
    currentContractorFilterMode = "both";
    updateContractorModeButtons();
    renderContractorsView();
  });

  const form = document.getElementById("form-contractor");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = toProperCase(document.getElementById("cont-name")?.value.trim());
      const phone = document.getElementById("cont-phone")?.value.trim();
      const status = document.getElementById("cont-status")?.value || "Active";

      if (!name) {
        showToast("Contractor Name is required!", "error");
        return;
      }

      if (/[\/\\,+&]/.test(name)) {
        showToast("Double/joint contractor names (with '/', '+', '&', ',') cannot be saved in Contractor Directory!", "error");
        return;
      }

      if (/^all\b/i.test(name)) {
        showToast("Invalid Name: Contractor name cannot start with 'ALL'!", "error");
        return;
      }

      const saveBtn = form.querySelector("button[type='submit']");
      if (saveBtn) {
        saveBtn.disabled = true;
        saveBtn.textContent = "Saving...";
      }

      try {
        const res = await window.db.addContractorWithNeon({ name, phone, status });

        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = "Save Contractor";
        }

        closeModal("modal-contractor");
        form.reset();
        renderAll();

        if (res.neonSynced) {
          showToast(`✓ Contractor "${name}" saved & synced to Neon Cloud!`);
        } else if (res.error) {
          showToast(`Contractor saved locally (Neon: ${res.error})`, "error");
        } else {
          showToast(`Contractor "${name}" saved locally!`);
        }
      } catch (err) {
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = "Save Contractor";
        }
        showToast(err.message, "error");
      }
    });
  }
}

function updateContractorModeButtons() {
  const btnWorkload = document.getElementById("btn-cont-mode-workload");
  const btnDir = document.getElementById("btn-cont-mode-directory");
  const btnBoth = document.getElementById("btn-cont-mode-both");

  if (btnWorkload) {
    if (currentContractorFilterMode === "workload") {
      btnWorkload.classList.add("active");
    } else {
      btnWorkload.classList.remove("active");
    }
  }
  if (btnDir) {
    if (currentContractorFilterMode === "directory") {
      btnDir.classList.add("active");
    } else {
      btnDir.classList.remove("active");
    }
  }
  if (btnBoth) {
    if (currentContractorFilterMode === "both") {
      btnBoth.classList.add("active");
    } else {
      btnBoth.classList.remove("active");
    }
  }
}

window.openEditContractorModal = function (name) {
  const contractors = window.db.getContractors();
  const c = contractors.find(item => (item.name || "").toLowerCase() === name.toLowerCase());
  if (!c) return;

  const form = document.getElementById("form-contractor");
  if (!form) return;
  form.reset();

  const title = document.getElementById("modal-cont-title");
  if (title) title.textContent = `Edit Contractor: ${c.name}`;

  const nameInp = document.getElementById("cont-name");
  if (nameInp) nameInp.value = c.name;

  const phoneInp = document.getElementById("cont-phone");
  if (phoneInp) phoneInp.value = c.phone || "";

  const statusInp = document.getElementById("cont-status");
  if (statusInp) statusInp.value = c.status || "Active";

  const alertBox = document.getElementById("modal-cont-alert");
  if (alertBox) alertBox.style.display = "none";

  openModal("modal-contractor");
};

function renderContractorsView() {
  const container = document.getElementById("contractors-card-grid");
  if (!container) return;

  const allWorkloads = window.db.getContractorWorkload();
  const allContractors = window.db.getContractors();

  // Filter ONLY contractors who have pending balance pieces > 0
  const activeWorkloadContractors = allWorkloads.filter(c => c.total_balance > 0);

  // Update badge counters
  const badgeWorkload = document.getElementById("badge-workload-count");
  if (badgeWorkload) badgeWorkload.textContent = activeWorkloadContractors.length;
  const badgeDir = document.getElementById("badge-directory-count");
  if (badgeDir) badgeDir.textContent = allContractors.length;

  let html = "";

  // 1. SECTION: Active Workload (Only Contractors with Pending Balances)
  if (currentContractorFilterMode === "workload" || currentContractorFilterMode === "both") {
    html += `
      <div style="margin-bottom: 2.25rem;">
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem; border-bottom: 1.5px solid var(--border-color); padding-bottom: 0.65rem;">
          <div>
            <h3 style="font-size: 1.05rem; font-weight: 800; color: var(--text-main); margin-bottom: 0.2rem; display: flex; align-items: center; gap: 0.5rem;">
              <span>⚖️ Active Contractor Workload</span>
              <span class="badge-tag rose inline">${activeWorkloadContractors.length} Contractors with Pending Pieces</span>
            </h3>
            <p style="font-size: 0.775rem; color: var(--text-muted); margin: 0;">
              Exclusively showing contractors who currently have balance pieces, displaying their style names and balance pieces.
            </p>
          </div>
        </div>
    `;

    if (activeWorkloadContractors.length === 0) {
      html += `
        <div style="text-align: center; padding: 2.5rem 1.5rem; background: var(--bg-card); border: 1.5px dashed var(--border-color); border-radius: var(--radius-lg); color: var(--text-muted);">
          <div style="font-size: 2rem; margin-bottom: 0.5rem;">🎉</div>
          <strong style="color: var(--text-main); font-size: 0.95rem;">No Pending Balance Pieces!</strong>
          <p style="font-size: 0.8rem; margin-top: 0.25rem;">All distributed styles and embroidery orders currently have 0 balance.</p>
        </div>
      `;
    } else {
      html += `
        <div class="contractor-workload-grid">
          ${activeWorkloadContractors.map(c => `
            <div class="contractor-summary-card" style="border-top: 3.5px solid var(--accent-rose); display: flex; flex-direction: column; justify-content: space-between;">
              <div>
                <!-- Card Header -->
                <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem;">
                  <div style="display: flex; align-items: center; gap: 0.75rem;">
                    <div style="width: 44px; height: 44px; border-radius: var(--radius-md); background: linear-gradient(135deg, rgba(244, 63, 94, 0.2), rgba(244, 63, 94, 0.05)); color: var(--accent-rose); border: 1px solid rgba(244, 63, 94, 0.3); display: flex; align-items: center; justify-content: center; font-weight: 900; font-size: 1.25rem;">
                      ${escapeHtml((c.name || "C").substring(0, 1).toUpperCase())}
                    </div>
                    <div>
                      <h3 style="font-size: 1.1rem; font-weight: 800; margin-bottom: 0; padding-bottom: 0; border-bottom: none; color: var(--text-main);">
                        ${escapeHtml(c.name)}
                      </h3>
                      <div style="font-size: 0.75rem; color: var(--text-muted); display: flex; align-items: center; gap: 0.4rem; margin-top: 2px;">
                        <span>📞 ${escapeHtml(c.phone || "No phone")}</span>
                      </div>
                    </div>
                  </div>

                  <div style="text-align: right;">
                    <span class="badge-tag rose inline" style="font-size: 0.85rem; font-weight: 800; padding: 4px 8px; letter-spacing: 0.03em;">
                      ${c.total_balance.toLocaleString()} PCS
                    </span>
                    <div style="font-size: 0.675rem; color: var(--text-faint); margin-top: 2px; text-transform: uppercase;">Total Balance</div>
                  </div>
                </div>

                <!-- Active Styles with Pending Pieces Breakdown -->
                <div style="margin-top: 0.85rem;">
                  <div style="font-size: 0.725rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 0.5rem; display: flex; align-items: center; justify-content: space-between;">
                    <span>Active Styles (${c.styles.length})</span>
                    <span>Balance Pcs</span>
                  </div>

                  <div style="display: flex; flex-direction: column; gap: 0.4rem; max-height: 220px; overflow-y: auto; padding-right: 4px;">
                    ${c.styles.map(s => `
                      <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.45rem 0.65rem; background: var(--bg-surface); border: 1px solid var(--border-color); border-radius: var(--radius-sm);">
                        <div style="display: flex; align-items: center; gap: 0.4rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
                          <span class="style-code-badge" style="font-size: 0.75rem; font-weight: 800;">${escapeHtml(s.style_code)}</span>
                          <span style="font-size: 0.7rem; color: var(--text-muted);">${escapeHtml(s.category)}</span>
                          ${s.floor ? `<span style="font-size: 0.675rem; color: #a5b4fc; background: rgba(99, 102, 241, 0.1); padding: 1px 4px; border-radius: 3px;">Fl: ${escapeHtml(s.floor)}</span>` : ''}
                        </div>
                        <div style="font-weight: 800; color: var(--accent-rose); font-family: var(--font-mono); font-size: 0.85rem; white-space: nowrap; margin-left: 0.5rem;">
                          ${s.balance_pcs.toLocaleString()} pcs
                        </div>
                      </div>
                    `).join("")}
                  </div>
                </div>
              </div>

              <!-- Card Footer -->
              <div style="margin-top: 1rem; padding-top: 0.65rem; border-top: 1px dashed var(--border-color); display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; font-size: 0.75rem;">
                <span style="color: var(--text-muted); font-weight: 600;">
                  ${c.styles.length} Style${c.styles.length === 1 ? '' : 's'} Assigned
                </span>
                <div style="display: flex; align-items: center; gap: 0.45rem;">
                  <span style="font-weight: 700; color: var(--accent-rose); font-family: var(--font-mono);">
                    ${c.total_balance.toLocaleString()} pcs
                  </span>
                  <button type="button" class="btn btn-primary btn-xs" style="padding: 3px 8px; font-weight: 700; font-size: 0.72rem;" onclick="openContractorParchaModal('${escapeHtml(c.name)}')">
                    🧾 Parcha
                  </button>
                </div>
              </div>
            </div>
          `).join("")}
        </div>
      `;
    }
    html += `</div>`;
  }

  // 2. SECTION: Registered Contractors Directory (Neon PostgreSQL Master)
  if (currentContractorFilterMode === "directory" || currentContractorFilterMode === "both") {
    html += `
      <div>
        <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem; border-bottom: 1.5px solid var(--border-color); padding-bottom: 0.65rem;">
          <div>
            <h3 style="font-size: 1.05rem; font-weight: 800; color: var(--text-main); margin-bottom: 0.2rem; display: flex; align-items: center; gap: 0.5rem;">
              <span>👥 Registered Contractors Directory</span>
              <span class="badge-tag" style="background: rgba(0, 229, 153, 0.12); color: #00e599; border: 1px solid rgba(0, 229, 153, 0.3); font-size: 0.725rem;">Neon Table (${allContractors.length})</span>
            </h3>
            <p style="font-size: 0.775rem; color: var(--text-muted); margin: 0;">
              All registered contractors saved in Neon PostgreSQL. Every form strictly validates and accepts only these names.
            </p>
          </div>
        </div>

        <div class="contractor-workload-grid">
          ${allContractors.map(c => {
      const workloadInfo = allWorkloads.find(w => w.name.toLowerCase() === c.name.toLowerCase()) || { total_balance: 0, style_count: 0 };
      return `
              <div class="contractor-summary-card" style="border: 1px solid var(--border-color); transition: all 0.2s ease;">
                <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.85rem;">
                  <div style="display: flex; align-items: center; gap: 0.75rem;">
                    <div style="width: 42px; height: 42px; border-radius: var(--radius-md); background: var(--primary-glow); color: var(--primary); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 1.15rem;">
                      ${escapeHtml(c.name.substring(0, 1).toUpperCase())}
                    </div>
                    <div>
                      <h4 style="font-size: 1.05rem; font-weight: 800; margin: 0; color: var(--text-main);">${escapeHtml(c.name)}</h4>
                      <span style="font-size: 0.7rem; color: var(--text-muted);">ID #${c.id || '-'} • Neon Cloud</span>
                    </div>
                  </div>
                  <span class="badge-tag inline">${escapeHtml(c.status || "Active")}</span>
                </div>

                <div style="background: var(--bg-surface); padding: 0.75rem 0.85rem; border-radius: var(--radius-md); border: 1px solid var(--border-subtle); margin-bottom: 0.85rem; font-size: 0.8rem;">
                  <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.4rem;">
                    <span style="color: var(--text-muted);">Phone / Contact:</span>
                    <strong style="color: var(--text-main); font-family: var(--font-mono);">${escapeHtml(c.phone || "Not Set")}</strong>
                  </div>
                  <div style="display: flex; align-items: center; justify-content: space-between;">
                    <span style="color: var(--text-muted);">Current Balance:</span>
                    ${workloadInfo.total_balance > 0
          ? `<strong style="color: var(--accent-rose); font-family: var(--font-mono); font-weight: 800;">${workloadInfo.total_balance.toLocaleString()} pcs (${workloadInfo.style_count} styles)</strong>`
          : `<strong style="color: var(--accent-emerald);">✓ 0 pcs balance</strong>`}
                  </div>
                </div>

                <div style="display: flex; align-items: center; justify-content: flex-end; gap: 0.5rem; margin-top: 0.5rem;">
                  ${c.phone ? `<a href="tel:${escapeHtml(c.phone)}" class="btn btn-secondary btn-sm" style="font-size: 0.75rem; text-decoration: none;" title="Call Contractor">📞 Call</a>` : ''}
                  <button class="btn btn-secondary btn-sm" onclick="openEditContractorModal('${escapeHtml(c.name)}')" style="font-size: 0.75rem;">
                    ✏️ Edit
                  </button>
                  <button class="btn btn-secondary btn-sm" onclick="deleteContractorAction(${c.id || 0}, '${escapeHtml(c.name)}')" style="font-size: 0.75rem; color: var(--accent-rose); border-color: rgba(244, 63, 94, 0.3);" title="Delete Contractor">
                    🗑️ Delete
                  </button>
                </div>
              </div>
            `;
    }).join("")}
        </div>
      </div>
    `;
  }

  container.innerHTML = html;
}

async function deleteContractorAction(id, name) {
  if (window.db && typeof window.db.canUserPerformAction === "function" && !window.db.canUserPerformAction("can_delete")) {
    showToast("Permission Denied: You do not have permission to delete contractors.", "error");
    return;
  }
  const cleanName = (name || "").trim();
  const desc = cleanName ? `Contractor "${cleanName}"` : `Contractor #${id}`;
  if (!confirm(`Are you sure you want to delete ${desc}?\n\nThis contractor will be removed from the directory and moved to Trash.`)) {
    return;
  }
  try {
    const res = await window.db.deleteContractor(id, cleanName);
    if (res && res.success) {
      renderAll();
      showToast(`✓ Contractor "${cleanName || id}" moved to Trash.`, "success");
    } else {
      showToast(`Error deleting contractor: ${res?.error || "Unknown error"}`, "error");
    }
  } catch (err) {
    showToast(`Error deleting contractor: ${err.message}`, "error");
  }
}
window.deleteContractorAction = deleteContractorAction;

// -------------------------------------------------------------
// TAB 6: NEON POSTGRESQL CLOUD SYNC & SETTINGS
// -------------------------------------------------------------
function initNeonSyncView() {
  const cfg = window.db.getConfig();
  const connInput = document.getElementById("neon-conn-string");
  const endInput = document.getElementById("neon-endpoint-url");
  const keyInput = document.getElementById("neon-api-key");
  const autoSyncChk = document.getElementById("chk-auto-sync");
  const autoSyncBadge = document.getElementById("auto-sync-status-badge");

  function updateAutoSyncUI(isEnabled) {
    if (autoSyncChk) autoSyncChk.checked = isEnabled;
    if (autoSyncBadge) {
      autoSyncBadge.textContent = isEnabled ? "✓ Auto-Sync ON" : "Off";
      autoSyncBadge.className = isEnabled ? "badge-tag inline" : "badge-tag alter";
    }
  }

  if (connInput) connInput.value = cfg.neonConnectionString || "";
  if (endInput) endInput.value = cfg.neonEndpointUrl || "";
  if (keyInput) keyInput.value = cfg.neonApiKey || "";

  // Set persistent checkbox state
  const isAuto = window.db.isAutoSyncEnabled();
  updateAutoSyncUI(isAuto);

  if (cfg.lastSyncTime) {
    const el = document.getElementById("last-sync-time");
    if (el) el.textContent = `Last synced: ${new Date(cfg.lastSyncTime).toLocaleString()}`;
  }

  // Toggle password visibility
  document.getElementById("btn-toggle-neon-pw")?.addEventListener("click", () => {
    if (connInput) {
      connInput.type = connInput.type === "password" ? "text" : "password";
    }
  });

  // IMMEDIATE AUTO-SYNC PERSISTENCE
  if (autoSyncChk) {
    autoSyncChk.addEventListener("change", (e) => {
      const isChecked = e.target.checked;
      window.db.setAutoSync(isChecked);
      updateAutoSyncUI(isChecked);

      if (isChecked) {
        showToast("✓ Live Auto-Sync enabled and permanently saved!", "success");
        startLiveNeonConnection();
      } else {
        showToast("Auto-sync disabled.", "info");
        startLiveNeonConnection();
      }
    });
  }

  // Save Settings
  document.getElementById("btn-save-neon-cfg")?.addEventListener("click", () => {
    const val = connInput.value.trim();
    if (val.includes("****")) {
      showToast("Notice: In Neon Console, click 'Show password' to copy your real password instead of '****'!", "error");
    }

    const isChecked = autoSyncChk ? autoSyncChk.checked : window.db.isAutoSyncEnabled();
    window.db.saveConfig({
      neonConnectionString: val,
      neonEndpointUrl: endInput.value.trim(),
      neonApiKey: keyInput.value.trim(),
      autoSync: isChecked
    });
    updateAutoSyncUI(isChecked);
    showToast("Neon settings saved!");
    startLiveNeonConnection();
  });

  // Test Connection
  document.getElementById("btn-test-neon")?.addEventListener("click", async () => {
    const resBox = document.getElementById("neon-test-result");
    if (resBox) {
      resBox.style.display = "block";
      resBox.innerHTML = `<span style="color: var(--primary);">Connecting to Neon PostgreSQL...</span>`;
    }

    const connVal = connInput ? connInput.value.trim() : "";
    const endVal = endInput ? endInput.value.trim() : "";
    const keyVal = keyInput ? keyInput.value.trim() : "";
    const isChecked = autoSyncChk ? autoSyncChk.checked : window.db.isAutoSyncEnabled();

    // Persist configuration permanently when testing so user doesn't lose it on refresh
    if (connVal || endVal) {
      window.db.saveConfig({
        neonConnectionString: connVal,
        neonEndpointUrl: endVal,
        neonApiKey: keyVal,
        autoSync: isChecked
      });
      updateAutoSyncUI(isChecked);
    }

    const res = await window.db.testNeonConnection(connVal || null);
    if (res.success) {
      if (resBox) {
        resBox.innerHTML = `
          <div style="background: rgba(16, 185, 129, 0.12); border: 1px solid var(--accent-emerald); padding: 0.75rem; border-radius: var(--radius-md); color: var(--accent-emerald); font-size: 0.85rem;">
            ✓ Successfully connected to Neon PostgreSQL!<br>
            <span style="font-size: 0.75rem; color: var(--text-muted); font-family: var(--font-mono);">${JSON.stringify(res.data)}</span>
          </div>
        `;
      }
      showToast("Neon Connection Verified!");
      checkNeonStatus(true);
      startLiveNeonConnection();
      updateNeonStorageMeter(true);
    } else {
      if (resBox) {
        resBox.innerHTML = `
          <div style="background: rgba(244, 63, 94, 0.12); border: 1px solid var(--accent-rose); padding: 0.75rem; border-radius: var(--radius-md); color: var(--accent-rose); font-size: 0.85rem;">
            ✕ Neon Connection Failed: ${escapeHtml(res.error)}
          </div>
        `;
      }
      showToast("Neon Connection Failed", "error");
      checkNeonStatus(false);
    }
  });

  // Initialize Tables
  document.getElementById("btn-init-neon-tables")?.addEventListener("click", async () => {
    try {
      showToast("Initializing tables on Neon...", "info");
      await window.db.initNeonTables();
      showToast("PostgreSQL tables successfully created on Neon!");
      startLiveNeonConnection();
    } catch (err) {
      showToast(`Error initializing tables: ${err.message}`, "error");
    }
  });

  // Clean & Upgrade Table Columns on Neon
  document.getElementById("btn-migrate-neon-tables")?.addEventListener("click", async () => {
    const btn = document.getElementById("btn-migrate-neon-tables");
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Upgrading Columns...";
    }
    try {
      showToast("Upgrading payment_sheet columns on Neon...", "info");
      const res = await window.db.migrateNeonPaymentSchema();
      if (res && res.success) {
        showToast("✓ Neon table successfully upgraded! Useless columns removed & period column active.", "success");
      } else {
        showToast(res && res.error ? `Notice: ${res.error}` : "Schema migration finished.", "info");
      }
      startLiveNeonConnection();
    } catch (err) {
      showToast(`Error upgrading columns: ${err.message}`, "error");
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = "🔧 Clean & Upgrade Table Columns";
      }
    }
  });

  // Push to Neon
  document.getElementById("btn-push-to-neon")?.addEventListener("click", async () => {
    showToast("Pushing data to Neon PostgreSQL...", "info");
    const res = await window.db.syncToNeon();
    if (res.success) {
      showToast(res.message);
      document.getElementById("last-sync-time").textContent = `Last synced: ${new Date().toLocaleString()}`;
      updateNeonStorageMeter(true);
    } else {
      showToast(`Push failed: ${res.error}`, "error");
    }
  });

  // Pull from Neon
  document.getElementById("btn-pull-from-neon")?.addEventListener("click", async () => {
    showToast("Pulling data from Neon...", "info");
    await syncLiveFromNeon(false);
    updateNeonStorageMeter(true);
  });

  // View Schema Modal
  document.getElementById("btn-view-schema-modal")?.addEventListener("click", () => {
    openSchemaModal();
  });

  // Storage Meter Refresh Button
  document.getElementById("btn-refresh-neon-storage")?.addEventListener("click", () => {
    updateNeonStorageMeter(true);
  });

  // Initial load of storage meter
  setTimeout(() => {
    updateNeonStorageMeter();
  }, 350);
}

// -------------------------------------------------------------
// NEON CLOUD STORAGE PERCENT DONUT METER CONTROLLER
// -------------------------------------------------------------
let isFetchingStorage = false;

async function updateNeonStorageMeter(forceLive = false) {
  const donutFill = document.getElementById("neon-donut-fill-circle");
  const pctText = document.getElementById("neon-donut-pct-text");
  const usedMbEl = document.getElementById("neon-stat-used-mb");
  const freeMbEl = document.getElementById("neon-stat-free-mb");
  const totalMbEl = document.getElementById("neon-stat-total-mb");
  const usedSubEl = document.getElementById("neon-stat-used-sub");
  const freeSubEl = document.getElementById("neon-stat-free-sub");
  const linearFill = document.getElementById("neon-linear-fill-bar");
  const healthTag = document.getElementById("neon-storage-health-tag");
  const healthText = document.getElementById("neon-storage-health-text");
  const sourceBadge = document.getElementById("neon-storage-source-badge");
  const breakdownContainer = document.getElementById("neon-table-breakdown-tags");
  const refreshIcon = document.getElementById("icon-refresh-storage");

  if (!donutFill || !pctText) return;
  if (isFetchingStorage) return;
  isFetchingStorage = true;

  if (refreshIcon) {
    refreshIcon.style.animation = "spinStorage 0.8s linear infinite";
  }

  try {
    const data = await window.db.getNeonStorageMetrics();

    // Circumference of r=56 circle is 2 * PI * 56 = 351.858
    const circumference = 351.86;
    const pct = Math.max(0, Math.min(100, data.percentUsed || 0));
    const offset = circumference - (pct / 100) * circumference;

    // 1. Animate SVG Donut Chart Meter
    donutFill.style.strokeDashoffset = offset.toFixed(2);
    pctText.textContent = `${pct.toFixed(1)}%`;

    // Dynamic gradient / color according to storage pressure
    if (pct >= 85) {
      donutFill.setAttribute("stroke", "url(#neonDonutCriticalGrad)");
    } else if (pct >= 60) {
      donutFill.setAttribute("stroke", "url(#neonDonutWarningGrad)");
    } else {
      donutFill.setAttribute("stroke", "url(#neonDonutGradient)");
    }

    // 2. Update Metric Values
    if (usedMbEl) usedMbEl.textContent = `${data.usedMb.toFixed(2)} MB`;
    if (freeMbEl) freeMbEl.textContent = `${data.freeMb.toFixed(2)} MB`;
    if (totalMbEl) totalMbEl.textContent = `${data.quotaMb.toLocaleString()} MB`;

    if (usedSubEl) usedSubEl.textContent = `${pct.toFixed(1)}% of 1 GB (1,024 MB) Used`;
    if (freeSubEl) freeSubEl.textContent = `${data.percentFree.toFixed(1)}% Space Baaki Hai`;

    // 3. Update Linear Progress Bar
    if (linearFill) {
      linearFill.style.width = `${Math.max(2, pct)}%`;
      if (pct >= 85) {
        linearFill.style.background = "linear-gradient(90deg, #f59e0b 0%, #ef4444 100%)";
      } else if (pct >= 60) {
        linearFill.style.background = "linear-gradient(90deg, #00e599 0%, #f59e0b 100%)";
      } else {
        linearFill.style.background = "linear-gradient(90deg, #00e599 0%, #06b6d4 100%)";
      }
    }

    // 4. Source Badge & Health Tag
    if (sourceBadge) {
      sourceBadge.textContent = data.isOnline ? "LIVE NEON CLOUD" : "LOCAL ESTIMATE (OFFLINE)";
      sourceBadge.style.color = data.isOnline ? "#00e599" : "#38bdf8";
      sourceBadge.style.borderColor = data.isOnline ? "rgba(0, 229, 153, 0.4)" : "rgba(56, 189, 248, 0.4)";
      sourceBadge.style.background = data.isOnline ? "rgba(0, 229, 153, 0.15)" : "rgba(56, 189, 248, 0.15)";
    }

    if (healthTag && healthText) {
      if (pct >= 85) {
        healthTag.className = "neon-storage-health critical";
        healthText.textContent = "High Storage Alert (>85%)";
      } else if (pct >= 60) {
        healthTag.className = "neon-storage-health warning";
        healthText.textContent = "Moderate Usage (>60%)";
      } else {
        healthTag.className = "neon-storage-health";
        healthText.textContent = data.isOnline ? "Optimal Neon Storage (<60%)" : "Local Storage Healthy";
      }
    }

    // 5. Update Table Breakdown Pills
    if (breakdownContainer && Array.isArray(data.tables) && data.tables.length > 0) {
      breakdownContainer.innerHTML = data.tables.map(t => `
        <span class="table-size-tag">
          <strong>${escapeHtml(t.name)}:</strong> ${t.mb} MB
        </span>
      `).join("");
    }
  } catch (err) {
    console.warn("Storage meter update notice:", err);
  } finally {
    isFetchingStorage = false;
    if (refreshIcon) {
      refreshIcon.style.animation = "";
    }
  }
}

// -------------------------------------------------------------
// REAL-TIME LIVE NEON CONNECTION (Bi-directional Polling & Focus)
// -------------------------------------------------------------
let liveSyncTimer = null;
let isLiveSyncing = false;
window.lastUserActionTime = 0;

function getDataSignature() {
  try {
    if (!window.db) return Date.now().toString();
    const r = (typeof window.db.getReceivingLogs === "function") ? window.db.getReceivingLogs().length : 0;
    const d = (typeof window.db.getDispatchLogs === "function") ? window.db.getDispatchLogs().length : 0;
    const m = (typeof window.db.getMasterInventory === "function") ? window.db.getMasterInventory().length : 0;
    const p = (typeof window.db.getPaymentSheets === "function") ? window.db.getPaymentSheets().length : 0;
    const w = (typeof window.db.getWorkDistribution === "function") ? window.db.getWorkDistribution().length : 0;
    const c = (typeof window.db.getContractors === "function") ? window.db.getContractors().length : 0;
    const rap = (typeof window.db.getRateApprovalPeriods === "function") ? window.db.getRateApprovalPeriods().length : 0;
    const dp = (typeof window.db.getDistributionPeriods === "function") ? window.db.getDistributionPeriods().length : 0;
    const t = (typeof window.db.getTrashItems === "function") ? window.db.getTrashItems().length : 0;
    const fs = (typeof window.db.getFinalStyles === "function") ? window.db.getFinalStyles().length : 0;
    const dsList = (typeof window.db.getDesignerSamples === "function") ? window.db.getDesignerSamples() : [];
    const dsMoved = dsList.filter(x => x.moved_to_stock).length;
    const pmList = (typeof window.db.getPendingManualEntries === "function") ? window.db.getPendingManualEntries() : [];
    const pmResolved = pmList.filter(x => x.is_resolved).length;
    const pnList = (typeof window.db.getPendingStyleNotes === "function") ? window.db.getPendingStyleNotes() : [];
    const pnHash = pnList.map(x => `${x.style_code}:${x.remarks}`).join("|").length;

    return `${r}:${d}:${m}:${p}:${w}:${c}:${rap}:${dp}:${t}:${fs}:${dsList.length}:${dsMoved}:${pmList.length}:${pmResolved}:${pnList.length}:${pnHash}`;
  } catch (e) {
    return Date.now().toString();
  }
}

function startLiveNeonConnection() {
  const cfg = window.db.getConfig();

  if (liveSyncTimer) {
    clearInterval(liveSyncTimer);
    liveSyncTimer = null;
  }

  // Only start active polling if connection string or endpoint is configured
  if (!cfg.neonConnectionString && !cfg.neonEndpointUrl) {
    window._initialNeonSyncDone = true;
    checkNeonStatus();
    return;
  }

  // Immediately reflect ready/connected status in the top bar
  checkNeonStatus();

  // 1. Initial immediate background sync on startup / refresh (schema migration only runs once per version!)
  const runInitialSync = async () => {
    try {
      const schemaVer = localStorage.getItem("craftflow_schema_version");
      if (schemaVer !== "58") {
        await window.db.migrateNeonPaymentSchema().catch(() => null);
      }
    } catch (e) { }
    await syncLiveFromNeon(true, true);
  };
  runInitialSync();

  // 2. Background polling every 30 seconds (optimized for zero UI jitter on PC)
  if (cfg.autoSync !== false) {
    liveSyncTimer = setInterval(() => {
      if (document.hidden) return; // Zero background CPU load when tab is minimized
      const currentCfg = window.db.getConfig();
      if (currentCfg.autoSync !== false && (currentCfg.neonConnectionString || currentCfg.neonEndpointUrl)) {
        syncLiveFromNeon(true, false);
      }
    }, 30000);
  }
}

// 3. Instant background sync whenever user switches back to this window (throttled to 15s)
let lastWindowFocusSync = 0;
window.addEventListener("focus", () => {
  if (Date.now() - lastWindowFocusSync < 15000) return;
  lastWindowFocusSync = Date.now();
  const currentCfg = window.db.getConfig();
  if (currentCfg.autoSync !== false && (currentCfg.neonConnectionString || currentCfg.neonEndpointUrl)) {
    syncLiveFromNeon(true, false);
  }
});

async function syncLiveFromNeon(isBackground = true, forceInitial = false) {
  if (isLiveSyncing) return;

  // Don't disturb user if a modal form or any input/select/textarea is actively focused
  const activeModal = document.querySelector(".modal-backdrop.open");
  const isInputActive = document.activeElement && (
    document.activeElement.tagName === "INPUT" ||
    document.activeElement.tagName === "SELECT" ||
    document.activeElement.tagName === "TEXTAREA"
  );
  if (!forceInitial && (activeModal || isInputActive) && isBackground) return;

  // Pause background sync for 5 seconds if user just performed an action locally
  if (!forceInitial && isBackground && window.lastUserActionTime && (Date.now() - window.lastUserActionTime < 5000)) {
    return;
  }

  isLiveSyncing = true;
  try {
    const preSig = getDataSignature();
    const res = await window.db.fetchFromNeon();
    const postSig = getDataSignature();
    window._initialNeonSyncDone = true;

    const dot = document.getElementById("neon-status-dot");
    const label = document.getElementById("neon-status-label");

    if (res && res.success) {
      // Re-render if cloud data has changed, signature differs, or this was the initial load
      const dataChanged = forceInitial || res.hasChanged || (preSig !== postSig);
      if (!isBackground || dataChanged) {
        renderAll();
      }

      if (dot && label) {
        dot.className = "status-dot connected";
        label.textContent = "⚡ Live Connected (1 Online)";
        const quickBtn = document.getElementById("neon-quick-status");
        if (quickBtn) {
          const curUser = (window.db && typeof window.db.getCurrentUser === "function") ? window.db.getCurrentUser() : null;
          const uName = curUser ? (curUser.full_name || curUser.username) : "Admin";
          quickBtn.title = `Neon Cloud PostgreSQL Connected • 1 Online User (${uName}) • Auto-Sync Active`;
        }
      }

      const lastSyncEl = document.getElementById("last-sync-time");
      if (lastSyncEl) {
        lastSyncEl.textContent = `Live synced: ${new Date().toLocaleTimeString()}`;
      }

      if (!isBackground) {
        showToast(`✓ Synced from Neon Cloud (${res.count} styles in database)`);
      }
    } else {
      console.warn("Live sync polling notice:", res?.error);
      if (!isBackground) {
        showToast(`Sync notice: ${res?.error || "Could not sync"}`, "info");
      }
    }
  } catch (err) {
    console.warn("Live sync polling error:", err);
  } finally {
    window._initialNeonSyncDone = true;
    isLiveSyncing = false;
  }
}

async function checkNeonStatus(forcedOnlineState) {
  const dot = document.getElementById("neon-status-dot");
  const label = document.getElementById("neon-status-label");
  if (!dot || !label) return;

  if (forcedOnlineState === true) {
    dot.className = "status-dot connected";
    label.textContent = "⚡ Neon Online";
    return;
  }
  if (forcedOnlineState === false) {
    dot.className = "status-dot disconnected";
    label.textContent = "Offline (Local)";
    return;
  }

  const cfg = window.db.getConfig();
  const hasConn = Boolean(cfg.neonConnectionString || cfg.neonEndpointUrl);
  if (hasConn) {
    dot.className = "status-dot connected";
    const masterLen = (window.db && typeof window.db.getMasterInventory === "function")
      ? window.db.getMasterInventory().length
      : 0;
    label.textContent = (cfg.autoSync !== false)
      ? "⚡ Live Connected (1 Online)"
      : "Neon Ready";
    const quickBtn = document.getElementById("neon-quick-status");
    if (quickBtn) {
      const curUser = (window.db && typeof window.db.getCurrentUser === "function") ? window.db.getCurrentUser() : null;
      const uName = curUser ? (curUser.full_name || curUser.username) : "Admin";
      quickBtn.title = `Neon Cloud PostgreSQL Connected • 1 Online User (${uName})`;
    }
  } else {
    dot.className = "status-dot";
    label.textContent = "Neon Local";
  }
}

// -------------------------------------------------------------
// Populating Dynamic Select Elements & Autocomplete Lists
// -------------------------------------------------------------
let _dropdownsSigCache = "";
function populateDropdowns() {
  const contractors = window.db.getContractors();
  const master = window.db.getMasterInventory();

  const currentSig = `${contractors.length}:${master.length}:${master[0]?.id || 0}:${master[0]?.style_code || ""}`;
  if (_dropdownsSigCache === currentSig) {
    return;
  }
  _dropdownsSigCache = currentSig;

  // Contractor Filters across views
  const filterConts = [
    document.getElementById("filter-contractor"),
    document.getElementById("filter-rec-contractor"),
    document.getElementById("filter-dis-contractor"),
    document.getElementById("filter-payment-contractor")
  ];

  filterConts.forEach(filterEl => {
    if (filterEl) {
      const cur = filterEl.value;
      filterEl.innerHTML = `<option value="">All Contractors</option>` +
        contractors.map(c => `<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)}</option>`).join("");
      filterEl.value = cur;
    }
  });

  // Datalist in Modals (Contractors & Work Distribution)
  const regNames = contractors.map(c => c.name).filter(Boolean);
  const combNames = (typeof INITIAL_CONTRACTOR_COMBINATIONS !== "undefined") ? INITIAL_CONTRACTOR_COMBINATIONS : [];
  const allContOptions = [...new Set([...regNames, ...combNames])];

  const datalistCont = document.getElementById("contractors-datalist");
  if (datalistCont) {
    datalistCont.innerHTML = allContOptions.map(n => `<option value="${escapeHtml(n)}">`).join("");
  }

  const datalistDist = document.getElementById("dist-contractors-datalist");
  if (datalistDist) {
    datalistDist.innerHTML = allContOptions.map(n => `<option value="${escapeHtml(n)}">`).join("");
  }

  // Datalist in Modal (Style Codes - Fast O(N) single-pass from Master + Work Distribution)
  const datalistStyles = document.getElementById("styles-master-datalist");
  if (datalistStyles) {
    const styleCatsMap = new Map();
    const distStyles = (window.db && window.db.getWorkDistribution) ? window.db.getWorkDistribution() : [];
    master.forEach(m => {
      const code = (m.style_code || "").trim();
      if (!code) return;
      if (!styleCatsMap.has(code)) styleCatsMap.set(code, new Set());
      if (m.category) styleCatsMap.get(code).add(m.category);
    });
    distStyles.forEach(w => {
      const code = (w.style_code || "").trim().toUpperCase();
      if (!code) return;
      if (!styleCatsMap.has(code)) styleCatsMap.set(code, new Set());
      if (w.item) styleCatsMap.get(code).add(toProperCase(w.item));
    });
    let html = "";
    styleCatsMap.forEach((cats, code) => {
      const catList = Array.from(cats).join(", ");
      const label = catList ? `${code} (${catList})` : code;
      html += `<option value="${escapeHtml(code)}">${escapeHtml(label)}</option>`;
    });
    datalistStyles.innerHTML = html;
  }

  // Style Code dropdown in Final Style quick add bar
  const quickStyleSelect = document.getElementById("quick-style-select");
  if (quickStyleSelect) {
    const curVal = quickStyleSelect.value;
    const uniqueStyles = [...new Set(master.map(m => m.style_code))].filter(Boolean);
    quickStyleSelect.innerHTML = `<option value="">-- Choose Style Code --</option>` +
      uniqueStyles.map(code => `<option value="${escapeHtml(code)}">${escapeHtml(code)}</option>`).join("");
    quickStyleSelect.value = curVal;
  }
}

// -------------------------------------------------------------
// MODALS LOGIC & LIVE FORM AUTO-FETCH (Strict Style + Category)
// -------------------------------------------------------------
function getActiveDateInput() {
  const currentMode = document.getElementById("current-form-mode")?.value || "receiving";
  return currentMode === "dispatch"
    ? document.getElementById("entry-date-dispatch")
    : document.getElementById("entry-date-receive");
}

function focusActiveDateInput() {
  const dateInp = getActiveDateInput();
  if (dateInp) {
    dateInp.focus();
    if (typeof dateInp.select === "function") {
      try { dateInp.select(); } catch (e) { }
    }
  }
}

// -------------------------------------------------------------
// TEXT CASE FORMATTERS (Auto-Capitalize Style Codes & Proper Case Contractors)
// -------------------------------------------------------------
function toProperCase(str) {
  if (!str) return "";
  if (/^Rec:\s*\d+/i.test(str)) return str;
  return String(str).replace(/([^\s/,\-+&]+)/g, (word) => {
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  });
}
window.toProperCase = toProperCase;

function attachUppercaseInputHandler(selectorOrEl) {
  const el = typeof selectorOrEl === "string" ? document.getElementById(selectorOrEl) : selectorOrEl;
  if (!el || el._upperCaseAttached) return;
  el._upperCaseAttached = true;
  el.style.textTransform = "uppercase";

  el.addEventListener("input", function () {
    const start = this.selectionStart;
    const end = this.selectionEnd;
    const upper = this.value.toUpperCase();
    if (this.value !== upper) {
      this.value = upper;
      if (start !== null && end !== null) {
        this.setSelectionRange(start, end);
      }
    }
  });

  el.addEventListener("blur", function () {
    this.value = this.value.trim().toUpperCase();
  });
}
window.attachUppercaseInputHandler = attachUppercaseInputHandler;

function attachProperCaseInputHandler(selectorOrEl) {
  const el = typeof selectorOrEl === "string" ? document.getElementById(selectorOrEl) : selectorOrEl;
  if (!el || el._properCaseAttached) return;
  el._properCaseAttached = true;
  el.style.textTransform = "capitalize";

  el.addEventListener("input", function () {
    const start = this.selectionStart;
    const end = this.selectionEnd;
    const oldVal = this.value;
    const proper = toProperCase(oldVal);
    if (oldVal !== proper) {
      this.value = proper;
      if (start !== null && end !== null) {
        this.setSelectionRange(start, end);
      }
    }
  });

  el.addEventListener("blur", function () {
    this.value = toProperCase(this.value.trim());
  });
}
window.attachProperCaseInputHandler = attachProperCaseInputHandler;

function initGlobalInputFormatters() {
  const styleCodeIds = [
    "entry-style-code",
    "edit-log-style-code",
    "dist-entry-style-code",
    "payment-style-code",
    "quick-style-input",
    "ds-entry-style",
    "ps-entry-style"
  ];
  styleCodeIds.forEach(id => attachUppercaseInputHandler(id));

  const contractorIds = [
    "entry-contractor",
    "edit-log-contractor",
    "dist-entry-contractor",
    "payment-contractor",
    "cont-name",
    "quick-remarks-input",
    "ps-entry-contractor"
  ];
  contractorIds.forEach(id => attachProperCaseInputHandler(id));
}
window.initGlobalInputFormatters = initGlobalInputFormatters;

function initModalHandlers() {
  // Enforce uppercase on style code and proper case on contractor name
  attachUppercaseInputHandler("entry-style-code");
  attachProperCaseInputHandler("entry-contractor");

  // Mode toggle tabs inside modal (Receiving vs Dispatch vs Both)
  const modeTabs = document.querySelectorAll(".form-toggle-tab");
  modeTabs.forEach(tab => {
    tab.addEventListener("click", () => {
      const targetMode = tab.getAttribute("data-mode");
      setFormMode(targetMode, true);
    });
  });

  // Clicking section heading or modal header focuses Style Code
  const secTitle = document.getElementById("form-active-section-title");
  if (secTitle) {
    secTitle.style.cursor = "pointer";
    secTitle.title = "Click to focus Style Code";
    secTitle.addEventListener("click", () => {
      const styleInp = document.getElementById("entry-style-code");
      if (styleInp) {
        styleInp.focus();
        styleInp.select();
      }
    });
  }
  const modalHeaderTitle = document.getElementById("modal-entry-title");
  if (modalHeaderTitle) {
    modalHeaderTitle.style.cursor = "pointer";
    modalHeaderTitle.title = "Click to focus Style Code";
    modalHeaderTitle.addEventListener("click", () => {
      const styleInp = document.getElementById("entry-style-code");
      if (styleInp) {
        styleInp.focus();
        styleInp.select();
      }
    });
  }

  // Bidirectional date syncing between Receiving and Dispatch forms
  const dateRecInp = document.getElementById("entry-date-receive");
  const dateDisInp = document.getElementById("entry-date-dispatch");
  if (dateRecInp && dateDisInp) {
    dateRecInp.addEventListener("change", () => {
      dateDisInp.value = dateRecInp.value;
    });
    dateDisInp.addEventListener("change", () => {
      dateRecInp.value = dateDisInp.value;
    });
  }

  // Live calculation & auto-fetch listeners
  const styleCodeInput = document.getElementById("entry-style-code");
  const categorySelect = document.getElementById("entry-category");
  const cutInput = document.getElementById("entry-cut-qty");
  const recInput = document.getElementById("entry-received-qty");
  const disInput = document.getElementById("entry-dispatch-qty");
  const remarksInput = document.getElementById("entry-remarks");

  // When style code or category changes -> STRICT LIVE FETCH (Debounced for silky typing)
  const debouncedLiveFetch = debounce(() => handleLiveStyleFetch(), 80);
  const debouncedModalPreview = debounce(() => updateModalPreviewBalances(), 50);

  if (styleCodeInput) {
    styleCodeInput.addEventListener("input", debouncedLiveFetch);
    styleCodeInput.addEventListener("change", () => handleLiveStyleFetch());
  }

  if (categorySelect) {
    categorySelect.addEventListener("change", () => handleLiveStyleFetch());
  }

  // Live KPI preview calculation as quantities change (excluding remarks to prevent typing stutter)
  [cutInput, recInput, disInput].forEach(inp => {
    if (inp) {
      inp.addEventListener("input", debouncedModalPreview);
    }
  });

  // When focus lands on remarks -> smooth scroll down so KPI summary cards are in view
  if (remarksInput) {
    remarksInput.addEventListener("focus", () => {
      setTimeout(() => {
        const kpiWrap = document.getElementById("modal-kpi-summary-wrapper");
        if (kpiWrap && kpiWrap.style.display !== "none") {
          kpiWrap.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }, 50);
    });
  }

  // Master Entry Form Submit
  const form = document.getElementById("form-master-entry");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      saveMasterEntryFromForm();
    });
  }

  // Edit Log Entry Form Submit
  const editLogForm = document.getElementById("form-edit-log-entry");
  if (editLogForm) {
    editLogForm.addEventListener("submit", (e) => {
      e.preventDefault();
      saveEditLogFromForm();
    });
  }

  // Live preview for Edit Log Modal (Debounced for silky typing)
  const debouncedEditLogPreview = debounce(() => updateEditLogModalPreview(), 60);
  ["edit-log-style-code", "edit-log-category", "edit-log-qty", "edit-log-cut-qty"].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener("input", debouncedEditLogPreview);
      el.addEventListener("change", () => updateEditLogModalPreview());
    }
  });

  attachUppercaseInputHandler("edit-log-style-code");
  attachProperCaseInputHandler("edit-log-contractor");
}

// -------------------------------------------------------------
// ULTRA-FAST EXCEL-STYLE FORM KEYBOARD NAVIGATION (Zero Glitch / Zero Reflow)
// -------------------------------------------------------------
function initFormKeyboardNavigation() {
  document.addEventListener("keydown", (e) => {
    // Only handle navigation keys
    const key = e.key;
    if (key !== "ArrowDown" && key !== "ArrowUp" && key !== "ArrowLeft" && key !== "ArrowRight" && key !== "Enter" && key !== "Tab") {
      return;
    }

    const el = e.target;
    if (!el || (el.tagName !== "INPUT" && el.tagName !== "SELECT" && el.tagName !== "TEXTAREA" && el.tagName !== "BUTTON")) {
      return;
    }

    // Ignore Ctrl/Alt/Meta shortcuts
    if (e.ctrlKey || e.altKey || e.metaKey) return;

    // Check if inside Master Entry Modal (Receiving / Dispatch forms)
    const masterModal = el.closest("#modal-master-entry");
    if (masterModal) {
      const isDateReceive = el.id === "entry-date-receive";
      const isDateDispatch = el.id === "entry-date-dispatch";
      const isDateInput = isDateReceive || isDateDispatch;
      const isRecTab = el.id === "tab-btn-receiving";
      const isDisTab = el.id === "tab-btn-dispatch";
      const isTabBtn = isRecTab || isDisTab;
      const isStyleInp = el.id === "entry-style-code";

      // 1. DATE INPUT HANDLING
      if (isDateInput) {
        if (key === "ArrowDown") {
          // Down arrow opens calendar picker dropdown
          e.preventDefault();
          e.stopPropagation();
          if (typeof el.showPicker === "function") {
            try { el.showPicker(); } catch (err) { }
          }
          return;
        }

        if (key === "Tab") {
          if (!e.shiftKey) {
            // Tab moves to Style Code
            e.preventDefault();
            e.stopPropagation();
            const styleInp = document.getElementById("entry-style-code");
            if (styleInp) {
              styleInp.focus();
              try { styleInp.select(); } catch (err) { }
            }
            return;
          } else {
            // Shift + Tab moves up to the mode button
            e.preventDefault();
            e.stopPropagation();
            const curMode = document.getElementById("current-form-mode")?.value || "receiving";
            const targetBtn = (curMode === "dispatch")
              ? document.getElementById("tab-btn-dispatch")
              : document.getElementById("tab-btn-receiving");
            if (targetBtn) targetBtn.focus();
            return;
          }
        }

        if (key === "ArrowUp") {
          // Up Arrow moves to Receiving or Dispatch button
          e.preventDefault();
          e.stopPropagation();
          const curMode = document.getElementById("current-form-mode")?.value || "receiving";
          const targetBtn = (curMode === "dispatch")
            ? document.getElementById("tab-btn-dispatch")
            : document.getElementById("tab-btn-receiving");
          if (targetBtn) targetBtn.focus();
          return;
        }

        if (key === "Enter") {
          // Enter moves to Style Code
          e.preventDefault();
          e.stopPropagation();
          const styleInp = document.getElementById("entry-style-code");
          if (styleInp) {
            styleInp.focus();
            try { styleInp.select(); } catch (err) { }
          }
          return;
        }
      }

      // 2. TOGGLE BUTTONS (Receiving / Dispatch tab buttons)
      if (isTabBtn) {
        if (key === "ArrowDown" || (key === "Tab" && !e.shiftKey)) {
          // Down arrow or Tab moves down to active date input
          e.preventDefault();
          e.stopPropagation();
          focusActiveDateInput();
          return;
        }

        if (isRecTab && key === "ArrowRight") {
          // Right arrow switches to Dispatch form
          e.preventDefault();
          e.stopPropagation();
          setFormMode("dispatch", false);
          const disBtn = document.getElementById("tab-btn-dispatch");
          if (disBtn) disBtn.focus();
          return;
        }

        if (isDisTab && key === "ArrowLeft") {
          // Left arrow switches to Receiving form
          e.preventDefault();
          e.stopPropagation();
          setFormMode("receiving", false);
          const recBtn = document.getElementById("tab-btn-receiving");
          if (recBtn) recBtn.focus();
          return;
        }

        if (key === "Enter" || key === " ") {
          // Pressing Enter or Space toggles mode and focuses date
          e.preventDefault();
          e.stopPropagation();
          const targetMode = el.getAttribute("data-mode") || (isDisTab ? "dispatch" : "receiving");
          setFormMode(targetMode, true);
          return;
        }
      }

      // 3. STYLE CODE INPUT
      if (isStyleInp) {
        if ((key === "Tab" && e.shiftKey) || key === "ArrowUp") {
          // Shift+Tab or ArrowUp on Style Code moves back to active Date input
          e.preventDefault();
          e.stopPropagation();
          focusActiveDateInput();
          return;
        }
      }
    }

    // General Date inputs anywhere in the app (Down Arrow opens calendar dropdown)
    if (el.tagName === "INPUT" && el.type === "date" && key === "ArrowDown") {
      e.preventDefault();
      if (typeof el.showPicker === "function") {
        try { el.showPicker(); } catch (err) { }
      }
      return;
    }

    // If key is Tab and reached here, let browser handle normal Tab navigation
    if (key === "Tab") {
      return;
    }

    // Only active inside forms or modals
    const form = el.closest("form") || el.closest(".modal-card") || el.closest(".modal-body");
    if (!form) return;

    let shouldMove = false;
    let direction = 1; // 1 = next, -1 = prev

    const isInput = el.tagName === "INPUT";
    const isNumber = isInput && el.type === "number";
    const isText = isInput && (el.type === "text" || !el.type);
    const isSelect = el.tagName === "SELECT";
    const isTextArea = el.tagName === "TEXTAREA";
    const isButton = el.tagName === "BUTTON";

    if (key === "Enter") {
      if (isTextArea && !e.shiftKey) return;
      if (isButton || el.type === "submit") return;
      e.preventDefault();
      direction = 1;
      shouldMove = true;
    } else if (key === "ArrowDown") {
      if (isTextArea) {
        if (el.selectionEnd === el.value.length) {
          e.preventDefault();
          direction = 1;
          shouldMove = true;
        }
      } else {
        e.preventDefault();
        direction = 1;
        shouldMove = true;
      }
    } else if (key === "ArrowUp") {
      if (isTextArea) {
        if (el.selectionStart === 0) {
          e.preventDefault();
          direction = -1;
          shouldMove = true;
        }
      } else {
        e.preventDefault();
        direction = -1;
        shouldMove = true;
      }
    } else if (key === "ArrowRight") {
      if (isNumber || isSelect || isButton || el.type === "checkbox" || el.type === "radio") {
        e.preventDefault();
        direction = 1;
        shouldMove = true;
      } else if (isText) {
        try {
          if (el.selectionEnd === (el.value ? el.value.length : 0)) {
            e.preventDefault();
            direction = 1;
            shouldMove = true;
          }
        } catch (err) {
          e.preventDefault();
          direction = 1;
          shouldMove = true;
        }
      }
    } else if (key === "ArrowLeft") {
      if (isNumber || isSelect || isButton || el.type === "checkbox" || el.type === "radio") {
        e.preventDefault();
        direction = -1;
        shouldMove = true;
      } else if (isText) {
        try {
          if (el.selectionStart === 0 && el.selectionEnd === 0) {
            e.preventDefault();
            direction = -1;
            shouldMove = true;
          }
        } catch (err) {
          e.preventDefault();
          direction = -1;
          shouldMove = true;
        }
      }
    }

    if (!shouldMove) return;

    // Ultra-fast query without forced synchronous layout reflow (NO window.getComputedStyle)
    const elements = form.querySelectorAll(
      'input:not([type="hidden"]):not([disabled]):not([readonly]):not([tabindex="-1"]), select:not([disabled]):not([readonly]):not([tabindex="-1"]), textarea:not([disabled]):not([readonly]):not([tabindex="-1"]), button:not([disabled]):not([tabindex="-1"])'
    );
    const focusable = [];
    for (let i = 0; i < elements.length; i++) {
      const it = elements[i];
      if (it.offsetParent !== null) focusable.push(it);
    }

    if (focusable.length <= 1) return;

    // Strict TabIndex sorting so Enter/Arrow navigation follows exact user tab order
    focusable.sort((a, b) => {
      const ta = (a.tabIndex > 0) ? a.tabIndex : 9999;
      const tb = (b.tabIndex > 0) ? b.tabIndex : 9999;
      return ta - tb;
    });

    const currentIndex = focusable.indexOf(el);
    if (currentIndex === -1) return;

    const nextIndex = (currentIndex + direction + focusable.length) % focusable.length;
    const targetEl = focusable[nextIndex];
    if (targetEl) {
      targetEl.focus();
      if (targetEl.tagName === "INPUT" && targetEl.type !== "checkbox" && targetEl.type !== "radio") {
        // Fast async select to eliminate input stutter
        requestAnimationFrame(() => {
          if (document.activeElement === targetEl && typeof targetEl.select === "function") {
            try { targetEl.select(); } catch (e) { }
          }
        });
      }
    }
  });
}

function setFormMode(mode, autoFocusDate = true) {
  const targetMode = (mode === "dispatch") ? "dispatch" : "receiving";
  document.querySelectorAll(".form-toggle-tab").forEach(tab => {
    tab.classList.toggle("active", tab.getAttribute("data-mode") === targetMode);
  });

  const hiddenMode = document.getElementById("current-form-mode");
  if (hiddenMode) hiddenMode.value = targetMode;

  const recSlots = document.querySelectorAll(".form-slot-receiving");
  const disSlots = document.querySelectorAll(".form-slot-dispatch");
  const saveBtn = document.getElementById("btn-save-master-entry");
  const modeTitle = document.getElementById("form-section-mode-title");

  if (targetMode === "receiving") {
    recSlots.forEach(el => el.style.display = "");
    disSlots.forEach(el => el.style.display = "none");
    if (modeTitle) modeTitle.innerHTML = `<span style="color: #38bdf8; font-weight: 700;">1. Style & Receiving Information (Stock In)</span>`;
    if (saveBtn) {
      saveBtn.innerHTML = `
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
        Save Receiving Challan & Next
      `;
    }
    const dDis = document.getElementById("entry-date-dispatch");
    const dRec = document.getElementById("entry-date-receive");
    if (dDis && dRec && dDis.value && !dRec.value) dRec.value = dDis.value;
  } else {
    recSlots.forEach(el => el.style.display = "none");
    disSlots.forEach(el => el.style.display = "");
    if (modeTitle) modeTitle.innerHTML = `<span style="color: #a5b4fc; font-weight: 700;">1. Style & Dispatch Information (H-Emb Out)</span>`;
    if (saveBtn) {
      saveBtn.innerHTML = `
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="20 6 9 17 4 12"></polyline></svg>
        Save Dispatch Challan & Next
      `;
    }
    const dDis = document.getElementById("entry-date-dispatch");
    const dRec = document.getElementById("entry-date-receive");
    if (dDis && dRec && dRec.value && !dDis.value) dDis.value = dRec.value;
  }

  // Backwards compatibility for any legacy section element
  const recSection = document.getElementById("form-section-receiving");
  const disSection = document.getElementById("form-section-dispatch");
  if (recSection) recSection.style.display = (targetMode === "receiving") ? "block" : "none";
  if (disSection) disSection.style.display = (targetMode === "dispatch") ? "block" : "none";

  updateModalPreviewBalances();

  // Focus active Date input by default (Receiving or Dispatch)
  if (autoFocusDate) {
    const modal = document.getElementById("modal-master-entry");
    if (modal && modal.classList.contains("open")) {
      setTimeout(() => {
        focusActiveDateInput();
      }, 40);
    }
  }
}

// STRICT Auto-Fetch matching on BOTH Style Code AND Category
function handleLiveStyleFetch() {
  const code = (document.getElementById("entry-style-code")?.value || "").trim().toUpperCase();
  const cat = (document.getElementById("entry-category")?.value || "Shirt").trim();
  const badge = document.getElementById("style-fetch-status");

  if (!code) {
    if (badge) badge.style.display = "none";
    updateModalPreviewBalances();
    return;
  }

  // STRICT LOOKUP: requires BOTH code AND category to match!
  const existing = window.db.findMasterByStyleAndCategory(code, cat);

  if (existing) {
    if (badge) {
      badge.style.display = "inline-block";
      badge.className = "badge-tag inline";
      badge.textContent = `✓ Found: ${existing.style_code} [${existing.category}] (Cut: ${existing.cut_qty}, Rec: ${existing.received_qty}, Dis: ${existing.dispatch_from_hemb})`;
    }

    // Auto-fetch master details
    document.getElementById("entry-id").value = existing.id;
    if (existing.sr_no) document.getElementById("entry-sr").value = existing.sr_no;

    // Auto-fill contractor (check master first, then distribution sheet!)
    const contInp = document.getElementById("entry-contractor");
    let resolvedCont = "";
    if (existing.contractor_name && existing.contractor_name !== "Unassigned" && existing.contractor_name !== "-") {
      resolvedCont = toProperCase(existing.contractor_name);
    } else {
      const distInfo = window.db.getContractorForStyle(code, cat);
      if (distInfo && distInfo.contractor_name) {
        resolvedCont = toProperCase(distInfo.contractor_name);
      }
    }
    if (contInp && resolvedCont) contInp.value = resolvedCont;
    if (typeof syncEntryContractorLockState === "function") {
      syncEntryContractorLockState(window._masterEntrySourceTab !== "master" && !!resolvedCont);
    }

    if (existing.cut_qty) document.getElementById("entry-cut-qty").value = existing.cut_qty;

    // Always keep date as today's current date (never pull old date from record)
    const todayIso = new Date().toISOString().slice(0, 10);
    const dateRecEl = document.getElementById("entry-date-receive");
    const dateDisEl = document.getElementById("entry-date-dispatch");
    if (dateRecEl && !dateRecEl.value) dateRecEl.value = todayIso;
    if (dateDisEl && !dateDisEl.value) dateDisEl.value = todayIso;

    // Challan numbers and Remarks must stay EMPTY for fresh entry
    if (document.getElementById("entry-challan-rec")) document.getElementById("entry-challan-rec").value = "";
    if (document.getElementById("entry-challan-dis")) document.getElementById("entry-challan-dis").value = "";
    if (document.getElementById("entry-remarks")) document.getElementById("entry-remarks").value = "";
  } else {
    if (badge) {
      badge.style.display = "inline-block";
      badge.className = "badge-tag alter";
      badge.textContent = `+ New Category for Style: ${code} [${cat}] (Ready to add)`;
    }
    // New category - clear ID so it doesn't overwrite another category
    document.getElementById("entry-id").value = "";
    const list = window.db.getMasterInventory();
    const maxSr = list.length > 0 ? Math.max(...list.map(i => parseInt(i.sr_no, 10) || 0), 0) : 0;
    const srEl = document.getElementById("entry-sr");
    if (srEl) srEl.value = maxSr + 1;

    // Auto-fill contractor from Distribution Sheet for new style!
    const distInfo = window.db.getContractorForStyle(code, cat);
    const contInp = document.getElementById("entry-contractor");
    if (distInfo && distInfo.contractor_name && contInp) {
      contInp.value = toProperCase(distInfo.contractor_name);
      if (typeof syncEntryContractorLockState === "function") {
        syncEntryContractorLockState(window._masterEntrySourceTab !== "master");
      }
    } else if (typeof syncEntryContractorLockState === "function") {
      syncEntryContractorLockState(false);
    }
  }

  updateModalPreviewBalances();
}

// Update all 6 Live KPIs in the modal reflecting Style Code + Category
function updateModalPreviewBalances() {
  const code = (document.getElementById("entry-style-code")?.value || "").trim().toUpperCase();
  const kpiWrapper = document.getElementById("modal-kpi-summary-wrapper");

  // If Style Code is empty, keep KPI summary completely hidden
  if (!code) {
    if (kpiWrapper) kpiWrapper.style.display = "none";
    return;
  }

  // Show KPI summary when a Style Code is entered
  if (kpiWrapper) kpiWrapper.style.display = "block";

  const cat = (document.getElementById("entry-category")?.value || "Shirt").trim();
  const existing = window.db.findMasterByStyleAndCategory(code, cat);

  const cut = parseInt(document.getElementById("entry-cut-qty")?.value, 10) || (existing ? existing.cut_qty : 0) || 0;
  const currentMode = document.getElementById("current-form-mode")?.value || "receiving";

  let rec = parseInt(document.getElementById("entry-received-qty")?.value, 10) || 0;
  let dis = parseInt(document.getElementById("entry-dispatch-qty")?.value, 10) || 0;

  if (currentMode === "receiving" && existing) {
    rec = existing.received_qty + rec;
    dis = existing.dispatch_from_hemb;
  } else if (currentMode === "dispatch" && existing) {
    rec = existing.received_qty;
    dis = existing.dispatch_from_hemb + dis;
  } else if (existing) {
    if (!rec) rec = existing.received_qty;
    if (!dis) dis = existing.dispatch_from_hemb;
  }

  const balStock = Math.max(0, cut - rec);
  const balHemb = rec - dis; // True WIP balance
  const balTotal = Math.max(0, cut - dis);

  // 1. Cut
  const elCut = document.getElementById("preview-total-cut");
  if (elCut) elCut.textContent = cut.toLocaleString();

  // 2. Total Received
  const elRec = document.getElementById("preview-total-received");
  if (elRec) elRec.textContent = rec.toLocaleString();

  // 3. Balance From Stock
  const elBalStock = document.getElementById("preview-bal-stock");
  if (elBalStock) {
    if (cut > 0 && rec > cut) {
      elBalStock.style.color = "#f43f5e";
      elBalStock.textContent = `${(cut - rec).toLocaleString()} (EXCESS!)`;
    } else {
      elBalStock.style.color = "var(--accent-amber)";
      elBalStock.textContent = balStock.toLocaleString();
    }
  }

  // 4. Total Dispatched
  const elDis = document.getElementById("preview-total-dispatched");
  if (elDis) elDis.textContent = dis.toLocaleString();

  // 5. Balance in H-Emb
  const elBalHemb = document.getElementById("preview-bal-hemb");
  if (elBalHemb) {
    if (balHemb < 0) {
      elBalHemb.style.color = "#f43f5e";
      elBalHemb.textContent = `${balHemb.toLocaleString()} (OVER-DISPATCH!)`;
      if (elBalHemb.parentElement) elBalHemb.parentElement.style.borderColor = "rgba(244, 63, 94, 0.6)";
    } else {
      elBalHemb.style.color = "var(--accent-pink)";
      elBalHemb.textContent = balHemb.toLocaleString();
      if (elBalHemb.parentElement) elBalHemb.parentElement.style.borderColor = "";
    }
  }

  // 6. Total Pending Balance
  const elBalTotal = document.getElementById("preview-bal-total");
  if (elBalTotal) elBalTotal.textContent = balTotal.toLocaleString();
}

// -------------------------------------------------------------
// Promise-based Warning & Confirmation Dialog (Over-Dispatch / Excess)
// -------------------------------------------------------------
function showWarningConfirmModal({
  title = "Over-Dispatch Warning",
  subtitle = "Quantity exceeds available stock",
  message = "The entered quantity exceeds available balance.",
  details = [],
  urduNote = "The entered quantity exceeds available stock. Are you sure you want to proceed and save this entry?",
  confirmText = "✓ Yes, Allow Excess Entry",
  cancelText = "✕ Cancel & Adjust Qty"
}) {
  return new Promise((resolve) => {
    const modal = document.getElementById("modal-confirm-dialog");
    if (!modal) {
      resolve(confirm(`${message}\n\nDo you want to proceed anyway?`));
      return;
    }
    modal.style.zIndex = "9999";

    document.getElementById("confirm-dialog-title").textContent = title;
    document.getElementById("confirm-dialog-subtitle").textContent = subtitle;
    document.getElementById("confirm-dialog-message").innerHTML = message;
    document.getElementById("confirm-dialog-urdu-note").textContent = urduNote;

    const detailsBox = document.getElementById("confirm-dialog-details");
    if (detailsBox) {
      detailsBox.innerHTML = `
        <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 0.5rem 1rem;">
          ${details.map(d => `
            <div>
              <span style="color: var(--text-muted); font-size: 0.75rem;">${d.label}:</span>
              <div style="font-weight: 700; font-family: var(--font-mono); color: ${d.color || 'var(--text-main)'}; font-size: 0.95rem;">
                ${d.value}
              </div>
            </div>
          `).join("")}
        </div>
      `;
    }

    const btnProceed = document.getElementById("confirm-dialog-btn-proceed");
    const btnCancel = document.getElementById("confirm-dialog-btn-cancel");
    const btnX = document.getElementById("confirm-dialog-btn-x");

    btnProceed.textContent = confirmText;
    btnCancel.textContent = cancelText;

    const cleanup = () => {
      btnProceed.removeEventListener("click", onProceed);
      btnCancel.removeEventListener("click", onCancel);
      btnX.removeEventListener("click", onCancel);
      closeModal("modal-confirm-dialog");
    };

    const onProceed = () => {
      cleanup();
      resolve(true);
    };

    const onCancel = () => {
      cleanup();
      resolve(false);
    };

    btnProceed.addEventListener("click", onProceed);
    btnCancel.addEventListener("click", onCancel);
    btnX.addEventListener("click", onCancel);

    openModal("modal-confirm-dialog");
  });
}

function syncEntryContractorLockState(shouldLock) {
  const contEl = document.getElementById("entry-contractor");
  if (!contEl) return;
  if (shouldLock) {
    contEl.readOnly = true;
    contEl.style.opacity = "0.78";
    contEl.style.cursor = "not-allowed";
    contEl.title = "Contractor Name can only be changed from Master Inventory or Work Distribution";
  } else {
    contEl.readOnly = false;
    contEl.style.opacity = "";
    contEl.style.cursor = "";
    contEl.title = "";
  }
}

function openMasterEntryModal(itemToEdit = null, preferredMode = "receiving", sourceContext = null) {
  if (itemToEdit && !window.db.canUserPerformAction("can_edit")) {
    showToast("Permission Denied: You do not have permission to edit records.", "error");
    return;
  }
  if (!itemToEdit && !window.db.canUserPerformAction("can_create")) {
    showToast("Permission Denied: You do not have permission to create records.", "error");
    return;
  }

  const activeTabEl = document.querySelector(".tab-view.active");
  const resolvedSource = sourceContext || (
    activeTabEl?.id === "receiving-log-view" ? "receiving" :
      activeTabEl?.id === "dispatch-log-view" ? "dispatch" :
        activeTabEl?.id === "final-style-view" ? "daily" : "master"
  );
  window._masterEntrySourceTab = resolvedSource;
  window._masterEditingOrigContractor = itemToEdit ? toProperCase(itemToEdit.contractor_name || "") : "";

  const form = document.getElementById("form-master-entry");
  form.reset();

  const title = document.getElementById("modal-entry-title");
  const idInput = document.getElementById("entry-id");
  const badge = document.getElementById("style-fetch-status");
  if (badge) badge.style.display = "none";

  const lastSavedBadge = document.getElementById("modal-last-saved-badge");
  if (lastSavedBadge) lastSavedBadge.style.display = "none";

  populateDropdowns();

  const todayIso = new Date().toISOString().slice(0, 10);

  if (itemToEdit) {
    title.textContent = `Edit Style Entry (${itemToEdit.style_code} [${itemToEdit.category}])`;
    idInput.value = itemToEdit.id;
    document.getElementById("entry-sr").value = itemToEdit.sr_no || "";
    document.getElementById("entry-style-code").value = (itemToEdit.style_code || "").toUpperCase();
    document.getElementById("entry-category").value = itemToEdit.category || "Shirt";
    document.getElementById("entry-contractor").value = toProperCase(itemToEdit.contractor_name || "");
    document.getElementById("entry-cut-qty").value = itemToEdit.cut_qty || 0;
    document.getElementById("entry-received-qty").value = 0;
    document.getElementById("entry-dispatch-qty").value = 0;
    // Always default to current today's date
    document.getElementById("entry-date-receive").value = todayIso;
    document.getElementById("entry-date-dispatch").value = todayIso;
    // Always keep challan numbers and remarks empty for fresh entry
    document.getElementById("entry-challan-rec").value = "";
    document.getElementById("entry-challan-dis").value = "";
    document.getElementById("entry-remarks").value = "";
    const targetInput = document.getElementById("entry-target-date");
    if (targetInput) targetInput.value = itemToEdit.target_date || "";
    setFormMode(preferredMode === "dispatch" ? "dispatch" : "receiving");
    syncEntryContractorLockState(resolvedSource !== "master");
  } else {
    title.textContent = "Style Production & Balance Entry";
    idInput.value = "";
    const list = window.db.getMasterInventory();
    const maxSr = list.length > 0 ? Math.max(...list.map(i => parseInt(i.sr_no, 10) || 0)) : 0;
    document.getElementById("entry-sr").value = maxSr + 1;
    document.getElementById("entry-date-receive").value = todayIso;
    document.getElementById("entry-date-dispatch").value = todayIso;
    document.getElementById("entry-challan-rec").value = "";
    document.getElementById("entry-challan-dis").value = "";
    document.getElementById("entry-remarks").value = "";
    const targetInput = document.getElementById("entry-target-date");
    if (targetInput) {
      const defTarget = new Date();
      defTarget.setDate(defTarget.getDate() + 7);
      targetInput.value = defTarget.toISOString().split("T")[0];
    }
    setFormMode(preferredMode === "dispatch" ? "dispatch" : "receiving");
    syncEntryContractorLockState(false);
  }

  const alertBox = document.getElementById("modal-form-alert");
  if (alertBox) alertBox.style.display = "none";

  updateModalPreviewBalances();
  openModal("modal-master-entry");

  // BY DEFAULT FOCUS ACTIVE DATE INPUT (Receiving / Dispatch Date)
  setTimeout(() => {
    focusActiveDateInput();
  }, 60);
}

function showFormError(msg) {
  const alertBox = document.getElementById("modal-form-alert");
  if (alertBox) {
    alertBox.style.display = "block";
    alertBox.style.background = "rgba(244, 63, 94, 0.15)";
    alertBox.style.border = "1px solid #f43f5e";
    alertBox.style.color = "#fda4af";
    alertBox.innerHTML = msg;
  }
}

function showFormSuccess(msg) {
  const alertBox = document.getElementById("modal-form-alert");
  if (alertBox) {
    alertBox.style.display = "block";
    alertBox.style.background = "rgba(16, 185, 129, 0.15)";
    alertBox.style.border = "1px solid #10b981";
    alertBox.style.color = "#34d399";
    alertBox.innerHTML = `${msg}<br><span style='font-size:0.75rem; opacity:0.85;'>Form cleared. Date preserved. Ready for next entry!</span>`;
  }
}

function isStyleDistributedToContractor(styleCode, category) {
  const sLow = String(styleCode || "").trim().toLowerCase();
  const cLow = String(category || "").trim().toLowerCase();
  if (!sLow) return false;
  const distList = window.db.getWorkDistribution();
  return distList.some(d => {
    const dCode = (d.style_code || "").trim().toLowerCase();
    const dItem = (d.item || "").trim().toLowerCase();
    const dCont = (d.contractor_name || "").trim();
    if (dCode !== sLow || !dCont || dCont === "-" || dCont.toLowerCase() === "unassigned") return false;
    return !cLow || !dItem || dItem === cLow;
  });
}

async function confirmUndistributedReceivingWarning(styleCode, category, recQty, contractorName) {
  return await showWarningConfirmModal({
    title: "Work Distribution Warning (Style Not Distributed)",
    subtitle: `Style: ${styleCode} [${category}]`,
    message: `Style <strong>${escapeHtml(styleCode)} [${escapeHtml(category)}]</strong> has not been distributed to any contractor in <strong>Work Distribution</strong> yet.<br><br>Do you still want to record a <strong>Receiving Entry (${Number(recQty || 0).toLocaleString()} pcs)</strong>?`,
    details: [
      { label: "Style & Category", value: `${styleCode} [${category}]` },
      { label: "Work Distribution", value: "Not Distributed Yet", color: "#f43f5e" },
      { label: "Entered Contractor", value: contractorName || "-" },
      { label: "Attempted Receiving", value: `${Number(recQty || 0).toLocaleString()} pcs`, color: "#f59e0b" }
    ],
    urduNote: "This style has not been assigned in Work Distribution yet. Please distribute it first, or click Confirm to proceed with receiving anyway.",
    confirmText: "✓ Yes, Receive Anyway",
    cancelText: "✕ Cancel Entry"
  });
}

async function confirmUnreceivedDispatchWarning(styleCode, category, disQty, alreadyDis) {
  return await showWarningConfirmModal({
    title: "Receiving Warning (Style Not Received Yet)",
    subtitle: `Style: ${styleCode} [${category}]`,
    message: `Style <strong>${escapeHtml(styleCode)} [${escapeHtml(category)}]</strong> has not been received in the <strong>Receiving Log</strong> yet (Received Qty: <strong>0 pcs</strong>).<br><br>Do you still want to record a <strong>Dispatch Entry (${Number(disQty || 0).toLocaleString()} pcs)</strong> without receiving?`,
    details: [
      { label: "Style & Category", value: `${styleCode} [${category}]` },
      { label: "Total Received", value: "0 pcs (Not Received)", color: "#f43f5e" },
      { label: "Already Dispatched", value: `${Number(alreadyDis || 0).toLocaleString()} pcs` },
      { label: "Attempted Dispatch", value: `${Number(disQty || 0).toLocaleString()} pcs`, color: "#f59e0b" }
    ],
    urduNote: "This style has not been received into Hand Embroidery yet. Are you sure you want to confirm and save this dispatch entry anyway?",
    confirmText: "✓ Yes, Dispatch Anyway",
    cancelText: "✕ Cancel Entry"
  });
}

async function saveMasterEntryFromForm() {
  window.lastUserActionTime = Date.now();
  const currentMode = document.getElementById("current-form-mode")?.value || "receiving";
  const idVal = document.getElementById("entry-id")?.value;

  const styleCode = (document.getElementById("entry-style-code")?.value || "").trim().toUpperCase();
  const category = (document.getElementById("entry-category")?.value || "Shirt").trim();
  const contractor = toProperCase((document.getElementById("entry-contractor")?.value || "").trim());
  const ship = (document.getElementById("entry-ship")?.value || "").trim();
  const cutQty = parseInt(document.getElementById("entry-cut-qty")?.value, 10) || 0;
  const remarks = (document.getElementById("entry-remarks")?.value || "").trim();
  const targetDate = (document.getElementById("entry-target-date")?.value || "").trim();

  // 1. Validations
  if (!styleCode) {
    showFormError("✕ Error: Please enter a <strong>Style Code</strong>!");
    document.getElementById("entry-style-code")?.focus();
    return;
  }

  if (!contractor) {
    showFormError("✕ Error: Please specify a <strong>Contractor Name</strong>!");
    document.getElementById("entry-contractor")?.focus();
    return;
  }

  if (!window.db.isValidContractorName(contractor)) {
    const regList = window.db.getRegisteredContractorNames().join(", ");
    showFormError(`⚠️ Error: Contractor "<strong>${escapeHtml(contractor)}</strong>" is not registered! Only contractors saved in your table are accepted:<br><small style="color: #6ee7b7; font-weight: 700;">(${regList})</small>`);
    document.getElementById("entry-contractor")?.focus();
    return;
  }

  const saveBtn = document.getElementById("btn-save-master-entry");
  if (saveBtn) {
    saveBtn.style.transform = "scale(0.96)";
    setTimeout(() => { if (saveBtn) saveBtn.style.transform = ""; }, 120);
  }

  try {
    const existingForLock = window.db.findMasterByStyleAndCategory(styleCode, category);
    const effectiveContractor = (window._masterEntrySourceTab !== "master" && existingForLock && existingForLock.contractor_name && existingForLock.contractor_name !== "Unassigned" && existingForLock.contractor_name !== "-")
      ? toProperCase(existingForLock.contractor_name)
      : contractor;

    if (currentMode === "receiving") {
      const recQty = parseInt(document.getElementById("entry-received-qty")?.value, 10) || 0;
      const dateRec = formatStorageDate(document.getElementById("entry-date-receive")?.value);
      const challanRec = (document.getElementById("entry-challan-rec")?.value || "").trim();

      // If editing an existing Master Inventory entry and no new receiving qty entered:
      // allow saving Contractor Name / Cut Qty / Target Date / Remarks directly without requiring recQty > 0!
      if (idVal && recQty <= 0) {
        if (window._masterEntrySourceTab !== "master" && effectiveContractor !== contractor) {
          showFormError("🔒 Error: Contractor Name can only be changed from Master Inventory or Work Distribution!");
          return;
        }
        const parsedMasterId = parseInt(idVal, 10);
        const beforeMaster = window.db.getMasterInventory().find(m => Number(m.id) === parsedMasterId);
        const beforeMasterSnap = beforeMaster ? {
          style_code: beforeMaster.style_code,
          category: beforeMaster.category,
          contractor_name: beforeMaster.contractor_name,
          cut_qty: beforeMaster.cut_qty,
          target_date: beforeMaster.target_date,
          remarks: beforeMaster.remarks
        } : null;
        const afterMasterPayload = {
          style_code: styleCode,
          category: category,
          contractor_name: effectiveContractor,
          cut_qty: cutQty,
          target_date: targetDate,
          remarks: remarks
        };
        await window.db.updateMasterMetadataAndContractor(parsedMasterId, afterMasterPayload);
        if (beforeMasterSnap) {
          window.undoRedoManager?.record({
            label: `Edit Style (${styleCode})`,
            undo: async () => { await window.db.updateMasterMetadataAndContractor(parsedMasterId, beforeMasterSnap); },
            redo: async () => { await window.db.updateMasterMetadataAndContractor(parsedMasterId, afterMasterPayload); }
          });
        }
        renderAll();
        closeModal("modal-master-entry");
        showToast(`✓ Style ${styleCode} [${category}] updated! Contractor (${effectiveContractor}) synced across all operational tables (excluding Payment Sheet & Wages).`, "success");
        return;
      }

      if (recQty <= 0) {
        showFormError("✕ Error: Please enter Received Quantity (greater than 0) for this receiving challan!");
        document.getElementById("entry-received-qty")?.focus();
        return;
      }

      // Warn & confirm if style has NOT been distributed in Work Distribution yet
      if (!isStyleDistributedToContractor(styleCode, category)) {
        const allowReceive = await confirmUndistributedReceivingWarning(styleCode, category, recQty, effectiveContractor);
        if (!allowReceive) {
          showFormError(`⚠️ Receiving entry cancelled. Style <strong>${escapeHtml(styleCode)} [${escapeHtml(category)}]</strong> is not distributed in Work Distribution yet.`);
          document.getElementById("entry-style-code")?.focus();
          return;
        }
      }

      // Check excess receiving over cut order
      const existing = window.db.findMasterByStyleAndCategory(styleCode, category);
      const effectiveCut = cutQty || (existing ? existing.cut_qty : 0);
      const alreadyRec = existing ? existing.received_qty : 0;
      if (effectiveCut > 0 && (alreadyRec + recQty) > effectiveCut) {
        const remainingCut = Math.max(0, effectiveCut - alreadyRec);
        const excess = (alreadyRec + recQty) - effectiveCut;
        const confirmed = await showWarningConfirmModal({
          title: "⚠️ Excess Receiving Warning",
          subtitle: `Style: ${styleCode} [${category}]`,
          message: `Entered receiving quantity (<strong>${recQty.toLocaleString()} pcs</strong>) exceeds remaining Cut Order (<strong>${remainingCut.toLocaleString()} pcs</strong>) by <strong style="color: #f43f5e;">+${excess.toLocaleString()} pcs</strong>!`,
          details: [
            { label: "Style & Category", value: `${styleCode} [${category}]` },
            { label: "Total Cut Order", value: `${effectiveCut.toLocaleString()} pcs` },
            { label: "Already Received", value: `${alreadyRec.toLocaleString()} pcs` },
            { label: "Remaining from Cut", value: `${remainingCut.toLocaleString()} pcs`, color: "#38bdf8" },
            { label: "Entered Receiving", value: `${recQty.toLocaleString()} pcs`, color: "#f59e0b" },
            { label: "Excess over Cut", value: `+${excess.toLocaleString()} pcs`, color: "#f43f5e" }
          ],
          urduNote: `The total cut order was ${effectiveCut.toLocaleString()} pcs and ${alreadyRec.toLocaleString()} pcs were already received. You are entering ${recQty.toLocaleString()} pcs which exceeds the cut order. Do you want to proceed and save?`,
          confirmText: "✓ Yes, Allow Excess Receiving",
          cancelText: "✕ Cancel & Adjust Qty"
        });

        if (!confirmed) {
          showFormError(`⚠️ Receiving entry cancelled. Remaining cut order is <strong>${remainingCut.toLocaleString()} pcs</strong>.`);
          document.getElementById("entry-received-qty")?.focus();
          return;
        }
      }

      const removeEmptyMasterOnUndo = !existing;
      const res = await window.db.addReceivingLog({
        style_code: styleCode,
        category: category,
        contractor_name: effectiveContractor,
        cut_qty: cutQty,
        received_qty: recQty,
        date_receive: dateRec,
        challan_rec: challanRec,
        ship: ship,
        target_date: targetDate,
        remarks: remarks
      });
      if (res && res.record) {
        pushAddRecordHistory(`Add Receiving (${styleCode})`, "receiving", res.record, { removeEmptyMaster: removeEmptyMasterOnUndo });
      }

      if (idVal && window._masterEntrySourceTab === "master" && effectiveContractor) {
        await window.db.propagateContractorAcrossOperationalTables(styleCode, effectiveContractor, category);
      }

      const syncText = res.neonSynced ? " <span class='badge-tag inline'>⚡ Instant Saved (Cloud Syncing)</span>" : "";
      showFormSuccess(`✓ Receiving Challan #${challanRec || 'Logged'} (${recQty.toLocaleString()} pcs) saved for <strong>${escapeHtml(styleCode)} [${category}]</strong>! Total received to date: ${res.masterRecord.received_qty.toLocaleString()} pcs.${syncText}`);

    } else if (currentMode === "dispatch") {
      const disQty = parseInt(document.getElementById("entry-dispatch-qty")?.value, 10) || 0;
      const dateDis = formatStorageDate(document.getElementById("entry-date-dispatch")?.value);
      const challanDis = (document.getElementById("entry-challan-dis")?.value || "").trim();

      if (idVal && disQty <= 0) {
        if (window._masterEntrySourceTab !== "master" && effectiveContractor !== contractor) {
          showFormError("🔒 Error: Contractor Name can only be changed from Master Inventory or Work Distribution!");
          return;
        }
        const parsedMasterId = parseInt(idVal, 10);
        const beforeMaster = window.db.getMasterInventory().find(m => Number(m.id) === parsedMasterId);
        const beforeMasterSnap = beforeMaster ? {
          style_code: beforeMaster.style_code,
          category: beforeMaster.category,
          contractor_name: beforeMaster.contractor_name,
          cut_qty: beforeMaster.cut_qty,
          target_date: beforeMaster.target_date,
          remarks: beforeMaster.remarks
        } : null;
        const afterMasterPayload = {
          style_code: styleCode,
          category: category,
          contractor_name: effectiveContractor,
          cut_qty: cutQty,
          target_date: targetDate,
          remarks: remarks
        };
        await window.db.updateMasterMetadataAndContractor(parsedMasterId, afterMasterPayload);
        if (beforeMasterSnap) {
          window.undoRedoManager?.record({
            label: `Edit Style (${styleCode})`,
            undo: async () => { await window.db.updateMasterMetadataAndContractor(parsedMasterId, beforeMasterSnap); },
            redo: async () => { await window.db.updateMasterMetadataAndContractor(parsedMasterId, afterMasterPayload); }
          });
        }
        renderAll();
        closeModal("modal-master-entry");
        showToast(`✓ Style ${styleCode} [${category}] updated! Contractor (${effectiveContractor}) synced across all operational tables (excluding Payment Sheet & Wages).`, "success");
        return;
      }

      if (disQty <= 0) {
        showFormError("✕ Error: Please enter Dispatch Quantity (greater than 0) for this dispatch challan!");
        document.getElementById("entry-dispatch-qty")?.focus();
        return;
      }

      // Check available WIP balance in Hand Embroidery
      const existing = window.db.findMasterByStyleAndCategory(styleCode, category);
      const totalRec = existing ? existing.received_qty : 0;
      const alreadyDis = existing ? existing.dispatch_from_hemb : 0;
      const availableHemb = totalRec - alreadyDis;

      if (totalRec <= 0) {
        const allowDispatch = await confirmUnreceivedDispatchWarning(styleCode, category, disQty, alreadyDis);
        if (!allowDispatch) {
          showFormError(`⚠️ Dispatch entry cancelled. Style <strong>${escapeHtml(styleCode)} [${escapeHtml(category)}]</strong> has not been received yet (Received: 0 pcs).`);
          document.getElementById("entry-dispatch-qty")?.focus();
          return;
        }
      } else if (disQty > availableHemb) {
        const excess = disQty - availableHemb;
        const confirmed = await showWarningConfirmModal({
          title: "⚠️ Over-Dispatch Warning",
          subtitle: `Style: ${styleCode} [${category}]`,
          message: `Total received in Hand Embroidery is <strong>${totalRec.toLocaleString()} pcs</strong>, and <strong>${alreadyDis.toLocaleString()} pcs</strong> have already been dispatched.<br><br>Available Balance is <strong style="color: #38bdf8;">${Math.max(0, availableHemb).toLocaleString()} pcs</strong>, but you are attempting to dispatch <strong>${disQty.toLocaleString()} pcs</strong> (<strong style="color: #f43f5e;">+${excess.toLocaleString()} pcs excess</strong>)!`,
          details: [
            { label: "Style & Category", value: `${styleCode} [${category}]` },
            { label: "Total Received (Stock)", value: `${totalRec.toLocaleString()} pcs` },
            { label: "Already Dispatched", value: `${alreadyDis.toLocaleString()} pcs` },
            { label: "Available in H-Emb", value: `${Math.max(0, availableHemb).toLocaleString()} pcs`, color: "#38bdf8" },
            { label: "Attempted Dispatch", value: `${disQty.toLocaleString()} pcs`, color: "#f59e0b" },
            { label: "Excess / Deficit", value: `+${excess.toLocaleString()} pcs`, color: "#f43f5e" }
          ],
          urduNote: `Dispatches are exceeding total received stock (${totalRec.toLocaleString()} pcs). Are you sure you want to confirm and proceed with this over-dispatch entry?`,
          confirmText: "✓ Yes, Allow Excess Dispatch",
          cancelText: "✕ Cancel & Adjust Qty"
        });

        if (!confirmed) {
          showFormError(`⚠️ Dispatch entry cancelled. Maximum available balance in Hand-Embroidery is <strong>${Math.max(0, availableHemb).toLocaleString()} pcs</strong>.`);
          document.getElementById("entry-dispatch-qty")?.focus();
          return;
        }
      }

      const removeEmptyMasterOnUndo = !existing;
      const res = await window.db.addDispatchLog({
        style_code: styleCode,
        category: category,
        contractor_name: effectiveContractor,
        dispatch_qty: disQty,
        date_dispatch: dateDis,
        challan_dis: challanDis,
        ship: ship,
        target_date: targetDate,
        remarks: remarks
      });
      if (res && res.record) {
        pushAddRecordHistory(`Add Dispatch (${styleCode})`, "dispatch", res.record, { removeEmptyMaster: removeEmptyMasterOnUndo });
      }

      if (idVal && window._masterEntrySourceTab === "master" && effectiveContractor) {
        await window.db.propagateContractorAcrossOperationalTables(styleCode, effectiveContractor, category);
      }

      const syncText = res.neonSynced ? " <span class='badge-tag inline'>⚡ Instant Saved (Cloud Syncing)</span>" : "";
      showFormSuccess(`✓ Dispatch Challan #${challanDis || 'Logged'} (${disQty.toLocaleString()} pcs) saved for <strong>${escapeHtml(styleCode)} [${category}]</strong>! Remaining H-Emb WIP: ${res.masterRecord.balance_from_hemb.toLocaleString()} pcs.${syncText}`);

    } else {
      // Both / Master Full Edit
      const recQty = parseInt(document.getElementById("entry-received-qty")?.value, 10) || 0;
      const disQty = parseInt(document.getElementById("entry-dispatch-qty")?.value, 10) || 0;
      const dateRec = formatStorageDate(document.getElementById("entry-date-receive")?.value);
      const challanRec = (document.getElementById("entry-challan-rec")?.value || "").trim();
      const dateDis = formatStorageDate(document.getElementById("entry-date-dispatch")?.value);
      const challanDis = (document.getElementById("entry-challan-dis")?.value || "").trim();

      if (disQty > recQty) {
        const excess = disQty - recQty;
        const confirmed = await showWarningConfirmModal({
          title: "⚠️ Over-Dispatch Warning",
          subtitle: `Style: ${styleCode} [${category}]`,
          message: `Dispatch quantity (<strong>${disQty.toLocaleString()} pcs</strong>) exceeds Received quantity (<strong>${recQty.toLocaleString()} pcs</strong>) by <strong style="color: #f43f5e;">+${excess.toLocaleString()} pcs</strong>!`,
          details: [
            { label: "Style & Category", value: `${styleCode} [${category}]` },
            { label: "Received in H-Emb", value: `${recQty.toLocaleString()} pcs`, color: "#38bdf8" },
            { label: "Dispatch from H-Emb", value: `${disQty.toLocaleString()} pcs`, color: "#f59e0b" },
            { label: "Excess / Deficit", value: `+${excess.toLocaleString()} pcs`, color: "#f43f5e" }
          ],
          urduNote: `Dispatch quantity exceeds received stock. Are you sure you want to confirm and save this entry?`,
          confirmText: "✓ Yes, Allow Excess Dispatch",
          cancelText: "✕ Cancel & Adjust Qty"
        });

        if (!confirmed) {
          showFormError(`⚠️ Master entry cancelled. Dispatch quantity exceeds received quantity.`);
          document.getElementById("entry-dispatch-qty")?.focus();
          return;
        }
      }

      await window.db.saveMasterEntryWithNeon({
        id: idVal ? parseInt(idVal, 10) : undefined,
        style_code: styleCode,
        category: category,
        contractor_name: contractor,
        cut_qty: cutQty,
        received_qty: recQty,
        date_receive: dateRec,
        challan_rec: challanRec,
        dispatch_from_hemb: disQty,
        date_dispatch: dateDis,
        challan_dis: challanDis,
        ship: ship,
        target_date: targetDate,
        remarks: remarks
      });

      showFormSuccess(`✓ Master Record for <strong>${escapeHtml(styleCode)} [${category}]</strong> saved successfully!`);
    }

  } catch (err) {
    showFormError(`✕ Error saving entry: ${err.message}`);
    return;
  }

  // Refresh all background tables and navigation badges immediately
  renderAll();

  // Show Total Balance of last saved style in modal header badge
  try {
    const savedMaster = window.db.findMasterByStyleAndCategory(styleCode, category);
    const totalBal = savedMaster
      ? (savedMaster.total_balance !== undefined ? Number(savedMaster.total_balance) : (Number(savedMaster.balance_from_stock || 0) + Number(savedMaster.balance_from_hemb || 0)))
      : 0;
    const lastSavedBadge = document.getElementById("modal-last-saved-badge");
    if (lastSavedBadge) {
      lastSavedBadge.style.display = "inline-flex";
      lastSavedBadge.innerHTML = `✓ Last Saved: <strong>${escapeHtml(styleCode)}</strong> [${escapeHtml(category)}] &nbsp;•&nbsp; Total Balance: <strong style="font-family: var(--font-mono); margin-left: 3px;">${totalBal.toLocaleString()} pcs</strong>`;
    }
  } catch (badgeErr) {
    console.warn("Could not render last saved balance badge:", badgeErr);
  }

  // PRESERVE CONTRACTOR FOR RAPID SUCCESSIVE BATCH ENTRY
  const preserveContractor = document.getElementById("entry-contractor")?.value || "";

  // ALWAYS RESET TO TODAY'S CURRENT DATE
  const todayIso = new Date().toISOString().slice(0, 10);

  // CLEAR FIELDS FOR RAPID SUCCESSIVE ENTRY (Modal stays open!)
  document.getElementById("entry-id").value = "";
  document.getElementById("entry-style-code").value = "";
  document.getElementById("entry-cut-qty").value = "";
  document.getElementById("entry-received-qty").value = 0;
  document.getElementById("entry-dispatch-qty").value = 0;
  // Always clear remarks and challan numbers so text boxes remain empty
  document.getElementById("entry-challan-rec").value = "";
  document.getElementById("entry-challan-dis").value = "";
  document.getElementById("entry-remarks").value = "";

  // RESTORE DATE AS TODAY'S CURRENT DATE
  if (document.getElementById("entry-date-receive")) document.getElementById("entry-date-receive").value = todayIso;
  if (document.getElementById("entry-date-dispatch")) document.getElementById("entry-date-dispatch").value = todayIso;
  if (document.getElementById("entry-contractor") && preserveContractor) document.getElementById("entry-contractor").value = preserveContractor;

  // Next Style SR Number
  const list = window.db.getMasterInventory();
  const maxSr = list.length > 0 ? Math.max(...list.map(i => parseInt(i.sr_no, 10) || 0), 0) : 0;
  if (document.getElementById("entry-sr")) document.getElementById("entry-sr").value = maxSr + 1;

  // Reset live badge & KPIs
  const badge = document.getElementById("style-fetch-status");
  if (badge) badge.style.display = "none";
  updateModalPreviewBalances();

  // BY DEFAULT FOCUS ACTIVE DATE INPUT FOR NEXT ENTRY!
  setTimeout(() => {
    focusActiveDateInput();
  }, 30);
}

function editMasterEntry(id, sourceContext = "master") {
  if (!window.db.canUserPerformAction("can_edit")) {
    showToast("Permission Denied: You do not have permission to edit records.", "error");
    return;
  }
  const item = window.db.getMasterInventory().find(i => i.id === id);
  if (item) {
    openMasterEntryModal(item, "receiving", sourceContext);
  }
}
window.editMasterEntry = editMasterEntry;

async function deleteMasterEntry(id) {
  if (!window.db.canUserPerformAction("can_delete")) {
    showToast("Permission Denied: You do not have permission to delete records.", "error");
    return;
  }
  const numId = Number(id);
  const item = window.db.getMasterInventory().find(i => Number(i.id) === numId || String(i.id) === String(id));
  if (!item) return;

  if (confirm(`Move Style "${item.style_code}" [${item.category}] to Trash?\nYou can restore it anytime from the Trash tab.`)) {
    try {
      window.lastUserActionTime = Date.now();
      const trashed = await window.db.deleteMasterInventory(id);
      renderAll();
      pushTrashDeleteHistory(`Delete Style (${item.style_code})`, trashed, () => window.db.deleteMasterInventory(id));
      showToast(`Style ${item.style_code} [${item.category}] moved to Trash.`, "info", {
        text: "Undo",
        onClick: async () => {
          if (trashed && trashed.id) {
            await window.db.restoreFromTrash(trashed.id);
            renderAll();
            showToast(`Style ${item.style_code} restored!`, "success");
          }
        }
      });
    } catch (err) {
      showToast(`Error deleting style: ${err.message}`, "error");
    }
  }
}

// -------------------------------------------------------------
// EDIT CHALLAN LOG MODAL (Receiving & Dispatch Logs)
// -------------------------------------------------------------
let currentEditingLog = null;

function editReceivingLogEntry(id) {
  if (!window.db.canUserPerformAction("can_edit")) {
    showToast("Permission Denied: You do not have permission to edit receiving challans.", "error");
    return;
  }
  const item = window.db.getReceivingLogs().find(r => r.id === id);
  if (!item) {
    showToast("Receiving challan not found!", "error");
    return;
  }

  currentEditingLog = { type: "receiving", ...item };
  openEditLogModal(currentEditingLog);
}

function editDispatchLogEntry(id) {
  if (!window.db.canUserPerformAction("can_edit")) {
    showToast("Permission Denied: You do not have permission to edit dispatch challans.", "error");
    return;
  }
  const item = window.db.getDispatchLogs().find(d => d.id === id);
  if (!item) {
    showToast("Dispatch challan not found!", "error");
    return;
  }

  currentEditingLog = { type: "dispatch", ...item };
  openEditLogModal(currentEditingLog);
}

function openEditLogModal(entry) {
  populateDropdowns();

  document.getElementById("edit-log-id").value = entry.id;
  document.getElementById("edit-log-type").value = entry.type;

  const titleEl = document.getElementById("edit-log-title");
  const subEl = document.getElementById("edit-log-subtitle");
  const cutGroup = document.getElementById("edit-group-cut-qty");
  const labelQty = document.getElementById("edit-label-qty");
  const alertBox = document.getElementById("modal-edit-alert");
  if (alertBox) alertBox.style.display = "none";

  if (entry.type === "receiving") {
    titleEl.textContent = `✏️ Edit Inward Receiving Challan #${entry.challan_rec || entry.id}`;
    subEl.textContent = "Update incoming goods from cutting/stock & recalculate balances";
    if (cutGroup) cutGroup.style.display = "block";
    if (labelQty) labelQty.textContent = "Received Quantity *:";
    document.getElementById("edit-log-challan").value = entry.challan_rec || "";
    document.getElementById("edit-log-date").value = entry.date_receive || "";
    document.getElementById("edit-log-cut-qty").value = entry.cut_qty || 0;
    document.getElementById("edit-log-qty").value = entry.received_qty || 0;
  } else {
    titleEl.textContent = `✏️ Edit Outward Dispatch Challan #${entry.challan_dis || entry.id}`;
    subEl.textContent = "Update finished embroidery dispatch to unit & recalculate balances";
    if (cutGroup) cutGroup.style.display = "none";
    if (labelQty) labelQty.textContent = "Dispatch Quantity *:";
    document.getElementById("edit-log-challan").value = entry.challan_dis || "";
    document.getElementById("edit-log-date").value = entry.date_dispatch || "";
    document.getElementById("edit-log-cut-qty").value = 0;
    document.getElementById("edit-log-qty").value = entry.dispatch_qty || 0;
  }

  document.getElementById("edit-log-style-code").value = (entry.style_code || "").toUpperCase();
  document.getElementById("edit-log-category").value = entry.category || "Shirt";
  document.getElementById("edit-log-contractor").value = toProperCase(entry.contractor_name || "");
  document.getElementById("edit-log-remarks").value = entry.remarks || "";

  updateEditLogModalPreview();
  openModal("modal-edit-log-entry");
}

function updateEditLogModalPreview() {
  const code = (document.getElementById("edit-log-style-code")?.value || "").trim();
  const cat = (document.getElementById("edit-log-category")?.value || "Shirt").trim();
  const type = document.getElementById("edit-log-type")?.value || "receiving";
  const qty = parseInt(document.getElementById("edit-log-qty")?.value, 10) || 0;

  const existing = window.db.findMasterByStyleAndCategory(code, cat);
  let rec = existing ? existing.received_qty : 0;
  let dis = existing ? existing.dispatch_from_hemb : 0;

  // Account for the entry currently being edited
  if (currentEditingLog && currentEditingLog.style_code === code && currentEditingLog.category === cat) {
    if (type === "receiving") {
      rec = (rec - (currentEditingLog.received_qty || 0)) + qty;
    } else {
      dis = (dis - (currentEditingLog.dispatch_qty || 0)) + qty;
    }
  }

  const balHemb = rec - dis;

  const elRec = document.getElementById("edit-preview-total-rec");
  if (elRec) elRec.textContent = rec.toLocaleString();

  const elDis = document.getElementById("edit-preview-total-dis");
  if (elDis) elDis.textContent = dis.toLocaleString();

  const elBal = document.getElementById("edit-preview-bal-hemb");
  if (elBal) {
    if (balHemb < 0) {
      elBal.style.color = "#f43f5e";
      elBal.textContent = `${balHemb.toLocaleString()} (OVER!)`;
    } else {
      elBal.style.color = "var(--accent-pink)";
      elBal.textContent = balHemb.toLocaleString();
    }
  }
}

async function saveEditLogFromForm() {
  const id = parseInt(document.getElementById("edit-log-id")?.value, 10);
  const type = document.getElementById("edit-log-type")?.value;
  const challan = (document.getElementById("edit-log-challan")?.value || "").trim();
  const dateStr = (document.getElementById("edit-log-date")?.value || "").trim();
  const styleCode = (document.getElementById("edit-log-style-code")?.value || "").trim().toUpperCase();
  const category = (document.getElementById("edit-log-category")?.value || "Shirt").trim();
  const contractor = toProperCase((document.getElementById("edit-log-contractor")?.value || "").trim());
  const cutQty = parseInt(document.getElementById("edit-log-cut-qty")?.value, 10) || 0;
  const qty = parseInt(document.getElementById("edit-log-qty")?.value, 10) || 0;
  const remarks = (document.getElementById("edit-log-remarks")?.value || "").trim();

  const alertBox = document.getElementById("modal-edit-alert");
  const showAlert = (msg) => {
    if (alertBox) {
      alertBox.style.display = "block";
      alertBox.style.background = "rgba(244, 63, 94, 0.15)";
      alertBox.style.border = "1px solid #f43f5e";
      alertBox.style.color = "#fda4af";
      alertBox.innerHTML = msg;
    }
  };

  if (!styleCode) return showAlert("✕ Error: Style Code is required!");
  if (!challan) return showAlert("✕ Error: Challan Number is required!");
  if (!dateStr) return showAlert("✕ Error: Date is required!");
  if (qty <= 0) return showAlert("✕ Error: Quantity must be greater than 0!");

  const saveBtn = document.getElementById("btn-save-edit-log");
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = "Updating & Recalculating...";
  }

  try {
    if (type === "receiving") {
      // Warn & confirm if edited style is not distributed in Work Distribution yet
      if (!isStyleDistributedToContractor(styleCode, category)) {
        const allowReceive = await confirmUndistributedReceivingWarning(styleCode, category, qty, contractor);
        if (!allowReceive) {
          if (saveBtn) saveBtn.disabled = false;
          saveBtn.textContent = "✓ Update Challan & Recalculate";
          return;
        }
      }

      // Check excess receiving over cut order if cut is specified
      const existing = window.db.findMasterByStyleAndCategory(styleCode, category);
      const effectiveCut = cutQty || (existing ? existing.cut_qty : 0);
      let alreadyRec = existing ? existing.received_qty : 0;
      if (currentEditingLog && currentEditingLog.style_code === styleCode && currentEditingLog.category === category) {
        alreadyRec -= (currentEditingLog.received_qty || 0);
      }

      if (effectiveCut > 0 && (alreadyRec + qty) > effectiveCut) {
        const remainingCut = Math.max(0, effectiveCut - alreadyRec);
        const excess = (alreadyRec + qty) - effectiveCut;
        const confirmed = await showWarningConfirmModal({
          title: "⚠️ Excess Receiving Warning",
          subtitle: `Style: ${styleCode} [${category}]`,
          message: `Updated received quantity (<strong>${qty.toLocaleString()} pcs</strong>) exceeds remaining Cut Order (<strong>${remainingCut.toLocaleString()} pcs</strong>) by <strong style="color: #f43f5e;">+${excess.toLocaleString()} pcs</strong>!`,
          details: [
            { label: "Style & Category", value: `${styleCode} [${category}]` },
            { label: "Total Cut Order", value: `${effectiveCut.toLocaleString()} pcs` },
            { label: "Other Received", value: `${alreadyRec.toLocaleString()} pcs` },
            { label: "Remaining Cut", value: `${remainingCut.toLocaleString()} pcs`, color: "#38bdf8" },
            { label: "New Receiving", value: `${qty.toLocaleString()} pcs`, color: "#f59e0b" },
            { label: "Excess over Cut", value: `+${excess.toLocaleString()} pcs`, color: "#f43f5e" }
          ],
          urduNote: `Received quantity exceeds the recorded cut order. Are you sure you want to save this update?`,
          confirmText: "✓ Yes, Update Excess Receiving",
          cancelText: "✕ Cancel & Adjust Qty"
        });

        if (!confirmed) {
          if (saveBtn) saveBtn.disabled = false;
          saveBtn.textContent = "✓ Update Challan & Recalculate";
          return;
        }
      }

      const beforeRec = window.db.getReceivingLogs().find(r => Number(r.id) === Number(id));
      const beforeRecSnap = beforeRec ? {
        challan_rec: beforeRec.challan_rec,
        date_receive: beforeRec.date_receive,
        style_code: beforeRec.style_code,
        category: beforeRec.category,
        cut_qty: beforeRec.cut_qty,
        received_qty: beforeRec.received_qty,
        remarks: beforeRec.remarks
      } : null;
      const afterRecPayload = {
        challan_rec: challan,
        date_receive: dateStr,
        style_code: styleCode,
        category: category,
        cut_qty: cutQty,
        received_qty: qty,
        remarks: remarks
      };
      await window.db.updateReceivingLog(id, afterRecPayload);
      if (beforeRecSnap) {
        window.undoRedoManager?.record({
          label: `Edit Receiving (${styleCode})`,
          undo: async () => { await window.db.updateReceivingLog(id, beforeRecSnap); },
          redo: async () => { await window.db.updateReceivingLog(id, afterRecPayload); }
        });
      }

      showToast(`✓ Inward Challan #${challan} updated successfully!`);

    } else {
      // Dispatch Over-Check
      const existing = window.db.findMasterByStyleAndCategory(styleCode, category);
      const totalRec = existing ? existing.received_qty : 0;
      let otherDis = existing ? existing.dispatch_from_hemb : 0;
      if (currentEditingLog && currentEditingLog.style_code === styleCode && currentEditingLog.category === category) {
        otherDis -= (currentEditingLog.dispatch_qty || 0);
      }
      const availableHemb = totalRec - otherDis;

      if (totalRec <= 0) {
        const allowDispatch = await confirmUnreceivedDispatchWarning(styleCode, category, qty, otherDis);
        if (!allowDispatch) {
          if (saveBtn) saveBtn.disabled = false;
          saveBtn.textContent = "✓ Update Challan & Recalculate";
          return;
        }
      } else if (qty > availableHemb) {
        const excess = qty - availableHemb;
        const confirmed = await showWarningConfirmModal({
          title: "⚠️ Over-Dispatch Warning",
          subtitle: `Style: ${styleCode} [${category}]`,
          message: `Total received in Hand Embroidery is <strong>${totalRec.toLocaleString()} pcs</strong> and other dispatches equal <strong>${otherDis.toLocaleString()} pcs</strong>.<br><br>Available balance is <strong style="color: #38bdf8;">${Math.max(0, availableHemb).toLocaleString()} pcs</strong>, but you are updating to <strong>${qty.toLocaleString()} pcs</strong> (<strong style="color: #f43f5e;">+${excess.toLocaleString()} pcs excess</strong>)!`,
          details: [
            { label: "Style & Category", value: `${styleCode} [${category}]` },
            { label: "Total Received (Stock)", value: `${totalRec.toLocaleString()} pcs` },
            { label: "Other Dispatched", value: `${otherDis.toLocaleString()} pcs` },
            { label: "Available in H-Emb", value: `${Math.max(0, availableHemb).toLocaleString()} pcs`, color: "#38bdf8" },
            { label: "Updated Dispatch", value: `${qty.toLocaleString()} pcs`, color: "#f59e0b" },
            { label: "Excess / Deficit", value: `+${excess.toLocaleString()} pcs`, color: "#f43f5e" }
          ],
          urduNote: `Dispatches exceed total received from stock. Are you sure you want to update this over-dispatch entry?`,
          confirmText: "✓ Yes, Allow Excess Dispatch",
          cancelText: "✕ Cancel & Adjust Qty"
        });

        if (!confirmed) {
          if (saveBtn) saveBtn.disabled = false;
          saveBtn.textContent = "✓ Update Challan & Recalculate";
          return;
        }
      }

      const beforeDis = window.db.getDispatchLogs().find(d => Number(d.id) === Number(id));
      const beforeDisSnap = beforeDis ? {
        challan_dis: beforeDis.challan_dis,
        date_dispatch: beforeDis.date_dispatch,
        style_code: beforeDis.style_code,
        category: beforeDis.category,
        dispatch_qty: beforeDis.dispatch_qty,
        remarks: beforeDis.remarks
      } : null;
      const afterDisPayload = {
        challan_dis: challan,
        date_dispatch: dateStr,
        style_code: styleCode,
        category: category,
        dispatch_qty: qty,
        remarks: remarks
      };
      await window.db.updateDispatchLog(id, afterDisPayload);
      if (beforeDisSnap) {
        window.undoRedoManager?.record({
          label: `Edit Dispatch (${styleCode})`,
          undo: async () => { await window.db.updateDispatchLog(id, beforeDisSnap); },
          redo: async () => { await window.db.updateDispatchLog(id, afterDisPayload); }
        });
      }

      showToast(`✓ Outward Challan #${challan} updated successfully!`);
    }

    closeModal("modal-edit-log-entry");
    renderAll();

  } catch (err) {
    showAlert(`✕ Error: ${err.message}`);
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = "✓ Update Challan & Recalculate";
    }
  }
}

function openModal(id) {
  const modal = document.getElementById(id);
  if (modal) {
    if (id === "modal-confirm-dialog") {
      modal.style.zIndex = "9999";
    }
    modal.classList.add("open");
    document.body.classList.add("modal-open");
    document.body.style.overflow = "hidden";
    if (!modal.dataset.backdropBound) {
      modal.dataset.backdropBound = "true";
      modal.addEventListener("click", (e) => {
        if (e.target === modal) {
          closeModal(id);
        }
      });
    }
  }
}

function closeModal(id) {
  const modal = document.getElementById(id);
  if (modal) modal.classList.remove("open");
  const openModals = document.querySelectorAll(".modal-backdrop.open");
  if (!openModals || openModals.length === 0) {
    document.body.classList.remove("modal-open");
    document.body.style.overflow = "";
  }
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    const openModals = document.querySelectorAll(".modal-backdrop.open");
    openModals.forEach(m => m.classList.remove("open"));
    document.body.classList.remove("modal-open");
    document.body.style.overflow = "";
  }
});

window.openModal = openModal;
window.closeModal = closeModal;

function openSchemaModal() {
  const codeBlock = document.getElementById("schema-code-block");
  if (codeBlock) {
    codeBlock.textContent = `
-- Neon PostgreSQL Schema for Hand Embroidery System
-- 1. Contractors Master Table
CREATE TABLE IF NOT EXISTS contractors (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  phone VARCHAR(50),
  status VARCHAR(20) DEFAULT 'Active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Master Inventory (Aggregated summary per Style Code + Category)
CREATE TABLE IF NOT EXISTS master_inventory (
  id SERIAL PRIMARY KEY,
  sr_no INT,
  style_code VARCHAR(100) NOT NULL,
  category VARCHAR(50) NOT NULL,
  cut_qty INT NOT NULL DEFAULT 0,
  received_qty INT NOT NULL DEFAULT 0,
  date_receive TEXT,
  challan_rec TEXT,
  dispatch_from_hemb INT NOT NULL DEFAULT 0,
  date_dispatch TEXT,
  challan_dis TEXT,
  contractor_name VARCHAR(100),
  status VARCHAR(30) DEFAULT 'In Progress',
  remarks TEXT,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_style_category UNIQUE (style_code, category)
);

-- 3. Individual Receiving Log (Every receiving challan saved on a new line)
CREATE TABLE IF NOT EXISTS receiving_log (
  id SERIAL PRIMARY KEY,
  sr_no INT,
  style_code VARCHAR(100) NOT NULL,
  category VARCHAR(50) NOT NULL,
  contractor_name VARCHAR(100),
  cut_qty INT DEFAULT 0,
  received_qty INT NOT NULL DEFAULT 0,
  date_receive VARCHAR(100) NOT NULL,
  challan_rec VARCHAR(100),
  remarks TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Individual Dispatch Log (Every dispatch challan saved on a new line)
CREATE TABLE IF NOT EXISTS dispatch_log (
  id SERIAL PRIMARY KEY,
  sr_no INT,
  style_code VARCHAR(100) NOT NULL,
  category VARCHAR(50) NOT NULL,
  contractor_name VARCHAR(100),
  dispatch_qty INT NOT NULL DEFAULT 0,
  date_dispatch VARCHAR(100) NOT NULL,
  challan_dis VARCHAR(100),
  remarks TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Daily Final Style Report
CREATE TABLE IF NOT EXISTS final_style_report (
  id SERIAL PRIMARY KEY,
  report_date DATE NOT NULL DEFAULT CURRENT_DATE,
  serial_no INT NOT NULL,
  style_code VARCHAR(100) NOT NULL,
  category VARCHAR(50) NOT NULL,
  contractor_name VARCHAR(100),
  cut_qty INT DEFAULT 0,
  received_qty INT DEFAULT 0,
  balance_from_stock INT DEFAULT 0,
  balance_from_hemb INT DEFAULT 0,
  time_remarks TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. User Accounts & RBAC Permissions
CREATE TABLE IF NOT EXISTS app_users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(100) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  full_name VARCHAR(150),
  role VARCHAR(50) DEFAULT 'Operator',
  permissions JSONB,
  status VARCHAR(20) DEFAULT 'Active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);
    `.trim();
  }
  openModal("modal-schema");
}

function copySchemaToClipboard() {
  const codeBlock = document.getElementById("schema-code-block");
  if (codeBlock) {
    navigator.clipboard.writeText(codeBlock.textContent).then(() => {
      showToast("Schema SQL copied to clipboard!");
    });
  }
}

// -------------------------------------------------------------
// CSV / Excel Export Utilities
// -------------------------------------------------------------
function exportMasterInventoryToCSV() {
  const list = window.db.getMasterInventory();
  if (list.length === 0) {
    showToast("No data to export", "info");
    return;
  }

  const headers = [
    "SR", "STYLE CODE", "SHIP", "CATEGORY", "CUT QTY",
    "RECEIVED QTY", "BALANCE FROM STOCK", "DATE RECEIVE", "CHALLAN REC",
    "DISPATCH FROM H-EMB", "BALNCE FROM H-EMB", "TOTAL BALANCE",
    "DATE DISPATCH", "CHALLAN DIS", "CONT NAME", "REMARKS"
  ];

  const rows = list.map(item => [
    item.sr_no,
    `"${item.style_code}"`,
    `"${item.ship || ''}"`,
    `"${item.category}"`,
    item.cut_qty,
    item.received_qty,
    item.balance_from_stock,
    `"${item.date_receive || ''}"`,
    `"${item.challan_rec || ''}"`,
    item.dispatch_from_hemb,
    item.balance_from_hemb,
    item.total_balance,
    `"${item.date_dispatch || ''}"`,
    `"${item.challan_dis || ''}"`,
    `"${item.contractor_name || ''}"`,
    `"${item.remarks || ''}"`
  ]);

  downloadCSV("Master_Inventory_Summary.csv", [headers, ...rows]);
}

function exportReceivingLogToCSV() {
  let list = window.db.getReceivingLogs();
  if (list.length === 0) {
    showToast("No receiving entries to export", "info");
    return;
  }

  const searchQuery = (document.getElementById("rec-search-input")?.value || "").toLowerCase().trim();
  const selectedCat = document.getElementById("filter-rec-category")?.value || "";
  const selectedCont = document.getElementById("filter-rec-contractor")?.value || "";
  const dateFromVal = document.getElementById("filter-rec-date-from")?.value || "";
  const dateToVal = document.getElementById("filter-rec-date-to")?.value || "";
  const isFilterActive = Boolean(searchQuery || selectedCat || selectedCont || dateFromVal || dateToVal);

  if (isFilterActive) {
    list = list.filter(item => {
      const codeMatch = (item.style_code || "").toLowerCase().includes(searchQuery);
      const catMatch = (item.category || "").toLowerCase().includes(searchQuery);
      const challanMatch = (item.challan_rec || "").toLowerCase().includes(searchQuery);
      const contMatch = (item.contractor_name || "").toLowerCase().includes(searchQuery);
      const remarksMatch = (item.remarks || "").toLowerCase().includes(searchQuery);
      const dateTextMatch = (item.date_receive || "").toLowerCase().includes(searchQuery);
      const queryPassed = !searchQuery || codeMatch || catMatch || challanMatch || contMatch || remarksMatch || dateTextMatch;

      const catPassed = !selectedCat || (item.category || "").toLowerCase() === selectedCat.toLowerCase();
      const contPassed = !selectedCont || (item.contractor_name || "").toLowerCase() === selectedCont.toLowerCase();
      const datePassed = matchesLogDateFilter(item.date_receive, dateFromVal, dateToVal);

      return queryPassed && catPassed && contPassed && datePassed;
    });
  }

  // Ensure latest / updated entries are first
  list.sort((a, b) => (parseInt(b.sr_no, 10) || parseInt(b.id, 10) || 0) - (parseInt(a.sr_no, 10) || parseInt(a.id, 10) || 0));

  const headers = [
    "SR", "DATE RECEIVE", "CHALLAN REC", "STYLE CODE", "CATEGORY", "CONTRACTOR", "CUT QTY", "RECEIVED QTY", "REMARKS"
  ];

  const rows = list.map(item => [
    item.sr_no || item.id,
    `"${item.date_receive || ''}"`,
    `"${item.challan_rec || ''}"`,
    `"${item.style_code}"`,
    `"${item.category}"`,
    `"${item.contractor_name}"`,
    item.cut_qty || 0,
    item.received_qty,
    `"${item.remarks || ''}"`
  ]);

  const fileName = isFilterActive ? "Inward_Receiving_Challans_Filtered.csv" : "Inward_Receiving_Challans.csv";
  downloadCSV(fileName, [headers, ...rows]);
  showToast(`Exported ${rows.length} receiving challans to CSV`, "success");
}

function exportDispatchLogToCSV() {
  let list = window.db.getDispatchLogs();
  if (list.length === 0) {
    showToast("No dispatch entries to export", "info");
    return;
  }

  const searchQuery = (document.getElementById("dis-search-input")?.value || "").toLowerCase().trim();
  const selectedCat = document.getElementById("filter-dis-category")?.value || "";
  const selectedCont = document.getElementById("filter-dis-contractor")?.value || "";
  const dateFromVal = document.getElementById("filter-dis-date-from")?.value || "";
  const dateToVal = document.getElementById("filter-dis-date-to")?.value || "";
  const isFilterActive = Boolean(searchQuery || selectedCat || selectedCont || dateFromVal || dateToVal);

  if (isFilterActive) {
    list = list.filter(item => {
      const codeMatch = (item.style_code || "").toLowerCase().includes(searchQuery);
      const catMatch = (item.category || "").toLowerCase().includes(searchQuery);
      const challanMatch = (item.challan_dis || "").toLowerCase().includes(searchQuery);
      const contMatch = (item.contractor_name || "").toLowerCase().includes(searchQuery);
      const remarksMatch = (item.remarks || "").toLowerCase().includes(searchQuery);
      const dateTextMatch = (item.date_dispatch || "").toLowerCase().includes(searchQuery);
      const queryPassed = !searchQuery || codeMatch || catMatch || challanMatch || contMatch || remarksMatch || dateTextMatch;

      const catPassed = !selectedCat || (item.category || "").toLowerCase() === selectedCat.toLowerCase();
      const contPassed = !selectedCont || (item.contractor_name || "").toLowerCase() === selectedCont.toLowerCase();
      const datePassed = matchesLogDateFilter(item.date_dispatch, dateFromVal, dateToVal);

      return queryPassed && catPassed && contPassed && datePassed;
    });
  }

  // Ensure latest / updated entries are first
  list.sort((a, b) => (parseInt(b.sr_no, 10) || parseInt(b.id, 10) || 0) - (parseInt(a.sr_no, 10) || parseInt(a.id, 10) || 0));

  const masterList = (window.db && window.db.getMasterInventory) ? window.db.getMasterInventory() : [];

  const headers = [
    "SR", "DATE DISPATCH", "CHALLAN DIS", "STYLE CODE", "CATEGORY", "CONTRACTOR", "CUT QTY", "DISPATCH QTY", "STATUS / REMARKS"
  ];

  const rows = list.map(item => {
    const mMatch = masterList.find(m =>
      (m.style_code || "").trim().toLowerCase() === (item.style_code || "").trim().toLowerCase() &&
      (m.category || "").trim().toLowerCase() === (item.category || "").trim().toLowerCase()
    );
    const cutQty = (item.cut_qty != null && item.cut_qty !== "") ? Number(item.cut_qty) : (mMatch ? (mMatch.cut_qty || 0) : 0);

    return [
      item.sr_no || item.id,
      `"${item.date_dispatch || ''}"`,
      `"${item.challan_dis || ''}"`,
      `"${item.style_code}"`,
      `"${item.category}"`,
      `"${item.contractor_name}"`,
      cutQty,
      item.dispatch_qty,
      `"${item.remarks || ''}"`
    ];
  });

  const fileName = isFilterActive ? "Outward_Dispatch_Challans_Filtered.csv" : "Outward_Dispatch_Challans.csv";
  downloadCSV(fileName, [headers, ...rows]);
  showToast(`Exported ${rows.length} dispatch challans to CSV`, "success");
}

function exportFinalStylesToCSV() {
  const list = window.db.getFinalStyles();
  const dateStr = window.db.getReportDate();

  const headers = [
    "S NO", "STYLE CODE", "CATEGORY", "CONT NAME", "CUT QTY",
    "RECEIVED QTY", "BALANCE FROM STOCK", "DISPATCH HAND EMB", "BALNCE FROM H-EMB", "TIME / REMARKS"
  ];

  const rows = list.map(item => [
    item.s_no,
    `"${item.style_code}"`,
    `"${item.category}"`,
    `"${item.contractor_name}"`,
    item.cut_qty,
    item.received_qty,
    item.balance_from_stock,
    item.dispatch_from_hemb || 0,
    item.balance_from_hemb,
    `"${item.time_remarks || ''}"`
  ]);

  downloadCSV(`Final_Style_Report_${dateStr}.csv`, [headers, ...rows]);
}

function downloadCSV(filename, rows) {
  const csvContent = "data:text/csv;charset=utf-8," + rows.map(e => e.join(",")).join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  showToast(`Downloaded ${filename}!`);
}

// -------------------------------------------------------------
// Helpers
// -------------------------------------------------------------
function getCurrentDateShort() {
  const d = new Date();
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const year = String(d.getFullYear()).slice(-2);
  return `${day}-${month}-${year}`;
}

// Convert DD-MM-YY or DD-MM-YYYY or ISO to YYYY-MM-DD for native HTML5 <input type="date">
function toIsoDateInput(val) {
  if (!val) return new Date().toISOString().slice(0, 10);
  const s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})$/);
  if (dmy) {
    const day = dmy[1].padStart(2, "0");
    const month = dmy[2].padStart(2, "0");
    let year = dmy[3];
    if (year.length === 2) {
      year = parseInt(year, 10) < 70 ? `20${year}` : `19${year}`;
    }
    return `${year}-${month}-${day}`;
  }
  return new Date().toISOString().slice(0, 10);
}

// Convert YYYY-MM-DD to standard short date DD-MM-YY for table & database storage
function formatStorageDate(val) {
  if (!val) return getCurrentDateShort();
  const s = String(val).trim();
  const ymd = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (ymd) {
    const y = ymd[1].slice(-2);
    const m = ymd[2];
    const d = ymd[3];
    return `${d}-${m}-${y}`;
  }
  return s;
}

function escapeHtml(str) {
  if (typeof str !== "string") return str;
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// ====================================================================
// AUTHENTICATION & ROLE-BASED ACCESS CONTROL (RBAC) CONTROLLERS
// ====================================================================

// -------------------------------------------------------------
// 5-MINUTE AUTO LOGOUT INACTIVITY SYSTEM
// -------------------------------------------------------------
const INACTIVITY_TIMEOUT_MS = 5 * 60 * 1000; // 5 minutes (300,000 ms)
let inactivityTimer = null;
let lastUserActivity = Date.now();
let activityListenersAttached = false;

function recordUserActivity() {
  const now = Date.now();
  if (now - lastUserActivity < 1000) return; // throttle 1s
  lastUserActivity = now;
  try {
    localStorage.setItem("craftflow_last_activity", String(now));
  } catch (e) { }
  resetInactivityTimer();
}

function resetInactivityTimer() {
  if (inactivityTimer) {
    clearTimeout(inactivityTimer);
    inactivityTimer = null;
  }

  // Only track when user is authenticated in current session
  if (!window.db || !window.db.getCurrentUser() || sessionStorage.getItem("craftflow_session_active") !== "true") return;

  inactivityTimer = setTimeout(() => {
    checkAndTriggerInactivityLogout();
  }, INACTIVITY_TIMEOUT_MS);
}

function checkAndTriggerInactivityLogout() {
  const sessionActive = sessionStorage.getItem("craftflow_session_active") === "true";
  if (!sessionActive || !window.db || !window.db.getCurrentUser()) return;

  const last = parseInt(localStorage.getItem("craftflow_last_activity") || "0", 10) || lastUserActivity;
  const elapsed = Date.now() - last;

  if (elapsed >= INACTIVITY_TIMEOUT_MS) {
    performInactivityAutoLogout();
  } else {
    // User was active in another tab, reschedule
    const remaining = INACTIVITY_TIMEOUT_MS - elapsed;
    inactivityTimer = setTimeout(() => {
      checkAndTriggerInactivityLogout();
    }, Math.max(1000, remaining));
  }
}

function performInactivityAutoLogout() {
  stopInactivityTimer();
  sessionStorage.removeItem("craftflow_session_active");

  const overlay = document.getElementById("auth-screen-overlay");
  if (overlay) overlay.style.display = "flex";

  const userInput = document.getElementById("login-username");
  if (userInput) userInput.value = "";

  const passInput = document.getElementById("login-password");
  if (passInput) {
    passInput.value = "";
    passInput.setAttribute("type", "password");
  }

  const errorAlert = document.getElementById("auth-error-alert");
  if (errorAlert) {
    errorAlert.style.display = "block";
    errorAlert.textContent = "Session locked due to 5 minutes of inactivity. Please enter your password to resume.";
  }

  if (typeof showToast === "function") {
    showToast("Workspace locked due to 5 minutes of inactivity.", "warning");
  }
}

function initInactivityTimer() {
  if (!activityListenersAttached) {
    const events = ["mousedown", "mousemove", "keydown", "scroll", "touchstart", "click"];
    events.forEach(evt => {
      window.addEventListener(evt, recordUserActivity, { passive: true });
    });

    // Cross-tab synchronization of activity
    window.addEventListener("storage", (e) => {
      if (e.key === "craftflow_last_activity") {
        lastUserActivity = parseInt(e.newValue || "0", 10) || Date.now();
        resetInactivityTimer();
      }
    });

    activityListenersAttached = true;
  }
  recordUserActivity();
}

function stopInactivityTimer() {
  if (inactivityTimer) {
    clearTimeout(inactivityTimer);
    inactivityTimer = null;
  }
}

function initAuthSystem() {
  const overlay = document.getElementById("auth-screen-overlay");
  const loginForm = document.getElementById("form-login");
  const togglePassBtn = document.getElementById("btn-toggle-login-pass");
  const logoutBtn = document.getElementById("btn-user-logout");
  const passInput = document.getElementById("login-password");
  const errorAlert = document.getElementById("auth-error-alert");

  // Show/Hide Password Toggle
  if (togglePassBtn && passInput) {
    togglePassBtn.addEventListener("click", () => {
      const isPass = passInput.getAttribute("type") === "password";
      passInput.setAttribute("type", isPass ? "text" : "password");
      const eyeOpen = togglePassBtn.querySelector(".eye-open");
      const eyeClosed = togglePassBtn.querySelector(".eye-closed");
      if (eyeOpen && eyeClosed) {
        eyeOpen.style.display = isPass ? "none" : "block";
        eyeClosed.style.display = isPass ? "block" : "none";
      } else {
        togglePassBtn.textContent = isPass ? "Hide" : "Show";
      }
      togglePassBtn.setAttribute("title", isPass ? "Hide password" : "Show password");
      togglePassBtn.setAttribute("aria-label", isPass ? "Hide password" : "Show password");
    });
  }

  // Check current session
  const currentUser = window.db.getCurrentUser();
  const sessionActive = sessionStorage.getItem("craftflow_session_active") === "true";
  const lastActivity = parseInt(localStorage.getItem("craftflow_last_activity") || "0", 10);
  const now = Date.now();
  const isExpired = !lastActivity || (now - lastActivity >= INACTIVITY_TIMEOUT_MS);

  if (currentUser && sessionActive && !isExpired) {
    if (overlay) overlay.style.display = "none";
    updateHeaderUserProfile(currentUser);
    applyUserPermissions(currentUser, true);
    initInactivityTimer(); // Start 5-minute inactivity tracker
  } else {
    // Show login overlay by default
    if (overlay) overlay.style.display = "flex";
    sessionStorage.removeItem("craftflow_session_active");
    stopInactivityTimer();

    const uInp = document.getElementById("login-username");
    const pInp = document.getElementById("login-password");
    if (uInp) uInp.value = "";
    if (pInp) pInp.value = "";

    // Clear again after short delay to prevent browser autofill
    setTimeout(() => {
      if (sessionStorage.getItem("craftflow_session_active") !== "true") {
        if (uInp) uInp.value = "";
        if (pInp) pInp.value = "";
      }
    }, 60);
  }

  // Handle Enter key on Login Inputs directly to submit
  const handleAuthEnter = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const submitBtn = document.getElementById("btn-submit-login");
      if (submitBtn) {
        submitBtn.click();
      } else if (loginForm) {
        loginForm.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
      }
    }
  };
  const uInpEl = document.getElementById("login-username");
  if (uInpEl) uInpEl.addEventListener("keydown", handleAuthEnter);
  if (passInput) passInput.addEventListener("keydown", handleAuthEnter);

  // Handle Login Submission
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const usernameInput = document.getElementById("login-username");
      const username = usernameInput ? usernameInput.value.trim() : "";
      const password = passInput ? passInput.value : "";
      const submitBtn = document.getElementById("btn-submit-login");

      if (errorAlert) {
        errorAlert.style.display = "none";
        errorAlert.textContent = "";
      }

      if (!username || !password) {
        if (errorAlert) {
          errorAlert.style.display = "block";
          errorAlert.textContent = "Please enter both username and password.";
        }
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Verifying...";
      }

      let result;
      try {
        result = await window.db.authenticateUser(username, password);
      } catch (authErr) {
        result = { success: false, error: authErr.message || "Authentication error." };
      }

      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.innerHTML = "🔐 Sign In to Workspace";
      }

      if (result.success) {
        sessionStorage.setItem("craftflow_session_active", "true");
        localStorage.setItem("craftflow_last_activity", String(Date.now()));

        if (overlay) overlay.style.display = "none";
        if (passInput) {
          passInput.value = "";
          passInput.setAttribute("type", "password");
          const eyeOpen = togglePassBtn ? togglePassBtn.querySelector(".eye-open") : null;
          const eyeClosed = togglePassBtn ? togglePassBtn.querySelector(".eye-closed") : null;
          if (eyeOpen && eyeClosed) {
            eyeOpen.style.display = "block";
            eyeClosed.style.display = "none";
          }
        }
        updateHeaderUserProfile(result.user);
        applyUserPermissions(result.user);
        renderAll();
        checkNeonStatus();
        startLiveNeonConnection();
        initInactivityTimer(); // Start 5-minute inactivity tracker on login

        // Auto-navigate to saved tab if permitted, else Dashboard, else first accessible tab
        const savedTab = sessionStorage.getItem("craftflow_current_tab") || localStorage.getItem("craftflow_current_tab");
        const canViewSaved = savedTab && window.db.canUserAccessTab(savedTab.replace(/-/g, '_'), result.user);
        const canViewDash = window.db.canUserAccessTab("dashboard", result.user);
        if (canViewSaved && typeof switchTab === "function") {
          switchTab(savedTab);
        } else if (canViewDash && typeof switchTab === "function") {
          switchTab("dashboard");
        } else if (typeof switchTab === "function") {
          const tabs = ["master-inventory", "receiving-log", "dispatch-log", "designer-samples", "final-style", "work-distribution", "pending-styles", "payment-sheet", "contractor-wages", "contractors"];
          const firstTab = tabs.find(t => window.db.canUserAccessTab(t.replace(/-/g, '_'), result.user));
          if (firstTab) switchTab(firstTab);
        }

        showToast(`Welcome back, ${result.user.full_name || result.user.username}!`, "success");
      } else {
        if (errorAlert) {
          errorAlert.style.display = "block";
          errorAlert.textContent = result.error || "Invalid username or password.";
        }
        if (passInput) {
          passInput.value = "";
          passInput.focus();
        }
      }
    });
  }

  // Handle Logout
  if (logoutBtn) {
    logoutBtn.addEventListener("click", () => {
      if (confirm("Are you sure you want to sign out of Hamza Flow?")) {
        stopInactivityTimer();
        sessionStorage.removeItem("craftflow_session_active");
        sessionStorage.removeItem("craftflow_current_tab");
        localStorage.removeItem("craftflow_last_activity");
        localStorage.removeItem("craftflow_current_tab");
        window.db.logoutUser();
        if (overlay) overlay.style.display = "flex";
        if (passInput) {
          passInput.value = "";
          passInput.setAttribute("type", "password");
          const eyeOpen = togglePassBtn ? togglePassBtn.querySelector(".eye-open") : null;
          const eyeClosed = togglePassBtn ? togglePassBtn.querySelector(".eye-closed") : null;
          if (eyeOpen && eyeClosed) {
            eyeOpen.style.display = "block";
            eyeClosed.style.display = "none";
          }
          if (togglePassBtn) {
            togglePassBtn.setAttribute("title", "Show password");
            togglePassBtn.setAttribute("aria-label", "Show password");
          }
        }
        if (errorAlert) errorAlert.style.display = "none";
        const userInput = document.getElementById("login-username");
        if (userInput) {
          userInput.value = "";
          userInput.focus();
        }
        if (passInput) passInput.value = "";
        showToast("Signed out successfully.", "info");
      }
    });
  }
}

function canCurrentManageUsers(user = null) {
  if (window.db && typeof window.db.canUserManageUsers === "function") {
    return window.db.canUserManageUsers(user);
  }
  const cur = user || (window.db && typeof window.db.getCurrentUser === "function" ? window.db.getCurrentUser() : null);
  if (!cur) return false;
  const role = (cur.role || "").toLowerCase().trim();
  return role === "admin" || cur.id === 1 || !!(cur.permissions && cur.permissions.actions && cur.permissions.actions.can_manage_users);
}

function updateHeaderUserProfile(user) {
  if (!user) return;
  const avatarEl = document.getElementById("header-user-avatar");
  const nameEl = document.getElementById("header-user-name");
  const roleEl = document.getElementById("header-user-role");
  const mgmtBtn = document.getElementById("btn-open-user-mgmt");

  // Mobile Drawer Profile Elements
  const mobileDrawerAvatar = document.getElementById("mobile-drawer-avatar");
  const mobileDrawerName = document.getElementById("mobile-drawer-username");
  const mobileDrawerRole = document.getElementById("mobile-drawer-role");

  if (avatarEl) {
    const names = (user.full_name || user.username || "U").trim().split(" ");
    let initials = names[0].charAt(0).toUpperCase();
    if (names.length > 1) initials += names[names.length - 1].charAt(0).toUpperCase();
    avatarEl.textContent = initials;
    if (mobileDrawerAvatar) mobileDrawerAvatar.textContent = initials;
  }

  if (nameEl) nameEl.textContent = user.full_name || user.username;
  if (mobileDrawerName) mobileDrawerName.textContent = user.full_name || user.username;

  if (roleEl) {
    const roleCapitalized = (user.role || "User").charAt(0).toUpperCase() + (user.role || "User").slice(1);
    roleEl.textContent = roleCapitalized;
    if (mobileDrawerRole) mobileDrawerRole.textContent = roleCapitalized;
  }

  if (mgmtBtn) {
    // Only Admin or explicitly permitted users can open User Management & Permissions
    const canManage = canCurrentManageUsers(user);
    if (canManage) {
      mgmtBtn.classList.remove("is-hidden");
      mgmtBtn.style.setProperty("display", "inline-flex", "important");
    } else {
      mgmtBtn.classList.add("is-hidden");
      mgmtBtn.style.setProperty("display", "none", "important");
    }
  }
}

function applyUserPermissions(user, skipAutoSwitch = false) {
  if (!user) return;
  updateHeaderUserProfile(user);

  const tabButtons = document.querySelectorAll(".nav-tab-btn");
  const mobileNavItems = document.querySelectorAll(".mobile-nav-item");
  let firstVisibleTab = null;
  let currentActiveAllowed = false;

  tabButtons.forEach(btn => {
    const dataTab = btn.getAttribute("data-tab");
    const permKey = dataTab.replace(/-/g, "_");
    const isAllowed = window.db.canUserAccessTab(permKey, user);

    btn.style.display = isAllowed ? "" : "none";

    if (isAllowed && !firstVisibleTab) {
      firstVisibleTab = dataTab;
    }

    if (btn.classList.contains("active")) {
      currentActiveAllowed = isAllowed;
    }
  });

  mobileNavItems.forEach(item => {
    const dataTab = item.getAttribute("data-tab");
    if (dataTab) {
      const permKey = dataTab.replace(/-/g, "_");
      const isAllowed = window.db.canUserAccessTab(permKey, user);
      item.style.display = isAllowed ? "" : "none";
    }
  });

  document.querySelectorAll(".mobile-bottom-nav-item").forEach(item => {
    const dataTab = item.getAttribute("data-tab");
    if (dataTab) {
      const permKey = dataTab.replace(/-/g, "_");
      const isAllowed = window.db.canUserAccessTab(permKey, user);
      item.style.display = isAllowed ? "" : "none";
    }
  });

  // If active tab is forbidden for this user, jump to first allowed tab (unless initial startup restores savedTab)
  if (!skipAutoSwitch && !currentActiveAllowed && firstVisibleTab) {
    switchTab(firstVisibleTab);
  }

  // Action Permissions (Create, Edit, Delete)
  const canCreate = window.db.canUserPerformAction("can_create", user);
  const canDelete = window.db.canUserPerformAction("can_delete", user);

  // Toggle Create Buttons
  const createBtnIds = [
    "btn-open-new-entry",
    "btn-quick-receiving",
    "btn-quick-dispatch",
    "btn-open-rec-modal",
    "btn-open-dis-modal",
    "btn-open-ds-modal",
    "btn-open-new-contractor",
    "btn-add-final-style",
    "btn-auto-populate-active",
    "btn-open-payment-modal",
    "btn-auto-populate-payment"
  ];
  createBtnIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.display = canCreate ? "" : "none";
  });

  // Pending Styles tab: any user with tab access can add manual styles
  const psAddBtn = document.getElementById("btn-open-ps-modal");
  if (psAddBtn) {
    psAddBtn.style.display = window.db.canUserAccessTab("pending_styles", user) ? "" : "none";
  }

  // Global Undo/Redo visibility follows the same tab/action permission rules
  updateUndoRedoVisibility(user);

  // Toggle Wipe Data Button
  const clearBtn = document.getElementById("btn-clear-all");
  if (clearBtn) clearBtn.style.display = canDelete ? "" : "none";
}

// -------------------------------------------------------------
// USER MANAGEMENT MODAL CONTROLLER (ADMIN ONLY)
// -------------------------------------------------------------
function initUserManagementHandlers() {
  const openMgmtBtn = document.getElementById("btn-open-user-mgmt");
  const createNewUserBtn = document.getElementById("btn-create-new-user");
  const userForm = document.getElementById("form-user-account");
  const roleSelect = document.getElementById("user-form-role");
  const btnSelectAll = document.getElementById("btn-select-all-tabs");
  const btnDeselectAll = document.getElementById("btn-deselect-all-tabs");

  if (openMgmtBtn) {
    openMgmtBtn.addEventListener("click", () => {
      if (!canCurrentManageUsers()) {
        showToast("Access Denied: Only Administrator / Software Owner can manage accounts.", "error");
        return;
      }
      renderUsersTable();
      openModal("modal-user-management");
    });
  }

  if (createNewUserBtn) {
    createNewUserBtn.addEventListener("click", () => {
      if (!canCurrentManageUsers()) {
        showToast("Access Denied: Only Administrator / Software Owner can create users.", "error");
        return;
      }
      openUserFormModal(null);
    });
  }

  if (btnSelectAll) {
    btnSelectAll.addEventListener("click", () => {
      setAllTabCheckboxes(true);
    });
  }

  if (btnDeselectAll) {
    btnDeselectAll.addEventListener("click", () => {
      setAllTabCheckboxes(false);
    });
  }

  if (roleSelect) {
    roleSelect.addEventListener("change", (e) => {
      applyRolePreset(e.target.value);
    });
  }

  if (userForm) {
    userForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      await saveUserAccountFromForm();
    });
  }
}

function renderUsersTable() {
  const tbody = document.getElementById("tbody-users-list");
  if (!tbody) return;

  const canManage = canCurrentManageUsers();
  const createNewUserBtn = document.getElementById("btn-create-new-user");
  if (createNewUserBtn) {
    if (canManage) {
      createNewUserBtn.style.setProperty("display", "inline-flex", "important");
    } else {
      createNewUserBtn.style.setProperty("display", "none", "important");
    }
  }

  if (!canManage) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 2rem; color: var(--accent-rose); font-weight: 600;">Access Denied: Only Administrator / Software Owner can view or manage staff accounts.</td></tr>`;
    return;
  }

  const users = window.db.getUsers();
  const currentSession = window.db.getCurrentUser();

  if (users.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; padding: 2rem; color: var(--text-muted);">No users found.</td></tr>`;
    return;
  }

  tbody.innerHTML = users.map((u, idx) => {
    const isPrimaryAdmin = u.id === 1;
    const isSelf = currentSession && currentSession.id === u.id;

    // Tab badges
    const tabs = u.permissions?.tabs || {};
    const allowedTabNames = [];
    if (tabs.master_inventory) allowedTabNames.push("Master");
    if (tabs.receiving_log) allowedTabNames.push("Receiving");
    if (tabs.dispatch_log) allowedTabNames.push("Dispatch");
    if (tabs.designer_samples) allowedTabNames.push("Designer");
    if (tabs.final_style) allowedTabNames.push("Daily Sheet");
    if (tabs.contractors) allowedTabNames.push("Contractors");
    if (tabs.work_distribution || (u.role === "admin")) allowedTabNames.push("Distribution");
    if (tabs.pending_styles || (u.role === "admin")) allowedTabNames.push("Pending Styles");
    if (tabs.payment_sheet || (u.role === "admin")) allowedTabNames.push("Payment");
    if (tabs.contractor_wages || (u.role === "admin")) allowedTabNames.push("Wages & Split");
    if (tabs.neon_sync) allowedTabNames.push("Neon");

    const tabsHtml = u.role === "admin"
      ? `<span class="badge-tag inline" style="background: rgba(99, 102, 241, 0.15); color: #818cf8;">All Tabs (8/8)</span>`
      : allowedTabNames.length > 0
        ? `<div style="display: flex; flex-wrap: wrap; gap: 3px;">${allowedTabNames.map(t => `<span class="badge-tag" style="font-size: 0.675rem; padding: 1px 6px;">${t}</span>`).join("")}</div>`
        : `<span style="color: var(--text-faint); font-size: 0.75rem;">None</span>`;

    // Action rights badges
    const actions = u.permissions?.actions || {};
    let actionsHtml = "";
    if (u.role === "admin") {
      actionsHtml = `<span class="badge-tag inline" style="color: #38bdf8;">Full Access (All Rights)</span>`;
    } else {
      const rights = [];
      if (actions.can_create) rights.push(`<span class="badge-tag inline" style="padding: 1px 5px; font-size: 0.675rem;">➕ Create</span>`);
      if (actions.can_edit) rights.push(`<span class="badge-tag alter" style="padding: 1px 5px; font-size: 0.675rem;">✏️ Edit</span>`);
      if (actions.can_delete) rights.push(`<span class="badge-tag issue" style="padding: 1px 5px; font-size: 0.675rem;">✕ Delete</span>`);
      if (actions.can_manage_users) rights.push(`<span class="badge-tag inline" style="color: #c084fc; padding: 1px 5px; font-size: 0.675rem;">👥 Users</span>`);
      if (rights.length === 0) rights.push(`<span class="badge-tag" style="background: rgba(148,163,184,0.1); color: #94a3b8; font-size: 0.675rem; padding: 1px 6px;">👁️ View Only</span>`);
      actionsHtml = `<div style="display: flex; flex-wrap: wrap; gap: 3px;">${rights.join("")}</div>`;
    }

    const statusBadge = (u.status === "Active")
      ? `<span class="badge-tag inline" style="font-size: 0.7rem;">Active</span>`
      : `<span class="badge-tag issue" style="font-size: 0.7rem;">Disabled</span>`;

    const roleColor = u.role === "admin" ? "#818cf8" : (u.role === "manager" ? "#38bdf8" : (u.role === "operator" ? "#34d399" : "#fbbf24"));

    return `
      <tr>
        <td style="text-align: center; font-weight: 700; color: var(--text-muted); font-family: var(--font-mono);">${idx + 1}</td>
        <td>
          <div style="font-weight: 700; color: var(--text-main);">${escapeHtml(u.full_name || u.username)} ${isSelf ? `<span class="badge-tag inline" style="font-size: 0.65rem; margin-left: 4px;">You</span>` : ""}</div>
          <div style="font-size: 0.725rem; color: var(--text-muted); font-family: var(--font-mono);">@${escapeHtml(u.username)}</div>
        </td>
        <td>
          <span style="font-weight: 700; color: ${roleColor}; text-transform: capitalize; font-size: 0.8rem;">
            ${escapeHtml(u.role || 'user')}
          </span>
        </td>
        <td>${tabsHtml}</td>
        <td>${actionsHtml}</td>
        <td style="text-align: center;">${statusBadge}</td>
        <td style="text-align: center; white-space: nowrap;">
          <button class="btn btn-secondary btn-sm" style="color: var(--primary); padding: 2px 7px; margin-right: 4px;" onclick="openUserFormModal(${u.id})" title="Edit user permissions">
            ✏️ Edit
          </button>
          ${!isPrimaryAdmin ? `
            <button class="btn btn-secondary btn-sm" style="color: var(--accent-rose); padding: 2px 6px;" onclick="deleteUserAccountAction(${u.id})" title="Delete user">
              ✕
            </button>
          ` : `
            <button class="btn btn-secondary btn-sm" style="opacity: 0.3; cursor: not-allowed; padding: 2px 6px;" disabled title="Primary Admin protected">
              🔒
            </button>
          `}
        </td>
      </tr>
    `;
  }).join("");
}

function openUserFormModal(userId = null) {
  if (!canCurrentManageUsers()) {
    showToast("Access Denied: Only Administrator / Software Owner can create or modify accounts.", "error");
    return;
  }

  const form = document.getElementById("form-user-account");
  if (form) form.reset();

  const alertBox = document.getElementById("modal-user-alert");
  if (alertBox) alertBox.style.display = "none";

  const titleEl = document.getElementById("user-form-modal-title");
  const subEl = document.getElementById("user-form-modal-subtitle");
  const idInput = document.getElementById("user-form-id");
  const usernameInput = document.getElementById("user-form-username");
  const passHint = document.getElementById("user-password-hint");
  const passInput = document.getElementById("user-form-password");
  const roleSelect = document.getElementById("user-form-role");
  const statusSelect = document.getElementById("user-form-status");

  if (userId) {
    const user = window.db.getUserById(userId);
    if (!user) return;

    if (titleEl) titleEl.textContent = `Edit User: ${user.full_name}`;
    if (subEl) subEl.textContent = `Modify account details, roles, and granular access rights for @${user.username}`;
    if (idInput) idInput.value = user.id;
    if (usernameInput) {
      usernameInput.value = user.username;
      usernameInput.disabled = (user.id === 1);
    }
    const fullnameInput = document.getElementById("user-form-fullname");
    if (fullnameInput) fullnameInput.value = user.full_name;

    if (passInput) {
      passInput.value = "";
      passInput.placeholder = "•••••••• (Leave blank to keep unchanged)";
      passInput.required = false;
    }
    if (passHint) passHint.textContent = "(Leave blank to keep current)";

    if (roleSelect) {
      roleSelect.value = user.role || "operator";
      roleSelect.disabled = (user.id === 1);
    }
    if (statusSelect) {
      statusSelect.value = user.status || "Active";
      statusSelect.disabled = (user.id === 1);
    }

    const tabs = user.permissions?.tabs || {};
    const checkEl = (id, val) => { const el = document.getElementById(id); if (el) el.checked = !!val; };

    checkEl("perm-tab-dashboard", tabs.dashboard !== undefined ? tabs.dashboard : true);
    checkEl("perm-tab-master", tabs.master_inventory);
    checkEl("perm-tab-rec", tabs.receiving_log);
    checkEl("perm-tab-dis", tabs.dispatch_log);
    checkEl("perm-tab-designer", tabs.designer_samples !== undefined ? tabs.designer_samples : Boolean(tabs.receiving_log || tabs.dispatch_log));
    checkEl("perm-tab-final", tabs.final_style);
    checkEl("perm-tab-cont", tabs.contractors);
    checkEl("perm-tab-dist", tabs.work_distribution !== undefined ? tabs.work_distribution : true);
    checkEl("perm-tab-pending-styles", tabs.pending_styles !== undefined ? tabs.pending_styles : true);
    checkEl("perm-tab-payment", tabs.payment_sheet !== undefined ? tabs.payment_sheet : true);
    checkEl("perm-tab-wages", tabs.contractor_wages !== undefined ? tabs.contractor_wages : true);
    checkEl("perm-tab-neon", tabs.neon_sync);

    const actions = user.permissions?.actions || {};
    checkEl("perm-action-create", actions.can_create);
    checkEl("perm-action-edit", actions.can_edit);
    checkEl("perm-action-delete", actions.can_delete);
    checkEl("perm-action-manage-users", actions.can_manage_users || user.role === "admin");

  } else {
    if (titleEl) titleEl.textContent = "Add New User Account";
    if (subEl) subEl.textContent = "Create login credentials and customize access permissions";
    if (idInput) idInput.value = "";
    if (usernameInput) {
      usernameInput.value = "";
      usernameInput.disabled = false;
    }
    const fullnameInput = document.getElementById("user-form-fullname");
    if (fullnameInput) fullnameInput.value = "";

    if (passInput) {
      passInput.value = "";
      passInput.placeholder = "Enter initial password";
      passInput.required = true;
    }
    if (passHint) passHint.textContent = "(Required for new user)";

    if (roleSelect) {
      roleSelect.value = "operator";
      roleSelect.disabled = false;
    }
    if (statusSelect) {
      statusSelect.value = "Active";
      statusSelect.disabled = false;
    }

    applyRolePreset("operator");
  }

  openModal("modal-user-form");
}

function applyRolePreset(role) {
  const checkEl = (id, val) => { const el = document.getElementById(id); if (el) el.checked = !!val; };

  if (role === "admin") {
    setAllTabCheckboxes(true);
    checkEl("perm-action-create", true);
    checkEl("perm-action-edit", true);
    checkEl("perm-action-delete", true);
    checkEl("perm-action-manage-users", true);
  } else if (role === "manager") {
    checkEl("perm-tab-dashboard", true);
    checkEl("perm-tab-master", true);
    checkEl("perm-tab-rec", true);
    checkEl("perm-tab-dis", true);
    checkEl("perm-tab-designer", true);
    checkEl("perm-tab-final", true);
    checkEl("perm-tab-dist", true);
    checkEl("perm-tab-pending-styles", true);
    checkEl("perm-tab-cont", true);
    checkEl("perm-tab-payment", true);
    checkEl("perm-tab-wages", true);
    checkEl("perm-tab-neon", false);
    checkEl("perm-action-create", true);
    checkEl("perm-action-edit", true);
    checkEl("perm-action-delete", false);
    checkEl("perm-action-manage-users", false);
  } else if (role === "operator") {
    checkEl("perm-tab-dashboard", true);
    checkEl("perm-tab-master", true);
    checkEl("perm-tab-rec", true);
    checkEl("perm-tab-dis", true);
    checkEl("perm-tab-designer", true);
    checkEl("perm-tab-final", false);
    checkEl("perm-tab-dist", true);
    checkEl("perm-tab-pending-styles", true);
    checkEl("perm-tab-cont", false);
    checkEl("perm-tab-payment", true);
    checkEl("perm-tab-wages", true);
    checkEl("perm-tab-neon", false);
    checkEl("perm-action-create", true);
    checkEl("perm-action-edit", false);
    checkEl("perm-action-delete", false);
    checkEl("perm-action-manage-users", false);
  } else if (role === "viewer") {
    checkEl("perm-tab-dashboard", true);
    checkEl("perm-tab-master", true);
    checkEl("perm-tab-rec", true);
    checkEl("perm-tab-dis", true);
    checkEl("perm-tab-designer", true);
    checkEl("perm-tab-final", true);
    checkEl("perm-tab-dist", true);
    checkEl("perm-tab-pending-styles", true);
    checkEl("perm-tab-cont", true);
    checkEl("perm-tab-payment", true);
    checkEl("perm-tab-wages", true);
    checkEl("perm-tab-neon", false);
    checkEl("perm-action-create", false);
    checkEl("perm-action-edit", false);
    checkEl("perm-action-delete", false);
    checkEl("perm-action-manage-users", false);
  }
}

function setAllTabCheckboxes(val) {
  const ids = ["perm-tab-dashboard", "perm-tab-master", "perm-tab-rec", "perm-tab-dis", "perm-tab-designer", "perm-tab-final", "perm-tab-dist", "perm-tab-pending-styles", "perm-tab-cont", "perm-tab-payment", "perm-tab-wages", "perm-tab-neon"];
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.checked = val;
  });
}

function showUserFormAlert(msg, type = "error") {
  const alertBox = document.getElementById("modal-user-alert");
  if (!alertBox) return;
  alertBox.style.display = "block";
  if (type === "error") {
    alertBox.style.background = "rgba(244, 63, 94, 0.15)";
    alertBox.style.border = "1px solid #f43f5e";
    alertBox.style.color = "#fda4af";
  } else {
    alertBox.style.background = "rgba(16, 185, 129, 0.15)";
    alertBox.style.border = "1px solid #10b981";
    alertBox.style.color = "#34d399";
  }
  alertBox.textContent = msg;
}

async function saveUserAccountFromForm() {
  if (!canCurrentManageUsers()) {
    showUserFormAlert("Access Denied: Only Administrator / Software Owner can save user accounts.", "error");
    return;
  }

  const alertBox = document.getElementById("modal-user-alert");
  if (alertBox) alertBox.style.display = "none";

  const idVal = document.getElementById("user-form-id")?.value;
  const username = (document.getElementById("user-form-username")?.value || "").trim();
  const fullname = (document.getElementById("user-form-fullname")?.value || "").trim();
  const password = (document.getElementById("user-form-password")?.value || "").trim();
  const role = document.getElementById("user-form-role")?.value || "operator";
  const status = document.getElementById("user-form-status")?.value || "Active";

  if (!username) {
    showUserFormAlert("Username is required.", "error");
    return;
  }
  if (!fullname) {
    showUserFormAlert("Full Name / Designation is required.", "error");
    return;
  }
  if (!idVal && !password) {
    showUserFormAlert("Password is required for new accounts.", "error");
    return;
  }

  const isChecked = (id) => !!document.getElementById(id)?.checked;

  const permissions = {
    tabs: {
      dashboard: isChecked("perm-tab-dashboard"),
      master_inventory: isChecked("perm-tab-master"),
      receiving_log: isChecked("perm-tab-rec"),
      dispatch_log: isChecked("perm-tab-dis"),
      designer_samples: isChecked("perm-tab-designer"),
      final_style: isChecked("perm-tab-final"),
      work_distribution: isChecked("perm-tab-dist"),
      pending_styles: isChecked("perm-tab-pending-styles"),
      contractors: isChecked("perm-tab-cont"),
      payment_sheet: isChecked("perm-tab-payment"),
      contractor_wages: isChecked("perm-tab-wages"),
      neon_sync: isChecked("perm-tab-neon")
    },
    actions: {
      can_create: isChecked("perm-action-create"),
      can_edit: isChecked("perm-action-edit"),
      can_delete: isChecked("perm-action-delete"),
      can_manage_users: isChecked("perm-action-manage-users")
    }
  };

  // If role is admin, ensure full access
  if (role === "admin") {
    Object.keys(permissions.tabs).forEach(k => permissions.tabs[k] = true);
    Object.keys(permissions.actions).forEach(k => permissions.actions[k] = true);
  }

  const saveBtn = document.getElementById("btn-save-user-account");
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";
  }

  try {
    const saved = await window.db.saveUserAccount({
      id: idVal ? parseInt(idVal, 10) : undefined,
      username,
      full_name: fullname,
      password: password || undefined,
      role,
      status,
      permissions
    });

    closeModal("modal-user-form");
    renderUsersTable();

    // If current user modified their own profile, refresh session view
    const cur = window.db.getCurrentUser();
    if (cur && cur.id === saved.id) {
      updateHeaderUserProfile(saved);
      applyUserPermissions(saved);
      renderAll();
    }

    showToast(`✓ User account "${saved.username}" saved successfully!`);
  } catch (err) {
    showUserFormAlert(err.message, "error");
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = "✓ Save User Account";
    }
  }
}

async function deleteUserAccountAction(id) {
  if (!canCurrentManageUsers()) {
    showToast("Access Denied: Only Administrator / Software Owner can delete user accounts.", "error");
    return;
  }

  const user = window.db.getUserById(id);
  if (!user) return;

  if (id === 1) {
    showToast("Primary Admin account (Amir Ghouri) cannot be deleted.", "error");
    return;
  }

  if (confirm(`Are you sure you want to delete user account "${user.full_name} (@${user.username})"?`)) {
    try {
      await window.db.deleteUserAccount(id);
      renderUsersTable();
      showToast(`User account "@${user.username}" deleted successfully.`);
    } catch (err) {
      showToast(err.message, "error");
    }
  }
}

// ====================================================================
// PAYMENT & DEDUCTION MANAGEMENT SHEET CONTROLLER
// Image Uploads, Cutoff Deadlines, Deductions, Dorie & Floor Challans
// ====================================================================

function getActiveRateApprovalPeriod() {
  const periodSelect = document.getElementById("select-rate-approval-period");
  const periodInput = document.getElementById("input-rate-approval-period");
  if (periodInput && periodInput.style.display !== "none" && periodInput.value.trim()) {
    return periodInput.value.trim();
  }
  if (periodSelect && periodSelect.value) {
    return periodSelect.value.trim();
  }
  return "11-SEP-2026 TO 25-SEP-2026";
}

function formatPeriodDate(dStr) {
  if (!dStr) return "";
  const parts = dStr.split("-");
  if (parts.length !== 3) return dStr;
  const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const day = parts[2];
  const month = months[parseInt(parts[1], 10) - 1] || "M";
  const year = parts[0];
  return `${day}-${month}-${year}`;
}

function populateRateApprovalPeriods() {
  const periodSelect = document.getElementById("select-rate-approval-period");
  const periodDatalist = document.getElementById("datalist-rate-approval-periods");
  const periods = window.db.getRateApprovalPeriods();

  if (periodSelect) {
    const curVal = periodSelect.value;
    periodSelect.innerHTML = periods.map(p => {
      const st = String(p.status || "Active");
      const isLocked = st.toLowerCase() === "locked" || st.toLowerCase() === "closed";
      const icon = isLocked ? "🔒 " : "";
      const suffix = st === "Active" ? " (Current Active)" : ` (${escapeHtml(st)})`;
      return `<option value="${escapeHtml(p.period_name)}">${icon}${escapeHtml(p.period_name)}${suffix}</option>`;
    }).join("") + `<option value="all">All Periods (Combined)</option>`;

    if (curVal && Array.from(periodSelect.options).some(o => o.value === curVal)) {
      periodSelect.value = curVal;
    } else if (periods.length > 0) {
      periodSelect.value = periods[0].period_name;
    }
  }

  if (periodDatalist) {
    periodDatalist.innerHTML = periods.map(p =>
      `<option value="${escapeHtml(p.period_name)}">`
    ).join("");
  }
}

function resetPaymentSheetSetupToNew() {
  const form = document.getElementById("form-sheet-setup");
  if (form) form.reset();
  const idEl = document.getElementById("sheet-setup-id");
  if (idEl) idEl.value = "";
  const deptEl = document.getElementById("sheet-setup-dept");
  if (deptEl) deptEl.value = "Hand Embroidery Department";
  const statusEl = document.getElementById("sheet-setup-status");
  if (statusEl) statusEl.value = "Active";
  const banner = document.getElementById("sheet-setup-edit-banner");
  if (banner) banner.style.display = "none";
  const saveBtn = document.getElementById("btn-save-sheet-setup");
  if (saveBtn) saveBtn.textContent = "✓ Save & Open Sheet";
}
window.resetPaymentSheetSetupToNew = resetPaymentSheetSetupToNew;

function editPaymentPeriodFromSetup(periodIdOrName) {
  const allPeriods = window.db.getRateApprovalPeriods();
  const target = allPeriods.find(p =>
    String(p.id) === String(periodIdOrName) ||
    (p.period_name || "").trim().toLowerCase() === String(periodIdOrName).trim().toLowerCase()
  );
  if (!target) return;

  if (document.getElementById("sheet-setup-id")) document.getElementById("sheet-setup-id").value = target.id || "";
  if (document.getElementById("sheet-setup-start-date")) document.getElementById("sheet-setup-start-date").value = target.start_date || "";
  if (document.getElementById("sheet-setup-end-date")) document.getElementById("sheet-setup-end-date").value = target.end_date || "";
  if (document.getElementById("sheet-setup-name")) document.getElementById("sheet-setup-name").value = target.period_name || "";
  if (document.getElementById("sheet-setup-dept")) document.getElementById("sheet-setup-dept").value = target.department || "Hand Embroidery Department";
  if (document.getElementById("sheet-setup-status")) document.getElementById("sheet-setup-status").value = target.status || "Active";
  if (document.getElementById("sheet-setup-notes")) document.getElementById("sheet-setup-notes").value = target.notes || "";

  const banner = document.getElementById("sheet-setup-edit-banner");
  const label = document.getElementById("sheet-setup-edit-label");
  if (banner) banner.style.display = "flex";
  if (label) label.textContent = `✏️ Editing Sheet: ${target.period_name}`;

  const saveBtn = document.getElementById("btn-save-sheet-setup");
  if (saveBtn) saveBtn.textContent = "✓ Update Sheet & Sync";
  document.getElementById("sheet-setup-name")?.focus();
}
window.editPaymentPeriodFromSetup = editPaymentPeriodFromSetup;

async function togglePaymentPeriodLockAction(periodIdOrName) {
  const allPeriods = window.db.getRateApprovalPeriods();
  const target = allPeriods.find(p =>
    String(p.id) === String(periodIdOrName) ||
    (p.period_name || "").trim().toLowerCase() === String(periodIdOrName).trim().toLowerCase()
  );
  if (!target) return;

  const st = String(target.status || "Active").toLowerCase();
  const nextStatus = (st === "locked" || st === "closed") ? "Active" : "Locked";

  try {
    await window.db.addRateApprovalPeriod({
      ...target,
      id: target.id,
      period_name: target.period_name,
      status: nextStatus
    });
    if (document.getElementById("sheet-setup-id")?.value === target.id && document.getElementById("sheet-setup-status")) {
      document.getElementById("sheet-setup-status").value = nextStatus;
    }
    populateRateApprovalPeriods();
    renderSheetSetupExistingList();
    renderPaymentSheet();
    showToast(
      nextStatus === "Locked"
        ? `🔒 Payment Sheet "${target.period_name}" is now Locked (Read-Only)!`
        : `🔓 Payment Sheet "${target.period_name}" is now Unlocked (Open for Entries)!`,
      "info"
    );
  } catch (err) {
    showToast(`Error updating lock status: ${err.message}`, "error");
  }
}
window.togglePaymentPeriodLockAction = togglePaymentPeriodLockAction;

function openSheetSetupModal() {
  resetPaymentSheetSetupToNew();

  const activePeriod = getActiveRateApprovalPeriod();
  const allPeriods = window.db.getRateApprovalPeriods();
  const currentObj = allPeriods.find(p => p.period_name.toLowerCase() === activePeriod.toLowerCase());

  if (currentObj) {
    editPaymentPeriodFromSetup(currentObj.id || currentObj.period_name);
  }

  renderSheetSetupExistingList();
  openModal("modal-sheet-setup");
}

function renderSheetSetupExistingList() {
  const listBox = document.getElementById("sheet-setup-list-box");
  const countBadge = document.getElementById("sheet-setup-count-badge");
  if (!listBox) return;

  const periods = window.db.getRateApprovalPeriods();
  const allSheets = window.db.getPaymentSheets();
  const activePeriod = getActiveRateApprovalPeriod();

  if (countBadge) {
    countBadge.textContent = `${periods.length} Sheet${periods.length === 1 ? "" : "s"}`;
  }

  if (periods.length === 0) {
    listBox.innerHTML = `<div style="text-align: center; color: var(--text-muted); font-size: 0.8rem; padding: 0.75rem;">No sheets configured yet.</div>`;
    return;
  }

  listBox.innerHTML = periods.map(p => {
    const count = allSheets.filter(s => (s.period || "").trim().toLowerCase() === p.period_name.trim().toLowerCase()).length;
    const isCurrentActive = p.period_name.toLowerCase() === activePeriod.toLowerCase();
    const st = String(p.status || "Active");
    const isLocked = st.toLowerCase() === "locked" || st.toLowerCase() === "closed";

    return `
      <div style="display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; flex-wrap: wrap; padding: 0.55rem 0.65rem; border-bottom: 1px solid var(--border-color); font-size: 0.8rem; ${isCurrentActive ? 'background: rgba(16, 185, 129, 0.08); border-left: 3px solid #10b981;' : ''}">
        <div style="min-width: 190px; flex: 1;">
          <div style="display: flex; align-items: center; gap: 0.35rem; flex-wrap: wrap; font-weight: 800; font-family: var(--font-mono); color: var(--text-main);">
            <span>${isLocked ? '🔒 ' : ''}${escapeHtml(p.period_name)}</span>
            ${isCurrentActive ? '<span class="badge-tag success" style="font-size: 0.65rem;">Active View</span>' : ''}
            ${isLocked ? `<span class="badge-tag rose inline" style="font-size: 0.65rem;">${escapeHtml(st)}</span>` : ''}
          </div>
          <div style="font-size: 0.725rem; color: var(--text-muted); margin-top: 2px;">
            ${escapeHtml(p.department || 'Hand Embroidery')} • ${count} styles${p.notes ? ` • ${escapeHtml(p.notes)}` : ''}
          </div>
        </div>
        <div style="display: flex; gap: 0.3rem; flex-wrap: wrap;">
          <button type="button" class="btn btn-secondary btn-xs" onclick="editPaymentPeriodFromSetup('${escapeHtml(p.id || p.period_name)}')" title="Edit sheet name, dates, status or notes">
            ✏️ Edit
          </button>
          <button type="button" class="btn btn-secondary btn-xs" onclick="togglePaymentPeriodLockAction('${escapeHtml(p.id || p.period_name)}')" title="${isLocked ? 'Unlock sheet' : 'Lock sheet (Read-Only)'}" style="${isLocked ? 'color:#10b981;' : 'color:#f59e0b;'}">
            ${isLocked ? '🔓 Unlock' : '🔒 Lock'}
          </button>
          <button type="button" class="btn btn-secondary btn-xs" onclick="selectSheetPeriodFromSetup('${escapeHtml(p.period_name)}')" title="Switch to this sheet">
            Open
          </button>
          <button type="button" class="btn btn-secondary btn-xs" onclick="deleteSheetPeriodAction('${escapeHtml(p.id || p.period_name)}')" title="Delete this sheet" style="color: var(--accent-rose);">
            🗑️
          </button>
        </div>
      </div>
    `;
  }).join("");
}

function selectSheetPeriodFromSetup(periodName) {
  const periodSelect = document.getElementById("select-rate-approval-period");
  const periodInput = document.getElementById("input-rate-approval-period");
  if (periodSelect) periodSelect.value = periodName;
  if (periodInput) periodInput.value = periodName;
  closeModal("modal-sheet-setup");
  renderPaymentSheet();
  showToast(`✓ Opened sheet for "${periodName}"`, "success");
}

async function deleteSheetPeriodAction(periodId) {
  if (confirm("Are you sure you want to delete this sheet period? Any entries recorded for this period will also be removed permanently.")) {
    try {
      const success = await window.db.deleteRateApprovalPeriod(periodId);
      if (success) {
        // Clear form inputs in sheet setup modal so the deleted period is wiped from the form!
        const nameInput = document.getElementById("sheet-setup-name");
        const currentFormName = (nameInput?.value || "").trim().toLowerCase();
        const deletedObj = success.data || {};
        const deletedName = (deletedObj.period_name || "").trim().toLowerCase();

        if (currentFormName === deletedName || currentFormName === String(periodId).trim().toLowerCase()) {
          resetPaymentSheetSetupToNew();
        }

        // If the currently active sheet was deleted, switch to the first remaining sheet or "all"
        const remaining = window.db.getRateApprovalPeriods();
        const currentActive = getActiveRateApprovalPeriod();
        if (!remaining.some(r => r.period_name.toLowerCase() === currentActive.toLowerCase())) {
          const nextPeriod = remaining.length > 0 ? remaining[0].period_name : "all";
          const periodSelect = document.getElementById("select-rate-approval-period");
          const periodInput = document.getElementById("input-rate-approval-period");
          if (periodSelect) periodSelect.value = nextPeriod;
          if (periodInput) periodInput.value = nextPeriod;
        }

        populateRateApprovalPeriods();
        renderSheetSetupExistingList();
        renderPaymentSheet();
        showToast("✓ Sheet period deleted permanently from local cache & Neon Cloud database", "success");
      } else {
        showToast("Could not delete sheet period", "error");
      }
    } catch (err) {
      showToast(`Error deleting sheet period: ${err.message}`, "error");
    }
  }
}

async function saveSheetSetupForm() {
  const periodId = (document.getElementById("sheet-setup-id")?.value || "").trim();
  const periodName = (document.getElementById("sheet-setup-name")?.value || "").trim();
  const startDate = document.getElementById("sheet-setup-start-date")?.value || "";
  const endDate = document.getElementById("sheet-setup-end-date")?.value || "";
  const dept = (document.getElementById("sheet-setup-dept")?.value || "Hand Embroidery Department").trim();
  const status = document.getElementById("sheet-setup-status")?.value || "Active";
  const notes = (document.getElementById("sheet-setup-notes")?.value || "").trim();

  if (!periodName) {
    showToast("Please provide a period name.", "error");
    return;
  }

  try {
    await window.db.addRateApprovalPeriod({
      id: periodId || undefined,
      period_name: periodName,
      start_date: startDate,
      end_date: endDate,
      department: dept,
      status: status,
      notes: notes
    });

    populateRateApprovalPeriods();

    const periodSelect = document.getElementById("select-rate-approval-period");
    const periodInput = document.getElementById("input-rate-approval-period");
    if (periodSelect) periodSelect.value = periodName;
    if (periodInput) periodInput.value = periodName;

    closeModal("modal-sheet-setup");
    renderPaymentSheet();
    showToast(
      periodId
        ? `✓ Sheet "${periodName}" updated and synced to Neon!`
        : `✓ Sheet "${periodName}" created and synced to Neon!`,
      "success"
    );
  } catch (err) {
    showToast(`Error saving sheet period: ${err.message}`, "error");
  }
}

function initPaymentSheetView() {
  const searchInput = document.getElementById("payment-search-input");
  const channelFilter = document.getElementById("filter-payment-channel");
  const statusFilter = document.getElementById("filter-payment-status");
  const contractorFilter = document.getElementById("filter-payment-contractor");
  const periodSelect = document.getElementById("select-rate-approval-period");
  const periodInput = document.getElementById("input-rate-approval-period");

  // Populate Rate Approval Periods
  populateRateApprovalPeriods();

  // Populate contractor filter dropdown
  populatePaymentContractorFilter();

  // Populate autocomplete styles datalist
  populateAuditStylesDatalist();

  // Toggle between period dropdown and text input
  document.getElementById("btn-toggle-period-input")?.addEventListener("click", () => {
    const sel = document.getElementById("select-rate-approval-period");
    const inp = document.getElementById("input-rate-approval-period");
    const btn = document.getElementById("btn-toggle-period-input");
    if (inp.style.display === "none") {
      inp.style.display = "inline-block";
      sel.style.display = "none";
      inp.value = sel.value === "all" ? "" : sel.value;
      if (btn) btn.textContent = "📋 Dropdown";
      inp.focus();
    } else {
      inp.style.display = "none";
      sel.style.display = "inline-block";
      if (btn) btn.textContent = "✏️ Type Period";
      if (inp.value.trim()) {
        sel.value = inp.value.trim();
      }
    }
    renderPaymentSheet();
  });

  // Open Sheet Setup Modal
  document.getElementById("btn-open-sheet-setup-modal")?.addEventListener("click", () => {
    openSheetSetupModal();
  });
  document.getElementById("btn-quick-new-period")?.addEventListener("click", () => {
    openSheetSetupModal();
  });

  // Auto-format dates to Period Name in Sheet Setup
  const setupStartDate = document.getElementById("sheet-setup-start-date");
  const setupEndDate = document.getElementById("sheet-setup-end-date");
  const setupName = document.getElementById("sheet-setup-name");

  const autoFormatPeriodDates = () => {
    if (document.getElementById("sheet-setup-id")?.value && setupName?.value.trim()) return;
    if (setupStartDate && setupEndDate && setupName) {
      const sVal = setupStartDate.value;
      const eVal = setupEndDate.value;
      if (sVal && eVal) {
        setupName.value = `${formatPeriodDate(sVal)} TO ${formatPeriodDate(eVal)}`;
      }
    }
  };

  if (setupStartDate) setupStartDate.addEventListener("change", autoFormatPeriodDates);
  if (setupEndDate) setupEndDate.addEventListener("change", autoFormatPeriodDates);

  // Submit Sheet Setup Form
  const formSetup = document.getElementById("form-sheet-setup");
  if (formSetup) {
    formSetup.addEventListener("submit", (e) => {
      e.preventDefault();
      saveSheetSetupForm();
    });
  }

  const debouncedRenderPayment = debounce(() => renderPaymentSheet(), 120);

  if (searchInput) {
    searchInput.addEventListener("input", debouncedRenderPayment);
  }
  if (periodInput) {
    periodInput.addEventListener("input", debouncedRenderPayment);
    periodInput.addEventListener("change", () => renderPaymentSheet());
  }
  [channelFilter, statusFilter, periodSelect].forEach(el => {
    if (el) {
      el.addEventListener("change", () => renderPaymentSheet());
    }
  });
  if (contractorFilter) {
    contractorFilter.addEventListener("change", () => {
      updateAddRowContractorBtnLabel();
      renderPaymentSheet();
    });
  }
  document.getElementById("btn-add-row-for-contractor")?.addEventListener("click", () => {
    const selCont = (document.getElementById("filter-payment-contractor")?.value || "").trim();
    openAddPaymentRowForContractor(null, selCont);
  });

  // Toggle View Mode (Excel View vs Detailed Cards View)
  document.getElementById("btn-toggle-view-mode")?.addEventListener("click", () => {
    const excelContainer = document.getElementById("container-excel-table");
    const detailedContainer = document.getElementById("container-detailed-table");
    const label = document.getElementById("label-view-mode");

    if (excelContainer && detailedContainer) {
      if (excelContainer.style.display === "none") {
        excelContainer.style.display = "block";
        detailedContainer.style.display = "none";
        if (label) label.textContent = "📊 Excel Sheet View";
      } else {
        excelContainer.style.display = "none";
        detailedContainer.style.display = "block";
        if (label) label.textContent = "💳 Detailed Cards View";
      }
    }
  });

  // Clear Table / Sheet entries
  document.getElementById("btn-reset-excel-sample")?.addEventListener("click", () => {
    const activePeriod = getActiveRateApprovalPeriod();
    if (activePeriod && activePeriod !== "all" && window.db.isRateApprovalPeriodLocked(activePeriod)) {
      showToast(`🔒 Payment Sheet "${activePeriod}" is Locked! Unlock it from Sheet Setup to clear entries.`, "error");
      return;
    }
    const promptMsg = (activePeriod && activePeriod !== "all")
      ? `Clear all entries from the current sheet ("${activePeriod}")?`
      : `Clear all entries from all payment sheets?`;

    if (confirm(promptMsg)) {
      if (activePeriod && activePeriod !== "all") {
        const remaining = window.db.getPaymentSheets().filter(p => (p.period || "").trim().toLowerCase() !== activePeriod.trim().toLowerCase());
        window.db.savePaymentSheets(remaining);
      } else {
        window.db.savePaymentSheets([]);
        window.db.executeNeonQuery("TRUNCATE TABLE payment_sheet;").catch(() => null);
      }
      populatePaymentContractorFilter();
      populateAuditStylesDatalist();
      renderPaymentSheet();
      renderKPIs();
      showToast("✓ Payment sheet entries cleared successfully!", "success");
    }
  });

  // Smart Style Audit Inputs Listeners
  const auditStyleInput = document.getElementById("audit-input-style");
  const auditCatSelect = document.getElementById("audit-input-category");
  const btnRunAudit = document.getElementById("btn-execute-smart-audit");

  if (auditStyleInput) {
    auditStyleInput.addEventListener("input", () => {
      triggerSmartAuditFromInputs();
    });
    auditStyleInput.addEventListener("change", () => {
      triggerSmartAuditFromInputs();
    });
  }

  if (auditCatSelect) {
    auditCatSelect.addEventListener("change", () => {
      triggerSmartAuditFromInputs();
    });
  }

  if (btnRunAudit) {
    btnRunAudit.addEventListener("click", () => {
      triggerSmartAuditFromInputs(true);
    });
  }

  // Quick test buttons for user convenience
  document.getElementById("btn-audit-quick-test")?.addEventListener("click", () => {
    if (auditStyleInput) auditStyleInput.value = "JGP-26-1746";
    if (auditCatSelect) auditCatSelect.value = "SHIRT";
    triggerSmartAuditFromInputs(true);
  });

  document.getElementById("btn-audit-dorie-test")?.addEventListener("click", () => {
    if (auditStyleInput) auditStyleInput.value = "JLS-26-3018";
    if (auditCatSelect) auditCatSelect.value = "SHIRT";
    triggerSmartAuditFromInputs(true);
  });

  document.getElementById("btn-audit-floor-test")?.addEventListener("click", () => {
    if (auditStyleInput) auditStyleInput.value = "JPS-ROX-26-3918";
    if (auditCatSelect) auditCatSelect.value = "SHIRT";
    triggerSmartAuditFromInputs(true);
  });

  document.getElementById("btn-open-payment-modal")?.addEventListener("click", () => {
    openPaymentEntryModal(null);
  });

  document.getElementById("btn-auto-import-dispatches")?.addEventListener("click", () => {
    openAutoImportDispatchesModal();
  });

  document.getElementById("btn-refresh-import-preview")?.addEventListener("click", () => {
    renderImportDispatchesPreview();
  });

  document.getElementById("import-target-date")?.addEventListener("change", () => {
    renderImportDispatchesPreview();
  });

  document.getElementById("import-scope-select")?.addEventListener("change", () => {
    renderImportDispatchesPreview();
  });

  document.getElementById("btn-confirm-import-dispatches")?.addEventListener("click", () => {
    confirmAutoImportDispatches();
  });

  document.getElementById("btn-print-payment-sheet")?.addEventListener("click", printPaymentSheet);
  document.getElementById("btn-export-payment-csv")?.addEventListener("click", exportPaymentSheetToCSV);

  // Universal Table Horizontal Scroll Navigation Buttons
  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".btn-table-scroll");
    if (!btn) return;
    const targetSelector = btn.getAttribute("data-target");
    if (!targetSelector) return;
    const container = document.querySelector(targetSelector);
    if (!container) return;
    const dir = parseInt(btn.getAttribute("data-dir"), 10) || 1;
    container.scrollBy({ left: dir * 350, behavior: "smooth" });
  });

  // Table Horizontal Scroll Navigation Buttons
  const btnScrollLeft = document.getElementById("btn-scroll-table-left");
  const btnScrollRight = document.getElementById("btn-scroll-table-right");
  const excelContainer = document.getElementById("container-excel-table");

  btnScrollLeft?.addEventListener("click", () => {
    excelContainer?.scrollBy({ left: -350, behavior: "smooth" });
  });
  btnScrollRight?.addEventListener("click", () => {
    excelContainer?.scrollBy({ left: 350, behavior: "smooth" });
  });

  // Initial render
  renderPaymentSheet();
}

// ====================================================================
// BI-MONTHLY DISPATCH AUTO-IMPORT CONTROLLER
// 2 Time Periods:
// 1. 26th of month to 10th of next month (e.g. 26-OCT-2026 TO 10-NOV-2026)
// 2. 11th of month to 25th of month (e.g. 11-OCT-2026 TO 25-OCT-2026)
// Aggregates multi-date dispatches per style and computes paid vs remaining
// ====================================================================

function getBiMonthlyPeriod(dateInput) {
  let dt = dateInput ? new Date(dateInput) : new Date();
  if (isNaN(dt.getTime())) dt = new Date();

  const year = dt.getFullYear();
  const month = dt.getMonth(); // 0 = Jan, 9 = Oct, 10 = Nov
  const day = dt.getDate();

  const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

  let startYear = year;
  let startMonth = month;
  let startDay = 26;

  let endYear = year;
  let endMonth = month;
  let endDay = 10;

  let cycleType = "";

  if (day >= 26) {
    // Current date is 26 to end of month (e.g. 31 Oct)
    // Cycle starts on 26th of current month (e.g. 26 Oct 2026)
    // Cycle ends on 10th of next month (e.g. 10 Nov 2026)
    cycleType = "cycle_26_10";
    startDay = 26;
    startMonth = month;
    startYear = year;

    endDay = 10;
    if (month === 11) {
      endMonth = 0;
      endYear = year + 1;
    } else {
      endMonth = month + 1;
      endYear = year;
    }
  } else if (day <= 10) {
    // Current date is 1 to 10 of month (e.g. 5 Nov)
    // Cycle started on 26th of previous month (e.g. 26 Oct 2026)
    // Cycle ends on 10th of current month (e.g. 10 Nov 2026)
    cycleType = "cycle_26_10";
    startDay = 26;
    if (month === 0) {
      startMonth = 11;
      startYear = year - 1;
    } else {
      startMonth = month - 1;
      startYear = year;
    }

    endDay = 10;
    endMonth = month;
    endYear = year;
  } else {
    // Day is between 11 and 25 (e.g. 15 Oct)
    // Cycle starts on 11th of current month (e.g. 11 Oct 2026)
    // Cycle ends on 25th of current month (e.g. 25 Oct 2026)
    cycleType = "cycle_11_25";
    startDay = 11;
    startMonth = month;
    startYear = year;

    endDay = 25;
    endMonth = month;
    endYear = year;
  }

  const startDateObj = new Date(startYear, startMonth, startDay, 0, 0, 0, 0);
  const endDateObj = new Date(endYear, endMonth, endDay, 23, 59, 59, 999);

  const startStrISO = `${startYear}-${String(startMonth + 1).padStart(2, "0")}-${String(startDay).padStart(2, "0")}`;
  const endStrISO = `${endYear}-${String(endMonth + 1).padStart(2, "0")}-${String(endDay).padStart(2, "0")}`;

  const periodName = `${startDay}-${MONTHS[startMonth]}-${startYear} TO ${endDay}-${MONTHS[endMonth]}-${endYear}`;

  return {
    cycleType,
    periodName,
    startDate: startStrISO,
    endDate: endStrISO,
    startDateObj,
    endDateObj,
    startLabel: `${startDay}-${MONTHS[startMonth]}-${startYear}`,
    endLabel: `${endDay}-${MONTHS[endMonth]}-${endYear}`
  };
}

function parseAnyDateToTimestamp(str) {
  if (!str) return 0;
  if (str instanceof Date) return str.getTime();
  const s = String(str).trim();
  if (!s) return 0;

  // 1. ISO format: YYYY-MM-DD or YYYY/MM/DD
  const ymd = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (ymd) {
    const dt = new Date(parseInt(ymd[1], 10), parseInt(ymd[2], 10) - 1, parseInt(ymd[3], 10), 12, 0, 0);
    if (!isNaN(dt.getTime())) return dt.getTime();
  }

  // 2. DD-MMM-YYYY or DD-MMM-YY (e.g. 31-Oct-2026, 26-OCT-26, 31-Oct)
  const dMmm = s.match(/^(\d{1,2})[-/ ]([A-Za-z]{3})[-/ ]?(\d{2,4})?/i);
  if (dMmm) {
    const day = parseInt(dMmm[1], 10);
    const mStr = dMmm[2].toUpperCase();
    const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
    const mIdx = months.indexOf(mStr);
    if (mIdx !== -1) {
      let yr = dMmm[3] ? parseInt(dMmm[3], 10) : new Date().getFullYear();
      if (yr < 100) yr = (yr < 70) ? 2000 + yr : 1900 + yr;
      const dt = new Date(yr, mIdx, day, 12, 0, 0);
      if (!isNaN(dt.getTime())) return dt.getTime();
    }
  }

  // 3. DD-MM-YYYY or DD-MM-YY or DD/MM/YYYY
  const dmy = s.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{2,4})/);
  if (dmy) {
    const d = parseInt(dmy[1], 10);
    const m = parseInt(dmy[2], 10) - 1;
    let y = parseInt(dmy[3], 10);
    if (y < 100) y = (y < 70) ? 2000 + y : 1900 + y;
    const dt = new Date(y, m, d, 12, 0, 0);
    if (!isNaN(dt.getTime())) return dt.getTime();
  }

  // 4. Delegate to db.parseDateToTimestamp if available
  if (window.db && typeof window.db.parseDateToTimestamp === "function") {
    const t = window.db.parseDateToTimestamp(s);
    if (t > 0) return t;
  }

  const fb = Date.parse(s);
  return isNaN(fb) ? 0 : fb;
}

// Temporary storage for previewed styles to be confirmed
let _pendingImportDispatches = [];
let _pendingImportPeriodInfo = null;

function openAutoImportDispatchesModal() {
  const targetDateInput = document.getElementById("import-target-date");
  const today = new Date();
  if (targetDateInput) {
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, "0");
    const dd = String(today.getDate()).padStart(2, "0");
    targetDateInput.value = `${yyyy}-${mm}-${dd}`;
  }

  const scopeSelect = document.getElementById("import-scope-select");
  if (scopeSelect) {
    scopeSelect.value = "up_to_date";
  }

  renderImportDispatchesPreview();

  // USER REQUIREMENT:
  // "ager current time period may koi style dispatch na hua hw tw software button per click karny per error show karwai"
  if (!_pendingImportDispatches || _pendingImportDispatches.length === 0) {
    const periodInfo = _pendingImportPeriodInfo || getBiMonthlyPeriod(today);
    const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
    const todayLabel = `${today.getDate()}-${months[today.getMonth()]}-${today.getFullYear()}`;
    showToast(`⚠️ Notice: No styles were dispatched in this period (${periodInfo.startLabel} to ${todayLabel}).`, "warning");
    return;
  }

  openModal("modal-import-dispatches");
}

function renderImportDispatchesPreview() {
  const targetDateInput = document.getElementById("import-target-date");
  const scopeSelect = document.getElementById("import-scope-select");
  const cycleBadge = document.getElementById("import-cycle-badge");
  const sheetTargetLabel = document.getElementById("import-sheet-target-label");
  const rangeBanner = document.getElementById("import-range-banner");
  const tbody = document.getElementById("tbody-import-preview");
  const confirmBtn = document.getElementById("btn-confirm-import-dispatches");
  const confirmBtnLabel = document.getElementById("btn-confirm-import-label");

  const kpiStyles = document.getElementById("import-kpi-styles");
  const kpiPcs = document.getElementById("import-kpi-pcs");
  const kpiCut = document.getElementById("import-kpi-cut");
  const kpiPaid = document.getElementById("import-kpi-paid");

  let chosenDate = new Date();
  if (targetDateInput && targetDateInput.value) {
    const parts = targetDateInput.value.split("-");
    if (parts.length === 3) {
      chosenDate = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 12, 0, 0);
    }
  }

  const periodInfo = getBiMonthlyPeriod(chosenDate);
  _pendingImportPeriodInfo = periodInfo;

  const isUpToDate = !scopeSelect || scopeSelect.value === "up_to_date";

  // Calculate range window
  const rangeStartTs = periodInfo.startDateObj.getTime();
  let rangeEndTs = periodInfo.endDateObj.getTime();
  let rangeEndLabel = periodInfo.endLabel;

  if (isUpToDate) {
    const endOfChosenDay = new Date(chosenDate.getFullYear(), chosenDate.getMonth(), chosenDate.getDate(), 23, 59, 59, 999);
    rangeEndTs = endOfChosenDay.getTime();
    const months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
    rangeEndLabel = `${chosenDate.getDate()}-${months[chosenDate.getMonth()]}-${chosenDate.getFullYear()}`;
  }

  if (cycleBadge) {
    cycleBadge.textContent = periodInfo.cycleType === "cycle_26_10" ? "Cycle: 26th To 10th" : "Cycle: 11th To 25th";
  }

  if (sheetTargetLabel) {
    sheetTargetLabel.textContent = periodInfo.periodName;
  }

  if (rangeBanner) {
    rangeBanner.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.5rem;">
        <div>
          📌 Filter Window: <strong>${periodInfo.startLabel}</strong> se <strong>${rangeEndLabel}</strong> tak.
          <span style="color: var(--text-muted); font-size: 0.75rem; margin-left: 4px;">(${periodInfo.periodName} Sheet)</span>
        </div>
        <div style="font-size: 0.75rem; color: #38bdf8;">
          ⚡ Ek style ki tamam dates ka maal jama ho kar 1 row banegi
        </div>
      </div>
    `;
  }

  // 1. Fetch all dispatch logs
  const allDispatches = window.db ? window.db.getDispatchLogs() : [];

  // Filter logs within [rangeStartTs, rangeEndTs]
  const periodDispatches = allDispatches.filter(d => {
    const t = parseAnyDateToTimestamp(d.date_dispatch);
    if (!t) return false;
    return t >= rangeStartTs && t <= rangeEndTs;
  });

  // 2. Group by Style Code + Category
  const groupedMap = new Map();

  periodDispatches.forEach(d => {
    const style = (d.style_code || "").trim();
    if (!style) return;
    const cat = (d.category || "SHIRT").trim().toUpperCase();
    const key = `${style.toUpperCase()}__${cat}`;
    const qty = parseInt(d.dispatch_qty, 10) || 0;

    if (!groupedMap.has(key)) {
      groupedMap.set(key, {
        style_code: style,
        category: cat,
        contractor_name: (d.contractor_name || "").trim(),
        total_dispatch_qty: 0,
        entries: []
      });
    }

    const grp = groupedMap.get(key);
    grp.total_dispatch_qty += qty;
    grp.entries.push({
      date: d.date_dispatch || "-",
      qty: qty,
      challan: d.challan_dis || "-"
    });
    if (!grp.contractor_name && d.contractor_name) {
      grp.contractor_name = d.contractor_name.trim();
    }
  });

  // 3. Fallback check: if no individual logs, also check master records whose date_dispatch falls in range
  if (groupedMap.size === 0 && window.db) {
    const masterList = window.db.getMasterInventory();
    masterList.forEach(m => {
      const dates = (m.date_dispatch || "").split("/").map(s => s.trim()).filter(Boolean);
      let matched = false;
      dates.forEach(dStr => {
        const t = parseAnyDateToTimestamp(dStr);
        if (t >= rangeStartTs && t <= rangeEndTs) matched = true;
      });
      if (matched && (m.dispatch_from_hemb || 0) > 0) {
        const style = (m.style_code || "").trim();
        const cat = (m.category || "SHIRT").trim().toUpperCase();
        const key = `${style.toUpperCase()}__${cat}`;
        if (!groupedMap.has(key)) {
          groupedMap.set(key, {
            style_code: style,
            category: cat,
            contractor_name: m.contractor_name || "",
            total_dispatch_qty: m.dispatch_from_hemb,
            entries: [{ date: m.date_dispatch || "-", qty: m.dispatch_from_hemb, challan: m.challan_dis || "-" }]
          });
        }
      }
    });
  }

  // 4. Enrich each grouped style with Master cut_qty, previous sheet payments, and remarks
  const masterList = window.db ? window.db.getMasterInventory() : [];
  const masterMap = new Map();
  masterList.forEach(m => {
    const k = `${(m.style_code || '').trim().toUpperCase()}__${(m.category || '').trim().toUpperCase()}`;
    masterMap.set(k, m);
    const kCodeOnly = (m.style_code || '').trim().toUpperCase();
    if (!masterMap.has(kCodeOnly)) masterMap.set(kCodeOnly, m);
  });

  const allPayments = window.db ? window.db.getPaymentSheets() : [];

  const existingSheetItems = allPayments.filter(p =>
    (p.period || "").trim().toLowerCase() === periodInfo.periodName.trim().toLowerCase()
  );

  const previewList = [];
  let sumPeriodDispatched = 0;
  let sumCutQty = 0;
  let sumCumulativePaid = 0;

  groupedMap.forEach((grp) => {
    const styleCode = grp.style_code;
    const cat = grp.category;
    const cleanKey = `${styleCode.toUpperCase()}__${cat.toUpperCase()}`;
    const master = masterMap.get(cleanKey) || masterMap.get(styleCode.toUpperCase());

    const cutQty = master ? (master.cut_qty || 0) : grp.total_dispatch_qty;
    const contractor = grp.contractor_name || (master ? master.contractor_name : "Unassigned");

    // Previous sheets paid pieces (sheets other than current target period)
    let prevPaidPcs = 0;
    allPayments.forEach(p => {
      const pPeriod = (p.period || "").trim().toLowerCase();
      if (pPeriod === periodInfo.periodName.trim().toLowerCase()) return; // ignore current sheet
      const matchStyle = (p.style_code || "").trim().toUpperCase() === styleCode.toUpperCase();
      const matchCat = (p.category || p.working || "").trim().toUpperCase() === cat.toUpperCase();
      if (matchStyle && matchCat) {
        const prod = parseInt(p.prod_pcs_qty != null ? p.prod_pcs_qty : p.paid_pcs, 10) || 0;
        prevPaidPcs += prod;
      }
    });

    const totalPaid = prevPaidPcs + grp.total_dispatch_qty;
    const remainingBalance = Math.max(0, cutQty - totalPaid);

    let remarks = "";
    if (cutQty > 0 && remainingBalance === 0) {
      remarks = `${totalPaid} PCS FULLY PAID / CLOSE`;
    } else if (prevPaidPcs > 0) {
      remarks = `${totalPaid} PCS PAID (${prevPaidPcs} PREV + ${grp.total_dispatch_qty} CURR) / ${remainingBalance} PCS REMAINING`;
    } else {
      remarks = `${totalPaid} PCS PAID / ${remainingBalance} PCS REMAINING`;
    }

    // Check if already in the current target sheet
    const existingInSheet = existingSheetItems.find(p =>
      (p.style_code || "").trim().toUpperCase() === styleCode.toUpperCase() &&
      (p.category || p.working || "").trim().toUpperCase() === cat.toUpperCase()
    );

    sumPeriodDispatched += grp.total_dispatch_qty;
    sumCutQty += cutQty;
    sumCumulativePaid += totalPaid;

    previewList.push({
      style_code: styleCode,
      category: cat,
      contractor_name: contractor,
      cut_qty: cutQty,
      period_dispatch_qty: grp.total_dispatch_qty,
      entries: grp.entries,
      prev_paid_pcs: prevPaidPcs,
      total_paid: totalPaid,
      remaining_balance: remainingBalance,
      remarks: remarks,
      existing_id: existingInSheet ? existingInSheet.id : null,
      existing_prod_qty: existingInSheet ? (existingInSheet.prod_pcs_qty || existingInSheet.paid_pcs || 0) : null
    });
  });

  _pendingImportDispatches = previewList;

  // Update KPIs
  if (kpiStyles) kpiStyles.textContent = previewList.length.toLocaleString();
  if (kpiPcs) kpiPcs.textContent = sumPeriodDispatched.toLocaleString();
  if (kpiCut) kpiCut.textContent = sumCutQty.toLocaleString();
  if (kpiPaid) kpiPaid.textContent = sumCumulativePaid.toLocaleString();

  // Render Table Rows
  if (tbody) {
    if (previewList.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align: center; padding: 2.5rem 1rem; color: var(--text-muted);">
            <div style="font-size: 2rem; margin-bottom: 0.5rem;">📦</div>
            <div style="font-weight: 700; font-size: 0.95rem; color: var(--text-main); margin-bottom: 0.25rem;">
              No Dispatch Records Found!
            </div>
            <p style="font-size: 0.8rem; max-width: 460px; margin: 0 auto; color: var(--text-muted);">
              No entries were found in the Dispatch Log for this time window (<strong>${periodInfo.startLabel}</strong> to <strong>${rangeEndLabel}</strong>).
              You can adjust the <strong>As-of Date</strong> above to check another date.
            </p>
          </td>
        </tr>
      `;
      if (confirmBtn) {
        confirmBtn.disabled = true;
        confirmBtn.style.opacity = "0.5";
        confirmBtn.style.cursor = "not-allowed";
      }
      if (confirmBtnLabel) {
        confirmBtnLabel.textContent = "No Styles Available";
      }
    } else {
      tbody.innerHTML = previewList.map((item, idx) => {
        // Build breakdown tag
        const breakdownStr = item.entries.map(e => `${e.date}: ${e.qty} pcs${e.challan !== '-' ? ` (#${e.challan})` : ''}`).join(" | ");

        const isUpdate = item.existing_id !== null;
        const statusBadge = isUpdate
          ? `<span class="badge-tag inline" style="background: rgba(245, 158, 11, 0.15); color: #f59e0b; border: 1px solid rgba(245, 158, 11, 0.35); font-size: 0.7rem;">🔄 Update (${item.existing_prod_qty} → ${item.period_dispatch_qty})</span>`
          : `<span class="badge-tag inline" style="background: rgba(16, 185, 129, 0.15); color: #10b981; border: 1px solid rgba(16, 185, 129, 0.35); font-size: 0.7rem;">➕ New Row</span>`;

        return `
          <tr>
            <td style="text-align: center; font-weight: 700; color: var(--text-muted); font-family: var(--font-mono);">${idx + 1}</td>
            <td style="font-weight: 800; font-family: var(--font-mono); color: #38bdf8;">${escapeHtml(item.style_code)}</td>
            <td style="text-align: center; font-weight: 600;">${escapeHtml(item.category)}</td>
            <td style="font-weight: 600;">${escapeHtml(item.contractor_name)}</td>
            <td style="text-align: right; font-family: var(--font-mono); font-weight: 700;">${item.cut_qty.toLocaleString()}</td>
            <td style="text-align: right; font-family: var(--font-mono); font-weight: 800; color: #10b981; font-size: 0.9rem;">${item.period_dispatch_qty.toLocaleString()}</td>
            <td style="font-size: 0.72rem; color: var(--text-muted); max-width: 220px;" title="${escapeHtml(breakdownStr)}">
              <span class="badge-tag inline" style="font-size: 0.68rem; line-height: 1.2; word-break: break-word;">${escapeHtml(breakdownStr)}</span>
            </td>
            <td style="font-size: 0.74rem; font-weight: 700; color: ${item.remaining_balance === 0 ? '#10b981' : '#f59e0b'};">
              ${escapeHtml(item.remarks)}
            </td>
            <td style="text-align: center;">${statusBadge}</td>
          </tr>
        `;
      }).join("");

      if (confirmBtn) {
        confirmBtn.disabled = false;
        confirmBtn.style.opacity = "1";
        confirmBtn.style.cursor = "pointer";
      }
      if (confirmBtnLabel) {
        confirmBtnLabel.textContent = `✓ Add/Update ${previewList.length} Styles (${sumPeriodDispatched.toLocaleString()} Pcs) in Payment Sheet`;
      }
    }
  }
}

async function confirmAutoImportDispatches() {
  if (!_pendingImportDispatches || _pendingImportDispatches.length === 0 || !_pendingImportPeriodInfo) {
    showToast("No styles available to import.", "warning");
    return;
  }

  const periodInfo = _pendingImportPeriodInfo;
  const periodName = periodInfo.periodName;

  // 1. Ensure Rate Approval Period exists
  const existingPeriods = window.db.getRateApprovalPeriods();
  const foundPeriod = existingPeriods.find(p => p.period_name.trim().toLowerCase() === periodName.trim().toLowerCase());

  if (!foundPeriod) {
    window.db.addRateApprovalPeriod({
      period_name: periodName,
      start_date: periodInfo.startDate,
      end_date: periodInfo.endDate,
      department: "Hand Embroidery Department",
      status: "Active",
      notes: "Auto-generated bi-monthly period"
    });
  }

  let addedCount = 0;
  let updatedCount = 0;
  let totalPcs = 0;

  for (const item of _pendingImportDispatches) {
    totalPcs += item.period_dispatch_qty;

    if (item.existing_id) {
      // Update existing record in this sheet
      await window.db.updatePaymentSheet(item.existing_id, {
        prod_pcs_qty: item.period_dispatch_qty,
        paid_pcs: item.total_paid,
        previous_paid_pcs: item.prev_paid_pcs,
        remarks: item.remarks,
        remarks_1: item.remarks,
        cut_qty: item.cut_qty,
        contractor_name: item.contractor_name,
        payment_history: item.entries
      });
      updatedCount++;
    } else {
      // Add new record to this sheet
      await window.db.addPaymentSheet({
        period: periodName,
        style_code: item.style_code,
        working: item.category,
        category: item.category,
        contractor_name: item.contractor_name,
        cut_qty: item.cut_qty,
        prod_pcs_qty: item.period_dispatch_qty,
        paid_pcs: item.total_paid,
        previous_paid_pcs: item.prev_paid_pcs,
        remarks: item.remarks,
        remarks_1: item.remarks,
        payment_channel: "stock_direct",
        submission_date: periodInfo.startDate,
        cutoff_date: periodInfo.endDate,
        payment_history: item.entries
      });
      addedCount++;
    }
  }

  // Update Period Dropdown and select this active period
  populateRateApprovalPeriods();

  const periodSelect = document.getElementById("select-rate-approval-period");
  const periodInput = document.getElementById("input-rate-approval-period");
  if (periodSelect) periodSelect.value = periodName;
  if (periodInput) periodInput.value = periodName;

  // Re-render Views & KPIs
  populatePaymentContractorFilter();
  populateAuditStylesDatalist();
  renderPaymentSheet();
  if (typeof renderKPIs === "function") renderKPIs();

  closeModal("modal-import-dispatches");

  // Ensure body scroll is unlocked
  document.body.classList.remove("modal-open");
  document.body.style.overflow = "";

  const summaryMsg = updatedCount > 0
    ? `✓ ${addedCount} Naye Styles add huay aur ${updatedCount} Styles update huay (${totalPcs.toLocaleString()} total pcs) sheet "${periodName}" may!`
    : `✓ ${addedCount} Styles (${totalPcs.toLocaleString()} total pcs) kamyabi say payment sheet "${periodName}" may add ho gaye!`;

  showToast(summaryMsg, "success");

  // Smoothly scroll down to the payment sheet table so user sees entries without refreshing
  setTimeout(() => {
    const tableTarget = document.getElementById("table-rate-approval") || document.getElementById("container-excel-table") || document.getElementById("payment-sheet-view");
    if (tableTarget) {
      tableTarget.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, 120);
}

// Populate Contractors in Payment filter
function populatePaymentContractorFilter() {
  const filterSelect = document.getElementById("filter-payment-contractor");
  if (!filterSelect) return;

  const currentVal = filterSelect.value;
  const list = window.db.getPaymentSheets();
  const contractors = Array.from(new Set(list.map(p => p.contractor_name).filter(Boolean))).sort();

  filterSelect.innerHTML = `<option value="">All Contractors</option>` +
    contractors.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");

  if (currentVal) filterSelect.value = currentVal;
  updateAddRowContractorBtnLabel();
}

function updateAddRowContractorBtnLabel() {
  const lbl = document.getElementById("btn-add-row-contractor-label");
  const filterSelect = document.getElementById("filter-payment-contractor");
  if (!lbl) return;
  const val = (filterSelect?.value || "").trim();
  lbl.textContent = val ? `Add Row for ${val}` : "Add for Contractor";
}

// Populate Styles Datalist for fast autocomplete
function populateAuditStylesDatalist() {
  const datalist = document.getElementById("audit-styles-datalist");
  if (!datalist) return;

  const master = window.db.getMasterInventory();
  const payments = window.db.getPaymentSheets();

  const allStyles = Array.from(new Set([
    ...master.map(m => m.style_code),
    ...payments.map(p => p.style_code)
  ].filter(Boolean))).sort();

  datalist.innerHTML = allStyles.map(s => `<option value="${escapeHtml(s)}">`).join("");
}

// Helper to trigger audit from the UI inputs
function triggerSmartAuditFromInputs(focusResult = false) {
  const styleCode = (document.getElementById("audit-input-style")?.value || "").trim();
  const category = (document.getElementById("audit-input-category")?.value || "SHIRT").trim();

  if (!styleCode) {
    const box = document.getElementById("smart-audit-result-display");
    if (box) box.style.display = "none";
    return;
  }

  runSmartStyleAudit(styleCode, category, focusResult);
}

// ====================================================================
// CORE REQUIREMENT: DUAL-CONDITION SMART STYLE & CATEGORY AUDIT
// Checks how many pcs payment taken, how many remaining, Dorie & Floor checks
// ====================================================================
function runSmartStyleAudit(styleCode, category, shouldScroll = false) {
  const box = document.getElementById("smart-audit-result-display");
  if (!box) return;

  const audit = window.db.auditStylePaymentHistory(styleCode, category);
  if (!audit) {
    box.style.display = "none";
    return;
  }

  box.style.display = "block";

  // Build Status Badge
  let statusBannerHtml = "";
  if (audit.is_fully_paid) {
    statusBannerHtml = `
      <div class="audit-status-banner complete">
        <div style="display: flex; align-items: center; gap: 0.65rem;">
          <span style="font-size: 1.4rem;">🎉</span>
          <div>
            <div style="font-size: 1.05rem; font-weight: 800;">
              STYLE 100% CLOSED / FULLY PAID
            </div>
            <div style="font-size: 0.775rem; opacity: 0.9; margin-top: 2px;">
              Total Cut: <strong>${audit.cut_qty.toLocaleString()}</strong> pcs | Total Paid: <strong>${audit.total_paid_pcs.toLocaleString()}</strong> pcs | Remaining Balance: <strong>0 pcs</strong>
            </div>
          </div>
        </div>
        <span class="badge-tag success" style="font-size: 0.8rem; padding: 4px 10px;">✓ 100% Cleared</span>
      </div>
    `;
  } else {
    statusBannerHtml = `
      <div class="audit-status-banner partial">
        <div style="display: flex; align-items: center; gap: 0.65rem;">
          <span style="font-size: 1.4rem;">⚡</span>
          <div>
            <div style="font-size: 1.05rem; font-weight: 800;">
              Partial Payment: ${audit.total_paid_pcs.toLocaleString()} pcs paid so far
            </div>
            <div style="font-size: 0.775rem; opacity: 0.9; margin-top: 2px;">
              Total Cut: <strong>${audit.cut_qty.toLocaleString()}</strong> pcs | Already Received: <strong>${audit.total_paid_pcs.toLocaleString()}</strong> pcs | Pending Balance: <strong style="color: #f43f5e; font-size: 0.9rem;">${audit.remaining_balance_pcs.toLocaleString()} pcs</strong>
            </div>
          </div>
        </div>
        <span class="badge-tag warning" style="font-size: 0.8rem; padding: 4px 10px;">⏳ ${audit.remaining_balance_pcs.toLocaleString()} pcs Remaining</span>
      </div>
    `;
  }

  // Dorie Alert Banner
  let dorieAlertHtml = "";
  if (audit.is_dorie) {
    const details = audit.dorie_findings.map(f => `<strong>${f.pcs.toLocaleString()} pcs</strong> on period <em>${escapeHtml(f.period)}</em> (Remarks: "${escapeHtml(f.remarks)}")`).join("<br>");
    dorieAlertHtml = `
      <div class="audit-alert-box dorie-warning">
        <span style="font-size: 1.3rem;">🚨</span>
        <div>
          <div style="font-weight: 800; font-size: 0.925rem;">
            ⚠️ Warning! Dorie Claim Found: Payment already recorded on DORIE
          </div>
          <div style="font-size: 0.775rem; margin-top: 3px; opacity: 0.95;">
            ${details}
          </div>
        </div>
      </div>
    `;
  } else {
    dorieAlertHtml = `
      <div class="audit-alert-box dorie-clean">
        <span style="font-size: 1.15rem;">✅</span>
        <div>
          <strong>No Dorie payment claimed</strong> - Style has no record of Dorie voucher claims.
        </div>
      </div>
    `;
  }

  // Floor Transfer Alert Banner
  let floorAlertHtml = "";
  if (audit.is_floor_transfer) {
    const details = audit.floor_findings.map(f => `<strong>${escapeHtml(f.floor_name || 'Other Floor')}</strong> (${f.pcs.toLocaleString()} pcs) - Remarks: "${escapeHtml(f.remarks)}"${f.challan ? ` | Challan #${escapeHtml(f.challan)}` : ""}`).join("<br>");
    floorAlertHtml = `
      <div class="audit-alert-box floor-warning">
        <span style="font-size: 1.3rem;">🏢</span>
        <div>
          <div style="font-weight: 800; font-size: 0.925rem;">
            ⚠️ Floor Alert: Goods transferred/received at another floor
          </div>
          <div style="font-size: 0.775rem; margin-top: 3px; opacity: 0.95;">
            ${details}
          </div>
        </div>
      </div>
    `;
  } else {
    floorAlertHtml = `
      <div class="audit-alert-box floor-clean">
        <span style="font-size: 1.15rem;">✅</span>
        <div>
          <strong>No other floor transfer recorded</strong> - Dispatched directly through main stock route.
        </div>
      </div>
    `;
  }

  // History Breakdown Table of Past Sheets
  let historyRowsHtml = "";
  if (audit.records && audit.records.length > 0) {
    historyRowsHtml = audit.records.map((r, i) => {
      const prod = parseInt(r.prod_pcs_qty != null ? r.prod_pcs_qty : r.paid_pcs, 10) || 0;
      const prevPay = parseInt(r.previous_paid_pcs, 10) || 0;
      const stockBal = r.balance_from_stock != null ? r.balance_from_stock : 0;
      const hembBal = r.balance_from_hemb != null ? r.balance_from_hemb : 0;
      const totBal = r.total_balance != null ? r.total_balance : 0;
      const isClosed = (r.remarks_2 || '').toLowerCase().includes('close') || totBal === 0;

      return `
        <tr class="${isClosed ? 'row-closed' : ''}">
          <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono); font-size: 0.75rem;">${escapeHtml(r.period || '11-SEP-2026 TO 25-SEP-2026')}</td>
          <td style="text-align: center; vertical-align: middle;"><strong>${escapeHtml(r.contractor_name || '-')}</strong></td>
          <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono); font-weight: 800; color: #10b981;">${prod.toLocaleString()}</td>
          <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono);">${prevPay > 0 ? prevPay.toLocaleString() : '-'}</td>
          <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono);" class="${stockBal > 0 ? 'cell-balance-positive' : 'cell-balance-zero'}">${stockBal}</td>
          <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono);" class="${hembBal > 0 ? 'cell-balance-positive' : 'cell-balance-zero'}">${hembBal}</td>
          <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono);" class="${totBal > 0 ? 'cell-balance-positive' : 'cell-balance-zero'}">${totBal}</td>
          <td style="text-align: center; vertical-align: middle; font-size: 0.75rem;">${escapeHtml(r.remarks_1 || r.remarks || '-')}</td>
          <td style="text-align: center; vertical-align: middle; font-size: 0.75rem; font-weight: 700; color: ${isClosed ? '#10b981' : '#f43f5e'};">${escapeHtml(r.remarks_2 || r.status || '-')}</td>
          <td style="text-align: center; vertical-align: middle; font-size: 0.725rem; font-family: var(--font-mono);">${r.payment_channel === 'dorie' ? '🧵 DORIE' : (r.payment_channel === 'floor_transfer' ? `🏢 ${escapeHtml(r.target_floor || 'Floor')}` : '📦 Stock')}</td>
        </tr>
      `;
    }).join("");
  } else {
    historyRowsHtml = `
      <tr>
        <td colspan="10" style="text-align: center; vertical-align: middle; padding: 1rem; color: var(--text-muted);">
          No Rate Approval entries recorded for this style yet. Master inventory cut: ${audit.cut_qty} pcs.
        </td>
      </tr>
    `;
  }

  box.innerHTML = `
    <div class="audit-result-card">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; flex-wrap: wrap; gap: 0.5rem;">
        <div style="display: flex; align-items: center; gap: 0.65rem;">
          <span class="style-code-badge" style="font-size: 1.15rem; padding: 4px 12px;">${escapeHtml(audit.style_code)}</span>
          <span class="badge-tag category" style="font-size: 0.8rem;">${escapeHtml(audit.category)}</span>
          ${audit.contractor_name ? `<span class="badge-tag inline" style="font-size: 0.8rem;">${escapeHtml(audit.contractor_name)}</span>` : ""}
        </div>
        <div style="display: flex; gap: 0.5rem;">
          <button type="button" class="btn btn-primary btn-sm" onclick="openPaymentEntryModal(null, { style_code: '${escapeHtml(audit.style_code)}', category: '${escapeHtml(audit.category)}', contractor_name: '${escapeHtml(audit.contractor_name || '')}', total_pcs: ${audit.cut_qty}, prod_pcs: ${audit.remaining_balance_pcs} })">
            + Add Style To Sheet
          </button>
        </div>
      </div>

      ${statusBannerHtml}

      <!-- 4-Card Hero Metrics Grid -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 0.75rem; margin-bottom: 1rem;">
        <div class="form-kpi-card cyan" style="text-align: center;">
          <span class="form-kpi-label">Master Cut Quantity</span>
          <div class="form-kpi-val" style="font-size: 1.4rem;">${audit.cut_qty.toLocaleString()} pcs</div>
          <span class="form-kpi-sub">Total cutting pieces</span>
        </div>

        <div class="form-kpi-card emerald" style="text-align: center;">
          <span class="form-kpi-label">Paid Pieces (Approved)</span>
          <div class="form-kpi-val" style="font-size: 1.4rem; color: #10b981;">${audit.total_paid_pcs.toLocaleString()} pcs</div>
          <span class="form-kpi-sub">${audit.previous_sheets_paid_pcs.toLocaleString()} old + ${audit.current_sheet_prod_pcs.toLocaleString()} current</span>
        </div>

        <div class="form-kpi-card rose" style="text-align: center;">
          <span class="form-kpi-label">Remaining Unpaid Balance</span>
          <div class="form-kpi-val" style="font-size: 1.4rem; color: ${audit.remaining_balance_pcs > 0 ? '#f43f5e' : '#10b981'};">${audit.remaining_balance_pcs.toLocaleString()} pcs</div>
          <span class="form-kpi-sub">${audit.remaining_balance_pcs === 0 ? 'Clear / 0 balance' : 'Remaining balance'}</span>
        </div>

        <div class="form-kpi-card amber" style="text-align: center;">
          <span class="form-kpi-label">Total Balance from Stock/H-Emb</span>
          <div class="form-kpi-val" style="font-size: 1.4rem;">${audit.total_balance.toLocaleString()} pcs</div>
          <span class="form-kpi-sub">Stock: ${audit.balance_from_stock} | WIP: ${audit.balance_from_hemb}</span>
        </div>
      </div>

      <!-- Critical Condition Banners -->
      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 0.75rem; margin-bottom: 1.15rem;">
        ${dorieAlertHtml}
        ${floorAlertHtml}
      </div>

      <!-- Historical Breakdown Table -->
      <div style="margin-top: 1rem;">
        <div style="font-size: 0.85rem; font-weight: 800; color: var(--text-main); margin-bottom: 0.5rem; display: flex; align-items: center; justify-content: space-between;">
          <span>📜 Historical Breakdown Across Sheets</span>
          <span style="font-size: 0.75rem; color: var(--text-muted);">${audit.records.length} records found</span>
        </div>
        <div class="table-container" style="max-height: 250px; overflow-y: auto;">
          <table class="table-rate-approval" style="font-size: 0.775rem;">
            <thead>
              <tr>
                <th style="text-align: center; vertical-align: middle;">Sheet Period</th>
                <th style="text-align: center; vertical-align: middle;">Cont Name</th>
                <th style="text-align: center; vertical-align: middle;">Prod Pcs</th>
                <th style="text-align: center; vertical-align: middle;">Pay Receive</th>
                <th style="text-align: center; vertical-align: middle;">Stock Bal</th>
                <th style="text-align: center; vertical-align: middle;">H-Emb Bal</th>
                <th style="text-align: center; vertical-align: middle;">Total Bal</th>
                <th style="text-align: center; vertical-align: middle;">Remarks 1</th>
                <th style="text-align: center; vertical-align: middle;">REMARKS (Status)</th>
                <th style="text-align: center; vertical-align: middle;">Route</th>
              </tr>
            </thead>
            <tbody>
              ${historyRowsHtml}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  `;

  if (shouldScroll) {
    box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
}

// ====================================================================
// RENDER RATE APPROVAL SUMMARY SHEET (Exact to Image 1 & 2)
// Default total: 51,004 pcs
// ====================================================================
function renderPaymentSheet() {
  const tbodyExcel = document.getElementById("tbody-rate-approval");
  const tfootExcel = document.getElementById("tfoot-rate-approval");
  const tbodyDetailed = document.getElementById("tbody-payment-sheet");
  const tfootDetailed = document.getElementById("tfoot-payment-sheet");

  const canEdit = window.db.canUserPerformAction("can_edit");
  const canDelete = window.db.canUserPerformAction("can_delete");
  const canCreate = window.db.canUserPerformAction("can_create");

  const query = (document.getElementById("payment-search-input")?.value || "").trim();
  const channelFilter = document.getElementById("filter-payment-channel")?.value || "";
  const statusFilter = document.getElementById("filter-payment-status")?.value || "";
  const contractorFilter = (document.getElementById("filter-payment-contractor")?.value || "").toLowerCase().trim();
  const periodFilter = getActiveRateApprovalPeriod() || "11-SEP-2026 TO 25-SEP-2026";

  const list = window.db.getPaymentSheets();

  // Find active period metadata (department, notes, etc.)
  const allPeriods = (window.db && typeof window.db.getRateApprovalPeriods === "function")
    ? window.db.getRateApprovalPeriods()
    : [];
  const activePeriodObj = allPeriods.find(p => (p.period_name || "").toLowerCase() === periodFilter.toLowerCase());

  // Update department subtitle in excel banner
  const deptLabel = document.getElementById("excel-dept-label");
  if (deptLabel) {
    deptLabel.textContent = (activePeriodObj && activePeriodObj.department)
      ? activePeriodObj.department
      : "Hand Embroidery Department";
  }

  const isPeriodLocked = window.db.isRateApprovalPeriodLocked(periodFilter);
  const payLockBadge = document.getElementById("payment-period-lock-badge");
  if (payLockBadge) {
    payLockBadge.style.display = isPeriodLocked ? "inline-flex" : "none";
  }

  // Calculate entries specifically for the active period (or all if "all" is selected)
  const targetPeriodItems = (periodFilter && periodFilter !== "all")
    ? list.filter(item => {
      const itemPeriod = (item.period || "").trim().toLowerCase();
      const activePeriod = periodFilter.trim().toLowerCase();
      if (itemPeriod === activePeriod) return true;
      // Match if start dates match (e.g. "11-nov-2026" matches "11-nov-2026 to 25-nov-2026")
      const itemStart = itemPeriod.split(/\s*(?:to|-)\s*/i)[0].replace(/[^0-9a-z]/gi, '');
      const activeStart = activePeriod.split(/\s*(?:to|-)\s*/i)[0].replace(/[^0-9a-z]/gi, '');
      if (itemStart && activeStart && itemStart === activeStart) return true;
      return false;
    })
    : list;

  // When searching, search across ALL sheets and periods; otherwise view active period sheet
  const sourceItems = query ? list : targetPeriodItems;

  // Summary tallies over the active sheet / period (or search results if query active)
  let kpiCut = 0;
  let kpiProd = 0;
  let kpiPrevReceive = 0;
  let kpiCumulative = 0;
  let kpiBal = 0;

  const kpiItems = query ? sourceItems : targetPeriodItems;
  kpiItems.forEach(item => {
    const cut = item.cut_qty != null ? item.cut_qty : (item.total_pcs || 0);
    const prod = parseInt(item.prod_pcs_qty != null ? item.prod_pcs_qty : item.paid_pcs, 10) || 0;
    const prevReceive = parseInt(item.previous_paid_pcs, 10) || 0;
    const totBal = item.total_balance != null ? item.total_balance : (item.balance_pcs || 0);

    kpiCut += cut;
    kpiProd += prod;
    kpiPrevReceive += prevReceive;
    kpiCumulative += (prod + prevReceive);
    kpiBal += totBal;
  });

  // Update top KPI Summary Cards
  const elCut = document.getElementById("kpi-pay-total-cut");
  if (elCut) elCut.textContent = kpiCut.toLocaleString();

  const elProd = document.getElementById("kpi-pay-prod-pcs");
  if (elProd) elProd.textContent = kpiProd.toLocaleString();

  const elPrev = document.getElementById("kpi-pay-prev-receive");
  if (elPrev) elPrev.textContent = kpiPrevReceive.toLocaleString();

  const elCumul = document.getElementById("kpi-pay-cumulative-total");
  if (elCumul) elCumul.textContent = kpiCumulative.toLocaleString();

  const elBal = document.getElementById("kpi-pay-total-balance");
  if (elBal) elBal.textContent = kpiBal.toLocaleString();

  // Update navigation badge for payment sheet
  const badgePayment = document.getElementById("badge-payment-count");
  if (badgePayment) badgePayment.textContent = list.length;
  updateMultiStyleButtonBadges();

  // Filter list for active view (sub-filters query, channel, status, contractor)
  const filtered = sourceItems.filter(item => {
    // Query match (single or comma/newline multi-style)
    const qMatch = matchesMultiStyleSearch(query, [
      item.style_code,
      item.contractor_name,
      item.working || item.category,
      item.remarks_1 || item.remarks,
      item.remarks_2 || item.status_remarks,
      item.target_floor,
      item.period
    ]);

    // Channel filter
    const cMatch = !channelFilter || item.payment_channel === channelFilter;

    // Status filter
    let sMatch = true;
    const rem2 = (item.remarks_2 || item.status_remarks || item.status || "").toLowerCase();
    const totBal = item.total_balance != null ? item.total_balance : 0;
    if (statusFilter === "close") sMatch = rem2.includes("close") || totBal === 0;
    else if (statusFilter === "deduction") sMatch = rem2.includes("deduction");
    else if (statusFilter === "balance") sMatch = totBal > 0;

    // Contractor filter
    const contMatch = !contractorFilter || (item.contractor_name || "").toLowerCase() === contractorFilter;

    return qMatch && cMatch && sMatch && contMatch;
  });

  // Sort ascending by sr_no (1, 2, 3 ...) with deterministic id tie-breaker so row 1 always shows first
  filtered.sort((a, b) =>
    ((parseInt(a.sr_no, 10) || parseInt(a.id, 10) || 0) - (parseInt(b.sr_no, 10) || parseInt(b.id, 10) || 0)) ||
    ((parseInt(a.id, 10) || 0) - (parseInt(b.id, 10) || 0))
  );

  // -------------------------------------------------------------
  // RENDER 1: EXCEL RATE APPROVAL TABLE
  // -------------------------------------------------------------
  if (tbodyExcel) {
    if (filtered.length === 0) {
      const isSearchActive = !!query;
      const displayPeriod = (periodFilter && periodFilter !== "all") ? periodFilter : "All Periods";
      tbodyExcel.innerHTML = `
        <tr>
          <td colspan="17" style="text-align: center; vertical-align: middle; padding: 3rem 1.5rem; color: var(--text-muted);">
            <div style="font-size: 2.2rem; margin-bottom: 0.5rem;">📋</div>
            <div style="font-weight: 700; font-size: 1.05rem; margin-bottom: 0.35rem; color: var(--text-main);">
              ${isSearchActive ? `No rate approval / payment records match "${escapeHtml(query)}" across all time periods.` : `Rate Approval Sheet for "${escapeHtml(displayPeriod)}" is empty.`}
            </div>
            <p style="font-size: 0.85rem; margin-bottom: 1rem; color: var(--text-muted); max-width: 480px; margin-left: auto; margin-right: auto;">
              ${isSearchActive ? "Try clearing or changing your search style name or filters above." : 'No entries have been recorded yet for this period. Click "+ New Entry" to record style rate approvals or "⚙️ Sheet Setup" to manage sheets.'}
            </p>
            <div style="display: flex; gap: 0.6rem; justify-content: center; align-items: center; flex-wrap: wrap;">
              ${isSearchActive ? `
                <button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('payment-search-input').value=''; renderPaymentSheet();">
                  ✕ Clear Search
                </button>
              ` : `
                <button type="button" class="btn btn-primary btn-sm" onclick="openPaymentEntryModal(null)">
                  + New Entry
                </button>
              `}
            </div>
          </td>
        </tr>
      `;
      if (tfootExcel) tfootExcel.innerHTML = "";
    } else {
      const totalFilteredCount = filtered.length;
      const isSearchActive = Boolean(query);
      const displayList = filtered;

      const payBadge = document.getElementById("payment-records-badge");
      if (payBadge) {
        if (isSearchActive) {
          payBadge.textContent = `Search results: ${totalFilteredCount} records`;
        } else {
          payBadge.textContent = `Showing all ${totalFilteredCount} records`;
        }
      }

      let fCut = 0, fProd = 0, fDeduction = 0, fStockBal = 0, fHembBal = 0, fTotBal = 0, fCumulative = 0;

      // Master Inventory lookup map for live auto-sync balances
      const masterList = window.db.getMasterInventory();
      const masterLookupMap = new Map();
      masterList.forEach(m => {
        const code = (m.style_code || "").trim().toLowerCase();
        const cat = (m.category || "").trim().toLowerCase();
        if (code) {
          if (cat) masterLookupMap.set(`${code}__${cat}`, m);
          if (!masterLookupMap.has(code)) masterLookupMap.set(code, m);
        }
      });

      tbodyExcel.innerHTML = displayList.map((item, idx) => {
        const srNo = idx + 1; // Sequential serial number starting cleanly at 1
        const styleCode = item.style_code || "";
        const working = item.working || item.category || "SHIRT";
        const distAssigned = (window.db && typeof window.db.getContractorForStyle === "function")
          ? window.db.getContractorForStyle(styleCode, working)
          : null;
        const contName = item.contractor_name || (distAssigned ? distAssigned.contractor_name : "");
        const nextItem = displayList[idx + 1];
        const nextStyleCode = nextItem ? (nextItem.style_code || "") : "";
        const nextWorking = nextItem ? (nextItem.working || nextItem.category || "SHIRT") : "";
        const nextDist = (nextItem && !nextItem.contractor_name && window.db && typeof window.db.getContractorForStyle === "function")
          ? window.db.getContractorForStyle(nextStyleCode, nextWorking)
          : null;
        const nextContName = nextItem ? (nextItem.contractor_name || (nextDist ? nextDist.contractor_name : "")) : "";
        const isLastInContBlock = Boolean(contName.trim()) && contName.trim().toLowerCase() !== nextContName.trim().toLowerCase();
        const isRowLocked = isPeriodLocked || window.db.isRateApprovalPeriodLocked(item.period);
        const rate = (item.rate_per_pc && Number(item.rate_per_pc) > 0) ? item.rate_per_pc : "";
        const cutQty = item.cut_qty != null ? item.cut_qty : (item.total_pcs || 0);

        // Inline deduction calculation
        let deductionPcs = parseInt(item.deduction_pcs != null ? item.deduction_pcs : item.deducted_pcs, 10) || 0;
        const remarks1 = item.remarks_1 || item.remarks || "";
        if (deductionPcs === 0 && remarks1) {
          const m = remarks1.match(/(\d+)\s*(?:pcs)?\s*(?:deduction|kaat)/i);
          if (m) {
            deductionPcs = parseInt(m[1], 10) || 0;
          }
        }
        const baseProd = (deductionPcs > 0 && item.base_prod_pcs != null && Number(item.base_prod_pcs) > 0)
          ? Number(item.base_prod_pcs)
          : ((item.prod_pcs_qty != null ? Number(item.prod_pcs_qty) : Number(item.paid_pcs || 0)) + deductionPcs);
        const prodQty = deductionPcs > 0
          ? Math.max(0, baseProd - deductionPcs)
          : (item.prod_pcs_qty != null ? Number(item.prod_pcs_qty) : Number(item.paid_pcs || 0));

        const carigarRate = (item.carigar_rate != null && Number(item.carigar_rate) > 0) ? Number(item.carigar_rate) : 0;
        const commission = (item.commission != null && Number(item.commission) > 0) ? Number(item.commission) : 0;
        const rateTotal = (item.rate_total != null && Number(item.rate_total) > 0) ? Number(item.rate_total) : 0;
        const prevPaid = parseInt(item.previous_paid_pcs, 10) || 0;

        // Auto-fetch balances from Master Inventory matching this style
        const cleanCode = styleCode.trim().toLowerCase();
        const cleanWork = working.trim().toLowerCase();
        const masterItem = masterLookupMap.get(`${cleanCode}__${cleanWork}`) || masterLookupMap.get(cleanCode);

        const stockBal = masterItem ? masterItem.balance_from_stock : (item.balance_from_stock != null ? item.balance_from_stock : 0);
        const hembBal = masterItem ? masterItem.balance_from_hemb : (item.balance_from_hemb != null ? item.balance_from_hemb : 0);
        const totalBal = masterItem ? masterItem.total_balance : (item.total_balance != null ? item.total_balance : 0);
        const remarks2 = item.remarks_2 || item.status_remarks || item.status || "";

        fCut += cutQty;
        fDeduction += deductionPcs;
        fProd += prodQty;
        fStockBal += stockBal;
        fHembBal += hembBal;
        fTotBal += totalBal;
        fCumulative += (prodQty + prevPaid);

        const isClosed = remarks2.toLowerCase().includes("close") || totalBal === 0;
        const isFlagged = Boolean(item.is_flagged);

        return `
          <tr class="${isClosed ? 'row-closed' : ''}">
            <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono); font-size: 0.8rem; color: var(--text-muted);">${srNo}</td>
            <td class="${isFlagged ? 'cell-style-flagged' : ''}" style="text-align: center; vertical-align: middle; cursor: pointer;" onclick="runSmartStyleAudit('${escapeHtml(styleCode)}', '${escapeHtml(working)}', true)" title="Click to view full smart audit">
              <strong>${escapeHtml(styleCode)}</strong>
            </td>
            <td style="text-align: center; vertical-align: middle; font-size: 0.775rem;">${escapeHtml(working)}</td>
            <td style="text-align: center; vertical-align: middle; font-weight: 600; position: relative;">
              <span>${escapeHtml(contName)}</span>
              ${(canCreate && !isRowLocked && contName) ? `<button type="button" class="pay-inline-add-cont-btn ${isLastInContBlock ? 'is-group-end' : ''}" onclick="event.stopPropagation(); openAddPaymentRowForContractor(${item.id}, '${escapeHtml(contName).replace(/'/g, "\\'")}')" title="Yahan ${escapeHtml(contName)} ke liye nayi row add karein">+</button>` : ""}
            </td>
            <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono);">${rate ? rate : ''}</td>
            <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono); font-weight: 700;">${cutQty.toLocaleString()}</td>
            <td style="text-align: center; vertical-align: middle; background: rgba(244, 63, 94, 0.04); padding: 2px 4px !important;">
              <input type="text" inputmode="numeric"
                class="app-input-xs pay-inline-deduction"
                data-id="${item.id}"
                data-pay-row="${idx}"
                value="${deductionPcs > 0 ? deductionPcs : ''}"
                placeholder="0"
                ${isPeriodLocked || window.db.isRateApprovalPeriodLocked(item.period) ? 'disabled' : ''}
                onchange="window.handlePaymentInlineDeduction(${item.id}, this.value)"
                onkeydown="if(event.key==='Enter'||event.key==='ArrowDown'){event.preventDefault(); window._payPendingFocusRow=${idx + 1}; const nx=document.querySelector('.pay-inline-deduction[data-pay-row=\\'${idx + 1}\\']'); if(nx){nx.focus();nx.select();}else{window._payPendingFocusRow=null;this.blur();}} else if(event.key==='ArrowUp'){event.preventDefault(); window._payPendingFocusRow=${idx - 1}; const pv=document.querySelector('.pay-inline-deduction[data-pay-row=\\'${idx - 1}\\']'); if(pv){pv.focus();pv.select();}else{window._payPendingFocusRow=null;}}"
                style="width: 68px; text-align: center; font-weight: 700; color: #f43f5e; background: rgba(244, 63, 94, 0.08); border: 1px solid rgba(244, 63, 94, 0.35); border-radius: 4px; padding: 2px 4px; font-family: var(--font-mono); font-size: 0.85rem;"
                title="Kaat / Deduction pieces - enter here to auto-minus from Prod Pcs Qty">
            </td>
            <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono); font-weight: 800; color: #10b981; font-size: 0.875rem;">
              ${prodQty.toLocaleString()}
            </td>
            <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono);">${carigarRate > 0 ? carigarRate.toLocaleString() : ''}</td>
            <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono);">${commission > 0 ? commission.toLocaleString() : ''}</td>
            <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono); font-weight: 700; color: #10b981;">${rateTotal > 0 ? rateTotal.toLocaleString() : (carigarRate + commission > 0 ? (carigarRate + commission).toLocaleString() : '')}</td>
            <td class="cell-rate-remarks" style="text-align: center; vertical-align: middle; font-size: 0.72rem; line-height: 1.05; padding: 2px 4px !important;">
              <div class="remarks-text" style="line-height: 1.05; word-break: break-word;">
                ${escapeHtml(remarks1)}
              </div>
              ${item.payment_channel === 'floor_transfer' ? `
                <div style="margin-top: 2px;">
                  <span class="badge-tag inline" style="font-size: 0.65rem; line-height: 1; padding: 1px 4px; background: rgba(56, 189, 248, 0.12); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.3);">
                    🏢 ${escapeHtml(item.target_floor || 'Other Floor')}${item.floor_challan_no ? ` | Ch #${escapeHtml(item.floor_challan_no)}` : ''}${item.floor_received_by ? ` (${escapeHtml(item.floor_received_by)})` : ''}
                  </span>
                </div>
              ` : ''}
              ${item.payment_channel === 'dorie' ? `
                <div style="margin-top: 2px;">
                  <span class="badge-tag inline" style="font-size: 0.65rem; line-height: 1; padding: 1px 4px; background: rgba(245, 158, 11, 0.12); color: #f59e0b; border: 1px solid rgba(245, 158, 11, 0.3);">
                    🧵 DORIE
                  </span>
                </div>
              ` : ''}
            </td>
            <td style="text-align: center; vertical-align: middle;" class="${stockBal > 0 ? 'cell-balance-positive' : 'cell-balance-zero'}">${stockBal}</td>
            <td style="text-align: center; vertical-align: middle;" class="${hembBal > 0 ? 'cell-balance-positive' : 'cell-balance-zero'}">${hembBal}</td>
            <td style="text-align: center; vertical-align: middle;" class="${totalBal > 0 ? 'cell-balance-positive' : 'cell-balance-zero'}">${totalBal}</td>
            <td style="text-align: center; vertical-align: middle; white-space: nowrap;">
              <span class="badge-tag inline" style="font-size: 0.72rem; font-weight: 700; background: rgba(56, 189, 248, 0.12); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.3);">
                ${escapeHtml(item.period || periodFilter || '-')}
              </span>
            </td>
            <td style="text-align: center; vertical-align: middle; white-space: nowrap; padding: 2px 4px !important;">
              <div style="display: flex; gap: 0.2rem; justify-content: center; align-items: center;">
                ${(canCreate && !isRowLocked) ? `<button type="button" class="btn btn-secondary btn-icon" style="width: 22px; height: 22px; min-height: 22px; font-size: 0.72rem; padding: 0; color: #10b981; font-weight: 900;" onclick="openAddPaymentRowForContractor(${item.id}, '${escapeHtml(contName).replace(/'/g, "\\'")}')" title="Is row ke neeche ${escapeHtml(contName || 'contractor')} ki nayi row add karein">➕</button>` : ""}
                <button type="button" class="btn btn-secondary btn-icon" style="width: 22px; height: 22px; min-height: 22px; font-size: 0.72rem; padding: 0;" onclick="runSmartStyleAudit('${escapeHtml(styleCode)}', '${escapeHtml(working)}', true)" title="Smart Audit Check">🔍</button>
                ${canEdit ? `<button type="button" class="btn btn-secondary btn-icon" style="width: 22px; height: 22px; min-height: 22px; font-size: 0.72rem; padding: 0;" onclick="openPaymentEntryModal(${item.id})" title="Edit Entry">✏️</button>` : ""}
                ${canDelete ? `<button type="button" class="btn btn-secondary btn-icon" style="width: 22px; height: 22px; min-height: 22px; font-size: 0.72rem; padding: 0; color: var(--accent-rose);" onclick="deletePaymentEntryAction(${item.id})" title="Delete Entry">🗑️</button>` : ""}
              </div>
            </td>
          </tr>
        `;
      }).join("");

      if (tfootExcel) {
        tfootExcel.innerHTML = `
          <tr>
            <td colspan="6" class="total-label-cell" style="padding: 4px 6px; font-weight: 850; font-size: 0.825rem; text-align: center; vertical-align: middle;">
              Total Pcs Qt:
            </td>
            <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono); font-weight: 800; color: #f43f5e; padding: 3px 4px;">
              ${fDeduction > 0 ? `-${fDeduction.toLocaleString()}` : '0'}
            </td>
            <td class="total-qty-cell" style="padding: 4px 6px; font-size: 0.925rem; font-weight: 900; color: #10b981; border: 2px solid #000; text-align: center; vertical-align: middle;">
              ${fCumulative.toLocaleString()}
            </td>
            <td style="text-align: center; vertical-align: middle; padding: 3px 4px;"></td>
            <td style="text-align: center; vertical-align: middle; padding: 3px 4px;"></td>
            <td style="text-align: center; vertical-align: middle; padding: 3px 4px;"></td>
            <td style="font-size: 0.72rem; font-weight: 600; color: var(--text-muted); vertical-align: middle; text-align: center; padding: 3px 4px;">
              (Prod: ${fProd.toLocaleString()} pcs)
            </td>
            <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono); font-weight: 800; padding: 3px 4px;">${fStockBal.toLocaleString()}</td>
            <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono); font-weight: 800; padding: 3px 4px;">${fHembBal.toLocaleString()}</td>
            <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono); font-weight: 800; color: ${fTotBal > 0 ? '#f43f5e' : '#10b981'}; padding: 3px 4px;">${fTotBal.toLocaleString()}</td>
            <td style="text-align: center; vertical-align: middle; font-size: 0.72rem; font-weight: 700; color: #38bdf8; padding: 3px 4px;">
              ${query ? '🌐 All Periods' : escapeHtml(periodFilter)}
            </td>
            <td style="font-size: 0.72rem; font-weight: 700; color: var(--text-muted); text-align: center; vertical-align: middle; padding: 3px 4px;">
              ${filtered.length} styles
            </td>
          </tr>
        `;
      }
    }
  }

  // -------------------------------------------------------------
  // RENDER 2: DETAILED CARDS / PHOTO TABLE (TOGGLEABLE VIEW)
  // -------------------------------------------------------------
  if (tbodyDetailed) {
    if (filtered.length === 0) {
      tbodyDetailed.innerHTML = `<tr><td colspan="15" style="text-align: center; vertical-align: middle; padding: 2rem;">No entries found</td></tr>`;
      if (tfootDetailed) tfootDetailed.innerHTML = "";
    } else {
      const detailedDisplay = filtered;
      tbodyDetailed.innerHTML = detailedDisplay.map((item, idx) => {
        let thumbHtml = item.image_data
          ? `<div class="payment-thumb-wrapper" onclick="openImageLightbox('${item.id}')"><img src="${item.image_data}" class="payment-thumb-img"/></div>`
          : `<div class="payment-thumb-placeholder">📷</div>`;

        let channelBadge = item.payment_channel === "dorie"
          ? `<span class="channel-badge dorie">🧵 DORIE</span>`
          : (item.payment_channel === "floor_transfer"
            ? `<span class="channel-badge floor">🏢 ${escapeHtml(item.target_floor || '28 floor')}</span>`
            : `<span class="channel-badge stock">📦 Stock</span>`);

        const isPending = (item.total_balance || 0) > 0;

        return `
          <tr>
            <td style="text-align: center; vertical-align: middle;">${thumbHtml}</td>
            <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono); font-size: 0.8rem;">${item.sr_no || (idx + 1)}</td>
            <td style="text-align: center; vertical-align: middle;">
              <span class="style-code-badge">${escapeHtml(item.style_code)}</span>
            </td>
            <td style="text-align: center; vertical-align: middle;"><span class="badge-tag category">${escapeHtml(item.category || item.working || "SHIRT")}</span></td>
            <td style="text-align: center; vertical-align: middle;"><strong>${escapeHtml(item.contractor_name || "-")}</strong></td>
            <td style="text-align: center; vertical-align: middle;">${channelBadge}</td>
            <td style="text-align: center; vertical-align: middle; font-size: 0.75rem; font-family: var(--font-mono);">${escapeHtml(item.period || '-')}</td>
            <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono);"><strong>${(item.cut_qty || item.total_pcs || 0).toLocaleString()}</strong> pcs</td>
            <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono); color: #38bdf8;">Rs. ${(item.total_amount || 0).toLocaleString()}</td>
            <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono); color: #10b981; font-weight: 700;">${(item.prod_pcs_qty || 0).toLocaleString()} pcs</td>
            <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono); color: ${isPending ? '#f43f5e' : '#10b981'}; font-weight: 700;">${(item.total_balance || 0).toLocaleString()} pcs</td>
            <td style="text-align: center; vertical-align: middle; font-size: 0.75rem;">${escapeHtml(item.remarks_2 || '-')}</td>
            <td style="text-align: center; vertical-align: middle;"><span class="badge-tag ${isPending ? 'warning' : 'success'}">${isPending ? 'Pending' : 'Closed'}</span></td>
            <td style="text-align: center; vertical-align: middle; white-space: nowrap;">
              <span class="badge-tag inline" style="font-size: 0.72rem; font-weight: 700; background: rgba(56, 189, 248, 0.12); color: #38bdf8; border: 1px solid rgba(56, 189, 248, 0.3);">
                ${escapeHtml(item.period || '-')}
              </span>
            </td>
            <td style="text-align: center; vertical-align: middle;">
              <div style="display: flex; gap: 0.25rem; justify-content: center; align-items: center;">
                ${canEdit ? `<button class="btn btn-secondary btn-xs btn-icon" onclick="openPaymentEntryModal(${item.id})">✏️</button>` : ""}
                ${canDelete ? `<button class="btn btn-secondary btn-xs btn-icon" onclick="deletePaymentEntryAction(${item.id})" style="color: var(--accent-rose);">🗑️</button>` : ""}
              </div>
            </td>
          </tr>
        `;
      }).join("");
    }
  }
}

// -------------------------------------------------------------
// Payment Modal Helpers & Image Handling
// -------------------------------------------------------------
function togglePaymentFloorFields(channel) {
  const floorBox = document.getElementById("payment-floor-fields-box");
  if (!floorBox) return;
  if (channel === "floor_transfer") {
    floorBox.style.display = "block";
  } else {
    floorBox.style.display = "none";
  }
}

function clearUploadedPaymentImage() {
  const hiddenData = document.getElementById("payment-image-data");
  const fileInput = document.getElementById("payment-file-input");
  const previewBox = document.getElementById("payment-preview-box");
  const previewImg = document.getElementById("payment-preview-img");
  const filenameEl = document.getElementById("payment-preview-filename");
  const removeBtn = document.getElementById("btn-remove-image");

  if (hiddenData) hiddenData.value = "";
  if (fileInput) fileInput.value = "";
  if (previewImg) previewImg.src = "";
  if (filenameEl) filenameEl.textContent = "";
  if (previewBox) previewBox.style.display = "none";
  if (removeBtn) removeBtn.style.display = "none";
}

function setPaymentImagePreview(base64Data, filename = "Uploaded Image") {
  const hiddenData = document.getElementById("payment-image-data");
  const previewBox = document.getElementById("payment-preview-box");
  const previewImg = document.getElementById("payment-preview-img");
  const filenameEl = document.getElementById("payment-preview-filename");
  const removeBtn = document.getElementById("btn-remove-image");

  if (hiddenData) hiddenData.value = base64Data;
  if (previewImg) { previewImg.src = base64Data; previewImg.style.display = "none"; }
  if (filenameEl) filenameEl.textContent = filename;
  if (previewBox) previewBox.style.display = "none"; // compact UI: no large preview
  if (removeBtn) removeBtn.style.display = "inline-flex";
}

function initPaymentModalHandlers() {
  // Payment Entry Form Submit
  const formEntry = document.getElementById("form-payment-entry");
  if (formEntry) {
    formEntry.addEventListener("submit", (e) => {
      e.preventDefault();
      savePaymentEntryFromForm();
    });
  }

  // Payment Receipt / Installment Form Submit
  const formReceipt = document.getElementById("form-payment-receipt");
  if (formReceipt) {
    formReceipt.addEventListener("submit", (e) => {
      e.preventDefault();
      savePaymentReceipt();
    });
  }

  // Payment Channel selector change (e.g. floor_transfer vs stock_direct)
  const channelSelect = document.getElementById("payment-channel-select");
  if (channelSelect) {
    channelSelect.addEventListener("change", (e) => {
      togglePaymentFloorFields(e.target.value);
    });
  }

  // Live Style & Category auto-fetch inside Payment Entry modal
  const styleCodeInput = document.getElementById("payment-style-code");
  const categorySelect = document.getElementById("payment-category");
  if (styleCodeInput) {
    styleCodeInput.addEventListener("input", handlePaymentStyleAutoFetch);
    styleCodeInput.addEventListener("change", handlePaymentStyleAutoFetch);
  }
  if (categorySelect) {
    categorySelect.addEventListener("change", handlePaymentStyleAutoFetch);
  }

  attachUppercaseInputHandler("payment-style-code");
  attachProperCaseInputHandler("payment-contractor");

  const payContInp = document.getElementById("payment-contractor");
  if (payContInp) {
    payContInp.addEventListener("input", () => updatePaymentModalPlacementUI());
    payContInp.addEventListener("change", () => updatePaymentModalPlacementUI());
  }
  const payInsertModeSel = document.getElementById("payment-insert-mode");
  if (payInsertModeSel) {
    payInsertModeSel.addEventListener("change", () => {
      payInsertModeSel.dataset.userPicked = "1";
      updatePaymentModalPlacementUI();
    });
  }

  // Live Rate Auto-calculation: Total Rate = Carigar Rate + Commission
  const carigarInput = document.getElementById("payment-carigar-rate");
  const commissionInput = document.getElementById("payment-commission");
  const rateTotalInput = document.getElementById("payment-rate-total");
  const poRateInput = document.getElementById("payment-rate-per-pc");

  const recalcRateTotal = () => {
    const cRate = parseFloat(carigarInput?.value) || 0;
    const comm = parseFloat(commissionInput?.value) || 0;
    if (cRate > 0 || comm > 0) {
      const sum = cRate + comm;
      if (rateTotalInput) rateTotalInput.value = sum;
      if (poRateInput && (!poRateInput.value || parseFloat(poRateInput.value) === 0)) {
        poRateInput.value = sum;
      }
    }
  };

  if (carigarInput) carigarInput.addEventListener("input", recalcRateTotal);
  if (commissionInput) commissionInput.addEventListener("input", recalcRateTotal);

  const modalProdInput = document.getElementById("payment-prod-pcs");
  const modalDedInput = document.getElementById("payment-deduction-pcs");
  if (modalProdInput) {
    modalProdInput.addEventListener("input", () => {
      const pVal = parseInt(modalProdInput.value, 10) || 0;
      const dVal = parseInt(modalDedInput?.value, 10) || 0;
      modalProdInput.dataset.baseProd = String(pVal + dVal);
    });
  }

  // Live Balance calculation: TOTAL BALANCE = BALANCE FROM STOCK + BALANCE FROM H-EMB
  const balStockInput = document.getElementById("payment-bal-stock");
  const balHembInput = document.getElementById("payment-bal-hemb");
  const totalBalInput = document.getElementById("payment-total-balance");

  const recalcTotalBalance = () => {
    if (!totalBalInput) return;
    const stock = parseInt(balStockInput?.value, 10) || 0;
    const hemb = parseInt(balHembInput?.value, 10) || 0;
    totalBalInput.value = stock + hemb;
  };

  if (balStockInput) balStockInput.addEventListener("input", recalcTotalBalance);
  if (balHembInput) balHembInput.addEventListener("input", recalcTotalBalance);

  // Image Upload Handling (compact button UI)
  const fileInput = document.getElementById("payment-file-input");
  const triggerUploadBtn = document.getElementById("btn-trigger-upload");
  const changeImageBtn = document.getElementById("btn-change-image");
  const removeImageBtn = document.getElementById("btn-remove-image");
  // uploadZone removed — compact button replaces the drag-drop zone

  if (triggerUploadBtn && fileInput) {
    triggerUploadBtn.addEventListener("click", () => fileInput.click());
  }

  if (changeImageBtn && fileInput) {
    changeImageBtn.addEventListener("click", () => fileInput.click());
  }

  if (removeImageBtn) {
    removeImageBtn.addEventListener("click", () => clearUploadedPaymentImage());
  }

  const compressImageFile = (file, callback) => {
    // If image is already lightweight (< 120KB), keep as-is
    if (file.size < 120 * 1024) {
      const reader = new FileReader();
      reader.onload = (evt) => callback(evt.target.result);
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (evt) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;
        const maxDim = 900; // Optimal sharp preview on mobile without storage bloat

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        // Compress to JPEG 0.75 (reduces 10MB mobile photo to ~80KB)
        const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.75);
        callback(compressedDataUrl);
      };
      img.onerror = () => callback(evt.target.result);
      img.src = evt.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleSelectedFile = (file) => {
    if (!file || !file.type.startsWith("image/")) {
      showToast("Please select a valid image file.", "error");
      return;
    }
    compressImageFile(file, (compressedBase64) => {
      setPaymentImagePreview(compressedBase64, file.name);
    });
  };

  if (fileInput) {
    fileInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (file) handleSelectedFile(file);
    });
  }

  // Drag-drop removed (compact button UI). uploadZone no longer exists.

  // ── Tab key navigation: Remarks → Save → Cancel → Style Code ──
  const payRemarks = document.getElementById("payment-remarks-1");
  const paySaveBtn = document.getElementById("btn-save-payment-entry");
  const payCancelBtn = document.getElementById("btn-cancel-payment-entry");
  const payStyleCode = document.getElementById("payment-style-code");

  if (payRemarks) {
    payRemarks.addEventListener("keydown", (e) => {
      if (e.key === "Tab" && !e.shiftKey) {
        e.preventDefault();
        paySaveBtn?.focus();
      }
    });
  }

  if (paySaveBtn) {
    paySaveBtn.addEventListener("keydown", (e) => {
      if (e.key === "Tab" && !e.shiftKey) {
        e.preventDefault();
        payCancelBtn?.focus();
      } else if (e.key === "Tab" && e.shiftKey) {
        e.preventDefault();
        payRemarks?.focus();
      }
    });
  }

  if (payCancelBtn) {
    payCancelBtn.addEventListener("keydown", (e) => {
      if (e.key === "Tab" && !e.shiftKey) {
        e.preventDefault();
        payStyleCode?.focus();
      } else if (e.key === "Tab" && e.shiftKey) {
        e.preventDefault();
        paySaveBtn?.focus();
      }
    });
  }
}

// ====================================================================
// MODAL CONTROLLER: OPEN, AUTO-FETCH & SAVE
// ====================================================================
function getSortedPaymentPeriodEntries(period) {
  const all = (window.db && typeof window.db.getPaymentSheets === "function")
    ? window.db.getPaymentSheets()
    : [];
  const pLow = (period || "").trim().toLowerCase();
  return all
    .filter(p => !pLow || pLow === "all" || (p.period || "").trim().toLowerCase() === pLow)
    .sort((a, b) =>
      ((parseInt(a.sr_no, 10) || parseInt(a.id, 10) || 0) - (parseInt(b.sr_no, 10) || parseInt(b.id, 10) || 0)) ||
      ((parseInt(a.id, 10) || 0) - (parseInt(b.id, 10) || 0))
    );
}

function updatePaymentModalPlacementUI() {
  const editId = String(document.getElementById("payment-entry-id")?.value ?? "").trim();
  const modeGroup = document.getElementById("payment-insert-mode-group");
  const bar = document.getElementById("payment-placement-bar");
  const modeSel = document.getElementById("payment-insert-mode");
  const srInp = document.getElementById("payment-sr");
  const hintEl = document.getElementById("payment-placement-hint");
  const periodInp = document.getElementById("payment-period-input");
  const contInp = document.getElementById("payment-contractor");
  const afterIdInp = document.getElementById("payment-after-entry-id");

  if (!modeGroup || !modeSel || !srInp) return;

  if (editId) {
    modeGroup.style.display = "none";
    if (bar) bar.style.display = "none";
    srInp.readOnly = false;
    return;
  }

  modeGroup.style.display = "block";
  if (bar) bar.style.display = "flex";

  const period = (periodInp?.value || "").trim();
  const periodEntries = getSortedPaymentPeriodEntries(period);
  const rawCont = (contInp?.value || "").trim();
  const cleanCont = rawCont ? toProperCase(rawCont) : "";
  const contLow = cleanCont.toLowerCase();

  let contIndices = [];
  if (contLow) {
    periodEntries.forEach((p, idx) => {
      if ((p.contractor_name || "").trim().toLowerCase() === contLow) {
        contIndices.push(idx);
      }
    });
    if (contIndices.length === 0) {
      periodEntries.forEach((p, idx) => {
        const parts = (p.contractor_name || "").trim().toLowerCase().split(/[/,&+]+/).map(t => t.trim());
        if (parts.includes(contLow)) contIndices.push(idx);
      });
    }
  }

  const contCount = contIndices.length;
  const contFirstSr = contCount > 0 ? (contIndices[0] + 1) : 0;
  const contLastSr = contCount > 0 ? (contIndices[contCount - 1] + 1) : 0;
  const afterContTargetSr = contCount > 0 ? (contLastSr + 1) : (periodEntries.length + 1);
  const endTargetSr = periodEntries.length + 1;

  const afterEntryId = parseInt(afterIdInp?.value, 10) || 0;
  const anchorIdx = afterEntryId > 0 ? periodEntries.findIndex(p => Number(p.id) === afterEntryId) : -1;
  const afterRowOpt = modeSel.querySelector('option[value="after_row"]');
  const afterContOpt = modeSel.querySelector('option[value="after_contractor"]');
  const endOpt = modeSel.querySelector('option[value="end"]');

  if (anchorIdx >= 0 && afterRowOpt) {
    const anchorRow = periodEntries[anchorIdx];
    const anchorSr = anchorIdx + 1;
    const targetSr = anchorIdx + 2;
    afterRowOpt.style.display = "";
    afterRowOpt.textContent = `📌 Below Row #${anchorSr} (${anchorRow.style_code || "Style"} → S.NO ${targetSr})`;
  } else if (afterRowOpt) {
    afterRowOpt.style.display = "none";
    if (modeSel.value === "after_row") modeSel.value = "after_contractor";
  }

  if (afterContOpt) {
    afterContOpt.textContent = contCount > 0
      ? `📍 After ${cleanCont}'s Styles (S.NO ${afterContTargetSr})`
      : (cleanCont ? `📍 ${cleanCont} (New — S.NO ${endTargetSr})` : `📍 After Contractor's Styles`);
  }
  if (endOpt) {
    endOpt.textContent = `⬇️ End of Sheet (S.NO ${endTargetSr})`;
  }

  if (modeSel.dataset.userPicked !== "1") {
    if (anchorIdx >= 0) {
      modeSel.value = "after_row";
    } else if (contCount > 0 || modeSel.dataset.preferContractor === "1") {
      modeSel.value = "after_contractor";
    } else {
      modeSel.value = "end";
    }
  }

  const mode = modeSel.value;
  if (mode === "after_row" && anchorIdx >= 0) {
    const anchorRow = periodEntries[anchorIdx];
    const targetSr = anchorIdx + 2;
    srInp.value = targetSr;
    srInp.readOnly = true;
    if (hintEl) {
      hintEl.textContent = `📌 Row #${anchorIdx + 1} (${anchorRow.style_code || ""}) ke bilkul neeche S.NO ${targetSr} par nayi row add hogi.`;
    }
  } else if (mode === "after_contractor") {
    srInp.value = afterContTargetSr;
    srInp.readOnly = true;
    if (hintEl) {
      if (contCount > 0) {
        hintEl.textContent = `📍 ${cleanCont} ke ${contCount} styles (S.NO ${contFirstSr}–${contLastSr}) ke baad S.NO ${afterContTargetSr} par add hogi!`;
      } else if (cleanCont) {
        hintEl.textContent = `ℹ️ Is period mein ${cleanCont} ki pehli row S.NO ${endTargetSr} par add hogi.`;
      } else {
        hintEl.textContent = `ℹ️ Contractor name likhain — nayi row uske styles ke paas add ho jayegi.`;
      }
    }
  } else if (mode === "custom") {
    srInp.readOnly = false;
    if (!srInp.value || parseInt(srInp.value, 10) <= 0) srInp.value = endTargetSr;
    if (hintEl) {
      hintEl.textContent = `🔢 Custom S.NO ${srInp.value} par insert hogi (baaki rows neeche shift hongi).`;
    }
  } else {
    srInp.value = endTargetSr;
    srInp.readOnly = true;
    if (hintEl) {
      hintEl.textContent = `⬇️ Sheet ke bilkul aakhir (S.NO ${endTargetSr}) par add hogi.`;
    }
  }
}

function openAddPaymentRowForContractor(afterEntryId = null, contractorName = "") {
  const filterCont = (document.getElementById("filter-payment-contractor")?.value || "").trim();
  const targetCont = (contractorName || filterCont || "").trim();
  openPaymentEntryModal(null, {
    afterEntryId: afterEntryId || "",
    contractor_name: targetCont,
    insertMode: afterEntryId ? "after_row" : "after_contractor",
    preferContractor: true,
    keepContractor: Boolean(targetCont)
  });
}
window.openAddPaymentRowForContractor = openAddPaymentRowForContractor;

function openPaymentEntryModal(id = null, prefillData = null) {
  if (id && !window.db.canUserPerformAction("can_edit")) {
    showToast("Permission Denied: You do not have permission to edit records.", "error");
    return;
  }
  if (!id && !window.db.canUserPerformAction("can_create")) {
    showToast("Permission Denied: You do not have permission to create records.", "error");
    return;
  }

  const form = document.getElementById("form-payment-entry");
  if (form) form.reset();

  const idInp = document.getElementById("payment-entry-id");
  const title = document.getElementById("modal-payment-title");
  const alertBox = document.getElementById("payment-form-alert");
  if (alertBox) alertBox.style.display = "none";

  clearUploadedPaymentImage();

  if (id) {
    const item = window.db.getPaymentSheetById(id);
    if (!item) {
      showToast("Record not found.", "error");
      return;
    }
    if (window.db.isRateApprovalPeriodLocked(item.period)) {
      showToast(`🔒 Payment Sheet "${item.period}" is Locked! Unlock it from Sheet Setup to edit entries.`, "error");
      return;
    }
    if (idInp) idInp.value = item.id;
    if (title) title.textContent = `Edit Rate Approval Entry - Style ${item.style_code}`;
    const afterIdInp = document.getElementById("payment-after-entry-id");
    if (afterIdInp) afterIdInp.value = "";
    const modeSel = document.getElementById("payment-insert-mode");
    if (modeSel) {
      modeSel.dataset.userPicked = "";
      modeSel.dataset.preferContractor = "";
    }
    const keepChk = document.getElementById("payment-keep-contractor");
    if (keepChk) keepChk.checked = false;

    document.getElementById("payment-style-code").value = item.style_code || "";
    document.getElementById("payment-category").value = (item.working || item.category || "SHIRT").toUpperCase();
    document.getElementById("payment-contractor").value = item.contractor_name || "";
    if (document.getElementById("payment-ship")) document.getElementById("payment-ship").value = item.ship || "";
    document.getElementById("payment-sr").value = item.sr_no || "";

    const entryPeriod = item.period || "11-SEP-2026 TO 25-SEP-2026";
    const periodInp = document.getElementById("payment-period-input");
    if (periodInp) periodInp.value = entryPeriod;
    const periodBadge = document.getElementById("payment-modal-period-badge");
    if (periodBadge) periodBadge.textContent = entryPeriod;

    const channelSelect = document.getElementById("payment-channel-select");
    if (channelSelect) channelSelect.value = item.payment_channel || "stock_direct";
    togglePaymentFloorFields(item.payment_channel || "stock_direct");

    document.getElementById("payment-target-floor").value = item.target_floor || item.floor_name || "";
    document.getElementById("payment-floor-challan-no").value = item.floor_challan_no || "";
    document.getElementById("payment-floor-received-by").value = item.floor_received_by || "";

    document.getElementById("payment-total-pcs").value = item.cut_qty != null ? item.cut_qty : (item.total_pcs || 0);
    const dedInp = document.getElementById("payment-deduction-pcs");
    if (dedInp) dedInp.value = (item.deduction_pcs != null && item.deduction_pcs > 0) ? item.deduction_pcs : (item.deducted_pcs > 0 ? item.deducted_pcs : "");
    const prodInpEl = document.getElementById("payment-prod-pcs");
    const curProdVal = item.prod_pcs_qty != null ? Number(item.prod_pcs_qty) : (Number(item.paid_pcs) || 0);
    const curDedVal = Number(item.deduction_pcs != null ? item.deduction_pcs : item.deducted_pcs) || 0;
    if (prodInpEl) {
      prodInpEl.value = curProdVal;
      prodInpEl.dataset.baseProd = String(curProdVal + curDedVal);
    }
    if (document.getElementById("payment-rate-per-pc")) document.getElementById("payment-rate-per-pc").value = item.rate_per_pc || 0;

    if (document.getElementById("payment-carigar-rate")) document.getElementById("payment-carigar-rate").value = item.carigar_rate != null ? item.carigar_rate : "";
    if (document.getElementById("payment-commission")) document.getElementById("payment-commission").value = item.commission != null ? item.commission : "";
    if (document.getElementById("payment-rate-total")) document.getElementById("payment-rate-total").value = item.rate_total != null ? item.rate_total : (item.rate_per_pc || "");

    document.getElementById("payment-bal-stock").value = item.balance_from_stock != null ? item.balance_from_stock : 0;
    document.getElementById("payment-bal-hemb").value = item.balance_from_hemb != null ? item.balance_from_hemb : 0;
    document.getElementById("payment-total-balance").value = item.total_balance != null ? item.total_balance : 0;

    document.getElementById("payment-remarks-1").value = item.remarks_1 || item.remarks || "";
    if (document.getElementById("payment-remarks-2")) document.getElementById("payment-remarks-2").value = item.remarks_2 || item.status_remarks || "";

    const flagCheck = document.getElementById("payment-is-flagged");
    if (flagCheck) flagCheck.checked = Boolean(item.is_flagged);

    if (item.image_data) {
      setPaymentImagePreview(item.image_data, `${item.style_code}-photo.jpg`);
    }

    handlePaymentStyleAutoFetch();
    updatePaymentModalPlacementUI();
  } else {
    const activePeriodCheck = getActiveRateApprovalPeriod();
    if (activePeriodCheck && activePeriodCheck !== "all" && window.db.isRateApprovalPeriodLocked(activePeriodCheck)) {
      showToast(`🔒 Payment Sheet "${activePeriodCheck}" is Locked! Unlock it from Sheet Setup to add new entries.`, "error");
      return;
    }
    if (idInp) idInp.value = "";
    if (title) title.textContent = "New Rate Approval Entry";

    // Next SR No & Default Period based on active sheet
    const currentList = window.db.getPaymentSheets();
    const activePeriod = getActiveRateApprovalPeriod();
    const allConfiguredPeriods = (window.db && typeof window.db.getRateApprovalPeriods === "function")
      ? window.db.getRateApprovalPeriods()
      : [];
    const defaultPeriodName = (activePeriod && activePeriod !== "all")
      ? activePeriod
      : (allConfiguredPeriods[0]?.period_name || "11-SEP-2026 TO 25-SEP-2026");

    const periodItems = currentList.filter(it => (it.period || "").trim().toLowerCase() === defaultPeriodName.trim().toLowerCase());
    document.getElementById("payment-sr").value = periodItems.length + 1;

    const periodInp = document.getElementById("payment-period-input");
    if (periodInp) periodInp.value = defaultPeriodName;
    const periodBadge = document.getElementById("payment-modal-period-badge");
    if (periodBadge) periodBadge.textContent = defaultPeriodName;

    if (document.getElementById("payment-ship")) document.getElementById("payment-ship").value = "";
    if (document.getElementById("payment-carigar-rate")) document.getElementById("payment-carigar-rate").value = "";
    if (document.getElementById("payment-commission")) document.getElementById("payment-commission").value = "";
    if (document.getElementById("payment-rate-total")) document.getElementById("payment-rate-total").value = "";
    if (document.getElementById("payment-rate-per-pc")) document.getElementById("payment-rate-per-pc").value = "0";
    if (document.getElementById("payment-remarks-2")) document.getElementById("payment-remarks-2").value = "";
    if (document.getElementById("payment-deduction-pcs")) document.getElementById("payment-deduction-pcs").value = "";

    if (prefillData) {
      if (prefillData.style_code) document.getElementById("payment-style-code").value = prefillData.style_code;
      if (prefillData.category) document.getElementById("payment-category").value = prefillData.category.toUpperCase();
      if (prefillData.contractor_name) document.getElementById("payment-contractor").value = prefillData.contractor_name;
      if (prefillData.total_pcs) document.getElementById("payment-total-pcs").value = prefillData.total_pcs;
      if (prefillData.prod_pcs != null) document.getElementById("payment-prod-pcs").value = prefillData.prod_pcs;
    }

    const activeFilterCont = (document.getElementById("filter-payment-contractor")?.value || "").trim();
    const contInpEl = document.getElementById("payment-contractor");
    if (contInpEl && !contInpEl.value && activeFilterCont) {
      contInpEl.value = activeFilterCont;
    }

    const afterIdInp = document.getElementById("payment-after-entry-id");
    if (afterIdInp) afterIdInp.value = prefillData?.afterEntryId ? String(prefillData.afterEntryId) : "";

    const modeSel = document.getElementById("payment-insert-mode");
    if (modeSel) {
      modeSel.dataset.userPicked = "";
      modeSel.dataset.preferContractor = (prefillData?.preferContractor || activeFilterCont) ? "1" : "";
      if (prefillData?.insertMode) modeSel.value = prefillData.insertMode;
    }
    const keepChk = document.getElementById("payment-keep-contractor");
    if (keepChk) {
      keepChk.checked = Boolean(prefillData?.keepContractor);
    }

    togglePaymentFloorFields("stock_direct");
    handlePaymentStyleAutoFetch();
    updatePaymentModalPlacementUI();
  }

  openModal("modal-payment-entry");
  // Default focus: Contractor if opened via Add for Contractor without contractor, else Style Code
  setTimeout(() => {
    const contEl = document.getElementById("payment-contractor");
    const styleEl = document.getElementById("payment-style-code");
    const modeSel = document.getElementById("payment-insert-mode");
    if (!id && modeSel?.dataset.preferContractor === "1" && contEl && !contEl.value.trim()) {
      contEl.focus();
    } else {
      styleEl?.focus();
    }
  }, 80);
}

function handlePaymentStyleAutoFetch() {
  const styleCode = (document.getElementById("payment-style-code")?.value || "").trim();
  const category = (document.getElementById("payment-category")?.value || "SHIRT").trim();
  const feedbackBox = document.getElementById("modal-audit-feedback");
  const hintEl = document.getElementById("payment-style-hint");

  if (!styleCode) {
    if (feedbackBox) feedbackBox.style.display = "none";
    if (hintEl) hintEl.style.display = "none";
    return;
  }

  const audit = window.db.auditStylePaymentHistory(styleCode, category);
  if (!audit) {
    if (feedbackBox) feedbackBox.style.display = "none";
    return;
  }

  // Look up contractor & rate from Work Distribution or Style History
  const distAssigned = (window.db && typeof window.db.getContractorForStyle === "function")
    ? window.db.getContractorForStyle(styleCode, category)
    : null;
  const assignedCont = (distAssigned && distAssigned.contractor_name) || (audit && audit.contractor_name) || "";

  // Pre-fill contractor if empty
  const contInp = document.getElementById("payment-contractor");
  if (contInp && !contInp.value && assignedCont) {
    contInp.value = assignedCont;
    updatePaymentModalPlacementUI();
  }

  // Pre-fill rate if empty
  const rateInp = document.getElementById("payment-rate-per-pc");
  if (rateInp && (!rateInp.value || parseFloat(rateInp.value) === 0) && distAssigned && distAssigned.rate > 0) {
    rateInp.value = distAssigned.rate;
  }

  // Pre-fill cut qty if empty
  const cutInp = document.getElementById("payment-total-pcs");
  if (cutInp && (!cutInp.value || parseInt(cutInp.value, 10) === 0) && audit.cut_qty > 0) {
    cutInp.value = audit.cut_qty;
  }

  // Pre-fill suggested prod pcs to remaining balance if empty
  const prodInp = document.getElementById("payment-prod-pcs");
  if (prodInp && (!prodInp.value || parseInt(prodInp.value, 10) === 0)) {
    prodInp.value = audit.remaining_balance_pcs > 0 ? audit.remaining_balance_pcs : audit.cut_qty;
  }

  // Auto-fetch balances directly from Master Inventory into the entry inputs!
  const balStockInp = document.getElementById("payment-bal-stock");
  if (balStockInp) {
    balStockInp.value = audit.balance_from_stock != null ? audit.balance_from_stock : 0;
  }

  const balHembInp = document.getElementById("payment-bal-hemb");
  if (balHembInp) {
    balHembInp.value = audit.balance_from_hemb != null ? audit.balance_from_hemb : 0;
  }

  const totalBalInp = document.getElementById("payment-total-balance");
  if (totalBalInp) {
    totalBalInp.value = audit.total_balance != null ? audit.total_balance : ((audit.balance_from_stock || 0) + (audit.balance_from_hemb || 0));
  }

  // Show live feedback card inside modal
  if (feedbackBox) {
    feedbackBox.style.display = "block";
    feedbackBox.innerHTML = `
      <div style="font-weight: 800; font-size: 0.85rem; color: #38bdf8; margin-bottom: 0.35rem; display: flex; align-items: center; justify-content: space-between;">
        <span>🔍 Live Style Audit: ${escapeHtml(audit.style_code)} (${escapeHtml(audit.category)})</span>
        <span class="badge-tag ${audit.is_fully_paid ? 'success' : 'warning'}" style="font-size: 0.7rem;">
          ${audit.is_fully_paid ? '✓ Fully Cleared' : `⏳ ${audit.remaining_balance_pcs.toLocaleString()} pcs Pending`}
        </span>
      </div>
      <div style="display: flex; gap: 0.85rem; flex-wrap: wrap; font-size: 0.8rem; margin-bottom: 0.4rem;">
        <span>Cut Qty: <strong>${audit.cut_qty.toLocaleString()}</strong></span>
        <span>Stock Bal: <strong style="color: #f59e0b;">${(audit.balance_from_stock || 0).toLocaleString()}</strong></span>
        <span>H-Emb Bal: <strong style="color: #38bdf8;">${(audit.balance_from_hemb || 0).toLocaleString()}</strong></span>
        <span>Total Bal: <strong style="color: #f43f5e;">${(audit.total_balance || 0).toLocaleString()}</strong></span>
        <span>Already Paid: <strong style="color: #10b981;">${audit.total_paid_pcs.toLocaleString()}</strong></span>
      </div>
      <div style="font-size: 0.725rem; color: #10b981; font-weight: 600; margin-top: 0.2rem;">
        ⚡ Balances auto-fetched from Master Inventory (Stock: ${audit.balance_from_stock || 0}, H-Emb: ${audit.balance_from_hemb || 0}, Total: ${audit.total_balance || 0})
      </div>
      ${audit.is_dorie ? `<div style="color: #fda4af; font-size: 0.75rem; font-weight: 700; margin-top: 0.25rem;">⚠️ DORIE ALERT: Payment for this style was previously claimed on DORIE!</div>` : ""}
      ${audit.is_floor_transfer ? `<div style="color: #7dd3fc; font-size: 0.75rem; font-weight: 700; margin-top: 0.25rem;">🏢 FLOOR ALERT: Goods for this style were transferred to another floor!</div>` : ""}
    `;
  }
}

function appendModalRemark1(text) {
  const inp = document.getElementById("payment-remarks-1");
  if (!inp) return;
  if (!inp.value.trim()) {
    inp.value = text;
  } else {
    inp.value = `${inp.value} / ${text}`;
  }
}

async function savePaymentEntryFromForm() {
  const id = document.getElementById("payment-entry-id")?.value;
  const styleCode = (document.getElementById("payment-style-code")?.value || "").trim().toUpperCase();
  const category = (document.getElementById("payment-category")?.value || "SHIRT").trim().toUpperCase();
  const contractor = toProperCase((document.getElementById("payment-contractor")?.value || "").trim());
  const period = (document.getElementById("payment-period-input")?.value || "11-SEP-2026 TO 25-SEP-2026").trim();
  if (window.db.isRateApprovalPeriodLocked(period)) {
    showToast(`🔒 Payment Sheet "${period}" is Locked! Unlock it from Sheet Setup first.`, "error");
    return;
  }
  const ship = (document.getElementById("payment-ship")?.value || "").trim();
  const srNo = parseInt(document.getElementById("payment-sr")?.value, 10) || 0;

  const paymentChannel = document.getElementById("payment-channel-select")?.value || "stock_direct";
  const targetFloor = (document.getElementById("payment-target-floor")?.value || "").trim();
  const floorChallanNo = (document.getElementById("payment-floor-challan-no")?.value || "").trim();
  const floorReceivedBy = (document.getElementById("payment-floor-received-by")?.value || "").trim();

  const cutQty = parseInt(document.getElementById("payment-total-pcs")?.value, 10) || 0;
  const deductionPcs = parseInt(document.getElementById("payment-deduction-pcs")?.value, 10) || 0;
  const prodPcs = parseInt(document.getElementById("payment-prod-pcs")?.value, 10) || 0;
  const ratePerPc = parseFloat(document.getElementById("payment-rate-per-pc")?.value) || 0;

  const carigarRate = parseFloat(document.getElementById("payment-carigar-rate")?.value) || 0;
  const commission = parseFloat(document.getElementById("payment-commission")?.value) || 0;
  let rateTotal = parseFloat(document.getElementById("payment-rate-total")?.value);
  if (isNaN(rateTotal) || rateTotal === 0) {
    rateTotal = (carigarRate + commission) > 0 ? (carigarRate + commission) : ratePerPc;
  }
  let finalRatePerPc = ratePerPc > 0 ? ratePerPc : rateTotal;

  const balStock = parseInt(document.getElementById("payment-bal-stock")?.value, 10) || 0;
  const balHemb = parseInt(document.getElementById("payment-bal-hemb")?.value, 10) || 0;
  let totalBal = parseInt(document.getElementById("payment-total-balance")?.value, 10);
  if (isNaN(totalBal)) {
    totalBal = balStock + balHemb;
  }

  const remarks1 = (document.getElementById("payment-remarks-1")?.value || "").trim();
  const remarks2 = (document.getElementById("payment-remarks-2")?.value || "").trim();
  const isFlagged = document.getElementById("payment-is-flagged")?.checked || false;
  const imageData = document.getElementById("payment-image-data")?.value || "";

  if (!styleCode) {
    showPaymentFormError("Style Code is required.");
    document.getElementById("payment-style-code")?.focus();
    return;
  }
  if (!contractor) {
    showPaymentFormError("Contractor Name is required.");
    document.getElementById("payment-contractor")?.focus();
    return;
  }
  if (!window.db.isValidContractorName(contractor)) {
    const regList = window.db.getRegisteredContractorNames().join(", ");
    showPaymentFormError(`Contractor "${contractor}" is not registered! Only saved contractors (${regList}) are accepted.`);
    document.getElementById("payment-contractor")?.focus();
    return;
  }

  const saveBtn = document.getElementById("btn-save-payment-entry");
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = "Saving...";
  }

  try {
    const entryData = {
      sr_no: srNo,
      period: period,
      style_code: styleCode,
      working: category,
      category: category,
      ship: ship,
      contractor_name: contractor,
      cut_qty: cutQty,
      total_pcs: cutQty,
      deduction_pcs: deductionPcs,
      deducted_pcs: deductionPcs,
      base_prod_pcs: (prodPcs + deductionPcs),
      prod_pcs_qty: prodPcs,
      carigar_rate: carigarRate,
      commission: commission,
      rate_total: rateTotal,
      rate_per_pc: finalRatePerPc,
      balance_from_stock: balStock,
      balance_from_hemb: balHemb,
      total_balance: totalBal,
      remarks_1: remarks1,
      remarks_2: remarks2,
      remarks: remarks1,
      payment_channel: paymentChannel,
      target_floor: targetFloor,
      floor_challan_no: floorChallanNo,
      floor_received_by: floorReceivedBy,
      is_flagged: isFlagged,
      image_data: imageData
    };

    if (id) {
      const payId = parseInt(id, 10);
      const beforePay = window.db.getPaymentSheetById(payId);
      const beforePaySnap = beforePay ? JSON.parse(JSON.stringify(beforePay)) : null;
      const updatedPay = await window.db.updatePaymentSheet(payId, entryData);
      const afterPaySnap = updatedPay ? JSON.parse(JSON.stringify(updatedPay)) : JSON.parse(JSON.stringify(entryData));
      if (beforePaySnap) {
        window.undoRedoManager?.record({
          label: `Edit Payment (${styleCode})`,
          undo: async () => { await window.db.updatePaymentSheet(payId, beforePaySnap); },
          redo: async () => { await window.db.updatePaymentSheet(payId, afterPaySnap); }
        });
      }
      showToast(`✓ Rate approval entry for "${styleCode}" updated successfully!`);
      closeModal("modal-payment-entry");
    } else {
      const insertMode = document.getElementById("payment-insert-mode")?.value || "end";
      const afterEntryId = parseInt(document.getElementById("payment-after-entry-id")?.value, 10) || 0;
      const keepContractor = Boolean(document.getElementById("payment-keep-contractor")?.checked);

      if (insertMode === "after_row" && afterEntryId > 0) {
        entryData._afterEntryId = afterEntryId;
        entryData._shiftSubsequentSr = true;
      } else if (insertMode === "after_contractor" && contractor) {
        entryData._insertAfterContractor = contractor;
        entryData._shiftSubsequentSr = true;
      } else if (insertMode === "custom" && srNo > 0) {
        entryData._insertTargetSrNo = srNo;
        entryData._shiftSubsequentSr = true;
      }

      const savedRecord = await window.db.addPaymentSheet(entryData);
      pushAddRecordHistory(`Add Payment (${styleCode})`, "payment", savedRecord);
      showToast(`✓ New Rate approval entry for "${styleCode}" (S.NO ${savedRecord?.sr_no || srNo}) saved!`);

      // ── Form reset after new entry (stay open) ──
      const savedPeriod = (document.getElementById("payment-period-input")?.value || "").trim();
      const savedPeriodBadge = document.getElementById("payment-modal-period-badge")?.textContent || savedPeriod;

      // Reset form but keep period
      const formEl = document.getElementById("form-payment-entry");
      if (formEl) formEl.reset();

      // Restore period (form.reset() clears hidden fields too)
      if (document.getElementById("payment-period-input")) document.getElementById("payment-period-input").value = savedPeriod;
      const badge = document.getElementById("payment-modal-period-badge");
      if (badge) badge.textContent = savedPeriodBadge;

      // Clear image
      clearUploadedPaymentImage();

      // Hide alert box & audit feedback
      const alertBox = document.getElementById("modal-payment-alert");
      if (alertBox) alertBox.style.display = "none";
      const auditFb = document.getElementById("modal-audit-feedback");
      if (auditFb) auditFb.style.display = "none";

      // Reset category to default
      if (document.getElementById("payment-category")) document.getElementById("payment-category").value = "SHIRT";

      const keepChkEl = document.getElementById("payment-keep-contractor");
      if (keepChkEl) keepChkEl.checked = keepContractor;

      const afterIdEl = document.getElementById("payment-after-entry-id");
      const modeSel = document.getElementById("payment-insert-mode");

      if (keepContractor && contractor) {
        if (document.getElementById("payment-contractor")) document.getElementById("payment-contractor").value = contractor;
        if (afterIdEl && savedRecord?.id) afterIdEl.value = String(savedRecord.id);
        if (modeSel) {
          modeSel.dataset.userPicked = "";
          modeSel.dataset.preferContractor = "1";
        }
      } else {
        if (afterIdEl) afterIdEl.value = "";
        if (modeSel) {
          modeSel.dataset.userPicked = "";
          modeSel.dataset.preferContractor = "";
        }
      }

      updatePaymentModalPlacementUI();

      // Focus Style Code
      setTimeout(() => { document.getElementById("payment-style-code")?.focus(); }, 50);
    }

    // Automatically align the view period to the entry's period so user sees it right away
    if (period) {
      const pSel = document.getElementById("select-rate-approval-period");
      const pInp = document.getElementById("input-rate-approval-period");
      if (pSel) pSel.value = period;
      if (pInp) pInp.value = period;
    }

    populateRateApprovalPeriods();
    populatePaymentContractorFilter();
    populateAuditStylesDatalist();
    renderPaymentSheet();
    renderKPIs();
    renderNavigation();
  } catch (err) {
    showPaymentFormError(`Error saving entry: ${err.message}`);
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = "✓ Save Rate Approval Entry";
    }
  }
}

function showPaymentFormError(msg) {
  const alertBox = document.getElementById("modal-payment-alert");
  if (alertBox) {
    alertBox.style.display = "block";
    alertBox.style.background = "rgba(244, 63, 94, 0.15)";
    alertBox.style.color = "#fda4af";
    alertBox.style.border = "1px solid rgba(244, 63, 94, 0.35)";
    alertBox.textContent = msg;
  }
}

async function deletePaymentEntryAction(id) {
  if (!window.db.canUserPerformAction("can_delete")) {
    showToast("Permission Denied: You do not have permission to delete records.", "error");
    return;
  }
  const item = window.db.getPaymentSheetById(id);
  if (!item) return;
  if (window.db.isRateApprovalPeriodLocked(item.period)) {
    showToast(`🔒 Payment Sheet "${item.period}" is Locked! Unlock it from Sheet Setup to delete entries.`, "error");
    return;
  }

  if (confirm(`Move Rate Approval entry for Style "${item.style_code}" to Trash?\nYou can restore it anytime from the Trash tab.`)) {
    try {
      window.lastUserActionTime = Date.now();
      const trashed = await window.db.deletePaymentSheet(id);
      renderPaymentSheet();
      renderKPIs();
      renderNavigation();
      pushTrashDeleteHistory(`Delete Payment (${item.style_code})`, trashed, () => window.db.deletePaymentSheet(id));
      showToast(`✓ Entry for Style "${item.style_code}" moved to Trash.`, "info", {
        text: "Undo",
        onClick: async () => {
          if (trashed && trashed.id) {
            await window.db.restoreFromTrash(trashed.id);
            renderAll();
            showToast(`Entry for Style "${item.style_code}" restored!`, "success");
          }
        }
      });
    } catch (err) {
      showToast(err.message, "error");
    }
  }
}

// -------------------------------------------------------------
// DEDUCTION REMARKS FORMATTER
// Preserves existing balance/advance notes (e.g. "1000 pcs pay receive")
// and dynamically appends or updates the deduction text.
// -------------------------------------------------------------
function formatRemarksWithDeduction(currentRemarks, deductionVal) {
  let text = (currentRemarks || "").trim();
  // Strip any existing deduction/kaat phrase while keeping everything else intact
  let baseRemarks = text
    .replace(/\s*[\/,|\-]?\s*\d+\s*(?:pcs)?\s*(?:deduction|kaat)\b/gi, "")
    .trim();
  baseRemarks = baseRemarks.replace(/^[\/,|\-\s]+|[\/,|\-\s]+$/g, "").trim();

  const ded = parseInt(deductionVal, 10) || 0;
  if (ded > 0) {
    if (baseRemarks) {
      return `${baseRemarks} / ${ded} pcs deduction`;
    } else {
      return `${ded} pcs deduction`;
    }
  } else {
    return baseRemarks;
  }
}
window.formatRemarksWithDeduction = formatRemarksWithDeduction;

// -------------------------------------------------------------
// INLINE PAYMENT DEDUCTION (Kaat) CONTROLLER
// Enables fast, direct piece deductions right in the table without opening modals
// -------------------------------------------------------------
window.handlePaymentInlineDeduction = async function (id, value) {
  const deductionVal = Math.max(0, parseInt(value, 10) || 0);
  const item = window.db.getPaymentSheetById(id);
  if (!item) return;
  if (window.db.isRateApprovalPeriodLocked(item.period)) {
    showToast(`🔒 Payment Sheet "${item.period}" is Locked! Unlock it from Sheet Setup first.`, "error");
    renderPaymentSheet();
    return;
  }

  const rawCut = item.cut_qty != null ? item.cut_qty : (item.total_pcs || 0);
  let prevDeduction = Number(item.deduction_pcs != null ? item.deduction_pcs : item.deducted_pcs) || 0;
  if (prevDeduction === 0 && (item.remarks_1 || item.remarks)) {
    const remMatch = (item.remarks_1 || item.remarks || "").match(/(\d+)\s*(?:pcs)?\s*(?:deduction|kaat)/i);
    if (remMatch) {
      prevDeduction = parseInt(remMatch[1], 10) || 0;
    }
  }

  const baseProd = (prevDeduction > 0 && item.base_prod_pcs != null && Number(item.base_prod_pcs) > 0)
    ? Number(item.base_prod_pcs)
    : ((item.prod_pcs_qty != null ? Number(item.prod_pcs_qty) : Number(item.paid_pcs || 0)) + prevDeduction);
  const newProdPcs = Math.max(0, baseProd - deductionVal);

  const currentRemarks = item.remarks_1 || item.remarks || "";
  const newRemarks = formatRemarksWithDeduction(currentRemarks, deductionVal);

  const rate = Number(item.rate_per_pc) || Number(item.rate_total) || 0;
  const newRateTotal = rate > 0 ? Math.round(newProdPcs * rate) : 0;

  const beforeDedPay = JSON.parse(JSON.stringify(item));
  const afterDedFields = {
    deduction_pcs: deductionVal,
    deducted_pcs: deductionVal,
    base_prod_pcs: baseProd,
    prod_pcs_qty: newProdPcs,
    paid_pcs: newProdPcs,
    rate_total: newRateTotal,
    remarks_1: newRemarks,
    remarks: newRemarks
  };
  await window.db.updatePaymentSheet(id, afterDedFields);
  window.undoRedoManager?.record({
    label: `Deduction (${item.style_code})`,
    undo: async () => { await window.db.updatePaymentSheet(id, beforeDedPay); },
    redo: async () => { await window.db.updatePaymentSheet(id, afterDedFields); }
  });

  if (typeof showToast === "function") {
    showToast(`✓ Deduction saved: ${deductionVal} pcs kaat (Net Prod Pcs: ${newProdPcs.toLocaleString()})`, "success");
  }
  renderPaymentSheet();
  if (typeof renderKPIs === "function") renderKPIs();
  if (window._payPendingFocusRow != null) {
    const targetRow = window._payPendingFocusRow;
    window._payPendingFocusRow = null;
    const targetEl = document.querySelector(`.pay-inline-deduction[data-pay-row="${targetRow}"]`);
    if (targetEl) { targetEl.focus(); targetEl.select(); }
  }
};

window.handleModalDeductionInput = function () {
  const cutInp = document.getElementById("payment-total-pcs");
  const dedInp = document.getElementById("payment-deduction-pcs");
  const prodInp = document.getElementById("payment-prod-pcs");
  if (!cutInp || !dedInp || !prodInp) return;

  const cut = parseInt(cutInp.value, 10) || 0;
  const ded = parseInt(dedInp.value, 10) || 0;
  const storedBase = parseInt(prodInp.dataset.baseProd, 10);
  const currentProd = parseInt(prodInp.value, 10);
  const baseQty = (!isNaN(storedBase) && storedBase > 0)
    ? storedBase
    : (!isNaN(currentProd) && currentProd > 0 ? currentProd : cut);
  if (isNaN(storedBase) || storedBase <= 0) {
    prodInp.dataset.baseProd = String(baseQty);
  }
  const net = Math.max(0, baseQty - ded);
  prodInp.value = net;

  const remInp = document.getElementById("payment-remarks-1");
  if (remInp) {
    remInp.value = formatRemarksWithDeduction(remInp.value, ded);
  }
};

function openPaymentReceiptModal(paymentId) {
  if (!window.db.canUserPerformAction("can_edit")) {
    showToast("Permission Denied: You do not have permission to record payments.", "error");
    return;
  }
  const item = window.db.getPaymentSheetById(paymentId);
  if (!item) {
    showToast("Payment record not found.", "error");
    return;
  }

  const form = document.getElementById("form-payment-receipt");
  if (form) form.reset();

  document.getElementById("receipt-payment-id").value = item.id;
  document.getElementById("receipt-summary-style").textContent = item.style_code;
  document.getElementById("receipt-summary-cat").textContent = item.category;
  document.getElementById("receipt-summary-contractor").textContent = item.contractor_name || "Contractor";
  document.getElementById("receipt-summary-total").textContent = `Rs. ${item.total_amount.toLocaleString()}`;
  document.getElementById("receipt-summary-paid").textContent = `Rs. ${item.paid_amount.toLocaleString()}`;
  document.getElementById("receipt-summary-due").textContent = `Rs. ${item.balance_amount.toLocaleString()}`;

  // Default installment amount & pieces = entire remaining balance
  document.getElementById("receipt-amount").value = item.balance_amount > 0 ? item.balance_amount : "";
  document.getElementById("receipt-pcs").value = item.balance_pcs > 0 ? item.balance_pcs : "";
  document.getElementById("receipt-date").value = new Date().toISOString().split("T")[0];

  openModal("modal-payment-receipt");
}

async function savePaymentReceipt() {
  const paymentId = document.getElementById("receipt-payment-id")?.value;
  const amount = parseFloat(document.getElementById("receipt-amount")?.value) || 0;
  const pcs = parseInt(document.getElementById("receipt-pcs")?.value, 10) || 0;
  const date = document.getElementById("receipt-date")?.value;
  const mode = document.getElementById("receipt-mode")?.value || "Cash";
  const receiptNo = (document.getElementById("receipt-no")?.value || "").trim();
  const notes = (document.getElementById("receipt-notes")?.value || "").trim();

  if (!paymentId) return;
  if (amount <= 0) {
    showToast("Received Amount must be greater than 0.", "error");
    return;
  }
  if (!date) {
    showToast("Payment date is required.", "error");
    return;
  }

  const saveBtn = document.getElementById("btn-save-receipt");
  if (saveBtn) {
    saveBtn.disabled = true;
    saveBtn.textContent = "Recording...";
  }

  try {
    const updated = await window.db.recordPaymentReceipt(paymentId, {
      amount,
      pcs,
      date,
      mode,
      receipt_no: receiptNo,
      notes
    });

    closeModal("modal-payment-receipt");
    renderPaymentSheet();
    renderKPIs();
    showToast(`✓ Received Rs. ${amount.toLocaleString()} for Style "${updated.style_code}" recorded!`);
  } catch (err) {
    showToast(`Error: ${err.message}`, "error");
  } finally {
    if (saveBtn) {
      saveBtn.disabled = false;
      saveBtn.textContent = "✓ Add Payment Receipt";
    }
  }
}

function openImageLightbox(id) {
  const item = window.db.getPaymentSheetById(id);
  if (!item || !item.image_data) {
    showToast("No image attached to this payment record.", "info");
    return;
  }

  const imgEl = document.getElementById("lightbox-full-img");
  if (imgEl) imgEl.src = item.image_data;

  const styleBadge = document.getElementById("lightbox-style-badge");
  if (styleBadge) styleBadge.textContent = item.style_code;

  const catText = document.getElementById("lightbox-category-text");
  if (catText) catText.textContent = `${item.category} | Contractor: ${item.contractor_name || '-'}`;

  const channelBadge = document.getElementById("lightbox-channel-badge");
  if (channelBadge) {
    if (item.payment_channel === "dorie") {
      channelBadge.innerHTML = `<span class="channel-badge dorie" style="font-size: 0.7rem;">🧵 Dorie Claim</span>`;
    } else if (item.payment_channel === "floor_transfer") {
      channelBadge.innerHTML = `<span class="channel-badge floor" style="font-size: 0.7rem;">🏢 Floor: ${escapeHtml(item.floor_name || 'Other')} (Ch #${escapeHtml(item.floor_challan_no || '-')})</span>`;
    } else {
      channelBadge.innerHTML = `<span class="channel-badge stock" style="font-size: 0.7rem;">📦 Direct Stock</span>`;
    }
  }

  const detailsBar = document.getElementById("lightbox-details-bar");
  if (detailsBar) {
    detailsBar.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.75rem;">
        <div>
          <div style="font-size: 0.75rem; color: var(--text-muted);">Total Order & Rate:</div>
          <div style="font-weight: 800; font-family: var(--font-mono); color: #38bdf8;">
            ${item.total_pcs.toLocaleString()} pcs @ Rs. ${item.rate_per_pc} = Rs. ${item.total_amount.toLocaleString()}
          </div>
        </div>
        <div>
          <div style="font-size: 0.75rem; color: var(--text-muted);">Paid Amount:</div>
          <div style="font-weight: 800; font-family: var(--font-mono); color: #10b981;">
            Rs. ${item.paid_amount.toLocaleString()} (${item.paid_pcs.toLocaleString()} pcs)
          </div>
        </div>
        <div>
          <div style="font-size: 0.75rem; color: var(--text-muted);">Remaining Balance:</div>
          <div style="font-weight: 800; font-family: var(--font-mono); color: ${item.balance_amount > 0 ? '#f43f5e' : '#10b981'};">
            Rs. ${item.balance_amount.toLocaleString()} (${item.balance_pcs.toLocaleString()} pcs)
          </div>
        </div>
        <div>
          <div style="font-size: 0.75rem; color: var(--text-muted);">Cutoff Deduction:</div>
          <div style="font-weight: 800; font-family: var(--font-mono); color: #fda4af;">
            ${item.deducted_pcs > 0 ? `${item.deducted_pcs.toLocaleString()} pcs (Rs. ${item.deduction_loss_amount.toLocaleString()})` : "0 (Full)"}
          </div>
        </div>
      </div>
    `;
  }

  openModal("modal-image-preview");
}

function printPaymentSheet() {
  openPrintStudio("payment");
}

function exportPaymentSheetToCSV() {
  const list = window.db.getPaymentSheets().slice().sort((a, b) =>
    ((parseInt(a.sr_no, 10) || parseInt(a.id, 10) || 0) - (parseInt(b.sr_no, 10) || parseInt(b.id, 10) || 0)) ||
    ((parseInt(a.id, 10) || 0) - (parseInt(b.id, 10) || 0))
  );
  if (list.length === 0) {
    showToast("No payment sheet records to export", "info");
    return;
  }

  const headers = [
    "SR", "STYLE CODE", "CATEGORY", "SHIP", "CONTRACTOR",
    "CUT QTY", "PROD PCS QTY", "CARIGAR RATE", "COMMISSION", "TOTAL RATE", "RATE PER PC",
    "BALANCE FROM STOCK", "BALANCE FROM H-EMB", "TOTAL BALANCE", "TIME PERIOD",
    "PAYMENT CHANNEL", "FLOOR NAME", "FLOOR CHALLAN NO", "FLOOR RECEIVED BY",
    "CUTOFF DATE", "SUBMISSION DATE", "TOTAL AMOUNT", "DELIVERED IN TIME PCS", "DEDUCTED PCS",
    "DEDUCTION LOSS AMOUNT", "PAID PCS", "PAID AMOUNT",
    "BALANCE PCS", "BALANCE AMOUNT", "STATUS", "REMARKS"
  ];

  const rows = list.map((item, idx) => [
    item.sr_no || (idx + 1),
    `"${item.style_code}"`,
    `"${item.category || ''}"`,
    `"${item.ship || ''}"`,
    `"${item.contractor_name || ''}"`,
    item.total_pcs || 0,
    item.prod_pcs_qty != null ? item.prod_pcs_qty : (item.paid_pcs || 0),
    item.carigar_rate || 0,
    item.commission || 0,
    item.rate_total || 0,
    item.rate_per_pc || 0,
    item.balance_from_stock || 0,
    item.balance_from_hemb || 0,
    item.total_balance || 0,
    `"${item.period || ''}"`,
    `"${item.payment_channel || ''}"`,
    `"${item.floor_name || ''}"`,
    `"${item.floor_challan_no || ''}"`,
    `"${item.floor_received_by || ''}"`,
    `"${item.cutoff_date || ''}"`,
    `"${item.submission_date || ''}"`,
    item.total_amount || 0,
    item.delivered_in_time_pcs || 0,
    item.deducted_pcs || 0,
    item.deduction_loss_amount || 0,
    item.paid_pcs || 0,
    item.paid_amount || 0,
    item.balance_pcs || 0,
    item.balance_amount || 0,
    `"${item.status || ''}"`,
    `"${(item.remarks || '').replace(/"/g, '""')}"`
  ]);

  downloadCSV(`Payment_Sheet_Report_${new Date().toISOString().split("T")[0]}.csv`, [headers, ...rows]);
}

function formatDateDisplay(dateStr) {
  if (!dateStr) return "-";
  try {
    const parts = dateStr.split("-");
    if (parts.length === 3) {
      const year = parts[0];
      const month = parts[1];
      const day = parts[2];
      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      const mIdx = parseInt(month, 10) - 1;
      if (mIdx >= 0 && mIdx < 12) {
        return `${day}-${monthNames[mIdx]}-${year}`;
      }
    }
    return dateStr;
  } catch (e) {
    return dateStr;
  }
}

// ====================================================================
// WORK DISTRIBUTION MODULE (Exact to User's Bi-Monthly Cycle Sheet)
// 6 Base Contractors: IMTIAZ, ASIM, ASIF, NAVEED, TOUSEEF, SHOAIB & Joint
// Auto-links contractor across Master Inventory, Receiving, Dispatch, Daily & Payment
// ====================================================================

let activeDistContractorFilter = "";

function initWorkDistributionView() {
  // 1. Period dropdown change
  const periodSelect = document.getElementById("select-distribution-period");
  if (periodSelect) {
    periodSelect.addEventListener("change", () => {
      if (periodSelect.value) {
        localStorage.setItem("craftflow_active_dist_period", periodSelect.value);
      }
      renderWorkDistribution();
    });
  }

  // 2. Type Period Toggle button (Switch between dropdown and custom typed period)
  const togglePeriodBtn = document.getElementById("btn-toggle-dist-period-input");
  if (togglePeriodBtn) {
    togglePeriodBtn.addEventListener("click", () => {
      const sel = document.getElementById("select-distribution-period");
      const inp = document.getElementById("input-distribution-period");
      if (inp.style.display === "none") {
        inp.style.display = "inline-block";
        sel.style.display = "none";
        inp.value = sel.value === "all" ? "" : sel.value;
        togglePeriodBtn.textContent = "📋 Dropdown";
        inp.focus();
      } else {
        inp.style.display = "none";
        sel.style.display = "inline-block";
        togglePeriodBtn.textContent = "✏️ Type Period";
        if (inp.value.trim()) {
          sel.value = inp.value.trim();
        }
      }
      renderWorkDistribution();
    });
  }

  const debouncedRenderWorkDist = debounce(() => renderWorkDistribution(), 120);

  const periodInput = document.getElementById("input-distribution-period");
  if (periodInput) {
    periodInput.addEventListener("input", debouncedRenderWorkDist);
    periodInput.addEventListener("change", () => renderWorkDistribution());
  }

  // 3. New distribution entry button
  const newEntryBtn = document.getElementById("btn-open-dist-entry-modal");
  if (newEntryBtn) {
    newEntryBtn.addEventListener("click", () => {
      openDistributionEntryModal(null);
    });
  }

  // 4. Sheet Setup button (Manage bi-monthly distribution periods)
  const setupToolbarBtn = document.getElementById("btn-open-dist-setup-toolbar");
  if (setupToolbarBtn) {
    setupToolbarBtn.addEventListener("click", () => {
      openDistPeriodSetupModal(false);
    });
  }

  // 5. Print & Export buttons
  const printBtn = document.getElementById("btn-print-dist-sheet");
  if (printBtn) {
    printBtn.addEventListener("click", printDistributionSheet);
  }

  const exportBtn = document.getElementById("btn-export-dist-csv");
  if (exportBtn) {
    exportBtn.addEventListener("click", exportDistributionCsv);
  }

  // 5. Search and filter listeners
  const searchInput = document.getElementById("search-dist-input");
  if (searchInput) {
    searchInput.addEventListener("input", debouncedRenderWorkDist);
  }

  const contFilter = document.getElementById("filter-dist-contractor");
  if (contFilter) {
    contFilter.addEventListener("change", () => {
      activeDistContractorFilter = contFilter.value;
      renderWorkDistribution();
    });
  }

  const floorFilter = document.getElementById("filter-dist-floor");
  if (floorFilter) {
    floorFilter.addEventListener("change", () => renderWorkDistribution());
  }

  const itemFilter = document.getElementById("filter-dist-item");
  if (itemFilter) {
    itemFilter.addEventListener("change", () => renderWorkDistribution());
  }

  const clearFiltersBtn = document.getElementById("btn-clear-dist-filters");
  if (clearFiltersBtn) {
    clearFiltersBtn.addEventListener("click", () => {
      if (searchInput) searchInput.value = "";
      if (contFilter) contFilter.value = "";
      if (floorFilter) floorFilter.value = "";
      if (itemFilter) itemFilter.value = "";
      activeDistContractorFilter = "";
      renderWorkDistribution();
      showToast("Distribution filters reset", "info");
    });
  }

  // 6. Distribution Entry Form calculations & listeners
  const pcsInput = document.getElementById("dist-entry-pcs-qty");
  const rateInput = document.getElementById("dist-entry-rate");
  if (pcsInput) pcsInput.addEventListener("input", calculateDistEntryTotal);
  if (rateInput) rateInput.addEventListener("input", calculateDistEntryTotal);

  const styleInput = document.getElementById("dist-entry-style-code");
  if (styleInput) {
    styleInput.addEventListener("input", handleDistStyleAutoFetch);
    styleInput.addEventListener("change", handleDistStyleAutoFetch);
  }

  attachUppercaseInputHandler("dist-entry-style-code");
  attachProperCaseInputHandler("dist-entry-contractor");

  const distEntryForm = document.getElementById("form-distribution-entry");
  if (distEntryForm) {
    distEntryForm.addEventListener("submit", (e) => saveDistributionEntryAction(e, true));
  }

  const distSaveCloseBtn = document.getElementById("btn-save-dist-close");
  if (distSaveCloseBtn) {
    distSaveCloseBtn.addEventListener("click", (e) => saveDistributionEntryAction(e, false));
  }

  // Exact Tab Key Navigation Loop:
  // Remarks -> Tab -> Save & Add Next -> Tab -> Save & Close -> Tab -> Close -> Tab -> Style Code
  const distRemarksInput = document.getElementById("dist-entry-remarks");
  const distSaveBtn = document.getElementById("btn-save-dist-entry");
  const distCancelBtn = document.getElementById("btn-cancel-dist-entry");
  const distStyleCodeInput = document.getElementById("dist-entry-style-code");

  if (distRemarksInput) {
    distRemarksInput.addEventListener("keydown", (e) => {
      if (e.key === "Tab" && !e.shiftKey) {
        e.preventDefault();
        distSaveBtn?.focus();
      }
    });
  }

  if (distSaveBtn) {
    distSaveBtn.addEventListener("keydown", (e) => {
      if (e.key === "Tab") {
        e.preventDefault();
        if (!e.shiftKey) {
          if (distSaveCloseBtn && distSaveCloseBtn.style.display !== "none") {
            distSaveCloseBtn.focus();
          } else {
            distCancelBtn?.focus();
          }
        } else {
          distRemarksInput?.focus();
        }
      }
    });
  }

  if (distSaveCloseBtn) {
    distSaveCloseBtn.addEventListener("keydown", (e) => {
      if (e.key === "Tab") {
        e.preventDefault();
        if (!e.shiftKey) distCancelBtn?.focus();
        else distSaveBtn?.focus();
      }
    });
  }

  if (distCancelBtn) {
    distCancelBtn.addEventListener("keydown", (e) => {
      if (e.key === "Tab") {
        if (!e.shiftKey) {
          e.preventDefault();
          distStyleCodeInput?.focus();
          distStyleCodeInput?.select();
        } else {
          e.preventDefault();
          if (distSaveCloseBtn && distSaveCloseBtn.style.display !== "none") {
            distSaveCloseBtn.focus();
          } else {
            distSaveBtn?.focus();
          }
        }
      }
    });
  }

  if (distStyleCodeInput) {
    distStyleCodeInput.addEventListener("keydown", (e) => {
      if (e.key === "Tab" && e.shiftKey) {
        e.preventDefault();
        distCancelBtn?.focus();
      }
    });
  }

  // 7. Period Setup Form listeners
  const distPeriodForm = document.getElementById("form-dist-period-setup");
  if (distPeriodForm) {
    distPeriodForm.addEventListener("submit", saveDistPeriodAction);
  }

  const startDateInp = document.getElementById("dist-setup-start-date");
  const endDateInp = document.getElementById("dist-setup-end-date");
  const nameInp = document.getElementById("dist-setup-name");

  function autoGeneratePeriodName() {
    const editingId = (document.getElementById("dist-setup-id")?.value || "").trim();
    if (editingId) return; // Never overwrite custom sheet name while editing an existing sheet
    if (startDateInp && startDateInp.value && nameInp) {
      nameInp.value = formatDistDate(startDateInp.value);
    }
    if (endDateInp && startDateInp) {
      endDateInp.value = startDateInp.value;
    }
  }

  if (startDateInp) {
    startDateInp.addEventListener("change", autoGeneratePeriodName);
    startDateInp.addEventListener("input", autoGeneratePeriodName);
  }
  if (endDateInp) endDateInp.addEventListener("change", autoGeneratePeriodName);
}

function normalizePeriodDate(val) {
  if (!val) return "";
  let s = String(val).trim();
  if (/\s+to\s+/i.test(s)) {
    s = s.split(/\s+to\s+/i)[0].trim();
  }
  return s;
}

function formatDistDate(val) {
  if (!val) return "-";
  let s = normalizePeriodDate(val);
  const isoMatch = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const mIdx = parseInt(isoMatch[2], 10) - 1;
    return `${isoMatch[3]}-${months[mIdx] || isoMatch[2]}-${isoMatch[1]}`;
  }
  return s;
}

function toIsoDate(val) {
  if (!val) return new Date().toISOString().split("T")[0];
  let s = normalizePeriodDate(val);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const mMatch = s.match(/^(\d{1,2})[-/]([A-Za-z]{3})[-/](\d{4})/);
  if (mMatch) {
    const months = { jan: "01", feb: "02", mar: "03", apr: "04", may: "05", jun: "06", jul: "07", aug: "08", sep: "09", oct: "10", nov: "11", dec: "12" };
    const m = months[mMatch[2].toLowerCase()] || "01";
    const d = mMatch[1].padStart(2, "0");
    return `${mMatch[3]}-${m}-${d}`;
  }
  return new Date().toISOString().split("T")[0];
}

function getActiveDistributionPeriod() {
  const periodInput = document.getElementById("input-distribution-period");
  if (periodInput && periodInput.style.display !== "none" && periodInput.value.trim()) {
    return normalizePeriodDate(periodInput.value.trim());
  }
  const select = document.getElementById("select-distribution-period");
  if (select && select.value) return normalizePeriodDate(select.value.trim());
  const savedActive = localStorage.getItem("craftflow_active_dist_period");
  if (savedActive && savedActive.trim()) return normalizePeriodDate(savedActive.trim());
  return "all";
}

function isDateLikeSheetName(val) {
  const s = String(val || "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(s) || /^\d{1,2}[-/][A-Za-z]{3}[-/]\d{4}$/.test(s);
}

function populateDistributionPeriods() {
  const select = document.getElementById("select-distribution-period");
  const dataList = document.getElementById("datalist-distribution-periods");
  if (!select) return;

  const distList = (window.db && typeof window.db.getWorkDistribution === "function")
    ? window.db.getWorkDistribution()
    : [];
  const periods = (window.db && typeof window.db.getDistributionPeriods === "function")
    ? window.db.getDistributionPeriods()
    : [];

  const activePeriod = getActiveDistributionPeriod();
  const periodMap = new Map(); // lowercase key -> { name, status, start_date }

  distList.forEach(w => {
    const raw = w.period || w.dist_date || "";
    const clean = normalizePeriodDate(raw);
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!periodMap.has(key)) {
      periodMap.set(key, {
        name: clean,
        status: "Active",
        start_date: w.dist_date || clean
      });
    }
  });

  periods.forEach(p => {
    const raw = p.period_name || p.name || "";
    const clean = normalizePeriodDate(raw);
    if (!clean) return;
    const key = clean.toLowerCase();
    periodMap.set(key, {
      name: clean,
      status: p.status || "Active",
      start_date: p.start_date || ""
    });
  });

  const periodList = Array.from(periodMap.values()).sort((a, b) => {
    const tA = parseAnyDateToTimestamp(a.start_date || a.name) || 0;
    const tB = parseAnyDateToTimestamp(b.start_date || b.name) || 0;
    if (tA !== tB) return tB - tA;
    return (b.name || "").localeCompare(a.name || "");
  });

  const optionsHtml = periodList.map(p => {
    const st = String(p.status || "Active").toLowerCase();
    const isLocked = st === "locked" || st === "closed";
    const prefix = isLocked ? "🔒 " : (isDateLikeSheetName(p.name) ? "📅 " : "🏷️ ");
    return `<option value="${escapeHtml(p.name)}">${prefix}${escapeHtml(p.name)}${isLocked ? " (Locked)" : ""}</option>`;
  }).join("") + `<option value="all">⚡ All Distribution Dates</option>`;

  select.innerHTML = optionsHtml;

  if (dataList) {
    dataList.innerHTML = periodList.map(p => `<option value="${escapeHtml(p.name)}">`).join("");
  }

  if (activePeriod === "all") {
    select.value = "all";
  } else {
    const matched = periodList.find(p => p.name.toLowerCase() === activePeriod.toLowerCase());
    if (matched) {
      select.value = matched.name;
    } else if (periodList.length > 0) {
      select.value = periodList[0].name;
      localStorage.setItem("craftflow_active_dist_period", periodList[0].name);
    } else {
      select.value = "all";
    }
  }
}

function filterDistByContractorChip(name) {
  const contFilter = document.getElementById("filter-dist-contractor");
  const nextVal = (activeDistContractorFilter && activeDistContractorFilter.toLowerCase() === String(name || "").toLowerCase())
    ? ""
    : String(name || "");
  activeDistContractorFilter = nextVal;
  if (contFilter) contFilter.value = nextVal;
  renderWorkDistribution();
}
window.filterDistByContractorChip = filterDistByContractorChip;

function renderDistributionContractorChips(periodEntries = []) {
  const container = document.getElementById("dist-contractor-chips");
  if (!container) return;

  const counts = new Map();
  periodEntries.forEach(e => {
    const name = (e.contractor_name || "UNASSIGNED").trim().toUpperCase();
    const qty = parseInt(e.pcs_qty, 10) || 0;
    counts.set(name, (counts.get(name) || 0) + qty);
  });

  container.innerHTML = Array.from(counts.entries()).map(([name, qty]) => {
    const isAct = activeDistContractorFilter && activeDistContractorFilter.toLowerCase() === name.toLowerCase();
    return `
      <button type="button" class="contractor-chip ${isAct ? "active" : ""}" onclick="filterDistByContractorChip('${escapeHtml(name).replace(/'/g, "\\'")}')">
        <span class="chip-name">${escapeHtml(name)}</span>
        <span class="chip-val">${qty.toLocaleString()}</span>
      </button>
    `;
  }).join("");
}

function renderWorkDistribution() {
  const tbody = document.getElementById("work-distribution-tbody");
  const tfoot = document.getElementById("work-distribution-tfoot");
  if (!tbody) return;

  const canEdit = window.db.canUserPerformAction("can_edit");
  const canDelete = window.db.canUserPerformAction("can_delete");
  const canCreate = window.db.canUserPerformAction("can_create");

  const activePeriod = getActiveDistributionPeriod();
  const isDistLocked = window.db.isDistributionPeriodLocked ? window.db.isDistributionPeriodLocked(activePeriod) : false;
  const distLockBadge = document.getElementById("dist-period-lock-badge");
  if (distLockBadge) {
    distLockBadge.style.display = isDistLocked ? "inline-flex" : "none";
  }

  const allEntries = (window.db && typeof window.db.getWorkDistribution === "function")
    ? window.db.getWorkDistribution()
    : [];

  // Filter entries strictly by sheet `period` when set (so custom text sheets filter accurately without mixing dated rows)
  const periodEntries = (activePeriod && activePeriod !== "all")
    ? allEntries.filter(e => {
      const actRaw = activePeriod.trim().toLowerCase();
      const actFormatted = formatDistDate(activePeriod).toLowerCase();
      const rawPeriod = normalizePeriodDate(e.period || "").toLowerCase();
      if (rawPeriod) {
        return rawPeriod === actRaw || formatDistDate(e.period).toLowerCase() === actFormatted;
      }
      const rawDistDate = normalizePeriodDate(e.dist_date || e.date || "").toLowerCase();
      return rawDistDate === actRaw || formatDistDate(rawDistDate).toLowerCase() === actFormatted;
    })
    : allEntries;

  // 1. Compute KPIs for the active period
  let periodPcs = 0;
  let periodAmount = 0;

  periodEntries.forEach(e => {
    const qty = parseInt(e.pcs_qty, 10) || 0;
    const rate = parseFloat(e.rate) || 0;
    const tot = (e.total_amount != null && !isNaN(Number(e.total_amount))) ? Number(e.total_amount) : (qty * rate);

    periodPcs += qty;
    periodAmount += tot;
  });

  const avgRate = periodPcs > 0 ? Math.round(periodAmount / periodPcs) : 0;

  // Update Top KPI Cards
  const elTotalPcs = document.getElementById("kpi-dist-total-pcs");
  if (elTotalPcs) elTotalPcs.textContent = periodPcs.toLocaleString();

  const elTotalAmount = document.getElementById("kpi-dist-total-amount");
  if (elTotalAmount) elTotalAmount.textContent = `Rs. ${Math.round(periodAmount).toLocaleString()}`;

  const elTotalStyles = document.getElementById("kpi-dist-total-styles");
  if (elTotalStyles) elTotalStyles.textContent = periodEntries.length.toLocaleString();

  const elAvgRate = document.getElementById("kpi-dist-avg-rate");
  if (elAvgRate) elAvgRate.textContent = `Rs. ${avgRate.toLocaleString()}`;

  // Update Nav Badge (Desktop & Mobile Drawer)
  const distBadge = document.getElementById("badge-dist-count");
  if (distBadge) distBadge.textContent = allEntries.length.toString();
  const distBadgeMob = document.getElementById("badge-dist-count-mobile");
  if (distBadgeMob) distBadgeMob.textContent = allEntries.length.toString();

  // 2. Render 6 Base Contractors Breakdown Bar
  renderDistributionContractorChips(periodEntries);

  // 3. Apply Search & Table Filters
  const query = (document.getElementById("search-dist-input")?.value || "").trim();
  const contFilterVal = (document.getElementById("filter-dist-contractor")?.value || activeDistContractorFilter || "").toLowerCase().trim();
  const floorFilterVal = (document.getElementById("filter-dist-floor")?.value || "").toLowerCase().trim();
  const itemFilterVal = (document.getElementById("filter-dist-item")?.value || "").toLowerCase().trim();
  updateMultiStyleButtonBadges();

  // If query is present, search across ALL entries across all time periods!
  // If query is empty, filter within periodEntries (the active selected period).
  const sourceEntries = query ? allEntries : periodEntries;

  const filtered = sourceEntries.filter(item => {
    // Search query (supports comma/newline multi-style filtering)
    const qMatch = matchesMultiStyleSearch(query, [
      item.style_code,
      item.contractor_name,
      item.item,
      item.floor,
      item.period,
      item.dist_date,
      item.remarks
    ]);

    // Contractor filter
    let cMatch = true;
    if (contFilterVal) {
      if (contFilterVal === "joint") {
        cMatch = (item.contractor_name || "").includes("/");
      } else {
        cMatch = (item.contractor_name || "").toLowerCase().includes(contFilterVal);
      }
    }

    // Floor filter
    const fMatch = !floorFilterVal || (item.floor || "").toLowerCase() === floorFilterVal;

    // Item filter
    const iMatch = !itemFilterVal || (item.item || "").toLowerCase() === itemFilterVal;

    return qMatch && cMatch && fMatch && iMatch;
  });

  // 4. Render Table Rows
  const totalFilteredCount = filtered.length;
  const isSearchActive = Boolean(query);
  const displayList = filtered;

  const workDistBadge = document.getElementById("work-dist-records-badge");
  if (workDistBadge) {
    if (isSearchActive) {
      workDistBadge.textContent = `Search results: ${totalFilteredCount} records`;
    } else {
      workDistBadge.textContent = `Showing all ${totalFilteredCount} records`;
    }
  }

  if (filtered.length === 0) {
    const isFiltered = !!(query || contFilterVal || floorFilterVal || itemFilterVal);
    tbody.innerHTML = `
      <tr>
        <td colspan="10" style="text-align: center; vertical-align: middle; padding: 3rem 1.5rem; color: var(--text-muted);">
          <div style="font-size: 2.2rem; margin-bottom: 0.5rem;">📦</div>
          <div style="font-weight: 700; font-size: 1.05rem; margin-bottom: 0.35rem; color: var(--text-main);">
            ${isSearchActive ? `No distribution records match "${escapeHtml(query)}" across all time periods.` : (isFiltered ? "No styles match your filter criteria" : `Distribution sheet for "${escapeHtml(activePeriod)}" is empty.`)}
          </div>
          <p style="font-size: 0.85rem; margin-bottom: 1rem; color: var(--text-muted); max-width: 480px; margin-left: auto; margin-right: auto;">
            ${isSearchActive ? "Try clearing or changing your search style code or filters above." : (isFiltered ? "Try resetting your search query or filters above." : "Distribute styles to contractors for this bi-monthly cycle. Styles added here auto-link to Master Inventory, Receiving, Dispatch, Daily & Payment sheets!")}
          </p>
          <div style="display: flex; gap: 0.6rem; justify-content: center; align-items: center; flex-wrap: wrap;">
            ${isSearchActive ? `
              <button type="button" class="btn btn-secondary btn-sm" onclick="document.getElementById('search-dist-input').value=''; renderWorkDistribution();">
                ✕ Clear Search
              </button>
            ` : (!isFiltered && canCreate ? `
              <button type="button" class="btn btn-primary btn-sm" onclick="openDistributionEntryModal(null)">
                + New Distribution Entry
              </button>
            ` : "")}
          </div>
        </td>
      </tr>
    `;
    if (tfoot) tfoot.innerHTML = "";
    return;
  }

  let tablePcs = 0;
  let tableAmount = 0;

  tbody.innerHTML = displayList.map((item, idx) => {
    const srNo = item.sr_no || (idx + 1);
    const styleCode = item.style_code || "";
    const contName = item.contractor_name || "";
    const qty = parseInt(item.pcs_qty, 10) || 0;
    const rate = parseFloat(item.rate) || 0;
    const total = (item.total_amount != null && !isNaN(Number(item.total_amount))) ? Number(item.total_amount) : (qty * rate);
    const itemType = item.item || "SHIRT";
    const floor = item.floor || "";

    tablePcs += qty;
    tableAmount += total;

    return `
      <tr>
        <td style="text-align: center; vertical-align: middle; font-family: var(--font-mono); font-size: 0.825rem; color: var(--text-muted); font-weight: 600;">${srNo}</td>
        <td style="text-align: left; vertical-align: middle; cursor: pointer;" onclick="runSmartStyleAudit('${escapeHtml(styleCode)}', '${escapeHtml(itemType)}', true)" title="Click to view style audit across system">
          <span class="style-code-badge" style="font-weight: 800; font-size: 0.875rem;">${escapeHtml(styleCode)}</span>
        </td>
        <td style="text-align: center; vertical-align: middle;">
          <span class="badge-tag inline" style="font-weight: 600; font-size: 0.75rem;">${escapeHtml(itemType)}</span>
        </td>
        <td style="text-align: left; vertical-align: middle;">
          <span class="contractor-tag" style="font-weight: 700; font-size: 0.85rem;">
            <span class="avatar-dot"></span>
            ${escapeHtml(contName)}
          </span>
        </td>
        <td style="text-align: right; vertical-align: middle; font-family: var(--font-mono); font-weight: 800; font-size: 0.9rem; color: var(--text-main);">${qty.toLocaleString()}</td>
        <td style="text-align: right; vertical-align: middle; font-family: var(--font-mono); font-weight: 600; font-size: 0.85rem; color: var(--text-muted);">${rate > 0 ? rate.toLocaleString() : '-'}</td>
        <td style="text-align: center; vertical-align: middle; font-weight: 700; font-family: var(--font-mono); color: #38bdf8;">${escapeHtml(floor || '-')}</td>
        <td class="col-total" style="text-align: right; vertical-align: middle; font-family: var(--font-mono); font-weight: 800; font-size: 0.875rem; color: #10b981; width: 110px; max-width: 125px; white-space: nowrap;">${total > 0 ? Math.round(total).toLocaleString() : '-'}</td>
        <td style="text-align: center; vertical-align: middle; white-space: nowrap;">
          <span class="badge-tag inline" style="font-size: 0.75rem; font-weight: 700; background: rgba(14, 165, 233, 0.12); color: #0284c7; border: 1px solid rgba(14, 165, 233, 0.3);" title="Date: ${escapeHtml(formatDistDate(item.dist_date || item.date || item.created_at))}">
            ${isDateLikeSheetName(item.period || item.dist_date) ? '📅 ' + escapeHtml(formatDistDate(item.period || item.dist_date || item.date || item.created_at)) : '🏷️ ' + escapeHtml(item.period || formatDistDate(item.dist_date || item.date || item.created_at))}
          </span>
        </td>
        <td style="text-align: center; vertical-align: middle; white-space: nowrap;">
          ${canEdit ? `<button class="btn btn-secondary btn-sm" style="color: var(--primary); padding: 3px 8px; margin-right: 4px; font-size: 0.75rem;" onclick="openDistributionEntryModal(${item.id})" title="Edit distribution row">✏️ Edit</button>` : ''}
          ${canDelete ? `<button class="btn btn-secondary btn-sm" style="color: var(--accent-rose); padding: 3px 7px; font-size: 0.75rem;" onclick="deleteDistributionEntryAction(${item.id})" title="Delete row">✕</button>` : ''}
          ${!canEdit && !canDelete ? `<span style="color: var(--text-faint); font-size: 0.75rem;">—</span>` : ''}
        </td>
      </tr>
    `;
  }).join("");

  // 5. Render Table Footer with Totals
  const tableAvgRate = tablePcs > 0 ? Math.round(tableAmount / tablePcs) : 0;
  if (tfoot) {
    tfoot.innerHTML = `
      <tr style="background: rgba(16, 185, 129, 0.08); font-weight: 800; border-top: 2px solid rgba(16, 185, 129, 0.4);">
        <td colspan="4" style="text-align: right; text-transform: uppercase; letter-spacing: 0.05em; font-size: 0.85rem; padding: 0.85rem 1rem;">
          Total Distributed (${totalFilteredCount} Styles):
        </td>
        <td style="text-align: right; font-family: var(--font-mono); font-size: 0.95rem; font-weight: 900; color: #10b981;">${tablePcs.toLocaleString()}</td>
        <td style="text-align: right; font-family: var(--font-mono); font-size: 0.85rem; color: var(--text-muted);">Avg ${tableAvgRate > 0 ? tableAvgRate.toLocaleString() : '-'}</td>
        <td></td>
        <td class="col-total" style="text-align: right; font-family: var(--font-mono); font-size: 0.95rem; font-weight: 900; color: #10b981; width: 110px; max-width: 125px; white-space: nowrap;">Rs. ${Math.round(tableAmount).toLocaleString()}</td>
        <td style="text-align: center; vertical-align: middle; font-size: 0.75rem; font-weight: 700; color: #10b981;">
          ${query ? '🌐 All Periods' : escapeHtml(activePeriod)}
        </td>
        <td></td>
      </tr>
    `;
  }
}

function calculateDistEntryTotal() {
  const pcs = parseFloat(document.getElementById("dist-entry-pcs-qty")?.value) || 0;
  const rate = parseFloat(document.getElementById("dist-entry-rate")?.value) || 0;
  const totalEl = document.getElementById("dist-entry-total");
  if (totalEl) {
    totalEl.value = `Rs. ${Math.round(pcs * rate).toLocaleString()}`;
  }
}

function handleDistStyleAutoFetch() {
  const styleCode = (document.getElementById("dist-entry-style-code")?.value || "").trim().toUpperCase();
  const itemCat = (document.getElementById("dist-entry-item")?.value || "SHIRT").trim();
  const idVal = (document.getElementById("dist-entry-id")?.value || "").trim();
  if (!styleCode || idVal) return;

  const contInp = document.getElementById("dist-entry-contractor");
  const pcsInp = document.getElementById("dist-entry-pcs-qty");
  const rateInp = document.getElementById("dist-entry-rate");
  const floorInp = document.getElementById("dist-entry-floor");

  const master = window.db.findMasterByStyleAndCategory ? window.db.findMasterByStyleAndCategory(styleCode, itemCat) : null;
  const distInfo = window.db.getContractorForStyle ? window.db.getContractorForStyle(styleCode, itemCat) : null;

  if (contInp && !contInp.value.trim() && distInfo && distInfo.contractor_name) {
    contInp.value = toProperCase(distInfo.contractor_name);
  }
  if (pcsInp && (!pcsInp.value || Number(pcsInp.value) === 0)) {
    const qty = (master && master.cut_qty) ? master.cut_qty : (distInfo ? distInfo.pcs_qty : 0);
    if (qty > 0) pcsInp.value = qty;
  }
  if (rateInp && (!rateInp.value || Number(rateInp.value) === 0) && distInfo && distInfo.rate > 0) {
    rateInp.value = distInfo.rate;
  }
  if (floorInp && !floorInp.value.trim() && distInfo && distInfo.floor) {
    floorInp.value = distInfo.floor;
  }
  calculateDistEntryTotal();
}

function openDistributionEntryModal(id = null) {
  const permAction = id ? "can_edit" : "can_create";
  if (!window.db.canUserPerformAction(permAction)) {
    showToast(`Permission Denied: You do not have permission to ${id ? "edit" : "create"} distribution entries.`, "error");
    return;
  }

  const activePeriod = getActiveDistributionPeriod();
  const existing = id ? window.db.getWorkDistribution().find(w => Number(w.id) === Number(id)) : null;
  const targetSheet = existing ? normalizePeriodDate(existing.period || existing.dist_date || activePeriod) : activePeriod;

  if (targetSheet && targetSheet !== "all" && window.db.isDistributionPeriodLocked && window.db.isDistributionPeriodLocked(targetSheet)) {
    showToast(`🔒 Distribution Sheet "${targetSheet}" is Locked! Unlock it from Sheet Setup to make changes.`, "error");
    return;
  }

  populateDropdowns();

  const idInp = document.getElementById("dist-entry-id");
  const dateInp = document.getElementById("dist-entry-date");
  const periodInp = document.getElementById("dist-entry-period");
  const sheetLabel = document.getElementById("dist-entry-sheet-label");
  const srInp = document.getElementById("dist-entry-sr");
  const styleInp = document.getElementById("dist-entry-style-code");
  const contInp = document.getElementById("dist-entry-contractor");
  const pcsInp = document.getElementById("dist-entry-pcs-qty");
  const rateInp = document.getElementById("dist-entry-rate");
  const itemSel = document.getElementById("dist-entry-item");
  const floorInp = document.getElementById("dist-entry-floor");
  const remarksInp = document.getElementById("dist-entry-remarks");
  const titleEl = document.getElementById("dist-entry-modal-title");
  const saveBtn = document.getElementById("btn-save-dist-entry");
  const saveCloseBtn = document.getElementById("btn-save-dist-close");
  const cancelBtn = document.getElementById("btn-cancel-dist-entry");
  const savedBadge = document.getElementById("dist-modal-saved-badge");

  window._distModalSavedCount = 0;
  if (savedBadge) {
    savedBadge.style.display = "none";
    savedBadge.textContent = "";
  }
  if (cancelBtn) cancelBtn.textContent = "Cancel";

  const todayIso = new Date().toISOString().split("T")[0];

  if (existing) {
    if (titleEl) titleEl.textContent = `✏️ Edit Work Distribution (#${existing.sr_no || existing.id})`;
    if (idInp) idInp.value = existing.id;
    const rawPeriod = normalizePeriodDate(existing.period || existing.dist_date || "");
    if (dateInp) dateInp.value = toIsoDate(existing.dist_date || rawPeriod || todayIso);
    if (periodInp) periodInp.value = rawPeriod;
    if (sheetLabel) {
      if (rawPeriod && !isDateLikeSheetName(rawPeriod)) {
        sheetLabel.style.display = "block";
        sheetLabel.textContent = `🏷️ Sheet: ${rawPeriod}`;
      } else {
        sheetLabel.style.display = "none";
      }
    }
    if (srInp) srInp.value = existing.sr_no || "";
    if (styleInp) styleInp.value = (existing.style_code || "").toUpperCase();
    if (contInp) contInp.value = toProperCase(existing.contractor_name || "");
    if (pcsInp) pcsInp.value = existing.pcs_qty || 0;
    if (rateInp) rateInp.value = existing.rate || 0;
    if (itemSel) itemSel.value = (existing.item || "SHIRT").toUpperCase();
    if (floorInp) floorInp.value = existing.floor || "";
    if (remarksInp) remarksInp.value = existing.remarks || "";
    if (saveBtn) saveBtn.textContent = "✓ Update Distribution Entry";
    if (saveCloseBtn) saveCloseBtn.style.display = "none";
  } else {
    if (titleEl) titleEl.textContent = "📦 Work Distribution Entry";
    if (idInp) idInp.value = "";
    const allDist = window.db.getWorkDistribution();
    const maxSr = allDist.length > 0 ? Math.max(...allDist.map(w => parseInt(w.sr_no, 10) || 0)) : 0;
    const useActive = activePeriod && activePeriod !== "all" ? activePeriod : formatDistDate(todayIso);
    if (dateInp) dateInp.value = isDateLikeSheetName(useActive) ? toIsoDate(useActive) : todayIso;
    if (periodInp) periodInp.value = useActive;
    if (sheetLabel) {
      if (useActive && !isDateLikeSheetName(useActive)) {
        sheetLabel.style.display = "block";
        sheetLabel.textContent = `🏷️ Sheet: ${useActive}`;
      } else {
        sheetLabel.style.display = "none";
      }
    }
    if (srInp) srInp.value = maxSr + 1;
    if (styleInp) styleInp.value = "";
    if (contInp) contInp.value = "";
    if (pcsInp) pcsInp.value = "";
    if (rateInp) rateInp.value = "";
    if (itemSel) itemSel.value = "SHIRT";
    if (floorInp) floorInp.value = "";
    if (remarksInp) remarksInp.value = "";
    if (saveBtn) saveBtn.textContent = "✓ Save & Add Next";
    if (saveCloseBtn) {
      saveCloseBtn.style.display = "inline-flex";
      saveCloseBtn.textContent = "✓ Save & Close";
    }
  }

  calculateDistEntryTotal();
  openModal("modal-distribution-entry");
  setTimeout(() => {
    if (styleInp) {
      styleInp.focus();
      styleInp.select();
    }
  }, 60);
}
window.openDistributionEntryModal = openDistributionEntryModal;

async function saveDistributionEntryAction(e, keepOpenForNext = true) {
  if (e && e.preventDefault) e.preventDefault();
  window.lastUserActionTime = Date.now();

  const idVal = (document.getElementById("dist-entry-id")?.value || "").trim();
  const dateVal = (document.getElementById("dist-entry-date")?.value || "").trim();
  const hiddenPeriod = normalizePeriodDate(document.getElementById("dist-entry-period")?.value || "");
  const srVal = parseInt(document.getElementById("dist-entry-sr")?.value || "0", 10) || null;
  const styleCode = (document.getElementById("dist-entry-style-code")?.value || "").trim().toUpperCase();
  const contractor = toProperCase((document.getElementById("dist-entry-contractor")?.value || "").trim());
  const pcsQty = parseInt(document.getElementById("dist-entry-pcs-qty")?.value || "0", 10) || 0;
  const rate = parseFloat(document.getElementById("dist-entry-rate")?.value || "0") || 0;
  const item = (document.getElementById("dist-entry-item")?.value || "SHIRT").trim().toUpperCase();
  const floor = (document.getElementById("dist-entry-floor")?.value || "").trim().toUpperCase();
  const remarks = (document.getElementById("dist-entry-remarks")?.value || "").trim();

  if (!styleCode) {
    showToast("Please enter Style Code.", "error");
    document.getElementById("dist-entry-style-code")?.focus();
    return;
  }
  if (!contractor) {
    showToast("Please enter Contractor Name.", "error");
    document.getElementById("dist-entry-contractor")?.focus();
    return;
  }
  if (!window.db.isValidContractorName(contractor)) {
    const regList = window.db.getRegisteredContractorNames().join(", ");
    showToast(`Contractor "${contractor}" is not registered (${regList}).`, "error");
    document.getElementById("dist-entry-contractor")?.focus();
    return;
  }

  const periodStr = (hiddenPeriod && !isDateLikeSheetName(hiddenPeriod))
    ? hiddenPeriod
    : formatDistDate(dateVal || hiddenPeriod || new Date().toISOString().split("T")[0]);

  if (window.db.isDistributionPeriodLocked && window.db.isDistributionPeriodLocked(periodStr)) {
    showToast(`🔒 Distribution Sheet "${periodStr}" is Locked!`, "error");
    return;
  }

  const saveBtn = document.getElementById("btn-save-dist-entry");
  const saveCloseBtn = document.getElementById("btn-save-dist-close");
  if (saveBtn) saveBtn.disabled = true;
  if (saveCloseBtn) saveCloseBtn.disabled = true;

  try {
    const payload = {
      sr_no: srVal,
      period: periodStr,
      dist_date: formatDistDate(dateVal) || periodStr,
      style_code: styleCode,
      contractor_name: contractor,
      pcs_qty: pcsQty,
      rate: rate,
      item: item,
      floor: floor,
      remarks: remarks
    };

    if (idVal) {
      const beforeDist = window.db.getWorkDistribution().find(w => Number(w.id) === Number(idVal));
      const beforeDistSnap = beforeDist ? JSON.parse(JSON.stringify(beforeDist)) : null;
      const updatedDist = await window.db.updateWorkDistributionEntry(Number(idVal), payload);
      const afterDistSnap = updatedDist ? JSON.parse(JSON.stringify(updatedDist)) : JSON.parse(JSON.stringify(payload));
      if (beforeDistSnap) {
        window.undoRedoManager?.record({
          label: `Edit Distribution (${styleCode})`,
          undo: async () => { await window.db.updateWorkDistributionEntry(Number(idVal), beforeDistSnap); },
          redo: async () => { await window.db.updateWorkDistributionEntry(Number(idVal), afterDistSnap); }
        });
      }
      showToast(`✓ Updated Distribution (${styleCode} • ${contractor})`, "success");
    } else {
      const savedDist = await window.db.addWorkDistributionEntry(payload);
      pushAddRecordHistory(`Add Distribution (${styleCode})`, "distribution", savedDist);
      showToast(`✓ Saved Distribution (${styleCode} • ${contractor})`, "success");
    }

    localStorage.setItem("craftflow_active_dist_period", periodStr);
    populateDistributionPeriods();
    renderAll();

    if (keepOpenForNext && !idVal) {
      window._distModalSavedCount = (window._distModalSavedCount || 0) + 1;
      const allDist = window.db.getWorkDistribution();
      const maxSr = allDist.length > 0 ? Math.max(...allDist.map(w => parseInt(w.sr_no, 10) || 0)) : 0;

      const idEl = document.getElementById("dist-entry-id");
      const srEl = document.getElementById("dist-entry-sr");
      const styleEl = document.getElementById("dist-entry-style-code");
      const contEl = document.getElementById("dist-entry-contractor");
      const pcsEl = document.getElementById("dist-entry-pcs-qty");
      const rateEl = document.getElementById("dist-entry-rate");
      const floorEl = document.getElementById("dist-entry-floor");
      const remEl = document.getElementById("dist-entry-remarks");
      const savedBadge = document.getElementById("dist-modal-saved-badge");
      const cancelBtn = document.getElementById("btn-cancel-dist-entry");

      if (idEl) idEl.value = "";
      if (srEl) srEl.value = Math.max(maxSr + 1, (srVal || maxSr) + 1);
      if (styleEl) styleEl.value = "";
      if (contEl) contEl.value = "";
      if (pcsEl) pcsEl.value = "";
      if (rateEl) rateEl.value = "";
      if (floorEl) floorEl.value = "";
      if (remEl) remEl.value = "";
      calculateDistEntryTotal();

      if (cancelBtn) cancelBtn.textContent = "Done / Close";
      if (savedBadge) {
        savedBadge.style.display = "inline-flex";
        savedBadge.className = "badge-tag inline";
        savedBadge.textContent = `✓ Saved #${window._distModalSavedCount}: ${styleCode} (${contractor}) — Next entry ready!`;
      }

      setTimeout(() => {
        if (styleEl) {
          styleEl.focus();
          styleEl.select();
        }
      }, 40);
    } else {
      closeModal("modal-distribution-entry");
    }
  } catch (err) {
    showToast(`Error saving distribution entry: ${err.message}`, "error");
  } finally {
    if (saveBtn) saveBtn.disabled = false;
    if (saveCloseBtn) saveCloseBtn.disabled = false;
  }
}

async function deleteDistributionEntryAction(id) {
  if (!window.db.canUserPerformAction("can_delete")) {
    showToast("Permission Denied: You do not have permission to delete distribution entries.", "error");
    return;
  }
  const item = window.db.getWorkDistribution().find(w => Number(w.id) === Number(id));
  if (item && window.db.isDistributionPeriodLocked && window.db.isDistributionPeriodLocked(item.period || item.dist_date)) {
    showToast(`🔒 Distribution Sheet "${item.period || item.dist_date}" is Locked!`, "error");
    return;
  }
  const desc = item ? `Style ${item.style_code} [${item.item || "SHIRT"}] (${item.contractor_name})` : "this distribution entry";
  if (confirm(`Move ${desc} to Trash?\nYou can restore it anytime from the Trash tab.`)) {
    try {
      window.lastUserActionTime = Date.now();
      const trashed = await window.db.deleteWorkDistributionEntry(id);
      renderAll();
      pushTrashDeleteHistory(`Delete Distribution (${item ? item.style_code : "#" + id})`, trashed, () => window.db.deleteWorkDistributionEntry(id));
      showToast("Distribution entry moved to Trash.", "info", {
        text: "Undo",
        onClick: async () => {
          if (trashed && trashed.id) {
            await window.db.restoreFromTrash(trashed.id);
            renderAll();
            showToast("Distribution entry restored!", "success");
          }
        }
      });
    } catch (err) {
      showToast(`Error deleting distribution entry: ${err.message}`, "error");
    }
  }
}
window.deleteDistributionEntryAction = deleteDistributionEntryAction;

function resetDistSetupFormToNew() {
  const setupId = document.getElementById("dist-setup-id");
  const sDate = document.getElementById("dist-setup-start-date");
  const eDate = document.getElementById("dist-setup-end-date");
  const title = document.getElementById("dist-setup-name");
  const dept = document.getElementById("dist-setup-dept");
  const status = document.getElementById("dist-setup-status");
  const notes = document.getElementById("dist-setup-notes");
  const banner = document.getElementById("dist-setup-edit-banner");
  const saveBtn = document.getElementById("btn-save-dist-setup");

  const todayIso = new Date().toISOString().split("T")[0];
  const todayFormatted = formatDistDate(todayIso);

  if (setupId) setupId.value = "";
  if (sDate) sDate.value = todayIso;
  if (eDate) eDate.value = todayIso;
  if (title) title.value = todayFormatted;
  if (dept) dept.value = "Hand Embroidery Department";
  if (status) status.value = "Active";
  if (notes) notes.value = "";
  if (banner) banner.style.display = "none";
  if (saveBtn) saveBtn.textContent = "✓ Save & Open Sheet";
}
window.resetDistSetupFormToNew = resetDistSetupFormToNew;

function editDistPeriodFromSetup(periodKey) {
  const periods = window.db.getDistributionPeriods();
  const target = periods.find(p =>
    String(p.id) === String(periodKey) ||
    normalizePeriodDate(p.period_name).toLowerCase() === normalizePeriodDate(periodKey).toLowerCase()
  );
  if (!target) return;

  const setupId = document.getElementById("dist-setup-id");
  const sDate = document.getElementById("dist-setup-start-date");
  const eDate = document.getElementById("dist-setup-end-date");
  const title = document.getElementById("dist-setup-name");
  const dept = document.getElementById("dist-setup-dept");
  const status = document.getElementById("dist-setup-status");
  const notes = document.getElementById("dist-setup-notes");
  const banner = document.getElementById("dist-setup-edit-banner");
  const label = document.getElementById("dist-setup-edit-label");
  const saveBtn = document.getElementById("btn-save-dist-setup");

  if (setupId) setupId.value = target.id || "";
  if (sDate) sDate.value = target.start_date || (isDateLikeSheetName(target.period_name) ? toIsoDate(target.period_name) : "");
  if (eDate) eDate.value = target.end_date || target.start_date || "";
  if (title) title.value = target.period_name || "";
  if (dept) dept.value = target.department || "Hand Embroidery Department";
  if (status) status.value = target.status || "Active";
  if (notes) notes.value = target.notes || "";
  if (banner) banner.style.display = "flex";
  if (label) label.textContent = `✏️ Editing Sheet: ${target.period_name}`;
  if (saveBtn) saveBtn.textContent = "✓ Update Sheet & Sync";
  title?.focus();
}
window.editDistPeriodFromSetup = editDistPeriodFromSetup;

async function toggleDistPeriodLockAction(periodKey) {
  const periods = window.db.getDistributionPeriods();
  const target = periods.find(p =>
    String(p.id) === String(periodKey) ||
    normalizePeriodDate(p.period_name).toLowerCase() === normalizePeriodDate(periodKey).toLowerCase()
  );
  if (!target) return;

  const st = String(target.status || "Active").toLowerCase();
  const nextStatus = (st === "locked" || st === "closed") ? "Active" : "Locked";

  try {
    await window.db.saveDistributionPeriod({
      ...target,
      id: target.id,
      period_name: target.period_name,
      status: nextStatus
    });
    if (document.getElementById("dist-setup-id")?.value === target.id && document.getElementById("dist-setup-status")) {
      document.getElementById("dist-setup-status").value = nextStatus;
    }
    populateDistributionPeriods();
    renderDistPeriodSetupList();
    renderWorkDistribution();
    showToast(
      nextStatus === "Locked"
        ? `🔒 Distribution Sheet "${target.period_name}" is now Locked (Read-Only)!`
        : `🔓 Distribution Sheet "${target.period_name}" is now Unlocked (Open for Entries)!`,
      "info"
    );
  } catch (err) {
    showToast(`Error: ${err.message}`, "error");
  }
}
window.toggleDistPeriodLockAction = toggleDistPeriodLockAction;

function openDistPeriodSetupModal(isNew = false) {
  resetDistSetupFormToNew();
  const activePeriod = getActiveDistributionPeriod();
  if (!isNew && activePeriod && activePeriod !== "all") {
    const periods = window.db.getDistributionPeriods();
    const cur = periods.find(p => normalizePeriodDate(p.period_name).toLowerCase() === activePeriod.toLowerCase());
    if (cur) editDistPeriodFromSetup(cur.id || cur.period_name);
  }

  renderDistPeriodSetupList();
  openModal("modal-dist-period-setup");
}

function renderDistPeriodSetupList() {
  const container = document.getElementById("dist-setup-list-box");
  const countBadge = document.getElementById("dist-setup-count-badge");
  if (!container) return;

  const periods = (window.db && typeof window.db.getDistributionPeriods === "function")
    ? window.db.getDistributionPeriods()
    : [];
  const entries = (window.db && typeof window.db.getWorkDistribution === "function")
    ? window.db.getWorkDistribution()
    : [];

  const activePeriod = getActiveDistributionPeriod();

  if (countBadge) countBadge.textContent = `${periods.length} Sheets`;

  if (periods.length === 0) {
    container.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 1rem; font-size: 0.8rem;">No distribution sheets configured yet. Click Save above to create a sheet!</div>`;
    return;
  }

  container.innerHTML = periods.map(p => {
    const pName = normalizePeriodDate(p.period_name || "");
    const pEntries = entries.filter(e => {
      const ep = normalizePeriodDate(e.period || e.dist_date || "");
      return ep.toLowerCase() === pName.toLowerCase();
    });
    const isAct = pName.toLowerCase() === activePeriod.trim().toLowerCase();
    const st = String(p.status || "Active");
    const isLocked = st.toLowerCase() === "locked" || st.toLowerCase() === "closed";

    return `
      <div style="display: flex; align-items: center; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; padding: 0.6rem 0.75rem; border-bottom: 1px solid var(--border-color); background: ${isAct ? 'rgba(16, 185, 129, 0.08)' : 'transparent'};">
        <div style="min-width: 185px; flex: 1;">
          <div style="display: flex; align-items: center; gap: 0.4rem; flex-wrap: wrap;">
            <strong style="font-family: var(--font-mono); font-size: 0.85rem; color: ${isAct ? '#10b981' : 'var(--text-main)'};">
              ${isLocked ? '🔒 ' : (isDateLikeSheetName(pName) ? '📅 ' : '🏷️ ')}${escapeHtml(pName)}
            </strong>
            ${isAct ? '<span class="badge-tag success" style="font-size: 0.65rem; padding: 1px 6px;">Active</span>' : ''}
            ${isLocked ? `<span class="badge-tag rose inline" style="font-size: 0.65rem; padding: 1px 6px;">${escapeHtml(st)}</span>` : ''}
          </div>
          <div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 2px;">
            ${escapeHtml(p.department || 'Hand Embroidery')} • ${pEntries.length} Style Allocations${p.notes ? ` • ${escapeHtml(p.notes)}` : ''}
          </div>
        </div>
        <div style="display: flex; gap: 0.3rem; align-items: center; flex-wrap: wrap;">
          <button type="button" class="btn btn-secondary btn-xs" style="padding: 2px 7px; font-size: 0.725rem;" onclick="editDistPeriodFromSetup('${escapeHtml(p.id || pName)}')" title="Edit sheet name, date, status or notes">
            ✏️ Edit
          </button>
          <button type="button" class="btn btn-secondary btn-xs" style="padding: 2px 7px; font-size: 0.725rem; ${isLocked ? 'color:#10b981;' : 'color:#f59e0b;'}" onclick="toggleDistPeriodLockAction('${escapeHtml(p.id || pName)}')" title="${isLocked ? 'Unlock sheet' : 'Lock sheet (Read-Only)'}">
            ${isLocked ? '🔓 Unlock' : '🔒 Lock'}
          </button>
          ${!isAct ? `
            <button type="button" class="btn btn-secondary btn-xs" style="padding: 2px 7px; font-size: 0.725rem;" onclick="selectDistPeriodFromSetup('${escapeHtml(pName)}')">
              Switch To
            </button>
          ` : ''}
          <button type="button" class="btn btn-secondary btn-xs" style="color: var(--accent-rose); padding: 2px 6px; font-size: 0.725rem;" onclick="deleteDistPeriodAction('${escapeHtml(p.id || pName)}')" title="Delete sheet">
            ✕
          </button>
        </div>
      </div>
    `;
  }).join("");
}

function selectDistPeriodFromSetup(periodName) {
  const clean = normalizePeriodDate(periodName);
  const select = document.getElementById("select-distribution-period");
  if (select) {
    select.value = clean;
  }
  localStorage.setItem("craftflow_active_dist_period", clean);
  closeModal("modal-dist-period-setup");
  renderWorkDistribution();
  showToast(`Switched to distribution sheet "${clean}"`, "info");
}

async function saveDistPeriodAction(e) {
  if (e && e.preventDefault) e.preventDefault();

  const periodId = (document.getElementById("dist-setup-id")?.value || "").trim();
  const titleInp = document.getElementById("dist-setup-name");
  const sDateInp = document.getElementById("dist-setup-start-date");
  const eDateInp = document.getElementById("dist-setup-end-date");
  const deptInp = document.getElementById("dist-setup-dept");
  const statusInp = document.getElementById("dist-setup-status");
  const notesInp = document.getElementById("dist-setup-notes");

  let period_name = normalizePeriodDate(titleInp?.value || "");
  if (!period_name) {
    showToast("Please specify a distribution date or sheet name", "error");
    return;
  }

  const sDateVal = sDateInp?.value || (isDateLikeSheetName(period_name) ? toIsoDate(period_name) : new Date().toISOString().split("T")[0]);

  const periodObj = {
    id: periodId || undefined,
    period_name,
    start_date: sDateVal,
    end_date: eDateInp?.value || sDateVal,
    department: deptInp?.value || "Hand Embroidery Department",
    status: statusInp?.value || "Active",
    notes: notesInp?.value || ""
  };

  try {
    await window.db.saveDistributionPeriod(periodObj);
    localStorage.setItem("craftflow_active_dist_period", period_name);
    populateDistributionPeriods();

    const select = document.getElementById("select-distribution-period");
    if (select) select.value = period_name;

    renderDistPeriodSetupList();
    closeModal("modal-dist-period-setup");
    renderWorkDistribution();
    showToast(
      periodId
        ? `✓ Distribution sheet "${period_name}" updated & synced to Neon!`
        : `✓ Distribution sheet "${period_name}" created & synced to Neon!`
    );
  } catch (err) {
    showToast(`Error saving sheet: ${err.message}`, "error");
  }
}

async function deleteDistPeriodAction(periodKey) {
  if (!window.db.canUserPerformAction("can_delete")) {
    showToast("Permission Denied: You cannot delete distribution sheets.", "error");
    return;
  }

  const periods = window.db.getDistributionPeriods();
  const target = periods.find(p => p.id === periodKey || normalizePeriodDate(p.period_name) === normalizePeriodDate(periodKey));
  const name = target ? normalizePeriodDate(target.period_name) : normalizePeriodDate(periodKey);

  const entries = window.db.getWorkDistribution().filter(e => normalizePeriodDate(e.period || e.dist_date).toLowerCase() === name.toLowerCase());

  let promptMsg = `Delete distribution sheet "${name}"?`;
  if (entries.length > 0) {
    promptMsg += ` WARNING: This sheet contains ${entries.length} style allocations!`;
  }

  if (confirm(promptMsg)) {
    try {
      await window.db.deleteDistributionPeriod(target?.id || periodKey);

      // Clear setup form fields if this sheet was shown in the form
      const nameInput = document.getElementById("dist-setup-name");
      if (nameInput && normalizePeriodDate(nameInput.value).toLowerCase() === name.toLowerCase()) {
        nameInput.value = "";
        const sDate = document.getElementById("dist-setup-start-date");
        const eDate = document.getElementById("dist-setup-end-date");
        const notes = document.getElementById("dist-setup-notes");
        if (sDate) sDate.value = "";
        if (eDate) eDate.value = "";
        if (notes) notes.value = "";
      }

      // If active sheet was deleted, switch to next available or blank
      const remaining = window.db.getDistributionPeriods();
      const currentActive = getActiveDistributionPeriod();
      if (!remaining.some(r => normalizePeriodDate(r.period_name).toLowerCase() === currentActive.toLowerCase())) {
        const nextPeriod = remaining.length > 0 ? normalizePeriodDate(remaining[0].period_name) : "all";
        const sel = document.getElementById("select-distribution-period");
        if (sel) sel.value = nextPeriod;
        localStorage.setItem("craftflow_active_dist_period", nextPeriod);
      }

      populateDistributionPeriods();
      renderDistPeriodSetupList();
      renderWorkDistribution();
      showToast(`Distribution sheet "${name}" removed.`, "info");
    } catch (err) {
      showToast(`Error: ${err.message}`, "error");
    }
  }
}

window.openDistPeriodSetupModal = openDistPeriodSetupModal;
window.selectDistPeriodFromSetup = selectDistPeriodFromSetup;
window.deleteDistPeriodAction = deleteDistPeriodAction;
window.populateDistributionPeriods = populateDistributionPeriods;

function exportDistributionCsv() {
  const activePeriod = getActiveDistributionPeriod();
  const allEntries = window.db.getWorkDistribution();
  const list = (activePeriod && activePeriod !== "all")
    ? allEntries.filter(e => (e.period || "").trim().toLowerCase() === activePeriod.trim().toLowerCase())
    : allEntries;

  if (list.length === 0) {
    showToast("No distribution entries to export", "info");
    return;
  }

  const headers = ["SR NO", "STYLE CODE", "CONT NAME", "PCS QTY", "RATE", "ITEM", "Floor", "Total", "Period", "Remarks"];
  const rows = list.map((item, idx) => {
    const qty = parseInt(item.pcs_qty, 10) || 0;
    const rate = parseFloat(item.rate) || 0;
    const tot = item.total_amount != null ? item.total_amount : (qty * rate);

    return [
      item.sr_no || (idx + 1),
      `"${item.style_code}"`,
      `"${item.contractor_name}"`,
      qty,
      rate,
      `"${item.item || 'SHIRT'}"`,
      `"${item.floor || ''}"`,
      tot,
      `"${item.period || activePeriod}"`,
      `"${(item.remarks || '').replace(/"/g, '""')}"`
    ];
  });

  const safePeriod = activePeriod.replace(/[^a-zA-Z0-9_-]/g, "_");
  downloadCSV(`Work_Distribution_${safePeriod}_${new Date().toISOString().split("T")[0]}.csv`, [headers, ...rows]);
}

function printDistributionSheet() {
  openPrintStudio("distribution");
}

// ====================================================================
// ADVANCED PRINT STUDIO & COLUMN CUSTOMIZER CONTROLLER
// Zero Clipping • Excel-like Width Sizing • Real-time A4 Preview • Saved Presets
// ====================================================================

const PRINT_STUDIO_DEFAULTS = {
  master: {
    title: "Master Inventory & Production Balances",
    subtitle: "Complete Hand Embroidery Style Production Balances",
    defaultOrientation: "landscape",
    defaultFontSize: "compact",
    columns: [
      { id: "sr_no", label: "SR", defaultWidth: 4, currentWidth: 4, enabled: true, align: "center" },
      { id: "style_code", label: "STYLE CODE", defaultWidth: 14, currentWidth: 14, enabled: true, align: "left" },
      { id: "category", label: "CATEGORY", defaultWidth: 8, currentWidth: 8, enabled: true, align: "center" },
      { id: "cut_qty", label: "CUT QTY", defaultWidth: 7, currentWidth: 7, enabled: true, align: "right" },
      { id: "received_qty", label: "REC QTY", defaultWidth: 7, currentWidth: 7, enabled: true, align: "right" },
      { id: "balance_from_stock", label: "BAL STOCK", defaultWidth: 7, currentWidth: 7, enabled: true, align: "right" },
      { id: "date_receive", label: "REC DATE", defaultWidth: 8, currentWidth: 8, enabled: true, align: "center" },
      { id: "challan_rec", label: "CHALLAN REC", defaultWidth: 8, currentWidth: 8, enabled: true, align: "center" },
      { id: "dispatch_from_hemb", label: "DISP H-EMB", defaultWidth: 7, currentWidth: 7, enabled: true, align: "right" },
      { id: "balance_from_hemb", label: "BAL H-EMB", defaultWidth: 7, currentWidth: 7, enabled: true, align: "right" },
      { id: "total_balance", label: "TOT BAL", defaultWidth: 7, currentWidth: 7, enabled: true, align: "right" },
      { id: "date_dispatch", label: "DISP DATE", defaultWidth: 8, currentWidth: 8, enabled: true, align: "center" },
      { id: "challan_dis", label: "CHALLAN DIS", defaultWidth: 8, currentWidth: 8, enabled: true, align: "center" }
    ],
    presets: [
      {
        id: "default",
        name: "Standard Full Master Inventory",
        orientation: "landscape",
        fontSize: "compact",
        autoFit: true,
        columns: [
          { id: "sr_no", enabled: true, width: 4 },
          { id: "style_code", enabled: true, width: 14 },
          { id: "category", enabled: true, width: 8 },
          { id: "cut_qty", enabled: true, width: 7 },
          { id: "received_qty", enabled: true, width: 7 },
          { id: "balance_from_stock", enabled: true, width: 7 },
          { id: "date_receive", enabled: true, width: 8 },
          { id: "challan_rec", enabled: true, width: 8 },
          { id: "dispatch_from_hemb", enabled: true, width: 7 },
          { id: "balance_from_hemb", enabled: true, width: 7 },
          { id: "total_balance", enabled: true, width: 7 },
          { id: "date_dispatch", enabled: true, width: 8 },
          { id: "challan_dis", enabled: true, width: 8 }
        ]
      },
      {
        id: "balances_only",
        name: "Production Balances Summary",
        orientation: "portrait",
        fontSize: "normal",
        autoFit: true,
        columns: [
          { id: "sr_no", enabled: true, width: 6 },
          { id: "style_code", enabled: true, width: 22 },
          { id: "category", enabled: true, width: 14 },
          { id: "cut_qty", enabled: true, width: 14 },
          { id: "received_qty", enabled: true, width: 14 },
          { id: "balance_from_stock", enabled: true, width: 15 },
          { id: "balance_from_hemb", enabled: true, width: 15 },
          { id: "date_receive", enabled: false, width: 8 },
          { id: "challan_rec", enabled: false, width: 8 },
          { id: "dispatch_from_hemb", enabled: false, width: 7 },
          { id: "total_balance", enabled: false, width: 7 },
          { id: "date_dispatch", enabled: false, width: 8 },
          { id: "challan_dis", enabled: false, width: 8 }
        ]
      }
    ]
  },
  daily: {
    title: "Daily Running Style Status Sheet",
    subtitle: "Daily Inward / Outward Embroidery Floor Tracking",
    defaultOrientation: "landscape",
    defaultFontSize: "normal",
    columns: [
      { id: "sr_no", label: "S NO", defaultWidth: 5, currentWidth: 5, enabled: true, align: "center" },
      { id: "style_code", label: "STYLE CODE", defaultWidth: 15, currentWidth: 15, enabled: true, align: "left" },
      { id: "category", label: "CATEGORY", defaultWidth: 11, currentWidth: 11, enabled: true, align: "center" },
      { id: "contractor", label: "CONT NAME", defaultWidth: 16, currentWidth: 16, enabled: true, align: "left" },
      { id: "cut_qty", label: "CUT QTY", defaultWidth: 8, currentWidth: 8, enabled: true, align: "right" },
      { id: "received_qty", label: "REC QTY", defaultWidth: 8, currentWidth: 8, enabled: true, align: "right" },
      { id: "balance_stock", label: "BAL STOCK", defaultWidth: 9, currentWidth: 9, enabled: true, align: "right" },
      { id: "dispatch_hemb", label: "DISPATCH H-EMB", defaultWidth: 9, currentWidth: 9, enabled: true, align: "right" },
      { id: "balance_hemb", label: "BAL H-EMB", defaultWidth: 9, currentWidth: 9, enabled: true, align: "right" },
      { id: "remarks", label: "REMARKS / STATUS", defaultWidth: 17, currentWidth: 17, enabled: true, align: "left" }
    ],
    presets: [
      {
        id: "default",
        name: "Standard Full Sheet",
        orientation: "landscape",
        fontSize: "normal",
        autoFit: true,
        columns: [
          { id: "sr_no", enabled: true, width: 5 },
          { id: "style_code", enabled: true, width: 15 },
          { id: "category", enabled: true, width: 11 },
          { id: "contractor", enabled: true, width: 16 },
          { id: "cut_qty", enabled: true, width: 8 },
          { id: "received_qty", enabled: true, width: 8 },
          { id: "balance_stock", enabled: true, width: 9 },
          { id: "dispatch_hemb", enabled: true, width: 9 },
          { id: "balance_hemb", enabled: true, width: 9 },
          { id: "remarks", enabled: true, width: 17 }
        ]
      },
      {
        id: "floor_balance",
        name: "Floor & Cutting Balances",
        orientation: "portrait",
        fontSize: "normal",
        autoFit: true,
        columns: [
          { id: "sr_no", enabled: true, width: 6 },
          { id: "style_code", enabled: true, width: 18 },
          { id: "contractor", enabled: true, width: 20 },
          { id: "cut_qty", enabled: true, width: 12 },
          { id: "received_qty", enabled: true, width: 12 },
          { id: "balance_stock", enabled: true, width: 16 },
          { id: "balance_hemb", enabled: true, width: 16 },
          { id: "category", enabled: false, width: 10 },
          { id: "remarks", enabled: false, width: 15 }
        ]
      },
      {
        id: "contractor_work",
        name: "Contractor Pending Work",
        orientation: "landscape",
        fontSize: "normal",
        autoFit: true,
        columns: [
          { id: "sr_no", enabled: true, width: 6 },
          { id: "style_code", enabled: true, width: 18 },
          { id: "category", enabled: true, width: 12 },
          { id: "contractor", enabled: true, width: 22 },
          { id: "balance_hemb", enabled: true, width: 16 },
          { id: "remarks", enabled: true, width: 26 },
          { id: "cut_qty", enabled: false, width: 10 },
          { id: "received_qty", enabled: false, width: 10 },
          { id: "balance_stock", enabled: false, width: 12 }
        ]
      },
      {
        id: "executive_summary",
        name: "Executive Summary",
        orientation: "portrait",
        fontSize: "large",
        autoFit: true,
        columns: [
          { id: "sr_no", enabled: true, width: 7 },
          { id: "style_code", enabled: true, width: 22 },
          { id: "contractor", enabled: true, width: 23 },
          { id: "cut_qty", enabled: true, width: 16 },
          { id: "received_qty", enabled: true, width: 16 },
          { id: "balance_hemb", enabled: true, width: 16 },
          { id: "category", enabled: false, width: 10 },
          { id: "balance_stock", enabled: false, width: 10 },
          { id: "remarks", enabled: false, width: 10 }
        ]
      }
    ]
  },
  distribution: {
    title: "Work Distribution Sheet",
    subtitle: "Bi-Monthly Contractor Garment Allocation",
    defaultOrientation: "landscape",
    defaultFontSize: "normal",
    columns: [
      { id: "sr_no", label: "SR NO", defaultWidth: 5, currentWidth: 5, enabled: true, align: "center" },
      { id: "style_code", label: "STYLE CODE", defaultWidth: 15, currentWidth: 15, enabled: true, align: "left" },
      { id: "contractor_name", label: "CONT NAME", defaultWidth: 16, currentWidth: 16, enabled: true, align: "left" },
      { id: "pcs_qty", label: "PCS QTY", defaultWidth: 9, currentWidth: 9, enabled: true, align: "right" },
      { id: "rate", label: "RATE", defaultWidth: 8, currentWidth: 8, enabled: true, align: "right" },
      { id: "item", label: "ITEM", defaultWidth: 8, currentWidth: 8, enabled: true, align: "center" },
      { id: "floor", label: "FLOOR", defaultWidth: 8, currentWidth: 8, enabled: true, align: "center" },
      { id: "total", label: "TOTAL", defaultWidth: 12, currentWidth: 12, enabled: true, align: "right" },
      { id: "period", label: "TIME PERIOD", defaultWidth: 11, currentWidth: 11, enabled: true, align: "center" },
      { id: "remarks", label: "REMARKS", defaultWidth: 8, currentWidth: 8, enabled: false, align: "left" }
    ],
    presets: [
      {
        id: "default",
        name: "Standard Distribution",
        orientation: "landscape",
        fontSize: "normal",
        autoFit: true,
        columns: [
          { id: "sr_no", enabled: true, width: 5 },
          { id: "style_code", enabled: true, width: 15 },
          { id: "contractor_name", enabled: true, width: 16 },
          { id: "pcs_qty", enabled: true, width: 9 },
          { id: "rate", enabled: true, width: 8 },
          { id: "item", enabled: true, width: 8 },
          { id: "floor", enabled: true, width: 8 },
          { id: "total", enabled: true, width: 12 },
          { id: "period", enabled: true, width: 11 },
          { id: "remarks", enabled: false, width: 8 }
        ]
      },
      {
        id: "gate_pass",
        name: "Contractor Gate Pass / Handover",
        orientation: "portrait",
        fontSize: "normal",
        autoFit: true,
        columns: [
          { id: "sr_no", enabled: true, width: 8 },
          { id: "style_code", enabled: true, width: 24 },
          { id: "contractor_name", enabled: true, width: 26 },
          { id: "pcs_qty", enabled: true, width: 16 },
          { id: "item", enabled: true, width: 12 },
          { id: "floor", enabled: true, width: 14 },
          { id: "rate", enabled: false, width: 8 },
          { id: "total", enabled: false, width: 10 },
          { id: "period", enabled: false, width: 10 },
          { id: "remarks", enabled: false, width: 8 }
        ]
      }
    ]
  },
  payment: {
    title: "Rate Approval & Payment Sheet",
    subtitle: "Bi-Monthly Contractor Production & Payment Reconciliation",
    defaultOrientation: "landscape",
    defaultFontSize: "compact",
    columns: [
      { id: "sr_no", label: "S.NO", defaultWidth: 4, currentWidth: 4, enabled: true, align: "center" },
      { id: "style_code", label: "STYLE NAME", defaultWidth: 13, currentWidth: 13, enabled: true, align: "left" },
      { id: "working", label: "WORKING", defaultWidth: 7, currentWidth: 7, enabled: true, align: "center" },
      { id: "contractor_name", label: "CONT NAME", defaultWidth: 12, currentWidth: 12, enabled: true, align: "left" },
      { id: "rate", label: "H-EMB FIX RATE", defaultWidth: 7, currentWidth: 7, enabled: true, align: "right" },
      { id: "cut_qty", label: "CUT QTY", defaultWidth: 7, currentWidth: 7, enabled: true, align: "right" },
      { id: "prod_pcs_qty", label: "PROD PCS", defaultWidth: 8, currentWidth: 8, enabled: true, align: "right" },
      { id: "carigar_rate", label: "CARIGAR", defaultWidth: 7, currentWidth: 7, enabled: true, align: "right" },
      { id: "commission", label: "COMM", defaultWidth: 6, currentWidth: 6, enabled: true, align: "right" },
      { id: "rate_total", label: "TOTAL RATE", defaultWidth: 7, currentWidth: 7, enabled: true, align: "right" },
      { id: "remarks", label: "REMARKS", defaultWidth: 9, currentWidth: 9, enabled: true, align: "left" },
      { id: "balance_stock", label: "BAL STOCK", defaultWidth: 6, currentWidth: 6, enabled: true, align: "right" },
      { id: "balance_hemb", label: "BAL H-EMB", defaultWidth: 6, currentWidth: 6, enabled: true, align: "right" },
      { id: "total_balance", label: "TOTAL BAL", defaultWidth: 6, currentWidth: 6, enabled: true, align: "right" },
      { id: "period", label: "TIME PERIOD", defaultWidth: 8, currentWidth: 8, enabled: true, align: "center" }
    ],
    presets: [
      {
        id: "default",
        name: "Standard Full Approval",
        orientation: "landscape",
        fontSize: "compact",
        autoFit: true,
        columns: [
          { id: "sr_no", enabled: true, width: 4 },
          { id: "style_code", enabled: true, width: 13 },
          { id: "working", enabled: true, width: 7 },
          { id: "contractor_name", enabled: true, width: 12 },
          { id: "rate", enabled: true, width: 7 },
          { id: "cut_qty", enabled: true, width: 7 },
          { id: "prod_pcs_qty", enabled: true, width: 8 },
          { id: "carigar_rate", enabled: true, width: 7 },
          { id: "commission", enabled: true, width: 6 },
          { id: "rate_total", enabled: true, width: 7 },
          { id: "remarks", enabled: true, width: 9 },
          { id: "balance_stock", enabled: true, width: 6 },
          { id: "balance_hemb", enabled: true, width: 6 },
          { id: "total_balance", enabled: true, width: 6 },
          { id: "period", enabled: true, width: 8 }
        ]
      },
      {
        id: "payment_summary",
        name: "Payment Audit & Rates",
        orientation: "landscape",
        fontSize: "normal",
        autoFit: true,
        columns: [
          { id: "sr_no", enabled: true, width: 5 },
          { id: "style_code", enabled: true, width: 18 },
          { id: "contractor_name", enabled: true, width: 18 },
          { id: "prod_pcs_qty", enabled: true, width: 12 },
          { id: "carigar_rate", enabled: true, width: 10 },
          { id: "commission", enabled: true, width: 10 },
          { id: "rate_total", enabled: true, width: 12 },
          { id: "total_balance", enabled: true, width: 15 },
          { id: "working", enabled: false, width: 7 },
          { id: "rate", enabled: false, width: 7 },
          { id: "cut_qty", enabled: false, width: 7 },
          { id: "remarks", enabled: false, width: 9 },
          { id: "balance_stock", enabled: false, width: 6 },
          { id: "balance_hemb", enabled: false, width: 6 },
          { id: "period", enabled: false, width: 8 }
        ]
      }
    ]
  },
  pending_styles: {
    title: "Pending Styles & Zero-Challan Sheet",
    subtitle: "Distributed Styles Awaiting Receiving & Received Styles with 0 Stock Challan",
    defaultOrientation: "landscape",
    defaultFontSize: "compact",
    columns: [
      { id: "sr_no", label: "SR", defaultWidth: 4, currentWidth: 4, enabled: true, align: "center" },
      { id: "stage", label: "PENDING STAGE", defaultWidth: 13, currentWidth: 13, enabled: true, align: "left" },
      { id: "style_code", label: "STYLE CODE", defaultWidth: 11, currentWidth: 11, enabled: true, align: "left" },
      { id: "category", label: "CATEGORY", defaultWidth: 7, currentWidth: 7, enabled: true, align: "center" },
      { id: "contractor_name", label: "CONTRACTOR", defaultWidth: 12, currentWidth: 12, enabled: true, align: "left" },
      { id: "ref_date", label: "DATE / FLOOR", defaultWidth: 12, currentWidth: 12, enabled: true, align: "center" },
      { id: "expected_qty", label: "DIST / CUT QTY", defaultWidth: 8, currentWidth: 8, enabled: true, align: "right" },
      { id: "received_qty", label: "RECEIVED QTY", defaultWidth: 8, currentWidth: 8, enabled: true, align: "right" },
      { id: "dispatch_qty", label: "STOCK CHALLAN", defaultWidth: 8, currentWidth: 8, enabled: true, align: "right" },
      { id: "remarks", label: "REMARKS", defaultWidth: 17, currentWidth: 17, enabled: true, align: "left" }
    ],
    presets: [
      {
        id: "default",
        name: "Standard Full Landscape",
        orientation: "landscape",
        fontSize: "compact",
        autoFit: true,
        columns: [
          { id: "sr_no", enabled: true, width: 4 },
          { id: "stage", enabled: true, width: 13 },
          { id: "style_code", enabled: true, width: 11 },
          { id: "category", enabled: true, width: 7 },
          { id: "contractor_name", enabled: true, width: 12 },
          { id: "ref_date", enabled: true, width: 12 },
          { id: "expected_qty", enabled: true, width: 8 },
          { id: "received_qty", enabled: true, width: 8 },
          { id: "dispatch_qty", enabled: true, width: 8 },
          { id: "remarks", enabled: true, width: 17 }
        ]
      },
      {
        id: "portrait_followup",
        name: "Portrait Follow-up Sheet",
        orientation: "portrait",
        fontSize: "normal",
        autoFit: true,
        columns: [
          { id: "sr_no", enabled: true, width: 5 },
          { id: "stage", enabled: true, width: 15 },
          { id: "style_code", enabled: true, width: 14 },
          { id: "category", enabled: false, width: 7 },
          { id: "contractor_name", enabled: true, width: 15 },
          { id: "ref_date", enabled: true, width: 13 },
          { id: "expected_qty", enabled: true, width: 9 },
          { id: "received_qty", enabled: true, width: 9 },
          { id: "dispatch_qty", enabled: false, width: 8 },
          { id: "remarks", enabled: true, width: 20 }
        ]
      }
    ]
  },
  wages_sheet: {
    title: "Contractor Wages & Commission Sheet",
    subtitle: "Contractor Style Production, Cariger Pay, Commission Split & Balance",
    defaultOrientation: "landscape",
    defaultFontSize: "compact",
    columns: [
      { id: "sr_no", label: "SR", defaultWidth: 4, currentWidth: 4, enabled: true, align: "center" },
      { id: "style_code", label: "STYLE CODE", defaultWidth: 10, currentWidth: 10, enabled: true, align: "left" },
      { id: "category", label: "CAT", defaultWidth: 6, currentWidth: 6, enabled: true, align: "center" },
      { id: "cutting_qty", label: "CUTTING", defaultWidth: 7, currentWidth: 7, enabled: true, align: "right" },
      { id: "pcs_qty", label: "PCS QTY", defaultWidth: 7, currentWidth: 7, enabled: true, align: "right" },
      { id: "contractor_rate", label: "CONT RATE", defaultWidth: 6, currentWidth: 6, enabled: false, align: "right" },
      { id: "karigar_rate", label: "KAR RATE", defaultWidth: 7, currentWidth: 7, enabled: true, align: "right" },
      { id: "commission_pc", label: "COMM/PC", defaultWidth: 6, currentWidth: 6, enabled: false, align: "right" },
      { id: "commission_total", label: "TOTAL COMM", defaultWidth: 8, currentWidth: 8, enabled: false, align: "right" },
      { id: "cariger_amount", label: "CARIGER AMT", defaultWidth: 9, currentWidth: 9, enabled: true, align: "right" },
      { id: "other_rec_pcs", label: "OTHER REC", defaultWidth: 7, currentWidth: 7, enabled: true, align: "right" },
      { id: "deduction_pcs", label: "DEDUCTION", defaultWidth: 7, currentWidth: 7, enabled: true, align: "right" },
      { id: "balance_pcs", label: "BALANCE", defaultWidth: 7, currentWidth: 7, enabled: true, align: "right" },
      { id: "remarks", label: "REMARKS", defaultWidth: 15, currentWidth: 15, enabled: true, align: "left" }
    ],
    presets: [
      {
        id: "default",
        name: "Contractor Slip (Hide Comm)",
        orientation: "landscape",
        fontSize: "compact",
        autoFit: true,
        columns: [
          { id: "sr_no", enabled: true, width: 4 },
          { id: "style_code", enabled: true, width: 11 },
          { id: "category", enabled: true, width: 6 },
          { id: "cutting_qty", enabled: true, width: 7 },
          { id: "pcs_qty", enabled: true, width: 7 },
          { id: "contractor_rate", enabled: false, width: 6 },
          { id: "karigar_rate", enabled: true, width: 7 },
          { id: "commission_pc", enabled: false, width: 6 },
          { id: "commission_total", enabled: false, width: 8 },
          { id: "cariger_amount", enabled: true, width: 10 },
          { id: "other_rec_pcs", enabled: true, width: 8 },
          { id: "deduction_pcs", enabled: true, width: 7 },
          { id: "balance_pcs", enabled: true, width: 8 },
          { id: "remarks", enabled: true, width: 15 }
        ]
      },
      {
        id: "full_wages",
        name: "Full Breakdown (All 14 Cols)",
        orientation: "landscape",
        fontSize: "compact",
        autoFit: true,
        columns: [
          { id: "sr_no", enabled: true, width: 4 },
          { id: "style_code", enabled: true, width: 10 },
          { id: "category", enabled: true, width: 6 },
          { id: "cutting_qty", enabled: true, width: 7 },
          { id: "pcs_qty", enabled: true, width: 7 },
          { id: "contractor_rate", enabled: true, width: 6 },
          { id: "karigar_rate", enabled: true, width: 6 },
          { id: "commission_pc", enabled: true, width: 6 },
          { id: "commission_total", enabled: true, width: 8 },
          { id: "cariger_amount", enabled: true, width: 9 },
          { id: "other_rec_pcs", enabled: true, width: 6 },
          { id: "deduction_pcs", enabled: true, width: 6 },
          { id: "balance_pcs", enabled: true, width: 6 },
          { id: "remarks", enabled: true, width: 13 }
        ]
      },
      {
        id: "portrait_slip",
        name: "Portrait Contractor Slip",
        orientation: "portrait",
        fontSize: "normal",
        autoFit: true,
        columns: [
          { id: "sr_no", enabled: true, width: 5 },
          { id: "style_code", enabled: true, width: 15 },
          { id: "category", enabled: true, width: 9 },
          { id: "cutting_qty", enabled: true, width: 10 },
          { id: "pcs_qty", enabled: true, width: 10 },
          { id: "contractor_rate", enabled: false, width: 6 },
          { id: "karigar_rate", enabled: true, width: 9 },
          { id: "commission_pc", enabled: false, width: 6 },
          { id: "commission_total", enabled: false, width: 8 },
          { id: "cariger_amount", enabled: true, width: 13 },
          { id: "other_rec_pcs", enabled: false, width: 8 },
          { id: "deduction_pcs", enabled: true, width: 9 },
          { id: "balance_pcs", enabled: true, width: 10 },
          { id: "remarks", enabled: true, width: 16 }
        ]
      }
    ]
  },
  wages_all: {
    title: "All Contractors Wages Summary",
    subtitle: "Period Contractor Settlement, Commission Split & Net Payable Summary",
    defaultOrientation: "landscape",
    defaultFontSize: "compact",
    columns: [
      { id: "sr_no", label: "SR", defaultWidth: 4, currentWidth: 4, enabled: true, align: "center" },
      { id: "contractor_name", label: "CONTRACTOR", defaultWidth: 13, currentWidth: 13, enabled: true, align: "left" },
      { id: "styles_count", label: "STYLES", defaultWidth: 6, currentWidth: 6, enabled: true, align: "center" },
      { id: "total_pcs", label: "TOTAL PCS", defaultWidth: 8, currentWidth: 8, enabled: true, align: "right" },
      { id: "cariger_amount", label: "CARIGER AMT", defaultWidth: 10, currentWidth: 10, enabled: true, align: "right" },
      { id: "total_commission", label: "TOTAL COMM", defaultWidth: 9, currentWidth: 9, enabled: true, align: "right" },
      { id: "comm_pct", label: "COMM %", defaultWidth: 7, currentWidth: 7, enabled: true, align: "center" },
      { id: "cont_comm", label: "CONT COMM", defaultWidth: 9, currentWidth: 9, enabled: true, align: "right" },
      { id: "cariger_plus_cont", label: "CARIGER + CONT", defaultWidth: 10, currentWidth: 10, enabled: true, align: "right" },
      { id: "head_comm", label: "HEAD COMM", defaultWidth: 8, currentWidth: 8, enabled: true, align: "right" },
      { id: "advance_net", label: "ADV / RET", defaultWidth: 8, currentWidth: 8, enabled: true, align: "right" },
      { id: "net_payable", label: "NET PAYABLE", defaultWidth: 10, currentWidth: 10, enabled: true, align: "right" }
    ],
    presets: [
      {
        id: "default",
        name: "Full All Contractors Landscape",
        orientation: "landscape",
        fontSize: "compact",
        autoFit: true,
        columns: [
          { id: "sr_no", enabled: true, width: 4 },
          { id: "contractor_name", enabled: true, width: 13 },
          { id: "styles_count", enabled: true, width: 6 },
          { id: "total_pcs", enabled: true, width: 8 },
          { id: "cariger_amount", enabled: true, width: 10 },
          { id: "total_commission", enabled: true, width: 9 },
          { id: "comm_pct", enabled: true, width: 7 },
          { id: "cont_comm", enabled: true, width: 9 },
          { id: "cariger_plus_cont", enabled: true, width: 10 },
          { id: "head_comm", enabled: true, width: 8 },
          { id: "advance_net", enabled: true, width: 8 },
          { id: "net_payable", enabled: true, width: 10 }
        ]
      },
      {
        id: "net_portrait",
        name: "Portrait Net Payable Sheet",
        orientation: "portrait",
        fontSize: "normal",
        autoFit: true,
        columns: [
          { id: "sr_no", enabled: true, width: 5 },
          { id: "contractor_name", enabled: true, width: 18 },
          { id: "styles_count", enabled: true, width: 8 },
          { id: "total_pcs", enabled: true, width: 11 },
          { id: "cariger_amount", enabled: true, width: 14 },
          { id: "total_commission", enabled: false, width: 9 },
          { id: "comm_pct", enabled: false, width: 7 },
          { id: "cont_comm", enabled: true, width: 13 },
          { id: "cariger_plus_cont", enabled: true, width: 15 },
          { id: "head_comm", enabled: false, width: 8 },
          { id: "advance_net", enabled: true, width: 11 },
          { id: "net_payable", enabled: true, width: 15 }
        ]
      }
    ]
  },
  wages_joint: {
    title: "Joint / Split Styles Sheet",
    subtitle: "Multi-Contractor Style Allocations & Unassigned Balances",
    defaultOrientation: "landscape",
    defaultFontSize: "normal",
    columns: [
      { id: "sr_no", label: "SR", defaultWidth: 5, currentWidth: 5, enabled: true, align: "center" },
      { id: "style_code", label: "STYLE CODE", defaultWidth: 14, currentWidth: 14, enabled: true, align: "left" },
      { id: "category", label: "CATEGORY", defaultWidth: 9, currentWidth: 9, enabled: true, align: "center" },
      { id: "raw_contractor", label: "CONTRACTORS", defaultWidth: 18, currentWidth: 18, enabled: true, align: "left" },
      { id: "cutting_qty", label: "CUTTING", defaultWidth: 10, currentWidth: 10, enabled: true, align: "right" },
      { id: "prod_pcs_qty", label: "PROD PCS", defaultWidth: 10, currentWidth: 10, enabled: true, align: "right" },
      { id: "assigned_pcs", label: "ASSIGNED", defaultWidth: 10, currentWidth: 10, enabled: true, align: "right" },
      { id: "remaining_pcs", label: "UNASSIGNED", defaultWidth: 10, currentWidth: 10, enabled: true, align: "right" },
      { id: "status", label: "STATUS", defaultWidth: 14, currentWidth: 14, enabled: true, align: "center" }
    ],
    presets: [
      {
        id: "default",
        name: "Standard Landscape Split Queue",
        orientation: "landscape",
        fontSize: "normal",
        autoFit: true,
        columns: [
          { id: "sr_no", enabled: true, width: 5 },
          { id: "style_code", enabled: true, width: 14 },
          { id: "category", enabled: true, width: 9 },
          { id: "raw_contractor", enabled: true, width: 18 },
          { id: "cutting_qty", enabled: true, width: 10 },
          { id: "prod_pcs_qty", enabled: true, width: 10 },
          { id: "assigned_pcs", enabled: true, width: 10 },
          { id: "remaining_pcs", enabled: true, width: 10 },
          { id: "status", enabled: true, width: 14 }
        ]
      }
    ]
  },
  wages_advances: {
    title: "Contractor Advance & Return Ledger",
    subtitle: "Advance Payments, Returns to Head & Extra Deductions",
    defaultOrientation: "portrait",
    defaultFontSize: "normal",
    columns: [
      { id: "sr_no", label: "SR", defaultWidth: 6, currentWidth: 6, enabled: true, align: "center" },
      { id: "entry_date", label: "DATE", defaultWidth: 14, currentWidth: 14, enabled: true, align: "center" },
      { id: "contractor_name", label: "CONTRACTOR", defaultWidth: 20, currentWidth: 20, enabled: true, align: "left" },
      { id: "entry_type", label: "TYPE", defaultWidth: 18, currentWidth: 18, enabled: true, align: "center" },
      { id: "amount", label: "AMOUNT (PKR)", defaultWidth: 16, currentWidth: 16, enabled: true, align: "right" },
      { id: "remarks", label: "NOTES / REMARKS", defaultWidth: 26, currentWidth: 26, enabled: true, align: "left" }
    ],
    presets: [
      {
        id: "default",
        name: "Standard Portrait Ledger",
        orientation: "portrait",
        fontSize: "normal",
        autoFit: true,
        columns: [
          { id: "sr_no", enabled: true, width: 6 },
          { id: "entry_date", enabled: true, width: 14 },
          { id: "contractor_name", enabled: true, width: 20 },
          { id: "entry_type", enabled: true, width: 18 },
          { id: "amount", enabled: true, width: 16 },
          { id: "remarks", enabled: true, width: 26 }
        ]
      }
    ]
  }
};

let printStudioActiveSheet = "daily";
let printStudioOrientation = "landscape";
let printStudioHeaderFontSize = 10;
let printStudioHeaderBold = true;
let printStudioHeaderPadding = 8;
let printStudioRowPadding = 6;
let printStudioTotalPadding = 8;
let printStudioTotalFontSize = 9;
let printStudioTotalBold = true;
let printStudioBodyFontSize = 9;
let printStudioTextAlign = "auto";
let printStudioAutoFit = true;
let printStudioShowSignatures = true;
let printStudioColumns = [];
let printStudioCurrentPresetId = "default";
let printStudioInitialized = false;

function setPrintStudioTextAlign(align, triggerPreview = true) {
  printStudioTextAlign = align || "auto";
  ["auto", "left", "center", "right"].forEach(a => {
    const btn = document.getElementById(`btn-align-${a}`);
    if (btn) {
      if (a === printStudioTextAlign) {
        btn.classList.add("active");
      } else {
        btn.classList.remove("active");
      }
    }
  });
  if (triggerPreview) {
    renderLiveA4Preview();
  }
}

function showPrintStudioStatus(msgText, isSuccess = true) {
  // 1. Visible Side Feedback (under preset buttons in left panel)
  const sideMsgEl = document.getElementById("print-preset-status-msg");
  if (sideMsgEl) {
    sideMsgEl.textContent = msgText;
    sideMsgEl.style.display = "block";
    sideMsgEl.style.background = isSuccess ? "rgba(16, 185, 129, 0.15)" : "rgba(244, 63, 94, 0.15)";
    sideMsgEl.style.borderColor = isSuccess ? "#10b981" : "#f43f5e";
    sideMsgEl.style.color = isSuccess ? "#10b981" : "#f43f5e";

    if (window._printSideMsgTimer) clearTimeout(window._printSideMsgTimer);
    window._printSideMsgTimer = setTimeout(() => {
      if (sideMsgEl) sideMsgEl.style.display = "none";
    }, 4500);
  }

  // 2. Visible Bottom Feedback (in modal footer right next to guarantee)
  const footerMsgEl = document.getElementById("print-modal-footer-msg");
  const footerTextEl = document.getElementById("print-modal-footer-text");
  if (footerMsgEl && footerTextEl) {
    footerTextEl.textContent = msgText;
    footerMsgEl.style.display = "flex";
    footerMsgEl.style.background = isSuccess ? "rgba(16, 185, 129, 0.15)" : "rgba(244, 63, 94, 0.15)";
    footerMsgEl.style.borderColor = isSuccess ? "#10b981" : "#f43f5e";
    footerMsgEl.style.color = isSuccess ? "#10b981" : "#f43f5e";

    if (window._printFooterMsgTimer) clearTimeout(window._printFooterMsgTimer);
    window._printFooterMsgTimer = setTimeout(() => {
      if (footerMsgEl) footerMsgEl.style.display = "none";
    }, 4500);
  }

  // 3. System Toast for universal notification
  showToast(msgText, isSuccess ? "success" : "error");
}

function initPrintStudio() {
  if (printStudioInitialized) return;
  printStudioInitialized = true;

  // Sheet change
  const sheetSel = document.getElementById("print-sheet-selector");
  if (sheetSel) {
    sheetSel.addEventListener("change", (e) => {
      loadSheetIntoPrintStudio(e.target.value);
    });
  }

  // Preset change
  const presetSel = document.getElementById("print-preset-selector");
  if (presetSel) {
    presetSel.addEventListener("change", (e) => {
      applyPrintPreset(e.target.value);
    });
  }

  // Preset Action Buttons
  document.getElementById("btn-save-current-preset")?.addEventListener("click", saveActivePrintPreset);
  document.getElementById("btn-save-new-preset")?.addEventListener("click", saveNewPrintPreset);
  document.getElementById("btn-delete-preset")?.addEventListener("click", deleteActivePrintPreset);
  document.getElementById("btn-reset-preset-defaults")?.addEventListener("click", resetPrintPresetsToDefault);

  // Orientation toggles
  document.getElementById("btn-orient-landscape")?.addEventListener("click", () => {
    setPrintStudioOrientation("landscape");
  });
  document.getElementById("btn-orient-portrait")?.addEventListener("click", () => {
    setPrintStudioOrientation("portrait");
  });

  // Text Alignment Buttons (Auto, Left, Center, Right)
  ["auto", "left", "center", "right"].forEach(align => {
    document.getElementById(`btn-align-${align}`)?.addEventListener("click", () => {
      setPrintStudioTextAlign(align);
    });
  });

  // Heading Font Size Slider
  const headerFontSlider = document.getElementById("print-header-font-size");
  if (headerFontSlider) {
    headerFontSlider.addEventListener("input", (e) => {
      const val = parseFloat(e.target.value);
      printStudioHeaderFontSize = isNaN(val) ? 10 : val;
      const valDisplay = document.getElementById("val-header-font-size");
      if (valDisplay) valDisplay.textContent = `${e.target.value}pt`;
      renderLiveA4Preview();
    });
  }

  // Heading Row Height Slider
  const headerPadSlider = document.getElementById("print-header-padding");
  if (headerPadSlider) {
    headerPadSlider.addEventListener("input", (e) => {
      const val = parseInt(e.target.value, 10);
      printStudioHeaderPadding = isNaN(val) ? 0 : Math.max(0, val);
      const valDisplay = document.getElementById("val-header-padding");
      if (valDisplay) valDisplay.textContent = `${e.target.value}px`;
      renderLiveA4Preview();
    });
  }

  // Heading Bold Toggle
  const btnHeaderBold = document.getElementById("btn-toggle-header-bold");
  if (btnHeaderBold) {
    btnHeaderBold.addEventListener("click", () => {
      printStudioHeaderBold = !printStudioHeaderBold;
      updateHeaderBoldButtonUI();
      renderLiveA4Preview();
    });
  }

  // Data Row Height / Padding Slider
  const rowPadSlider = document.getElementById("print-row-padding");
  if (rowPadSlider) {
    rowPadSlider.addEventListener("input", (e) => {
      const val = parseInt(e.target.value, 10);
      printStudioRowPadding = isNaN(val) ? 0 : Math.max(0, val);
      const valDisplay = document.getElementById("val-row-padding");
      if (valDisplay) valDisplay.textContent = `${e.target.value}px`;
      renderLiveA4Preview();
    });
  }

  // Total Row Height Slider
  const totalPadSlider = document.getElementById("print-total-padding");
  if (totalPadSlider) {
    totalPadSlider.addEventListener("input", (e) => {
      const val = parseInt(e.target.value, 10);
      printStudioTotalPadding = isNaN(val) ? 0 : Math.max(0, val);
      const valDisplay = document.getElementById("val-total-padding");
      if (valDisplay) valDisplay.textContent = `${e.target.value}px`;
      renderLiveA4Preview();
    });
  }

  // Total Row Font Size Slider
  const totalFontSlider = document.getElementById("print-total-font-size");
  if (totalFontSlider) {
    totalFontSlider.addEventListener("input", (e) => {
      const val = parseFloat(e.target.value);
      printStudioTotalFontSize = isNaN(val) ? 9 : val;
      const valDisplay = document.getElementById("val-total-font-size");
      if (valDisplay) valDisplay.textContent = `${e.target.value}pt`;
      renderLiveA4Preview();
    });
  }

  // Total Row Bold Toggle
  const btnTotalBold = document.getElementById("btn-toggle-total-bold");
  if (btnTotalBold) {
    btnTotalBold.addEventListener("click", () => {
      printStudioTotalBold = !printStudioTotalBold;
      updateTotalBoldButtonUI();
      renderLiveA4Preview();
    });
  }

  // Page Fit & Signature Footer toggles
  document.getElementById("print-auto-fit-toggle")?.addEventListener("change", (e) => {
    printStudioAutoFit = Boolean(e.target.checked);
    renderLiveA4Preview();
  });

  document.getElementById("print-signatures-toggle")?.addEventListener("change", (e) => {
    printStudioShowSignatures = Boolean(e.target.checked);
    renderLiveA4Preview();
  });

  // Body Data Font Size Slider
  const bodyFontSlider = document.getElementById("print-body-font-size");
  if (bodyFontSlider) {
    bodyFontSlider.addEventListener("input", (e) => {
      const val = parseFloat(e.target.value);
      printStudioBodyFontSize = isNaN(val) ? 9 : val;
      const valDisplay = document.getElementById("val-body-font-size");
      if (valDisplay) valDisplay.textContent = `${e.target.value}pt`;
      renderLiveA4Preview();
    });
  }

  document.getElementById("btn-print-equalize-widths")?.addEventListener("click", () => {
    const activeCols = printStudioColumns.filter(c => c.enabled);
    if (activeCols.length > 0) {
      const eq = Math.floor(100 / activeCols.length);
      activeCols.forEach(c => c.currentWidth = eq);
      renderPrintColumnControls();
      renderLiveA4Preview();
      showToast("Selected column widths equalized across 100%!");
    }
  });

  // Zoom select
  document.getElementById("preview-zoom-select")?.addEventListener("change", updatePreviewZoom);

  // Print execution button
  document.getElementById("btn-execute-studio-print")?.addEventListener("click", executeStudioPrint);

  // Automatic isolation when pressing Ctrl+P while Print Studio modal is open
  window.addEventListener("beforeprint", () => {
    const studioModal = document.getElementById("modal-print-studio");
    if (studioModal && studioModal.classList.contains("open") && !document.body.classList.contains("is-printing-from-studio")) {
      prepareStudioPrintDocument();
    }
  });
  window.addEventListener("afterprint", () => {
    cleanupStudioPrintDocument();
  });
}

function updateHeaderBoldButtonUI() {
  const btn = document.getElementById("btn-toggle-header-bold");
  if (!btn) return;
  if (printStudioHeaderBold) {
    btn.classList.add("active");
    btn.innerHTML = `<strong>𝐁 Bold</strong>`;
    btn.style.color = "#38bdf8";
    btn.style.borderColor = "#38bdf8";
  } else {
    btn.classList.remove("active");
    btn.innerHTML = `Regular`;
    btn.style.color = "var(--text-muted)";
    btn.style.borderColor = "var(--border-color)";
  }
}

function updateTotalBoldButtonUI() {
  const btn = document.getElementById("btn-toggle-total-bold");
  if (!btn) return;
  if (printStudioTotalBold) {
    btn.classList.add("active");
    btn.innerHTML = `<strong>𝐁 Bold</strong>`;
    btn.style.color = "#f59e0b";
    btn.style.borderColor = "#f59e0b";
  } else {
    btn.classList.remove("active");
    btn.innerHTML = `Regular`;
    btn.style.color = "var(--text-muted)";
    btn.style.borderColor = "var(--border-color)";
  }
}

function openPrintStudio(sheetType = "daily") {
  initPrintStudio();
  loadSheetIntoPrintStudio(sheetType);
  openModal("modal-print-studio");
  setTimeout(updatePreviewZoom, 150);
}

function loadSheetIntoPrintStudio(sheetType) {
  if (!PRINT_STUDIO_DEFAULTS[sheetType]) sheetType = "daily";
  printStudioActiveSheet = sheetType;

  const sheetSel = document.getElementById("print-sheet-selector");
  if (sheetSel) sheetSel.value = sheetType;

  // Populate presets dropdown
  populatePrintPresetsDropdown(sheetType);

  // Load first / default preset
  const presets = getPrintPresetsForSheet(sheetType);
  if (presets.length > 0) {
    applyPrintPreset(presets[0].id);
  }
}

function getPrintPresetsForSheet(sheetType) {
  const key = `craftflow_print_presets_${sheetType}`;
  try {
    const saved = localStorage.getItem(key);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch (e) { }
  const cfg = PRINT_STUDIO_DEFAULTS[sheetType] || PRINT_STUDIO_DEFAULTS.daily;
  return Array.isArray(cfg && cfg.presets) ? JSON.parse(JSON.stringify(cfg.presets)) : [];
}

function savePrintPresetsForSheet(sheetType, presets) {
  const key = `craftflow_print_presets_${sheetType}`;
  try {
    localStorage.setItem(key, JSON.stringify(presets));
  } catch (e) {
    console.error("Failed saving presets:", e);
  }
}

function populatePrintPresetsDropdown(sheetType) {
  const sel = document.getElementById("print-preset-selector");
  if (!sel) return;

  const presets = getPrintPresetsForSheet(sheetType);
  sel.innerHTML = presets.map(p =>
    `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`
  ).join("");
}

function applyPrintPreset(presetId) {
  const presets = getPrintPresetsForSheet(printStudioActiveSheet);
  const preset = presets.find(p => p.id === presetId) || presets[0];
  if (!preset) return;

  printStudioCurrentPresetId = preset.id;
  const sel = document.getElementById("print-preset-selector");
  if (sel) sel.value = preset.id;

  // Update Orientation
  setPrintStudioOrientation(preset.orientation || "landscape", false);

  // Update Heading Font Size & Bold & Row Height
  printStudioHeaderFontSize = preset.headerFontSize != null ? parseFloat(preset.headerFontSize) : 10;
  printStudioHeaderBold = (preset.headerBold !== false);
  printStudioHeaderPadding = preset.headerPadding != null ? parseInt(preset.headerPadding, 10) : 8;
  const headerFontSlider = document.getElementById("print-header-font-size");
  if (headerFontSlider) headerFontSlider.value = printStudioHeaderFontSize;
  const valHeaderDisplay = document.getElementById("val-header-font-size");
  if (valHeaderDisplay) valHeaderDisplay.textContent = `${printStudioHeaderFontSize}pt`;
  const headerPadSlider = document.getElementById("print-header-padding");
  if (headerPadSlider) headerPadSlider.value = printStudioHeaderPadding;
  const valHeaderPadDisplay = document.getElementById("val-header-padding");
  if (valHeaderPadDisplay) valHeaderPadDisplay.textContent = `${printStudioHeaderPadding}px`;
  updateHeaderBoldButtonUI();

  // Update Data Row Height / Padding
  printStudioRowPadding = preset.rowPadding != null ? parseInt(preset.rowPadding, 10) : 6;
  const rowPadSlider = document.getElementById("print-row-padding");
  if (rowPadSlider) rowPadSlider.value = printStudioRowPadding;
  const valRowDisplay = document.getElementById("val-row-padding");
  if (valRowDisplay) valRowDisplay.textContent = `${printStudioRowPadding}px`;

  // Update Total Row Height / Padding, Font Size & Bold
  printStudioTotalPadding = preset.totalPadding != null ? parseInt(preset.totalPadding, 10) : 8;
  const totalPadSlider = document.getElementById("print-total-padding");
  if (totalPadSlider) totalPadSlider.value = printStudioTotalPadding;
  const valTotalPadDisplay = document.getElementById("val-total-padding");
  if (valTotalPadDisplay) valTotalPadDisplay.textContent = `${printStudioTotalPadding}px`;

  printStudioBodyFontSize = preset.bodyFontSize != null ? parseFloat(preset.bodyFontSize) : 9;
  printStudioTotalFontSize = preset.totalFontSize != null ? parseFloat(preset.totalFontSize) : printStudioBodyFontSize;
  const totalFontSlider = document.getElementById("print-total-font-size");
  if (totalFontSlider) totalFontSlider.value = printStudioTotalFontSize;
  const valTotalFontDisplay = document.getElementById("val-total-font-size");
  if (valTotalFontDisplay) valTotalFontDisplay.textContent = `${printStudioTotalFontSize}pt`;

  printStudioTotalBold = (preset.totalBold !== false);
  updateTotalBoldButtonUI();

  // Update Body Data Font Size
  const bodyFontSlider = document.getElementById("print-body-font-size");
  if (bodyFontSlider) bodyFontSlider.value = printStudioBodyFontSize;
  const valBodyDisplay = document.getElementById("val-body-font-size");
  if (valBodyDisplay) valBodyDisplay.textContent = `${printStudioBodyFontSize}pt`;

  // Update Table Text Alignment (Auto, Left, Center, Right)
  setPrintStudioTextAlign(preset.textAlign || "auto", false);

  // Update Auto Fit & Signature Footer
  printStudioAutoFit = (preset.autoFit !== false);
  const autoFitChk = document.getElementById("print-auto-fit-toggle");
  if (autoFitChk) autoFitChk.checked = printStudioAutoFit;

  printStudioShowSignatures = (preset.showSignatures !== false);
  const sigChk = document.getElementById("print-signatures-toggle");
  if (sigChk) sigChk.checked = printStudioShowSignatures;

  // Build Column List
  const baseCols = PRINT_STUDIO_DEFAULTS[printStudioActiveSheet].columns;
  printStudioColumns = baseCols.map(base => {
    const saved = preset.columns ? preset.columns.find(c => c.id === base.id) : null;
    return {
      ...base,
      enabled: saved ? Boolean(saved.enabled) : base.enabled,
      currentWidth: saved && saved.width ? parseInt(saved.width, 10) : base.defaultWidth,
      bold: saved && saved.bold != null ? Boolean(saved.bold) : (base.id === "style_code")
    };
  });

  renderPrintColumnControls();
  renderLiveA4Preview();
}

function setPrintStudioOrientation(orientation, triggerPreview = true) {
  printStudioOrientation = orientation;
  const btnLand = document.getElementById("btn-orient-landscape");
  const btnPort = document.getElementById("btn-orient-portrait");
  const previewPaper = document.getElementById("a4-sheet-preview");

  if (orientation === "landscape") {
    btnLand?.classList.add("active");
    btnPort?.classList.remove("active");
    previewPaper?.classList.remove("portrait");
    previewPaper?.classList.add("landscape");
  } else {
    btnPort?.classList.add("active");
    btnLand?.classList.remove("active");
    previewPaper?.classList.remove("landscape");
    previewPaper?.classList.add("portrait");
  }

  if (triggerPreview) {
    renderLiveA4Preview();
  }
}

function saveActivePrintPreset() {
  const presets = getPrintPresetsForSheet(printStudioActiveSheet);
  const idx = presets.findIndex(p => p.id === printStudioCurrentPresetId);
  const currentObj = {
    id: printStudioCurrentPresetId || "default",
    name: idx >= 0 ? presets[idx].name : "Custom Alignment",
    orientation: printStudioOrientation,
    textAlign: printStudioTextAlign,
    headerFontSize: printStudioHeaderFontSize,
    headerBold: printStudioHeaderBold,
    headerPadding: printStudioHeaderPadding,
    rowPadding: printStudioRowPadding,
    totalPadding: printStudioTotalPadding,
    totalFontSize: printStudioTotalFontSize,
    totalBold: printStudioTotalBold,
    bodyFontSize: printStudioBodyFontSize,
    autoFit: printStudioAutoFit,
    showSignatures: printStudioShowSignatures,
    columns: printStudioColumns.map(c => ({
      id: c.id,
      enabled: Boolean(c.enabled),
      width: parseInt(c.currentWidth, 10) || c.defaultWidth,
      bold: Boolean(c.bold)
    }))
  };
  if (idx >= 0) presets[idx] = currentObj;
  else presets.push(currentObj);

  savePrintPresetsForSheet(printStudioActiveSheet, presets);
  populatePrintPresetsDropdown(printStudioActiveSheet);
  const sel = document.getElementById("print-preset-selector");
  if (sel) sel.value = currentObj.id;
  showPrintStudioStatus(`Alignment "${currentObj.name}" saved!`, true);
}

function saveNewPrintPreset() {
  const name = prompt("Enter a name for this new print alignment preset:", "Custom Alignment");
  if (!name || !name.trim()) return;
  const presets = getPrintPresetsForSheet(printStudioActiveSheet);
  const newId = "preset_" + Date.now();
  const newPreset = {
    id: newId,
    name: name.trim(),
    orientation: printStudioOrientation,
    textAlign: printStudioTextAlign,
    headerFontSize: printStudioHeaderFontSize,
    headerBold: printStudioHeaderBold,
    headerPadding: printStudioHeaderPadding,
    rowPadding: printStudioRowPadding,
    totalPadding: printStudioTotalPadding,
    totalFontSize: printStudioTotalFontSize,
    totalBold: printStudioTotalBold,
    bodyFontSize: printStudioBodyFontSize,
    autoFit: printStudioAutoFit,
    showSignatures: printStudioShowSignatures,
    columns: printStudioColumns.map(c => ({
      id: c.id,
      enabled: Boolean(c.enabled),
      width: parseInt(c.currentWidth, 10) || c.defaultWidth,
      bold: Boolean(c.bold)
    }))
  };
  presets.push(newPreset);
  savePrintPresetsForSheet(printStudioActiveSheet, presets);
  printStudioCurrentPresetId = newId;
  populatePrintPresetsDropdown(printStudioActiveSheet);
  const sel = document.getElementById("print-preset-selector");
  if (sel) sel.value = newId;
  showPrintStudioStatus(`New preset "${newPreset.name}" created!`, true);
}

function deleteActivePrintPreset() {
  const presets = getPrintPresetsForSheet(printStudioActiveSheet);
  if (presets.length <= 1) {
    showPrintStudioStatus("Cannot delete the last remaining preset.", false);
    return;
  }
  const target = presets.find(p => p.id === printStudioCurrentPresetId);
  if (!target) return;
  if (!confirm(`Delete alignment preset "${target.name}"?`)) return;

  const remaining = presets.filter(p => p.id !== target.id);
  savePrintPresetsForSheet(printStudioActiveSheet, remaining);
  populatePrintPresetsDropdown(printStudioActiveSheet);
  applyPrintPreset(remaining[0].id);
  showPrintStudioStatus(`Deleted preset "${target.name}".`, true);
}

function resetPrintPresetsToDefault() {
  const key = `craftflow_print_presets_${printStudioActiveSheet}`;
  try { localStorage.removeItem(key); } catch (e) { }
  populatePrintPresetsDropdown(printStudioActiveSheet);
  const presets = getPrintPresetsForSheet(printStudioActiveSheet);
  if (presets.length > 0) {
    applyPrintPreset(presets[0].id);
  }
  showPrintStudioStatus("Reset presets & widths to factory defaults.", true);
}

function renderPrintColumnControls() {
  const container = document.getElementById("print-columns-list-container");
  if (!container) return;

  const activeCols = printStudioColumns.filter(c => c.enabled);
  const totalWidth = activeCols.reduce((s, c) => s + (Number(c.currentWidth) || 0), 0) || 1;
  const badge = document.getElementById("preview-col-count-badge");
  if (badge) badge.textContent = `${activeCols.length} Columns Selected`;

  container.innerHTML = printStudioColumns.map((col, idx) => {
    const pct = col.enabled ? Math.round(((Number(col.currentWidth) || 0) / totalWidth) * 100) : 0;
    return `
      <div class="print-col-item ${col.enabled ? "" : "is-disabled"}">
        <div class="print-col-meta">
          <input type="checkbox" id="pcol-chk-${idx}" ${col.enabled ? "checked" : ""} onchange="togglePrintStudioColumn(${idx}, this.checked)">
          <label for="pcol-chk-${idx}" title="${escapeHtml(col.label)}">${escapeHtml(col.label)}</label>
        </div>
        <div class="print-col-width-box">
          <button type="button" class="btn-col-bold-toggle ${col.bold ? "active" : ""}" ${col.enabled ? "" : "disabled"} onclick="togglePrintStudioColBold(${idx})" title="Toggle Bold Text">B</button>
          <input type="range" class="print-col-slider" min="3" max="40" value="${Number(col.currentWidth) || col.defaultWidth}" ${col.enabled ? "" : "disabled"} oninput="updatePrintStudioColWidth(${idx}, this.value)">
          <input type="number" class="print-col-num-input" min="3" max="40" value="${Number(col.currentWidth) || col.defaultWidth}" ${col.enabled ? "" : "disabled"} onchange="updatePrintStudioColWidth(${idx}, this.value)">
          <span class="print-col-pct">${pct}%</span>
        </div>
      </div>
    `;
  }).join("");
}

window.togglePrintStudioColumn = function (idx, checked) {
  if (!printStudioColumns[idx]) return;
  printStudioColumns[idx].enabled = Boolean(checked);
  renderPrintColumnControls();
  renderLiveA4Preview();
};

window.togglePrintStudioColBold = function (idx) {
  if (!printStudioColumns[idx]) return;
  printStudioColumns[idx].bold = !Boolean(printStudioColumns[idx].bold);
  renderPrintColumnControls();
  renderLiveA4Preview();
};

window.updatePrintStudioColWidth = function (idx, val) {
  if (!printStudioColumns[idx]) return;
  const num = Math.max(3, Math.min(40, parseInt(val, 10) || printStudioColumns[idx].defaultWidth));
  printStudioColumns[idx].currentWidth = num;
  renderPrintColumnControls();
  renderLiveA4Preview();
};

function updatePreviewZoom() {
  const previewPaper = document.getElementById("a4-sheet-preview");
  const viewport = document.getElementById("preview-paper-viewport");
  const zoomSel = document.getElementById("preview-zoom-select");
  if (!previewPaper || !zoomSel) return;

  const val = zoomSel.value;
  let scale = 0.9;
  if (val === "fit" && viewport) {
    const availW = Math.max(320, viewport.clientWidth - 48);
    const paperW = previewPaper.offsetWidth || 1000;
    scale = Math.min(1, +(availW / paperW).toFixed(2));
  } else {
    scale = parseFloat(val) || 0.9;
  }
  previewPaper.style.transform = `scale(${scale})`;
}

function getActiveWagesPrintSheetType() {
  if (typeof _wagesActiveSubTab !== "string") return "wages_sheet";
  if (_wagesActiveSubTab === "all") return "wages_all";
  if (_wagesActiveSubTab === "joint") return "wages_joint";
  if (_wagesActiveSubTab === "advances") return "wages_advances";
  return "wages_sheet";
}

function getPrintStudioSheetData(sheetType, enabledColIds = []) {
  const numericCols = new Set([
    "cut_qty", "received_qty", "balance_from_stock", "balance_stock",
    "dispatch_from_hemb", "dispatch_hemb", "balance_from_hemb", "balance_hemb",
    "total_balance", "pcs_qty", "rate", "total", "prod_pcs_qty", "carigar_rate", "commission", "rate_total",
    "expected_qty", "dispatch_qty",
    "cutting_qty", "contractor_rate", "karigar_rate", "commission_pc", "commission_total", "cariger_amount",
    "other_rec_pcs", "deduction_pcs", "balance_pcs", "styles_count", "total_pcs",
    "total_commission", "cont_comm", "cariger_plus_cont", "head_comm", "advance_net", "net_payable",
    "assigned_pcs", "remaining_pcs", "amount"
  ]);
  const totals = {};
  let rows = [];
  const meta = { dynamicTitle: "", summaryBarHtml: "" };

  if (sheetType === "master") {
    const list = (typeof getFilteredMasterInventory === "function")
      ? getFilteredMasterInventory()
      : (window.db?.getMasterInventory ? window.db.getMasterInventory() : []);
    rows = list.map((m, i) => ({
      sr_no: m.sr_no || (i + 1),
      style_code: m.style_code || "",
      category: m.category || "",
      cut_qty: Number(m.cut_qty) || 0,
      received_qty: Number(m.received_qty) || 0,
      balance_from_stock: Number(m.balance_from_stock) || 0,
      date_receive: m.date_receive || "-",
      challan_rec: m.challan_rec || "-",
      dispatch_from_hemb: Number(m.dispatch_from_hemb) || 0,
      balance_from_hemb: Number(m.balance_from_hemb) || 0,
      total_balance: Number(m.total_balance) || 0,
      date_dispatch: m.date_dispatch || "-",
      challan_dis: m.challan_dis || "-"
    }));
  } else if (sheetType === "distribution") {
    const activePeriod = (typeof getActiveDistributionPeriod === "function") ? getActiveDistributionPeriod() : "all";
    const query = (document.getElementById("search-dist-input")?.value || "").trim();
    const contFilterVal = (document.getElementById("filter-dist-contractor")?.value || "").toLowerCase().trim();
    const floorFilterVal = (document.getElementById("filter-dist-floor")?.value || "").toLowerCase().trim();
    const itemFilterVal = (document.getElementById("filter-dist-item")?.value || "").toLowerCase().trim();
    let list = window.db?.getWorkDistribution ? window.db.getWorkDistribution() : [];
    if (!query && activePeriod && activePeriod !== "all") {
      list = list.filter(e => (e.period || "").trim().toLowerCase() === activePeriod.trim().toLowerCase());
    }
    if (query || contFilterVal || floorFilterVal || itemFilterVal) {
      list = list.filter(item => {
        const qMatch = matchesMultiStyleSearch(query, [
          item.style_code, item.contractor_name, item.item, item.floor, item.period, item.dist_date, item.remarks
        ]);
        let cMatch = true;
        if (contFilterVal) {
          cMatch = contFilterVal === "joint"
            ? (item.contractor_name || "").includes("/")
            : (item.contractor_name || "").toLowerCase().includes(contFilterVal);
        }
        const fMatch = !floorFilterVal || (item.floor || "").toLowerCase() === floorFilterVal;
        const iMatch = !itemFilterVal || (item.item || "").toLowerCase() === itemFilterVal;
        return qMatch && cMatch && fMatch && iMatch;
      });
    }
    rows = list.map((w, i) => ({
      sr_no: w.sr_no || (i + 1),
      style_code: w.style_code || "",
      contractor_name: w.contractor_name || "-",
      pcs_qty: Number(w.pcs_qty) || 0,
      rate: Number(w.rate) || 0,
      item: w.item || "SHIRT",
      floor: w.floor || "-",
      total: Number(w.total_amount != null ? w.total_amount : ((Number(w.pcs_qty) || 0) * (Number(w.rate) || 0))),
      period: w.period || "-",
      remarks: w.remarks || "-"
    }));
  } else if (sheetType === "payment") {
    const activePeriod = (typeof getActiveRateApprovalPeriod === "function") ? getActiveRateApprovalPeriod() : "all";
    const query = (document.getElementById("payment-search-input")?.value || "").trim();
    const channelFilter = document.getElementById("filter-payment-channel")?.value || "";
    const statusFilter = document.getElementById("filter-payment-status")?.value || "";
    const contractorFilter = (document.getElementById("filter-payment-contractor")?.value || "").toLowerCase().trim();
    let list = window.db?.getPaymentSheets ? window.db.getPaymentSheets().slice() : [];
    if (!query && activePeriod && activePeriod !== "all") {
      list = list.filter(p => (p.period || "").trim().toLowerCase() === activePeriod.trim().toLowerCase());
    }
    if (query || channelFilter || statusFilter || contractorFilter) {
      list = list.filter(item => {
        const qMatch = matchesMultiStyleSearch(query, [
          item.style_code, item.contractor_name, item.working || item.category,
          item.remarks_1 || item.remarks, item.remarks_2 || item.status_remarks,
          item.target_floor, item.period
        ]);
        const cMatch = !channelFilter || item.payment_channel === channelFilter;
        const rem2 = (item.remarks_2 || item.status_remarks || item.status || "").toLowerCase();
        const totBal = item.total_balance != null ? item.total_balance : 0;
        let sMatch = true;
        if (statusFilter === "close") sMatch = rem2.includes("close") || totBal === 0;
        else if (statusFilter === "deduction") sMatch = rem2.includes("deduction");
        else if (statusFilter === "balance") sMatch = totBal > 0;
        const contMatch = !contractorFilter || (item.contractor_name || "").toLowerCase() === contractorFilter;
        return qMatch && cMatch && sMatch && contMatch;
      });
    }
    list.sort((a, b) =>
      ((parseInt(a.sr_no, 10) || parseInt(a.id, 10) || 0) - (parseInt(b.sr_no, 10) || parseInt(b.id, 10) || 0)) ||
      ((parseInt(a.id, 10) || 0) - (parseInt(b.id, 10) || 0))
    );
    rows = list.map((p, i) => ({
      sr_no: p.sr_no || (i + 1),
      style_code: p.style_code || "",
      working: p.working || p.category || "SHIRT",
      contractor_name: p.contractor_name || "-",
      rate: Number(p.rate_per_pc || p.fix_rate || p.rate || 0),
      cut_qty: Number(p.cut_qty) || 0,
      prod_pcs_qty: Number(p.prod_pcs_qty) || 0,
      carigar_rate: Number(p.carigar_rate) || 0,
      commission: Number(p.commission) || 0,
      rate_total: Number(p.rate_total || 0),
      remarks: p.remarks_1 || p.remarks || "-",
      balance_stock: Number(p.balance_from_stock || 0),
      balance_hemb: Number(p.balance_from_hemb || 0),
      total_balance: Number(p.total_balance || 0),
      period: p.period || "-"
    }));
  } else if (sheetType === "pending_styles") {
    const list = (typeof getFilteredPendingStyles === "function")
      ? getFilteredPendingStyles().list
      : (window.db?.getPendingStylesPipeline ? window.db.getPendingStylesPipeline().filter(r => !r.is_resolved && r.stage !== "resolved") : []);
    const stageLabels = {
      not_received: "Not Received Yet",
      no_challan: "0 Stock Challan",
      dispatched_ready: "Challan Sent",
      resolved: "Resolved",
      manual_hold: "Manual Pending"
    };
    rows = list.map((item, i) => ({
      sr_no: i + 1,
      stage: stageLabels[item.stage] || "Pending",
      style_code: item.style_code || "",
      category: item.category || "Shirt",
      contractor_name: item.contractor_name || "Unassigned",
      ref_date: item.floor ? `${item.ref_date || "-"}\nFl:\u00A0${item.floor}` : (item.ref_date || "-"),
      expected_qty: Number(item.expected_qty) || 0,
      received_qty: Number(item.received_qty) || 0,
      dispatch_qty: Number(item.dispatch_qty) || 0,
      remarks: item.remarks || "-"
    }));
  } else if (sheetType === "wages_sheet") {
    const period = (typeof getActiveWagesPeriod === "function" ? getActiveWagesPeriod() : "") || "";
    const searchQuery = (document.getElementById("wages-search-input")?.value || "").trim();
    let activeContName = (typeof _wagesActiveSubTab === "string" && _wagesActiveSubTab.startsWith("contractor:"))
      ? _wagesActiveSubTab.slice("contractor:".length)
      : "";
    const allSummaryList = window.db?.getAllContractorsWagesSummary ? window.db.getAllContractorsWagesSummary(period) : [];
    if (!activeContName && allSummaryList.length > 0) {
      activeContName = allSummaryList[0].contractor_name;
    }
    const splitRowsPeriod = window.db?.getContractorPaySplits ? window.db.getContractorPaySplits(period) : [];
    const list = activeContName && window.db?.getContractorPaySplits
      ? window.db.getContractorPaySplits(period, activeContName).filter(r =>
          matchesMultiStyleSearch(searchQuery, [r.style_code, r.category, r.remarks, r.contractor_name])
        )
      : [];

    rows = list.map((r, i) => {
      const m = window.db.computeContractorPayRowMetrics(r, splitRowsPeriod);
      return {
        sr_no: i + 1,
        style_code: r.style_code || "",
        category: r.category || "SHIRT",
        cutting_qty: Number(m.cuttingQty) || 0,
        pcs_qty: Number(m.pcsQty) || 0,
        contractor_rate: Number(m.contractorRate) || 0,
        karigar_rate: Number(m.karigarRate) || 0,
        commission_pc: Number((m.commPerPc || 0).toFixed(2)),
        commission_total: Math.round(Number(m.commissionTotalRaw) || 0),
        cariger_amount: Math.round(Number(m.carigerAmount) || 0),
        other_rec_pcs: Number(m.otherRecPcs) || 0,
        deduction_pcs: Number(m.deductionPcs) || 0,
        balance_pcs: Number(m.balancePcs) || 0,
        remarks: r.remarks || "-"
      };
    });

    meta.dynamicTitle = `${activeContName ? activeContName.toUpperCase() + " — " : ""}WAGES SHEET (${period || "CURRENT PERIOD"})`;
  } else if (sheetType === "wages_all") {
    const period = (typeof getActiveWagesPeriod === "function" ? getActiveWagesPeriod() : "") || "";
    const searchQuery = (document.getElementById("wages-search-input")?.value || "").trim();
    const list = window.db?.getAllContractorsWagesSummary
      ? window.db.getAllContractorsWagesSummary(period).filter(r =>
          matchesMultiStyleSearch(searchQuery, [r.contractor_name], { hasStyleCode: false })
        )
      : [];
    rows = list.map((c, i) => ({
      sr_no: i + 1,
      contractor_name: c.contractor_name || "-",
      styles_count: Number(c.stylesCount) || 0,
      total_pcs: Number(c.totalPcs) || 0,
      cariger_amount: Math.round(Number(c.totalCarigerAmount) || 0),
      total_commission: Math.round(Number(c.totalCommission) || 0),
      comm_pct: c.isMixedPct ? "Mixed" : `${c.contPct}/${c.headPct}%`,
      cont_comm: Math.round(Number(c.contractorComm60) || 0),
      cariger_plus_cont: Math.round(Number(c.carigerPlus60) || 0),
      head_comm: Math.round(Number(c.headComm40) || 0),
      advance_net: Math.round((c.advanceReturned || 0) - (c.advanceGiven || 0) - (c.extraDeduction || 0)),
      net_payable: Math.round(Number(c.netPayable) || 0)
    }));
    meta.dynamicTitle = `ALL CONTRACTORS WAGES SUMMARY (${period || "CURRENT PERIOD"})`;
  } else if (sheetType === "wages_joint") {
    const period = (typeof getActiveWagesPeriod === "function" ? getActiveWagesPeriod() : "") || "";
    const searchQuery = (document.getElementById("wages-search-input")?.value || "").trim();
    const list = (typeof getJointPaymentEntriesForPeriod === "function")
      ? getJointPaymentEntriesForPeriod(period).filter(j =>
          matchesMultiStyleSearch(searchQuery, [j.style_code, j.raw_contractor, j.category])
        )
      : [];
    rows = list.map((j, i) => ({
      sr_no: i + 1,
      style_code: j.style_code || "",
      category: j.category || "SHIRT",
      raw_contractor: j.raw_contractor || "-",
      cutting_qty: Number(j.cutting_qty) || 0,
      prod_pcs_qty: Number(j.prod_pcs_qty) || 0,
      assigned_pcs: Number(j.assignedPcs) || 0,
      remaining_pcs: Number(j.remainingPcs) || 0,
      status: j.splitsCount === 0 ? "Pending Split" : (j.remainingPcs === 0 ? `Complete (${j.splitsCount} Cont)` : `${j.splitsCount} Cont (${j.remainingPcs} Rem)`)
    }));
    meta.dynamicTitle = `JOINT / SPLIT STYLES SHEET (${period || "CURRENT PERIOD"})`;
  } else if (sheetType === "wages_advances") {
    const period = (typeof getActiveWagesPeriod === "function" ? getActiveWagesPeriod() : "") || "";
    const searchQuery = (document.getElementById("wages-search-input")?.value || "").trim();
    const list = window.db?.getContractorAdvances
      ? window.db.getContractorAdvances(period).filter(a =>
          matchesMultiStyleSearch(searchQuery, [a.contractor_name, a.notes, a.entry_date], { hasStyleCode: false })
        )
      : [];
    rows = list.map((a, i) => ({
      sr_no: i + 1,
      entry_date: a.entry_date || "-",
      contractor_name: a.contractor_name || "-",
      entry_type: a.entry_type === "return" ? "Return to Head" : (a.entry_type === "deduction" ? "Extra Deduction" : "Advance Given"),
      amount: Math.round(Number(a.amount) || 0),
      remarks: a.notes || "-"
    }));
    meta.dynamicTitle = `ADVANCE & RETURN LEDGER (${period || "CURRENT PERIOD"})`;
  } else {
    const list = (typeof getFilteredDailyStyles === "function")
      ? getFilteredDailyStyles().list
      : (window.db?.getFinalStyles ? window.db.getFinalStyles() : []);
    rows = list.map((f, i) => ({
      sr_no: f.s_no || (i + 1),
      style_code: f.style_code || "",
      category: f.category || "Shirt",
      contractor: f.contractor_name || "-",
      cut_qty: Number(f.cut_qty) || 0,
      received_qty: Number(f.received_qty) || 0,
      balance_stock: Number(f.balance_from_stock) || 0,
      dispatch_hemb: Number(f.dispatch_from_hemb) || 0,
      balance_hemb: Number(f.balance_from_hemb) || 0,
      remarks: f.remarks || f.time_remarks || "-"
    }));
  }

  numericCols.forEach(colId => {
    if (rows.some(r => r[colId] !== undefined)) {
      totals[colId] = rows.reduce((sum, r) => sum + (Number(r[colId]) || 0), 0);
    }
  });

  return { rows, totals, numericCols, meta };
}

function renderLiveA4Preview() {
  const previewContainer = document.getElementById("a4-sheet-preview");
  if (!previewContainer) return;

  const sheetCfg = PRINT_STUDIO_DEFAULTS[printStudioActiveSheet] || PRINT_STUDIO_DEFAULTS.daily;
  const activeCols = printStudioColumns.filter(c => c.enabled);
  const totalWidth = activeCols.reduce((s, c) => s + (Number(c.currentWidth) || 0), 0) || 1;
  const colsWithEffectiveWidth = activeCols.map(c => ({
    ...c,
    effectiveWidth: printStudioAutoFit ? (((Number(c.currentWidth) || 0) / totalWidth) * 100).toFixed(2) : (Number(c.currentWidth) || 10)
  }));

  const { rows, totals, numericCols, meta } = getPrintStudioSheetData(printStudioActiveSheet, activeCols.map(c => c.id));
  const nowStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const dateStr = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const headerTitle = (meta && meta.dynamicTitle) ? meta.dynamicTitle : sheetCfg.title;

  const headerHtml = `
    <div class="print-strip-header">
      <div style="font-size: 7.5pt; font-weight: 700;">Time: ${escapeHtml(nowStr)}</div>
      <div style="font-size: 9.5pt; font-weight: 900; text-transform: uppercase; letter-spacing: 0.03em;">Hand Embroidery — ${escapeHtml(headerTitle)}</div>
      <div style="font-size: 7.5pt; font-weight: 700;">Date: ${escapeHtml(dateStr)}</div>
    </div>
  `;

  const headerStyle = `font-size: ${printStudioHeaderFontSize}pt !important; font-weight: ${printStudioHeaderBold ? "900" : "600"}; padding: ${printStudioHeaderPadding}px 3px !important;`;

  const tableHtml = `
    <table class="print-render-table">
      <thead>
        <tr>
          ${colsWithEffectiveWidth.map(col => `<th style="width: ${col.effectiveWidth}%; ${headerStyle}">${escapeHtml(col.label)}</th>`).join("")}
        </tr>
      </thead>
      <tbody>
        ${rows.map((row, rIdx) => `
          <tr>
            ${colsWithEffectiveWidth.map(col => {
    const align = printStudioTextAlign === "auto" ? (col.align || "left") : printStudioTextAlign;
    const isNum = numericCols.has(col.id);
    const fw = col.bold ? "800" : (isNum ? "600" : "500");
    const extraStyle = `text-align: ${align}; font-weight: ${fw}; ${isNum ? "font-family: monospace;" : ""}`;
    const rawVal = row[col.id];
    const cellContent = (col.id === "sr_no")
      ? (rawVal || (rIdx + 1))
      : (isNum ? Number(rawVal || 0).toLocaleString() : escapeHtml(rawVal != null && rawVal !== "" ? String(rawVal) : "-").replace(/\r?\n/g, "<br>"));

    if (col.id === "remarks") {
      const rawText = String(rawVal || "").trim();
      if (!rawText || rawText === "-") {
        return `<td class="print-remarks-td" data-col="remarks" style="${extraStyle} font-size: ${printStudioBodyFontSize}pt !important; padding: ${printStudioRowPadding}px 3px !important; line-height: 1.15; border: 1px solid #475569; color: #000000; background: #ffffff; vertical-align: middle;">-</td>`;
      }

      // Check if text is multiple lines or long enough to wrap into 2 lines
      const isDoubleLine = rawText.includes("\n") || rawText.includes("\r") || rawText.length > 16;
      const formattedHtml = escapeHtml(rawText).replace(/\r?\n/g, "<br>");

      if (isDoubleLine) {
        // Text spans double lines: scale font down so 2 lines fit in the exact same physical height as 1 regular line
        const compactFontSize = Math.max(4.5, +(printStudioBodyFontSize * 0.62).toFixed(1));
        return `
                    <td class="print-remarks-td" data-col="remarks" style="${extraStyle} padding: 0px 3px !important; border: 1px solid #475569; color: #000000; background: #ffffff; vertical-align: middle;">
                      <div class="print-remarks-container" style="font-size: ${compactFontSize}pt !important; line-height: 0.92 !important; letter-spacing: -0.01em; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; max-height: 100%; word-break: break-word;">
                        ${formattedHtml}
                      </div>
                    </td>
                  `;
      } else {
        return `
                    <td class="print-remarks-td" data-col="remarks" style="${extraStyle} font-size: ${printStudioBodyFontSize}pt !important; padding: ${printStudioRowPadding}px 3px !important; line-height: 1.15; border: 1px solid #475569; color: #000000; background: #ffffff; vertical-align: middle;">
                      ${formattedHtml}
                    </td>
                  `;
      }
    }

    return `<td style="${extraStyle} font-size: ${printStudioBodyFontSize}pt !important; padding: ${printStudioRowPadding}px 3px !important; line-height: 1.15; border: 1px solid #475569; color: #000000; background: #ffffff; vertical-align: middle;">${cellContent}</td>`;
  }).join("")}
          </tr>
        `).join("")}
      </tbody>
      <tfoot>
        <tr class="print-total-row" style="height: ${Math.ceil(printStudioTotalFontSize * 1.333 * 1.15 + (printStudioTotalPadding * 2) + 2)}px !important;">
          ${colsWithEffectiveWidth.map((col, idx) => {
    const totAlign = printStudioTextAlign === 'auto' ? (idx === 0 ? 'center' : col.align) : printStudioTextAlign;
    const isColBold = Boolean(col.bold);
    const baseBold = printStudioTotalBold ? '900' : '600';
    const fontWeight = (idx === 0) ? (printStudioTotalBold ? '900' : '600') : (printStudioTotalBold ? '900' : (isColBold ? '800' : '500'));
    const totalRowHeightStyle = `height: ${Math.ceil(printStudioTotalFontSize * 1.333 * 1.15 + (printStudioTotalPadding * 2) + 2)}px !important; line-height: 1.15 !important; vertical-align: middle !important;`;
    if (idx === 0) {
      const srFont = Number(col.effectiveWidth) < 6.5 ? Math.min(printStudioTotalFontSize, 8) : printStudioTotalFontSize;
      return `<td style="text-align: ${totAlign}; font-weight: ${baseBold}; font-size: ${srFont}pt !important; padding: ${printStudioTotalPadding}px 2px !important; white-space: nowrap !important; word-break: normal !important; letter-spacing: -0.03em; ${totalRowHeightStyle} border: 1.5px solid #000000; background: #e2e8f0; color: #000000;">TOTAL</td>`;
    }
    if (col.id === "style_code") {
      return `<td style="text-align: ${totAlign}; font-weight: ${fontWeight}; font-size: ${printStudioTotalFontSize}pt !important; padding: ${printStudioTotalPadding}px 4px !important; ${totalRowHeightStyle} border: 1.5px solid #000000; background: #e2e8f0; color: #000000;">${rows.length} Styles</td>`;
    }
    if (col.id === "contractor_name" && !colsWithEffectiveWidth.some(c => c.id === "style_code")) {
      return `<td style="text-align: ${totAlign}; font-weight: ${fontWeight}; font-size: ${printStudioTotalFontSize}pt !important; padding: ${printStudioTotalPadding}px 4px !important; ${totalRowHeightStyle} border: 1.5px solid #000000; background: #e2e8f0; color: #000000;">${rows.length} ${printStudioActiveSheet === "wages_all" ? "Contractors" : "Entries"}</td>`;
    }
    if (totals[col.id] != null) {
      const currencyTotalCols = new Set(["total", "cariger_amount", "total_commission", "cont_comm", "cariger_plus_cont", "head_comm", "advance_net", "net_payable", "amount", "commission_total"]);
      const formattedVal = currencyTotalCols.has(col.id)
        ? `${totals[col.id] < 0 ? "-" : ""}Rs. ${Math.abs(Math.round(totals[col.id])).toLocaleString()}`
        : totals[col.id].toLocaleString();
      return `<td style="text-align: ${totAlign}; font-weight: ${fontWeight}; font-family: monospace; font-size: ${printStudioTotalFontSize}pt !important; padding: ${printStudioTotalPadding}px 4px !important; ${totalRowHeightStyle} border: 1.5px solid #000000; background: #e2e8f0; color: #000000;">${formattedVal}</td>`;
    }
    return `<td style="border: 1.5px solid #000000; background: #e2e8f0; padding: ${printStudioTotalPadding}px 4px !important; font-size: ${printStudioTotalFontSize}pt !important; ${totalRowHeightStyle}"></td>`;
  }).join("")}
        </tr>
      </tfoot>
    </table>
  `;

  const signaturesHtml = printStudioShowSignatures
    ? `
      <div class="print-signatures-footer">
        <div class="print-signature-col">
          <div class="print-signature-line"></div>
          <div class="print-signature-label">Prepared By</div>
        </div>
        <div class="print-signature-col">
          <div class="print-signature-line"></div>
          <div class="print-signature-label">Contractor Head</div>
        </div>
        <div class="print-signature-col">
          <div class="print-signature-line"></div>
          <div class="print-signature-label">Contractor</div>
        </div>
      </div>
    `
    : "";

  // Single-line header strip, table, and single-line bottom signatures row
  previewContainer.innerHTML = headerHtml + tableHtml + signaturesHtml;

  // Post-render remarks auto-fit guard: ensure no remarks cell stretches row height beyond single-line height
  adjustRemarksRowHeights(previewContainer);
}

function adjustRemarksRowHeights(container) {
  if (!container) return;
  const rows = Array.from(container.querySelectorAll(".print-render-table tbody tr"));
  if (rows.length === 0) return;

  // Enforce same height on single-line and double-line rows across the table
  const twoLineMinPx = Math.ceil(printStudioBodyFontSize * 1.333 * 1.18 * 2 + (printStudioRowPadding * 2) + 2);
  let measuredMax = 0;

  rows.forEach(tr => {
    const h = tr.getBoundingClientRect ? tr.getBoundingClientRect().height : (tr.offsetHeight || 0);
    if (h > measuredMax && h <= twoLineMinPx + 14) {
      measuredMax = h;
    }
  });

  const targetRowHeight = Math.max(twoLineMinPx, Math.ceil(measuredMax));

  rows.forEach(tr => {
    const remarksTd = tr.querySelector(".print-remarks-td");
    if (remarksTd) {
      const remarksDiv = remarksTd.querySelector(".print-remarks-container");
      const remarksHeight = remarksTd.clientHeight || remarksTd.offsetHeight || 0;

      if (!remarksDiv && remarksTd.textContent.trim() && remarksHeight > (targetRowHeight + 2)) {
        const text = remarksTd.innerHTML;
        const compactFontSize = Math.max(4.5, +(printStudioBodyFontSize * 0.62).toFixed(1));
        remarksTd.style.setProperty("padding", "0px 3px", "important");
        remarksTd.innerHTML = `
          <div class="print-remarks-container" style="font-size: ${compactFontSize}pt !important; line-height: 0.92 !important; letter-spacing: -0.01em; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; max-height: 100%; word-break: break-word;">
            ${text}
          </div>
        `;
      }

      const activeDiv = remarksTd.querySelector(".print-remarks-container");
      if (activeDiv) {
        let currentPt = parseFloat(activeDiv.style.fontSize) || +(printStudioBodyFontSize * 0.62).toFixed(1);
        let count = 0;
        while (count < 5 && (tr.clientHeight || tr.offsetHeight) > (targetRowHeight + 2) && currentPt > 4.2) {
          currentPt = +(currentPt - 0.4).toFixed(1);
          activeDiv.style.setProperty("font-size", `${currentPt}pt`, "important");
          count++;
        }
      }
    }

    tr.style.setProperty("height", `${targetRowHeight}px`, "important");
    tr.querySelectorAll("td").forEach(td => {
      td.style.setProperty("height", `${targetRowHeight}px`, "important");
      td.style.setProperty("min-height", `${targetRowHeight}px`, "important");
    });
  });
}

function prepareStudioPrintDocument() {
  const previewContent = document.getElementById("a4-sheet-preview")?.innerHTML;
  const printRoot = document.getElementById("print-studio-paper-root");
  if (!previewContent || !printRoot) return false;

  let dynStyle = document.getElementById("print-studio-dynamic-page-style");
  if (!dynStyle) {
    dynStyle = document.createElement("style");
    dynStyle.id = "print-studio-dynamic-page-style";
    document.head?.appendChild(dynStyle);
  }
  const orient = printStudioOrientation === "portrait" ? "portrait" : "landscape";
  dynStyle.textContent = `@media print { @page { size: A4 ${orient}; margin: 7mm 8mm; } }`;

  printRoot.innerHTML = previewContent;
  document.body.classList.add("is-printing-from-studio");
  return true;
}

function cleanupStudioPrintDocument() {
  document.body.classList.remove("is-printing-from-studio");
  const printRoot = document.getElementById("print-studio-paper-root");
  if (printRoot) printRoot.innerHTML = "";
}

function executeStudioPrint() {
  if (!prepareStudioPrintDocument()) {
    showToast("Unable to generate print document.", "error");
    return;
  }
  window.print();
}
let currentTrashFilterType = "all";

function renderTrashView() {
  const allTrash = (window.db && typeof window.db.getTrashItems === "function") ? window.db.getTrashItems() : [];

  // Update KPI counters
  let receivingCount = 0;
  let dispatchCount = 0;
  let masterDailyCount = 0;
  let paymentDistCount = 0;

  allTrash.forEach(item => {
    const t = item.entity_type;
    if (t === "receiving") receivingCount++;
    else if (t === "dispatch") dispatchCount++;
    else if (t === "master" || t === "final_style") masterDailyCount++;
    else if (t === "payment" || t === "distribution" || t === "period" || t === "distribution_period") paymentDistCount++;
  });

  const totalEl = document.getElementById("trash-kpi-total");
  if (totalEl) totalEl.textContent = allTrash.length;
  const recEl = document.getElementById("trash-kpi-receiving");
  if (recEl) recEl.textContent = receivingCount;
  const disEl = document.getElementById("trash-kpi-dispatch");
  if (disEl) disEl.textContent = dispatchCount;
  const mdEl = document.getElementById("trash-kpi-master-daily");
  if (mdEl) mdEl.textContent = masterDailyCount;
  const pdEl = document.getElementById("trash-kpi-payment-dist");
  if (pdEl) pdEl.textContent = paymentDistCount;
  const badgeEl = document.getElementById("trash-kpi-count-badge");
  if (badgeEl) badgeEl.textContent = `${allTrash.length} Items`;

  // Search and Module Filter
  const query = (document.getElementById("trash-search-input")?.value || document.getElementById("input-trash-search")?.value || "").toLowerCase().trim();
  const modFilter = document.getElementById("filter-trash-type")?.value || document.getElementById("filter-trash-module")?.value || "all";
  currentTrashFilterType = modFilter;

  let filtered = allTrash.filter(item => {
    if (modFilter && modFilter !== "all") {
      if (modFilter === "period") {
        if (item.entity_type !== "period" && item.entity_type !== "distribution_period") return false;
      } else if (item.entity_type !== modFilter) {
        return false;
      }
    }
    if (!query) return true;
    const matchTitle = (item.title || "").toLowerCase().includes(query);
    const matchSub = (item.subtitle || "").toLowerCase().includes(query);
    const matchUser = (item.deleted_by || "").toLowerCase().includes(query);
    const matchType = (item.entity_type || "").toLowerCase().includes(query);
    const d = item.data || item.item_data || {};
    const matchStyle = (d.style_code || "").toLowerCase().includes(query);
    const matchContractor = (d.contractor_name || "").toLowerCase().includes(query);
    const matchChallanRec = (d.challan_rec || "").toLowerCase().includes(query);
    const matchChallanDis = (d.challan_dis || "").toLowerCase().includes(query);
    const matchChallanDs = (d.challan_no || "").toLowerCase().includes(query);
    return matchTitle || matchSub || matchUser || matchType || matchStyle || matchContractor || matchChallanRec || matchChallanDis || matchChallanDs;
  });

  const tbody = document.getElementById("trash-table-body");
  const emptyState = document.getElementById("trash-empty-state");
  const tableEl = document.getElementById("table-trash-items");

  if (!tbody) return;

  if (filtered.length === 0) {
    tbody.innerHTML = "";
    if (emptyState) emptyState.style.display = "block";
    if (tableEl) tableEl.style.display = (allTrash.length === 0) ? "none" : "";
    return;
  }

  if (emptyState) emptyState.style.display = "none";
  if (tableEl) tableEl.style.display = "";

  const canDestroy = window.db.canUserPerformAction("can_destroy_trash");

  tbody.innerHTML = filtered.map(item => {
    // Determine friendly badge
    let badgeClass = "badge-trash-receiving";
    let badgeLabel = "📥 Receiving";

    if (item.entity_type === "dispatch") {
      badgeClass = "badge-trash-dispatch";
      badgeLabel = "📤 Dispatch";
    } else if (item.entity_type === "designer_sample") {
      badgeClass = "badge-trash-dispatch";
      badgeLabel = "🎨 Designer Pcs";
    } else if (item.entity_type === "pending_manual") {
      badgeClass = "badge-trash-distribution";
      badgeLabel = "⏳ Pending Style";
    } else if (item.entity_type === "master") {
      badgeClass = "badge-trash-master";
      badgeLabel = "📦 Master Style";
    } else if (item.entity_type === "final_style") {
      badgeClass = "badge-trash-final";
      badgeLabel = "📋 Daily Sheet";
    } else if (item.entity_type === "distribution") {
      badgeClass = "badge-trash-distribution";
      badgeLabel = "📑 Work Dist.";
    } else if (item.entity_type === "payment") {
      badgeClass = "badge-trash-payment";
      badgeLabel = "💰 Payment";
    } else if (item.entity_type === "period") {
      badgeClass = "badge-trash-period";
      badgeLabel = "🗓️ Sheet Period";
    } else if (item.entity_type === "distribution_period") {
      badgeClass = "badge-trash-period";
      badgeLabel = "🗓️ Dist. Period";
    } else if (item.entity_type === "user") {
      badgeClass = "badge-trash-user";
      badgeLabel = "👤 User";
    } else if (item.entity_type === "contractor") {
      badgeClass = "badge-trash-master";
      badgeLabel = "👷 Contractor";
    }

    // Format deletion date
    let dateStr = "";
    if (item.deleted_at) {
      try {
        const d = new Date(item.deleted_at);
        dateStr = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) +
          ", " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      } catch (e) {
        dateStr = item.deleted_at;
      }
    }

    const safeTitle = escapeHtml(item.title || "Deleted Record");
    const safeSubtitle = escapeHtml(item.subtitle || "");
    const safeUser = escapeHtml(item.deleted_by || "Admin");

    return `
      <tr class="trash-item-row" data-id="${item.id}">
        <td>
          <span class="badge-trash-type ${badgeClass}">${badgeLabel}</span>
        </td>
        <td>
          <div style="font-weight: 700; color: var(--text-main); font-size: 0.86rem;">${safeTitle}</div>
          <div style="font-size: 0.72rem; color: var(--text-muted); font-family: monospace;">ID: ${escapeHtml(String(item.original_id || item.id))}</div>
        </td>
        <td>
          <div style="font-size: 0.8rem; color: var(--text-muted); line-height: 1.4;">${safeSubtitle}</div>
        </td>
        <td>
          <div style="font-size: 0.78rem; font-weight: 600; color: var(--text-main);">${dateStr}</div>
        </td>
        <td>
          <span style="display: inline-flex; align-items: center; gap: 0.3rem; font-size: 0.78rem; font-weight: 600; background: var(--bg-card); padding: 2px 7px; border-radius: var(--radius-sm); border: 1px solid var(--border-color);">
            👤 ${safeUser}
          </span>
        </td>
        <td style="text-align: center; white-space: nowrap;">
          <div style="display: flex; gap: 0.35rem; justify-content: center; align-items: center;">
            <button class="btn btn-secondary btn-xs" onclick="openTrashDetailsModal('${item.id}')" title="View details">👁️ View</button>
            <button class="btn btn-success btn-xs" onclick="restoreTrashItem('${item.id}')" title="Restore item">↩️ Restore</button>
            <button class="btn btn-secondary btn-xs" style="color: var(--accent-rose);" onclick="destroyTrashItem('${item.id}')" title="Permanently delete">✕</button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

function openTrashDetailsModal(id) {
  const item = window.db.getTrashItemById(id);
  if (!item) return;

  const metaBox = document.getElementById("trash-detail-meta-box") || document.getElementById("trash-detail-meta");
  const grid = document.getElementById("trash-detail-grid");
  const btnRestore = document.getElementById("btn-trash-detail-restore");
  const btnDestroy = document.getElementById("btn-trash-detail-destroy");

  if (metaBox) {
    let dateStr = "";
    if (item.deleted_at) {
      try {
        const d = new Date(item.deleted_at);
        dateStr = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) +
          ", " + d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      } catch (e) {
        dateStr = item.deleted_at;
      }
    }

    metaBox.innerHTML = `
      <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 0.5rem;">
        <span style="font-weight: 800; font-size: 0.95rem; color: var(--text-main);">${escapeHtml(item.title)}</span>
        <span class="badge-tag" style="background: rgba(244, 63, 94, 0.15); color: var(--accent-rose); font-weight: 700;">${item.entity_type.toUpperCase()}</span>
      </div>
      <div style="color: var(--text-muted); font-size: 0.78rem;">
        📅 <strong>Deleted On:</strong> ${dateStr} &nbsp;|&nbsp; 👤 <strong>Deleted By:</strong> ${escapeHtml(item.deleted_by || "Admin")}
      </div>
    `;
  }

  if (grid) {
    const data = item.data || {};
    const entries = Object.entries(data);
    if (entries.length === 0) {
      grid.innerHTML = `<div style="padding: 1rem; color: var(--text-muted);">No additional data fields recorded.</div>`;
    } else {
      grid.innerHTML = entries.map(([k, v]) => {
        let valStr = "";
        if (typeof v === "object" && v !== null) {
          valStr = JSON.stringify(v);
        } else {
          valStr = String(v !== undefined && v !== null ? v : "—");
        }
        return `
          <div class="trash-detail-card">
            <span class="trash-detail-label">${escapeHtml(k.replace(/_/g, " "))}</span>
            <span class="trash-detail-val">${escapeHtml(valStr)}</span>
          </div>
        `;
      }).join("");
    }
  }

  if (btnRestore) {
    btnRestore.onclick = () => {
      restoreTrashItem(item.id);
      closeModal("modal-trash-details");
    };
  }

  if (btnDestroy) {
    btnDestroy.onclick = () => {
      destroyTrashItem(item.id);
    };
  }

  openModal("modal-trash-details");
}

async function restoreTrashItem(id) {
  if (!id) return;
  try {
    const item = window.db.getTrashItemById(id);
    const title = item ? item.title : "record";
    showToast(`Restoring ${title}...`, "info");
    await window.db.restoreFromTrash(id);
    showToast(`✓ Successfully restored: ${title}`, "success");
    renderTrashView();
    if (typeof refreshAllViews === "function") refreshAllViews();
    else if (typeof renderAll === "function") renderAll();
  } catch (err) {
    console.error("restoreTrashItem error:", err);
    showToast(`✕ Error restoring item: ${err.message || err}`, "error");
  }
}

async function destroyTrashItem(id) {
  if (!id) return;
  const item = window.db.getTrashItemById(id);
  const title = item ? item.title : "this item";
  if (!confirm(`Are you sure you want to permanently destroy "${title}"?\nThis action cannot be undone.`)) {
    return;
  }
  try {
    showToast(`Permanently deleting...`, "info");
    await window.db.destroyFromTrash(id);
    showToast(`✓ Item permanently destroyed.`, "success");
    closeModal("modal-trash-details");
    renderTrashView();
  } catch (err) {
    console.error("destroyTrashItem error:", err);
    showToast(`✕ Error destroying item: ${err.message || err}`, "error");
  }
}

async function restoreAllTrashAction() {
  const allTrash = (window.db && typeof window.db.getTrashItems === "function") ? window.db.getTrashItems() : [];
  if (allTrash.length === 0) {
    showToast("Trash is already empty.", "info");
    return;
  }
  if (!confirm(`Restore all ${allTrash.length} items from trash?`)) {
    return;
  }
  try {
    showToast("Restoring all items...", "info");
    const res = await window.db.restoreAllTrash(currentTrashFilterType);
    showToast(`✓ Restored ${(res && res.restoredCount) || allTrash.length} items successfully!`, "success");
    renderTrashView();
    if (typeof refreshAllViews === "function") refreshAllViews();
    else if (typeof renderAll === "function") renderAll();
  } catch (err) {
    console.error("restoreAllTrashAction error:", err);
    showToast(`✕ Error restoring all: ${err.message || err}`, "error");
  }
}

async function emptyTrashAction() {
  const allTrash = (window.db && typeof window.db.getTrashItems === "function") ? window.db.getTrashItems() : [];
  if (allTrash.length === 0) {
    showToast("Trash is already empty.", "info");
    return;
  }
  if (!confirm(`⚠️ PERMANENT DESTRUCTION WARNING!\n\nAre you sure you want to permanently empty the trash (${allTrash.length} items)?\nThis cannot be undone.`)) {
    return;
  }
  try {
    showToast("Emptying trash...", "info");
    await window.db.emptyTrash();
    showToast("✓ Trash has been emptied completely.", "success");
    renderTrashView();
  } catch (err) {
    console.error("emptyTrashAction error:", err);
    showToast(`✕ Error emptying trash: ${err.message || err}`, "error");
  }
}

function initTrashView() {
  const btnRestoreAll = document.getElementById("btn-trash-restore-all");
  if (btnRestoreAll) btnRestoreAll.onclick = restoreAllTrashAction;

  const btnEmpty = document.getElementById("btn-trash-empty");
  if (btnEmpty) btnEmpty.onclick = emptyTrashAction;

  const searchInp = document.getElementById("trash-search-input") || document.getElementById("input-trash-search");
  if (searchInp) searchInp.oninput = renderTrashView;

  const typeFilter = document.getElementById("filter-trash-type") || document.getElementById("filter-trash-module");
  if (typeFilter) typeFilter.onchange = renderTrashView;

  renderTrashView();
}

window.initTrashView = initTrashView;
window.openTrashDetailsModal = openTrashDetailsModal;
window.restoreTrashItem = restoreTrashItem;
window.destroyTrashItem = destroyTrashItem;
window.restoreAllTrashAction = restoreAllTrashAction;
window.emptyTrashAction = emptyTrashAction;
window.renderTrashView = renderTrashView;
window.renderTrashTable = renderTrashView;

// ====================================================================
// FLOOR DELIVERY DEADLINES & OVERDUE ALERT SYSTEM
// ====================================================================
function renderDashboardOverdueAlerts() {
  const container = document.getElementById("dash-overdue-list-container");
  if (!container) return;

  const summary = (window.db && typeof window.db.getOverdueStylesSummary === "function")
    ? window.db.getOverdueStylesSummary()
    : { overdueList: [], dueSoonList: [], onScheduleList: [], totalOverdueCount: 0, totalOverduePieces: 0, totalDueSoonCount: 0, totalDueSoonPieces: 0, totalOnScheduleCount: 0 };

  const badgeCount = document.getElementById("dash-overdue-badge-count");
  if (badgeCount) {
    badgeCount.textContent = `${summary.totalOverdueCount} Overdue`;
    badgeCount.className = summary.totalOverdueCount > 0 ? "badge-tag rose inline" : "badge-tag inline";
  }

  const elOverdueCount = document.getElementById("dash-overdue-count");
  if (elOverdueCount) elOverdueCount.textContent = `${summary.totalOverdueCount} Style${summary.totalOverdueCount === 1 ? '' : 's'}`;

  const elOverduePcs = document.getElementById("dash-overdue-pcs");
  if (elOverduePcs) elOverduePcs.textContent = `${summary.totalOverduePieces.toLocaleString()} pcs pending`;

  const elDueSoonCount = document.getElementById("dash-due-soon-count");
  if (elDueSoonCount) elDueSoonCount.textContent = `${summary.totalDueSoonCount} Style${summary.totalDueSoonCount === 1 ? '' : 's'}`;

  const elDueSoonPcs = document.getElementById("dash-due-soon-pcs");
  if (elDueSoonPcs) elDueSoonPcs.textContent = `${summary.totalDueSoonPieces.toLocaleString()} pcs pending`;

  const elOnTrack = document.getElementById("dash-on-track-count");
  if (elOnTrack) elOnTrack.textContent = `${summary.totalOnScheduleCount} Style${summary.totalOnScheduleCount === 1 ? '' : 's'}`;

  const combinedAlerts = [...summary.overdueList, ...summary.dueSoonList];

  if (combinedAlerts.length === 0) {
    container.innerHTML = `
      <div style="text-align: center; padding: 2rem 1rem; color: var(--text-muted); background: var(--bg-surface); border: 1.5px dashed var(--border-color); border-radius: var(--radius-md);">
        <div style="font-size: 2rem; margin-bottom: 0.35rem;">🎉</div>
        <strong style="color: var(--text-main); font-size: 0.95rem;">All Embroidery Floor Orders Are On Schedule!</strong>
        <p style="font-size: 0.775rem; margin-top: 0.25rem;">Zero styles currently exceeding delivery target dates. Great job team!</p>
      </div>
    `;
    return;
  }

  container.innerHTML = combinedAlerts.slice(0, 8).map(item => {
    const isLate = (item.status === "overdue");
    const rowClass = isLate ? "is-late" : "is-due-soon";
    const badgeTag = isLate
      ? `<span class="badge-tag rose inline" style="font-weight: 800;">🚨 ${item.daysLate} Day${item.daysLate === 1 ? '' : 's'} Late</span>`
      : `<span class="badge-tag amber inline" style="font-weight: 800;">⏳ Due in ${item.daysLeft} Day${item.daysLeft === 1 ? '' : 's'}</span>`;

    const targetFormatted = item.target_date || "No date set";

    return `
      <div class="overdue-item-row ${rowClass}">
        <div style="display: flex; align-items: center; gap: 0.65rem; min-width: 200px;">
          <div style="display: flex; flex-direction: column;">
            <div style="display: flex; align-items: center; gap: 0.45rem;">
              <span class="style-code-badge" style="font-size: 0.825rem; font-weight: 800;">${escapeHtml(item.style_code)}</span>
              <span class="badge-tag inline" style="font-size: 0.7rem;">${escapeHtml(item.category)}</span>
            </div>
            <div style="font-size: 0.75rem; color: var(--text-muted); margin-top: 3px; display: flex; align-items: center; gap: 0.35rem;">
              <span>👤 <strong>${escapeHtml(item.contractor_name)}</strong></span>
              ${item.phone ? `<span style="font-family: var(--font-mono); font-size: 0.7rem;">(${escapeHtml(item.phone)})</span>` : ''}
            </div>
          </div>
        </div>

        <div style="display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap;">
          <div style="text-align: right;">
            <div style="font-family: var(--font-mono); font-weight: 800; color: ${isLate ? 'var(--accent-rose)' : '#f59e0b'}; font-size: 0.925rem;">
              ${(item.balance_from_hemb || item.total_balance || 0).toLocaleString()} pcs WIP
            </div>
            <div style="font-size: 0.7rem; color: var(--text-muted);">Due: ${escapeHtml(targetFormatted)}</div>
          </div>

          <div>
            ${badgeTag}
          </div>

          <div style="display: flex; gap: 0.35rem; align-items: center;">
            <button type="button" class="btn btn-success btn-xs" 
              onclick="sendOverdueWhatsAppReminder('${escapeHtml(item.style_code)}', '${escapeHtml(item.category)}', '${escapeHtml(item.contractor_name)}', ${item.balance_from_hemb || item.total_balance || 0}, '${escapeHtml(targetFormatted)}', ${item.daysLate || 0}, '${escapeHtml(item.phone || '')}')"
              style="padding: 4px 8px; font-weight: 700; background: #25d366; border-color: #128c7e; color: #fff; display: inline-flex; align-items: center; gap: 0.25rem;"
              title="Send urgent WhatsApp delay reminder to contractor">
              <span>📲</span> <span>WhatsApp</span>
            </button>
            <button type="button" class="btn btn-secondary btn-xs" 
              onclick="openUpdateDeadlineModal(${item.id})"
              style="padding: 4px 8px; font-weight: 700;"
              title="Set or extend delivery target date">
              <span>🎯 Due Date</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }).join("");
}

function sendOverdueWhatsAppReminder(styleCode, category, contractor, balance, targetDate, daysLate, phone) {
  let cleanPhone = (phone || "").replace(/[^0-9]/g, "");
  if (cleanPhone.startsWith("0")) {
    cleanPhone = "92" + cleanPhone.substring(1);
  }

  let delayNotice = daysLate > 0 ? `jo ${daysLate} din pehle guzar chuki hai` : `aaj hai`;
  const message = `*URGENT: HAMZA FLOW HAND EMBROIDERY FLOOR REMINDER*\n` +
    `---------------------------------------\n` +
    `Salam *${contractor}* bhai,\n\n` +
    `Aap k paas Style *${styleCode}* (*${category}*) k *${Number(balance).toLocaleString()} pieces* pending hain.\n` +
    `Is order ki target delivery date *${targetDate}* thi (${delayNotice}).\n\n` +
    `Garment unit dispatch aur finishing k liye yeh maal foran darkar hai. Meharbani farma kar aaj hi finished pieces adday se dispatch karwayen.\n\n` +
    `Shukriya,\n*Hand Embroidery Department*`;

  const encoded = encodeURIComponent(message);
  const url = cleanPhone ? `https://wa.me/${cleanPhone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
  window.open(url, "_blank");
}

function openUpdateDeadlineModal(masterId) {
  const master = window.db.getMasterInventory();
  const item = master.find(m => Number(m.id) === Number(masterId));
  if (!item) {
    showToast("Style record not found", "error");
    return;
  }

  document.getElementById("deadline-style-id").value = item.id;
  document.getElementById("deadline-summary-code").textContent = item.style_code;
  document.getElementById("deadline-summary-cat").textContent = item.category;
  document.getElementById("deadline-summary-cont").textContent = item.contractor_name || "Unassigned";
  document.getElementById("deadline-summary-wip").textContent = `${(item.balance_from_hemb || item.total_balance || 0).toLocaleString()} pcs`;

  const odInfo = item.overdue_info || { badgeText: "On Schedule" };
  document.getElementById("deadline-summary-status").textContent = odInfo.badgeText;

  const dateInput = document.getElementById("deadline-date-input");
  if (item.target_date) {
    dateInput.value = item.target_date;
  } else {
    const defaultDate = new Date();
    defaultDate.setDate(defaultDate.getDate() + 7);
    dateInput.value = defaultDate.toISOString().split("T")[0];
  }

  openModal("modal-update-deadline");
}

function initDeadlineModalEvents() {
  const form = document.getElementById("form-update-deadline");
  if (form) {
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const id = document.getElementById("deadline-style-id").value;
      const targetDate = document.getElementById("deadline-date-input").value;
      if (!id || !targetDate) return;

      window.db.updateMasterTargetDate(id, targetDate);
      closeModal("modal-update-deadline");
      showToast(`Target delivery date updated to ${targetDate}!`, "success");

      // Refresh views
      if (typeof renderMasterInventory === "function") renderMasterInventory();
      if (typeof renderDashboardView === "function") renderDashboardView();
      if (typeof renderFinalStyleSheet === "function") renderFinalStyleSheet();
    });
  }

  document.querySelectorAll(".btn-preset-deadline").forEach(btn => {
    btn.addEventListener("click", () => {
      const days = parseInt(btn.getAttribute("data-days"), 10) || 7;
      const d = new Date();
      d.setDate(d.getDate() + days);
      const dateInput = document.getElementById("deadline-date-input");
      if (dateInput) dateInput.value = d.toISOString().split("T")[0];
    });
  });
}

// ====================================================================
// AUTOMATIC CONTRACTOR PARCHA & BILLING SHEET CONTROLLER
// ====================================================================
let activeParchaData = null;

function openContractorParchaModal(contractorName = null, period = null) {
  try {
    const contractors = (window.db && typeof window.db.getContractors === "function")
      ? window.db.getContractors()
      : [];

    if (!contractors || contractors.length === 0) {
      showToast("No contractors registered yet. Add a contractor first.", "info");
      return;
    }

    populateParchaDropdowns(contractorName, period);

    // Set today's date
    const dateInput = document.getElementById("parcha-date-input");
    if (dateInput) dateInput.value = new Date().toISOString().split("T")[0];

    // Reset inputs
    const adv = document.getElementById("parcha-input-advance");
    if (adv) adv.value = 0;
    const ded = document.getElementById("parcha-input-deduction");
    if (ded) ded.value = 0;
    const bon = document.getElementById("parcha-input-bonus");
    if (bon) bon.value = 0;
    const nts = document.getElementById("parcha-input-notes");
    if (nts) nts.value = "Payment cleared on inspection.";

    // Open modal FIRST so user sees instant feedback
    openModal("modal-contractor-parcha");

    try { renderContractorParchaPreview(); } catch (err) { console.error("Parcha preview render error:", err); }
    try { renderParchaHistoryList(); } catch (err) { console.error("Parcha history render error:", err); }
  } catch (e) {
    console.error("openContractorParchaModal error:", e);
    showToast("Error opening Contractor Parcha: " + (e.message || e), "error");
  }
}

function populateParchaDropdowns(selectedCont = null, selectedPeriod = null) {
  const contSelect = document.getElementById("parcha-select-contractor");
  if (contSelect) {
    const contractors = (window.db && typeof window.db.getContractors === "function")
      ? window.db.getContractors()
      : [];
    const distList = (window.db && typeof window.db.getWorkDistribution === "function")
      ? window.db.getWorkDistribution()
      : [];

    const contMap = new Map();
    contractors.forEach(c => {
      if (c && c.name && c.name.trim()) {
        const cleanKey = c.name.trim().toLowerCase();
        contMap.set(cleanKey, { name: toProperCase(c.name.trim()), phone: c.phone || "" });
      }
    });

    distList.forEach(w => {
      if (w && w.contractor_name && w.contractor_name.trim()) {
        const cleanKey = w.contractor_name.trim().toLowerCase();
        if (!contMap.has(cleanKey)) {
          contMap.set(cleanKey, { name: w.contractor_name.trim(), phone: "" });
        }
      }
    });

    const allConts = Array.from(contMap.values());
    contSelect.innerHTML = allConts.map(c => `
      <option value="${escapeHtml(c.name)}">${escapeHtml(c.name)} ${c.phone ? `(${escapeHtml(c.phone)})` : ''}</option>
    `).join("");

    if (selectedCont) {
      const match = allConts.find(c => c.name.toLowerCase() === selectedCont.trim().toLowerCase());
      if (match) contSelect.value = match.name;
    } else if (allConts.length > 0) {
      contSelect.value = allConts[0].name;
    }
  }

  const periodSelect = document.getElementById("parcha-select-period");
  if (periodSelect) {
    const distPeriods = (window.db && typeof window.db.getDistributionPeriods === "function")
      ? window.db.getDistributionPeriods()
      : [];
    const distList = (window.db && typeof window.db.getWorkDistribution === "function")
      ? window.db.getWorkDistribution()
      : [];

    const periodSet = new Set();
    distPeriods.forEach(p => {
      if (p && p.period_name && p.period_name.trim()) periodSet.add(p.period_name.trim());
    });
    distList.forEach(w => {
      if (w && w.period && w.period.trim()) periodSet.add(w.period.trim());
    });

    const uniquePeriods = Array.from(periodSet);
    let periodOptions = "";
    uniquePeriods.forEach(p => {
      periodOptions += `<option value="${escapeHtml(p)}">📅 ${escapeHtml(p)}</option>`;
    });
    periodOptions += `<option value="all">⚡ All Production Cycles</option>`;
    periodSelect.innerHTML = periodOptions;

    const activeP = (typeof getActiveDistributionPeriod === "function")
      ? getActiveDistributionPeriod()
      : (uniquePeriods[0] || "all");

    if (selectedPeriod && (selectedPeriod === "all" || uniquePeriods.some(p => p.toLowerCase() === selectedPeriod.toLowerCase()))) {
      const match = uniquePeriods.find(p => p.toLowerCase() === selectedPeriod.toLowerCase());
      periodSelect.value = match || selectedPeriod;
    } else if (uniquePeriods.some(p => p.toLowerCase() === (activeP || "").toLowerCase())) {
      const match = uniquePeriods.find(p => p.toLowerCase() === activeP.toLowerCase());
      periodSelect.value = match;
    } else if (uniquePeriods.length > 0) {
      periodSelect.value = uniquePeriods[0];
    } else {
      periodSelect.value = "all";
    }
  }
}

function renderContractorParchaPreview() {
  const contSelect = document.getElementById("parcha-select-contractor");
  const periodSelect = document.getElementById("parcha-select-period");
  const dateInput = document.getElementById("parcha-date-input");

  let contractorName = contSelect ? contSelect.value : "";
  if (!contractorName && contSelect && contSelect.options && contSelect.options.length > 0) {
    contractorName = contSelect.options[0].value;
    contSelect.value = contractorName;
  }
  const period = periodSelect ? periodSelect.value : "all";
  const slipDate = (dateInput && dateInput.value) ? dateInput.value : new Date().toISOString().split("T")[0];

  if (!contractorName) return;

  const data = (window.db && typeof window.db.generateContractorParchaData === "function")
    ? window.db.generateContractorParchaData(contractorName, period === "all" ? "" : period)
    : null;

  if (!data) return;
  data.slip_date = slipDate;

  // Read overrides from inputs
  const advance = Number(document.getElementById("parcha-input-advance")?.value) || 0;
  const deduction = Number(document.getElementById("parcha-input-deduction")?.value) || 0;
  const bonus = Number(document.getElementById("parcha-input-bonus")?.value) || 0;
  const notes = document.getElementById("parcha-input-notes")?.value || "";

  data.advance_amount = advance;
  data.deduction_amount = deduction;
  data.bonus_amount = bonus;
  data.net_payable = Math.max(0, (data.gross_amount || 0) - advance - deduction + bonus);
  data.notes = notes;

  activeParchaData = data;

  // Helper for safe DOM text updates
  const setTxt = (id, txt) => {
    const el = document.getElementById(id);
    if (el) el.textContent = txt;
  };

  setTxt("parcha-paper-no", data.parcha_no || "PCH-0000");
  setTxt("parcha-paper-cont-name", data.contractor_name || "—");
  setTxt("parcha-paper-cont-phone", data.contractor_phone || "Not recorded");
  setTxt("parcha-paper-date", data.slip_date || slipDate);
  setTxt("parcha-paper-period", data.period || "All Production Records");

  const tbody = document.getElementById("parcha-paper-tbody");
  if (tbody) {
    if (!data.items || data.items.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align: center; padding: 2rem; color: #64748b;">
            No dispatched or finished pieces found for <strong>${escapeHtml(data.contractor_name)}</strong> in this period.
          </td>
        </tr>
      `;
    } else {
      tbody.innerHTML = data.items.map(item => `
        <tr>
          <td style="text-align: center; font-family: var(--font-mono); font-weight: 700; color: #64748b;">${item.sr}</td>
          <td><strong style="color: #0f172a; font-family: var(--font-mono);">${escapeHtml(item.style_code)}</strong></td>
          <td style="text-align: center;">${escapeHtml(item.category)}</td>
          <td style="text-align: right; font-weight: 700; font-family: var(--font-mono);">${(item.pieces || 0).toLocaleString()}</td>
          <td style="text-align: right; font-family: var(--font-mono);">Rs. ${(item.rate || 0).toLocaleString()}</td>
          <td style="text-align: right; font-weight: 800; font-family: var(--font-mono); color: #0f172a;">Rs. ${(item.total_amount || 0).toLocaleString()}</td>
        </tr>
      `).join("");
    }
  }

  setTxt("parcha-paper-total-pcs", (data.total_pieces || 0).toLocaleString());
  setTxt("parcha-paper-gross-total", `Rs. ${(data.gross_amount || 0).toLocaleString()}`);

  setTxt("parcha-paper-calc-gross", `Rs. ${(data.gross_amount || 0).toLocaleString()}`);
  setTxt("parcha-paper-calc-advance", `- Rs. ${advance.toLocaleString()}`);
  setTxt("parcha-paper-calc-deduction", `- Rs. ${deduction.toLocaleString()}`);
  setTxt("parcha-paper-calc-bonus", `+ Rs. ${bonus.toLocaleString()}`);
  setTxt("parcha-paper-net-payable", `Rs. ${(data.net_payable || 0).toLocaleString()}`);

  setTxt("parcha-paper-words", numberToWordsUrduEnglish(data.net_payable || 0));
  setTxt("parcha-paper-notes-text", `Notes: ${data.notes || "None"}`);
}

function numberToWordsUrduEnglish(amount) {
  const num = Math.round(Number(amount)) || 0;
  if (num === 0) return "Rupees Zero Only";

  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

  function convertChunk(n) {
    let str = "";
    if (n >= 100) {
      str += ones[Math.floor(n / 100)] + " Hundred ";
      n %= 100;
    }
    if (n >= 20) {
      str += tens[Math.floor(n / 10)] + " ";
      n %= 10;
    }
    if (n > 0) {
      str += ones[n] + " ";
    }
    return str.trim();
  }

  let words = "";
  if (num >= 10000000) {
    const crore = Math.floor(num / 10000000);
    words += convertChunk(crore) + " Crore ";
    num %= 10000000;
  }
  if (num >= 100000) {
    const lakh = Math.floor(num / 100000);
    words += convertChunk(lakh) + " Lakh ";
    num %= 100000;
  }
  if (num >= 1000) {
    const thousand = Math.floor(num / 1000);
    words += convertChunk(thousand) + " Thousand ";
    num %= 1000;
  }
  if (num > 0) {
    words += convertChunk(num);
  }

  return `Rupees ${words.trim()} Only`;
}

function printContractorParcha() {
  if (!activeParchaData) {
    showToast("No active parcha to print", "error");
    return;
  }

  const paperElement = document.getElementById("contractor-parcha-paper");
  const printRoot = document.getElementById("printable-contractor-parcha-root");
  if (!paperElement || !printRoot) return;

  printRoot.innerHTML = paperElement.outerHTML;
  document.body.classList.add("is-printing-parcha");

  setTimeout(() => {
    window.print();
    setTimeout(() => {
      document.body.classList.remove("is-printing-parcha");
      printRoot.innerHTML = "";
    }, 1000);
  }, 100);
}

function sendContractorParchaWhatsApp() {
  if (!activeParchaData) {
    showToast("No parcha data available", "error");
    return;
  }

  const d = activeParchaData;
  let cleanPhone = (d.contractor_phone || "").replace(/[^0-9]/g, "");
  if (cleanPhone.startsWith("0")) {
    cleanPhone = "92" + cleanPhone.substring(1);
  }

  let itemsSummary = "";
  d.items.forEach(i => {
    itemsSummary += `• ${i.style_code} (${i.category}): ${i.pieces.toLocaleString()} pcs @ Rs. ${i.rate} = Rs. ${i.total_amount.toLocaleString()}\n`;
  });

  const msg = `*HAMZA FLOW - CONTRACTOR PAYMENT PARCHA*\n` +
    `*Parcha No:* ${d.parcha_no}\n` +
    `*Date:* ${d.slip_date}\n` +
    `*Contractor:* ${d.contractor_name}\n` +
    `*Cycle:* ${d.period}\n` +
    `---------------------------------------\n` +
    `*WORK BREAKDOWN:*\n` +
    itemsSummary +
    `---------------------------------------\n` +
    `*Total Finished Pieces:* ${d.total_pieces.toLocaleString()} pcs\n` +
    `*Gross Amount:* Rs. ${d.gross_amount.toLocaleString()}\n` +
    (d.advance_amount > 0 ? `*Advance (Peshgi):* - Rs. ${d.advance_amount.toLocaleString()}\n` : ``) +
    (d.deduction_amount > 0 ? `*Alter / Kaat:* - Rs. ${d.deduction_amount.toLocaleString()}\n` : ``) +
    (d.bonus_amount > 0 ? `*Bonus / Extra:* + Rs. ${d.bonus_amount.toLocaleString()}\n` : ``) +
    `*NET PAYABLE (SAAF RAQAM): Rs. ${d.net_payable.toLocaleString()}*\n` +
    `*In Words:* ${numberToWordsUrduEnglish(d.net_payable)}\n` +
    `---------------------------------------\n` +
    `*Hand Embroidery Department*`;

  const encoded = encodeURIComponent(msg);
  const url = cleanPhone ? `https://wa.me/${cleanPhone}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
  window.open(url, "_blank");
}

function saveContractorParchaAction() {
  if (!activeParchaData) {
    showToast("No parcha data to save", "error");
    return;
  }

  const saved = window.db.saveContractorParcha(activeParchaData);
  if (saved) {
    showToast(`Parcha #${saved.parcha_no} saved successfully in history!`, "success");
    renderParchaHistoryList();
  }
}

function toggleParchaHistoryPanel() {
  const panel = document.getElementById("parcha-history-panel");
  if (!panel) return;
  panel.style.display = panel.style.display === "none" ? "block" : "none";
}

function renderParchaHistoryList() {
  const container = document.getElementById("parcha-history-list");
  const countBadge = document.getElementById("parcha-history-count");
  if (!container) return;

  const list = window.db.getContractorParchas();
  if (countBadge) countBadge.textContent = `${list.length} Saved`;

  if (list.length === 0) {
    container.innerHTML = `<div style="font-size: 0.75rem; color: var(--text-muted); text-align: center; padding: 0.5rem;">No saved parchay yet.</div>`;
    return;
  }

  container.innerHTML = list.slice(0, 10).map(p => `
    <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.4rem 0.6rem; background: var(--bg-surface); border: 1px solid var(--border-color); border-radius: 4px; font-size: 0.75rem;">
      <div>
        <strong style="color: var(--primary); font-family: var(--font-mono);">${escapeHtml(p.parcha_no)}</strong>
        <span style="margin-left: 0.4rem;">${escapeHtml(p.contractor_name)}</span>
        <span style="color: var(--text-muted); margin-left: 0.4rem;">(${escapeHtml(p.slip_date)})</span>
      </div>
      <div style="display: flex; align-items: center; gap: 0.5rem;">
        <strong style="color: #10b981; font-family: var(--font-mono);">Rs. ${(Number(p.net_payable) || 0).toLocaleString()}</strong>
        <button type="button" class="btn btn-secondary btn-xs" style="padding: 1px 6px;" onclick="loadParchaFromHistory('${p.id}')">View</button>
        <button type="button" class="btn btn-secondary btn-xs" style="padding: 1px 5px; color: var(--accent-rose);" onclick="deleteParchaHistoryItem('${p.id}')">✕</button>
      </div>
    </div>
  `).join("");
}

function loadParchaFromHistory(id) {
  const p = window.db.getContractorParchaById(id);
  if (!p) return;

  activeParchaData = p;

  const contSelect = document.getElementById("parcha-select-contractor");
  if (contSelect) contSelect.value = p.contractor_name;

  const dateInput = document.getElementById("parcha-date-input");
  if (dateInput) dateInput.value = p.slip_date;

  document.getElementById("parcha-input-advance").value = p.advance_amount || 0;
  document.getElementById("parcha-input-deduction").value = p.deduction_amount || 0;
  document.getElementById("parcha-input-bonus").value = p.bonus_amount || 0;
  document.getElementById("parcha-input-notes").value = p.notes || "";

  renderContractorParchaPreview();
  showToast(`Loaded Parcha #${p.parcha_no}`, "info");
}

function deleteParchaHistoryItem(id) {
  window.db.deleteContractorParcha(id);
  renderParchaHistoryList();
  showToast("Parcha deleted from history", "info");
}

function initParchaEventListeners() {
  document.getElementById("btn-open-contractor-parcha")?.addEventListener("click", () => openContractorParchaModal());
  document.getElementById("btn-open-parcha-from-payment")?.addEventListener("click", () => openContractorParchaModal());

  document.getElementById("btn-parcha-refresh")?.addEventListener("click", renderContractorParchaPreview);
  document.getElementById("btn-toggle-parcha-history")?.addEventListener("click", toggleParchaHistoryPanel);

  document.getElementById("parcha-select-contractor")?.addEventListener("change", renderContractorParchaPreview);
  document.getElementById("parcha-select-period")?.addEventListener("change", renderContractorParchaPreview);
  document.getElementById("parcha-date-input")?.addEventListener("change", renderContractorParchaPreview);

  ["parcha-input-advance", "parcha-input-deduction", "parcha-input-bonus", "parcha-input-notes"].forEach(id => {
    document.getElementById(id)?.addEventListener("input", renderContractorParchaPreview);
  });

  document.getElementById("btn-print-parcha")?.addEventListener("click", printContractorParcha);
  document.getElementById("btn-whatsapp-parcha")?.addEventListener("click", sendContractorParchaWhatsApp);
  document.getElementById("btn-save-parcha")?.addEventListener("click", saveContractorParchaAction);

  initDeadlineModalEvents();

  // Filter deadline listener in Master Inventory
  document.getElementById("filter-master-deadline")?.addEventListener("change", () => {
    if (typeof renderMasterInventory === "function") renderMasterInventory();
  });
}

// Global window exposure for reliable HTML inline onclick access
window.openContractorParchaModal = openContractorParchaModal;
window.openUpdateDeadlineModal = openUpdateDeadlineModal;
window.renderContractorParchaPreview = renderContractorParchaPreview;
window.toggleParchaHistoryPanel = toggleParchaHistoryPanel;
window.saveContractorParchaAction = saveContractorParchaAction;
window.printContractorParcha = printContractorParcha;
window.sendContractorParchaWhatsApp = sendContractorParchaWhatsApp;

// ====================================================================
// WHATSAPP TABLE IMAGE EXPORTER & CUSTOM COLUMN CONTROLLER
// 2x Retina Canvas Engine • Custom Column Picker • LocalStorage Persistence
// Direct Clipboard Copy (Ctrl+V into WhatsApp) • Contractor Tailored Sharing
// ====================================================================

let currentWhatsAppSheet = "daily";
let currentWhatsAppContractor = "all";
let whatsappControllerInitialized = false;

function formatWhatsAppFilterSummary(rawQuery) {
  const parsed = parseMultiStyleQuery(rawQuery);
  if (!parsed.rawLower) return "";
  if (parsed.isMulti && parsed.tokens.length > 1) {
    const preview = parsed.tokens.slice(0, 4).map(t => t.toUpperCase()).join(", ");
    return parsed.tokens.length > 4
      ? `${parsed.tokens.length} Styles (${preview} +${parsed.tokens.length - 4})`
      : `${parsed.tokens.length} Styles (${preview})`;
  }
  return `Search: "${rawQuery}"`;
}

function getWhatsAppEffectiveSearch(pageInputId, syncWithPage) {
  const waModal = document.getElementById("modal-whatsapp-table-image");
  const waInput = document.getElementById("whatsapp-multistyle-input");
  if (waModal && waModal.classList.contains("active") && waInput) {
    return (waInput.value || "").trim();
  }
  return syncWithPage ? (document.getElementById(pageInputId)?.value || "").trim() : "";
}

const WHATSAPP_SHEET_DEFS = {
  daily: {
    id: "daily",
    title: "DAILY RUNNING STYLE STATUS SHEET",
    subtitle: "Daily Inward / Outward Embroidery Floor Tracking",
    getDatePeriod() {
      const el = document.getElementById("daily-sheet-date");
      if (el && el.value) {
        const parts = el.value.split("-");
        if (parts.length === 3) {
          const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
          const m = months[parseInt(parts[1], 10) - 1] || parts[1];
          return `${parts[2]}-${m}-${parts[0]}`;
        }
        return el.value;
      }
      return new Date().toLocaleDateString("en-GB");
    },
    getContractors() {
      const finalStyles = (window.db && window.db.getFinalStyles) ? window.db.getFinalStyles() : [];
      const master = (window.db && window.db.getMasterInventory) ? window.db.getMasterInventory() : [];
      const set = new Set();
      finalStyles.forEach(item => {
        const match = master.find(m =>
          (m.style_code || "").toLowerCase() === (item.style_code || "").toLowerCase() &&
          (m.category || "").toLowerCase() === (item.category || "").toLowerCase()
        );
        const name = (match ? match.contractor_name : item.contractor_name) || "";
        if (name && name.trim() && name !== "-") set.add(name.trim());
      });
      return Array.from(set).sort();
    },
    getData(contractorFilter = "all") {
      const syncWithPage = Boolean(document.getElementById("whatsapp-sync-filters-toggle")?.checked !== false);
      const searchQuery = getWhatsAppEffectiveSearch("daily-search-input", syncWithPage);
      const finalStyles = (window.db && window.db.getFinalStyles) ? window.db.getFinalStyles() : [];
      const master = (window.db && window.db.getMasterInventory) ? window.db.getMasterInventory() : [];

      let rows = finalStyles.map((item, idx) => {
        const match = master.find(m =>
          (m.style_code || "").toLowerCase() === (item.style_code || "").toLowerCase() &&
          (m.category || "").toLowerCase() === (item.category || "").toLowerCase()
        );
        const rawCont = (match ? match.contractor_name : item.contractor_name) || "";
        const cont = (rawCont && rawCont !== "-") ? rawCont : (resolveLogContractor(item) || "-");
        const cut = match ? (Number(match.cut_qty) || 0) : (Number(item.cut_qty) || 0);
        const rec = match ? (Number(match.received_qty) || 0) : (Number(item.received_qty) || 0);
        const stock = match ? (Number(match.balance_from_stock) || 0) : (Number(item.balance_from_stock) || 0);
        const dis = match ? (Number(match.dispatch_from_hemb) || 0) : (Number(item.dispatch_from_hemb) || 0);
        const hemb = match ? (Number(match.balance_from_hemb) || 0) : (Number(item.balance_from_hemb) || 0);

        return {
          sr_no: idx + 1,
          style_code: item.style_code || "",
          category: item.category || "SHIRT",
          contractor: cont,
          cut_qty: cut,
          received_qty: rec,
          balance_stock: stock,
          dispatch_hemb: dis,
          balance_hemb: hemb,
          date_receive: match?.date_receive || "-",
          challan_rec: match?.challan_rec || "-",
          date_dispatch: match?.date_dispatch || "-",
          challan_dis: match?.challan_dis || "-",
          remarks: item.remarks || item.time_remarks || (match ? match.remarks || "" : "")
        };
      });

      const filterParts = [];
      if (searchQuery) {
        filterParts.push(formatWhatsAppFilterSummary(searchQuery));
        rows = rows.filter(r => matchesMultiStyleSearch(searchQuery, [
          r.style_code, r.category, r.contractor, r.remarks, r.challan_rec, r.challan_dis
        ]));
      }
      if (contractorFilter && contractorFilter !== "all") {
        filterParts.push(`Contractor: ${contractorFilter}`);
        rows = rows.filter(r => (r.contractor || "").toLowerCase() === contractorFilter.toLowerCase());
      }
      rows.forEach((r, i) => { r.sr_no = i + 1; });

      const totals = {
        cut_qty: rows.reduce((s, r) => s + (Number(r.cut_qty) || 0), 0),
        received_qty: rows.reduce((s, r) => s + (Number(r.received_qty) || 0), 0),
        balance_stock: rows.reduce((s, r) => s + (Number(r.balance_stock) || 0), 0),
        dispatch_hemb: rows.reduce((s, r) => s + (Number(r.dispatch_hemb) || 0), 0),
        balance_hemb: rows.reduce((s, r) => s + (Number(r.balance_hemb) || 0), 0)
      };

      return { rows, totals, filterDesc: filterParts.join(" • ") };
    },
    columns: [
      { id: "sr_no", label: "S NO", default: true, align: "center", width: 52, get: (r) => r.sr_no },
      { id: "style_code", label: "STYLE CODE", default: true, align: "left", width: 135, isStyleCode: true, get: (r) => r.style_code },
      { id: "category", label: "CATEGORY", default: true, align: "center", width: 88, get: (r) => r.category },
      { id: "contractor", label: "CONT NAME", default: true, align: "left", width: 120, isContractor: true, get: (r) => r.contractor },
      { id: "cut_qty", label: "CUT QTY", default: true, align: "right", width: 85, isNumeric: true, get: (r) => r.cut_qty },
      { id: "received_qty", label: "REC QTY", default: true, align: "right", width: 85, isNumeric: true, get: (r) => r.received_qty },
      { id: "balance_stock", label: "BAL STOCK", default: true, align: "right", width: 90, isNumeric: true, isBalance: true, get: (r) => r.balance_stock },
      { id: "date_receive", label: "REC DATE", default: false, align: "center", width: 105, isMultiline: true, get: (r) => r.date_receive },
      { id: "challan_rec", label: "REC CHALLAN", default: false, align: "center", width: 105, isMultiline: true, get: (r) => r.challan_rec },
      { id: "dispatch_hemb", label: "DISPATCH H-EMB", default: true, align: "right", width: 105, isNumeric: true, get: (r) => r.dispatch_hemb },
      { id: "balance_hemb", label: "BAL H-EMB", default: true, align: "right", width: 90, isNumeric: true, isBalance: true, get: (r) => r.balance_hemb },
      { id: "date_dispatch", label: "DIS DATE", default: false, align: "center", width: 105, isMultiline: true, get: (r) => r.date_dispatch },
      { id: "challan_dis", label: "DIS CHALLAN", default: false, align: "center", width: 105, isMultiline: true, get: (r) => r.challan_dis },
      { id: "remarks", label: "REMARKS / STATUS", default: true, align: "left", width: 185, isMultiline: true, get: (r) => r.remarks || "-" }
    ]
  },

  distribution: {
    id: "distribution",
    title: "WORK DISTRIBUTION SHEET",
    subtitle: "Bi-Monthly Contractor Garment Allocation",
    getDatePeriod() {
      if (typeof getActiveDistributionPeriod === "function") {
        const p = getActiveDistributionPeriod();
        if (p && p !== "all") return p;
      }
      return new Date().toLocaleDateString("en-GB");
    },
    getContractors() {
      const list = (window.db && window.db.getWorkDistribution) ? window.db.getWorkDistribution() : [];
      const set = new Set();
      list.forEach(i => {
        const name = i.contractor_name || "";
        if (name && name.trim() && name !== "-") set.add(name.trim());
      });
      return Array.from(set).sort();
    },
    getData(contractorFilter = "all") {
      let list = (window.db && window.db.getWorkDistribution) ? window.db.getWorkDistribution() : [];
      const syncWithPage = Boolean(document.getElementById("whatsapp-sync-filters-toggle")?.checked !== false);

      const query = getWhatsAppEffectiveSearch("search-dist-input", syncWithPage);
      const contFilterVal = syncWithPage ? (document.getElementById("filter-dist-contractor")?.value || "").toLowerCase().trim() : "";
      const floorFilterVal = syncWithPage ? (document.getElementById("filter-dist-floor")?.value || "").toLowerCase().trim() : "";
      const itemFilterVal = syncWithPage ? (document.getElementById("filter-dist-item")?.value || "").toLowerCase().trim() : "";

      const filterParts = [];
      if (query) filterParts.push(formatWhatsAppFilterSummary(query));
      if (contFilterVal) filterParts.push(`Cont: ${contFilterVal}`);
      if (floorFilterVal) filterParts.push(`Floor: ${floorFilterVal}`);
      if (itemFilterVal) filterParts.push(`Item: ${itemFilterVal}`);

      if (!query && typeof getActiveDistributionPeriod === "function") {
        const activePeriod = getActiveDistributionPeriod();
        if (activePeriod && activePeriod !== "all") {
          list = list.filter(item => (item.period || "").trim().toLowerCase() === activePeriod.trim().toLowerCase());
        }
      }

      if (query || (syncWithPage && (contFilterVal || floorFilterVal || itemFilterVal))) {
        list = list.filter(item => {
          const qMatch = matchesMultiStyleSearch(query, [
            item.style_code,
            item.contractor_name,
            item.item,
            item.floor,
            item.period,
            item.dist_date,
            item.remarks
          ]);

          let cMatch = true;
          if (contFilterVal) {
            if (contFilterVal === "joint") cMatch = (item.contractor_name || "").includes("/");
            else cMatch = (item.contractor_name || "").toLowerCase().includes(contFilterVal);
          }
          const fMatch = !floorFilterVal || (item.floor || "").toLowerCase() === floorFilterVal;
          const iMatch = !itemFilterVal || (item.item || "").toLowerCase() === itemFilterVal;
          return qMatch && cMatch && fMatch && iMatch;
        });
      }

      if (contractorFilter && contractorFilter !== "all") {
        filterParts.push(`Contractor: ${contractorFilter}`);
        list = list.filter(item => (item.contractor_name || "").toLowerCase() === contractorFilter.toLowerCase());
      }

      list = list.slice().sort((a, b) =>
        ((parseInt(a.sr_no, 10) || parseInt(a.id, 10) || 0) - (parseInt(b.sr_no, 10) || parseInt(b.id, 10) || 0)) ||
        ((parseInt(a.id, 10) || 0) - (parseInt(b.id, 10) || 0))
      );

      const rows = list.map((item, idx) => {
        const qty = parseInt(item.pcs_qty, 10) || 0;
        const rate = parseFloat(item.rate) || 0;
        const total = (item.total_amount != null && !isNaN(Number(item.total_amount)))
          ? Number(item.total_amount)
          : (qty * rate);

        return {
          sr_no: item.sr_no || (idx + 1),
          style_code: item.style_code || "",
          contractor_name: item.contractor_name || "-",
          pcs_qty: qty,
          rate: rate > 0 ? rate : "-",
          item: item.item || "SHIRT",
          floor: item.floor || "-",
          total: total > 0 ? Math.round(total) : 0,
          dist_date: item.dist_date || item.period || "-",
          period: item.period || "-",
          remarks: item.remarks || "-"
        };
      });

      const totals = {
        pcs_qty: rows.reduce((s, r) => s + (Number(r.pcs_qty) || 0), 0),
        total: rows.reduce((s, r) => s + (Number(r.total) || 0), 0)
      };

      return { rows, totals, filterDesc: filterParts.join(" • ") };
    },
    columns: [
      { id: "sr_no", label: "SR NO", default: true, align: "center", width: 52, get: (r) => r.sr_no },
      { id: "style_code", label: "STYLE CODE", default: true, align: "left", width: 135, isStyleCode: true, get: (r) => r.style_code },
      { id: "item", label: "ITEM / CAT", default: true, align: "center", width: 88, get: (r) => r.item },
      { id: "contractor_name", label: "CONT NAME", default: true, align: "left", width: 125, isContractor: true, get: (r) => r.contractor_name },
      { id: "pcs_qty", label: "PCS QTY", default: true, align: "right", width: 88, isNumeric: true, get: (r) => r.pcs_qty },
      { id: "rate", label: "RATE", default: true, align: "right", width: 75, isNumeric: true, get: (r) => r.rate },
      { id: "floor", label: "FLOOR", default: true, align: "center", width: 78, get: (r) => r.floor },
      { id: "total", label: "TOTAL (PKR)", default: true, align: "right", width: 105, isNumeric: true, get: (r) => r.total },
      { id: "dist_date", label: "DIST DATE", default: true, align: "center", width: 110, get: (r) => r.dist_date },
      { id: "period", label: "SHEET / PERIOD", default: false, align: "center", width: 120, get: (r) => r.period },
      { id: "remarks", label: "REMARKS", default: true, align: "left", width: 165, isMultiline: true, get: (r) => r.remarks }
    ]
  },

  payment: {
    id: "payment",
    title: "RATE APPROVAL & PAYMENT RECONCILIATION SHEET",
    subtitle: "Bi-Monthly Contractor Production & Payment Audit",
    getDatePeriod() {
      const p = (document.getElementById("filter-payment-period")?.value || "").trim();
      if (p && p !== "all") return p;
      return new Date().toLocaleDateString("en-GB");
    },
    getContractors() {
      const list = (window.db && window.db.getPaymentSheets) ? window.db.getPaymentSheets() : [];
      const set = new Set();
      list.forEach(i => {
        const name = i.contractor_name || "";
        if (name && name.trim() && name !== "-") set.add(name.trim());
      });
      return Array.from(set).sort();
    },
    getData(contractorFilter = "all") {
      let list = (window.db && window.db.getPaymentSheets) ? window.db.getPaymentSheets() : [];
      const syncWithPage = Boolean(document.getElementById("whatsapp-sync-filters-toggle")?.checked !== false);

      const query = getWhatsAppEffectiveSearch("payment-search-input", syncWithPage);
      const channelFilter = syncWithPage ? (document.getElementById("filter-payment-channel")?.value || "") : "";
      const statusFilter = syncWithPage ? (document.getElementById("filter-payment-status")?.value || "") : "";
      const contractorPageFilter = syncWithPage ? (document.getElementById("filter-payment-contractor")?.value || "").toLowerCase().trim() : "";
      const periodFilter = (typeof getActiveRateApprovalPeriod === "function" ? getActiveRateApprovalPeriod() : (document.getElementById("filter-payment-period")?.value || "")).trim();

      const filterParts = [];
      if (query) filterParts.push(formatWhatsAppFilterSummary(query));
      if (channelFilter) filterParts.push(`Channel: ${channelFilter}`);
      if (statusFilter) filterParts.push(`Status: ${statusFilter}`);
      if (contractorPageFilter) filterParts.push(`Cont: ${contractorPageFilter}`);

      if (!query && periodFilter && periodFilter !== "all") {
        list = list.filter(item => {
          const itemPeriod = (item.period || "").trim().toLowerCase();
          const activePeriod = periodFilter.trim().toLowerCase();
          if (itemPeriod === activePeriod) return true;
          const itemStart = itemPeriod.split(/\s*(?:to|-)\s*/i)[0].replace(/[^0-9a-z]/gi, '');
          const activeStart = activePeriod.split(/\s*(?:to|-)\s*/i)[0].replace(/[^0-9a-z]/gi, '');
          if (itemStart && activeStart && itemStart === activeStart) return true;
          return false;
        });
      }

      if (query || (syncWithPage && (channelFilter || statusFilter || contractorPageFilter))) {
        list = list.filter(item => {
          const qMatch = matchesMultiStyleSearch(query, [
            item.style_code,
            item.contractor_name,
            item.working || item.category,
            item.remarks_1 || item.remarks,
            item.remarks_2 || item.status_remarks,
            item.target_floor,
            item.period
          ]);

          const cMatch = !channelFilter || item.payment_channel === channelFilter;

          let sMatch = true;
          const rem2 = (item.remarks_2 || item.status_remarks || item.status || "").toLowerCase();
          const totBal = item.total_balance != null ? item.total_balance : 0;
          if (statusFilter === "close") sMatch = rem2.includes("close") || totBal === 0;
          else if (statusFilter === "deduction") sMatch = rem2.includes("deduction");
          else if (statusFilter === "balance") sMatch = totBal > 0;

          const contMatch = !contractorPageFilter || (item.contractor_name || "").toLowerCase() === contractorPageFilter;

          return qMatch && cMatch && sMatch && contMatch;
        });
      }

      if (contractorFilter && contractorFilter !== "all") {
        filterParts.push(`Contractor: ${contractorFilter}`);
        list = list.filter(item => (item.contractor_name || "").toLowerCase() === contractorFilter.toLowerCase());
      }

      list = list.slice().sort((a, b) =>
        ((parseInt(a.sr_no, 10) || parseInt(a.id, 10) || 0) - (parseInt(b.sr_no, 10) || parseInt(b.id, 10) || 0)) ||
        ((parseInt(a.id, 10) || 0) - (parseInt(b.id, 10) || 0))
      );

      const rows = list.map((item, idx) => {
        const rawCut = Number(item.cut_qty || item.total_pcs || 0);
        const deduction = Number(item.deduction_pcs != null ? item.deduction_pcs : item.deducted_pcs) || 0;
        const baseProd = (item.base_prod_pcs != null)
          ? Number(item.base_prod_pcs)
          : ((Number(item.prod_pcs_qty != null ? item.prod_pcs_qty : item.paid_pcs) || 0) + (deduction > 0 && item.base_prod_pcs == null ? deduction : 0));
        const netProd = Math.max(0, baseProd - deduction);
        const chLabel = item.payment_channel === "dorie"
          ? "DORIE"
          : (item.payment_channel === "floor_transfer" ? (item.target_floor || "Floor") : "Stock");

        return {
          sr_no: idx + 1,
          style_code: item.style_code || "",
          working: item.working || item.category || "SHIRT",
          contractor_name: item.contractor_name || "-",
          rate: Number(item.rate_per_pc || item.rate) || 0,
          cut_qty: rawCut,
          deduction_pcs: deduction,
          prod_pcs_qty: netProd,
          previous_paid_pcs: Number(item.previous_paid_pcs) || 0,
          carigar_rate: Number(item.carigar_rate) || 0,
          commission: Number(item.commission) || 0,
          rate_total: Number(item.rate_total) || 0,
          remarks: item.remarks_1 || item.remarks || "-",
          remarks_2: item.remarks_2 || item.status_remarks || "-",
          payment_channel: chLabel,
          balance_stock: Number(item.balance_from_stock != null ? item.balance_from_stock : item.balance_stock) || 0,
          balance_hemb: Number(item.balance_from_hemb != null ? item.balance_from_hemb : item.balance_hemb) || 0,
          total_balance: Number(item.total_balance != null ? item.total_balance : item.balance_pcs) || 0,
          period: item.period || "-"
        };
      });

      const totals = {
        cut_qty: rows.reduce((s, r) => s + (Number(r.cut_qty) || 0), 0),
        deduction_pcs: rows.reduce((s, r) => s + (Number(r.deduction_pcs) || 0), 0),
        prod_pcs_qty: rows.reduce((s, r) => s + (Number(r.prod_pcs_qty) || 0), 0),
        previous_paid_pcs: rows.reduce((s, r) => s + (Number(r.previous_paid_pcs) || 0), 0),
        rate_total: rows.reduce((s, r) => s + (Number(r.rate_total) || 0), 0),
        balance_stock: rows.reduce((s, r) => s + (Number(r.balance_stock) || 0), 0),
        balance_hemb: rows.reduce((s, r) => s + (Number(r.balance_hemb) || 0), 0),
        total_balance: rows.reduce((s, r) => s + (Number(r.total_balance) || 0), 0)
      };

      return { rows, totals, filterDesc: filterParts.join(" • ") };
    },
    columns: [
      { id: "sr_no", label: "S.NO", default: true, align: "center", width: 48, get: (r) => r.sr_no },
      { id: "style_code", label: "STYLE NAME", default: true, align: "left", width: 130, isStyleCode: true, get: (r) => r.style_code },
      { id: "working", label: "WORKING", default: true, align: "center", width: 82, get: (r) => r.working },
      { id: "contractor_name", label: "CONT NAME", default: true, align: "left", width: 120, isContractor: true, get: (r) => r.contractor_name },
      { id: "rate", label: "FIX RATE", default: true, align: "right", width: 75, isNumeric: true, get: (r) => r.rate },
      { id: "cut_qty", label: "CUT QTY", default: true, align: "right", width: 82, isNumeric: true, get: (r) => r.cut_qty },
      { id: "deduction_pcs", label: "KAAT", default: true, align: "right", width: 72, isNumeric: true, get: (r) => r.deduction_pcs },
      { id: "prod_pcs_qty", label: "PROD PCS", default: true, align: "right", width: 85, isNumeric: true, get: (r) => r.prod_pcs_qty },
      { id: "previous_paid_pcs", label: "PREV REC", default: false, align: "right", width: 82, isNumeric: true, get: (r) => r.previous_paid_pcs },
      { id: "carigar_rate", label: "CARIGAR", default: false, align: "right", width: 75, isNumeric: true, get: (r) => r.carigar_rate },
      { id: "commission", label: "COMM", default: false, align: "right", width: 72, isNumeric: true, get: (r) => r.commission },
      { id: "rate_total", label: "TOTAL (PKR)", default: true, align: "right", width: 100, isNumeric: true, get: (r) => r.rate_total },
      { id: "balance_stock", label: "BAL STOCK", default: true, align: "right", width: 82, isNumeric: true, isBalance: true, get: (r) => r.balance_stock },
      { id: "balance_hemb", label: "BAL H-EMB", default: true, align: "right", width: 82, isNumeric: true, isBalance: true, get: (r) => r.balance_hemb },
      { id: "total_balance", label: "TOTAL BAL", default: true, align: "right", width: 85, isNumeric: true, isBalance: true, get: (r) => r.total_balance },
      { id: "payment_channel", label: "CHANNEL", default: false, align: "center", width: 82, get: (r) => r.payment_channel },
      { id: "remarks", label: "REMARKS", default: true, align: "left", width: 145, isMultiline: true, get: (r) => r.remarks },
      { id: "remarks_2", label: "STATUS", default: false, align: "left", width: 120, isMultiline: true, get: (r) => r.remarks_2 },
      { id: "period", label: "TIME PERIOD", default: false, align: "center", width: 115, get: (r) => r.period }
    ]
  },

  receiving: {
    id: "receiving",
    title: "INWARD RECEIVING CHALLAN LOG",
    subtitle: "Incoming Fabric & Garment Challans from Cutting / Stock",
    getDatePeriod() {
      return new Date().toLocaleDateString("en-GB");
    },
    getContractors() {
      const list = (window.db && window.db.getReceivingLogs) ? window.db.getReceivingLogs() : [];
      const set = new Set();
      list.forEach(i => {
        const cont = resolveLogContractor(i);
        if (cont && cont !== "-") set.add(cont);
      });
      return Array.from(set).sort();
    },
    getData(contractorFilter = "all") {
      let list = (window.db && window.db.getReceivingLogs) ? window.db.getReceivingLogs() : [];

      list = [...list].sort((a, b) => (parseInt(b.sr_no, 10) || parseInt(b.id, 10) || 0) - (parseInt(a.sr_no, 10) || parseInt(a.id, 10) || 0));

      const syncWithPage = Boolean(document.getElementById("whatsapp-sync-filters-toggle")?.checked !== false);
      const searchQuery = getWhatsAppEffectiveSearch("rec-search-input", syncWithPage);
      const selectedCat = syncWithPage ? (document.getElementById("filter-rec-category")?.value || "").toLowerCase().trim() : "";
      const selectedCont = syncWithPage ? (document.getElementById("filter-rec-contractor")?.value || "").toLowerCase().trim() : "";
      const dateFromVal = syncWithPage ? (document.getElementById("filter-rec-date-from")?.value || "") : "";
      const dateToVal = syncWithPage ? (document.getElementById("filter-rec-date-to")?.value || "") : "";

      const filterParts = [];
      if (searchQuery) filterParts.push(formatWhatsAppFilterSummary(searchQuery));
      if (selectedCat) filterParts.push(`Cat: ${selectedCat.toUpperCase()}`);
      if (selectedCont) filterParts.push(`Cont: ${selectedCont}`);
      if (dateFromVal) {
        filterParts.push(`Date: ${dateFromVal}${dateToVal && dateToVal !== dateFromVal ? ` to ${dateToVal}` : ""}`);
      }

      if (searchQuery || (syncWithPage && (selectedCat || selectedCont || dateFromVal || dateToVal))) {
        list = list.filter(item => {
          const resolvedCont = resolveLogContractor(item);
          const queryPassed = matchesMultiStyleSearch(searchQuery, [
            item.style_code,
            item.category,
            item.challan_rec,
            item.contractor_name,
            resolvedCont,
            item.remarks,
            item.date_receive
          ]);

          const catPassed = !selectedCat || (item.category || "").toLowerCase() === selectedCat;
          const contPassed = !selectedCont ||
            (item.contractor_name || "").toLowerCase() === selectedCont ||
            resolvedCont.toLowerCase() === selectedCont;
          const datePassed = matchesLogDateFilter(item.date_receive, dateFromVal, dateToVal);

          return queryPassed && catPassed && contPassed && datePassed;
        });
      }

      const rows = list.map((item, idx) => {
        const cont = resolveLogContractor(item) || "-";
        return {
          sr_no: item.sr_no || item.id || (idx + 1),
          date_receive: item.date_receive || item.date_received || "-",
          challan_rec: item.challan_rec || item.challan_no || "-",
          style_code: item.style_code || "",
          category: item.category || "SHIRT",
          contractor_name: cont,
          cut_qty: Number(item.cut_qty != null ? item.cut_qty : item.cut_order_qty) || 0,
          received_qty: Number(item.received_qty) || 0,
          remarks: item.remarks || "-"
        };
      });

      let filteredRows = rows;
      if (contractorFilter && contractorFilter !== "all") {
        filterParts.push(`Contractor: ${contractorFilter}`);
        filteredRows = rows.filter(r => (r.contractor_name || "").toLowerCase() === contractorFilter.toLowerCase());
      }

      const totals = {
        cut_qty: filteredRows.reduce((s, r) => s + (Number(r.cut_qty) || 0), 0),
        received_qty: filteredRows.reduce((s, r) => s + (Number(r.received_qty) || 0), 0)
      };

      return { rows: filteredRows, totals, filterDesc: filterParts.join(" • ") };
    },
    columns: [
      { id: "sr_no", label: "SR NO", default: true, align: "center", width: 55, get: (r) => r.sr_no },
      { id: "date_receive", label: "DATE", default: true, align: "center", width: 95, get: (r) => r.date_receive },
      { id: "challan_rec", label: "CHALLAN #", default: true, align: "center", width: 100, get: (r) => r.challan_rec },
      { id: "style_code", label: "STYLE CODE", default: true, align: "left", width: 135, isStyleCode: true, get: (r) => r.style_code },
      { id: "category", label: "CATEGORY", default: true, align: "center", width: 95, get: (r) => r.category },
      { id: "contractor_name", label: "CONTRACTOR", default: true, align: "left", width: 130, isContractor: true, get: (r) => r.contractor_name },
      { id: "cut_qty", label: "CUT ORDER", default: true, align: "right", width: 95, isNumeric: true, get: (r) => r.cut_qty },
      { id: "received_qty", label: "REC QTY", default: true, align: "right", width: 95, isNumeric: true, get: (r) => r.received_qty },
      { id: "remarks", label: "REMARKS", default: true, align: "left", width: 175, isMultiline: true, get: (r) => r.remarks }
    ]
  },

  dispatch: {
    id: "dispatch",
    title: "OUTWARD DISPATCH CHALLAN LOG",
    subtitle: "Finished Hand Embroidery Dispatched to Unit / Finishing",
    getDatePeriod() {
      return new Date().toLocaleDateString("en-GB");
    },
    getContractors() {
      const list = (window.db && window.db.getDispatchLogs) ? window.db.getDispatchLogs() : [];
      const set = new Set();
      list.forEach(i => {
        const cont = resolveLogContractor(i);
        if (cont && cont !== "-") set.add(cont);
      });
      return Array.from(set).sort();
    },
    getData(contractorFilter = "all") {
      let list = (window.db && window.db.getDispatchLogs) ? window.db.getDispatchLogs() : [];

      list = [...list].sort((a, b) => (parseInt(b.sr_no, 10) || parseInt(b.id, 10) || 0) - (parseInt(a.sr_no, 10) || parseInt(a.id, 10) || 0));

      const syncWithPage = Boolean(document.getElementById("whatsapp-sync-filters-toggle")?.checked !== false);
      const searchQuery = getWhatsAppEffectiveSearch("dis-search-input", syncWithPage);
      const selectedCat = syncWithPage ? (document.getElementById("filter-dis-category")?.value || "").toLowerCase().trim() : "";
      const selectedCont = syncWithPage ? (document.getElementById("filter-dis-contractor")?.value || "").toLowerCase().trim() : "";
      const dateFromVal = syncWithPage ? (document.getElementById("filter-dis-date-from")?.value || "") : "";
      const dateToVal = syncWithPage ? (document.getElementById("filter-dis-date-to")?.value || "") : "";

      const filterParts = [];
      if (searchQuery) filterParts.push(formatWhatsAppFilterSummary(searchQuery));
      if (selectedCat) filterParts.push(`Cat: ${selectedCat.toUpperCase()}`);
      if (selectedCont) filterParts.push(`Cont: ${selectedCont}`);
      if (dateFromVal) {
        filterParts.push(`Date: ${dateFromVal}${dateToVal && dateToVal !== dateFromVal ? ` to ${dateToVal}` : ""}`);
      }

      if (searchQuery || (syncWithPage && (selectedCat || selectedCont || dateFromVal || dateToVal))) {
        list = list.filter(item => {
          const resolvedCont = resolveLogContractor(item);
          const queryPassed = matchesMultiStyleSearch(searchQuery, [
            item.style_code,
            item.category,
            item.challan_dis,
            item.contractor_name,
            resolvedCont,
            item.remarks,
            item.date_dispatch
          ]);

          const catPassed = !selectedCat || (item.category || "").toLowerCase() === selectedCat;
          const contPassed = !selectedCont ||
            (item.contractor_name || "").toLowerCase() === selectedCont ||
            resolvedCont.toLowerCase() === selectedCont;
          const datePassed = matchesLogDateFilter(item.date_dispatch, dateFromVal, dateToVal);

          return queryPassed && catPassed && contPassed && datePassed;
        });
      }

      const masterList = (window.db && window.db.getMasterInventory) ? window.db.getMasterInventory() : [];

      const rows = list.map((item, idx) => {
        const cont = resolveLogContractor(item) || "-";
        const mMatch = masterList.find(m =>
          (m.style_code || "").trim().toLowerCase() === (item.style_code || "").trim().toLowerCase() &&
          (m.category || "").trim().toLowerCase() === (item.category || "").trim().toLowerCase()
        );
        const cutQty = (item.cut_qty != null && item.cut_qty !== "") ? Number(item.cut_qty) : (mMatch ? (mMatch.cut_qty || 0) : 0);

        return {
          sr_no: item.sr_no || item.id || (idx + 1),
          date_dispatch: item.date_dispatch || item.date_dispatched || "-",
          challan_dis: item.challan_dis || item.challan_no || "-",
          style_code: item.style_code || "",
          category: item.category || "SHIRT",
          contractor_name: cont,
          cut_qty: cutQty,
          dispatch_qty: Number(item.dispatch_qty) || 0,
          remarks: item.remarks || "-"
        };
      });

      let filteredRows = rows;
      if (contractorFilter && contractorFilter !== "all") {
        filterParts.push(`Contractor: ${contractorFilter}`);
        filteredRows = rows.filter(r => (r.contractor_name || "").toLowerCase() === contractorFilter.toLowerCase());
      }

      const totals = {
        cut_qty: filteredRows.reduce((s, r) => s + (Number(r.cut_qty) || 0), 0),
        dispatch_qty: filteredRows.reduce((s, r) => s + (Number(r.dispatch_qty) || 0), 0)
      };

      return { rows: filteredRows, totals, filterDesc: filterParts.join(" • ") };
    },
    columns: [
      { id: "sr_no", label: "SR NO", default: true, align: "center", width: 55, get: (r) => r.sr_no },
      { id: "date_dispatch", label: "DATE", default: true, align: "center", width: 95, get: (r) => r.date_dispatch },
      { id: "challan_dis", label: "CHALLAN #", default: true, align: "center", width: 100, get: (r) => r.challan_dis },
      { id: "style_code", label: "STYLE CODE", default: true, align: "left", width: 135, isStyleCode: true, get: (r) => r.style_code },
      { id: "category", label: "CATEGORY", default: true, align: "center", width: 95, get: (r) => r.category },
      { id: "contractor_name", label: "CONTRACTOR", default: true, align: "left", width: 130, isContractor: true, get: (r) => r.contractor_name },
      { id: "cut_qty", label: "CUT QTY", default: true, align: "right", width: 90, isNumeric: true, get: (r) => r.cut_qty },
      { id: "dispatch_qty", label: "DISPATCH QTY", default: true, align: "right", width: 105, isNumeric: true, get: (r) => r.dispatch_qty },
      { id: "remarks", label: "STATUS / REMARKS", default: true, align: "left", width: 175, isMultiline: true, get: (r) => r.remarks }
    ]
  },

  designer: {
    id: "designer",
    title: "DESIGNER PCS & STOCK TRANSFER",
    subtitle: "Designer Sample Pieces & Stock Movement Status",
    getDatePeriod() {
      return new Date().toLocaleDateString("en-GB");
    },
    getContractors() {
      return [];
    },
    getData() {
      const syncWithPage = Boolean(document.getElementById("whatsapp-sync-filters-toggle")?.checked !== false);
      const waQuery = getWhatsAppEffectiveSearch("ds-search-input", syncWithPage);
      let list = [];
      if (syncWithPage) {
        list = getFilteredDesignerSamples(waQuery).list;
      } else {
        list = (window.db && window.db.getDesignerSamples ? [...window.db.getDesignerSamples()] : [])
          .filter(item => matchesMultiStyleSearch(waQuery, [item.style_code, item.item_type, item.challan_no, item.remarks, item.entry_date]));
      }

      list = [...list].sort((a, b) => (parseInt(b.sr_no, 10) || parseInt(b.id, 10) || 0) - (parseInt(a.sr_no, 10) || parseInt(a.id, 10) || 0));

      const rows = list.map((item, idx) => ({
        sr_no: item.sr_no || item.id || (idx + 1),
        entry_date: item.entry_date || "-",
        challan_no: item.challan_no || "-",
        style_code: item.style_code || "",
        item_type: item.item_type || "Shirt",
        qty: parseInt(item.qty, 10) || 1,
        stock_status: item.moved_to_stock ? "✅ Moved to Stock" : "⏳ Pending",
        moved_date: item.moved_date || "-",
        remarks: item.remarks || "Designer Sample"
      }));

      const totals = {
        qty: rows.reduce((s, r) => s + (Number(r.qty) || 0), 0)
      };

      const filterParts = [];
      if (waQuery) filterParts.push(formatWhatsAppFilterSummary(waQuery));
      return { rows, totals, filterDesc: filterParts.join(" • ") };
    },
    columns: [
      { id: "sr_no", label: "SR NO", default: true, align: "center", width: 52, get: (r) => r.sr_no },
      { id: "entry_date", label: "DATE", default: true, align: "center", width: 95, get: (r) => r.entry_date },
      { id: "challan_no", label: "CHALLAN #", default: true, align: "center", width: 95, get: (r) => r.challan_no },
      { id: "style_code", label: "STYLE NO", default: true, align: "left", width: 135, isStyleCode: true, get: (r) => r.style_code },
      { id: "item_type", label: "ITEM", default: true, align: "center", width: 90, get: (r) => r.item_type },
      { id: "qty", label: "QTY", default: true, align: "right", width: 68, isNumeric: true, get: (r) => r.qty },
      { id: "stock_status", label: "STOCK STATUS", default: true, align: "center", width: 135, get: (r) => r.stock_status },
      { id: "moved_date", label: "MOVED DATE", default: false, align: "center", width: 100, get: (r) => r.moved_date },
      { id: "remarks", label: "REMARKS", default: true, align: "left", width: 180, isMultiline: true, get: (r) => r.remarks }
    ]
  },

  pending_styles: {
    id: "pending_styles",
    title: "PENDING STYLES & ZERO-CHALLAN TRACKER",
    subtitle: "Distributed (Not Received) & Arrived (0 Stock Challan) Styles",
    getDatePeriod() {
      return new Date().toLocaleDateString("en-GB");
    },
    getContractors() {
      const rows = (window.db && window.db.getPendingStylesPipeline) ? window.db.getPendingStylesPipeline() : [];
      const set = new Set();
      rows.forEach(r => {
        if (r.contractor_name && r.contractor_name !== "-" && r.contractor_name.toLowerCase() !== "unassigned") {
          set.add(r.contractor_name.trim());
        }
      });
      return Array.from(set).sort();
    },
    getData(contractorFilter = "all") {
      const syncWithPage = Boolean(document.getElementById("whatsapp-sync-filters-toggle")?.checked !== false);
      const waQuery = getWhatsAppEffectiveSearch("ps-search-input", syncWithPage);
      let list = syncWithPage
        ? getFilteredPendingStyles(waQuery).list
        : ((window.db && window.db.getPendingStylesPipeline)
            ? window.db.getPendingStylesPipeline().filter(r =>
                (!r.is_resolved && r.stage !== "resolved") &&
                matchesMultiStyleSearch(waQuery, [r.style_code, r.category, r.contractor_name, r.floor, r.ref_date, r.challan_rec, r.remarks])
              )
            : []);

      const filterParts = [];
      if (waQuery) filterParts.push(formatWhatsAppFilterSummary(waQuery));
      if (contractorFilter && contractorFilter !== "all") {
        filterParts.push(`Contractor: ${contractorFilter}`);
        list = list.filter(item => (item.contractor_name || "").toLowerCase().includes(contractorFilter.toLowerCase()));
      }

      const stageMap = {
        not_received: "Not Received",
        no_challan: "0 Stock Challan",
        dispatched_ready: "Challan Sent",
        resolved: "Resolved",
        manual_hold: "Manual Pending"
      };

      const rows = list.map((item, idx) => ({
        sr_no: idx + 1,
        stage_label: (stageMap[item.stage] || item.stage) + (item.is_manual ? " (M)" : ""),
        style_code: item.style_code || "",
        category: item.category || "Shirt",
        contractor_name: item.contractor_name || "Unassigned",
        ref_date: item.ref_date || "-",
        floor: item.floor || "-",
        challan_rec: item.challan_rec || "-",
        expected_qty: Number(item.expected_qty) || 0,
        received_qty: Number(item.received_qty) || 0,
        dispatch_qty: Number(item.dispatch_qty) || 0,
        remarks: item.remarks || "-"
      }));

      const totals = {
        expected_qty: rows.reduce((s, r) => s + (Number(r.expected_qty) || 0), 0),
        received_qty: rows.reduce((s, r) => s + (Number(r.received_qty) || 0), 0),
        dispatch_qty: rows.reduce((s, r) => s + (Number(r.dispatch_qty) || 0), 0)
      };

      return { rows, totals, filterDesc: filterParts.join(" • ") };
    },
    columns: [
      { id: "sr_no", label: "SR NO", default: true, align: "center", width: 52, get: (r) => r.sr_no },
      { id: "stage_label", label: "STAGE", default: true, align: "center", width: 128, get: (r) => r.stage_label },
      { id: "style_code", label: "STYLE CODE", default: true, align: "left", width: 135, isStyleCode: true, get: (r) => r.style_code },
      { id: "category", label: "CATEGORY", default: true, align: "center", width: 85, get: (r) => r.category },
      { id: "contractor_name", label: "CONTRACTOR", default: true, align: "left", width: 125, isContractor: true, get: (r) => r.contractor_name },
      { id: "ref_date", label: "DATE", default: true, align: "center", width: 95, get: (r) => r.ref_date },
      { id: "floor", label: "FLOOR", default: false, align: "center", width: 70, get: (r) => r.floor },
      { id: "challan_rec", label: "CHALLAN #", default: false, align: "center", width: 100, isMultiline: true, get: (r) => r.challan_rec },
      { id: "expected_qty", label: "DIST/CUT QTY", default: true, align: "right", width: 92, isNumeric: true, get: (r) => r.expected_qty },
      { id: "received_qty", label: "REC QTY", default: true, align: "right", width: 82, isNumeric: true, get: (r) => r.received_qty },
      { id: "dispatch_qty", label: "CHALLAN", default: true, align: "right", width: 78, isNumeric: true, isBalance: true, get: (r) => r.dispatch_qty },
      { id: "remarks", label: "REMARKS", default: true, align: "left", width: 175, isMultiline: true, get: (r) => r.remarks }
    ]
  },

  wages: {
    id: "wages",
    title: "WAGES & COMMISSION DETAILED SHEET",
    subtitle: "Contractor Wages, Cariger Amount, Commission & Deductions",
    getDatePeriod() {
      if (typeof getActiveWagesPeriod === "function") {
        const p = getActiveWagesPeriod();
        if (p) return p;
      }
      return new Date().toLocaleDateString("en-GB");
    },
    getContractors() {
      const period = (typeof getActiveWagesPeriod === "function" ? getActiveWagesPeriod() : "") || "";
      const summaryList = (window.db && window.db.getAllContractorsWagesSummary)
        ? window.db.getAllContractorsWagesSummary(period)
        : [];
      return summaryList.map(c => c.contractor_name).filter(Boolean).sort();
    },
    getData(contractorFilter = "all") {
      const period = (typeof getActiveWagesPeriod === "function" ? getActiveWagesPeriod() : "") || "";
      const syncWithPage = Boolean(document.getElementById("whatsapp-sync-filters-toggle")?.checked !== false);
      const searchQuery = getWhatsAppEffectiveSearch("wages-search-input", syncWithPage);

      const filterParts = [];
      if (searchQuery) filterParts.push(formatWhatsAppFilterSummary(searchQuery));

      let targetCont = "";
      if (contractorFilter && contractorFilter !== "all") {
        targetCont = contractorFilter;
        filterParts.push(`Contractor: ${targetCont}`);
      } else if (typeof _wagesActiveSubTab === "string" && _wagesActiveSubTab.startsWith("contractor:")) {
        targetCont = _wagesActiveSubTab.slice("contractor:".length);
        filterParts.push(`Contractor: ${targetCont}`);
      }

      const splitRowsPeriod = window.db?.getContractorPaySplits ? window.db.getContractorPaySplits(period, "all") : [];
      let sourceRows = targetCont
        ? (window.db?.getContractorPaySplits ? window.db.getContractorPaySplits(period, targetCont) : [])
        : splitRowsPeriod;

      if (searchQuery) {
        sourceRows = sourceRows.filter(r => matchesMultiStyleSearch(searchQuery, [
          r.style_code, r.category, r.contractor_name, r.remarks
        ]));
      }

      const rows = sourceRows.map((r, i) => {
        const m = window.db?.computeContractorPayRowMetrics
          ? window.db.computeContractorPayRowMetrics(r, splitRowsPeriod)
          : {};
        return {
          sr_no: i + 1,
          style_code: r.style_code || "",
          category: r.category || "SHIRT",
          contractor_name: r.contractor_name || targetCont || "-",
          cutting_qty: Number(m.cuttingQty) || 0,
          pcs_qty: Number(m.pcsQty) || 0,
          contractor_rate: Number(m.contractorRate) || 0,
          karigar_rate: Number(m.karigarRate) || 0,
          commission_pc: Number((m.commPerPc || 0).toFixed(2)),
          commission_total: Math.round(Number(m.commissionTotalRaw) || 0),
          cariger_amount: Math.round(Number(m.carigerAmount) || 0),
          other_rec_pcs: Number(m.otherRecPcs) || 0,
          deduction_pcs: Number(m.deductionPcs) || 0,
          balance_pcs: Number(m.balancePcs) || 0,
          remarks: r.remarks || "-"
        };
      });

      const totals = {
        cutting_qty: rows.reduce((s, r) => s + (Number(r.cutting_qty) || 0), 0),
        pcs_qty: rows.reduce((s, r) => s + (Number(r.pcs_qty) || 0), 0),
        commission_total: rows.reduce((s, r) => s + (Number(r.commission_total) || 0), 0),
        cariger_amount: rows.reduce((s, r) => s + (Number(r.cariger_amount) || 0), 0),
        other_rec_pcs: rows.reduce((s, r) => s + (Number(r.other_rec_pcs) || 0), 0),
        deduction_pcs: rows.reduce((s, r) => s + (Number(r.deduction_pcs) || 0), 0),
        balance_pcs: rows.reduce((s, r) => s + (Number(r.balance_pcs) || 0), 0)
      };

      return { rows, totals, filterDesc: filterParts.join(" • ") };
    },
    columns: [
      { id: "sr_no", label: "SR.NO", default: true, align: "center", width: 48, get: (r) => r.sr_no },
      { id: "style_code", label: "STYLE CODE", default: true, align: "left", width: 130, isStyleCode: true, get: (r) => r.style_code },
      { id: "category", label: "CATEGORY", default: true, align: "center", width: 80, get: (r) => r.category },
      { id: "contractor_name", label: "CONTRACTOR", default: true, align: "left", width: 115, isContractor: true, get: (r) => r.contractor_name },
      { id: "cutting_qty", label: "CUTTING", default: true, align: "right", width: 78, isNumeric: true, get: (r) => r.cutting_qty },
      { id: "pcs_qty", label: "PCS QTY", default: true, align: "right", width: 78, isNumeric: true, get: (r) => r.pcs_qty },
      { id: "contractor_rate", label: "CONT RATE", default: false, align: "right", width: 82, isNumeric: true, get: (r) => r.contractor_rate },
      { id: "karigar_rate", label: "KAR RATE", default: true, align: "right", width: 78, isNumeric: true, get: (r) => r.karigar_rate },
      { id: "commission_pc", label: "COMM/PC", default: false, align: "right", width: 75, isNumeric: true, get: (r) => r.commission_pc },
      { id: "commission_total", label: "COMM AMT", default: true, align: "right", width: 92, isNumeric: true, get: (r) => r.commission_total },
      { id: "cariger_amount", label: "CARIGER AMT", default: true, align: "right", width: 98, isNumeric: true, get: (r) => r.cariger_amount },
      { id: "other_rec_pcs", label: "OTHER REC", default: false, align: "right", width: 80, isNumeric: true, get: (r) => r.other_rec_pcs },
      { id: "deduction_pcs", label: "DEDUCTION", default: true, align: "right", width: 82, isNumeric: true, get: (r) => r.deduction_pcs },
      { id: "balance_pcs", label: "BALANCE", default: true, align: "right", width: 80, isNumeric: true, isBalance: true, get: (r) => r.balance_pcs },
      { id: "remarks", label: "REMARKS", default: true, align: "left", width: 175, isMultiline: true, get: (r) => r.remarks }
    ]
  },

  master: {
    id: "master",
    title: "MASTER INVENTORY & ACTIVE STYLES",
    subtitle: "Complete Hand Embroidery Style Production Balances",
    getDatePeriod() {
      return new Date().toLocaleDateString("en-GB");
    },
    getContractors() {
      const list = (window.db && window.db.getMasterInventory) ? window.db.getMasterInventory() : [];
      const set = new Set();
      list.forEach(i => {
        const name = resolveLogContractor(i);
        if (name && name !== "-") set.add(name);
      });
      return Array.from(set).sort();
    },
    getData(contractorFilter = "all") {
      const syncWithPage = Boolean(document.getElementById("whatsapp-sync-filters-toggle")?.checked !== false);
      const searchQuery = getWhatsAppEffectiveSearch("master-search-input", syncWithPage);
      const selectedContractor = syncWithPage ? (document.getElementById("filter-contractor")?.value || "").trim() : "";
      const selectedCategory = syncWithPage ? (document.getElementById("filter-category")?.value || "").trim() : "";
      const selectedBalance = syncWithPage ? (document.getElementById("filter-balance-status")?.value || "").trim() : "";
      const selectedDeadline = syncWithPage ? (document.getElementById("filter-master-deadline")?.value || "").trim() : "";

      const filterParts = [];
      if (searchQuery) filterParts.push(formatWhatsAppFilterSummary(searchQuery));
      if (selectedContractor) filterParts.push(`Cont: ${selectedContractor}`);
      if (selectedCategory) filterParts.push(`Cat: ${selectedCategory.toUpperCase()}`);
      if (selectedBalance) filterParts.push(`Bal: ${selectedBalance}`);
      if (selectedDeadline) filterParts.push(`Deadline: ${selectedDeadline}`);

      let list = getFilteredMasterInventory({
        searchQuery,
        selectedContractor,
        selectedCategory,
        selectedBalance,
        selectedDeadline
      });

      if (contractorFilter && contractorFilter !== "all") {
        filterParts.push(`Contractor: ${contractorFilter}`);
        list = list.filter(item => {
          const cont = resolveLogContractor(item);
          return cont.toLowerCase() === contractorFilter.toLowerCase() ||
            (item.contractor_name || "").toLowerCase() === contractorFilter.toLowerCase();
        });
      }

      const rows = list.map((item, idx) => ({
        sr_no: item.sr_no || (idx + 1),
        style_code: item.style_code || "",
        category: item.category || "SHIRT",
        contractor_name: resolveLogContractor(item) || "-",
        cut_qty: Number(item.cut_qty) || 0,
        received_qty: Number(item.received_qty) || 0,
        balance_from_stock: Number(item.balance_from_stock) || 0,
        date_receive: item.date_receive || "-",
        challan_rec: item.challan_rec || "-",
        dispatch_from_hemb: Number(item.dispatch_from_hemb) || 0,
        balance_from_hemb: Number(item.balance_from_hemb) || 0,
        total_balance: Number(item.total_balance) || ((Number(item.balance_from_stock) || 0) + (Number(item.balance_from_hemb) || 0)),
        date_dispatch: item.date_dispatch || "-",
        challan_dis: item.challan_dis || "-",
        target_date: item.target_date || "-",
        status: item.status || "ACTIVE",
        remarks: item.remarks || "-"
      }));

      const totals = {
        cut_qty: rows.reduce((s, r) => s + (Number(r.cut_qty) || 0), 0),
        received_qty: rows.reduce((s, r) => s + (Number(r.received_qty) || 0), 0),
        balance_from_stock: rows.reduce((s, r) => s + (Number(r.balance_from_stock) || 0), 0),
        dispatch_from_hemb: rows.reduce((s, r) => s + (Number(r.dispatch_from_hemb) || 0), 0),
        balance_from_hemb: rows.reduce((s, r) => s + (Number(r.balance_from_hemb) || 0), 0),
        total_balance: rows.reduce((s, r) => s + (Number(r.total_balance) || 0), 0)
      };

      return { rows, totals, filterDesc: filterParts.join(" • ") };
    },
    columns: [
      { id: "sr_no", label: "SR NO", default: true, align: "center", width: 50, get: (r) => r.sr_no },
      { id: "style_code", label: "STYLE CODE", default: true, align: "left", width: 135, isStyleCode: true, get: (r) => r.style_code },
      { id: "category", label: "CATEGORY", default: true, align: "center", width: 85, get: (r) => r.category },
      { id: "contractor_name", label: "CONTRACTOR", default: true, align: "left", width: 120, isContractor: true, get: (r) => r.contractor_name },
      { id: "cut_qty", label: "CUT QTY", default: true, align: "right", width: 82, isNumeric: true, get: (r) => r.cut_qty },
      { id: "received_qty", label: "REC QTY", default: true, align: "right", width: 82, isNumeric: true, get: (r) => r.received_qty },
      { id: "balance_from_stock", label: "BAL STOCK", default: true, align: "right", width: 88, isNumeric: true, isBalance: true, get: (r) => r.balance_from_stock },
      { id: "date_receive", label: "DATE REC", default: false, align: "center", width: 108, isMultiline: true, get: (r) => r.date_receive },
      { id: "challan_rec", label: "CHALLAN REC", default: false, align: "center", width: 108, isMultiline: true, get: (r) => r.challan_rec },
      { id: "dispatch_from_hemb", label: "DISPATCH H-EMB", default: true, align: "right", width: 100, isNumeric: true, get: (r) => r.dispatch_from_hemb },
      { id: "balance_from_hemb", label: "BAL H-EMB", default: true, align: "right", width: 88, isNumeric: true, isBalance: true, get: (r) => r.balance_from_hemb },
      { id: "total_balance", label: "TOTAL BAL", default: true, align: "right", width: 88, isNumeric: true, isBalance: true, get: (r) => r.total_balance },
      { id: "date_dispatch", label: "DATE DIS", default: false, align: "center", width: 108, isMultiline: true, get: (r) => r.date_dispatch },
      { id: "challan_dis", label: "CHALLAN DIS", default: false, align: "center", width: 108, isMultiline: true, get: (r) => r.challan_dis },
      { id: "target_date", label: "DUE DATE", default: false, align: "center", width: 92, get: (r) => r.target_date },
      { id: "status", label: "STATUS", default: false, align: "center", width: 80, get: (r) => r.status },
      { id: "remarks", label: "REMARKS", default: true, align: "left", width: 165, isMultiline: true, get: (r) => r.remarks }
    ]
  }
};

function getSavedWhatsAppColumns(sheetKey) {
  const key = `craftflow_whatsapp_cols_${sheetKey}`;
  const stored = localStorage.getItem(key);
  if (stored) {
    try {
      let parsed = JSON.parse(stored);
      if (Array.isArray(parsed) && parsed.length > 0) {
        // Map legacy column IDs to current column IDs
        parsed = parsed.map(id => {
          if (id === "date_received") return "date_receive";
          if (id === "date_dispatched") return "date_dispatch";
          if (id === "challan_no") return sheetKey === "dispatch" ? "challan_dis" : "challan_rec";
          if (id === "cut_order_qty") return "cut_qty";
          return id;
        });
        return parsed;
      }
    } catch (e) {
      console.warn("Failed reading saved whatsapp cols:", e);
    }
  }
  return null;
}

function saveWhatsAppColumns(sheetKey, colIds) {
  const key = `craftflow_whatsapp_cols_${sheetKey}`;
  try {
    localStorage.setItem(key, JSON.stringify(colIds));
    return true;
  } catch (e) {
    console.error("Failed saving whatsapp cols:", e);
    return false;
  }
}

function resetSavedWhatsAppColumns(sheetKey) {
  const key = `craftflow_whatsapp_cols_${sheetKey}`;
  try {
    localStorage.removeItem(key);
  } catch (e) {
    console.error("Failed clearing saved cols:", e);
  }
}

function initWhatsAppTableController() {
  if (whatsappControllerInitialized) return;
  whatsappControllerInitialized = true;

  // Global click delegate for any button opening WhatsApp Image modal
  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".btn-open-table-whatsapp-img");
    if (btn) {
      const sheet = btn.getAttribute("data-sheet") || "daily";
      openWhatsAppTableImageModal(sheet);
    }
  });

  // Sheet change listener
  document.getElementById("whatsapp-sheet-select")?.addEventListener("change", (e) => {
    switchWhatsAppSheet(e.target.value);
  });

  // Contractor change listener
  document.getElementById("whatsapp-contractor-select")?.addEventListener("change", (e) => {
    currentWhatsAppContractor = e.target.value;
    renderWhatsAppTableImage();
  });

  // Summary toggle
  document.getElementById("whatsapp-include-totals-toggle")?.addEventListener("change", () => {
    renderWhatsAppTableImage();
  });

  // Bulk column buttons
  document.getElementById("btn-whatsapp-cols-all")?.addEventListener("click", () => {
    const checkboxes = document.querySelectorAll("#whatsapp-columns-container input[type='checkbox']");
    checkboxes.forEach(cb => { cb.checked = true; });
    renderWhatsAppTableImage();
  });

  document.getElementById("btn-whatsapp-cols-none")?.addEventListener("click", () => {
    const checkboxes = document.querySelectorAll("#whatsapp-columns-container input[type='checkbox']");
    checkboxes.forEach((cb, idx) => { cb.checked = (idx === 0 || idx === 1); });
    renderWhatsAppTableImage();
  });

  document.getElementById("btn-whatsapp-cols-reset")?.addEventListener("click", () => {
    const def = WHATSAPP_SHEET_DEFS[currentWhatsAppSheet];
    if (!def) return;
    const checkboxes = document.querySelectorAll("#whatsapp-columns-container input[type='checkbox']");
    checkboxes.forEach(cb => {
      const colId = cb.getAttribute("data-col-id");
      const cDef = def.columns.find(c => c.id === colId);
      cb.checked = cDef ? Boolean(cDef.default) : true;
    });
    renderWhatsAppTableImage();
  });

  // Save Column Preferences Button
  document.getElementById("btn-whatsapp-save-cols")?.addEventListener("click", () => {
    const selected = getActiveWhatsAppSelectedColIds();
    if (selected.length === 0) {
      showToast("Please select at least 1 column before saving.", "error");
      return;
    }
    const ok = saveWhatsAppColumns(currentWhatsAppSheet, selected);
    if (ok) {
      const badge = document.getElementById("whatsapp-saved-settings-badge");
      if (badge) badge.style.display = "inline";
      const fb = document.getElementById("whatsapp-save-feedback");
      if (fb) {
        fb.style.display = "block";
        setTimeout(() => { fb.style.display = "none"; }, 3500);
      }
      showToast("Column preferences saved! Hamza Flow will remember your columns.", "success");
    }
  });

  // Reset Saved Preferences Button
  document.getElementById("btn-whatsapp-reset-saved-cols")?.addEventListener("click", () => {
    resetSavedWhatsAppColumns(currentWhatsAppSheet);
    const badge = document.getElementById("whatsapp-saved-settings-badge");
    if (badge) badge.style.display = "none";
    document.getElementById("btn-whatsapp-cols-reset")?.click();
    showToast("Preferences reset to default.", "info");
  });

  // Active table filter sync toggle
  document.getElementById("whatsapp-sync-filters-toggle")?.addEventListener("change", (e) => {
    const waInput = document.getElementById("whatsapp-multistyle-input");
    const cfg = MULTI_STYLE_TABLE_CONFIGS[currentWhatsAppSheet];
    if (waInput) {
      waInput.value = (e.target.checked && cfg)
        ? (document.getElementById(cfg.inputId)?.value || "")
        : "";
    }
    renderWhatsAppTableImage();
  });

  // Live Multi-Style input directly inside WhatsApp Modal
  const waStyleInput = document.getElementById("whatsapp-multistyle-input");
  if (waStyleInput) {
    waStyleInput.addEventListener("input", debounce(() => {
      renderWhatsAppTableImage();
    }, 120));
  }

  document.getElementById("btn-whatsapp-clear-styles")?.addEventListener("click", () => {
    if (waStyleInput) waStyleInput.value = "";
    renderWhatsAppTableImage();
  });

  document.getElementById("btn-whatsapp-pick-styles")?.addEventListener("click", () => {
    openMultiStyleFilterModal(currentWhatsAppSheet || "master", "whatsapp");
  });

  // Fit to screen / 100% Zoom toggle
  document.getElementById("btn-whatsapp-toggle-zoom")?.addEventListener("click", () => {
    const viewport = document.getElementById("whatsapp-preview-viewport");
    const zoomText = document.getElementById("whatsapp-zoom-text");
    const zoomIcon = document.getElementById("whatsapp-zoom-icon");
    if (!viewport) return;
    const isFit = viewport.classList.toggle("fit-to-screen");
    if (zoomText) zoomText.textContent = isFit ? "100% Full View" : "Fit to Screen";
    if (zoomIcon) zoomIcon.textContent = isFit ? "🔍" : "↔️";
  });

  // Action Buttons: Copy, Download, WhatsApp Web
  document.getElementById("btn-whatsapp-copy-clipboard")?.addEventListener("click", copyWhatsAppTableImageToClipboard);
  document.getElementById("btn-whatsapp-download-image")?.addEventListener("click", downloadWhatsAppTableImage);
  document.getElementById("btn-whatsapp-open-web")?.addEventListener("click", () => {
    window.open("https://web.whatsapp.com", "_blank");
  });

  // Print Studio connector
  document.getElementById("btn-studio-whatsapp-image")?.addEventListener("click", () => {
    if (typeof closeModal === "function") closeModal("modal-print-studio");
    const active = (typeof printStudioActiveSheet !== "undefined" && printStudioActiveSheet) ? printStudioActiveSheet : "daily";
    openWhatsAppTableImageModal(active.startsWith("wages_") ? "wages" : active);
  });
}

function openWhatsAppTableImageModal(sheetKey = "daily", opts = {}) {
  initWhatsAppTableController();
  initMultiStyleFilterController();

  // Reset zoom toggle UI state to match default fit-to-screen
  const viewport = document.getElementById("whatsapp-preview-viewport");
  const zoomText = document.getElementById("whatsapp-zoom-text");
  const zoomIcon = document.getElementById("whatsapp-zoom-icon");
  if (viewport) {
    viewport.classList.add("fit-to-screen");
    if (zoomText) zoomText.textContent = "100% Full View";
    if (zoomIcon) zoomIcon.textContent = "🔍";
  }

  // Ensure sync filters toggle is checked by default
  const syncToggle = document.getElementById("whatsapp-sync-filters-toggle");
  if (syncToggle) syncToggle.checked = true;

  switchWhatsAppSheet(sheetKey, opts);
  if (typeof openModal === "function") {
    openModal("modal-whatsapp-table-image");
  }
}

function switchWhatsAppSheet(sheetKey, opts = {}) {
  if (!WHATSAPP_SHEET_DEFS[sheetKey]) sheetKey = "daily";
  currentWhatsAppSheet = sheetKey;
  currentWhatsAppContractor = "all";

  const sheetSelect = document.getElementById("whatsapp-sheet-select");
  if (sheetSelect) sheetSelect.value = sheetKey;

  const waStyleInput = document.getElementById("whatsapp-multistyle-input");
  const syncWithPage = Boolean(document.getElementById("whatsapp-sync-filters-toggle")?.checked !== false);
  const cfg = MULTI_STYLE_TABLE_CONFIGS[sheetKey];
  if (waStyleInput) {
    if (opts && opts.presetStyleQuery !== undefined) {
      waStyleInput.value = opts.presetStyleQuery;
    } else if (syncWithPage && cfg) {
      waStyleInput.value = document.getElementById(cfg.inputId)?.value || "";
    } else {
      waStyleInput.value = "";
    }
  }

  populateWhatsAppContractorDropdown(sheetKey);
  renderWhatsAppColumnCheckboxes(sheetKey);
  renderWhatsAppTableImage();
}

function populateWhatsAppContractorDropdown(sheetKey) {
  const select = document.getElementById("whatsapp-contractor-select");
  const countEl = document.getElementById("whatsapp-contractor-count");
  if (!select) return;

  const def = WHATSAPP_SHEET_DEFS[sheetKey];
  const contractors = def ? def.getContractors() : [];

  select.innerHTML = `<option value="all">👥 All Contractors (Whole Sheet)</option>` +
    contractors.map(c => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");

  select.value = "all";
  if (countEl) {
    countEl.textContent = `${contractors.length} active contractors`;
  }
}

function renderWhatsAppColumnCheckboxes(sheetKey) {
  const container = document.getElementById("whatsapp-columns-container");
  const badge = document.getElementById("whatsapp-saved-settings-badge");
  if (!container) return;

  const def = WHATSAPP_SHEET_DEFS[sheetKey];
  if (!def) return;

  const savedCols = getSavedWhatsAppColumns(sheetKey);
  if (badge) {
    badge.style.display = savedCols ? "inline" : "none";
  }

  container.innerHTML = def.columns.map(col => {
    const isChecked = savedCols ? savedCols.includes(col.id) : Boolean(col.default);
    return `
      <label class="whatsapp-col-checkbox-label">
        <input type="checkbox" data-col-id="${escapeHtml(col.id)}" ${isChecked ? "checked" : ""} style="accent-color: #25d366; width: 16px; height: 16px;">
        <span>${escapeHtml(col.label)}</span>
      </label>
    `;
  }).join("");

  // Attach live listener to checkboxes
  const cbs = container.querySelectorAll("input[type='checkbox']");
  cbs.forEach(cb => {
    cb.addEventListener("change", () => {
      renderWhatsAppTableImage();
    });
  });
}

function getActiveWhatsAppSelectedColIds() {
  const container = document.getElementById("whatsapp-columns-container");
  if (!container) return [];
  const cbs = container.querySelectorAll("input[type='checkbox']:checked");
  return Array.from(cbs).map(cb => cb.getAttribute("data-col-id"));
}

function wrapCanvasText(ctx, text, maxWidth, maxLines = 4) {
  const raw = String(text != null ? text : "-");
  if (maxWidth <= 8) return [raw];

  const paragraphs = raw.split(/\r?\n/);
  const lines = [];

  for (let pIdx = 0; pIdx < paragraphs.length; pIdx++) {
    const para = paragraphs[pIdx].trim();
    if (!para) {
      if (lines.length < maxLines) lines.push("-");
      continue;
    }
    const words = para.split(/\s+/);
    let curLine = "";
    for (let wIdx = 0; wIdx < words.length; wIdx++) {
      let word = words[wIdx];
      // Split overly long unspaced tokens (e.g. "260683/260682/260681")
      if (ctx.measureText(word).width > maxWidth) {
        if (curLine) {
          lines.push(curLine);
          curLine = "";
        }
        let chunk = "";
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
            if (lines.length >= maxLines) break;
          } else {
            chunk += ch;
          }
        }
        curLine = chunk;
        if (lines.length >= maxLines) break;
        continue;
      }

      const candidate = curLine ? `${curLine} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        curLine = candidate;
      } else {
        if (curLine) lines.push(curLine);
        curLine = word;
        if (lines.length >= maxLines) break;
      }
    }
    if (curLine && lines.length < maxLines) {
      lines.push(curLine);
    }
    if (lines.length >= maxLines) break;
  }

  if (lines.length === 0) return [raw];
  if (lines.length > maxLines) lines.length = maxLines;
  // Ellipsis on last line only if overflowed
  const joinedLen = lines.join(" ").length;
  if (lines.length === maxLines && raw.length > joinedLen + 2) {
    let last = lines[maxLines - 1];
    while (last.length > 1 && ctx.measureText(last + "…").width > maxWidth) {
      last = last.slice(0, -1);
    }
    lines[maxLines - 1] = last + "…";
  }
  return lines;
}

function renderWhatsAppTableImage() {
  const canvas = document.getElementById("whatsapp-table-canvas");
  const badge = document.getElementById("whatsapp-preview-badge");
  if (!canvas) return;

  const def = WHATSAPP_SHEET_DEFS[currentWhatsAppSheet];
  if (!def) return;

  const selectedColIds = getActiveWhatsAppSelectedColIds();
  const activeCols = def.columns.filter(c => selectedColIds.includes(c.id));

  if (activeCols.length === 0) {
    canvas.width = 600;
    canvas.height = 180;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#64748b";
    ctx.font = "bold 16px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("No columns selected! Please check at least 1 column on the left.", 300, 95);
    if (badge) badge.textContent = "0 columns selected";
    return;
  }

  const { rows, totals, filterDesc } = def.getData(currentWhatsAppContractor);
  const includeTotals = Boolean(document.getElementById("whatsapp-include-totals-toggle")?.checked);
  const datePeriodStr = def.getDatePeriod();

  // Update filter hint in UI sidebar
  const filterHintEl = document.getElementById("whatsapp-active-filter-hint");
  if (filterHintEl) {
    if (filterDesc) {
      filterHintEl.style.display = "block";
      filterHintEl.innerHTML = `🔍 <strong>Filter Synced:</strong> ${escapeHtml(filterDesc)} (${rows.length} rows)`;
      filterHintEl.style.color = "#38bdf8";
    } else {
      filterHintEl.style.display = "block";
      filterHintEl.innerHTML = `✓ <strong>Whole Table:</strong> Showing all ${rows.length} rows`;
      filterHintEl.style.color = "#10b981";
    }
  }

  // ------------------------------------------------------------------
  // Layout Dimensions, Detailed Wrapping & Safe Retina Scaling
  // ------------------------------------------------------------------
  const PADDING_X = 24;
  const HEADER_HEIGHT = 102;
  const TABLE_HEADER_HEIGHT = 40;
  const BASE_ROW_HEIGHT = 34;
  const LINE_HEIGHT = 15;
  const TOTAL_HEIGHT = (includeTotals && rows.length > 0) ? 40 : 0;
  const FOOTER_HEIGHT = 32;

  const baseColWidths = activeCols.map(c => c.width || 100);
  const totalBaseWidth = baseColWidths.reduce((a, b) => a + b, 0);

  // Expanded width ceiling (up to 2050px) so all Detailed columns fit cleanly
  const targetTableWidth = Math.max(960, Math.min(2050, totalBaseWidth + 60));
  const colWidths = baseColWidths.map(w => Math.round((w / totalBaseWidth) * targetTableWidth));
  const actualTableWidth = colWidths.reduce((a, b) => a + b, 0);

  const ctx = canvas.getContext("2d");

  // Pre-compute multi-line cell text and dynamic row heights for Detailed output
  const rowLayouts = rows.map(row => {
    let maxLinesInRow = 1;
    const cellCells = activeCols.map((col, cIdx) => {
      const colW = colWidths[cIdx];
      const rawVal = col.get(row);
      const isNum = Boolean(col.isNumeric);
      const numVal = isNum ? (Number(rawVal) || 0) : 0;
      const isBalHighlight = Boolean(col.isBalance) && numVal > 0;
      const displayStr = isNum ? numVal.toLocaleString("en-US") : String(rawVal != null ? rawVal : "-");

      let lines = [displayStr];
      if (!isNum && (col.isMultiline || displayStr.includes("\n") || displayStr.length > 18)) {
        ctx.font = col.isStyleCode
          ? "bold 11.5px Inter, sans-serif"
          : (col.isContractor ? "bold 11px Inter, sans-serif" : "500 11px Inter, sans-serif");
        lines = wrapCanvasText(ctx, displayStr, Math.max(24, colW - 16), 4);
      }
      if (lines.length > maxLinesInRow) maxLinesInRow = lines.length;
      return { col, colW, isNum, numVal, isBalHighlight, displayStr, lines };
    });
    const height = Math.max(BASE_ROW_HEIGHT, (maxLinesInRow * LINE_HEIGHT) + 18);
    return { height, cellCells };
  });

  const logicalWidth = actualTableWidth + (PADDING_X * 2);
  const effectiveRowsHeight = rows.length === 0
    ? 60
    : rowLayouts.reduce((s, r) => s + r.height, 0);
  const logicalHeight = HEADER_HEIGHT + TABLE_HEADER_HEIGHT + effectiveRowsHeight + TOTAL_HEIGHT + FOOTER_HEIGHT + 20;

  // Dynamic SCALE prevents browser canvas OOM/null toBlob on huge tables
  const SCALE = logicalHeight > 11000 ? 1 : (logicalHeight > 5500 ? 1.5 : 2);

  canvas.width = Math.round(logicalWidth * SCALE);
  canvas.height = Math.round(logicalHeight * SCALE);
  canvas.style.width = `${logicalWidth}px`;
  canvas.style.height = `${logicalHeight}px`;

  ctx.save();
  ctx.scale(SCALE, SCALE);

  // Background Canvas
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, logicalWidth, logicalHeight);

  // ------------------------------------------------------------------
  // 1. TOP BRANDING & DETAILS BANNER
  // ------------------------------------------------------------------
  const bannerGrad = ctx.createLinearGradient(0, 0, logicalWidth, 0);
  bannerGrad.addColorStop(0, "#0f172a");
  bannerGrad.addColorStop(0.5, "#1e293b");
  bannerGrad.addColorStop(1, "#0f172a");
  ctx.fillStyle = bannerGrad;
  ctx.fillRect(0, 0, logicalWidth, HEADER_HEIGHT);

  const accentGrad = ctx.createLinearGradient(0, 0, logicalWidth, 0);
  accentGrad.addColorStop(0, "#25d366");
  accentGrad.addColorStop(0.5, "#38bdf8");
  accentGrad.addColorStop(1, "#10b981");
  ctx.fillStyle = accentGrad;
  ctx.fillRect(0, HEADER_HEIGHT - 3.5, logicalWidth, 3.5);

  ctx.fillStyle = "#94a3b8";
  ctx.font = "bold 10px Inter, -apple-system, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("HAMZA FLOW  •  HAND EMBROIDERY PRODUCTION SUITE  •  DETAILED REPORT", PADDING_X, 22);

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 17px Inter, -apple-system, sans-serif";
  ctx.fillText(def.title, PADDING_X, 46);

  ctx.font = "600 11px Inter, -apple-system, sans-serif";
  const dateBadgeWidth = drawCanvasBadge(ctx, `📅 ${datePeriodStr}`, PADDING_X, 72, "#38bdf8", "rgba(56, 189, 248, 0.18)");

  let contText = currentWhatsAppContractor !== "all"
    ? `👤 ${currentWhatsAppContractor}${filterDesc ? ` • ${filterDesc}` : ""}`
    : (filterDesc ? `🎯 ${filterDesc}` : "👥 All Contractors (Whole Sheet)");
  if (contText.length > 92) contText = contText.slice(0, 89) + "…";
  const badgeX = PADDING_X + dateBadgeWidth + 10;
  drawCanvasBadge(ctx, contText, badgeX, 72, "#25d366", "rgba(37, 211, 102, 0.18)");

  const countText = filterDesc
    ? `🎯 Filtered: ${rows.length} rows`
    : `📦 All Records: ${rows.length}`;
  ctx.fillStyle = filterDesc ? "#38bdf8" : "#cbd5e1";
  ctx.font = "bold 11.5px Inter, -apple-system, sans-serif";
  ctx.textAlign = "right";
  ctx.fillText(countText, logicalWidth - PADDING_X, 46);

  const timeStr = new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
  ctx.fillStyle = "#64748b";
  ctx.font = "600 10.5px Inter, -apple-system, sans-serif";
  ctx.fillText(`Generated: ${timeStr}`, logicalWidth - PADDING_X, 72);

  // ------------------------------------------------------------------
  // 2. TABLE HEADER ROW
  // ------------------------------------------------------------------
  let curY = HEADER_HEIGHT + 10;
  ctx.fillStyle = "#1e293b";
  ctx.fillRect(PADDING_X, curY, actualTableWidth, TABLE_HEADER_HEIGHT);

  let curX = PADDING_X;
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 10.5px Inter, -apple-system, sans-serif";

  activeCols.forEach((col, idx) => {
    const colW = colWidths[idx];
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1;
    ctx.strokeRect(curX, curY, colW, TABLE_HEADER_HEIGHT);

    let textX = curX + (colW / 2);
    ctx.textAlign = "center";
    if (col.align === "left") {
      textX = curX + 10;
      ctx.textAlign = "left";
    } else if (col.align === "right") {
      textX = curX + colW - 10;
      ctx.textAlign = "right";
    }

    ctx.fillStyle = "#ffffff";
    drawTextWithTruncate(ctx, col.label, textX, curY + 24, colW - 14, col.align);
    curX += colW;
  });

  curY += TABLE_HEADER_HEIGHT;

  // Empty state handling if no records match
  if (rows.length === 0) {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(PADDING_X, curY, actualTableWidth, 60);
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    ctx.strokeRect(PADDING_X, curY, actualTableWidth, 60);
    ctx.fillStyle = "#64748b";
    ctx.font = "italic 12px Inter, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("No table records match active search or multi-style filter.", PADDING_X + (actualTableWidth / 2), curY + 35);
    curY += 60;
  }

  // ------------------------------------------------------------------
  // 3. DATA ROWS (Zebra Striping, Balance Highlights & Multi-line Wrapping)
  // ------------------------------------------------------------------
  rowLayouts.forEach((layout, rIdx) => {
    const rowH = layout.height;
    const isEven = rIdx % 2 === 0;
    const rowBg = isEven ? "#ffffff" : "#f8fafc";

    ctx.fillStyle = rowBg;
    ctx.fillRect(PADDING_X, curY, actualTableWidth, rowH);

    curX = PADDING_X;
    layout.cellCells.forEach(cell => {
      const { col, colW, isNum, isBalHighlight, lines } = cell;

      if (isBalHighlight) {
        ctx.fillStyle = "#ffe4e6";
        ctx.fillRect(curX, curY, colW, rowH);
      }

      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 1;
      ctx.strokeRect(curX, curY, colW, rowH);

      let textX = curX + (colW / 2);
      ctx.textAlign = "center";
      if (col.align === "left") {
        textX = curX + 10;
        ctx.textAlign = "left";
      } else if (col.align === "right") {
        textX = curX + colW - 10;
        ctx.textAlign = "right";
      }

      if (isBalHighlight) {
        ctx.fillStyle = "#e11d48";
        ctx.font = "bold 11px Inter, sans-serif";
      } else if (col.isStyleCode) {
        ctx.fillStyle = "#0284c7";
        ctx.font = "bold 11.5px Inter, sans-serif";
      } else if (col.isContractor) {
        ctx.fillStyle = "#0f172a";
        ctx.font = "bold 11px Inter, sans-serif";
      } else if (isNum) {
        ctx.fillStyle = "#0f172a";
        ctx.font = "600 11px Inter, sans-serif";
      } else {
        ctx.fillStyle = "#334155";
        ctx.font = "500 11px Inter, sans-serif";
      }

      const blockHeight = (lines.length - 1) * LINE_HEIGHT;
      const startY = curY + (rowH / 2) - (blockHeight / 2) + 4;
      lines.forEach((lineStr, lIdx) => {
        drawTextWithTruncate(ctx, lineStr, textX, startY + (lIdx * LINE_HEIGHT), colW - 14, col.align);
      });

      curX += colW;
    });

    curY += rowH;
  });

  // ------------------------------------------------------------------
  // 4. TOTALS ROW (Optional Summary Row)
  // ------------------------------------------------------------------
  if (includeTotals && rows.length > 0) {
    ctx.fillStyle = "#f1f5f9";
    ctx.fillRect(PADDING_X, curY, actualTableWidth, TOTAL_HEIGHT);

    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(PADDING_X, curY);
    ctx.lineTo(PADDING_X + actualTableWidth, curY);
    ctx.stroke();

    curX = PADDING_X;
    let totalLabelDrawn = false;

    activeCols.forEach((col, cIdx) => {
      const colW = colWidths[cIdx];
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1;
      ctx.strokeRect(curX, curY, colW, TOTAL_HEIGHT);

      let textX = curX + (colW / 2);
      ctx.textAlign = "center";
      if (col.align === "left") {
        textX = curX + 10;
        ctx.textAlign = "left";
      } else if (col.align === "right") {
        textX = curX + colW - 10;
        ctx.textAlign = "right";
      }

      ctx.font = "bold 11px Inter, sans-serif";
      ctx.fillStyle = "#0f172a";

      if (totals[col.id] != null) {
        const sumVal = totals[col.id].toLocaleString("en-US");
        drawTextWithTruncate(ctx, sumVal, textX, curY + 24, colW - 14, col.align);
      } else if (!totalLabelDrawn && col.align === "left") {
        drawTextWithTruncate(ctx, `TOTAL (${rows.length}):`, textX, curY + 24, colW - 14, "left");
        totalLabelDrawn = true;
      } else if (!totalLabelDrawn && cIdx === 0) {
        drawTextWithTruncate(ctx, "TOTAL:", textX, curY + 24, colW - 10, "center");
        totalLabelDrawn = true;
      }

      curX += colW;
    });

    curY += TOTAL_HEIGHT;
  }

  // ------------------------------------------------------------------
  // 5. FOOTER WATERMARK
  // ------------------------------------------------------------------
  curY += 8;
  ctx.fillStyle = "#94a3b8";
  ctx.font = "500 9.5px Inter, -apple-system, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("Generated via Hamza Flow Apparel Production Suite  •  Confidential Hand Embroidery Record", PADDING_X, curY + 12);

  ctx.restore();

  if (badge) {
    const filterNote = filterDesc ? ` • [Filtered: ${filterDesc}]` : " • [All Records]";
    badge.textContent = `${rows.length} rows • ${activeCols.length} cols • ${Math.round(logicalWidth * SCALE)} × ${Math.round(logicalHeight * SCALE)} px${filterNote}`;
  }
}

function drawCanvasBadge(ctx, text, x, y, textColor, bgColor) {
  ctx.save();
  ctx.font = "bold 10px Inter, sans-serif";
  const metrics = ctx.measureText(text);
  const w = metrics.width + 16;
  const h = 20;
  const r = 4;

  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(x, y - 13, w, h, r);
  ctx.fill();

  ctx.strokeStyle = textColor;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = textColor;
  ctx.textAlign = "left";
  ctx.fillText(text, x + 8, y + 1);
  ctx.restore();
  return w;
}

function drawTextWithTruncate(ctx, text, x, y, maxWidth, align = "left") {
  if (maxWidth <= 0) return;
  text = String(text != null ? text : "");
  if (ctx.measureText(text).width <= maxWidth) {
    ctx.fillText(text, x, y);
    return;
  }

  let truncated = text;
  while (truncated.length > 1 && ctx.measureText(truncated + "…").width > maxWidth) {
    truncated = truncated.slice(0, -1);
  }
  ctx.fillText(truncated + "…", x, y);
}

function canvasToPngBlob(canvas) {
  return new Promise((resolve, reject) => {
    try {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("PNG blob generate nahi ho saka."));
      }, "image/png");
    } catch (err) {
      reject(err);
    }
  });
}

async function writeCanvasPngToClipboard(canvas) {
  if (!navigator.clipboard || typeof ClipboardItem === "undefined") {
    return { copied: false, reason: "ClipboardItem unavailable" };
  }
  // Primary: Promise-backed ClipboardItem inside synchronous user gesture (Chrome/Edge standard)
  try {
    const blobPromise = canvasToPngBlob(canvas);
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blobPromise })]);
    return { copied: true };
  } catch (primaryErr) {
    // Fallback: await blob first, then write
    try {
      const blob = await canvasToPngBlob(canvas);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      return { copied: true };
    } catch (fallbackErr) {
      return { copied: false, reason: fallbackErr?.message || primaryErr?.message || "Permission denied" };
    }
  }
}

async function copyWhatsAppTableImageToClipboard() {
  const canvas = document.getElementById("whatsapp-table-canvas");
  if (!canvas) return;

  const btn = document.getElementById("btn-whatsapp-copy-clipboard");
  const origHtml = btn ? btn.innerHTML : "";
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<span>⏳</span> <span>Copying...</span>`;
  }

  let resetLater = false;
  try {
    const result = await writeCanvasPngToClipboard(canvas);
    if (result.copied) {
      showWhatsAppActionFeedback("Image Copied! Ab WhatsApp mein jakar 'Ctrl + V' se Paste karein.", true);
      if (typeof showToast === "function") {
        showToast("Table image copy ho gayi! WhatsApp par Ctrl+V se paste karein.", "success");
      }
      if (btn) {
        btn.innerHTML = `<span>✅</span> <span>Copied to Clipboard!</span>`;
        resetLater = true;
        setTimeout(() => {
          btn.innerHTML = origHtml;
          btn.disabled = false;
        }, 3000);
      }
    } else {
      downloadWhatsAppTableImage();
      showWhatsAppActionFeedback("Image Downloaded! (Direct clipboard permission is browser mein block hai)", true);
      if (typeof showToast === "function") {
        showToast("PNG download ho gaya (Clipboard permission browser ne allow nahi ki).", "info");
      }
    }
  } catch (err) {
    console.error("WhatsApp Copy error:", err);
    downloadWhatsAppTableImage();
    showWhatsAppActionFeedback("Image Downloaded!", true);
  } finally {
    if (btn && !resetLater) {
      btn.innerHTML = origHtml;
      btn.disabled = false;
    }
  }
}

function downloadWhatsAppTableImage() {
  const canvas = document.getElementById("whatsapp-table-canvas");
  if (!canvas) return;

  const sheet = currentWhatsAppSheet || "table";
  const cont = (currentWhatsAppContractor || "all").replace(/[^a-zA-Z0-9_-]/g, "_");
  const d = new Date().toISOString().slice(0, 10);
  const filename = `HamzaFlow_${sheet}_${cont}_${d}.png`;

  try {
    const dataUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.download = filename;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    if (typeof showToast === "function") {
      showToast(`Image downloaded: ${filename}`, "success");
    }
  } catch (e) {
    console.error("Failed to download canvas:", e);
    if (typeof showToast === "function") {
      showToast("Download failed. Please check browser permissions.", "error");
    }
  }
}

function showWhatsAppActionFeedback(msgText, isSuccess = true) {
  const box = document.getElementById("whatsapp-action-status");
  const textEl = document.getElementById("whatsapp-action-status-text");
  if (!box || !textEl) return;

  textEl.textContent = msgText;
  box.style.display = "flex";
  box.style.background = isSuccess ? "rgba(16, 185, 129, 0.15)" : "rgba(244, 63, 94, 0.15)";
  box.style.borderColor = isSuccess ? "#10b981" : "#f43f5e";
  box.style.color = isSuccess ? "#10b981" : "#f43f5e";

  if (window._whatsappStatusTimer) clearTimeout(window._whatsappStatusTimer);
  window._whatsappStatusTimer = setTimeout(() => {
    if (box) box.style.display = "none";
  }, 6000);
}

// Auto-initialize when DOM is ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initWhatsAppTableController);
} else {
  initWhatsAppTableController();
}

// ====================================================================
// CONTRACTOR WAGES, 60/40 COMMISSION & JOINT STYLE SPLIT CONTROLLER
// ====================================================================
let _wagesActiveSubTab = "all"; // "all" | "joint" | "advances" | "contractor:<Name>"
let _wagesSplitModalRows = [];

function formatWagesPct(pct) {
  const n = Number(pct);
  if (isNaN(n)) return "60%";
  const clean = Number.isInteger(n) ? n : Number(n.toFixed(2));
  return `${clean}%`;
}

function getActiveWagesPeriod() {
  const sel = document.getElementById("wages-period-select");
  return (sel && sel.value) ? sel.value.trim() : "";
}

function getJointPaymentEntriesForPeriod(period) {
  if (!period || period === "all" || !window.db) return [];
  const pLow = period.trim().toLowerCase();
  const payList = window.db.getPaymentSheets().filter(p => (p.period || "").trim().toLowerCase() === pLow);
  const splits = window.db.getContractorPaySplits(period, "all");

  return payList.map(p => {
    const style = (p.style_code || "").trim().toUpperCase();
    const cat = (p.category || p.working || "SHIRT").trim().toUpperCase();
    const cutQty = parseInt(p.cut_qty != null ? p.cut_qty : p.total_pcs, 10) || 0;
    const prodQty = parseInt(p.prod_pcs_qty != null ? p.prod_pcs_qty : p.paid_pcs, 10) || 0;
    const rawCont = (p.contractor_name || "").trim();
    const resolved = window.db._resolveJointContractorsFromText(rawCont);
    const isJointName = resolved.length > 1 || /^\d+\s*contractors?$/i.test(rawCont) || /^joint/i.test(rawCont);

    const styleSplits = splits.filter(s =>
      (s.style_code || "").trim().toUpperCase() === style &&
      (s.category || "SHIRT").trim().toUpperCase() === cat
    );
    const assignedPcs = styleSplits.reduce((sum, s) => sum + (parseInt(s.pcs_qty, 10) || 0), 0);
    const remainingPcs = prodQty - assignedPcs;

    return {
      paymentEntry: p,
      style_code: style,
      category: cat,
      cutting_qty: cutQty,
      prod_pcs_qty: prodQty,
      raw_contractor: rawCont,
      resolved_contractors: resolved,
      isJointName,
      splitsCount: styleSplits.length,
      assignedPcs,
      remainingPcs,
      needsSplit: (isJointName && styleSplits.length === 0) || (styleSplits.length > 1 && remainingPcs !== 0) || (isJointName && remainingPcs > 0)
    };
  }).filter(item => item.isJointName || item.splitsCount > 1);
}

function populateContractorWagesPeriods() {
  const sel = document.getElementById("wages-period-select");
  if (!sel || !window.db) return;

  const periodSet = new Map();
  const addP = (pName) => {
    const clean = (pName || "").trim();
    if (!clean || clean.toLowerCase() === "all") return;
    const low = clean.toLowerCase();
    if (!periodSet.has(low)) periodSet.set(low, clean);
  };

  (window.db.getRateApprovalPeriods() || []).forEach(p => addP(p.period_name));
  (window.db.getPaymentSheets() || []).forEach(p => addP(p.period));
  (window.db.getContractorPaySplits() || []).forEach(p => addP(p.period));
  (window.db.getContractorAdvances() || []).forEach(a => addP(a.period));

  const periods = Array.from(periodSet.values());
  const prevVal = sel.value || localStorage.getItem("craftflow_active_wages_period") || localStorage.getItem("craftflow_active_payment_period") || "";

  if (periods.length === 0) {
    sel.innerHTML = `<option value="">No Periods Found (Setup in Payment Sheet)</option>`;
    return;
  }

  sel.innerHTML = periods.map(p => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join("");
  const match = periods.find(p => p.toLowerCase() === prevVal.toLowerCase());
  sel.value = match || periods[0];
  try { localStorage.setItem("craftflow_active_wages_period", sel.value); } catch (e) { }
}

function initContractorWagesView() {
  populateContractorWagesPeriods();

  document.getElementById("wages-period-select")?.addEventListener("change", (e) => {
    try { localStorage.setItem("craftflow_active_wages_period", e.target.value); } catch (err) { }
    renderContractorWagesView();
  });

  document.getElementById("wages-search-input")?.addEventListener("input", debounce(() => {
    renderContractorWagesView();
  }, 120));

  document.getElementById("btn-wages-sync-payment")?.addEventListener("click", async () => {
    const period = getActiveWagesPeriod();
    if (!period) {
      showToast("Pehle Payment Period select karein!", "error");
      return;
    }
    const btn = document.getElementById("btn-wages-sync-payment");
    if (btn) { btn.disabled = true; btn.innerHTML = "<span>⏳</span> <span>Loading...</span>"; }
    try {
      const res = await window.db.syncPeriodFromPaymentSheet(period);
      renderContractorWagesView();
      const msgParts = [];
      if (res.added > 0) msgParts.push(`${res.added} single-contractor styles load hue`);
      if (res.updated > 0) msgParts.push(`${res.updated} cutting qtys refresh huin`);
      if (res.jointPending > 0) msgParts.push(`${res.jointPending} joint styles split ke liye ready hain`);
      showToast(msgParts.length > 0 ? `✓ ${msgParts.join(" • ")}` : "✓ Period already synced with Payment Sheet!", "success");
    } catch (err) {
      showToast(`Sync error: ${err.message}`, "error");
    } finally {
      if (btn) { btn.disabled = false; btn.innerHTML = "<span>🔄</span> <span>Load from Payment Sheet</span>"; }
    }
  });

  document.getElementById("btn-wages-open-joint-queue")?.addEventListener("click", () => {
    _wagesActiveSubTab = "joint";
    renderContractorWagesView();
  });

  document.getElementById("btn-wages-add-row")?.addEventListener("click", () => {
    openWagesEntryModal(null);
  });

  document.getElementById("btn-wages-add-advance")?.addEventListener("click", () => {
    openWagesAdvanceModal();
  });

  document.getElementById("btn-wages-export-excel")?.addEventListener("click", () => {
    exportContractorWagesMultiSheetExcel();
  });

  document.getElementById("btn-wages-whatsapp")?.addEventListener("click", () => {
    exportContractorWagesWhatsAppImage();
  });

  document.getElementById("btn-wages-print")?.addEventListener("click", () => {
    openPrintStudio(getActiveWagesPrintSheetType());
  });

  document.getElementById("btn-wages-clear-period")?.addEventListener("click", () => {
    clearActiveWagesPeriodData();
  });

  document.getElementById("btn-wages-print-select-all")?.addEventListener("click", () => {
    document.querySelectorAll("#wages-print-cols-grid input[type='checkbox']").forEach(chk => {
      chk.checked = true;
    });
  });

  document.getElementById("btn-wages-print-preset-cont")?.addEventListener("click", () => {
    document.querySelectorAll("#wages-print-cols-grid input[type='checkbox']").forEach(chk => {
      const lbl = (chk.dataset.colLabel || "").toLowerCase();
      chk.checked = !lbl.includes("head 40") && !lbl.includes("head commission") && !lbl.includes("head comm") && !(lbl.includes("head") && lbl.includes("comm"));
    });
    const headChk = document.getElementById("chk-wages-print-head40");
    if (headChk) headChk.checked = false;
  });

  document.getElementById("btn-wages-print-confirm")?.addEventListener("click", () => {
    executeWagesCustomPrint();
  });

  // Split Joint Style Modal Listeners
  document.getElementById("btn-split-add-contractor")?.addEventListener("click", () => {
    addSplitModalContractorRow();
  });

  document.getElementById("btn-split-apply-rates")?.addEventListener("click", () => {
    const cRate = Number(document.getElementById("split-default-cont-rate")?.value) || 0;
    const kRate = Number(document.getElementById("split-default-kar-rate")?.value) || 0;
    const cPct = Number(document.getElementById("split-default-cont-pct")?.value);
    const hPct = Number(document.getElementById("split-default-head-pct")?.value);
    _wagesSplitModalRows.forEach(r => {
      if (cRate > 0) r.contractor_rate = cRate;
      if (kRate > 0) r.karigar_rate = kRate;
      if (!isNaN(cPct)) r.contractor_comm_pct = cPct;
      if (!isNaN(hPct)) r.head_comm_pct = hPct;
    });
    renderSplitModalRowsTable();
  });

  document.getElementById("split-default-cont-pct")?.addEventListener("input", (e) => {
    const v = Math.min(100, Math.max(0, Number(e.target.value) || 0));
    const headEl = document.getElementById("split-default-head-pct");
    if (headEl) headEl.value = Number((100 - v).toFixed(2));
  });

  document.getElementById("split-default-head-pct")?.addEventListener("input", (e) => {
    const v = Math.min(100, Math.max(0, Number(e.target.value) || 0));
    const contEl = document.getElementById("split-default-cont-pct");
    if (contEl) contEl.value = Number((100 - v).toFixed(2));
  });

  // Per-Contractor Period Commission Split Controls
  document.getElementById("wages-period-cont-pct")?.addEventListener("input", (e) => {
    const raw = parseFloat(e.target.value);
    if (isNaN(raw)) return;
    const v = Math.min(100, Math.max(0, raw));
    const headEl = document.getElementById("wages-period-head-pct");
    if (headEl) headEl.value = Number((100 - v).toFixed(2));
  });

  document.getElementById("wages-period-head-pct")?.addEventListener("input", (e) => {
    const raw = parseFloat(e.target.value);
    if (isNaN(raw)) return;
    const v = Math.min(100, Math.max(0, raw));
    const contEl = document.getElementById("wages-period-cont-pct");
    if (contEl) contEl.value = Number((100 - v).toFixed(2));
  });

  ["wages-period-cont-pct", "wages-period-head-pct"].forEach(id => {
    document.getElementById(id)?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        applyContractorPeriodCommissionAction();
      }
    });
  });

  document.getElementById("btn-apply-wages-period-comm")?.addEventListener("click", () => {
    applyContractorPeriodCommissionAction();
  });

  document.getElementById("split-cutting-input")?.addEventListener("input", (e) => {
    const val = Math.max(0, parseInt(e.target.value, 10) || 0);
    const hid = document.getElementById("split-cutting-qty");
    if (hid) hid.value = val;
    updateSplitModalSummaryDisplay(parseInt(document.getElementById("split-target-prod-qty")?.value, 10) || 0, val);
  });

  ["split-style-deduction-input", "split-style-other-rec-input"].forEach(id => {
    document.getElementById(id)?.addEventListener("input", () => {
      const cQty = Math.max(0, parseInt(document.getElementById("split-cutting-input")?.value, 10) || 0);
      updateSplitModalSummaryDisplay(parseInt(document.getElementById("split-target-prod-qty")?.value, 10) || 0, cQty);
    });
  });

  document.getElementById("btn-save-style-splits")?.addEventListener("click", () => {
    saveStyleSplitsFromModal();
  });

  // Single Wages Entry Modal Listeners
  document.getElementById("form-wages-entry")?.addEventListener("submit", (e) => {
    e.preventDefault();
    saveWagesEntryFromModal();
  });

  ["wages-entry-pcs", "wages-entry-cutting", "wages-entry-cont-rate", "wages-entry-kar-rate", "wages-entry-cont-pct", "wages-entry-head-pct", "wages-entry-other-rec", "wages-entry-deduction"].forEach(id => {
    document.getElementById(id)?.addEventListener("input", () => {
      if (id === "wages-entry-pcs") {
        const pcsInput = document.getElementById("wages-entry-pcs");
        if (pcsInput) pcsInput.dataset.autoFetched = "0";
      }
      if (id === "wages-entry-cont-pct") {
        const raw = parseFloat(document.getElementById(id).value);
        if (!isNaN(raw)) {
          const v = Math.min(100, Math.max(0, raw));
          const hEl = document.getElementById("wages-entry-head-pct");
          if (hEl) hEl.value = Number((100 - v).toFixed(2));
        }
      }
      if (id === "wages-entry-head-pct") {
        const raw = parseFloat(document.getElementById(id).value);
        if (!isNaN(raw)) {
          const v = Math.min(100, Math.max(0, raw));
          const cEl = document.getElementById("wages-entry-cont-pct");
          if (cEl) cEl.value = Number((100 - v).toFixed(2));
        }
      }
      updateWagesEntryModalPreview();
    });
  });

  const syncModalDefaultComm = () => {
    if (document.getElementById("wages-entry-id")?.value) return;
    const p = (document.getElementById("wages-entry-period")?.value || getActiveWagesPeriod()).trim();
    const c = (document.getElementById("wages-entry-contractor")?.value || "").trim();
    if (!p || !c || !window.db) return;
    const setting = window.db.getContractorPeriodCommSetting(p, c);
    const cEl = document.getElementById("wages-entry-cont-pct");
    const hEl = document.getElementById("wages-entry-head-pct");
    if (cEl) cEl.value = setting.contractor_comm_pct;
    if (hEl) hEl.value = setting.head_comm_pct;
    updateWagesEntryModalPreview();
  };
  document.getElementById("wages-entry-contractor")?.addEventListener("change", syncModalDefaultComm);

  // Advance Modal Submit
  document.getElementById("form-wages-advance")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    await saveWagesAdvanceFromModal();
  });

  attachUppercaseInputHandler("wages-entry-style");

  const autoFillCutting = (allowCatAutoSelect = true) => {
    autoFillWagesEntryCuttingFromMaster(allowCatAutoSelect);
  };
  document.getElementById("wages-entry-style")?.addEventListener("input", () => autoFillCutting(true));
  document.getElementById("wages-entry-style")?.addEventListener("change", () => autoFillCutting(true));
  document.getElementById("wages-entry-category")?.addEventListener("change", () => autoFillCutting(false));
  document.getElementById("wages-entry-period")?.addEventListener("change", () => {
    if (!document.getElementById("wages-entry-id")?.value) {
      autoFillCutting(true);
      const p = (document.getElementById("wages-entry-period")?.value || getActiveWagesPeriod()).trim();
      const c = (document.getElementById("wages-entry-contractor")?.value || "").trim();
      if (p && c && window.db) {
        const setting = window.db.getContractorPeriodCommSetting(p, c);
        const cEl = document.getElementById("wages-entry-cont-pct");
        const hEl = document.getElementById("wages-entry-head-pct");
        if (cEl) cEl.value = setting.contractor_comm_pct;
        if (hEl) hEl.value = setting.head_comm_pct;
        updateWagesEntryModalPreview();
      }
    }
  });
}

async function applyContractorPeriodCommissionAction() {
  if (!window.db.canUserPerformAction("can_edit")) {
    showToast("Permission Denied.", "error");
    return;
  }
  const period = getActiveWagesPeriod();
  const activeContName = _wagesActiveSubTab.startsWith("contractor:")
    ? _wagesActiveSubTab.slice("contractor:".length)
    : "";
  if (!period || !activeContName) {
    showToast("Pehle Payment Period aur Contractor tab select karein!", "warning");
    return;
  }

  const contInput = document.getElementById("wages-period-cont-pct");
  const headInput = document.getElementById("wages-period-head-pct");
  const rawCont = parseFloat(contInput?.value);
  const rawHead = parseFloat(headInput?.value);
  if (isNaN(rawCont) && isNaN(rawHead)) {
    showToast("Sahi Commission % darj karein (0–100).", "error");
    return;
  }

  const contPct = !isNaN(rawCont)
    ? Math.min(100, Math.max(0, Number(rawCont.toFixed(2))))
    : Math.min(100, Math.max(0, Number((100 - rawHead).toFixed(2))));
  const headPct = Number((100 - contPct).toFixed(2));

  const res = await window.db.setContractorPeriodCommSetting(period, activeContName, contPct, headPct);
  renderContractorWagesView();
  const rowsMsg = res && res.updatedRows > 0 ? ` (${res.updatedRows} style rows recalculation complete)` : "";
  showToast(`✓ ${activeContName} (${period}) ka commission ${formatWagesPct(contPct)} / ${formatWagesPct(headPct)} set ho gaya${rowsMsg}!`, "success");
}
window.applyContractorPeriodCommissionAction = applyContractorPeriodCommissionAction;

async function handleAllContCommPctChange(period, contractorName, rawVal, which = "cont", inputEl = null) {
  if (!window.db.canUserPerformAction("can_edit")) {
    showToast("Permission Denied.", "error");
    renderContractorWagesView();
    return;
  }
  const num = parseFloat(rawVal);
  if (isNaN(num)) {
    if (inputEl && inputEl.dataset.orig != null) inputEl.value = inputEl.dataset.orig;
    return;
  }
  const clamped = Math.min(100, Math.max(0, Number(num.toFixed(2))));
  const contPct = which === "head" ? Number((100 - clamped).toFixed(2)) : clamped;
  const headPct = Number((100 - contPct).toFixed(2));

  await window.db.setContractorPeriodCommSetting(period, contractorName, contPct, headPct);
  renderContractorWagesView();
  showToast(`✓ ${contractorName} (${period}): ${formatWagesPct(contPct)} Cont / ${formatWagesPct(headPct)} Head set ho gaya!`, "success");
}
window.handleAllContCommPctChange = handleAllContCommPctChange;

function renderContractorWagesView() {
  if (!window.db) return;
  const period = getActiveWagesPeriod();
  const searchQuery = (document.getElementById("wages-search-input")?.value || "").trim();
  if (typeof updateMultiStyleButtonBadges === "function") updateMultiStyleButtonBadges();

  // Build ordered contractor list (Directory + any contractor appearing in splits/advances)
  const dirNames = (window.db.getContractors() || []).map(c => toProperCase(c.name)).filter(Boolean);
  const splitRowsPeriod = window.db.getContractorPaySplits(period, "all");
  const advRowsPeriod = window.db.getContractorAdvances(period, "all");
  const jointList = getJointPaymentEntriesForPeriod(period);
  const pendingJointCount = jointList.filter(j => j.needsSplit).length;

  const jointBadge = document.getElementById("badge-wages-joint-count");
  if (jointBadge) jointBadge.textContent = String(pendingJointCount);

  const contMap = new Map();
  const regCont = (name) => {
    const clean = toProperCase((name || "").trim());
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!contMap.has(key)) contMap.set(key, { name: clean, count: 0 });
  };
  dirNames.forEach(regCont);
  splitRowsPeriod.forEach(s => {
    regCont(s.contractor_name);
    const key = (s.contractor_name || "").trim().toLowerCase();
    if (contMap.has(key)) contMap.get(key).count += 1;
  });
  advRowsPeriod.forEach(a => regCont(a.contractor_name));

  // Sub-tabs Bar
  const tabsBar = document.getElementById("wages-contractor-tabs");
  if (tabsBar) {
    const contTabsHtml = Array.from(contMap.values()).map(c => {
      const tabKey = `contractor:${c.name}`;
      const isAct = _wagesActiveSubTab.toLowerCase() === tabKey.toLowerCase();
      return `
        <button type="button" class="wages-subtab-btn ${isAct ? 'active' : ''}" onclick="switchContractorWagesSubTab('${escapeHtml(tabKey)}')">
          <span>👤 ${escapeHtml(c.name)}</span>
          <span class="wages-subtab-count">${c.count}</span>
        </button>
      `;
    }).join("");

    tabsBar.innerHTML = `
      <button type="button" class="wages-subtab-btn ${_wagesActiveSubTab === 'all' ? 'active' : ''}" onclick="switchContractorWagesSubTab('all')">
        <span>📊 All Cont Pay Sheet</span>
        <span class="wages-subtab-count">${splitRowsPeriod.length}</span>
      </button>
      ${contTabsHtml}
      <button type="button" class="wages-subtab-btn joint-warn ${_wagesActiveSubTab === 'joint' ? 'active' : ''}" onclick="switchContractorWagesSubTab('joint')">
        <span>✂️ Joint / Split Styles</span>
        <span class="wages-subtab-count">${pendingJointCount}/${jointList.length}</span>
      </button>
      <button type="button" class="wages-subtab-btn ${_wagesActiveSubTab === 'advances' ? 'active' : ''}" onclick="switchContractorWagesSubTab('advances')">
        <span>💸 Advance Pay / Return</span>
        <span class="wages-subtab-count">${advRowsPeriod.length}</span>
      </button>
    `;
  }

  // Update active badge & KPI Strip
  const activeContName = _wagesActiveSubTab.startsWith("contractor:")
    ? _wagesActiveSubTab.slice("contractor:".length)
    : "all";

  const activeBadge = document.getElementById("wages-active-cont-badge");
  if (activeBadge) {
    if (activeContName !== "all") activeBadge.textContent = `👤 ${activeContName} Sheet`;
    else if (_wagesActiveSubTab === "joint") activeBadge.textContent = "✂️ Joint Style Split Queue";
    else if (_wagesActiveSubTab === "advances") activeBadge.textContent = "💸 Advance Pay & Return Ledger";
    else activeBadge.textContent = "📊 All Cont Pay Sheet";
  }

  const summary = window.db.getContractorWagesSummary(period, activeContName);
  const netAdvVal = summary.advanceGiven + summary.extraDeduction - summary.advanceReturned;
  const contPctLabel = summary.isMixedPct ? "CONT" : formatWagesPct(summary.contPct);
  const headPctLabel = summary.isMixedPct ? "HEAD" : formatWagesPct(summary.headPct);

  // Per-contractor Period Commission Split Panel (shown on individual contractor sheets)
  const commPanel = document.getElementById("wages-period-comm-panel");
  if (commPanel) {
    if (activeContName !== "all") {
      commPanel.style.display = "flex";
      const setting = window.db.getContractorPeriodCommSetting(period, activeContName);
      const lbl = document.getElementById("wages-comm-panel-label");
      if (lbl) lbl.textContent = `⚙️ ${activeContName} Commission (${period || "Period"})`;
      const mixedBadge = document.getElementById("wages-comm-mixed-badge");
      if (mixedBadge) mixedBadge.style.display = setting.isMixed ? "inline-flex" : "none";
      const cInp = document.getElementById("wages-period-cont-pct");
      const hInp = document.getElementById("wages-period-head-pct");
      if (cInp && document.activeElement !== cInp) cInp.value = setting.contractor_comm_pct;
      if (hInp && document.activeElement !== hInp) hInp.value = setting.head_comm_pct;
    } else {
      commPanel.style.display = "none";
    }
  }

  const setTxt = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  setTxt("wages-kpi-pcs", summary.totalPcs.toLocaleString());
  setTxt("wages-kpi-styles", `${summary.stylesCount} Style Rows`);
  setTxt("wages-kpi-cariger", `Rs. ${summary.totalCarigerAmount.toLocaleString()}`);
  setTxt("wages-kpi-comm-label", `COMMISSION (TOTAL / ${contPctLabel})`);
  setTxt("wages-kpi-comm-total", `Rs. ${summary.totalCommission.toLocaleString()}`);
  setTxt("wages-kpi-comm-pct-sub", summary.isMixedPct ? "Cont Share:" : `${contPctLabel} Cont:`);
  setTxt("wages-kpi-comm60", `Rs. ${summary.contractorComm60.toLocaleString()}`);
  setTxt("wages-kpi-payable", `Rs. ${summary.netPayable.toLocaleString()}`);
  setTxt("wages-kpi-net-sub", `Gross (Cariger+${summary.isMixedPct ? "Comm" : contPctLabel}): Rs. ${summary.carigerPlus60.toLocaleString()} • Adv: Rs. ${netAdvVal.toLocaleString()}`);
  setTxt("wages-kpi-head-label", summary.isMixedPct ? "COMMISSION (HEAD)" : `COMMISSION ${headPctLabel} (HEAD)`);
  setTxt("wages-kpi-comm40", `Rs. ${summary.headComm40.toLocaleString()}`);

  const thead = document.getElementById("thead-contractor-wages");
  const tbody = document.getElementById("tbody-contractor-wages");
  const tfoot = document.getElementById("tfoot-contractor-wages");
  if (!thead || !tbody || !tfoot) return;

  const canEdit = window.db.canUserPerformAction("can_edit");
  const canDelete = window.db.canUserPerformAction("can_delete");

  // VIEW 1: ALL CONTRACTORS MASTER SUMMARY SHEET
  if (_wagesActiveSubTab === "all") {
    const allContRows = window.db.getAllContractorsWagesSummary(period).filter(r =>
      matchesMultiStyleSearch(searchQuery, [r.contractor_name], { hasStyleCode: false })
    );

    const masterContHdr = summary.isMixedPct ? "CONT COMM" : `CONT ${contPctLabel} COMM`;
    const masterPlusHdr = summary.isMixedPct ? "CARIGER + COMM" : `CARIGER + ${contPctLabel}`;
    const masterHeadHdr = summary.isMixedPct ? "HEAD COMM" : `HEAD ${headPctLabel} COMM`;

    thead.innerHTML = `
      <tr>
        <th style="width: 50px; text-align: center;">SR</th>
        <th>CONTRACTOR NAME</th>
        <th style="text-align: center;">STYLES</th>
        <th style="text-align: right;">TOTAL PCS QTY</th>
        <th style="text-align: right;">CARIGER AMOUNT</th>
        <th style="text-align: right;">TOTAL COMMISSION</th>
        <th style="text-align: center;" title="Har contractor ka is time period ka Cont % / Head % set karein">COMM % (C / H)</th>
        <th style="text-align: right; color: #10b981;">${masterContHdr}</th>
        <th style="text-align: right; background: rgba(16, 185, 129, 0.12); color: #10b981;">${masterPlusHdr}</th>
        <th style="text-align: right; background: rgba(244, 63, 94, 0.09); color: #f43f5e;">${masterHeadHdr}</th>
        <th style="text-align: right;">ADVANCE / RETURN</th>
        <th style="text-align: right;">NET PAYABLE</th>
        <th style="text-align: center; width: 120px;">OPEN SHEET</th>
      </tr>
    `;

    if (allContRows.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="13" style="text-align: center; padding: 2.5rem; color: var(--text-muted);">
            <div style="font-size: 1.8rem; margin-bottom: 0.4rem;">🧮</div>
            <strong>Is time period (${escapeHtml(period || '-')}) mein abhi koi contractor wages sheet nahi bani.</strong>
            <div style="margin-top: 0.45rem; font-size: 0.82rem;">
              Ooper <strong>"🔄 Load from Payment Sheet"</strong> click karein taake styles aur cutting data auto-load ho jaye!
            </div>
          </td>
        </tr>
      `;
      tfoot.innerHTML = "";
      return;
    }

    let gStyles = 0, gPcs = 0, gCariger = 0, gCommTot = 0, gComm60 = 0, gPay60 = 0, gComm40 = 0, gAdvNet = 0, gNet = 0;

    tbody.innerHTML = allContRows.map((c, idx) => {
      const advNet = c.advanceReturned - c.advanceGiven - c.extraDeduction;
      gStyles += c.stylesCount;
      gPcs += c.totalPcs;
      gCariger += c.totalCarigerAmount;
      gCommTot += c.totalCommission;
      gComm60 += c.contractorComm60;
      gPay60 += c.carigerPlus60;
      gComm40 += c.headComm40;
      gAdvNet += advNet;
      gNet += c.netPayable;
      const safeContJs = escapeHtml(c.contractor_name).replace(/'/g, "\\'");
      const safePeriodJs = escapeHtml(period).replace(/'/g, "\\'");

      return `
        <tr>
          <td style="text-align: center; font-family: var(--font-mono); color: var(--text-muted);">${idx + 1}</td>
          <td><strong style="font-size: 0.9rem; color: var(--text-main);">👤 ${escapeHtml(c.contractor_name)}</strong></td>
          <td style="text-align: center; font-family: var(--font-mono);">${c.stylesCount}</td>
          <td style="text-align: right; font-family: var(--font-mono); font-weight: 700;">${c.totalPcs.toLocaleString()}</td>
          <td style="text-align: right; font-family: var(--font-mono);">Rs. ${c.totalCarigerAmount.toLocaleString()}</td>
          <td style="text-align: right; font-family: var(--font-mono);">Rs. ${c.totalCommission.toLocaleString()}</td>
          <td style="text-align: center; white-space: nowrap;">
            <div class="wages-inline-pct-wrap" title="Is period (${escapeHtml(period)}) ke liye ${escapeHtml(c.contractor_name)} ka Cont % / Head % set karein">
              <input type="text" inputmode="decimal" class="wages-inline-num wages-inline-pct"
                value="${c.contPct}" data-orig="${c.contPct}" ${!canEdit ? 'disabled' : ''}
                onchange="handleAllContCommPctChange('${safePeriodJs}', '${safeContJs}', this.value, 'cont', this)"
                onkeydown="if(event.key==='Enter'){this.blur();}">
              <span style="font-weight: 800; color: var(--text-muted); font-size: 0.75rem;">/</span>
              <input type="text" inputmode="decimal" class="wages-inline-num wages-inline-pct"
                value="${c.headPct}" data-orig="${c.headPct}" ${!canEdit ? 'disabled' : ''}
                onchange="handleAllContCommPctChange('${safePeriodJs}', '${safeContJs}', this.value, 'head', this)"
                onkeydown="if(event.key==='Enter'){this.blur();}">
            </div>
            ${c.isMixedPct ? `<div style="font-size: 0.62rem; color: #f59e0b; font-weight: 700;">Mixed rows</div>` : ""}
          </td>
          <td style="text-align: right; font-family: var(--font-mono); color: #10b981; font-weight: 700;">Rs. ${c.contractorComm60.toLocaleString()}</td>
          <td style="text-align: right; font-family: var(--font-mono); font-weight: 800; color: #10b981; background: rgba(16, 185, 129, 0.08);">Rs. ${c.carigerPlus60.toLocaleString()}</td>
          <td style="text-align: right; font-family: var(--font-mono); font-weight: 800; color: #f43f5e; background: rgba(244, 63, 94, 0.06);">Rs. ${c.headComm40.toLocaleString()}</td>
          <td style="text-align: right; font-family: var(--font-mono); color: ${advNet < 0 ? '#f59e0b' : 'var(--text-muted)'};">${advNet >= 0 ? '+' : ''}Rs. ${advNet.toLocaleString()}</td>
          <td style="text-align: right; font-family: var(--font-mono); font-weight: 800;">Rs. ${c.netPayable.toLocaleString()}</td>
          <td style="text-align: center;">
            <button type="button" class="btn btn-primary btn-xs" onclick="switchContractorWagesSubTab('contractor:${safeContJs}')">
              Open Sheet →
            </button>
          </td>
        </tr>
      `;
    }).join("");

    tfoot.innerHTML = `
      <tr>
        <td colspan="2" style="text-align: right; padding: 0.75rem;">GRAND TOTAL (${allContRows.length} CONTRACTORS):</td>
        <td style="text-align: center; font-family: var(--font-mono);">${gStyles}</td>
        <td style="text-align: right; font-family: var(--font-mono);">${gPcs.toLocaleString()}</td>
        <td style="text-align: right; font-family: var(--font-mono);">Rs. ${gCariger.toLocaleString()}</td>
        <td style="text-align: right; font-family: var(--font-mono);">Rs. ${gCommTot.toLocaleString()}</td>
        <td style="text-align: center; font-size: 0.7rem; color: var(--text-muted);">${summary.isMixedPct ? 'Custom' : `${contPctLabel}/${headPctLabel}`}</td>
        <td style="text-align: right; font-family: var(--font-mono); color: #10b981;">Rs. ${gComm60.toLocaleString()}</td>
        <td style="text-align: right; font-family: var(--font-mono); color: #10b981;">Rs. ${gPay60.toLocaleString()}</td>
        <td style="text-align: right; font-family: var(--font-mono); color: #f43f5e;">Rs. ${gComm40.toLocaleString()}</td>
        <td style="text-align: right; font-family: var(--font-mono);">Rs. ${gAdvNet.toLocaleString()}</td>
        <td style="text-align: right; font-family: var(--font-mono);">Rs. ${gNet.toLocaleString()}</td>
        <td></td>
      </tr>
    `;
    return;
  }

  // VIEW 2: JOINT / MULTI-CONTRACTOR STYLES SPLIT QUEUE
  if (_wagesActiveSubTab === "joint") {
    const filteredJoint = jointList.filter(j =>
      matchesMultiStyleSearch(searchQuery, [j.style_code, j.raw_contractor, j.category])
    );

    thead.innerHTML = `
      <tr>
        <th style="width: 50px; text-align: center;">SR</th>
        <th>STYLE CODE</th>
        <th>CATEGORY</th>
        <th>PAYMENT SHEET CONTRACTOR</th>
        <th style="text-align: right;">CUTTING QTY</th>
        <th style="text-align: right;">PERIOD PROD PCS</th>
        <th style="text-align: right;">SPLIT ASSIGNED</th>
        <th style="text-align: right;">REMAINING PCS</th>
        <th style="text-align: center;">SPLIT STATUS</th>
        <th style="text-align: center; width: 170px;">ACTION</th>
      </tr>
    `;

    if (filteredJoint.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="10" style="text-align: center; padding: 2.2rem; color: var(--text-muted);">
            Is period mein koi joint (2 ya 6 contractor wala) style Payment Sheet mein nahi mila.
          </td>
        </tr>
      `;
      tfoot.innerHTML = "";
      return;
    }

    tbody.innerHTML = filteredJoint.map((j, idx) => {
      const statusHtml = j.splitsCount === 0
        ? `<span class="badge-tag rose inline">Pending Split</span>`
        : (j.remainingPcs === 0
          ? `<span class="badge-tag inline" style="background: rgba(16,185,129,0.15); color: #10b981;">✓ Split Complete (${j.splitsCount} Cont)</span>`
          : `<span class="badge-tag amber inline">${j.splitsCount} Cont • ${j.remainingPcs} Unassigned</span>`);

      return `
        <tr>
          <td style="text-align: center; font-family: var(--font-mono);">${idx + 1}</td>
          <td><strong style="font-family: var(--font-mono); color: var(--primary);">${escapeHtml(j.style_code)}</strong></td>
          <td><span class="badge-tag inline">${escapeHtml(j.category)}</span></td>
          <td><strong>${escapeHtml(j.raw_contractor)}</strong></td>
          <td style="text-align: right; font-family: var(--font-mono);">${j.cutting_qty.toLocaleString()}</td>
          <td style="text-align: right; font-family: var(--font-mono); font-weight: 700; color: #10b981;">${j.prod_pcs_qty.toLocaleString()}</td>
          <td style="text-align: right; font-family: var(--font-mono); font-weight: 700;">${j.assignedPcs.toLocaleString()}</td>
          <td style="text-align: right; font-family: var(--font-mono); font-weight: 800; color: ${j.remainingPcs === 0 ? '#10b981' : '#f59e0b'};">${j.remainingPcs.toLocaleString()}</td>
          <td style="text-align: center;">${statusHtml}</td>
          <td style="text-align: center;">
            <button type="button" class="btn btn-primary btn-xs" onclick="openSplitJointStyleModal('${escapeHtml(period)}', '${escapeHtml(j.style_code)}', '${escapeHtml(j.category)}')">
              ✂️ ${j.splitsCount > 0 ? 'Edit Split' : 'Split Contractors'}
            </button>
          </td>
        </tr>
      `;
    }).join("");
    tfoot.innerHTML = "";
    return;
  }

  // VIEW 3: ADVANCE PAY / RETURN TO HEAD LEDGER
  if (_wagesActiveSubTab === "advances") {
    const filteredAdvs = advRowsPeriod.filter(a =>
      matchesMultiStyleSearch(searchQuery, [a.contractor_name, a.notes, a.entry_date], { hasStyleCode: false })
    );

    thead.innerHTML = `
      <tr>
        <th style="width: 50px; text-align: center;">SR</th>
        <th>DATE</th>
        <th>CONTRACTOR</th>
        <th>TYPE</th>
        <th style="text-align: right;">AMOUNT (PKR)</th>
        <th>NOTES / REMARKS</th>
        <th style="text-align: center; width: 90px;">ACTION</th>
      </tr>
    `;

    if (filteredAdvs.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; padding: 2.2rem; color: var(--text-muted);">
            Is period mein abhi koi Advance ya Return entry nahi hai. Ooper <strong>"💸 Advance / Return"</strong> se entry karein.
          </td>
        </tr>
      `;
      tfoot.innerHTML = "";
      return;
    }

    let totAdv = 0;
    tbody.innerHTML = filteredAdvs.map((a, idx) => {
      totAdv += Number(a.amount) || 0;
      const typeLabel = a.entry_type === "return"
        ? `<span class="badge-tag inline" style="background: rgba(16,185,129,0.15); color: #10b981;">↩️ Return to Head</span>`
        : (a.entry_type === "deduction"
          ? `<span class="badge-tag rose inline">➖ Extra Deduction</span>`
          : `<span class="badge-tag amber inline">💸 Advance Given</span>`);
      return `
        <tr>
          <td style="text-align: center; font-family: var(--font-mono);">${idx + 1}</td>
          <td style="font-family: var(--font-mono);">${escapeHtml(a.entry_date)}</td>
          <td><strong>${escapeHtml(a.contractor_name)}</strong></td>
          <td>${typeLabel}</td>
          <td style="text-align: right; font-family: var(--font-mono); font-weight: 800;">Rs. ${(Number(a.amount) || 0).toLocaleString()}</td>
          <td>${escapeHtml(a.notes || '-')}</td>
          <td style="text-align: center;">
            ${canDelete ? `<button type="button" class="btn btn-secondary btn-xs" style="color: var(--accent-rose);" onclick="deleteWagesAdvanceAction('${escapeHtml(a.id)}')">✕</button>` : '—'}
          </td>
        </tr>
      `;
    }).join("");
    tfoot.innerHTML = `
      <tr>
        <td colspan="4" style="text-align: right; padding: 0.7rem;">TOTAL ENTRIES (${filteredAdvs.length}):</td>
        <td style="text-align: right; font-family: var(--font-mono);">Rs. ${totAdv.toLocaleString()}</td>
        <td colspan="2"></td>
      </tr>
    `;
    return;
  }

  // VIEW 4: INDIVIDUAL CONTRACTOR EXCEL-STYLE WAGES SHEET
  const rows = window.db.getContractorPaySplits(period, activeContName).filter(r =>
    matchesMultiStyleSearch(searchQuery, [r.style_code, r.category, r.remarks, r.contractor_name])
  );

  thead.innerHTML = `
    <tr>
      <th style="width: 48px; text-align: center;">SR.NO</th>
      <th style="min-width: 115px;">STYLE CODE</th>
      <th style="min-width: 80px;">CATEGORY</th>
      <th style="text-align: right;">CUTTING</th>
      <th style="text-align: right;">PCS QTY</th>
      <th style="text-align: right;">Contractor Rate</th>
      <th style="text-align: right;">Karigar Rate</th>
      <th style="text-align: right; background: rgba(139, 92, 246, 0.08);">Commission</th>
      <th style="text-align: right; background: rgba(56, 189, 248, 0.08);">Commission Total AMT</th>
      <th style="text-align: right; background: rgba(16, 185, 129, 0.08);">Cariger AMOUNT</th>
      <th style="text-align: right;">Other / Prev Rec</th>
      <th style="text-align: right;">Deduction Pcs</th>
      <th style="text-align: right;">Balance Pcs</th>
      <th style="min-width: 180px;">Remarks</th>
      <th style="width: 115px; text-align: center;">ACTIONS</th>
    </tr>
  `;

  if (rows.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="15" style="text-align: center; padding: 2.3rem; color: var(--text-muted);">
          <strong>${escapeHtml(activeContName)}</strong> ke liye is period (${escapeHtml(period || '-')}) mein abhi koi style row nahi hai.
          <div style="margin-top: 0.5rem;">
            <strong>"🔄 Load from Payment Sheet"</strong> dabayein ya <strong>"+ Add Style Row"</strong> se add karein.
          </div>
        </td>
      </tr>
    `;
    tfoot.innerHTML = "";
    return;
  }

  let totPcs = 0, totCommRaw = 0, totCariger = 0, totContExact = 0, totHeadExact = 0;
  const activeContSetting = window.db.getContractorPeriodCommSetting(period, activeContName);

  tbody.innerHTML = rows.map((r, idx) => {
    const m = window.db.computeContractorPayRowMetrics(r, splitRowsPeriod);
    totPcs += m.pcsQty;
    totCommRaw += m.commissionTotalRaw;
    totCariger += m.carigerAmount;
    totContExact += m.commissionTotalRaw * (m.contPct / 100);
    totHeadExact += m.commissionTotalRaw * (m.headPct / 100);

    const rowPctDiffers = summary.isMixedPct ||
      m.contPct !== activeContSetting.contractor_comm_pct ||
      m.headPct !== activeContSetting.head_comm_pct;
    const rowPctNote = rowPctDiffers
      ? `<div style="font-size: 0.62rem; color: #f59e0b; font-weight: 700;">(${m.contPct}/${m.headPct}%)</div>`
      : "";

    const sharedBadge = m.isShared
      ? `<div style="margin-top: 2px;"><span class="badge-tag inline" style="font-size: 0.62rem; padding: 1px 5px; background: rgba(245, 158, 11, 0.14); color: #f59e0b; cursor: pointer;" onclick="openSplitJointStyleModal('${escapeHtml(period)}', '${escapeHtml(r.style_code)}', '${escapeHtml(r.category)}')" title="Click to adjust split among ${m.sharedCount} contractors">✂️ Shared (${m.sharedCount} Cont)</span></div>`
      : "";

    const commFormatted = Number.isInteger(m.commissionTotalRaw)
      ? m.commissionTotalRaw.toLocaleString()
      : Number(m.commissionTotalRaw.toFixed(2)).toLocaleString();

    const commPerPcFormatted = m.commPerPc > 0
      ? (Number.isInteger(m.commPerPc) ? m.commPerPc.toLocaleString() : m.commPerPc.toFixed(2))
      : "0";

    const sharedBalNote = m.isShared
      ? `<div style="font-size: 0.64rem; color: var(--text-muted); font-weight: 600;">All ${m.sharedCount}: ${(m.sharedPcsTotal + m.sharedOtherTotal).toLocaleString()} + Ded: ${m.sharedDedTotal.toLocaleString()}</div>`
      : "";

    return `
      <tr>
        <td style="text-align: center; font-family: var(--font-mono); color: var(--text-muted);">${idx + 1}</td>
        <td>
          <strong style="font-family: var(--font-mono); color: var(--primary);">${escapeHtml(r.style_code)}</strong>
          ${sharedBadge}
        </td>
        <td><span class="badge-tag inline">${escapeHtml(r.category)}</span></td>
        <td style="text-align: right; font-family: var(--font-mono);">${m.cuttingQty.toLocaleString()}</td>
        <td style="text-align: right;">
          <input type="text" inputmode="numeric" class="wages-inline-num"
            data-wages-row="${idx}" data-wages-col="0" data-id="${escapeHtml(r.id)}" data-field="pcs_qty" data-orig="${m.pcsQty}"
            value="${m.pcsQty}" ${!canEdit ? 'disabled' : ''}
            onkeydown="handleWagesGridKeyDown(event, ${idx}, 0)"
            onchange="handleWagesInlineChange(this, '${escapeHtml(r.id)}', 'pcs_qty')">
        </td>
        <td style="text-align: right;">
          <input type="text" inputmode="decimal" class="wages-inline-num"
            data-wages-row="${idx}" data-wages-col="1" data-id="${escapeHtml(r.id)}" data-field="contractor_rate" data-orig="${m.contractorRate}"
            value="${m.contractorRate}" ${!canEdit ? 'disabled' : ''}
            onkeydown="handleWagesGridKeyDown(event, ${idx}, 1)"
            onchange="handleWagesInlineChange(this, '${escapeHtml(r.id)}', 'contractor_rate')">
        </td>
        <td style="text-align: right;">
          <input type="text" inputmode="decimal" class="wages-inline-num"
            data-wages-row="${idx}" data-wages-col="2" data-id="${escapeHtml(r.id)}" data-field="karigar_rate" data-orig="${m.karigarRate}"
            value="${m.karigarRate}" ${!canEdit ? 'disabled' : ''}
            onkeydown="handleWagesGridKeyDown(event, ${idx}, 2)"
            onchange="handleWagesInlineChange(this, '${escapeHtml(r.id)}', 'karigar_rate')">
        </td>
        <td style="text-align: right; font-family: var(--font-mono); font-weight: 700; color: #a78bfa; background: rgba(139, 92, 246, 0.05);">
          ${commPerPcFormatted}
        </td>
        <td style="text-align: right; font-family: var(--font-mono); font-weight: 700; background: rgba(56, 189, 248, 0.05);">
          ${commFormatted}
          ${rowPctNote}
        </td>
        <td style="text-align: right; font-family: var(--font-mono); font-weight: 800; color: #10b981; background: rgba(16, 185, 129, 0.05);">
          ${m.carigerAmount.toLocaleString()}
        </td>
        <td style="text-align: right;">
          <input type="text" inputmode="numeric" class="wages-inline-num" style="width: 68px;"
            data-wages-row="${idx}" data-wages-col="3" data-id="${escapeHtml(r.id)}" data-field="other_rec_pcs" data-orig="${m.otherRecPcs}"
            value="${m.otherRecPcs}" ${!canEdit ? 'disabled' : ''}
            onkeydown="handleWagesGridKeyDown(event, ${idx}, 3)"
            onchange="handleWagesInlineChange(this, '${escapeHtml(r.id)}', 'other_rec_pcs')">
        </td>
        <td style="text-align: right;">
          <input type="text" inputmode="numeric" class="wages-inline-num" style="width: 64px; color: #f43f5e;"
            data-wages-row="${idx}" data-wages-col="4" data-id="${escapeHtml(r.id)}" data-field="deduction_pcs" data-orig="${m.deductionPcs}"
            value="${m.deductionPcs}" ${!canEdit ? 'disabled' : ''}
            onkeydown="handleWagesGridKeyDown(event, ${idx}, 4)"
            onchange="handleWagesInlineChange(this, '${escapeHtml(r.id)}', 'deduction_pcs')">
        </td>
        <td style="text-align: right; font-family: var(--font-mono); font-weight: 800; color: ${m.balancePcs === 0 ? '#10b981' : (m.balancePcs > 0 ? '#f59e0b' : '#f43f5e')};">
          ${m.balancePcs.toLocaleString()}
          ${sharedBalNote}
        </td>
        <td>
          <input type="text" class="wages-inline-text"
            data-wages-row="${idx}" data-wages-col="5" data-id="${escapeHtml(r.id)}" data-field="remarks" data-orig="${escapeHtml(r.remarks || '')}"
            value="${escapeHtml(r.remarks || '')}" placeholder="Remarks..." ${!canEdit ? 'disabled' : ''}
            onkeydown="handleWagesGridKeyDown(event, ${idx}, 5)"
            onchange="handleWagesInlineChange(this, '${escapeHtml(r.id)}', 'remarks')">
        </td>
        <td style="text-align: center; white-space: nowrap;">
          <div style="display: flex; justify-content: center; gap: 0.25rem;">
            <button type="button" class="btn btn-secondary btn-xs" title="Split across multiple contractors"
              onclick="openSplitJointStyleModal('${escapeHtml(period)}', '${escapeHtml(r.style_code)}', '${escapeHtml(r.category)}')">✂️</button>
            ${canEdit ? `<button type="button" class="btn btn-secondary btn-xs" title="Edit Row" onclick="openWagesEntryModal('${escapeHtml(r.id)}')">✏️</button>` : ''}
            ${canDelete ? `<button type="button" class="btn btn-secondary btn-xs" style="color: var(--accent-rose);" title="Delete Row" onclick="deleteWagesSplitAction('${escapeHtml(r.id)}')">✕</button>` : ''}
          </div>
        </td>
      </tr>
    `;
  }).join("");

  const totCommRounded = Math.round(totCommRaw);
  const comm60 = Math.round(totContExact);
  const comm40 = Math.round(totHeadExact);
  const carigerPlus60 = totCariger + comm60;
  const netAfterAdv = carigerPlus60 - netAdvVal;

  tfoot.innerHTML = `
    <tr>
      <td colspan="4" style="text-align: right; font-weight: 800;">TOTAL PCS QTY:</td>
      <td style="text-align: right; font-family: var(--font-mono); font-size: 0.95rem;">${totPcs.toLocaleString()}</td>
      <td colspan="3" style="text-align: right; font-weight: 800;">TOTAL:</td>
      <td style="text-align: right; font-family: var(--font-mono); color: #38bdf8; font-size: 0.95rem;">${totCommRounded.toLocaleString()}</td>
      <td style="text-align: right; font-family: var(--font-mono); color: #10b981; font-size: 0.95rem;">${totCariger.toLocaleString()}</td>
      <td colspan="5"></td>
    </tr>
    <tr style="background: rgba(56, 189, 248, 0.06);">
      <td colspan="8" style="text-align: right; color: #38bdf8;">Commission ${contPctLabel} (Contractor Share):</td>
      <td style="text-align: right; font-family: var(--font-mono); color: #38bdf8; font-size: 0.95rem;">${comm60.toLocaleString()}</td>
      <td style="text-align: right; font-family: var(--font-mono); color: #10b981;">${totCariger.toLocaleString()} <span style="font-size:0.7rem; color:var(--text-muted); font-weight:600;">(Cariger 100%)</span></td>
      <td colspan="5" style="text-align: left; color: #f43f5e;">Head Share (${headPctLabel}): <strong style="font-family: var(--font-mono);">Rs. ${comm40.toLocaleString()}</strong></td>
    </tr>
    <tr style="background: rgba(16, 185, 129, 0.1);">
      <td colspan="8" style="text-align: right; color: #10b981;">
        Total Payment (Cariger + ${summary.isMixedPct ? "Cont" : contPctLabel} Comm): <strong style="font-family: var(--font-mono); font-size: 0.95rem;">Rs. ${carigerPlus60.toLocaleString()}</strong>
      </td>
      <td colspan="2" style="text-align: right;">
        <div style="display: inline-flex; align-items: center; justify-content: flex-end; gap: 0.45rem; white-space: nowrap;">
          <span style="font-size: 0.76rem; color: #f59e0b; font-weight: 800;">Less Advance (Rs.):</span>
          <input type="text" inputmode="numeric" class="wages-inline-num" id="wages-footer-advance-input"
            style="width: 96px; border-color: rgba(245, 158, 11, 0.55); color: #f59e0b;"
            value="${netAdvVal}" ${!canEdit ? 'disabled' : ''}
            onchange="updateContractorInlineAdvance('${escapeHtml(period)}', '${escapeHtml(activeContName)}', this.value)"
            onkeydown="if(event.key==='Enter'){this.blur();}">
        </div>
      </td>
      <td colspan="5" style="text-align: left; font-size: 0.98rem; color: #10b981;">
        Net Final Payable: <strong style="font-family: var(--font-mono); font-size: 1.05rem;">Rs. ${netAfterAdv.toLocaleString()}</strong>
      </td>
    </tr>
  `;
}

function switchContractorWagesSubTab(subTab) {
  _wagesActiveSubTab = subTab || "all";
  renderContractorWagesView();
}
window.switchContractorWagesSubTab = switchContractorWagesSubTab;

async function updateContractorInlineAdvance(period, contractorName, val) {
  if (!window.db.canUserPerformAction("can_edit")) {
    showToast("Permission Denied.", "error");
    return;
  }
  const amount = Math.max(0, Number(val) || 0);
  await window.db.setContractorInlineAdvance(period, contractorName, amount);
  renderContractorWagesView();
  showToast(`✓ ${contractorName} ka Advance (Rs. ${amount.toLocaleString()}) update ho gaya!`, "success");
}
window.updateContractorInlineAdvance = updateContractorInlineAdvance;

function focusWagesGridCell(row, col) {
  const applyFocus = () => {
    const target = document.querySelector(`#tbody-contractor-wages [data-wages-row="${row}"][data-wages-col="${col}"]`);
    if (target && !target.disabled) {
      target.focus();
      if (typeof target.select === "function") target.select();
      return true;
    }
    return false;
  };
  const ok = applyFocus();
  if (ok) {
    requestAnimationFrame(() => applyFocus());
  }
  return ok;
}

function handleWagesInlineChange(el, id, field) {
  if (!el) return;
  if (el.dataset.skipOnChange === "1") {
    el.dataset.skipOnChange = "";
    return;
  }
  const orig = el.getAttribute("data-orig") ?? "";
  if (String(el.value) === String(orig)) return;
  el.setAttribute("data-orig", String(el.value));
  updateWagesInlineField(id, field, el.value, null);
}
window.handleWagesInlineChange = handleWagesInlineChange;

function handleWagesGridKeyDown(e, rowIdx, colIdx) {
  const el = e.target;
  if (!el) return;

  let nextRow = null;
  let nextCol = null;
  const isNumericCell = colIdx >= 0 && colIdx <= 4;

  if (e.key === "ArrowUp") {
    e.preventDefault();
    nextRow = rowIdx - 1;
    nextCol = colIdx;
  } else if (e.key === "ArrowDown" || e.key === "Enter") {
    e.preventDefault();
    nextRow = rowIdx + 1;
    nextCol = colIdx;
  } else if (e.key === "ArrowLeft") {
    if (isNumericCell) {
      e.preventDefault();
      nextRow = rowIdx;
      nextCol = colIdx - 1;
    } else {
      const val = String(el.value || "");
      const allSel = el.selectionStart === 0 && el.selectionEnd === val.length;
      if (allSel || el.selectionStart === 0 || el.selectionStart == null) {
        e.preventDefault();
        nextRow = rowIdx;
        nextCol = colIdx - 1;
      }
    }
  } else if (e.key === "ArrowRight") {
    if (isNumericCell) {
      e.preventDefault();
      nextRow = rowIdx;
      nextCol = colIdx + 1;
    } else {
      const val = String(el.value || "");
      const allSel = el.selectionStart === 0 && el.selectionEnd === val.length;
      if (allSel || el.selectionStart === val.length || el.selectionStart == null) {
        e.preventDefault();
        nextRow = rowIdx;
        nextCol = colIdx + 1;
      }
    }
  }

  if (nextRow === null || nextCol === null) return;

  const targetExists = document.querySelector(`#tbody-contractor-wages [data-wages-row="${nextRow}"][data-wages-col="${nextCol}"]`);
  if (!targetExists) return;

  const orig = el.getAttribute("data-orig") ?? "";
  if (String(el.value) !== String(orig)) {
    const id = el.getAttribute("data-id");
    const field = el.getAttribute("data-field");
    el.dataset.skipOnChange = "1";
    el.setAttribute("data-orig", String(el.value));
    updateWagesInlineField(id, field, el.value, { row: nextRow, col: nextCol });
  } else {
    focusWagesGridCell(nextRow, nextCol);
  }
}
window.handleWagesGridKeyDown = handleWagesGridKeyDown;

async function updateWagesInlineField(id, field, rawVal, focusTarget = null) {
  if (!window.db.canUserPerformAction("can_edit")) {
    showToast("Permission Denied.", "error");
    return;
  }
  const list = window.db.getContractorPaySplits();
  const existing = list.find(i => i.id === id);
  if (!existing) return;

  const updated = { ...existing };
  if (field === "remarks") {
    updated.remarks = toProperCase(String(rawVal || "").trim());
  } else if (field === "contractor_rate" || field === "karigar_rate") {
    updated[field] = Math.max(0, Number(rawVal) || 0);
  } else {
    updated[field] = Math.max(0, parseInt(rawVal, 10) || 0);
  }
  if (field === "deduction_pcs") {
    updated._syncDeductionToSiblings = true;
  } else if (field === "other_rec_pcs") {
    updated._syncOtherRecToSiblings = true;
  }

  await window.db.upsertContractorPaySplit(updated);
  renderContractorWagesView();
  if (focusTarget) {
    focusWagesGridCell(focusTarget.row, focusTarget.col);
  }
}
window.updateWagesInlineField = updateWagesInlineField;

async function deleteWagesSplitAction(id) {
  if (!window.db.canUserPerformAction("can_delete")) {
    showToast("Permission Denied.", "error");
    return;
  }
  if (!confirm("Kya aap yeh style row delete karna chahte hain?")) return;
  await window.db.deleteContractorPaySplit(id);
  renderContractorWagesView();
  showToast("✓ Row delete ho gayi.", "info");
}
window.deleteWagesSplitAction = deleteWagesSplitAction;

async function deleteWagesAdvanceAction(id) {
  if (!window.db.canUserPerformAction("can_delete")) {
    showToast("Permission Denied.", "error");
    return;
  }
  if (!confirm("Kya aap yeh Advance/Return entry delete karna chahte hain?")) return;
  await window.db.deleteContractorAdvance(id);
  renderContractorWagesView();
  showToast("✓ Ledger entry delete ho gayi.", "info");
}
window.deleteWagesAdvanceAction = deleteWagesAdvanceAction;

// -------------------------------------------------------------
// JOINT STYLE SPLITTING MODAL (2 TO 6 CONTRACTORS)
// -------------------------------------------------------------
function openSplitJointStyleModal(period, styleCode, category) {
  const cleanPeriod = (period || getActiveWagesPeriod()).trim();
  const cleanStyle = (styleCode || "").trim().toUpperCase();
  const cleanCat = (category || "SHIRT").trim().toUpperCase();

  const allPaySheets = window.db.getPaymentSheets();
  const payEntry = allPaySheets.find(p =>
    (p.period || "").trim().toLowerCase() === cleanPeriod.toLowerCase() &&
    (p.style_code || "").trim().toUpperCase() === cleanStyle &&
    (p.category || p.working || "SHIRT").trim().toUpperCase() === cleanCat
  ) || allPaySheets.find(p =>
    (p.period || "").trim().toLowerCase() === cleanPeriod.toLowerCase() &&
    (p.style_code || "").trim().toUpperCase() === cleanStyle
  ) || allPaySheets.find(p =>
    (p.style_code || "").trim().toUpperCase() === cleanStyle &&
    (p.category || p.working || "SHIRT").trim().toUpperCase() === cleanCat
  ) || allPaySheets.find(p =>
    (p.style_code || "").trim().toUpperCase() === cleanStyle
  );

  const existingSplits = window.db.getContractorPaySplits(cleanPeriod, "all").filter(s =>
    s.style_code === cleanStyle && s.category === cleanCat
  );

  const masterEntry = window.db.findMasterByStyleAndCategory
    ? (window.db.findMasterByStyleAndCategory(cleanStyle, cleanCat) || window.db.findMasterByStyleAndCategory(cleanStyle, ""))
    : null;

  const payCut = payEntry ? (parseInt(payEntry.cut_qty != null ? payEntry.cut_qty : payEntry.total_pcs, 10) || 0) : 0;
  const masterCut = masterEntry ? (parseInt(masterEntry.cut_qty, 10) || 0) : 0;
  const splitCut = existingSplits.reduce((mx, s) => Math.max(mx, parseInt(s.cutting_qty, 10) || 0), 0);
  const cuttingQty = payCut || splitCut || masterCut || 0;

  const targetProdQty = payEntry
    ? (parseInt(payEntry.prod_pcs_qty != null ? payEntry.prod_pcs_qty : payEntry.paid_pcs, 10) || 0)
    : cuttingQty;

  const singleStyleDeduction = Math.max(
    0,
    ...existingSplits.map(s => parseInt(s.deduction_pcs, 10) || 0),
    payEntry ? (parseInt(payEntry.deduction_pcs != null ? payEntry.deduction_pcs : payEntry.deducted_pcs, 10) || 0) : 0
  );
  const singleStyleOtherRec = Math.max(
    0,
    ...existingSplits.map(s => parseInt(s.other_rec_pcs, 10) || 0)
  );

  const workDist = window.db.getWorkDistribution ? window.db.getWorkDistribution() : [];
  const distRate = Number(workDist.find(w =>
    (w.style_code || "").trim().toUpperCase() === cleanStyle && Number(w.rate) > 0
  )?.rate) || 0;

  const defaultContRate = existingSplits[0]?.contractor_rate || Number(payEntry?.rate_per_pc) || distRate || 0;
  const defaultKarRate = existingSplits[0]?.karigar_rate || Number(payEntry?.carigar_rate) || 0;

  document.getElementById("split-period").value = cleanPeriod;
  document.getElementById("split-payment-sheet-id").value = payEntry ? payEntry.id : 0;
  document.getElementById("split-style-code").value = cleanStyle;
  document.getElementById("split-category").value = cleanCat;
  document.getElementById("split-cutting-qty").value = cuttingQty;
  document.getElementById("split-target-prod-qty").value = targetProdQty;

  document.getElementById("split-disp-style").textContent = cleanStyle;
  document.getElementById("split-disp-cat").textContent = cleanCat;
  const cutInputEl = document.getElementById("split-cutting-input");
  if (cutInputEl) cutInputEl.value = cuttingQty;
  const dedInputEl = document.getElementById("split-style-deduction-input");
  if (dedInputEl) dedInputEl.value = singleStyleDeduction;
  const otherInputEl = document.getElementById("split-style-other-rec-input");
  if (otherInputEl) otherInputEl.value = singleStyleOtherRec;

  document.getElementById("split-default-cont-rate").value = defaultContRate;
  document.getElementById("split-default-kar-rate").value = defaultKarRate;
  document.getElementById("split-default-cont-pct").value = existingSplits[0]?.contractor_comm_pct ?? 60;
  document.getElementById("split-default-head-pct").value = existingSplits[0]?.head_comm_pct ?? 40;

  if (existingSplits.length > 0) {
    _wagesSplitModalRows = existingSplits.map(s => ({ ...s }));
  } else {
    // Auto-seed contractors if joint name like ASIF/NAV or IMT/ASIM
    const resolved = payEntry ? window.db._resolveJointContractorsFromText(payEntry.contractor_name) : [];
    if (resolved.length > 0) {
      _wagesSplitModalRows = resolved.map(cName => {
        const setting = window.db.getContractorPeriodCommSetting(cleanPeriod, cName);
        return {
          id: "",
          contractor_name: cName,
          pcs_qty: 0,
          contractor_rate: defaultContRate,
          karigar_rate: defaultKarRate,
          contractor_comm_pct: setting.contractor_comm_pct,
          head_comm_pct: setting.head_comm_pct,
          other_rec_pcs: 0,
          deduction_pcs: 0,
          remarks: payEntry?.remarks_1 || ""
        };
      });
    } else {
      // e.g. "6 CONTRACTORS" -> start with 2 blank rows ready to add up to 6+
      _wagesSplitModalRows = [
        { id: "", contractor_name: "", pcs_qty: 0, contractor_rate: defaultContRate, karigar_rate: defaultKarRate, contractor_comm_pct: 60, head_comm_pct: 40, other_rec_pcs: 0, deduction_pcs: 0, remarks: "" },
        { id: "", contractor_name: "", pcs_qty: 0, contractor_rate: defaultContRate, karigar_rate: defaultKarRate, contractor_comm_pct: 60, head_comm_pct: 40, other_rec_pcs: 0, deduction_pcs: 0, remarks: "" }
      ];
    }
  }

  renderSplitModalRowsTable();
  openModal("modal-split-joint-style");
}
window.openSplitJointStyleModal = openSplitJointStyleModal;

function addSplitModalContractorRow() {
  const cRate = Number(document.getElementById("split-default-cont-rate")?.value) || 0;
  const kRate = Number(document.getElementById("split-default-kar-rate")?.value) || 0;
  const rawC = parseFloat(document.getElementById("split-default-cont-pct")?.value);
  const rawH = parseFloat(document.getElementById("split-default-head-pct")?.value);
  const cPct = !isNaN(rawC) ? rawC : 60;
  const hPct = !isNaN(rawH) ? rawH : Number((100 - cPct).toFixed(2));
  _wagesSplitModalRows.push({
    id: "",
    contractor_name: "",
    pcs_qty: 0,
    contractor_rate: cRate,
    karigar_rate: kRate,
    contractor_comm_pct: cPct,
    head_comm_pct: hPct,
    other_rec_pcs: 0,
    deduction_pcs: 0,
    remarks: ""
  });
  renderSplitModalRowsTable();
}

function renderSplitModalRowsTable() {
  const tbody = document.getElementById("tbody-split-rows");
  if (!tbody) return;

  const contractors = (window.db.getContractors() || []).map(c => toProperCase(c.name)).filter(Boolean);
  const targetProd = parseInt(document.getElementById("split-target-prod-qty")?.value, 10) || 0;
  const cuttingQty = parseInt(document.getElementById("split-cutting-qty")?.value, 10) || 0;

  let totalAssigned = 0;
  let totalCariger = 0;
  let totalContComm = 0;

  tbody.innerHTML = _wagesSplitModalRows.map((r, idx) => {
    const m = window.db.computeContractorPayRowMetrics(r);
    totalAssigned += m.pcsQty;
    totalCariger += m.carigerAmount;
    totalContComm += m.contractorCommAmt;

    const opts = [`<option value="">Select Contractor...</option>`];
    const seen = new Set();
    contractors.forEach(cn => {
      seen.add(cn.toLowerCase());
      const sel = (r.contractor_name || "").toLowerCase() === cn.toLowerCase() ? "selected" : "";
      opts.push(`<option value="${escapeHtml(cn)}" ${sel}>${escapeHtml(cn)}</option>`);
    });
    if (r.contractor_name && !seen.has(r.contractor_name.toLowerCase())) {
      opts.push(`<option value="${escapeHtml(r.contractor_name)}" selected>${escapeHtml(r.contractor_name)}</option>`);
    }

    return `
      <tr>
        <td style="text-align: center; font-family: var(--font-mono);">${idx + 1}</td>
        <td>
          <select class="app-select" style="padding: 4px 6px; font-size: 0.8rem;"
            onchange="updateSplitModalRow(${idx}, 'contractor_name', this.value)">
            ${opts.join("")}
          </select>
        </td>
        <td>
          <input type="text" inputmode="numeric" class="wages-inline-num" value="${m.pcsQty}"
            data-split-row="${idx}" data-split-col="0"
            onkeydown="handleSplitGridKeyDown(event, ${idx}, 0)"
            oninput="updateSplitModalRow(${idx}, 'pcs_qty', this.value, true)">
        </td>
        <td>
          <input type="text" inputmode="decimal" class="wages-inline-num" value="${m.contractorRate}"
            data-split-row="${idx}" data-split-col="1"
            onkeydown="handleSplitGridKeyDown(event, ${idx}, 1)"
            oninput="updateSplitModalRow(${idx}, 'contractor_rate', this.value, true)">
        </td>
        <td>
          <input type="text" inputmode="decimal" class="wages-inline-num" value="${m.karigarRate}"
            data-split-row="${idx}" data-split-col="2"
            onkeydown="handleSplitGridKeyDown(event, ${idx}, 2)"
            oninput="updateSplitModalRow(${idx}, 'karigar_rate', this.value, true)">
        </td>
        <td style="text-align: right; font-family: var(--font-mono); font-weight: 700; color: #a78bfa;" id="split-row-commpc-${idx}">
          ${m.commPerPc > 0 ? m.commPerPc.toLocaleString() : '0'}
        </td>
        <td>
          <input type="text" class="wages-inline-text" style="min-width: 135px;" value="${escapeHtml(r.remarks || '')}"
            data-split-row="${idx}" data-split-col="3"
            onkeydown="handleSplitGridKeyDown(event, ${idx}, 3)"
            onchange="updateSplitModalRow(${idx}, 'remarks', this.value)">
        </td>
        <td style="text-align: right; font-family: var(--font-mono); font-weight: 700; color: #10b981;" id="split-row-cariger-${idx}">
          ${m.carigerAmount.toLocaleString()}
        </td>
        <td style="text-align: right; font-family: var(--font-mono); font-weight: 700;" id="split-row-comm60-${idx}">
          ${m.contractorCommAmt.toLocaleString()} <span style="font-size:0.65rem; color:var(--text-muted);">(${m.contPct}%)</span>
        </td>
        <td style="text-align: center;">
          <button type="button" class="btn btn-secondary btn-xs" style="color: var(--accent-rose);"
            onclick="removeSplitModalRow(${idx})">✕</button>
        </td>
      </tr>
    `;
  }).join("");

  updateSplitModalSummaryDisplay(targetProd, cuttingQty);
}

function updateSplitModalSummaryDisplay(targetProd, cuttingQty) {
  let totalAssigned = 0, totalCariger = 0, totalContComm = 0;
  const effCutting = Math.max(0, parseInt(document.getElementById("split-cutting-input")?.value, 10) || cuttingQty || 0);
  const styleDed = Math.max(0, parseInt(document.getElementById("split-style-deduction-input")?.value, 10) || 0);
  const styleOtherRec = Math.max(0, parseInt(document.getElementById("split-style-other-rec-input")?.value, 10) || 0);

  _wagesSplitModalRows.forEach((r, idx) => {
    const m = window.db.computeContractorPayRowMetrics(r, _wagesSplitModalRows);
    totalAssigned += m.pcsQty;
    totalCariger += m.carigerAmount;
    totalContComm += m.contractorCommAmt;
    const cpEl = document.getElementById(`split-row-commpc-${idx}`);
    const cEl = document.getElementById(`split-row-cariger-${idx}`);
    const mEl = document.getElementById(`split-row-comm60-${idx}`);
    if (cpEl) cpEl.textContent = m.commPerPc > 0 ? m.commPerPc.toLocaleString() : '0';
    if (cEl) cEl.textContent = m.carigerAmount.toLocaleString();
    if (mEl) mEl.innerHTML = `${m.contractorCommAmt.toLocaleString()} <span style="font-size:0.65rem; color:var(--text-muted);">(${m.contPct}%)</span>`;
  });

  const prodEl = document.getElementById("split-disp-prod");
  if (prodEl) prodEl.textContent = totalAssigned.toLocaleString();
  const otherDispEl = document.getElementById("split-disp-other");
  if (otherDispEl) otherDispEl.textContent = styleOtherRec.toLocaleString();
  const dedDispEl = document.getElementById("split-disp-ded");
  if (dedDispEl) dedDispEl.textContent = styleDed.toLocaleString();

  const cutBalance = effCutting - totalAssigned - styleOtherRec - styleDed;
  const remEl = document.getElementById("split-disp-remaining");
  if (remEl) {
    remEl.textContent = cutBalance.toLocaleString();
    remEl.style.color = cutBalance === 0 ? "#10b981" : (cutBalance > 0 ? "#f59e0b" : "#f43f5e");
  }
  const sumEl = document.getElementById("split-footer-summary");
  if (sumEl) {
    sumEl.textContent = `Cut: ${effCutting.toLocaleString()} − Contractors Pcs: ${totalAssigned.toLocaleString()} − Ded (1x): ${styleDed.toLocaleString()} − Other (1x): ${styleOtherRec.toLocaleString()} = Balance: ${cutBalance.toLocaleString()} • Cariger: Rs. ${totalCariger.toLocaleString()} • Cont Comm: Rs. ${totalContComm.toLocaleString()}`;
  }
}

function handleSplitGridKeyDown(e, rowIdx, colIdx) {
  const el = e.target;
  if (!el) return;
  let nextRow = null, nextCol = null;
  if (e.key === "ArrowUp") { e.preventDefault(); nextRow = rowIdx - 1; nextCol = colIdx; }
  else if (e.key === "ArrowDown" || e.key === "Enter") { e.preventDefault(); nextRow = rowIdx + 1; nextCol = colIdx; }
  else if (e.key === "ArrowLeft") {
    const v = String(el.value || "");
    if ((el.selectionStart === 0 && el.selectionEnd === v.length) || el.selectionStart === 0 || el.selectionStart == null) {
      e.preventDefault(); nextRow = rowIdx; nextCol = colIdx - 1;
    }
  } else if (e.key === "ArrowRight") {
    const v = String(el.value || "");
    if ((el.selectionStart === 0 && el.selectionEnd === v.length) || el.selectionStart === v.length || el.selectionStart == null) {
      e.preventDefault(); nextRow = rowIdx; nextCol = colIdx + 1;
    }
  }
  if (nextRow === null || nextCol === null) return;
  const target = document.querySelector(`#tbody-split-rows [data-split-row="${nextRow}"][data-split-col="${nextCol}"]`);
  if (target) {
    target.focus();
    if (typeof target.select === "function") target.select();
  }
}
window.handleSplitGridKeyDown = handleSplitGridKeyDown;

function updateSplitModalRow(idx, field, val, skipFullRender = false) {
  if (!_wagesSplitModalRows[idx]) return;
  if (field === "contractor_name") {
    _wagesSplitModalRows[idx][field] = toProperCase(val);
    if (!_wagesSplitModalRows[idx].id && _wagesSplitModalRows[idx].contractor_name) {
      const splitPeriod = (document.getElementById("split-period")?.value || getActiveWagesPeriod()).trim();
      const setting = window.db.getContractorPeriodCommSetting(splitPeriod, _wagesSplitModalRows[idx].contractor_name);
      _wagesSplitModalRows[idx].contractor_comm_pct = setting.contractor_comm_pct;
      _wagesSplitModalRows[idx].head_comm_pct = setting.head_comm_pct;
    }
  } else if (field === "remarks") {
    _wagesSplitModalRows[idx][field] = toProperCase(val);
  } else if (field === "contractor_rate" || field === "karigar_rate") {
    _wagesSplitModalRows[idx][field] = Math.max(0, Number(val) || 0);
  } else {
    _wagesSplitModalRows[idx][field] = Math.max(0, parseInt(val, 10) || 0);
  }

  if (skipFullRender) {
    const targetProd = parseInt(document.getElementById("split-target-prod-qty")?.value, 10) || 0;
    const cuttingQty = parseInt(document.getElementById("split-cutting-qty")?.value, 10) || 0;
    updateSplitModalSummaryDisplay(targetProd, cuttingQty);
  } else {
    renderSplitModalRowsTable();
  }
}
window.updateSplitModalRow = updateSplitModalRow;

function removeSplitModalRow(idx) {
  _wagesSplitModalRows.splice(idx, 1);
  renderSplitModalRowsTable();
}
window.removeSplitModalRow = removeSplitModalRow;

async function saveStyleSplitsFromModal() {
  const period = document.getElementById("split-period")?.value || getActiveWagesPeriod();
  const payId = parseInt(document.getElementById("split-payment-sheet-id")?.value, 10) || 0;
  const styleCode = document.getElementById("split-style-code")?.value || "";
  const category = document.getElementById("split-category")?.value || "SHIRT";
  const cuttingQty = Math.max(0, parseInt(document.getElementById("split-cutting-input")?.value, 10) || parseInt(document.getElementById("split-cutting-qty")?.value, 10) || 0);
  const styleDeduction = Math.max(0, parseInt(document.getElementById("split-style-deduction-input")?.value, 10) || 0);
  const styleOtherRec = Math.max(0, parseInt(document.getElementById("split-style-other-rec-input")?.value, 10) || 0);

  const validRows = _wagesSplitModalRows.filter(r => (r.contractor_name || "").trim() && (parseInt(r.pcs_qty, 10) || 0) >= 0);
  if (validRows.length === 0) {
    showToast("Kam az kam ek contractor select karein!", "error");
    return;
  }

  const btn = document.getElementById("btn-save-style-splits");
  if (btn) { btn.disabled = true; btn.textContent = "⏳ Saving..."; }
  try {
    await window.db.saveStyleContractorSplits(period, styleCode, category, cuttingQty, payId, validRows, styleDeduction, styleOtherRec);
    closeModal("modal-split-joint-style");
    renderContractorWagesView();
    showToast(`✓ ${styleCode} (${validRows.length} contractors) split save ho gaya!`, "success");
  } catch (err) {
    showToast(`Error: ${err.message}`, "error");
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "✓ Save Split to Contractor Sheets"; }
  }
}

// -------------------------------------------------------------
// SINGLE WAGES ROW & ADVANCE MODALS
// -------------------------------------------------------------
function populateWagesContractorSelect(selectEl, selectedName = "") {
  if (!selectEl || !window.db) return;
  const names = (window.db.getContractors() || []).map(c => toProperCase(c.name)).filter(Boolean);
  const options = [`<option value="">Select Contractor...</option>`];
  const seen = new Set();
  names.forEach(n => {
    seen.add(n.toLowerCase());
    const sel = selectedName && n.toLowerCase() === selectedName.toLowerCase() ? "selected" : "";
    options.push(`<option value="${escapeHtml(n)}" ${sel}>${escapeHtml(n)}</option>`);
  });
  if (selectedName && !seen.has(selectedName.toLowerCase())) {
    options.push(`<option value="${escapeHtml(selectedName)}" selected>${escapeHtml(selectedName)}</option>`);
  }
  selectEl.innerHTML = options.join("");
}

function parsePaymentSheetContractors(rawName) {
  const clean = (rawName || "").trim();
  if (!clean || clean === "-" || clean.toLowerCase() === "unassigned") {
    return { names: [], explicitCount: 0, isJointKeyword: false };
  }

  const countMatch = clean.match(/^(\d+)\s*contractors?$/i);
  if (countMatch) {
    const cnt = parseInt(countMatch[1], 10) || 0;
    return { names: [], explicitCount: cnt, isJointKeyword: cnt > 1 };
  }

  if (/^(?:joint|shared)\b/i.test(clean)) {
    return { names: [], explicitCount: 0, isJointKeyword: true };
  }

  const knownContractors = (window.db && typeof window.db.getContractors === "function")
    ? (window.db.getContractors() || []).map(c => c.name).filter(Boolean)
    : [];

  const directKnown = knownContractors.find(k => k.toLowerCase() === clean.toLowerCase());
  if (directKnown) {
    return { names: [directKnown], explicitCount: 1, isJointKeyword: false };
  }

  const aliasMap = {
    imt: "imtiaz",
    imtiaz: "imtiaz",
    asif: "asif",
    sho: "shoaib",
    shoaib: "shoaib",
    tou: "touseef",
    tous: "touseef",
    touseef: "touseef",
    asim: "asim",
    nav: "naveed",
    navi: "naveed",
    naw: "naveed",
    naweed: "naveed",
    naveed: "naveed"
  };

  let tokens = clean
    .split(/(?:\s*[/,&+]+\s*|\s+and\s+)/i)
    .map(t => t.trim())
    .filter(Boolean);

  if (tokens.length === 1 && tokens[0].includes("-")) {
    const hyphenParts = tokens[0].split(/\s*-\s*/).map(t => t.trim()).filter(Boolean);
    const allKnownOrAlias = hyphenParts.length > 1 && hyphenParts.every(part => {
      const pLow = part.toLowerCase();
      return Boolean(aliasMap[pLow]) || knownContractors.some(k => k.toLowerCase() === pLow || k.toLowerCase().startsWith(pLow));
    });
    if (allKnownOrAlias) tokens = hyphenParts;
  }

  const uniqueNames = [];
  const seen = new Set();
  tokens.forEach(tok => {
    const tLow = tok.toLowerCase();
    const canonicalLow = aliasMap[tLow] || tLow;
    const exactKnown = knownContractors.find(k => k.toLowerCase() === canonicalLow)
      || knownContractors.find(k => k.toLowerCase() === tLow)
      || knownContractors.find(k => k.toLowerCase().startsWith(tLow));
    const displayName = exactKnown || (aliasMap[tLow] ? toProperCase(aliasMap[tLow]) : toProperCase(tok));
    const key = displayName.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      uniqueNames.push(displayName);
    }
  });

  return {
    names: uniqueNames,
    explicitCount: uniqueNames.length,
    isJointKeyword: false
  };
}

function getPaymentSheetMatchForWages(styleCode, category, period, allowCategoryAutoSelect = true) {
  if (!window.db || typeof window.db.getPaymentSheets !== "function") return null;
  const code = (styleCode || "").trim().toUpperCase();
  if (!code) return null;

  const curCat = (category || "SHIRT").trim().toUpperCase();
  const cleanPeriod = (period || "").trim();
  const payList = window.db.getPaymentSheets() || [];

  const getRowStyle = (p) => (p.style_code || "").trim().toUpperCase();
  const getRowCat = (p) => (p.working || p.category || "SHIRT").trim().toUpperCase();
  const periodsMatch = (p1, p2) => {
    const a = (p1 || "").trim().toLowerCase();
    const b = (p2 || "").trim().toLowerCase();
    if (!a || !b || a === "all" || b === "all") return false;
    if (a === b) return true;
    const aParts = a.split(/\s+(?:to|-)\s+/i);
    const bParts = b.split(/\s+(?:to|-)\s+/i);
    const aStart = (aParts[0] || "").replace(/[^0-9a-z]/gi, "");
    const bStart = (bParts[0] || "").replace(/[^0-9a-z]/gi, "");
    if (!aStart || !bStart || aStart !== bStart) return false;
    if (aParts.length > 1 && bParts.length > 1) {
      const aEnd = (aParts[1] || "").replace(/[^0-9a-z]/gi, "");
      const bEnd = (bParts[1] || "").replace(/[^0-9a-z]/gi, "");
      return aEnd === bEnd || aEnd.startsWith(bEnd) || bEnd.startsWith(aEnd);
    }
    return true;
  };

  let matchedRows = [];
  let matchedCat = curCat;

  // 1. Prioritize active Payment Period rows matching Style Code + Category
  if (cleanPeriod) {
    const periodRows = payList.filter(p => periodsMatch(p.period, cleanPeriod) && getRowStyle(p) === code);
    const exactPeriodCatRows = periodRows.filter(p => getRowCat(p) === curCat);
    if (exactPeriodCatRows.length > 0) {
      matchedRows = exactPeriodCatRows;
      matchedCat = curCat;
    } else if (allowCategoryAutoSelect && periodRows.length > 0) {
      matchedCat = getRowCat(periodRows[0]);
      matchedRows = periodRows.filter(p => getRowCat(p) === matchedCat);
    }
  }

  // 2. Fallback to Payment Sheet rows across periods if not found in current period
  if (matchedRows.length === 0) {
    const allStyleRows = payList.filter(p => getRowStyle(p) === code);
    const allCatRows = allStyleRows.filter(p => getRowCat(p) === curCat);
    if (allCatRows.length > 0) {
      const targetPeriod = (allCatRows[0].period || "").trim().toLowerCase();
      matchedCat = curCat;
      matchedRows = allCatRows.filter(p => (p.period || "").trim().toLowerCase() === targetPeriod);
    } else if (allowCategoryAutoSelect && allStyleRows.length > 0) {
      matchedCat = getRowCat(allStyleRows[0]);
      const targetPeriod = (allStyleRows[0].period || "").trim().toLowerCase();
      matchedRows = allStyleRows.filter(p => getRowCat(p) === matchedCat && (p.period || "").trim().toLowerCase() === targetPeriod);
    }
  }

  if (matchedRows.length === 0) return null;

  let cutQty = 0;
  for (const p of matchedRows) {
    const c = parseInt(p.cut_qty != null ? p.cut_qty : p.total_pcs, 10) || 0;
    if (c > 0) {
      cutQty = c;
      break;
    }
  }

  const prodPcs = matchedRows.reduce((sum, p) => {
    return sum + (parseInt(p.prod_pcs_qty != null ? p.prod_pcs_qty : p.paid_pcs, 10) || 0);
  }, 0);

  const allNames = [];
  const seenNames = new Set();
  let maxExplicitCount = 0;
  let hasJointKeyword = false;

  matchedRows.forEach(p => {
    let rawCont = (p.contractor_name || "").trim();
    if (!rawCont && typeof window.db.getContractorForStyle === "function") {
      const distAssigned = window.db.getContractorForStyle(code, matchedCat);
      if (distAssigned && distAssigned.contractor_name) {
        rawCont = distAssigned.contractor_name;
      }
    }
    const parsed = parsePaymentSheetContractors(rawCont);
    if (parsed.isJointKeyword) hasJointKeyword = true;
    if (parsed.explicitCount > maxExplicitCount) maxExplicitCount = parsed.explicitCount;
    parsed.names.forEach(n => {
      const key = n.toLowerCase();
      if (!seenNames.has(key)) {
        seenNames.add(key);
        allNames.push(n);
      }
    });
  });

  const contractorCount = allNames.length > 1 ? allNames.length : maxExplicitCount;
  const isMultiContractor = allNames.length > 1 || hasJointKeyword || maxExplicitCount > 1;

  return {
    matchedCategory: matchedCat,
    cutQty,
    prodPcs,
    contractorNames: allNames,
    contractorCount,
    isMultiContractor
  };
}

function setWagesEntryMultiWarning(payMatch) {
  const warnEl = document.getElementById("wages-entry-multi-warning");
  if (!warnEl) return;
  if (!payMatch || !payMatch.isMultiContractor) {
    warnEl.style.display = "none";
    warnEl.textContent = "";
    return;
  }

  const countText = payMatch.contractorCount > 1
    ? `${payMatch.contractorCount} contractors`
    : "multiple contractors";
  const namesText = payMatch.contractorNames && payMatch.contractorNames.length > 1
    ? ` (${payMatch.contractorNames.join(", ")})`
    : "";

  warnEl.textContent = `⚠ Please enter Production Pcs manually because this style was made by ${countText}${namesText} in the Payment Sheet.`;
  warnEl.style.display = "block";
}

function autoFillWagesEntryCuttingFromMaster(allowCategoryAutoSelect = true) {
  if (!window.db) return;
  const styleEl = document.getElementById("wages-entry-style");
  const catEl = document.getElementById("wages-entry-category");
  const periodEl = document.getElementById("wages-entry-period");
  const cutEl = document.getElementById("wages-entry-cutting");
  const pcsEl = document.getElementById("wages-entry-pcs");
  if (!styleEl || !cutEl) return;

  const isEditMode = Boolean((document.getElementById("wages-entry-id")?.value || "").trim());
  const code = (styleEl.value || "").trim().toUpperCase();
  const period = (periodEl?.value || "").trim();

  if (!code) {
    styleEl.dataset.lastLookupKey = "";
    setWagesEntryMultiWarning(null);
    if (!isEditMode) {
      cutEl.value = 0;
      if (pcsEl) {
        pcsEl.value = 0;
        pcsEl.placeholder = "";
        pcsEl.dataset.autoFetched = "0";
      }
      updateWagesEntryModalPreview();
    }
    return;
  }

  const curCat = (catEl?.value || "SHIRT").trim().toUpperCase();
  const payMatch = getPaymentSheetMatchForWages(code, curCat, period, allowCategoryAutoSelect);

  let effectiveCat = curCat;
  if (payMatch && payMatch.matchedCategory && catEl && allowCategoryAutoSelect) {
    const hasOption = Array.from(catEl.options).some(o => o.value.toUpperCase() === payMatch.matchedCategory);
    if (hasOption) {
      catEl.value = payMatch.matchedCategory;
      effectiveCat = payMatch.matchedCategory;
    }
  }

  const lookupKey = `${period.toLowerCase()}__${code}__${effectiveCat}__${payMatch ? (payMatch.isMultiContractor ? "M" : "S") : "N"}`;
  if (styleEl.dataset.lastLookupKey === lookupKey) {
    setWagesEntryMultiWarning(payMatch);
    return;
  }
  styleEl.dataset.lastLookupKey = lookupKey;

  const masterList = window.db.getMasterInventory() || [];
  let masterMatch = masterList.find(m =>
    (m.style_code || "").trim().toUpperCase() === code &&
    (m.category || "SHIRT").trim().toUpperCase() === effectiveCat
  );

  if (!payMatch && !masterMatch && allowCategoryAutoSelect) {
    masterMatch = masterList.find(m => (m.style_code || "").trim().toUpperCase() === code);
    if (masterMatch && masterMatch.category && catEl) {
      const mCatUpper = masterMatch.category.trim().toUpperCase();
      const hasOption = Array.from(catEl.options).some(o => o.value.toUpperCase() === mCatUpper);
      if (hasOption) {
        catEl.value = mCatUpper;
        effectiveCat = mCatUpper;
      }
    }
  }

  if (payMatch) {
    const masterCut = masterMatch && masterMatch.cut_qty != null ? (parseInt(masterMatch.cut_qty, 10) || 0) : 0;
    cutEl.value = payMatch.cutQty > 0 ? payMatch.cutQty : masterCut;

    if (payMatch.isMultiContractor) {
      if (pcsEl) {
        pcsEl.value = "";
        pcsEl.placeholder = "Enter manually";
        pcsEl.dataset.autoFetched = "0";
      }
      setWagesEntryMultiWarning(payMatch);
    } else {
      if (pcsEl) {
        pcsEl.value = payMatch.prodPcs;
        pcsEl.placeholder = "";
        pcsEl.dataset.autoFetched = "1";
      }
      setWagesEntryMultiWarning(null);
    }
  } else {
    setWagesEntryMultiWarning(null);
    if (masterMatch && masterMatch.cut_qty != null) {
      cutEl.value = parseInt(masterMatch.cut_qty, 10) || 0;
    } else if (!isEditMode) {
      cutEl.value = 0;
    }
    if (!isEditMode && pcsEl) {
      pcsEl.value = 0;
      pcsEl.placeholder = "";
      pcsEl.dataset.autoFetched = "0";
    }
  }

  if (!isEditMode && typeof window.db.getContractorPaySplits === "function") {
    const existingSiblings = window.db.getContractorPaySplits(period, "all").filter(s =>
      (s.style_code || "").trim().toUpperCase() === code &&
      (s.category || "SHIRT").trim().toUpperCase() === effectiveCat
    );
    if (existingSiblings.length > 0) {
      const sharedOther = Math.max(0, ...existingSiblings.map(s => parseInt(s.other_rec_pcs, 10) || 0));
      const sharedDed = Math.max(0, ...existingSiblings.map(s => parseInt(s.deduction_pcs, 10) || 0));
      const otherEl = document.getElementById("wages-entry-other-rec");
      const dedEl = document.getElementById("wages-entry-deduction");
      if (otherEl && (!otherEl.value || parseInt(otherEl.value, 10) === 0) && sharedOther > 0) otherEl.value = sharedOther;
      if (dedEl && (!dedEl.value || parseInt(dedEl.value, 10) === 0) && sharedDed > 0) dedEl.value = sharedDed;
    }
  }

  updateWagesEntryModalPreview();
}

function openWagesEntryModal(editId = null) {
  const period = getActiveWagesPeriod();
  const activeCont = _wagesActiveSubTab.startsWith("contractor:")
    ? _wagesActiveSubTab.slice("contractor:".length)
    : "";

  const existing = editId ? window.db.getContractorPaySplits().find(i => i.id === editId) : null;
  if (typeof populateAuditStylesDatalist === "function") {
    populateAuditStylesDatalist();
  }

  document.getElementById("wages-entry-id").value = existing ? existing.id : "";
  document.getElementById("modal-wages-entry-title").textContent = existing ? `Edit Row: ${existing.style_code}` : "Add Contractor Wages Row";
  document.getElementById("wages-entry-period").value = existing ? existing.period : period;
  populateWagesContractorSelect(document.getElementById("wages-entry-contractor"), existing ? existing.contractor_name : activeCont);

  const styleInputEl = document.getElementById("wages-entry-style");
  const pcsInputEl = document.getElementById("wages-entry-pcs");
  styleInputEl.value = existing ? existing.style_code : "";
  styleInputEl.dataset.lastLookupKey = existing
    ? `${(existing.period || "").trim().toLowerCase()}__${(existing.style_code || "").trim().toUpperCase()}__${(existing.category || "SHIRT").trim().toUpperCase()}`
    : "";

  document.getElementById("wages-entry-category").value = existing ? existing.category : "SHIRT";
  document.getElementById("wages-entry-cutting").value = existing ? existing.cutting_qty : 0;
  pcsInputEl.value = existing ? existing.pcs_qty : 0;
  pcsInputEl.placeholder = "";
  pcsInputEl.dataset.autoFetched = "0";
  document.getElementById("wages-entry-cont-rate").value = existing ? existing.contractor_rate : 0;
  const defaultComm = (!existing && activeCont)
    ? window.db.getContractorPeriodCommSetting(period, activeCont)
    : { contractor_comm_pct: 60, head_comm_pct: 40 };

  document.getElementById("wages-entry-kar-rate").value = existing ? existing.karigar_rate : 0;
  document.getElementById("wages-entry-cont-pct").value = existing ? existing.contractor_comm_pct : defaultComm.contractor_comm_pct;
  document.getElementById("wages-entry-head-pct").value = existing ? existing.head_comm_pct : defaultComm.head_comm_pct;
  const existingMetrics = existing ? window.db.computeContractorPayRowMetrics(existing) : null;
  document.getElementById("wages-entry-other-rec").value = existingMetrics ? existingMetrics.otherRecPcs : 0;
  document.getElementById("wages-entry-deduction").value = existingMetrics ? existingMetrics.deductionPcs : 0;
  document.getElementById("wages-entry-remarks").value = existing ? existing.remarks : "";

  if (existing) {
    const existingPayMatch = getPaymentSheetMatchForWages(existing.style_code, existing.category, existing.period, false);
    setWagesEntryMultiWarning(existingPayMatch);
  } else {
    setWagesEntryMultiWarning(null);
  }

  const statusEl = document.getElementById("wages-entry-inline-status");
  if (statusEl) {
    statusEl.style.display = "none";
    statusEl.innerHTML = "";
  }

  updateWagesEntryModalPreview();
  openModal("modal-wages-entry");

  setTimeout(() => {
    const styleEl = document.getElementById("wages-entry-style");
    if (styleEl) {
      styleEl.focus();
      if (typeof styleEl.select === "function") styleEl.select();
    }
  }, 60);
}
window.openWagesEntryModal = openWagesEntryModal;

function updateWagesEntryModalPreview() {
  const m = window.db.computeContractorPayRowMetrics({
    pcs_qty: document.getElementById("wages-entry-pcs")?.value,
    cutting_qty: document.getElementById("wages-entry-cutting")?.value,
    contractor_rate: document.getElementById("wages-entry-cont-rate")?.value,
    karigar_rate: document.getElementById("wages-entry-kar-rate")?.value,
    contractor_comm_pct: document.getElementById("wages-entry-cont-pct")?.value,
    head_comm_pct: document.getElementById("wages-entry-head-pct")?.value,
    other_rec_pcs: document.getElementById("wages-entry-other-rec")?.value,
    deduction_pcs: document.getElementById("wages-entry-deduction")?.value
  });
  const el = document.getElementById("wages-entry-live-preview");
  if (el) {
    el.textContent = `Cariger Amt: Rs. ${m.carigerAmount.toLocaleString()} • Total Comm: Rs. ${m.commissionTotalRounded.toLocaleString()} • ${m.contPct}% Cont: Rs. ${m.contractorCommAmt.toLocaleString()} • ${m.headPct}% Head: Rs. ${m.headCommAmt.toLocaleString()} • Balance Pcs: ${m.balancePcs}`;
  }
}

async function saveWagesEntryFromModal() {
  const rawContPct = document.getElementById("wages-entry-cont-pct")?.value;
  const rawHeadPct = document.getElementById("wages-entry-head-pct")?.value;
  const contPctVal = (rawContPct !== "" && rawContPct != null && !isNaN(Number(rawContPct))) ? Number(rawContPct) : 60;
  const headPctVal = (rawHeadPct !== "" && rawHeadPct != null && !isNaN(Number(rawHeadPct))) ? Number(rawHeadPct) : Number((100 - contPctVal).toFixed(2));

  const entry = {
    id: document.getElementById("wages-entry-id")?.value || "",
    period: document.getElementById("wages-entry-period")?.value || getActiveWagesPeriod(),
    contractor_name: document.getElementById("wages-entry-contractor")?.value || "",
    style_code: document.getElementById("wages-entry-style")?.value || "",
    category: document.getElementById("wages-entry-category")?.value || "SHIRT",
    cutting_qty: document.getElementById("wages-entry-cutting")?.value || 0,
    pcs_qty: document.getElementById("wages-entry-pcs")?.value || 0,
    contractor_rate: document.getElementById("wages-entry-cont-rate")?.value || 0,
    karigar_rate: document.getElementById("wages-entry-kar-rate")?.value || 0,
    contractor_comm_pct: contPctVal,
    head_comm_pct: headPctVal,
    other_rec_pcs: document.getElementById("wages-entry-other-rec")?.value || 0,
    deduction_pcs: document.getElementById("wages-entry-deduction")?.value || 0,
    remarks: toProperCase(document.getElementById("wages-entry-remarks")?.value || "")
  };

  if (!entry.contractor_name || !entry.style_code) {
    showToast("Contractor aur Style Code zaroori hain!", "error");
    return;
  }

  const isEdit = !!(entry.id && String(entry.id).trim() !== "");
  if (isEdit || Number(entry.other_rec_pcs) > 0) entry._syncOtherRecToSiblings = true;
  if (isEdit || Number(entry.deduction_pcs) > 0) entry._syncDeductionToSiblings = true;
  await window.db.upsertContractorPaySplit(entry);
  populateContractorWagesPeriods();
  renderContractorWagesView();

  if (isEdit) {
    closeModal("modal-wages-entry");
    showToast(`✓ ${entry.style_code.toUpperCase()} row updated successfully!`, "success");
    return;
  }

  // Keep modal open for continuous entries: reset style/qty/rate/remarks, preserve period & contractor
  document.getElementById("wages-entry-id").value = "";
  const styleEl = document.getElementById("wages-entry-style");
  if (styleEl) {
    styleEl.value = "";
    styleEl.dataset.lastLookupKey = "";
  }
  const cutEl = document.getElementById("wages-entry-cutting");
  if (cutEl) cutEl.value = 0;
  const pcsEl = document.getElementById("wages-entry-pcs");
  if (pcsEl) {
    pcsEl.value = 0;
    pcsEl.placeholder = "";
    pcsEl.dataset.autoFetched = "0";
  }
  setWagesEntryMultiWarning(null);
  const cRateEl = document.getElementById("wages-entry-cont-rate");
  if (cRateEl) cRateEl.value = 0;
  const kRateEl = document.getElementById("wages-entry-kar-rate");
  if (kRateEl) kRateEl.value = 0;
  const otherEl = document.getElementById("wages-entry-other-rec");
  if (otherEl) otherEl.value = 0;
  const dedEl = document.getElementById("wages-entry-deduction");
  if (dedEl) dedEl.value = 0;
  const remEl = document.getElementById("wages-entry-remarks");
  if (remEl) remEl.value = "";

  updateWagesEntryModalPreview();

  const statusEl = document.getElementById("wages-entry-inline-status");
  if (statusEl) {
    statusEl.style.display = "block";
    statusEl.innerHTML = `✓ <strong>${escapeHtml(entry.style_code.toUpperCase())}</strong> (${Number(entry.pcs_qty || 0).toLocaleString()} pcs) saved! Ready for next entry.`;
  }

  showToast(`✓ ${entry.style_code.toUpperCase()} saved! Ready for next entry.`, "success");

  if (styleEl) {
    styleEl.focus();
    if (typeof styleEl.select === "function") styleEl.select();
  }
}

function openWagesAdvanceModal() {
  const period = getActiveWagesPeriod();
  const activeCont = _wagesActiveSubTab.startsWith("contractor:")
    ? _wagesActiveSubTab.slice("contractor:".length)
    : "";
  document.getElementById("adv-period").value = period;
  document.getElementById("adv-date").value = new Date().toISOString().split("T")[0];
  populateWagesContractorSelect(document.getElementById("adv-contractor"), activeCont);
  document.getElementById("adv-amount").value = "";
  document.getElementById("adv-notes").value = "";
  openModal("modal-wages-advance");
}

async function saveWagesAdvanceFromModal() {
  const entry = {
    period: document.getElementById("adv-period")?.value || getActiveWagesPeriod(),
    entry_date: document.getElementById("adv-date")?.value || new Date().toISOString().split("T")[0],
    contractor_name: document.getElementById("adv-contractor")?.value || "",
    entry_type: document.getElementById("adv-type")?.value || "advance",
    amount: Number(document.getElementById("adv-amount")?.value) || 0,
    notes: toProperCase(document.getElementById("adv-notes")?.value || "")
  };
  if (!entry.contractor_name || entry.amount <= 0) {
    showToast("Contractor aur sahi Amount darj karein!", "error");
    return;
  }
  await window.db.addContractorAdvance(entry);
  closeModal("modal-wages-advance");
  renderContractorWagesView();
  showToast("✓ Advance / Return entry save ho gayi!", "success");
}

// -------------------------------------------------------------
// MULTI-SHEET EXCEL (.XLS), WHATSAPP IMAGE & PRINT EXPORT
// -------------------------------------------------------------
function exportContractorWagesMultiSheetExcel() {
  const period = getActiveWagesPeriod() || "Period";
  const allSummary = window.db.getAllContractorsWagesSummary(period);
  const allAdvances = window.db.getContractorAdvances(period, "all");

  if (allSummary.length === 0 && allAdvances.length === 0) {
    showToast("Export karne ke liye koi data nahi hai!", "info");
    return;
  }

  const xmlEsc = (val) => String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

  const safeSheetName = (name) => String(name || "Sheet").replace(/[\\\/\?\*\[\]:]/g, "").slice(0, 30) || "Sheet";

  const makeCell = (val, type = "String", style = "Cell") =>
    `<Cell ss:StyleID="${style}"><Data ss:Type="${type}">${xmlEsc(val)}</Data></Cell>`;

  const sheetsXml = [];

  // 1. All Cont Pay Sheet
  const masterRowsXml = [];
  masterRowsXml.push(`<Row>${makeCell("HAND EMBROIDERY - ALL CONTRACTORS PAY SHEET (" + period + ")", "String", "Title")}</Row>`);
  masterRowsXml.push(`<Row>${["SR.NO", "CONTRACTOR", "STYLES", "PCS QTY", "CARIGER AMOUNT", "TOTAL COMM", "COMM % (C/H)", "CONT COMM", "CARIGER + COMM", "HEAD COMM", "ADVANCE/RET", "NET PAYABLE"].map(h => makeCell(h, "String", "Header")).join("")}</Row>`);

  allSummary.forEach((c, idx) => {
    const advNet = c.advanceReturned - c.advanceGiven - c.extraDeduction;
    const pctTag = `${c.contPct}/${c.headPct}%`;
    masterRowsXml.push(`<Row>${[
      makeCell(idx + 1, "Number"),
      makeCell(c.contractor_name, "String"),
      makeCell(c.stylesCount, "Number"),
      makeCell(c.totalPcs, "Number"),
      makeCell(c.totalCarigerAmount, "Number"),
      makeCell(c.totalCommission, "Number"),
      makeCell(pctTag, "String"),
      makeCell(c.contractorComm60, "Number"),
      makeCell(c.carigerPlus60, "Number"),
      makeCell(c.headComm40, "Number"),
      makeCell(advNet, "Number"),
      makeCell(c.netPayable, "Number")
    ].join("")}</Row>`);
  });

  sheetsXml.push(`<Worksheet ss:Name="All Cont Pay Sheet"><Table>${masterRowsXml.join("")}</Table></Worksheet>`);

  // 2. Individual Contractor Sheets (exact Excel layout!)
  const allPeriodSplits = window.db.getContractorPaySplits(period, "all");
  allSummary.forEach(c => {
    const rows = window.db.getContractorPaySplits(period, c.contractor_name);
    const advNet = c.advanceGiven + c.extraDeduction - c.advanceReturned;
    const contShareLbl = c.isMixedPct ? "Cont" : formatWagesPct(c.contPct);
    const headShareLbl = c.isMixedPct ? "Head" : formatWagesPct(c.headPct);
    const rXml = [];
    rXml.push(`<Row>${makeCell("HAND EMBROIDERY WAGES PAYMENT", "String", "Title")}${makeCell("PAYMENT PERIOD: " + period, "String", "Title")}${makeCell("Net Payable (After Adv)", "String", "Header")}${makeCell(c.netPayable, "Number", "RedBold")}</Row>`);
    rXml.push(`<Row>${makeCell(c.contractor_name.toUpperCase() + " CONTRACTOR", "String", "Title")}${makeCell("", "String")}${makeCell(`Commission ${headShareLbl}`, "String", "Header")}${makeCell(c.headComm40, "Number", "RedBold")}</Row>`);
    rXml.push(`<Row>${["SR.NO", "STYLE CODE", "CATEGORY", "CUTTING", "PCS QTY", "Contractor Rate", "Karigar Rate", "Commission", "Commission Total AMT", "AMOUNT", "Other Rec", "Deduction", "Balance Pcs", "Remarks"].map(h => makeCell(h, "String", "Header")).join("")}</Row>`);

    rows.forEach((r, idx) => {
      const m = window.db.computeContractorPayRowMetrics(r, allPeriodSplits);
      rXml.push(`<Row>${[
        makeCell(idx + 1, "Number"),
        makeCell(r.style_code, "String"),
        makeCell(r.category, "String"),
        makeCell(m.cuttingQty, "Number"),
        makeCell(m.pcsQty, "Number"),
        makeCell(m.contractorRate, "Number"),
        makeCell(m.karigarRate, "Number"),
        makeCell(m.commPerPc, "Number"),
        makeCell(Number(m.commissionTotalRaw.toFixed(2)), "Number"),
        makeCell(m.carigerAmount, "Number"),
        makeCell(m.otherRecPcs, "Number"),
        makeCell(m.deductionPcs, "Number"),
        makeCell(m.balancePcs, "Number"),
        makeCell(r.remarks || "", "String")
      ].join("")}</Row>`);
    });

    rXml.push(`<Row>${[
      makeCell("", "String"), makeCell("", "String"), makeCell("", "String"),
      makeCell("Total Pcs Qty", "String", "Header"),
      makeCell(c.totalPcs, "Number", "Header"),
      makeCell("", "String"), makeCell("", "String"),
      makeCell("TOTAL", "String", "Header"),
      makeCell(c.totalCommission, "Number", "Header"),
      makeCell(c.totalCarigerAmount, "Number", "Header")
    ].join("")}</Row>`);

    rXml.push(`<Row>${[
      makeCell("", "String"), makeCell("", "String"), makeCell("", "String"), makeCell("", "String"),
      makeCell("", "String"), makeCell("", "String"), makeCell("", "String"),
      makeCell(`${contShareLbl} Cont Comm`, "String", "Header"),
      makeCell(c.contractorComm60, "Number", "Header"),
      makeCell(c.carigerPlus60, "Number", "Header")
    ].join("")}</Row>`);

    rXml.push(`<Row>${[
      makeCell("", "String"), makeCell("", "String"), makeCell("", "String"), makeCell("", "String"),
      makeCell("", "String"), makeCell("", "String"), makeCell("", "String"),
      makeCell("Less Advance", "String", "Header"),
      makeCell(advNet, "Number", "Header"),
      makeCell(c.netPayable, "Number", "RedBold")
    ].join("")}</Row>`);

    sheetsXml.push(`<Worksheet ss:Name="${xmlEsc(safeSheetName(c.contractor_name))}"><Table>${rXml.join("")}</Table></Worksheet>`);
  });

  // 3. Advance Pay Return Sheet
  const advXml = [];
  advXml.push(`<Row>${makeCell("ADVANCE PAY / RETURN TO HEAD (" + period + ")", "String", "Title")}</Row>`);
  advXml.push(`<Row>${["SR.NO", "DATE", "CONTRACTOR", "TYPE", "AMOUNT", "NOTES"].map(h => makeCell(h, "String", "Header")).join("")}</Row>`);
  allAdvances.forEach((a, idx) => {
    advXml.push(`<Row>${[
      makeCell(idx + 1, "Number"),
      makeCell(a.entry_date, "String"),
      makeCell(a.contractor_name, "String"),
      makeCell(a.entry_type, "String"),
      makeCell(Number(a.amount) || 0, "Number"),
      makeCell(a.notes || "", "String")
    ].join("")}</Row>`);
  });
  sheetsXml.push(`<Worksheet ss:Name="Advance Pay Return"><Table>${advXml.join("")}</Table></Worksheet>`);

  const workbookXml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Cell"><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1"/><Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1"/><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1"/></Borders></Style>
  <Style ss:ID="Header"><Font ss:Bold="1"/><Interior ss:Color="#E2E8F0" ss:Pattern="Solid"/><Borders><Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1"/><Border ss:Position="Top" ss:LineStyle="Continuous" ss:Weight="1"/><Border ss:Position="Left" ss:LineStyle="Continuous" ss:Weight="1"/><Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1"/></Borders></Style>
  <Style ss:ID="Title"><Font ss:Bold="1" ss:Size="12"/></Style>
  <Style ss:ID="RedBold"><Font ss:Bold="1" ss:Color="#DC2626" ss:Size="12"/></Style>
 </Styles>
 ${sheetsXml.join("")}
</Workbook>`;

  const blob = new Blob([workbookXml], { type: "application/vnd.ms-excel" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `Contractor_Wages_${period.replace(/[^a-zA-Z0-9]+/g, "_")}.xls`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast("✓ Multi-Sheet Excel (.xls) download ho gayi!", "success");
}

function exportContractorWagesWhatsAppImage() {
  const period = getActiveWagesPeriod() || "Current Period";
  const activeContName = _wagesActiveSubTab.startsWith("contractor:")
    ? _wagesActiveSubTab.slice("contractor:".length)
    : "all";

  if (activeContName === "all") {
    openWhatsAppTableImageModal("wages");
    return;
  }

  const searchQuery = (document.getElementById("wages-search-input")?.value || "").trim();
  const allPeriodSplits = window.db.getContractorPaySplits(period, "all");
  const allContRows = window.db.getContractorPaySplits(period, activeContName);
  const rows = searchQuery
    ? allContRows.filter(r => matchesMultiStyleSearch(searchQuery, [r.style_code, r.category, r.remarks, r.contractor_name]))
    : allContRows;
  if (rows.length === 0) {
    showToast("Is contractor ki sheet mein koi matching row nahi hai!", "info");
    return;
  }
  const summary = window.db.getContractorWagesSummary(period, activeContName);
  const advNet = summary.advanceGiven + summary.extraDeduction - summary.advanceReturned;
  const contPctTag = summary.isMixedPct ? "Cont" : formatWagesPct(summary.contPct);

  const width = 1560;
  const rowH = 38;
  const headerH = 145;
  const tableHeadH = 44;
  const footerH = 125;
  const height = headerH + tableHeadH + rows.length * rowH + footerH + 40;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);

  // Top Header Box (Excel-Exact Layout)
  ctx.strokeStyle = "#0f172a";
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, width - 40, 100);

  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 20px Arial";
  ctx.fillText("HAND EMBROIDERY WAGES PAYMENT", 36, 52);
  ctx.font = "bold 17px Arial";
  ctx.fillStyle = "#334155";
  ctx.fillText(`PAYMENT PERIOD: ${period}`, 36, 80);
  ctx.fillStyle = "#059669";
  ctx.font = "bold 22px Arial";
  ctx.fillText(`${activeContName.toUpperCase()} CONTRACTOR`, 36, 108);

  // Top-Right Summary Box (Contractor Totals Only — 40% Head Share Hidden)
  ctx.strokeRect(width - 520, 20, 500, 100);
  ctx.beginPath();
  ctx.moveTo(width - 520, 70);
  ctx.lineTo(width - 20, 70);
  ctx.moveTo(width - 210, 20);
  ctx.lineTo(width - 210, 120);
  ctx.stroke();

  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 16px Arial";
  ctx.fillText(`Cariger + ${contPctTag} Comm`, width - 505, 51);
  ctx.fillText(advNet !== 0 ? "Net Payable (After Adv)" : "Net Final Payable", width - 505, 102);

  ctx.fillStyle = "#047857";
  ctx.font = "bold 21px Arial";
  ctx.textAlign = "right";
  ctx.fillText(`Rs. ${summary.carigerPlus60.toLocaleString()}`, width - 35, 53);
  ctx.fillStyle = "#dc2626";
  ctx.font = "bold 22px Arial";
  ctx.fillText(`Rs. ${summary.netPayable.toLocaleString()}`, width - 35, 103);
  ctx.textAlign = "left";

  // Columns
  const cols = [
    { label: "SR", w: 48, align: "center" },
    { label: "STYLE CODE", w: 140, align: "left" },
    { label: "CATEGORY", w: 100, align: "center" },
    { label: "CUTTING", w: 90, align: "right" },
    { label: "PCS QTY", w: 90, align: "right" },
    { label: "CONT RATE", w: 100, align: "right" },
    { label: "RATE", w: 85, align: "right" },
    { label: "COMM", w: 85, align: "right" },
    { label: "COMM AMT", w: 125, align: "right" },
    { label: "AMOUNT", w: 125, align: "right" },
    { label: "BAL/REC", w: 90, align: "right" },
    { label: "REMARKS", w: 350, align: "left" },
    { label: "BAL PCS", w: 90, align: "right" }
  ];

  let y = headerH;
  ctx.fillStyle = "#e2e8f0";
  ctx.fillRect(20, y, width - 40, tableHeadH);
  ctx.strokeRect(20, y, width - 40, tableHeadH);

  let x = 20;
  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 14px Arial";
  cols.forEach(c => {
    ctx.textAlign = c.align;
    const tx = c.align === "right" ? x + c.w - 8 : (c.align === "center" ? x + c.w / 2 : x + 8);
    ctx.fillText(c.label, tx, y + 27);
    ctx.beginPath();
    ctx.moveTo(x + c.w, y);
    ctx.lineTo(x + c.w, y + tableHeadH);
    ctx.stroke();
    x += c.w;
  });

  y += tableHeadH;
  ctx.font = "14px Arial";
  rows.forEach((r, idx) => {
    const m = window.db.computeContractorPayRowMetrics(r, allPeriodSplits);
    ctx.fillStyle = idx % 2 === 0 ? "#ffffff" : "#f8fafc";
    ctx.fillRect(20, y, width - 40, rowH);
    ctx.strokeStyle = "#cbd5e1";
    ctx.strokeRect(20, y, width - 40, rowH);

    const vals = [
      String(idx + 1),
      r.style_code,
      r.category,
      m.cuttingQty.toLocaleString(),
      m.pcsQty.toLocaleString(),
      String(m.contractorRate),
      String(m.karigarRate),
      String(m.commPerPc),
      Number(m.commissionTotalRaw.toFixed(1)).toLocaleString(),
      m.carigerAmount.toLocaleString(),
      String(m.otherRecPcs + m.deductionPcs || 0),
      (r.remarks || "").slice(0, 36),
      String(m.balancePcs)
    ];

    x = 20;
    cols.forEach((c, ci) => {
      ctx.fillStyle = ci === 9 ? "#047857" : "#0f172a";
      ctx.font = (ci === 1 || ci === 9) ? "bold 14px Arial" : "14px Arial";
      ctx.textAlign = c.align;
      const tx = c.align === "right" ? x + c.w - 8 : (c.align === "center" ? x + c.w / 2 : x + 8);
      ctx.fillText(vals[ci], tx, y + 24);
      x += c.w;
    });
    y += rowH;
  });

  // Footer Totals
  ctx.fillStyle = "#ecfdf5";
  ctx.fillRect(20, y, width - 40, 42);
  ctx.strokeStyle = "#0f172a";
  ctx.strokeRect(20, y, width - 40, 42);
  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 15px Arial";
  ctx.textAlign = "right";
  ctx.fillText(`Total Pcs: ${summary.totalPcs.toLocaleString()}`, 480, y + 26);
  ctx.fillText(`Comm: ${summary.totalCommission.toLocaleString()} (${contPctTag}: ${summary.contractorComm60.toLocaleString()})`, 860, y + 26);
  ctx.fillStyle = "#047857";
  ctx.fillText(`Cariger: ${summary.totalCarigerAmount.toLocaleString()}`, 1020, y + 26);
  ctx.fillStyle = "#dc2626";
  ctx.fillText(`Gross: Rs. ${summary.carigerPlus60.toLocaleString()} | Adv: Rs. ${advNet.toLocaleString()} | Net: Rs. ${summary.netPayable.toLocaleString()}`, width - 35, y + 26);

  writeCanvasPngToClipboard(canvas).then((result) => {
    if (result.copied) {
      showToast(`✓ ${activeContName} ki WhatsApp Slip Copy ho gayi! Ab WhatsApp mein Ctrl+V se Paste karein.`, "success");
    } else {
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `HamzaFlow_Slip_${activeContName.replace(/[^a-zA-Z0-9]+/g, "_")}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      showToast(`PNG download ho gaya (Clipboard error: ${result.reason || "restricted"})`, "info");
    }
  });
}

function getWagesPrintTabKey() {
  if (_wagesActiveSubTab === "all") return "all";
  if (_wagesActiveSubTab === "joint") return "joint";
  if (_wagesActiveSubTab === "advances") return "advances";
  return "sheet";
}

function openWagesPrintConfigModal() {
  openPrintStudio(getActiveWagesPrintSheetType());
}
window.openWagesPrintConfigModal = openWagesPrintConfigModal;

function extractPrintableCellHtml(td) {
  const clone = td.cloneNode(true);
  clone.querySelectorAll("button").forEach(btn => btn.remove());
  const origInputs = td.querySelectorAll("input");
  const cloneInputs = clone.querySelectorAll("input");
  cloneInputs.forEach((inp, i) => {
    const liveVal = origInputs[i] ? origInputs[i].value : inp.getAttribute("value") || "";
    const span = document.createElement("span");
    span.textContent = liveVal;
    span.style.fontWeight = "600";
    inp.replaceWith(span);
  });
  clone.querySelectorAll("[onclick]").forEach(el => el.removeAttribute("onclick"));
  return clone.innerHTML;
}

function executeWagesCustomPrint() {
  const checkedBoxes = Array.from(document.querySelectorAll("#wages-print-cols-grid .wages-print-col-chk:checked"));
  if (checkedBoxes.length === 0) {
    showToast("Kam az kam 1 column select karein.", "warning");
    return;
  }

  const selectedIndices = checkedBoxes.map(chk => parseInt(chk.dataset.colIdx, 10)).filter(n => !isNaN(n));
  const selectedLabels = checkedBoxes.map(chk => String(chk.dataset.colLabel || "").toLowerCase());
  const showHead40 = !!document.getElementById("chk-wages-print-head40")?.checked;

  const tabKey = getWagesPrintTabKey();
  try {
    localStorage.setItem(`craftflow_wages_print_cols_v1_${tabKey}`, JSON.stringify(selectedLabels));
    localStorage.setItem("craftflow_wages_print_head40_v1", showHead40 ? "1" : "0");
  } catch (e) { }

  closeModal("modal-wages-print-config");
  printContractorWagesSheet(selectedIndices, showHead40);
}
window.executeWagesCustomPrint = executeWagesCustomPrint;

async function clearActiveWagesPeriodData() {
  if (!window.db.canUserPerformAction("can_delete")) {
    showToast("Permission Denied: Aapko data delete karne ki ijazat nahi hai.", "error");
    return;
  }
  const period = getActiveWagesPeriod();
  if (!period) {
    showToast("Pehle Payment Period select karein.", "warning");
    return;
  }

  const splitsCount = window.db.getContractorPaySplits(period, "all").length;
  const advCount = window.db.getContractorAdvances(period, "all").length;
  if (splitsCount === 0 && advCount === 0) {
    showToast(`Is period (${period}) mein clear karne ke liye koi data maujood nahi hai.`, "info");
    return;
  }

  const msg = `Kya aap waqai Payment Period "${period}" ka POORA data delete karna chahte hain?\n\n` +
    `• ${splitsCount} Style Rows\n` +
    `• ${advCount} Advance/Return Entries\n\n` +
    `Yeh data Local aur Cloud (Neon) dono se permanently delete ho jayega!`;
  if (!confirm(msg)) return;

  const res = await window.db.clearContractorWagesPeriod(period);
  _wagesActiveSubTab = "all";
  renderContractorWagesView();
  showToast(`✓ Period "${period}" clear ho gaya (${res.splitsRemoved} rows, ${res.advancesRemoved} advances deleted).`, "success");
}
window.clearActiveWagesPeriodData = clearActiveWagesPeriodData;

function printContractorWagesSheet(selectedIndices = null, showHead40 = false) {
  const period = getActiveWagesPeriod() || "Current Period";
  const activeContName = _wagesActiveSubTab.startsWith("contractor:")
    ? _wagesActiveSubTab.slice("contractor:".length)
    : (_wagesActiveSubTab === "all" ? "All Contractors" : _wagesActiveSubTab.toUpperCase());
  const printRoot = document.getElementById("printable-contractor-parcha-root");
  const thead = document.getElementById("thead-contractor-wages");
  const tbody = document.getElementById("tbody-contractor-wages");
  if (!printRoot || !thead || !tbody) { window.print(); return; }

  const ths = Array.from(thead.querySelectorAll("th"));
  const indices = Array.isArray(selectedIndices) && selectedIndices.length > 0
    ? selectedIndices
    : ths
      .map((th, idx) => ({ idx, label: th.textContent.replace(/\s+/g, " ").trim() }))
      .filter(c => c.label && !/^(actions?|open sheet)$/i.test(c.label))
      .map(c => c.idx);

  const headCellsHtml = indices.map(idx => {
    const th = ths[idx];
    if (!th) return "";
    const align = th.style.textAlign || "left";
    return `<th style="border:1px solid #1e293b; padding:5px 6px; background:#e2e8f0; color:#0f172a; text-align:${align}; font-weight:800;">${escapeHtml(th.textContent.replace(/\s+/g, " ").trim())}</th>`;
  }).join("");

  const bodyRows = Array.from(tbody.querySelectorAll("tr"));
  const bodyHtml = bodyRows.map((tr, rIdx) => {
    const cells = Array.from(tr.children);
    if (cells.length === 1 && cells[0].hasAttribute("colspan")) {
      return `<tr><td colspan="${indices.length}" style="border:1px solid #cbd5e1; padding:14px; text-align:center;">${cells[0].innerHTML}</td></tr>`;
    }
    const bg = rIdx % 2 === 0 ? "#ffffff" : "#f8fafc";
    const tdsHtml = indices.map(idx => {
      const td = cells[idx];
      if (!td) return `<td style="border:1px solid #cbd5e1; padding:4px 6px;"></td>`;
      const align = td.style.textAlign || "left";
      return `<td style="border:1px solid #cbd5e1; padding:4px 6px; text-align:${align}; vertical-align:middle;">${extractPrintableCellHtml(td)}</td>`;
    }).join("");
    return `<tr style="background:${bg};">${tdsHtml}</tr>`;
  }).join("");

  const summaryScope = _wagesActiveSubTab.startsWith("contractor:") ? activeContName : "all";
  const summary = window.db.getContractorWagesSummary(period, summaryScope);
  const advNet = (summary.advanceReturned || 0) - (summary.advanceGiven || 0) - (summary.extraDeduction || 0);
  const contPctText = summary.isMixedPct ? "Cont" : formatWagesPct(summary.contPct);
  const headPctText = summary.isMixedPct ? "Head" : formatWagesPct(summary.headPct);

  let footerRowHtml = "";
  if (_wagesActiveSubTab.startsWith("contractor:") || _wagesActiveSubTab === "all") {
    const tfootCells = indices.map((idx, pos) => {
      const lbl = (ths[idx]?.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
      let val = "";
      if (pos === 0) val = "TOTAL";
      else if (lbl === "pcs qty" || lbl === "total pcs qty") val = summary.totalPcs.toLocaleString();
      else if (lbl === "cariger amount") val = `Rs. ${summary.totalCarigerAmount.toLocaleString()}`;
      else if (lbl === "commission total amt" || lbl === "total commission") val = `Rs. ${summary.totalCommission.toLocaleString()}`;
      else if (lbl.startsWith("cont ") && lbl.includes("comm")) val = `Rs. ${summary.contractorComm60.toLocaleString()}`;
      else if (lbl.startsWith("cariger +")) val = `Rs. ${summary.carigerPlus60.toLocaleString()}`;
      else if (lbl.startsWith("head ") && lbl.includes("comm")) val = `Rs. ${summary.headComm40.toLocaleString()}`;
      else if (lbl === "advance / return") val = `Rs. ${advNet.toLocaleString()}`;
      else if (lbl === "net payable") val = `Rs. ${summary.netPayable.toLocaleString()}`;
      const align = ths[idx]?.style.textAlign || "left";
      return `<td style="border:1px solid #1e293b; padding:5px 6px; background:#ecfdf5; font-weight:800; text-align:${align};">${val}</td>`;
    }).join("");
    footerRowHtml = `<tfoot><tr>${tfootCells}</tr></tfoot>`;
  }

  printRoot.innerHTML = `
    <div style="font-family: Arial, sans-serif; color: #000;">
      <div style="display:flex; justify-content:space-between; align-items:center; border:2px solid #000; padding:10px 14px; margin-bottom:10px;">
        <div>
          <h2 style="margin:0; font-size:18px;">HAND EMBROIDERY WAGES PAYMENT</h2>
          <div style="font-size:13px; font-weight:bold; margin-top:3px;">PERIOD: ${escapeHtml(period)} | CONTRACTOR: ${escapeHtml(activeContName.toUpperCase())}</div>
        </div>
        <div style="text-align:right; font-size:13px; font-weight:bold; line-height:1.45;">
          <div>Cariger Amount &amp; ${escapeHtml(contPctText)}: <span style="color:#047857;">Rs. ${summary.carigerPlus60.toLocaleString()}</span></div>
          ${advNet !== 0 ? `<div>Advance / Return: <span style="color:#b45309;">Rs. ${advNet.toLocaleString()}</span></div>` : ""}
          <div>Net Payable: <span style="color:#b91c1c;">Rs. ${summary.netPayable.toLocaleString()}</span></div>
          ${showHead40 ? `<div>Commission ${escapeHtml(headPctText)} (Head): <span style="color:#b91c1c;">Rs. ${summary.headComm40.toLocaleString()}</span></div>` : ""}
        </div>
      </div>
      <table style="width:100%; border-collapse:collapse; font-size:11px;">
        <thead><tr>${headCellsHtml}</tr></thead>
        <tbody>${bodyHtml}</tbody>
        ${footerRowHtml}
      </table>
      ${(_wagesActiveSubTab.startsWith("contractor:") || _wagesActiveSubTab === "all") ? `
        <div style="margin-top:8px; border:1px solid #1e293b; background:#f8fafc; padding:7px 10px; display:flex; justify-content:space-between; flex-wrap:wrap; gap:10px; font-size:11px; font-weight:bold;">
          <span>Total Pcs: ${summary.totalPcs.toLocaleString()}</span>
          <span>Cariger (100%): Rs. ${summary.totalCarigerAmount.toLocaleString()}</span>
          <span>${escapeHtml(contPctText)} Comm: Rs. ${summary.contractorComm60.toLocaleString()}</span>
          <span>Gross (Cariger+${escapeHtml(contPctText)}): Rs. ${summary.carigerPlus60.toLocaleString()}</span>
          <span>Adv / Return: Rs. ${advNet.toLocaleString()}</span>
          <span style="color:#b91c1c;">Net Payable: Rs. ${summary.netPayable.toLocaleString()}</span>
          ${showHead40 ? `<span style="color:#b91c1c;">Head ${escapeHtml(headPctText)}: Rs. ${summary.headComm40.toLocaleString()}</span>` : ""}
        </div>
      ` : ""}
    </div>
  `;
  document.body.classList.add("is-printing-parcha");
  window.print();
  setTimeout(() => {
    document.body.classList.remove("is-printing-parcha");
    printRoot.innerHTML = "";
  }, 400);
}

// ====================================================================
// GLOBAL TABLE ROW CLICK HIGHLIGHT (SCROLL-SAFE ACROSS ALL TABLES)
// ====================================================================
(function initGlobalTableRowHighlight() {
  if (window.__cfRowHighlightBound) return;
  window.__cfRowHighlightBound = true;

  let lastScrollTs = 0;
  let pointerDownTs = 0;
  let preserveOnNextClick = false;

  function isScrollControl(target) {
    if (!target || typeof target.closest !== "function") return false;
    return !!target.closest(".btn-table-scroll, #btn-scroll-table-left, #btn-scroll-table-right, [data-scroll-target]");
  }

  function isScrollbarPoint(e) {
    const t = e.target;
    if (!t) return false;
    if (t === document.documentElement || t === document.body) {
      if (e.clientX >= document.documentElement.clientWidth || e.clientY >= document.documentElement.clientHeight) {
        return true;
      }
    }
    if (t.nodeType === 1 && typeof t.getBoundingClientRect === "function") {
      const hasV = t.scrollHeight > t.clientHeight;
      const hasH = t.scrollWidth > t.clientWidth;
      if (hasV || hasH) {
        const rect = t.getBoundingClientRect();
        const rightContentEdge = rect.left + t.clientLeft + t.clientWidth;
        const bottomContentEdge = rect.top + t.clientTop + t.clientHeight;
        if (hasV && e.clientX >= rightContentEdge && e.clientX <= rect.right + 2) return true;
        if (hasH && e.clientY >= bottomContentEdge && e.clientY <= rect.bottom + 2) return true;
      }
    }
    return false;
  }

  function isSelectableTableRow(tr) {
    if (!tr) return false;
    if (tr.children.length === 1 && tr.children[0].hasAttribute("colspan")) return false;
    return true;
  }

  function clearRowSelection() {
    document.querySelectorAll("table tbody tr.cf-row-selected").forEach(row => {
      row.classList.remove("cf-row-selected");
    });
  }

  document.addEventListener("scroll", () => {
    lastScrollTs = Date.now();
  }, true);

  window.addEventListener("scroll", () => {
    lastScrollTs = Date.now();
  }, { passive: true });

  document.addEventListener("mousedown", (e) => {
    pointerDownTs = Date.now();
    preserveOnNextClick = isScrollControl(e.target) || isScrollbarPoint(e);
  }, true);

  document.addEventListener("click", (e) => {
    const scrolledDuringClick = pointerDownTs > 0 && lastScrollTs >= pointerDownTs;
    if (preserveOnNextClick || scrolledDuringClick || isScrollControl(e.target) || isScrollbarPoint(e)) {
      preserveOnNextClick = false;
      return;
    }

    const clickedRow = e.target && typeof e.target.closest === "function"
      ? e.target.closest("table tbody tr")
      : null;

    if (clickedRow && isSelectableTableRow(clickedRow)) {
      if (!clickedRow.classList.contains("cf-row-selected")) {
        clearRowSelection();
        clickedRow.classList.add("cf-row-selected");
      }
      return;
    }

    clearRowSelection();
  }, true);
})();