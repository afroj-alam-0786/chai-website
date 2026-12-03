import { useEffect, useState } from "react";
import { API_BASE_URL } from "../api";

function ActiveOrders() {
  const [orders, setOrders] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const fetchOrders = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/orders/active`);
        if (!res.ok) throw new Error("Failed to load active orders");
        const data = await res.json();
        if (!cancelled) {
          setOrders(data);
          setError("");
        }
      } catch {
        if (!cancelled) {
          setError("Unable to reach backend server.");
        }
      }
    };

    fetchOrders();
    const interval = setInterval(fetchOrders, 5000);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  return (
    <div className="admin-container">
      <h2>🔥 Active Orders (Today)</h2>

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
                  <span className={`mode-badge ${o.orderType}`}>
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
                  <span className="new-btn">{o.status}</span>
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
