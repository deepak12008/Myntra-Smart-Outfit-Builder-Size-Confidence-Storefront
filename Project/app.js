const profileId = localStorage.getItem("style-edit-profile") || crypto.randomUUID();
localStorage.setItem("style-edit-profile", profileId);
const state = { profileId, products: [], outfits: [], look: {}, cart: readCart(), selectedProduct: null, fit: null, toastTimer: null };
const productGrid = document.querySelector("#product-grid");
const api = async (path, options = {}) => {
  const response = await fetch(path, { headers: { "Content-Type": "application/json" }, ...options });
  const result = response.status === 204 ? null : await response.json();
  if (!response.ok) throw new Error(result?.error || "Something went wrong. Please try again.");
  return result;
};
function readCart() { try { return JSON.parse(localStorage.getItem("style-edit-cart") || "[]"); } catch { return []; } }
function persistCart() { localStorage.setItem("style-edit-cart", JSON.stringify(state.cart)); updateCartCount(); }
function money(amount) { return `₹${Number(amount).toLocaleString("en-IN")}`; }
function imageUrl(product, width = 680) { return `https://images.unsplash.com/${product.image}?auto=format&fit=crop&w=${width}&q=80`; }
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
  const budget = Number(document.querySelector("#budget-filter").value) || Infinity;
  const size = document.querySelector("#size-filter").value;
  return state.products.filter((product) =>
    (!query || `${product.name} ${product.brand} ${product.color} ${product.occasion}`.toLowerCase().includes(query)) &&
    (!category || product.category === category) &&
    (!occasion || product.occasion === occasion) &&
    product.price < budget &&
    (!size || product.sizes.includes(size))
  );
}
function renderProducts() {
  const products = filteredProducts();
  document.querySelector("#result-count").textContent = `${products.length} lovely ${products.length === 1 ? "find" : "finds"}`;
  productGrid.innerHTML = products.length ? products.map((product) => `
    <article class="product-card">
      <div class="product-image-wrap"><img class="product-image" src="${imageUrl(product)}" alt="${escapeHtml(product.name)}" loading="lazy" onerror="this.style.opacity='0'"><span class="product-tag">${escapeHtml(product.occasion.toUpperCase())}</span><button class="quick-add" data-add="${product.id}">FIND MY FIT &nbsp; +</button></div>
      <div class="product-meta"><span class="product-brand">${escapeHtml(product.brand.toUpperCase())}</span><p class="product-name">${escapeHtml(product.name)}</p><div class="product-bottom"><strong class="product-price">${money(product.price)}</strong><span class="product-colour">${escapeHtml(product.color)}</span></div><span class="product-fit">Sizes ${product.sizes.join(" · ")}</span></div>
    </article>`).join("") : `<p class="empty-note">No matches just yet. Try a different filter?</p>`;
}
function renderLook() {
  const slots = document.querySelector("#look-slots");
  slots.querySelectorAll(".look-slot").forEach((slot) => {
    const product = state.look[slot.dataset.slot];
    slot.innerHTML = product
      ? `<span class="slot-number">${slot.dataset.slot === "Top" ? "01" : slot.dataset.slot === "Bottom" ? "02" : "03"}</span><span class="slot-placeholder"><img src="${imageUrl(product, 300)}" alt="${escapeHtml(product.name)}" onerror="this.style.opacity='0'"></span><strong>${escapeHtml(product.name)}</strong>`
      : `<span class="slot-number">${slot.dataset.slot === "Top" ? "01" : slot.dataset.slot === "Bottom" ? "02" : "03"}</span><span class="slot-placeholder">＋</span><strong>${slot.dataset.slot === "Footwear" ? "Pick the finishing touch" : `Pick a ${slot.dataset.slot.toLowerCase()}`}</strong>`;
  });
  const chosen = Object.values(state.look);
  document.querySelector("#outfit-total").textContent = money(chosen.reduce((total, product) => total + product.price, 0));
  const complete = ["Top", "Bottom", "Footwear"].every((slot) => state.look[slot]);
  document.querySelector("#save-outfit").disabled = !complete;
  document.querySelector("#share-outfit").disabled = !complete;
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
  const target = Math.max(0, Math.min(3, base + heightAdjustment + fitAdjustment));
  const allSizes = ["S", "M", "L", "XL"];
  const recommended = allSizes[target];
  const available = product.sizes;
  const size = available.includes(recommended) ? recommended : [...available].sort((a, b) => Math.abs(allSizes.indexOf(a) - target) - Math.abs(allSizes.indexOf(b) - target))[0];
  const distance = Math.abs(allSizes.indexOf(size) - target);
  const confidence = Math.max(64, Math.min(95, 92 - Math.round(Math.abs(bmi - 22) * 1.5) - distance * 14 - (preference === "Regular" ? 0 : 3)));
  return { size, confidence, adjusted: size !== recommended };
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
  state.fit = recommendFit(height, weight, preference, state.selectedProduct);
  const result = document.querySelector("#fit-result");
  result.innerHTML = `<div class="fit-result-head"><strong>Your starting size: ${state.fit.size}</strong><span>${state.fit.confidence}% fit confidence</span></div><div class="confidence-track"><span style="width:${state.fit.confidence}%"></span></div><p>${state.fit.adjusted ? "We suggested the closest available size for this piece. " : ""}${preference} fit · A helpful estimate, not a guarantee.</p><button class="button button-dark full-button" id="add-fitted-item">ADD SIZE ${state.fit.size} TO BAG <span>→</span></button>`;
  result.classList.add("is-visible");
  document.querySelector("#add-fitted-item").addEventListener("click", () => {
    state.cart.push({ productId: state.selectedProduct.id, size: state.fit.size, fit: preference });
    persistCart();
    const checkoutArea = document.querySelector("#checkout-area");
    delete checkoutArea.dataset.mode;
    checkoutArea.innerHTML = "";
    renderCart();
    document.querySelector("#fit-dialog").close();
    document.querySelector("#cart-dialog").showModal();
    showToast("Good choice. Added to your bag.");
  });
});
document.querySelector("#product-grid").addEventListener("click", (event) => {
  const button = event.target.closest("[data-add]");
  if (button) openFitAdvisor(productById(button.dataset.add));
});
document.querySelector("#look-slots").addEventListener("click", (event) => {
  const slot = event.target.closest(".look-slot")?.dataset.slot;
  if (!slot) return;
  document.querySelector("#category-filter").value = slot === "Footwear" ? "Footwear" : slot;
  document.querySelector("#catalog").scrollIntoView({ behavior: "smooth" });
  renderProducts();
  document.querySelector("#builder-message").textContent = `Choose any ${slot.toLowerCase()} piece, then come back to your look.`;
  state.pendingSlot = slot;
});
document.querySelector("#product-grid").addEventListener("click", (event) => {
  const card = event.target.closest(".product-card");
  if (!card || event.target.closest("[data-add]") || !state.pendingSlot) return;
  const visibleProducts = filteredProducts();
  const product = visibleProducts[[...productGrid.querySelectorAll(".product-card")].indexOf(card)];
  if (!product) return;
  state.look[state.pendingSlot] = product;
  document.querySelector("#builder-message").textContent = `${product.name} is in your look. Keep going!`;
  state.pendingSlot = null;
  renderLook();
  document.querySelector("#builder").scrollIntoView({ behavior: "smooth" });
});
document.querySelectorAll("#search,#category-filter,#occasion-filter,#budget-filter,#size-filter").forEach((control) => control.addEventListener(control.tagName === "INPUT" ? "input" : "change", renderProducts));
document.querySelector("#search-focus").addEventListener("click", () => { document.querySelector("#catalog").scrollIntoView({ behavior: "smooth" }); document.querySelector("#search").focus({ preventScroll: true }); });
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
  const shareUrl = `${location.origin}/?look=${encodeURIComponent(outfit.id)}#saved`;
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
    outfit.items.map(productById).filter(Boolean).forEach((product) => { state.look[product.category] = product; });
    renderLook();
    document.querySelector("#builder").scrollIntoView({ behavior: "smooth" });
  }
});
document.querySelector("#open-cart").addEventListener("click", () => { renderCart(); document.querySelector("#cart-dialog").showModal(); });
document.querySelector("#close-cart").addEventListener("click", () => document.querySelector("#cart-dialog").close());
document.querySelector("#cart-items").addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove]");
  if (!button) return;
  state.cart.splice(Number(button.dataset.remove), 1);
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
      document.querySelector(".feedback-order").textContent = `Order #${order.id} · Size ${first.size}`;
      document.querySelector("#feedback-dialog").dataset.orderId = order.id;
      document.querySelector("#feedback-dialog").dataset.productId = first.productId;
      document.querySelector("#feedback-dialog").dataset.size = first.size;
      document.querySelector("#feedback-dialog").showModal();
    });
  } catch (error) { showToast(error.message); button.disabled = false; }
});
document.querySelector("#feedback-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const dialog = document.querySelector("#feedback-dialog");
  try {
    await api("/api/feedback", { method: "POST", body: JSON.stringify({ orderId: dialog.dataset.orderId, productId: dialog.dataset.productId, size: dialog.dataset.size, reason: document.querySelector("#feedback-reason").value }) });
    document.querySelector("#feedback-message").textContent = "Thank you. Your fit note helps the next person find their feel-good fit.";
    await renderInsights();
    setTimeout(() => dialog.close(), 1100);
  } catch (error) { document.querySelector("#feedback-message").textContent = error.message; }
});
async function start() {
  try {
    state.products = await api("/api/products");
    state.outfits = await api(`/api/outfits?profileId=${encodeURIComponent(state.profileId)}`);
    renderProducts();
    renderLook();
    renderSaved();
    renderCart();
    await renderInsights();
    const sharedId = new URLSearchParams(location.search).get("look");
    if (sharedId) {
      const sharedOutfit = await api(`/api/outfits/${encodeURIComponent(sharedId)}`);
      state.look = {};
      sharedOutfit.items.map(productById).filter(Boolean).forEach((product) => { state.look[product.category] = product; });
      renderLook();
      document.querySelector("#builder-message").textContent = `A little inspiration: ${sharedOutfit.name}`;
      document.querySelector("#builder").scrollIntoView();
    }
  } catch (error) {
    productGrid.innerHTML = `<p class="empty-note">The shop couldn't load. ${escapeHtml(error.message)} Refresh to try again.</p>`;
  }
}
start();
