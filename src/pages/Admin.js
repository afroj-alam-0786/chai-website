import { Link } from "react-router-dom";
import { useEffect, useState } from "react";

const ADMIN_USERNAME = "admin@gmail.com";
const ADMIN_PASSWORD = "afroj@9918#";

function Admin() {

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  const [orders, setOrders] = useState([]);
  const [search, setSearch] = useState("");

  // 🔢 Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 5;

  // 🔐 LOGIN
  const handleLogin = (e) => {
    e.preventDefault();

    if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
      setIsLoggedIn(true);
      setError("");
    } else {
      setError("Invalid username or password");
    }
  };

  // 📦 FETCH DATA
  useEffect(() => {
    if (!isLoggedIn) return;

    fetch("https://docs.google.com/spreadsheets/d/1i4atMkFmMRCD74YRhYf2EBhsO_N8PGopdDjGABJqc94/gviz/tq?tqx=out:json&sheet=Form_Responses")
      .then(res => res.text())
      .then(text => {

        const json = JSON.parse(text.substring(47).slice(0, -2));
        const rows = json.table.rows;

        const data = rows.map((r, index) => ({
          rowIndex: index + 2,
          Name: r.c[1]?.v,
          Email: r.c[2]?.v,
          Mobile: r.c[3]?.v,
          Address: r.c[4]?.v,
          Table: r.c[5]?.v,
          "Order Type": r.c[6]?.v,
          Products: r.c[7]?.v,
          Total: Number(r.c[8]?.v || 0),
          Status: r.c[9]?.v || "New Order",
          Date: r.c[0]?.f
        }));

        setOrders(data);
      });

  }, [isLoggedIn]);

  // 🔍 SEARCH
  const filteredOrders = orders.filter(order =>
    order.Name?.toLowerCase().includes(search.toLowerCase()) ||
    order.Email?.toLowerCase().includes(search.toLowerCase()) ||
    order.Mobile?.toString().includes(search)
  );

  // 📊 TODAY CALCULATION
  const today = new Date();
  const todayString =
    (today.getMonth() + 1) + "/" +
    today.getDate() + "/" +
    today.getFullYear();

  const todayOrders = orders.filter(order => {
    if (!order.Date) return false;
    const orderDate = order.Date.split(" ")[0];
    return orderDate === todayString;
  });

  const totalOrdersToday = todayOrders.length;

  const totalDelivered = todayOrders.filter(
    o => o.Status === "Delivered"
  ).length;

  const totalAmount = todayOrders.reduce(
    (sum, o) => sum + o.Total,
    0
  );

  // 🚚 UPDATE STATUS
  const markDelivered = async (rowIndex) => {
    await fetch("https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        rowIndex: rowIndex,
        status: "Delivered"
      })
    });

    setOrders(prev =>
      prev.map(order =>
        order.rowIndex === rowIndex
          ? { ...order, Status: "Delivered" }
          : order
      )
    );
  };

  // 🔢 Pagination Logic
  const indexOfLastItem = currentPage * itemsPerPage;
  const indexOfFirstItem = indexOfLastItem - itemsPerPage;

  const currentOrders = filteredOrders.slice(
    indexOfFirstItem,
    indexOfLastItem
  );

  const totalPages = Math.ceil(filteredOrders.length / itemsPerPage);

  // 🔄 Reset page on search
  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  // 🔐 LOGIN UI
  if (!isLoggedIn) {
    return (
      <div className="login-container">

        <h2>Admin Login</h2>

        <form onSubmit={handleLogin}>
          <input
            type="text"
            placeholder="Username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />

          <input
            type="password"
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <button type="submit">Login</button>

          {error && <p style={{ color: "red" }}>{error}</p>}
        </form>

      </div>
    );
  }

  // 📊 ADMIN PANEL
  return (
    <div className="admin-container">

      <h2>📦 Daily Orders</h2>


      {/* 🔍 SEARCH */}
      <input
        type="text"
        placeholder="Search by name, email, mobile..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="search-box"
      />

      {/* 📊 STATS */}
      <div className="stats-box">
      <p>
        <a href="/active-orders">Active Orders</a>
        <a href="/add-product">Add Product</a>
      </p>
        <p>Total Orders Today: {totalOrdersToday}</p>
        <p>Delivered: {totalDelivered}</p>
        <p>Total Revenue: ₹ {totalAmount}</p>
        http://localhost:3000/active-orders
      </div>

      <table className="admin-table">

        <thead>
          <tr>
            <th>#</th>
            <th>Name</th>
            <th>Email</th>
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
          {currentOrders.map((order, index) => (
            <tr key={order.rowIndex}>

              <td>{indexOfFirstItem + index + 1}</td>

              <td>{order.Name}</td>
              <td>{order.Email}</td>
              <td>{order.Mobile}</td>
              <td>{order.Address}</td>
              <td>{order.Table}</td>
              <td>{order["Order Type"]}</td>
              <td>{order.Products}</td>
              <td>₹ {order.Total}</td>

              <td>
                {order.Status !== "Delivered" ? (
                  <button
                    className="new-btn"
                    onClick={() => markDelivered(order.rowIndex)}
                  >
                    {order.Status}
                  </button>
                ) : (
                  <span className="done-text">DELIVERED</span>
                )}
              </td>

            </tr>
          ))}
        </tbody>

      </table>

      {/* 🔢 PAGINATION */}
      <div className="pagination">

        <button
          disabled={currentPage === 1}
          onClick={() => setCurrentPage(currentPage - 1)}
        >
          Prev
        </button>

        {[...Array(totalPages)].map((_, i) => (
          <button
            key={i}
            className={currentPage === i + 1 ? "active" : ""}
            onClick={() => setCurrentPage(i + 1)}
          >
            {i + 1}
          </button>
        ))}

        <button
          disabled={currentPage === totalPages}
          onClick={() => setCurrentPage(currentPage + 1)}
        >
          Next
        </button>

      </div>

    </div>
  );
}

export default Admin;