import { Link } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import {
  deleteProduct,
  fetchAllOrders,
  fetchAllProducts,
  getAdminToken,
  getImageUrl,
  getSheetApiUrl,
  isGoogleSheetConfigured,
  loginAdmin,
  setAdminToken,
  setSheetApiUrl,
  testSheetConnection,
  updateOrderStatus,
  updateProduct,
  verifyAdmin
} from "../api";

function Admin() {
  const [token, setToken] = useState(() => getAdminToken());
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(Boolean(getAdminToken()));
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const [sheetUrlInput, setSheetUrlInput] = useState(() => getSheetApiUrl());
  const [showSheetConfig, setShowSheetConfig] = useState(false);
  const [activeTab, setActiveTab] = useState("products");
  const [toast, setToast] = useState("");

  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState("");
  const [modeFilter, setModeFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  const [products, setProducts] = useState([]);
  const [priceDrafts, setPriceDrafts] = useState({});
  const [nameDrafts, setNameDrafts] = useState({});
  const [savingId, setSavingId] = useState("");

  // Full Product Edit Modal state
  const [editingProduct, setEditingProduct] = useState(null);
  const [editImageFile, setEditImageFile] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const handleLogout = useCallback(() => {
    setAdminToken("");
    setToken("");
    setIsLoggedIn(false);
    setOrders([]);
    setProducts([]);
  }, []);

  useEffect(() => {
    if (!token) {
      setCheckingAuth(false);
      setIsLoggedIn(false);
      return;
    }

    let cancelled = false;
    verifyAdmin(token)
      .then(() => {
        if (!cancelled) setIsLoggedIn(true);
      })
      .catch(() => {
        if (!cancelled) handleLogout();
      })
      .finally(() => {
        if (!cancelled) setCheckingAuth(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token, handleLogout]);

  const loadOrders = useCallback(async () => {
    if (!token) return;
    try {
      const data = await fetchAllOrders(token);
      setOrders(data);
    } catch (err) {
      if (err.status === 401) handleLogout();
    }
  }, [token, handleLogout]);

  const loadProducts = useCallback(async () => {
    if (!token) return;
    try {
      const data = await fetchAllProducts(token);
      setProducts(data);
      const nextPrices = {};
      const nextNames = {};
      data.forEach((p) => {
        nextPrices[p.id] = String(p.price);
        nextNames[p.id] = p.name;
      });
      setPriceDrafts(nextPrices);
      setNameDrafts(nextNames);
    } catch (err) {
      if (err.status === 401) handleLogout();
    }
  }, [token, handleLogout]);

  useEffect(() => {
    if (!isLoggedIn) return;
    loadOrders();
    loadProducts();
  }, [isLoggedIn, loadOrders, loadProducts]);

  const handleSaveSheetUrl = async (e) => {
    e.preventDefault();
    setError("");
    try {
      setSheetApiUrl(sheetUrlInput);
      handleLogout();
      if (!sheetUrlInput.trim()) {
        showToast("Google Sheet URL cleared.");
        return;
      }
      const ping = await testSheetConnection();
      showToast(ping.message || "Connected to Google Sheet!");
    } catch (err) {
      setError(err.message || "Invalid or unreachable Google Sheet URL.");
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const data = await loginAdmin(username, password);
      setAdminToken(data.token);
      setToken(data.token);
      setIsLoggedIn(true);
      setUsername("");
      setPassword("");
    } catch (err) {
      setError(
        err.message ||
          "Please save your Google Apps Script Web App URL below first."
      );
    }
  };

  const handleUpdateProduct = async (productId, overrides = {}) => {
    const draftPrice =
      overrides.price !== undefined
        ? overrides.price
        : Number(priceDrafts[productId]);
    const draftName =
      overrides.name !== undefined
        ? overrides.name
        : (nameDrafts[productId] || "").trim();

    if (!Number.isFinite(draftPrice) || draftPrice <= 0) {
      alert("Price must be greater than 0");
      return;
    }
    if (!draftName) {
      alert("Product name cannot be empty");
      return;
    }

    setSavingId(String(productId));
    try {
      const data = await updateProduct(token, productId, {
        name: draftName,
        price: draftPrice,
        ...(overrides.status ? { status: overrides.status } : {})
      });
      setProducts((prev) =>
        prev.map((p) => (String(p.id) === String(productId) ? data.product : p))
      );
      showToast(`Updated ${data.product.name} (₹ ${data.product.price})`);
    } catch (err) {
      if (err.status === 401) handleLogout();
      alert(err.message || "Error updating product");
    } finally {
      setSavingId("");
    }
  };

  const openEditModal = (product) => {
    setEditingProduct({
      id: product.id,
      name: product.name,
      price: String(product.price),
      description: product.description || "",
      status: product.status || "active",
      imageUrl: product.image || ""
    });
    setEditImageFile(null);
  };

  const handleSaveEditModal = async (e) => {
    e.preventDefault();
    if (!editingProduct) return;

    const numericPrice = Number(editingProduct.price);
    if (!editingProduct.name.trim() || !Number.isFinite(numericPrice) || numericPrice <= 0) {
      alert("Valid name and positive price are required");
      return;
    }

    setSavingId(String(editingProduct.id));
    try {
      const data = await updateProduct(token, editingProduct.id, {
        name: editingProduct.name.trim(),
        price: numericPrice,
        description: editingProduct.description.trim(),
        status: editingProduct.status,
        imageUrl: editingProduct.imageUrl.trim(),
        imageFile: editImageFile
      });
      setProducts((prev) =>
        prev.map((p) =>
          String(p.id) === String(editingProduct.id) ? data.product : p
        )
      );
      setNameDrafts((prev) => ({
        ...prev,
        [editingProduct.id]: data.product.name
      }));
      setPriceDrafts((prev) => ({
        ...prev,
        [editingProduct.id]: String(data.product.price)
      }));
      setEditingProduct(null);
      setEditImageFile(null);
      showToast(`Saved all details for ${data.product.name}`);
    } catch (err) {
      if (err.status === 401) handleLogout();
      alert(err.message || "Failed to update product details");
    } finally {
      setSavingId("");
    }
  };

  const handleDeleteProduct = async (product) => {
    if (!window.confirm(`Delete "${product.name}" from Google Sheet?`)) return;

    try {
      await deleteProduct(token, product.id);
      setProducts((prev) => prev.filter((p) => String(p.id) !== String(product.id)));
      showToast(`Deleted ${product.name}`);
    } catch (err) {
      if (err.status === 401) handleLogout();
      alert(err.message || "Error deleting product");
    }
  };

  const handleStatusChange = async (orderId, nextStatus) => {
    try {
      const data = await updateOrderStatus(token, orderId, nextStatus);
      setOrders((prev) =>
        prev.map((o) => (String(o.id) === String(orderId) ? data.order : o))
      );
      showToast(`Order ${orderId} marked as ${nextStatus}`);
    } catch (err) {
      if (err.status === 401) handleLogout();
      alert(err.message || "Error updating order");
    }
  };

  const filteredOrders = orders.filter((order) => {
    const matchesMode = modeFilter === "all" || order.orderType === modeFilter;
    const q = search.toLowerCase();
    const matchesSearch =
      !q ||
      order.name?.toLowerCase().includes(q) ||
      order.email?.toLowerCase().includes(q) ||
      order.mobile?.toString().includes(q) ||
      order.id?.toLowerCase().includes(q);
    return matchesMode && matchesSearch;
  });

  const now = new Date();
  const todayOrders = orders.filter((order) => {
    if (!order.createdAt) return false;
    const d = new Date(order.createdAt);
    return (
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear()
    );
  });

  const totalOrdersToday = todayOrders.length;
  const totalDelivered = todayOrders.filter((o) => o.status === "Delivered").length;
  const totalAmount = todayOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const indexOfLastItem = safePage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;
  const currentOrders = filteredOrders.slice(indexOfFirstItem, indexOfLastItem);

  useEffect(() => {
    setCurrentPage(1);
  }, [search, modeFilter]);

  if (checkingAuth) {
    return (
      <div className="login-container">
        <h2>Checking Owner Session...</h2>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="login-container">
        {toast && <div className="toast">{toast}</div>}
        <h2>Owner Login ☕</h2>
        <p className="mode-hint" style={{ marginBottom: "10px" }}>
          Google Sheet:{" "}
          <strong>
            {isGoogleSheetConfigured() ? "Connected" : "Not configured yet"}
          </strong>
        </p>

        <form onSubmit={handleLogin}>
          <input
            type="text"
            placeholder="Owner Email"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />

          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <button type="submit">Login</button>

          {error && <p>{error}</p>}
        </form>

        <div className="sheet-config-toggle">
          <button
            type="button"
            className="link-toggle-btn"
            onClick={() => setShowSheetConfig((prev) => !prev)}
          >
            {showSheetConfig
              ? "Hide Advanced Sheet URL"
              : "Advanced: Change Google Sheet URL"}
          </button>
        </div>

        {showSheetConfig && (
          <form onSubmit={handleSaveSheetUrl} className="sheet-config-form">
            <label className="sheet-config-label">
              Google Apps Script Web App URL
            </label>
            <input
              type="url"
              placeholder="https://script.google.com/macros/s/.../exec"
              value={sheetUrlInput}
              onChange={(e) => setSheetUrlInput(e.target.value)}
            />
            <button type="submit" className="secondary-action-btn">
              Save Google Sheet URL
            </button>
          </form>
        )}
      </div>
    );
  }

  return (
    <div className="admin-container">
      {toast && <div className="toast">{toast}</div>}

      <div className="admin-header">
        <div>
          <h2>Owner Dashboard ☕</h2>
          <small>
            Data Storage: <strong>Google Sheets (Products & Orders)</strong>
          </small>
        </div>
        <div className="admin-nav-actions">
          <Link to="/add-product" className="admin-link-btn">
            + Add Product
          </Link>
          <Link to="/active-orders" className="admin-link-btn secondary">
            Active Orders
          </Link>
          <button type="button" className="logout-btn" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </div>

      {/* STATS */}
      <div className="stats-box">
        <p>Total Products: {products.length}</p>
        <p>Orders Today: {totalOrdersToday}</p>
        <p>Delivered Today: {totalDelivered}</p>
        <p>Revenue Today: ₹ {totalAmount}</p>
      </div>

      {/* TABS */}
      <div className="admin-tabs">
        <button
          type="button"
          className={`tab-btn ${activeTab === "products" ? "active" : ""}`}
          onClick={() => setActiveTab("products")}
        >
          Products & Details ({products.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "orders" ? "active" : ""}`}
          onClick={() => setActiveTab("orders")}
        >
          Orders ({orders.length})
        </button>
      </div>

      {/* PRODUCTS & FULL DETAILS MANAGEMENT */}
      {activeTab === "products" && (
        <div className="admin-section">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Image</th>
                <th>Product Name</th>
                <th>Price (₹)</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((product) => (
                <tr key={product.id}>
                  <td>{product.id}</td>
                  <td>
                    <img
                      src={getImageUrl(product.image)}
                      alt={product.name}
                      className="admin-thumb"
                    />
                  </td>
                  <td>
                    <input
                      type="text"
                      className="inline-input"
                      value={nameDrafts[product.id] ?? product.name}
                      onChange={(e) =>
                        setNameDrafts((prev) => ({
                          ...prev,
                          [product.id]: e.target.value
                        }))
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min="1"
                      className="inline-price-input"
                      value={priceDrafts[product.id] ?? product.price}
                      onChange={(e) =>
                        setPriceDrafts((prev) => ({
                          ...prev,
                          [product.id]: e.target.value
                        }))
                      }
                    />
                  </td>
                  <td>
                    <span
                      className={
                        product.status === "active" ? "done-text" : "inactive-badge"
                      }
                    >
                      {product.status}
                    </span>
                  </td>
                  <td className="action-cell">
                    <button
                      type="button"
                      className="save-btn"
                      disabled={savingId === String(product.id)}
                      onClick={() => handleUpdateProduct(product.id)}
                    >
                      {savingId === String(product.id) ? "Saving..." : "Update Price"}
                    </button>
                    <button
                      type="button"
                      className="edit-btn"
                      onClick={() => openEditModal(product)}
                    >
                      Edit Details
                    </button>
                    <button
                      type="button"
                      className="toggle-btn"
                      onClick={() =>
                        handleUpdateProduct(product.id, {
                          status: product.status === "active" ? "inactive" : "active"
                        })
                      }
                    >
                      {product.status === "active" ? "Hide" : "Activate"}
                    </button>
                    <button
                      type="button"
                      className="remove-btn"
                      onClick={() => handleDeleteProduct(product)}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ORDERS MANAGEMENT */}
      {activeTab === "orders" && (
        <div className="admin-section">
          <div className="orders-toolbar">
            <input
              type="text"
              placeholder="Search by order ID, name, email, mobile..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="search-box"
            />

            <select
              className="filter-select"
              value={modeFilter}
              onChange={(e) => setModeFilter(e.target.value)}
            >
              <option value="all">All Modes</option>
              <option value="restaurant">Restaurant Mode</option>
              <option value="home">Home Delivery Mode</option>
            </select>

            <button type="button" className="save-btn" onClick={loadOrders}>
              Refresh
            </button>
          </div>

          {currentOrders.length === 0 ? (
            <p className="empty-state">No orders found.</p>
          ) : (
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Name</th>
                  <th>Mode</th>
                  <th>Table / Delivery</th>
                  <th>Products</th>
                  <th>Total</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {currentOrders.map((order) => (
                  <tr key={order.id}>
                    <td>{order.id}</td>
                    <td>{order.name}</td>
                    <td>
                      <span className={`mode-badge mode-${order.orderType}`}>
                        {order.orderType === "restaurant" ? "Restaurant" : "Home"}
                      </span>
                    </td>
                    <td>
                      {order.orderType === "restaurant"
                        ? `Table: ${order.table}`
                        : `${order.mobile} | ${order.address}`}
                    </td>
                    <td>{order.products}</td>
                    <td>₹ {order.total}</td>
                    <td>
                      {order.status !== "Delivered" ? (
                        <select
                          className="status-select"
                          value={order.status}
                          onChange={(e) =>
                            handleStatusChange(order.id, e.target.value)
                          }
                        >
                          <option value="New Order">New Order</option>
                          <option value="Pending">Pending</option>
                          <option value="Preparing">Preparing</option>
                          <option value="Ready">Ready</option>
                          <option value="Delivered">Delivered</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      ) : (
                        <span className="done-text">DELIVERED</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {/* PAGINATION */}
          <div className="pagination">
            <button
              disabled={safePage === 1}
              onClick={() => setCurrentPage(safePage - 1)}
            >
              Prev
            </button>

            {[...Array(totalPages)].map((_, i) => (
              <button
                key={i}
                className={safePage === i + 1 ? "active" : ""}
                onClick={() => setCurrentPage(i + 1)}
              >
                {i + 1}
              </button>
            ))}

            <button
              disabled={safePage === totalPages}
              onClick={() => setCurrentPage(safePage + 1)}
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* EDIT FULL PRODUCT DETAILS MODAL */}
      {editingProduct && (
        <div className="popup">
          <div className="popup-content edit-modal-content">
            <h3>Edit Product Details (ID: {editingProduct.id})</h3>
            <form onSubmit={handleSaveEditModal}>
              <input
                type="text"
                placeholder="Product Name"
                value={editingProduct.name}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, name: e.target.value })
                }
                required
              />

              <input
                type="number"
                min="1"
                placeholder="Price (₹)"
                value={editingProduct.price}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, price: e.target.value })
                }
                required
              />

              <textarea
                placeholder="Description"
                value={editingProduct.description}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    description: e.target.value
                  })
                }
              />

              <select
                value={editingProduct.status}
                onChange={(e) =>
                  setEditingProduct({ ...editingProduct, status: e.target.value })
                }
              >
                <option value="active">active</option>
                <option value="inactive">inactive</option>
              </select>

              <input
                type="text"
                placeholder="Image URL (optional)"
                value={editingProduct.imageUrl}
                onChange={(e) =>
                  setEditingProduct({
                    ...editingProduct,
                    imageUrl: e.target.value
                  })
                }
              />

              <input
                type="file"
                accept="image/*"
                onChange={(e) => setEditImageFile(e.target.files[0] || null)}
              />

              <div className="form-buttons">
                <button
                  type="submit"
                  className="confirm-btn"
                  disabled={savingId === String(editingProduct.id)}
                >
                  {savingId === String(editingProduct.id)
                    ? "Saving..."
                    : "Save All Details"}
                </button>
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={() => {
                    setEditingProduct(null);
                    setEditImageFile(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default Admin;
