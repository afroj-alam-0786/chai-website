import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  fetchActiveOrders,
  getAdminToken,
  setAdminToken,
  updateOrderStatus,
  verifyAdmin
} from "../api";

function ActiveOrders() {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [updatingId, setUpdatingId] = useState("");
  const [token, setToken] = useState(() => getAdminToken());
  const [isOwner, setIsOwner] = useState(false);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  useEffect(() => {
    if (!token) {
      setIsOwner(false);
      return;
    }

    let cancelled = false;
    verifyAdmin(token)
      .then(() => {
        if (!cancelled) setIsOwner(true);
      })
      .catch(() => {
        if (!cancelled) {
          setAdminToken("");
          setToken("");
          setIsOwner(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const loadOrders = useCallback(async () => {
    try {
      const data = await fetchActiveOrders();
      setOrders(data);
      setError("");
    } catch {
      setError(
        "Unable to load active orders. Connect your Google Sheet Web App URL in Owner settings."
      );
    }
  }, []);

  useEffect(() => {
    loadOrders();
    const interval = setInterval(loadOrders, 5000);
    return () => clearInterval(interval);
  }, [loadOrders]);

  const handleStatusChange = async (orderId, nextStatus) => {
    if (!token) return;
    setUpdatingId(String(orderId));
    try {
      await updateOrderStatus(token, orderId, nextStatus);
      if (nextStatus === "Delivered" || nextStatus === "Cancelled") {
        setOrders((prev) => prev.filter((o) => String(o.id) !== String(orderId)));
      } else {
        setOrders((prev) =>
          prev.map((o) =>
            String(o.id) === String(orderId) ? { ...o, status: nextStatus } : o
          )
        );
      }
      showToast(`Order ${orderId} updated to ${nextStatus}`);
    } catch (err) {
      if (err.status === 401) {
        setAdminToken("");
        setToken("");
        setIsOwner(false);
      }
      alert(err.message || "Failed to update order status");
    } finally {
      setUpdatingId("");
    }
  };

  return (
    <div className="admin-container">
      {toast && <div className="toast">{toast}</div>}

      <div className="admin-header">
        <h2>🔥 Active Orders (Today)</h2>
        <div className="admin-nav-actions">
          {!isOwner ? (
            <Link to="/admin" className="admin-link-btn">
              Owner Login to Update Status
            </Link>
          ) : (
            <Link to="/admin" className="admin-link-btn secondary">
              Owner Dashboard
            </Link>
          )}
        </div>
      </div>

      {error && <p className="offline-banner">{error}</p>}

      {orders.length === 0 ? (
        <p className="empty-state">No active orders</p>
      ) : (
        <table className="admin-table">
          <thead>
            <tr>
              <th>#</th>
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
            {orders.map((o, i) => (
              <tr key={o.id}>
                <td>{i + 1}</td>
                <td>{o.id}</td>
                <td>{o.name}</td>
                <td>
                  <span className={`mode-badge mode-${o.orderType}`}>
                    {o.orderType === "restaurant" ? "Restaurant" : "Home"}
                  </span>
                </td>
                <td>
                  {o.orderType === "restaurant"
                    ? `Table: ${o.table}`
                    : `${o.mobile} | ${o.address}`}
                </td>
                <td>{o.products}</td>
                <td>₹ {o.total}</td>
                <td>
                  {isOwner ? (
                    <div className="action-cell">
                      <select
                        className="status-select"
                        value={o.status}
                        disabled={updatingId === String(o.id)}
                        onChange={(e) => handleStatusChange(o.id, e.target.value)}
                      >
                        <option value="New Order">New Order</option>
                        <option value="Pending">Pending</option>
                        <option value="Preparing">Preparing</option>
                        <option value="Ready">Ready</option>
                        <option value="Delivered">Delivered</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                      <button
                        type="button"
                        className="save-btn"
                        disabled={updatingId === String(o.id)}
                        onClick={() => handleStatusChange(o.id, "Delivered")}
                      >
                        Delivered
                      </button>
                    </div>
                  ) : (
                    <span className="new-btn">{o.status}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

export default ActiveOrders;
