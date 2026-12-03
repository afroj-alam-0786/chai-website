// Paste your deployed Google Apps Script Web App URL here
// (or set REACT_APP_SHEET_API_URL in GitHub Actions Variables)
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

export function isGoogleSheetConfigured() {
  return Boolean(getSheetApiUrl());
}

export function isGoogleSheetMode() {
  return isGoogleSheetConfigured();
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
  return getStaticImageUrl(imagePath);
}

function makeApiError(message, status = 500) {
  const err = new Error(message || "Request failed");
  err.status = status;
  return err;
}

function requireSheetUrl() {
  const url = getSheetApiUrl();
  if (!url) {
    throw makeApiError(
      "Google Sheet Web App URL is not set. Open Owner (/admin) to paste your Apps Script URL.",
      400
    );
  }
  return url;
}

async function sheetGet(action, params = {}) {
  const baseUrl = requireSheetUrl();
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
  const baseUrl = requireSheetUrl();
  // text/plain avoids CORS preflight on Google Apps Script Web Apps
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

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read image file"));
    reader.readAsDataURL(file);
  });
}

async function prepareImagePayload(imageFile, imageUrl) {
  if (imageFile) {
    return {
      imageBase64: await fileToBase64(imageFile),
      imageName: imageFile.name,
      imageMimeType: imageFile.type,
      imageUrl: imageUrl || ""
    };
  }
  return {
    imageBase64: "",
    imageName: "",
    imageMimeType: "",
    imageUrl: imageUrl || ""
  };
}

/* ================= AUTH ================= */

export async function verifyAdmin(token) {
  return sheetGet("verifyAdmin", { token });
}

export async function loginAdmin(username, password) {
  return sheetPost("login", { username, password });
}

/* ================= PRODUCTS ================= */

export async function fetchActiveProducts() {
  const data = await sheetGet("getProducts");
  return data.products || [];
}

export async function fetchAllProducts(token) {
  const data = await sheetGet("getAllProducts", { token });
  return data.products || [];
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
  const imagePayload = await prepareImagePayload(imageFile, imageUrl);
  return sheetPost("createProduct", {
    token,
    id,
    name,
    price,
    status,
    description,
    ...imagePayload
  });
}

export async function updateProduct(token, id, updates) {
  const { imageFile, imageUrl, ...rest } = updates || {};
  const imagePayload = await prepareImagePayload(imageFile, imageUrl);
  return sheetPost("updateProduct", {
    token,
    id,
    ...rest,
    ...imagePayload
  });
}

export async function deleteProduct(token, id) {
  return sheetPost("deleteProduct", { token, id });
}

/* ================= ORDERS ================= */

export async function fetchActiveOrders() {
  const data = await sheetGet("getActiveOrders");
  return data.orders || [];
}

export async function fetchAllOrders(token) {
  const data = await sheetGet("getOrders", { token });
  return data.orders || [];
}

export async function createOrder(orderPayload) {
  return sheetPost("createOrder", orderPayload);
}

export async function updateOrderStatus(token, id, status) {
  return sheetPost("updateOrderStatus", { token, id, status });
}

/* ================= CONTACT ================= */

export async function submitContact(contactPayload) {
  return sheetPost("createContact", contactPayload);
}
