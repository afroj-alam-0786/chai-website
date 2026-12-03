export const API_BASE_URL =
  process.env.REACT_APP_API_URL || "http://127.0.0.1:5000";

// Paste your deployed Google Apps Script Web App URL here (or set REACT_APP_SHEET_API_URL in GitHub Variables)
const DEFAULT_SHEET_API_URL =
  process.env.REACT_APP_SHEET_API_URL || "";

const ADMIN_TOKEN_KEY = "chai_owner_token";
const SHEET_URL_STORAGE_KEY = "chai_sheet_api_url";

export function getSheetApiUrl() {
  const saved = localStorage.getItem(SHEET_URL_STORAGE_KEY);
  return (saved || DEFAULT_SHEET_API_URL || "").trim();
}

export function setSheetApiUrl(url) {
  const trimmed = (url || "").trim();
  if (trimmed) {
    localStorage.setItem(SHEET_URL_STORAGE_KEY, trimmed);
  } else {
    localStorage.removeItem(SHEET_URL_STORAGE_KEY);
  }
}

export function isGoogleSheetMode() {
  return Boolean(getSheetApiUrl());
}

export function getAdminToken() {
  return sessionStorage.getItem(ADMIN_TOKEN_KEY) || "";
}

export function setAdminToken(token) {
  if (token) {
    sessionStorage.setItem(ADMIN_TOKEN_KEY, token);
  } else {
    sessionStorage.removeItem(ADMIN_TOKEN_KEY);
  }
}

export function getStaticImageUrl(imagePath) {
  if (!imagePath) return `${process.env.PUBLIC_URL}/images/normal.png`;
  if (
    imagePath.startsWith("http://") ||
    imagePath.startsWith("https://") ||
    imagePath.startsWith("data:")
  ) {
    return imagePath;
  }
  const normalized = imagePath.startsWith("/") ? imagePath : `/${imagePath}`;
  return `${process.env.PUBLIC_URL}${normalized}`;
}

export function getImageUrl(imagePath) {
  if (!imagePath) return getStaticImageUrl("/images/normal.png");
  if (
    imagePath.startsWith("http://") ||
    imagePath.startsWith("https://") ||
    imagePath.startsWith("data:")
  ) {
    return imagePath;
  }
  if (isGoogleSheetMode()) {
    return getStaticImageUrl(imagePath);
  }
  const normalized = imagePath.startsWith("/") ? imagePath : `/${imagePath}`;
  return `${API_BASE_URL}${normalized}`;
}

function makeApiError(message, status = 500) {
  const err = new Error(message || "Request failed");
  err.status = status;
  return err;
}

async function sheetGet(action, params = {}) {
  const baseUrl = getSheetApiUrl();
  const url = new URL(baseUrl);
  url.searchParams.set("action", action);
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") {
      url.searchParams.set(k, String(v));
    }
  });

  const res = await fetch(url.toString());
  const data = await res.json();
  if (data && data.error) {
    throw makeApiError(data.error, data.status || 400);
  }
  return data;
}

async function sheetPost(action, payload = {}) {
  const baseUrl = getSheetApiUrl();
  // Use text/plain to avoid CORS preflight with Google Apps Script
  const res = await fetch(baseUrl, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action, ...payload })
  });
  const data = await res.json();
  if (data && data.error) {
    throw makeApiError(data.error, data.status || 400);
  }
  return data;
}

async function restFetch(path, options = {}) {
  const res = await fetch(`${API_BASE_URL}${path}`, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw makeApiError(data.message || "Request failed", res.status);
  }
  return data;
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.readAsDataURL(file);
  });
}

/* ================= AUTH ================= */

export async function verifyAdmin(token) {
  if (isGoogleSheetMode()) {
    return sheetGet("verifyAdmin", { token });
  }
  return restFetch("/api/admin/verify", {
    headers: { Authorization: `Bearer ${token}` }
  });
}

export async function loginAdmin(username, password) {
  if (isGoogleSheetMode()) {
    return sheetPost("login", { username, password });
  }
  return restFetch("/api/admin/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password })
  });
}

/* ================= PRODUCTS ================= */

export async function fetchActiveProducts() {
  if (isGoogleSheetMode()) {
    const data = await sheetGet("getProducts");
    return data.products || [];
  }
  return restFetch("/api/products");
}

export async function fetchAllProducts(token) {
  if (isGoogleSheetMode()) {
    const data = await sheetGet("getAllProducts", { token });
    return data.products || [];
  }
  return restFetch("/api/products?all=true", {
    headers: { Authorization: `Bearer ${token}` }
  });
}

export async function createProduct({
  token,
  id,
  name,
  price,
  status,
  description,
  imageFile,
  imageUrl
}) {
  if (isGoogleSheetMode()) {
    let imageBase64 = "";
    let imageName = "";
    let imageMimeType = "";
    if (imageFile) {
      imageBase64 = await fileToBase64(imageFile);
      imageName = imageFile.name;
      imageMimeType = imageFile.type;
    }
    return sheetPost("createProduct", {
      token,
      id,
      name,
      price,
      status,
      description,
      imageUrl,
      imageBase64,
      imageName,
      imageMimeType
    });
  }

  const formData = new FormData();
  if (id && id.trim()) formData.append("id", id.trim());
  formData.append("name", name);
  formData.append("price", price);
  formData.append("status", status);
  formData.append("description", description || "");
  if (imageFile) formData.append("image", imageFile);

  return restFetch("/api/products", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: formData
  });
}

export async function updateProduct(token, id, updates) {
  if (isGoogleSheetMode()) {
    return sheetPost("updateProduct", { token, id, ...updates });
  }
  return restFetch(`/api/products/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify(updates)
  });
}

export async function deleteProduct(token, id) {
  if (isGoogleSheetMode()) {
    return sheetPost("deleteProduct", { token, id });
  }
  return restFetch(`/api/products/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` }
  });
}

/* ================= ORDERS ================= */

export async function fetchActiveOrders() {
  if (isGoogleSheetMode()) {
    const data = await sheetGet("getActiveOrders");
    return data.orders || [];
  }
  return restFetch("/api/orders/active");
}

export async function fetchAllOrders(token) {
  if (isGoogleSheetMode()) {
    const data = await sheetGet("getOrders", { token });
    return data.orders || [];
  }
  return restFetch("/api/orders", {
    headers: { Authorization: `Bearer ${token}` }
  });
}

export async function createOrder(orderPayload) {
  if (isGoogleSheetMode()) {
    return sheetPost("createOrder", orderPayload);
  }
  return restFetch("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(orderPayload)
  });
}

export async function updateOrderStatus(token, id, status) {
  if (isGoogleSheetMode()) {
    return sheetPost("updateOrderStatus", { token, id, status });
  }
  return restFetch(`/api/orders/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`
    },
    body: JSON.stringify({ status })
  });
}

/* ================= CONTACT ================= */

export async function submitContact(contactPayload) {
  if (isGoogleSheetMode()) {
    return sheetPost("createContact", contactPayload);
  }
  return restFetch("/api/contact", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(contactPayload)
  });
}
