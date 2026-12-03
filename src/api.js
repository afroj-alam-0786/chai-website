export const API_BASE_URL =
  process.env.REACT_APP_API_URL || "http://127.0.0.1:5000";

const ADMIN_TOKEN_KEY = "chai_owner_token";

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
  if (imagePath.startsWith("http://") || imagePath.startsWith("https://")) {
    return imagePath;
  }
  const normalized = imagePath.startsWith("/") ? imagePath : `/${imagePath}`;
  return `${process.env.PUBLIC_URL}${normalized}`;
}

export function getImageUrl(imagePath) {
  if (!imagePath) return getStaticImageUrl("/images/normal.png");
  if (imagePath.startsWith("http://") || imagePath.startsWith("https://")) {
    return imagePath;
  }
  const normalized = imagePath.startsWith("/") ? imagePath : `/${imagePath}`;
  return `${API_BASE_URL}${normalized}`;
}
