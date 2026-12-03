/**
 * Desi Chai Piyakkad — Google Sheets Backend (Google Apps Script)
 *
 * Stores ALL data in Google Sheets (Products, Orders, Messages) — no JSON files!
 *
 * Setup:
 * 1. Open your Google Sheet -> Extensions -> Apps Script.
 * 2. Paste this entire file into Code.gs and save.
 * 3. Deploy -> New deployment -> Type: Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. Copy the Web App URL (https://script.google.com/macros/s/.../exec)
 *    and set it as REACT_APP_SHEET_API_URL in GitHub Actions Variables
 *    (or paste it on the Owner Login page).
 */

const ADMIN_USERNAME = "admin@gmail.com";
const ADMIN_PASSWORD = "afroj@9918#";
// Fallback Sheet ID if Apps Script was created standalone instead of via Extensions -> Apps Script
const FALLBACK_SPREADSHEET_ID = "1i4atMkFmMRCD74YRhYf2EBhsO_N8PGopdDjGABJqc94";

const PRODUCTS_SHEET = "Products";
const ORDERS_SHEET = "Orders";
const MESSAGES_SHEET = "Messages";
const DRIVE_FOLDER_NAME = "DesiChaiImages";

const DEFAULT_PRODUCTS = [
  {
    id: "1",
    name: "Normal Chai",
    price: 10,
    image: "/images/normal.png",
    status: "active",
    description: "Classic everyday hot milk tea brewed fresh."
  },
  {
    id: "2",
    name: "Masala Chai",
    price: 15,
    image: "/images/masala.png",
    status: "active",
    description: "Aromatic Indian spices simmered with rich tea leaves."
  },
  {
    id: "3",
    name: "Adrak Chai",
    price: 15,
    image: "/images/adrak.png",
    status: "active",
    description: "Freshly crushed ginger tea for a bold, warming kick."
  },
  {
    id: "4",
    name: "Kulhad Chai",
    price: 20,
    image: "/images/kulhad.png",
    status: "active",
    description: "Served piping hot in an earthy clay kulhad cup."
  },
  {
    id: "5",
    name: "Special Doodh Chai",
    price: 25,
    image: "/images/special.png",
    status: "active",
    description: "Rich, creamy full-milk kadak chai."
  }
];

function jsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function getSecret() {
  const props = PropertiesService.getScriptProperties();
  let secret = props.getProperty("TOKEN_SECRET");
  if (!secret) {
    secret = Utilities.getUuid();
    props.setProperty("TOKEN_SECRET", secret);
  }
  return secret;
}

function createToken(username) {
  const payloadObj = {
    username: username,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7
  };
  const payload = Utilities.base64EncodeWebSafe(JSON.stringify(payloadObj));
  const sigBytes = Utilities.computeHmacSha256Signature(payload, getSecret());
  const sig = Utilities.base64EncodeWebSafe(sigBytes);
  return payload + "." + sig;
}

function verifyToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const payload = parts[0];
  const sig = parts[1];
  const expectedSig = Utilities.base64EncodeWebSafe(
    Utilities.computeHmacSha256Signature(payload, getSecret())
  );
  if (sig !== expectedSig) return null;
  try {
    const decoded = JSON.parse(
      Utilities.newBlob(Utilities.base64DecodeWebSafe(payload)).getDataAsString()
    );
    if (!decoded.exp || decoded.exp < Date.now()) return null;
    return decoded;
  } catch (err) {
    return null;
  }
}

function getSpreadsheet() {
  let ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss && FALLBACK_SPREADSHEET_ID) {
    ss = SpreadsheetApp.openById(FALLBACK_SPREADSHEET_ID);
  }
  if (!ss) {
    throw new Error(
      "No Google Sheet linked. Open Extensions -> Apps Script from your Google Sheet or set FALLBACK_SPREADSHEET_ID."
    );
  }
  return ss;
}

function getOrCreateSheet(name, headers) {
  const ss = getSpreadsheet();
  let sheet = ss.getSheetByName(name);
  if (!sheet) {
    sheet = ss.insertSheet(name);
    sheet.appendRow(headers);
  } else if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
  }
  return sheet;
}

function ensureProductsSeeded() {
  const sheet = getOrCreateSheet(PRODUCTS_SHEET, [
    "id",
    "name",
    "price",
    "image",
    "status",
    "description",
    "updatedAt"
  ]);

  if (sheet.getLastRow() <= 1) {
    const now = new Date().toISOString();
    DEFAULT_PRODUCTS.forEach(function (p) {
      sheet.appendRow([
        p.id,
        p.name,
        p.price,
        p.image,
        p.status,
        p.description,
        now
      ]);
    });
  }
  return sheet;
}

function readProducts() {
  const sheet = ensureProductsSeeded();
  const values = sheet.getDataRange().getValues();
  const list = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (!row[0] && !row[1]) continue;
    list.push({
      rowIndex: i + 1,
      id: String(row[0]),
      name: String(row[1]),
      price: Number(row[2] || 0),
      image: String(row[3] || "/images/normal.png"),
      status: String(row[4] || "active"),
      description: String(row[5] || ""),
      updatedAt: row[6] ? String(row[6]) : ""
    });
  }
  return list;
}

function readOrders() {
  const sheet = getOrCreateSheet(ORDERS_SHEET, [
    "id",
    "createdAt",
    "name",
    "email",
    "mobile",
    "address",
    "table",
    "orderType",
    "products",
    "itemsJson",
    "total",
    "status",
    "updatedAt"
  ]);
  const values = sheet.getDataRange().getValues();
  const list = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i];
    if (!row[0]) continue;
    let items = [];
    try {
      items = row[9] ? JSON.parse(String(row[9])) : [];
    } catch (err) {
      items = [];
    }
    list.push({
      rowIndex: i + 1,
      id: String(row[0]),
      createdAt: String(row[1]),
      name: String(row[2]),
      email: String(row[3] || ""),
      mobile: String(row[4] || ""),
      address: String(row[5] || ""),
      table: String(row[6] || ""),
      orderType: String(row[7] || "restaurant"),
      products: String(row[8] || ""),
      items: items,
      total: Number(row[10] || 0),
      status: String(row[11] || "New Order"),
      updatedAt: String(row[12] || "")
    });
  }
  list.sort(function (a, b) {
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
  return list;
}

function saveBase64ImageToDrive(base64Data, fileName, mimeType) {
  const folders = DriveApp.getFoldersByName(DRIVE_FOLDER_NAME);
  const folder = folders.hasNext()
    ? folders.next()
    : DriveApp.createFolder(DRIVE_FOLDER_NAME);

  const cleanBase64 =
    base64Data.indexOf(",") !== -1 ? base64Data.split(",")[1] : base64Data;
  const decoded = Utilities.base64Decode(cleanBase64);
  const blob = Utilities.newBlob(
    decoded,
    mimeType || "image/jpeg",
    Date.now() + "-" + (fileName || "product.jpg")
  );
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return "https://drive.google.com/thumbnail?id=" + file.getId() + "&sz=w1000";
}

function isSameDay(isoStr) {
  if (!isoStr) return false;
  const d = new Date(isoStr);
  const now = new Date();
  return (
    d.getDate() === now.getDate() &&
    d.getMonth() === now.getMonth() &&
    d.getFullYear() === now.getFullYear()
  );
}

function doGet(e) {
  try {
    const params = (e && e.parameter) || {};
    const action = params.action || "getProducts";

    if (action === "ping") {
      return jsonResponse({ ok: true, message: "Google Sheets Backend Running" });
    }

    if (action === "verifyAdmin") {
      const user = verifyToken(params.token);
      if (!user) return jsonResponse({ error: "Owner login required", status: 401 });
      return jsonResponse({ valid: true, username: user.username });
    }

    if (action === "getProducts") {
      const products = readProducts().filter(function (p) {
        return p.status !== "inactive" && p.status !== "deleted";
      });
      return jsonResponse({ products: products });
    }

    if (action === "getAllProducts") {
      const user = verifyToken(params.token);
      if (!user) return jsonResponse({ error: "Owner login required", status: 401 });
      return jsonResponse({ products: readProducts() });
    }

    if (action === "getActiveOrders") {
      const active = readOrders().filter(function (o) {
        return (
          isSameDay(o.createdAt) &&
          o.status !== "Delivered" &&
          o.status !== "Cancelled"
        );
      });
      return jsonResponse({ orders: active });
    }

    if (action === "getOrders") {
      const user = verifyToken(params.token);
      if (!user) return jsonResponse({ error: "Owner login required", status: 401 });
      return jsonResponse({ orders: readOrders() });
    }

    return jsonResponse({ error: "Unknown action", status: 400 });
  } catch (err) {
    return jsonResponse({ error: err.message, status: 500 });
  }
}

function doPost(e) {
  try {
    const body = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const action = body.action || "";

    if (action === "login") {
      if (body.username === ADMIN_USERNAME && body.password === ADMIN_PASSWORD) {
        return jsonResponse({
          token: createToken(body.username),
          username: body.username
        });
      }
      return jsonResponse({ error: "Invalid username or password", status: 401 });
    }

    if (action === "createProduct") {
      const user = verifyToken(body.token);
      if (!user) return jsonResponse({ error: "Owner login required", status: 401 });

      const name = String(body.name || "").trim();
      const price = Number(body.price);
      if (!name || !isFinite(price) || price <= 0) {
        return jsonResponse({ error: "Valid name and positive price required", status: 400 });
      }

      const existing = readProducts();
      let productId = String(body.id || "").trim();
      if (!productId) {
        let maxId = 0;
        existing.forEach(function (item) {
          const n = Number(item.id);
          if (isFinite(n) && n > maxId) maxId = n;
        });
        productId = String(maxId + 1);
      }

      const duplicate = existing.some(function (p) {
        return String(p.id) === productId;
      });
      if (duplicate) {
        return jsonResponse({ error: "Product ID already exists", status: 409 });
      }

      let imagePath = String(body.imageUrl || "").trim();
      if (body.imageBase64) {
        imagePath = saveBase64ImageToDrive(
          body.imageBase64,
          body.imageName,
          body.imageMimeType
        );
      }
      if (!imagePath) {
        imagePath = "/images/normal.png";
      }

      const status =
        body.status === "inactive" || body.status === "deleted"
          ? "inactive"
          : "active";
      const description = String(body.description || "").trim();
      const now = new Date().toISOString();

      const sheet = ensureProductsSeeded();
      sheet.appendRow([productId, name, price, imagePath, status, description, now]);

      return jsonResponse({
        message: "Product added to Google Sheet",
        product: {
          id: productId,
          name: name,
          price: price,
          image: imagePath,
          status: status,
          description: description,
          updatedAt: now
        }
      });
    }

    if (action === "updateProduct") {
      const user = verifyToken(body.token);
      if (!user) return jsonResponse({ error: "Owner login required", status: 401 });

      const targetId = String(body.id || "");
      const products = readProducts();
      const match = products.find(function (p) {
        return String(p.id) === targetId;
      });
      if (!match) return jsonResponse({ error: "Product not found", status: 404 });

      const nextName =
        body.name !== undefined ? String(body.name).trim() : match.name;
      const nextPrice =
        body.price !== undefined ? Number(body.price) : match.price;
      const nextStatus =
        body.status !== undefined
          ? body.status === "inactive" || body.status === "deleted"
            ? "inactive"
            : "active"
          : match.status;
      const nextDesc =
        body.description !== undefined
          ? String(body.description).trim()
          : match.description;

      let nextImage = match.image;
      if (body.imageBase64) {
        nextImage = saveBase64ImageToDrive(
          body.imageBase64,
          body.imageName,
          body.imageMimeType
        );
      } else if (body.imageUrl !== undefined && String(body.imageUrl).trim()) {
        nextImage = String(body.imageUrl).trim();
      }

      if (!nextName || !isFinite(nextPrice) || nextPrice <= 0) {
        return jsonResponse({ error: "Invalid name or price", status: 400 });
      }

      const now = new Date().toISOString();
      const sheet = ensureProductsSeeded();
      sheet.getRange(match.rowIndex, 2, 1, 6).setValues([
        [nextName, nextPrice, nextImage, nextStatus, nextDesc, now]
      ]);

      return jsonResponse({
        message: "Product updated in Google Sheet",
        product: {
          id: match.id,
          name: nextName,
          price: nextPrice,
          image: nextImage,
          status: nextStatus,
          description: nextDesc,
          updatedAt: now
        }
      });
    }

    if (action === "deleteProduct") {
      const user = verifyToken(body.token);
      if (!user) return jsonResponse({ error: "Owner login required", status: 401 });

      const targetId = String(body.id || "");
      const products = readProducts();
      const match = products.find(function (p) {
        return String(p.id) === targetId;
      });
      if (!match) return jsonResponse({ error: "Product not found", status: 404 });

      const sheet = ensureProductsSeeded();
      sheet.deleteRow(match.rowIndex);
      return jsonResponse({ message: "Product deleted from Google Sheet" });
    }

    if (action === "createOrder") {
      const customerName = String(body.name || "").trim();
      const orderType =
        body.orderType === "home"
          ? "home"
          : body.orderType === "restaurant"
          ? "restaurant"
          : "";
      if (!customerName || !orderType) {
        return jsonResponse({ error: "Name and order mode are required", status: 400 });
      }
      if (orderType === "restaurant" && !String(body.table || "").trim()) {
        return jsonResponse({ error: "Table number is required", status: 400 });
      }
      if (
        orderType === "home" &&
        (!String(body.mobile || "").trim() || !String(body.address || "").trim())
      ) {
        return jsonResponse({
          error: "Mobile and delivery address are required",
          status: 400
        });
      }
      if (!Array.isArray(body.items) || body.items.length === 0) {
        return jsonResponse({ error: "Cart is empty", status: 400 });
      }

      const catalog = readProducts();
      const resolvedItems = [];
      for (let i = 0; i < body.items.length; i++) {
        const cartItem = body.items[i];
        const qty = Number(cartItem.qty);
        const prod = catalog.find(function (p) {
          return String(p.id) === String(cartItem.id);
        });
        if (!prod || prod.status !== "active" || !qty || qty <= 0) {
          return jsonResponse({
            error: "Product unavailable: " + (cartItem.name || cartItem.id),
            status: 400
          });
        }
        resolvedItems.push({
          id: prod.id,
          name: prod.name,
          price: prod.price,
          qty: qty,
          lineTotal: prod.price * qty
        });
      }

      const total = resolvedItems.reduce(function (s, x) {
        return s + x.lineTotal;
      }, 0);
      const productsSummary = resolvedItems
        .map(function (x) {
          return x.name + " x" + x.qty;
        })
        .join(", ");

      const orderId =
        "ORD-" +
        String(Date.now()).slice(-6) +
        "-" +
        Math.floor(100 + Math.random() * 900);
      const now = new Date().toISOString();

      const sheet = getOrCreateSheet(ORDERS_SHEET, [
        "id",
        "createdAt",
        "name",
        "email",
        "mobile",
        "address",
        "table",
        "orderType",
        "products",
        "itemsJson",
        "total",
        "status",
        "updatedAt"
      ]);

      sheet.appendRow([
        orderId,
        now,
        customerName,
        String(body.email || "").trim(),
        String(body.mobile || "").trim(),
        orderType === "home" ? String(body.address || "").trim() : "",
        orderType === "restaurant" ? String(body.table || "").trim() : "",
        orderType,
        productsSummary,
        JSON.stringify(resolvedItems),
        total,
        "New Order",
        now
      ]);

      return jsonResponse({
        message: "Order placed successfully",
        order: {
          id: orderId,
          createdAt: now,
          name: customerName,
          email: String(body.email || "").trim(),
          mobile: String(body.mobile || "").trim(),
          address: orderType === "home" ? String(body.address || "").trim() : "",
          table: orderType === "restaurant" ? String(body.table || "").trim() : "",
          orderType: orderType,
          items: resolvedItems,
          products: productsSummary,
          total: total,
          status: "New Order"
        }
      });
    }

    if (action === "updateOrderStatus") {
      const user = verifyToken(body.token);
      if (!user) return jsonResponse({ error: "Owner login required", status: 401 });

      const targetId = String(body.id || "");
      const orders = readOrders();
      const match = orders.find(function (o) {
        return String(o.id) === targetId;
      });
      if (!match) return jsonResponse({ error: "Order not found", status: 404 });

      const allowed = ["New Order", "Preparing", "Ready", "Delivered", "Cancelled"];
      const nextStatus = String(body.status || "").trim();
      if (allowed.indexOf(nextStatus) === -1) {
        return jsonResponse({ error: "Invalid order status", status: 400 });
      }

      const now = new Date().toISOString();
      const sheet = getOrCreateSheet(ORDERS_SHEET, [
        "id",
        "createdAt",
        "name",
        "email",
        "mobile",
        "address",
        "table",
        "orderType",
        "products",
        "itemsJson",
        "total",
        "status",
        "updatedAt"
      ]);
      sheet.getRange(match.rowIndex, 12, 1, 2).setValues([[nextStatus, now]]);

      match.status = nextStatus;
      match.updatedAt = now;
      return jsonResponse({ message: "Order status updated", order: match });
    }

    if (action === "createContact") {
      const name = String(body.name || "").trim();
      const mobile = String(body.mobile || "").trim();
      const msg = String(body.message || "").trim();
      if (!name || !mobile || !msg) {
        return jsonResponse({ error: "All contact fields required", status: 400 });
      }

      const sheet = getOrCreateSheet(MESSAGES_SHEET, [
        "id",
        "createdAt",
        "name",
        "mobile",
        "message"
      ]);
      sheet.appendRow(["MSG-" + Date.now(), new Date().toISOString(), name, mobile, msg]);
      return jsonResponse({ message: "Thank you! Your message has been saved." });
    }

    return jsonResponse({ error: "Unknown action", status: 400 });
  } catch (err) {
    return jsonResponse({ error: err.message, status: 500 });
  }
}
