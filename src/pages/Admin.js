import { Link } from "react-router-dom";
import { useCallback, useEffect, useState } from "react";
import { API_BASE_URL, getAdminToken, getImageUrl, setAdminToken } from "../api";

function Admin() {
  const [token, setToken] = useState(() => getAdminToken());
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(Boolean(getAdminToken()));
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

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

  const authHeaders = useCallback(
    () => ({
      Authorization: `Bearer ${token}`
    }),
    [token]
  );

  // Verify existing session token on mount
  useEffect(() => {
    if (!token) {
      setCheckingAuth(false);
      setIsLoggedIn(false);
      return;
    }

    let cancelled = false;
    fetch(`${API_BASE_URL}/api/admin/verify`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => {
        if (!res.ok) throw new Error("Session expired");
        return res.json();
      })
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

  const fetchOrders = useCallback(async () => {
    if (!token) return;
    const res = await fetch(`${API_BASE_URL}/api/orders`, {
      headers: authHeaders()
    });
    if (res.status === 401) {
      handleLogout();
      return;
    }
    if (res.ok) {
      const data = await res.json();
      setOrders(data);
    }
  }, [token, authHeaders, handleLogout]);

  const fetchProducts = useCallback(async () => {
    if (!token) return;
    const res = await fetch(`${API_BASE_URL}/api/products?all=true`, {
      headers: authHeaders()
    });
    if (res.status === 401) {
      handleLogout();
      return;
    }
    if (res.ok) {
      const data = await res.json();
      setProducts(data);
      const nextPrices = {};
      const nextNames = {};
      data.forEach((p) => {
        nextPrices[p.id] = String(p.price);
        nextNames[p.id] = p.name;
      });
      setPriceDrafts(nextPrices);
      setNameDrafts(nextNames);
    }
  }, [token, authHeaders, handleLogout]);

  useEffect(() => {
    if (!isLoggedIn) return;
    fetchOrders();
    fetchProducts();
  }, [isLoggedIn, fetchOrders, fetchProducts]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");

    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Invalid username or password");
        return;
      }
      setAdminToken(data.token);
      setToken(data.token);
      setIsLoggedIn(true);
      setUsername("");
      setPassword("");
    } catch {
      setError("Backend server is unreachable. Start node backend/server.js");
    }
  };

  const handleUpdateProduct = async (productId, overrides = {}) => {
    const draftPrice =
      overrides.price !== undefined ? overrides.price : Number(priceDrafts[productId]);
    const draftName =
      overrides.name !== undefined ? overrides.name : (nameDrafts[productId] || "").trim();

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
      const res = await fetch(`${API_BASE_URL}/api/products/${encodeURIComponent(productId)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders()
        },
        body: JSON.stringify({
          name: draftName,
          price: draftPrice,
          ...(overrides.status ? { status: overrides.status } : {})
        })
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "Failed to update product");
        return;
      }
      setProducts((prev) =>
        prev.map((p) => (String(p.id) === String(productId) ? data.product : p))
      );
      showToast(`Updated ${data.product.name} (₹ ${data.product.price})`);
    } catch {
      alert("Error updating product");
    } finally {
      setSavingId("");
    }
  };

  const handleDeleteProduct = async (product) => {
    if (!window.confirm(`Delete "${product.name}" from menu?`)) return;

    try {
      const res = await fetch(`${API_BASE_URL}/api/products/${encodeURIComponent(product.id)}`, {
        method: "DELETE",
        headers: authHeaders()
      });
      if (!res.ok) {
        const data = await res.json();
        alert(data.message || "Delete failed");
        return;
      }
      setProducts((prev) => prev.filter((p) => String(p.id) !== String(product.id)));
      showToast(`Deleted ${product.name}`);
    } catch {
      alert("Error deleting product");
    }
  };

  const updateOrderStatus = async (orderId, nextStatus) => {
    try {
      const res = await fetch(`${API_BASE_URL}/api/orders/${encodeURIComponent(orderId)}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...authHeaders()
        },
        body: JSON.stringify({ status: nextStatus })
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.message || "Failed to update order");
        return;
      }
      setOrders((prev) =>
        prev.map((o) => (String(o.id) === String(orderId) ? data.order : o))
      );
      showToast(`Order ${orderId} marked as ${nextStatus}`);
    } catch {
      alert("Error updating order");
    }
  };

  // Search + Mode Filter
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

  // Today stats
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

  // Pagination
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
        <h2>Owner Login ☕</h2>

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
      </div>
    );
  }

  return (
    <div className="admin-container">
      {toast && <div className="toast">{toast}</div>}

      <div className="admin-header">
        <h2>Owner Dashboard ☕</h2>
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
          Products & Prices ({products.length})
        </button>
        <button
          type="button"
          className={`tab-btn ${activeTab === "orders" ? "active" : ""}`}
          onClick={() => setActiveTab("orders")}
        >
          Orders ({orders.length})
        </button>
      </div>

      {/* PRODUCTS & PRICE MANAGEMENT */}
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

            <button type="button" className="save-btn" onClick={fetchOrders}>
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
                      <span className={`mode-badge ${order.orderType}`}>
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
                          onChange={(e) => updateOrderStatus(order.id, e.target.value)}
                        >
                          <option value="New Order">New Order</option>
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
    </div>
  );
}

export default Admin;
