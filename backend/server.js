const express = require("express");
const cors = require("cors");
const multer = require("multer");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 5000;

const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "admin@gmail.com";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "afroj@9918#";
const TOKEN_SECRET =
  process.env.ADMIN_TOKEN_SECRET || "desi-chai-piyakkad-local-secret";

const DATA_DIR = path.join(__dirname, "data");
const PRODUCTS_FILE = path.join(DATA_DIR, "products.json");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");
const MESSAGES_FILE = path.join(DATA_DIR, "messages.json");
const IMAGE_FOLDER = path.join(__dirname, "../public/images");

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

function ensureStorage() {
  if (!fs.existsSync(IMAGE_FOLDER)) {
    fs.mkdirSync(IMAGE_FOLDER, { recursive: true });
  }
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(PRODUCTS_FILE)) {
    fs.writeFileSync(
      PRODUCTS_FILE,
      JSON.stringify(DEFAULT_PRODUCTS, null, 2),
      "utf8"
    );
  }
  if (!fs.existsSync(ORDERS_FILE)) {
    fs.writeFileSync(ORDERS_FILE, JSON.stringify([], null, 2), "utf8");
  }
  if (!fs.existsSync(MESSAGES_FILE)) {
    fs.writeFileSync(MESSAGES_FILE, JSON.stringify([], null, 2), "utf8");
  }
}

function readJson(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, "utf8");
    return raw.trim() ? JSON.parse(raw) : fallback;
  } catch (err) {
    console.error(`Failed reading ${filePath}:`, err.message);
    return fallback;
  }
}

function writeJson(filePath, data) {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
}

function createToken(username) {
  const payload = Buffer.from(
    JSON.stringify({
      username,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 7 // 7 days
    })
  ).toString("base64url");
  const signature = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

function verifyToken(token) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  const expected = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(payload)
    .digest("base64url");
  const sigBuf = Buffer.from(signature);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;

  try {
    const decoded = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!decoded.exp || decoded.exp < Date.now()) return null;
    return decoded;
  } catch {
    return null;
  }
}

function getTokenFromRequest(req) {
  const authHeader = req.headers.authorization || "";
  if (authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }
  return req.headers["x-admin-token"] || "";
}

function requireAdmin(req, res, next) {
  const user = verifyToken(getTokenFromRequest(req));
  if (!user) {
    return res.status(401).json({ message: "Owner login required" });
  }
  req.adminUser = user;
  next();
}

ensureStorage();

app.use(cors());
app.use(express.json());
app.use("/images", express.static(IMAGE_FOLDER));

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, IMAGE_FOLDER);
  },
  filename: function (req, file, cb) {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, "-");
    cb(null, `${Date.now()}-${safeName}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }
});

app.get("/", (req, res) => {
  res.send("Desi Chai Piyakkad Backend is running");
});

/* ================= OWNER AUTH ================= */

app.post("/api/admin/login", (req, res) => {
  const { username, password } = req.body || {};
  if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
    const token = createToken(username);
    return res.json({ token, username });
  }
  return res.status(401).json({ message: "Invalid username or password" });
});

app.get("/api/admin/verify", requireAdmin, (req, res) => {
  res.json({ valid: true, username: req.adminUser.username });
});

/* ================= PRODUCTS ================= */

app.get("/api/products", (req, res) => {
  const products = readJson(PRODUCTS_FILE, DEFAULT_PRODUCTS);
  const wantAll = req.query.all === "true";

  if (wantAll) {
    const user = verifyToken(getTokenFromRequest(req));
    if (!user) {
      return res.status(401).json({ message: "Owner login required" });
    }
    return res.json(products);
  }

  const activeProducts = products.filter((p) => p.status !== "inactive" && p.status !== "deleted");
  return res.json(activeProducts);
});

function handleCreateProduct(req, res) {
  try {
    const products = readJson(PRODUCTS_FILE, DEFAULT_PRODUCTS);
    const { id, name, price, status, description } = req.body || {};

    const trimmedName = String(name || "").trim();
    const numericPrice = Number(price);

    if (!trimmedName || !Number.isFinite(numericPrice) || numericPrice <= 0) {
      return res.status(400).json({
        message: "Valid product name and positive price are required"
      });
    }

    if (!req.file) {
      return res.status(400).json({
        message: "Please select a product image"
      });
    }

    let productId = String(id || "").trim();
    if (!productId) {
      const maxNumericId = products.reduce((max, item) => {
        const n = Number(item.id);
        return Number.isFinite(n) && n > max ? n : max;
      }, 0);
      productId = String(maxNumericId + 1);
    }

    if (products.some((p) => String(p.id) === productId)) {
      return res.status(409).json({
        message: `Product ID "${productId}" already exists`
      });
    }

    const normalizedStatus =
      status === "inactive" || status === "deleted" ? "inactive" : "active";

    const newProduct = {
      id: productId,
      name: trimmedName,
      price: numericPrice,
      image: `/images/${req.file.filename}`,
      status: normalizedStatus,
      description: String(description || "").trim(),
      updatedAt: new Date().toISOString()
    };

    products.push(newProduct);
    writeJson(PRODUCTS_FILE, products);

    return res.status(201).json({
      message: "Product added successfully",
      imagePath: newProduct.image,
      product: newProduct
    });
  } catch (error) {
    console.error("Create product error:", error);
    return res.status(500).json({
      message: error.message || "Error adding product"
    });
  }
}

app.post("/api/products", requireAdmin, upload.single("image"), handleCreateProduct);
app.post("/upload-product", requireAdmin, upload.single("image"), handleCreateProduct);

app.patch("/api/products/:id", requireAdmin, upload.single("image"), (req, res) => {
  const products = readJson(PRODUCTS_FILE, DEFAULT_PRODUCTS);
  const targetId = String(req.params.id);
  const index = products.findIndex((p) => String(p.id) === targetId);

  if (index === -1) {
    return res.status(404).json({ message: "Product not found" });
  }

  const existing = products[index];
  const { name, price, status, description } = req.body || {};

  const updated = { ...existing };

  if (name !== undefined) {
    const trimmed = String(name).trim();
    if (!trimmed) {
      return res.status(400).json({ message: "Product name cannot be empty" });
    }
    updated.name = trimmed;
  }

  if (price !== undefined) {
    const numericPrice = Number(price);
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      return res.status(400).json({ message: "Price must be greater than 0" });
    }
    updated.price = numericPrice;
  }

  if (status !== undefined) {
    updated.status = status === "inactive" || status === "deleted" ? "inactive" : "active";
  }

  if (description !== undefined) {
    updated.description = String(description).trim();
  }

  if (req.file) {
    updated.image = `/images/${req.file.filename}`;
  }

  updated.updatedAt = new Date().toISOString();
  products[index] = updated;
  writeJson(PRODUCTS_FILE, products);

  return res.json({
    message: "Product updated successfully",
    product: updated
  });
});

app.delete("/api/products/:id", requireAdmin, (req, res) => {
  const products = readJson(PRODUCTS_FILE, DEFAULT_PRODUCTS);
  const targetId = String(req.params.id);
  const filtered = products.filter((p) => String(p.id) !== targetId);

  if (filtered.length === products.length) {
    return res.status(404).json({ message: "Product not found" });
  }

  writeJson(PRODUCTS_FILE, filtered);
  return res.json({ message: "Product deleted successfully" });
});

/* ================= ORDERS ================= */

function isSameLocalDay(isoDateString, referenceDate = new Date()) {
  if (!isoDateString) return false;
  const d = new Date(isoDateString);
  if (Number.isNaN(d.getTime())) return false;
  return (
    d.getDate() === referenceDate.getDate() &&
    d.getMonth() === referenceDate.getMonth() &&
    d.getFullYear() === referenceDate.getFullYear()
  );
}

app.get("/api/orders/active", (req, res) => {
  const orders = readJson(ORDERS_FILE, []);
  const now = new Date();
  const activeOrders = orders
    .filter((o) => isSameLocalDay(o.createdAt, now) && o.status !== "Delivered" && o.status !== "Cancelled")
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(activeOrders);
});

app.get("/api/orders", requireAdmin, (req, res) => {
  const orders = readJson(ORDERS_FILE, []).sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );
  res.json(orders);
});

app.post("/api/orders", (req, res) => {
  const { name, email, mobile, address, table, orderType, items } = req.body || {};

  const customerName = String(name || "").trim();
  const normalizedType = orderType === "home" ? "home" : orderType === "restaurant" ? "restaurant" : "";

  if (!customerName) {
    return res.status(400).json({ message: "Customer name is required" });
  }
  if (!normalizedType) {
    return res.status(400).json({ message: "Order mode must be restaurant or home" });
  }
  if (normalizedType === "restaurant" && !String(table || "").trim()) {
    return res.status(400).json({ message: "Table number is required for Restaurant mode" });
  }
  if (normalizedType === "home" && (!String(mobile || "").trim() || !String(address || "").trim())) {
    return res.status(400).json({ message: "Mobile and delivery address are required for Home mode" });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ message: "Cart cannot be empty" });
  }

  const catalog = readJson(PRODUCTS_FILE, DEFAULT_PRODUCTS);
  const resolvedItems = [];

  for (const cartItem of items) {
    const qty = Number(cartItem.qty);
    if (!Number.isInteger(qty) || qty <= 0) {
      return res.status(400).json({ message: "Invalid item quantity" });
    }
    const product = catalog.find((p) => String(p.id) === String(cartItem.id));
    if (!product || product.status === "inactive" || product.status === "deleted") {
      return res.status(400).json({
        message: `Product "${cartItem.name || cartItem.id}" is no longer available`
      });
    }
    resolvedItems.push({
      id: product.id,
      name: product.name,
      price: product.price,
      qty,
      lineTotal: product.price * qty
    });
  }

  const total = resolvedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const productsSummary = resolvedItems
    .map((item) => `${item.name} x${item.qty}`)
    .join(", ");

  const orders = readJson(ORDERS_FILE, []);
  const newOrder = {
    id: `ORD-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`,
    name: customerName,
    email: String(email || "").trim(),
    mobile: normalizedType === "home" ? String(mobile || "").trim() : String(mobile || "").trim(),
    address: normalizedType === "home" ? String(address || "").trim() : "",
    table: normalizedType === "restaurant" ? String(table || "").trim() : "",
    orderType: normalizedType,
    items: resolvedItems,
    products: productsSummary,
    total,
    status: "New Order",
    createdAt: new Date().toISOString()
  };

  orders.push(newOrder);
  writeJson(ORDERS_FILE, orders);

  return res.status(201).json({
    message: "Order placed successfully",
    order: newOrder
  });
});

app.patch("/api/orders/:id", requireAdmin, (req, res) => {
  const orders = readJson(ORDERS_FILE, []);
  const index = orders.findIndex((o) => String(o.id) === String(req.params.id));

  if (index === -1) {
    return res.status(404).json({ message: "Order not found" });
  }

  const allowedStatuses = ["New Order", "Preparing", "Ready", "Delivered", "Cancelled"];
  const nextStatus = String((req.body && req.body.status) || "").trim();

  if (!allowedStatuses.includes(nextStatus)) {
    return res.status(400).json({ message: "Invalid order status" });
  }

  orders[index] = {
    ...orders[index],
    status: nextStatus,
    updatedAt: new Date().toISOString()
  };
  writeJson(ORDERS_FILE, orders);

  return res.json({
    message: "Order status updated",
    order: orders[index]
  });
});

/* ================= CONTACT ================= */

app.post("/api/contact", (req, res) => {
  const { name, mobile, message } = req.body || {};
  if (!String(name || "").trim() || !String(mobile || "").trim() || !String(message || "").trim()) {
    return res.status(400).json({ message: "All contact fields are required" });
  }

  const messages = readJson(MESSAGES_FILE, []);
  const entry = {
    id: `MSG-${Date.now()}`,
    name: String(name).trim(),
    mobile: String(mobile).trim(),
    message: String(message).trim(),
    createdAt: new Date().toISOString()
  };
  messages.push(entry);
  writeJson(MESSAGES_FILE, messages);

  return res.status(201).json({ message: "Thank you! Your message has been sent." });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Server running on http://127.0.0.1:${PORT}`);
});
