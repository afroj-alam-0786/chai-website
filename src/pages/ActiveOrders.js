import { useEffect, useState } from "react";

function ActiveOrders() {

  const [orders, setOrders] = useState([]);

  useEffect(() => {

    const parseDate = (value) => {
      if (!value) return null;

      if (typeof value === "string" && value.startsWith("Date(")) {
        const nums = value.match(/\d+/g).map(Number);
        return new Date(nums[0], nums[1], nums[2], nums[3], nums[4], nums[5]);
      }

      return new Date(value);
    };

    const fetchOrders = () => {

      fetch("https://docs.google.com/spreadsheets/d/1i4atMkFmMRCD74YRhYf2EBhsO_N8PGopdDjGABJqc94/gviz/tq?tqx=out:json&sheet=Form_Responses")
        .then(res => res.text())
        .then(text => {

          const json = JSON.parse(text.substring(47).slice(0, -2));
          const rows = json.table.rows;

          const now = new Date();

          const data = rows
            .map((r, index) => {

              const rawTime = r.c[0]?.v;
              const date = parseDate(rawTime);

              return {
                rowIndex: index + 2,
                timestamp: date,
                Name: r.c[1]?.v,
                Mobile: r.c[3]?.v,
                Address: r.c[4]?.v,
                Table: r.c[5]?.v,
                OrderType: r.c[6]?.v,
                Products: r.c[7]?.v,
                Total: r.c[8]?.v,
                Status: r.c[9]?.v || "New Order"
              };
            })
            .filter(order => {

              if (!order.timestamp) return false;

              // ✅ SAME DAY CHECK
              const isToday =
                order.timestamp.getDate() === now.getDate() &&
                order.timestamp.getMonth() === now.getMonth() &&
                order.timestamp.getFullYear() === now.getFullYear();

              return isToday && order.Status !== "Delivered";
            });

          console.log("FILTERED ORDERS:", data);

          setOrders(data);
        });
    };

    fetchOrders();
    const interval = setInterval(fetchOrders, 5000);

    return () => clearInterval(interval);

  }, []);

  return (
    <div className="admin-container">

      <h2>🔥 Active Orders (Today)</h2>

      {orders.length === 0 ? (
        <p>No active orders</p>
      ) : (
        <table className="admin-table">

          <thead>
            <tr>
              <th>#</th>
              <th>Name</th>
              <th>Mobile</th>
               <th>Address</th>
               <th>Table</th>
               <th>Order Type</th>
              <th>Products</th>
              <th>Total</th>
              <th>Status</th>
            </tr>
          </thead>

          <tbody>
            {orders.map((o, i) => (
              <tr key={o.rowIndex}>
                <td>{i + 1}</td>
                <td>{o.Name}</td>
                <td>{o.Mobile}</td>
                <td>{o.Address}</td>
                <td>{o.Table}</td>
                <td>{o.OrderType}</td>
                <td>{o.Products}</td>
                <td>₹ {o.Total}</td>
                <td>
                  <span className="new-btn">{o.Status}</span>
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