const profileId = localStorage.getItem("style-edit-profile") || crypto.randomUUID();
localStorage.setItem("style-edit-profile", profileId);
const themeToggle = document.querySelector("#theme-toggle");
const regularPreferenceButton = document.querySelector("#regular-fit-preference");
function applyTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.dataset.theme = isDark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]').content = isDark ? "#000000" : "#ffffff";
  themeToggle.setAttribute("aria-pressed", String(isDark));
  themeToggle.setAttribute("aria-label", isDark ? "Switch to light theme" : "Switch to dark theme");
  themeToggle.querySelector("span").textContent = isDark ? "☀" : "☾";
}
applyTheme(localStorage.getItem("style-edit-theme") === "dark" ? "dark" : "light");
themeToggle.addEventListener("click", () => {
  const theme = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(theme);
  localStorage.setItem("style-edit-theme", theme);
});
function syncRegularPreference() {
  const isRegular = (localStorage.getItem("style-edit-preference") || "Regular") === "Regular";
  regularPreferenceButton.setAttribute("aria-pressed", String(isRegular));
  regularPreferenceButton.querySelector("span").textContent = isRegular ? "✓" : "→";
}
syncRegularPreference();
regularPreferenceButton.addEventListener("click", () => {
  localStorage.setItem("style-edit-preference", "Regular");
  syncRegularPreference();
  document.querySelector("#regular-preference-status").textContent = "Regular fit preference selected.";
});
const currentView = document.documentElement.dataset.view || (location.pathname === "/lookbook" ? "lookbook" : location.pathname === "/shop" ? "shop" : location.pathname === "/new-in" ? "new-in" : "home");
document.documentElement.dataset.view = currentView;
const announcement = document.querySelector(".announcement");
if (announcement) {
  setTimeout(() => announcement.classList.add("is-hidden"), 5000);
}
const cart = readCart();
const state = { profileId, products: [], outfits: [], look: {}, cart, cartHistory: readCartHistory("style-edit-cart-history", cart), cartRedoHistory: readCartHistory("style-edit-cart-redo", cart), selectedProduct: null, fit: null, pendingRegularProductId: null, regularFitTimers: new Map(), toastTimer: null };
const productGrid = document.querySelector("#product-grid");
const api = async (path, options = {}) => {
  const response = await fetch(path, { headers: { "Content-Type": "application/json" }, ...options });
  const result = response.status === 204 ? null : await response.json();
  if (!response.ok) throw new Error(result?.error || "Something went wrong. Please try again.");
  return result;
};
function readCart() {
  try {
    const items = JSON.parse(localStorage.getItem("style-edit-cart") || "[]");
    return Array.isArray(items) ? items.filter((item) => item && typeof item === "object").map((item) => ({ ...item, cartItemId: typeof item.cartItemId === "string" ? item.cartItemId : crypto.randomUUID() })) : [];
  } catch { return []; }
}
function readCartHistory(key, cartItems) {
  try {
    const history = JSON.parse(localStorage.getItem(key) || "[]");
    if (!Array.isArray(history)) return [];
    return history.flatMap((event) => {
      if (event?.type === "remove" && Number.isInteger(event.index) && typeof event.item?.cartItemId === "string") {
        return [{ type: "remove", item: event.item, index: event.index }];
      }
      if (event?.type === "add") {
        const removedItem = history.find((entry) => entry?.type === "remove" && entry.item?.cartItemId === event.cartItemId)?.item;
        const item = event.item?.cartItemId ? event.item : cartItems.find((entry) => entry.cartItemId === event.cartItemId) || removedItem;
        if (item && typeof item.cartItemId === "string") {
          const cartIndex = cartItems.findIndex((entry) => entry.cartItemId === item.cartItemId);
          return [{ type: "add", item, index: Number.isInteger(event.index) ? event.index : Math.max(0, cartIndex) }];
        }
      }
      return [];
    }).slice(-20);
  } catch { return []; }
}
function pushCartHistory(history, event) {
  history.push(event);
  if (history.length > 20) history.shift();
}
function recordCartEvent(event) {
  pushCartHistory(state.cartHistory, event);
  state.cartRedoHistory = [];
}
function applyCartEvent(event, applied) {
  const shouldBeInCart = (event.type === "add") === applied;
  const itemIndex = state.cart.findIndex((item) => item.cartItemId === event.item.cartItemId);
  if (shouldBeInCart) {
    if (itemIndex >= 0) return false;
    const index = Math.min(Math.max(event.index, 0), state.cart.length);
    state.cart.splice(index, 0, event.item);
  } else {
    if (itemIndex < 0) return false;
    state.cart.splice(itemIndex, 1);
  }
  return true;
}
function persistCart() {
  localStorage.setItem("style-edit-cart", JSON.stringify(state.cart));
  localStorage.setItem("style-edit-cart-history", JSON.stringify(state.cartHistory));
  localStorage.setItem("style-edit-cart-redo", JSON.stringify(state.cartRedoHistory));
  updateCartCount();
}
function money(amount) { return `₹${Number(amount).toLocaleString("en-IN")}`; }
function imageUrl(product, width = 680) {
  return product.image.startsWith("https://")
    ? product.image
    : `https://images.unsplash.com/${product.image}?auto=format&fit=crop&w=${width}&q=80`;
}
function productById(id) { return state.products.find((product) => product.id === id); }
function escapeHtml(value) { return String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]); }
function showToast(message) {
  const toast = document.querySelector("#toast");
  toast.textContent = message;
  toast.classList.add("is-visible");
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2700);
}
function filteredProducts() {
  const query = document.querySelector("#search").value.trim().toLowerCase();
  const category = document.querySelector("#category-filter").value;
  const occasion = document.querySelector("#occasion-filter").value;
  const minPrice = Number(document.querySelector("#min-price-filter").value) || 0;
  const maxPrice = Number(document.querySelector("#max-price-filter").value) || Infinity;
  const size = document.querySelector("#size-filter").value;
  return state.products.filter((product) =>
    (!query || `${product.name} ${product.brand} ${product.color} ${product.occasion}`.toLowerCase().includes(query)) &&
    (!category || product.category === category) &&
    (!occasion || product.occasion === occasion) &&
    product.price >= minPrice &&
    product.price <= maxPrice &&
    (!size || product.sizes.includes(size))
  );
}
function renderProducts() {
  state.regularFitTimers.forEach((timer) => clearTimeout(timer));
  state.regularFitTimers.clear();
  const products = filteredProducts();
  productGrid.innerHTML = products.length ? products.map((product) => `
    <article class="product-card">
      <div class="product-image-wrap"><img class="product-image" src="${imageUrl(product)}" alt="${escapeHtml(product.name)}" loading="lazy" onerror="this.style.opacity='0'"><span class="product-tag">${escapeHtml(product.occasion.toUpperCase())}</span></div>
      <div class="product-actions"><button class="quick-add" data-add="${product.id}">${currentView === "lookbook" ? "ADD TO LOOK" : "FIND MY FIT"} &nbsp; +</button><button class="regular-fit-button" type="button" data-regular-fit="${escapeHtml(product.id)}">REGULAR</button><span class="regular-fit-result" data-regular-result="${escapeHtml(product.id)}" role="status" aria-live="polite"></span></div>
      <div class="product-meta"><span class="product-brand">${escapeHtml(product.brand.toUpperCase())}</span><p class="product-name">${escapeHtml(product.name)}</p><div class="product-bottom"><strong class="product-price">${money(product.price)}</strong><span class="product-colour">${escapeHtml(product.color)}</span></div></div>
    </article>`).join("") : `<p class="empty-note">No matches just yet. Try a different filter?</p>`;
}
function renderComplaintProducts() {
    const select = document.querySelector("#complaint-product");
    select.innerHTML = `<option value="">Choose a cloth</option>${state.products.map((product) => `<option value="${escapeHtml(product.id)}">${escapeHtml(product.name)} · ${escapeHtml(product.brand)}</option>`).join("")}`;
}
const newArrivalSets = [
  { name: "Easy layers, just landed", topId: "top-01", bottomId: "bottom-03", shippedAt: "2026-12-18" },
  { name: "The festive refresh", topId: "top-02", bottomId: "bottom-04", shippedAt: "2026-12-06" },
  { name: "After-hours in colour", topId: "top-03", bottomId: "bottom-02", shippedAt: "2026-11-27" },
];
function renderNewIn() {
  const grid = document.querySelector("#new-in-grid");
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const recentSets = newArrivalSets.flatMap((set) => {
    const shippedAt = Date.parse(`${set.shippedAt}T00:00:00Z`);
    const top = productById(set.topId);
    const bottom = productById(set.bottomId);
    if (!top || !bottom || !Number.isFinite(shippedAt) || shippedAt > now || now - shippedAt >= 30 * dayMs) return [];
    const daysAgo = Math.floor((now - shippedAt) / dayMs);
    const shippedLabel = daysAgo === 0 ? "SHIPPED TODAY" : `SHIPPED ${daysAgo} DAYS AGO`;
    return [`<a class="new-in-card" href="/lookbook?top=${encodeURIComponent(top.id)}&amp;bottom=${encodeURIComponent(bottom.id)}#builder">
      <div class="new-in-images"><img src="${imageUrl(top)}" alt="${escapeHtml(top.name)}" loading="lazy"><img src="${imageUrl(bottom)}" alt="${escapeHtml(bottom.name)}" loading="lazy"></div>
      <div class="new-in-details"><span class="new-in-shipped">${shippedLabel} · NEW IN</span><h3>${escapeHtml(set.name)}</h3><p>${escapeHtml(top.name)} + ${escapeHtml(bottom.name)}</p><div><strong>${money(top.price + bottom.price)}</strong><span>BUILD THIS PAIR →</span></div></div>
    </a>`];
  });
  grid.innerHTML = recentSets.length ? recentSets.join("") : `<p class="empty-note">No outfit pairs shipped in the last 30 days just yet.</p>`;
}
function renderLook() {
  const slots = document.querySelector("#look-slots");
  slots.querySelectorAll(".look-slot").forEach((slot) => {
    const product = state.look[slot.dataset.slot];
    slot.innerHTML = product
      ? `<span class="slot-number">${slot.dataset.slot === "Top" ? "01" : slot.dataset.slot === "Bottom" ? "02" : "03"}</span><span class="slot-placeholder"><img src="${imageUrl(product, 300)}" alt="${escapeHtml(product.name)}" onerror="this.style.opacity='0'"></span><strong>${escapeHtml(product.name)}</strong>`
      : `<span class="slot-number">${slot.dataset.slot === "Top" ? "01" : slot.dataset.slot === "Bottom" ? "02" : "03"}</span><span class="slot-placeholder">＋</span><strong>${slot.dataset.slot === "Footwear" ? "Pick footwear or an accessory" : `Pick a ${slot.dataset.slot.toLowerCase()}`}</strong>`;
  });
  const chosen = Object.values(state.look);
  document.querySelector("#outfit-total").textContent = money(chosen.reduce((total, product) => total + product.price, 0));
  const complete = ["Top", "Bottom", "Footwear"].every((slot) => state.look[slot]);
  document.querySelector("#save-outfit").disabled = !complete;
  document.querySelector("#share-outfit").disabled = !complete;
}
function lookSlotFor(product) {
  return product.category === "Accessory" ? "Footwear" : product.category;
}
function addProductToLook(product) {
  if (!state.pendingSlot || !product) return;
  state.look[state.pendingSlot] = product;
  document.querySelector("#builder-message").textContent = `${product.name} is in your look. Keep going!`;
  state.pendingSlot = null;
  renderLook();
  document.querySelector("#builder").scrollIntoView({ behavior: "smooth" });
}
function renderSaved() {
  const container = document.querySelector("#saved-grid");
  container.innerHTML = state.outfits.length ? state.outfits.map((outfit) => {
    const products = outfit.items.map(productById).filter(Boolean);
    return `<article class="saved-card"><div class="saved-card-images">${products.map((product) => `<img src="${imageUrl(product, 320)}" alt="${escapeHtml(product.name)}" loading="lazy" onerror="this.style.opacity='0'">`).join("")}</div><div class="saved-card-details"><strong>${escapeHtml(outfit.name)}</strong><span>♡ ${outfit.saves || 1} saved</span></div><div class="saved-card-actions"><button data-share="${outfit.id}">COPY SHARE LINK ↗</button><button data-load="${outfit.id}">WEAR THIS LOOK →</button></div></article>`;
  }).join("") : `<p class="empty-note">Your saved looks will live here. Go on, make one.</p>`;
}
function updateCartCount() {
  const count = state.cart.length;
  document.querySelector("#cart-count").textContent = count;
  document.querySelector("#drawer-count").textContent = count;
  document.querySelector("#undo-cart").disabled = !state.cartHistory.length;
  document.querySelector("#redo-cart").disabled = !state.cartRedoHistory.length;
}
function addProductToCart(product, size, fit) {
  if (!product.sizes.includes(size)) {
    const card = [...productGrid.querySelectorAll(".product-card")].find((item) => item.querySelector("[data-regular-fit]")?.dataset.regularFit === product.id);
    showSizeUnavailable(product, size, card);
    return false;
  }
  const item = { cartItemId: crypto.randomUUID(), productId: product.id, size, fit };
  const index = state.cart.length;
  state.cart.splice(index, 0, item);
  recordCartEvent({ type: "add", item, index });
  persistCart();
  const checkoutArea = document.querySelector("#checkout-area");
  delete checkoutArea.dataset.mode;
  checkoutArea.innerHTML = "";
  renderCart();
  return true;
}
function renderCart() {
  const container = document.querySelector("#cart-items");
  const checkout = document.querySelector("#checkout-area");
  const footer = document.querySelector("#cart-footer");
  const total = state.cart.reduce((sum, item) => sum + (productById(item.productId)?.price || 0), 0);
  document.querySelector("#cart-total").textContent = money(total);
  container.innerHTML = state.cart.length ? state.cart.map((item, index) => {
    const product = productById(item.productId);
    if (!product) return "";
    return `<article class="cart-row"><img src="${imageUrl(product, 180)}" alt="" onerror="this.style.opacity='0'"><div><strong>${escapeHtml(product.name)}</strong><small>Size ${escapeHtml(item.size)} · ${escapeHtml(item.fit || "Regular")} fit</small><button class="remove-item" data-remove="${index}">REMOVE</button></div><span class="cart-row-price">${money(product.price)}</span></article>`;
  }).join("") : `<p class="cart-empty">A little room for something you love.</p>`;
  footer.hidden = !state.cart.length || checkout.dataset.mode === "success";
  if (checkout.dataset.mode !== "form" && checkout.dataset.mode !== "success") checkout.innerHTML = "";
  updateCartCount();
}
async function renderInsights() {
  const container = document.querySelector("#insights-grid");
  if (!container) return;
  try {
    const insight = await api("/api/insights");
    const outfits = insight.popularOutfits.length ? insight.popularOutfits.map((outfit) => `<div class="insight-row"><strong>${escapeHtml(outfit.name)}</strong><span>♡ ${outfit.saves} ${outfit.saves === 1 ? "save" : "saves"}</span></div>`).join("") : `<p class="insight-empty">Saved looks show up here once the community gets styling.</p>`;
    const issues = insight.sizingIssues.length ? insight.sizingIssues.map((entry) => `<div class="insight-row"><strong>${escapeHtml(entry.reason)}</strong><span>${entry.count} ${entry.count === 1 ? "note" : "notes"}</span></div>`).join("") : `<p class="insight-empty">Fit notes from shoppers will help everyone find their size.</p>`;
    container.innerHTML = `<article class="insight-card"><h3>Looks being loved <span>♡</span></h3>${outfits}</article><article class="insight-card"><h3>Fit notes worth knowing <span>✳</span></h3>${issues}<p class="insight-empty">${insight.orders} ${insight.orders === 1 ? "order" : "orders"} placed · ${insight.feedbackCount} ${insight.feedbackCount === 1 ? "fit note" : "fit notes"}</p></article>`;
  } catch (error) {
    container.innerHTML = `<p class="empty-note">Store insights couldn't load. ${escapeHtml(error.message)}</p>`;
  }
}
function recommendFit(height, weight, preference, product) {
  const bmi = weight / ((height / 100) ** 2);
  const base = bmi < 18.5 ? 0 : bmi < 24.5 ? 1 : bmi < 29.5 ? 2 : 3;
  const heightAdjustment = height > 178 ? 1 : height < 155 ? -1 : 0;
  const fitAdjustment = preference === "Slim" ? -1 : preference === "Relaxed" ? 1 : 0;
  const feedbackAdjustment = product.sizeAdjustment === 1 || product.sizeAdjustment === -1 ? product.sizeAdjustment : 0;
  const target = Math.max(0, Math.min(3, base + heightAdjustment + fitAdjustment + feedbackAdjustment));
  const allSizes = ["S", "M", "L", "XL"];
  const size = allSizes[target];
  const confidence = Math.max(64, Math.min(95, 92 - Math.round(Math.abs(bmi - 22) * 1.5) - (preference === "Regular" ? 0 : 3)));
  return { size, confidence, available: product.sizes.includes(size) };
}
function openSizeProfile(pendingProductId = null) {
  state.pendingRegularProductId = pendingProductId;
  document.querySelector("#profile-height").value = localStorage.getItem("style-edit-height") || "";
  document.querySelector("#profile-weight").value = localStorage.getItem("style-edit-weight") || "";
  document.querySelector("#profile-preference").value = localStorage.getItem("style-edit-preference") || "Regular";
  document.querySelector("#size-profile-status").textContent = "";
  document.querySelector("#size-profile-dialog").showModal();
}
function showRegularRecommendation(product, card) {
  const height = Number(localStorage.getItem("style-edit-height"));
  const weight = Number(localStorage.getItem("style-edit-weight"));
  if (height < 120 || height > 220 || weight < 30 || weight > 200) {
    openSizeProfile(product.id);
    document.querySelector("#size-profile-status").textContent = "Save your height and weight to see your regular-fit size.";
    return;
  }
  const fit = recommendFit(height, weight, "Regular", product);
  const result = card?.querySelector(".regular-fit-result");
  if (!fit.available) {
    showSizeUnavailable(product, fit.size, card);
    return;
  }
  if (result) {
    const message = `Size ${fit.size} · ${fit.confidence}% confidence`;
    const existingTimer = state.regularFitTimers.get(product.id);
    if (existingTimer) clearTimeout(existingTimer);
    result.classList.remove("is-error");
    result.textContent = message;
    state.regularFitTimers.set(product.id, setTimeout(() => {
      if (result.textContent === message) result.textContent = "";
      state.regularFitTimers.delete(product.id);
    }, 1000));
  }
  if (!addProductToCart(product, fit.size, "Regular")) return;
  showToast(`Size ${fit.size} added to your bag.`);
}
function showSizeUnavailable(product, size, card) {
  const productCard = card || [...productGrid.querySelectorAll(".product-card")].find((item) => item.querySelector("[data-regular-fit]")?.dataset.regularFit === product.id);
  const result = productCard?.querySelector(".regular-fit-result");
  if (!result) {
    showToast(`Size ${size} is not available.`);
    return;
  }
  const existingTimer = state.regularFitTimers.get(product.id);
  if (existingTimer) clearTimeout(existingTimer);
  state.regularFitTimers.delete(product.id);
  result.classList.add("is-error");
  result.textContent = `Size ${size} is not available`;
}
function openFitAdvisor(product) {
  state.selectedProduct = product;
  state.fit = null;
  document.querySelector("#dialog-product").textContent = `${product.name} · sizes ${product.sizes.join(", ")}`;
  document.querySelector("#fit-result").classList.remove("is-visible");
  document.querySelector("#height-input").value = localStorage.getItem("style-edit-height") || "";
  document.querySelector("#weight-input").value = localStorage.getItem("style-edit-weight") || "";
  document.querySelector("#fit-preference").value = localStorage.getItem("style-edit-preference") || "Regular";
  document.querySelector("#fit-dialog").showModal();
}
document.querySelector("#calculate-fit").addEventListener("click", () => {
  const height = Number(document.querySelector("#height-input").value);
  const weight = Number(document.querySelector("#weight-input").value);
  const preference = document.querySelector("#fit-preference").value;
  if (height < 120 || height > 220 || weight < 30 || weight > 200) {
    showToast("Enter a height from 120–220 cm and weight from 30–200 kg.");
    return;
  }
  localStorage.setItem("style-edit-height", String(height));
  localStorage.setItem("style-edit-weight", String(weight));
  localStorage.setItem("style-edit-preference", preference);
  syncRegularPreference();
  state.fit = recommendFit(height, weight, preference, state.selectedProduct);
  const result = document.querySelector("#fit-result");
  const addAction = state.fit.available
    ? `<button class="button button-dark full-button" id="add-fitted-item">ADD SIZE ${state.fit.size} TO BAG <span>→</span></button>`
    : `<p class="fit-size-error">Size ${state.fit.size} is not available</p>`;
  result.innerHTML = `<div class="fit-result-head"><strong>Your starting size: ${state.fit.size}</strong><span>${state.fit.confidence}% fit confidence</span></div><div class="confidence-track"><span style="width:${state.fit.confidence}%"></span></div><p>${preference} fit · A helpful estimate, not a guarantee.</p>${addAction}`;
  result.classList.add("is-visible");
  if (!state.fit.available) {
    showSizeUnavailable(state.selectedProduct, state.fit.size);
    return;
  }
  document.querySelector("#add-fitted-item").addEventListener("click", () => {
    if (!addProductToCart(state.selectedProduct, state.fit.size, preference)) return;
    document.querySelector("#fit-dialog").close();
    document.querySelector("#cart-dialog").showModal();
    showToast("Good choice. Added to your bag.");
  });
});
document.querySelector("#open-size").addEventListener("click", () => openSizeProfile());
document.querySelector("#size-profile-dialog").addEventListener("close", () => {
  state.pendingRegularProductId = null;
});
document.querySelector("#size-profile-form").addEventListener("submit", (event) => {
  event.preventDefault();
  const height = Number(document.querySelector("#profile-height").value);
  const weight = Number(document.querySelector("#profile-weight").value);
  const preference = document.querySelector("#profile-preference").value;
  localStorage.setItem("style-edit-height", String(height));
  localStorage.setItem("style-edit-weight", String(weight));
  localStorage.setItem("style-edit-preference", preference);
  syncRegularPreference();
  const pendingProductId = state.pendingRegularProductId;
  state.pendingRegularProductId = null;
  document.querySelector("#size-profile-dialog").close();
  showToast("Your measurements are saved for size suggestions.");
  if (pendingProductId) {
    const product = productById(pendingProductId);
    const card = [...productGrid.querySelectorAll(".product-card")].find((item) => item.querySelector("[data-regular-fit]")?.dataset.regularFit === pendingProductId);
    if (product) showRegularRecommendation(product, card);
  }
});
document.querySelector("#product-grid").addEventListener("click", (event) => {
  const regularButton = event.target.closest("[data-regular-fit]");
  if (regularButton) {
    const product = productById(regularButton.dataset.regularFit);
    if (product) showRegularRecommendation(product, regularButton.closest(".product-card"));
    return;
  }
  const button = event.target.closest("[data-add]");
  if (button) {
    const product = productById(button.dataset.add);
    if (currentView === "lookbook" && state.pendingSlot) addProductToLook(product);
    else openFitAdvisor(product);
    return;
  }
});
document.querySelector("#look-slots").addEventListener("click", (event) => {
  const slot = event.target.closest(".look-slot")?.dataset.slot;
  if (!slot) return;
  document.querySelector("#category-filter").value = slot === "Footwear" ? "Footwear" : slot;
  document.querySelector("#catalog").scrollIntoView({ behavior: "smooth" });
  renderProducts();
  document.querySelector("#builder-message").textContent = slot === "Footwear"
    ? "Choose footwear or change the category to Accessory."
    : `Choose any ${slot.toLowerCase()} piece, then come back to your look.`;
  state.pendingSlot = slot;
});
document.querySelector("#product-grid").addEventListener("click", (event) => {
  const card = event.target.closest(".product-card");
  if (!card || event.target.closest("[data-add]") || !state.pendingSlot) return;
  const visibleProducts = filteredProducts();
  const product = visibleProducts[[...productGrid.querySelectorAll(".product-card")].indexOf(card)];
  addProductToLook(product);
});
const catalogSearch = document.querySelector("#search");
const headerSearch = document.querySelector("#header-search");
catalogSearch.addEventListener("input", () => {
  headerSearch.value = catalogSearch.value;
  renderProducts();
});
headerSearch.addEventListener("input", () => {
  catalogSearch.value = headerSearch.value;
  renderProducts();
});
document.querySelectorAll("#category-filter,#occasion-filter,#min-price-filter,#max-price-filter,#size-filter").forEach((control) => control.addEventListener("change", renderProducts));
document.querySelector("#save-outfit").addEventListener("click", async () => {
  try {
    const outfit = await api("/api/outfits", { method: "POST", body: JSON.stringify({ name: "My feel-good look", profileId: state.profileId, items: ["Top", "Bottom", "Footwear"].map((slot) => state.look[slot].id) }) });
    state.outfits = state.outfits.filter((saved) => saved.id !== outfit.id);
    state.outfits.unshift(outfit);
    renderSaved();
    await renderInsights();
    showToast("A look worth keeping. Saved!");
  } catch (error) { showToast(error.message); }
});
async function shareOutfit(outfit) {
  const shareUrl = `${location.origin}/lookbook?look=${encodeURIComponent(outfit.id)}#builder`;
  try {
    await navigator.clipboard.writeText(shareUrl);
    showToast("Share link copied. Send a little inspiration.");
  } catch {
    window.prompt("Copy this outfit link:", shareUrl);
  }
}
document.querySelector("#share-outfit").addEventListener("click", () => {
  const existing = state.outfits.find((outfit) => outfit.items.join() === ["Top", "Bottom", "Footwear"].map((slot) => state.look[slot]?.id).join());
  if (existing) return shareOutfit(existing);
  api("/api/outfits", { method: "POST", body: JSON.stringify({ name: "A look to share", profileId: state.profileId, items: ["Top", "Bottom", "Footwear"].map((slot) => state.look[slot].id) }) })
    .then(async (outfit) => { state.outfits = state.outfits.filter((saved) => saved.id !== outfit.id); state.outfits.unshift(outfit); renderSaved(); await renderInsights(); return shareOutfit(outfit); })
    .catch((error) => showToast(error.message));
});
document.querySelector("#saved-grid").addEventListener("click", async (event) => {
  const share = event.target.closest("[data-share]");
  const load = event.target.closest("[data-load]");
  if (share) {
    const outfit = state.outfits.find((item) => item.id === share.dataset.share);
    if (outfit) await shareOutfit(outfit);
  }
  if (load) {
    const outfit = state.outfits.find((item) => item.id === load.dataset.load);
    if (!outfit) return;
    outfit.items.map(productById).filter(Boolean).forEach((product) => { state.look[lookSlotFor(product)] = product; });
    renderLook();
    location.href = `/lookbook?look=${encodeURIComponent(outfit.id)}`;
  }
});
document.querySelector("#open-cart").addEventListener("click", () => { renderCart(); document.querySelector("#cart-dialog").showModal(); });
document.querySelector("#close-cart").addEventListener("click", () => document.querySelector("#cart-dialog").close());
document.querySelector("#undo-cart").addEventListener("click", () => {
  const event = state.cartHistory[state.cartHistory.length - 1];
  if (!event || !applyCartEvent(event, false)) return;
  state.cartHistory.pop();
  pushCartHistory(state.cartRedoHistory, event);
  persistCart();
  renderCart();
  showToast(event.type === "add" ? "The last item added was undone." : "The last item removal was undone.");
});
document.querySelector("#redo-cart").addEventListener("click", () => {
  const event = state.cartRedoHistory[state.cartRedoHistory.length - 1];
  if (!event || !applyCartEvent(event, true)) return;
  state.cartRedoHistory.pop();
  pushCartHistory(state.cartHistory, event);
  persistCart();
  renderCart();
  showToast(event.type === "add" ? "The item was added back to your bag." : "The last item removal was redone.");
});
document.querySelector("#cart-items").addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove]");
  if (!button) return;
  const index = Number(button.dataset.remove);
  if (!Number.isInteger(index) || index < 0 || index >= state.cart.length) return;
  const [item] = state.cart.splice(index, 1);
  recordCartEvent({ type: "remove", item, index });
  persistCart();
  renderCart();
});
document.querySelector("#checkout-button").addEventListener("click", () => {
  if (!state.cart.length) return;
  const area = document.querySelector("#checkout-area");
  area.dataset.mode = "form";
  area.innerHTML = `<form id="checkout-form"><label>YOUR NAME<input name="name" autocomplete="name" required placeholder="What should we call you?"></label><label>EMAIL ADDRESS<input name="email" type="email" autocomplete="email" required placeholder="you@example.com"></label><button class="button button-dark full-button">PLACE MY ORDER <span>→</span></button></form><p class="fit-disclaimer">Mock checkout — no payment will be taken.</p>`;
  document.querySelector("#cart-footer").hidden = true;
  area.querySelector("input").focus();
});
document.querySelector("#checkout-area").addEventListener("submit", async (event) => {
  if (event.target.id !== "checkout-form") return;
  event.preventDefault();
  const form = new FormData(event.target);
  const button = event.target.querySelector("button");
  button.disabled = true;
  try {
    const order = await api("/api/orders", { method: "POST", body: JSON.stringify({ items: state.cart, customer: { name: form.get("name"), email: form.get("email") } }) });
    const purchased = [...state.cart];
    state.cart = [];
    state.cartHistory = [];
    state.cartRedoHistory = [];
    persistCart();
    document.querySelector("#checkout-area").dataset.mode = "success";
    document.querySelector("#checkout-area").innerHTML = `<div class="checkout-success"><strong>Well, this is exciting.</strong>Order #${escapeHtml(order.id)} is placed. Your outfit journey starts now.</div><button class="button button-outline full-button" id="leave-feedback">TELL US HOW THE FIT FEELS</button>`;
    document.querySelector("#checkout-area").dataset.orderId = order.id;
    document.querySelector("#checkout-area").dataset.purchased = JSON.stringify(purchased);
    document.querySelector("#cart-items").innerHTML = "";
    document.querySelector("#cart-footer").hidden = true;
    await renderInsights();
    document.querySelector("#checkout-area").querySelector("#leave-feedback").addEventListener("click", () => {
      const first = purchased[0];
      const dialog = document.querySelector("#feedback-dialog");
      const productSelect = document.querySelector("#feedback-product");
      productSelect.innerHTML = purchased.map((item, index) => {
        const product = productById(item.productId);
        return `<option value="${index}" data-product-id="${escapeHtml(item.productId)}" data-size="${escapeHtml(item.size)}">${escapeHtml(product?.name || "Product")} · Size ${escapeHtml(item.size)}</option>`;
      }).join("");
      productSelect.value = "0";
      document.querySelector(".feedback-order").textContent = `Order #${order.id}`;
      dialog.dataset.orderId = order.id;
      dialog.dataset.productId = first.productId;
      dialog.dataset.size = first.size;
      dialog.showModal();
    });
  } catch (error) { showToast(error.message); button.disabled = false; }
});
document.querySelector("#feedback-product").addEventListener("change", (event) => {
  const option = event.target.selectedOptions[0];
  if (!option) return;
  const dialog = document.querySelector("#feedback-dialog");
  dialog.dataset.productId = option.dataset.productId;
  dialog.dataset.size = option.dataset.size;
});
document.querySelector("#feedback-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const dialog = document.querySelector("#feedback-dialog");
  try {
    const feedback = await api("/api/feedback", { method: "POST", body: JSON.stringify({ orderId: dialog.dataset.orderId, productId: dialog.dataset.productId, size: dialog.dataset.size, reason: document.querySelector("#feedback-reason").value }) });
    state.products = state.products.map((product) => product.id === feedback.productId
      ? { ...product, sizeAdjustment: feedback.sizeAdjustment }
      : product);
    const adjustmentMessage = feedback.sizeAdjustment > 0
      ? " We’ll recommend one size larger for this item."
      : feedback.sizeAdjustment < 0
        ? " We’ll recommend one size smaller for this item."
        : "";
    document.querySelector("#feedback-message").textContent = `Thank you. Your feedback helps improve this item’s fit guidance.${adjustmentMessage}`;
    await renderInsights();
    setTimeout(() => dialog.close(), 1100);
  } catch (error) { document.querySelector("#feedback-message").textContent = error.message; }
});
document.querySelector("#open-complaint").addEventListener("click", () => {
  const form = document.querySelector("#complaint-form");
  form.reset();
  document.querySelector("#complaint-message").textContent = "";
  document.querySelector("#complaint-dialog").showModal();
});
document.querySelector("#complaint-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const complaint = await api("/api/complaints", {
      method: "POST",
      body: JSON.stringify({
        productId: document.querySelector("#complaint-product").value,
        sizeIssue: document.querySelector("#complaint-size-issue").value,
        comment: document.querySelector("#complaint-text").value,
      }),
    });
    state.products = state.products.map((product) => product.id === complaint.productId
      ? { ...product, sizeAdjustment: complaint.sizeAdjustment }
      : product);
    const adjustmentMessage = complaint.sizeAdjustment > 0
      ? " We’ll recommend one size larger for this item."
      : complaint.sizeAdjustment < 0
        ? " We’ll recommend one size smaller for this item."
        : "";
    document.querySelector("#complaint-message").textContent = `Your complaint was submitted.${adjustmentMessage}`;
    setTimeout(() => {
      document.querySelector("#complaint-dialog").close();
      form.reset();
      button.disabled = false;
    }, 1400);
  } catch (error) {
    document.querySelector("#complaint-message").textContent = error.message;
    button.disabled = false;
  }
});
async function start() {
  try {
    state.products = await api("/api/products");
    renderComplaintProducts();
    state.outfits = await api(`/api/outfits?profileId=${encodeURIComponent(state.profileId)}`);
    renderProducts();
    renderNewIn();
    renderLook();
    renderSaved();
    renderCart();
    await renderInsights();
    const params = new URLSearchParams(location.search);
    const sharedId = params.get("look");
    if (sharedId) {
      const sharedOutfit = await api(`/api/outfits/${encodeURIComponent(sharedId)}`);
      state.look = {};
      sharedOutfit.items.map(productById).filter(Boolean).forEach((product) => { state.look[lookSlotFor(product)] = product; });
      renderLook();
      document.querySelector("#builder-message").textContent = `A little inspiration: ${sharedOutfit.name}`;
    } else if (params.has("top") || params.has("bottom")) {
      const top = productById(params.get("top"));
      const bottom = productById(params.get("bottom"));
      if (top?.category === "Top") state.look.Top = top;
      if (bottom?.category === "Bottom") state.look.Bottom = bottom;
      renderLook();
      document.querySelector("#builder-message").textContent = "We added this popular pair. Pick a finishing touch to complete it.";
    }
    if (currentView === "lookbook") {
      if ((params.has("look") || params.has("top") || params.has("bottom")) && location.hash !== "#builder") {
        history.replaceState(null, "", `${location.pathname}${location.search}#builder`);
      }
      document.querySelector("#builder").scrollIntoView({ behavior: "instant", block: "start" });
    }
  } catch (error) {
    productGrid.innerHTML = `<p class="empty-note">The shop couldn't load. ${escapeHtml(error.message)} Refresh to try again.</p>`;
  }
}
start();
