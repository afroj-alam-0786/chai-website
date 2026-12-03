// Deployed Google Apps Script Web App URL
const PREVIOUS_SHEET_API_URL =
  "https://script.google.com/macros/s/AKfycbwi3nBoPAuNMvcJciZUIPyxnh0m312gMFZtmMTvN9gdM5UA44UpHWWK5iUC_MOZpvq3/exec";
const DEFAULT_SHEET_API_URL =
  process.env.REACT_APP_SHEET_API_URL ||
  "https://script.google.com/macros/s/AKfycbyu-5J29qz8fyaGK8DuJshs3svv9w8p7DJc_wDAPmGbOwgIWAz-sUtRe36yVL4nE9yk/exec";

const ADMIN_TOKEN_KEY = "chai_owner_token";
const SHEET_URL_STORAGE_KEY = "chai_sheet_api_url";

export function isValidAppsScriptExecUrl(url) {
  const trimmed = (url || "").trim();
  return /^https:\/\/script\.google\.com\/(a\/macros\/[^/]+\/|macros\/)s\/[^/]+\/exec(\?.*)?$/i.test(
    trimmed
  );
}

export function getSheetApiUrl() {
  const saved = (localStorage.getItem(SHEET_URL_STORAGE_KEY) || "").trim();
  if (saved && saved !== PREVIOUS_SHEET_API_URL && isValidAppsScriptExecUrl(saved)) {
    return saved;
  }
  if (saved) {
    localStorage.removeItem(SHEET_URL_STORAGE_KEY);
  }
  return DEFAULT_SHEET_API_URL.trim();
}

export function setSheetApiUrl(url) {
  const trimmed = (url || "").trim();
  if (!trimmed) {
    localStorage.removeItem(SHEET_URL_STORAGE_KEY);
    return;
  }
  if (!isValidAppsScriptExecUrl(trimmed)) {
    throw makeApiError(
      "Invalid URL. Paste the deployed Web App URL ending in /exec (not the /edit editor URL).",
      400
    );
  }
  localStorage.setItem(SHEET_URL_STORAGE_KEY, trimmed);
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
      "Google Sheet Web App URL is not set. Open Owner (/admin) to paste your Apps Script /exec URL.",
      400
    );
  }
  if (!isValidAppsScriptExecUrl(url)) {
    throw makeApiError(
      "Saved Google Sheet URL is invalid (looks like an /edit URL). Open Owner (/admin) and paste the deployed Web App URL ending with /exec.",
      400
    );
  }
  return url;
}

async function parseJsonOrThrow(res) {
  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    throw makeApiError(
      "Google Apps Script returned HTML instead of JSON. Check that 'Who has access' is set to 'Anyone' and re-deploy.",
      502
    );
  }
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

  let res;
  try {
    res = await fetch(url.toString());
  } catch {
    throw makeApiError(
      "Could not reach Google Apps Script. Make sure the deployment URL ends with /exec and 'Who has access' is set to 'Anyone'.",
      0
    );
  }

  const data = await parseJsonOrThrow(res);
  if (data && data.error) {
    throw makeApiError(data.error, data.status || 400);
  }
  return data;
}

async function sheetPost(action, payload = {}) {
  const baseUrl = requireSheetUrl();
  let res;
  try {
    // text/plain avoids CORS preflight on Google Apps Script Web Apps
    res = await fetch(baseUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action, ...payload })
    });
  } catch {
    throw makeApiError(
      "Could not reach Google Apps Script. Make sure the deployment URL ends with /exec, 'Who has access' is set to 'Anyone', and Code.gs is linked to your Google Sheet.",
      0
    );
  }

  const data = await parseJsonOrThrow(res);
  if (data && data.error) {
    throw makeApiError(data.error, data.status || 400);
  }
  return data;
}

export async function testSheetConnection() {
  return sheetGet("ping");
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
