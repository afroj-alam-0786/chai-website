import { useEffect, useState } from "react";
import emailjs from "@emailjs/browser";
import { menuData as fallbackMenu } from "../data.js";
import {
  createOrder,
  fetchActiveProducts,
  getImageUrl,
  getStaticImageUrl
} from "../api.js";

function Menu() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [backendOffline, setBackendOffline] = useState(false);

  const [cart, setCart] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [orderType, setOrderType] = useState("restaurant");

  const [customer, setCustomer] = useState({
    name: "",
    email: "",
    mobile: "",
    address: "",
    table: ""
  });

  const showMsg = (text) => {
    setMessage(text);
    setTimeout(() => setMessage(""), 3000);
  };

  useEffect(() => {
    let cancelled = false;

    const loadProducts = async () => {
      try {
        const data = await fetchActiveProducts();
        if (!cancelled) {
          setProducts(data);
          setBackendOffline(false);
          setCart((prevCart) =>
            prevCart
              .map((cartItem) => {
                const live = data.find((p) => String(p.id) === String(cartItem.id));
                return live ? { ...cartItem, name: live.name, price: live.price } : null;
              })
              .filter(Boolean)
          );
        }
      } catch {
        if (!cancelled) {
          setProducts(fallbackMenu);
          setBackendOffline(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadProducts();
    return () => {
      cancelled = true;
    };
  }, []);

  const addToCart = (item) => {
    const exist = cart.find((p) => String(p.id) === String(item.id));

    if (exist) {
      setCart(
        cart.map((p) =>
          String(p.id) === String(item.id) ? { ...p, qty: p.qty + 1 } : p
        )
      );
    } else {
      setCart([...cart, { ...item, qty: 1 }]);
    }

    showMsg(`${item.name} added to cart`);
  };

  const increase = (id) => {
    setCart(
      cart.map((p) =>
        String(p.id) === String(id) ? { ...p, qty: p.qty + 1 } : p
      )
    );
  };

  const decrease = (id) => {
    setCart(
      cart
        .map((p) =>
          String(p.id) === String(id) ? { ...p, qty: p.qty - 1 } : p
        )
        .filter((p) => p.qty > 0)
    );
  };

  const removeItem = (id) => {
    setCart(cart.filter((p) => String(p.id) !== String(id)));
  };

  const clearCart = () => {
    setCart([]);
  };

  const total = cart.reduce((t, p) => t + p.price * p.qty, 0);

  const handleChange = (e) => {
    setCustomer({ ...customer, [e.target.name]: e.target.value });
  };

  const handleOrderTypeChange = (type) => {
    setOrderType(type);

    if (type === "restaurant") {
      setCustomer((prev) => ({ ...prev, mobile: "", address: "" }));
    }

    if (type === "home") {
      setCustomer((prev) => ({ ...prev, table: "" }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (cart.length === 0) return;

    setSubmitting(true);
    const productsSummary = cart.map((p) => `${p.name} x${p.qty}`).join(", ");

    try {
      const data = await createOrder({
        name: customer.name,
        email: customer.email,
        mobile: customer.mobile,
        address: customer.address,
        table: customer.table,
        orderType,
        items: cart.map((item) => ({
          id: item.id,
          name: item.name,
          qty: item.qty
        }))
      });

      const orderTotal = data.order?.total ?? total;
      const modeLabel = orderType === "restaurant" ? "Restaurant" : "Home Delivery";
      const locationInfo =
        orderType === "restaurant"
          ? `Table: ${customer.table}`
          : `Mobile: ${customer.mobile}, Address: ${customer.address}`;

      let emailSent = false;
      let emailErrorMsg = "";
      try {
        await emailjs.send(
          "service_azvkc0b",
          "template_0sxnue9",
          {
            title: `${modeLabel} Order - ${customer.name}`,
            time: new Date().toLocaleString(),
            message: `${productsSummary} | ${locationInfo} | Total: ₹ ${orderTotal}`,
            name: customer.name,
            email: customer.email.trim() || "developer.afroj786@gmail.com",
            mobile: customer.mobile,
            address: customer.address,
            table: customer.table,
            orderType,
            product: productsSummary,
            total: orderTotal
          },
          "jGxGnPwRSLdXP0pqr"
        );
        emailSent = true;
      } catch (emailErr) {
        console.log("EmailJS warning:", emailErr);
        emailErrorMsg = emailErr?.text || emailErr?.message || "Email failed";
      }

      setShowForm(false);
      setCart([]);
      setCustomer({
        name: "",
        email: "",
        mobile: "",
        address: "",
        table: ""
      });

      showMsg(
        emailSent
          ? `Order ${data.order?.id || ""} placed (${modeLabel}) & email sent!`
          : `Order ${data.order?.id || ""} placed (${modeLabel}), email failed: ${emailErrorMsg}`
      );
    } catch (err) {
      alert(
        err.message ||
          "Unable to connect to server. Please configure Google Sheet API or start the backend."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="menu-container">
      <h2 className="menu-title">Our Special Menu ☕</h2>

      {/* ORDER MODE SELECTOR */}
      <div className="mode-selector">
        <button
          type="button"
          className={`mode-btn ${orderType === "restaurant" ? "active" : ""}`}
          onClick={() => handleOrderTypeChange("restaurant")}
        >
          🍽️ Restaurant Mode (Dine-In)
        </button>
        <button
          type="button"
          className={`mode-btn ${orderType === "home" ? "active" : ""}`}
          onClick={() => handleOrderTypeChange("home")}
        >
          🏠 Home Delivery Mode
        </button>
      </div>

      <p className="mode-hint">
        {orderType === "restaurant"
          ? "Ordering at our tea shop — you'll enter your table number at checkout."
          : "Ordering from home — you'll enter your mobile number and delivery address at checkout."}
      </p>

      {backendOffline && (
        <p className="offline-banner">
          Google Sheet API is not connected yet — showing default menu. Open{" "}
          <strong>Owner</strong> to paste your Google Apps Script Web App URL.
        </p>
      )}

      {message && <div className="toast">{message}</div>}

      {/* MENU */}
      {loading ? (
        <p>Loading menu...</p>
      ) : products.length === 0 ? (
        <p>No products available right now.</p>
      ) : (
        <div className="menu-grid">
          {products.map((item) => (
            <div key={item.id} className="menu-card">
              <img
                src={
                  backendOffline
                    ? getStaticImageUrl(item.image)
                    : getImageUrl(item.image)
                }
                alt={item.name}
              />
              <h3>{item.name}</h3>
              {item.description && (
                <p className="menu-desc">{item.description}</p>
              )}
              <p>₹ {item.price}</p>
              <button onClick={() => addToCart(item)}>Add To Cart</button>
            </div>
          ))}
        </div>
      )}

      {/* CART */}
      <div className="cart-container">
        <h2>
          Cart ({orderType === "restaurant" ? "Restaurant Mode" : "Home Mode"})
        </h2>

        {cart.length === 0 && <p>Your cart is empty</p>}

        {cart.map((item) => (
          <div key={item.id} className="cart-item">
            <div className="cart-name">{item.name}</div>

            <div className="cart-qty">
              <button onClick={() => decrease(item.id)}>-</button>
              <span>{item.qty}</span>
              <button onClick={() => increase(item.id)}>+</button>
            </div>

            <div className="cart-price">₹ {item.price * item.qty}</div>

            <button className="remove-btn" onClick={() => removeItem(item.id)}>
              Remove
            </button>
          </div>
        ))}

        {cart.length > 0 && (
          <>
            <div className="cart-total">Total ₹ {total}</div>

            <div className="cart-actions">
              <button
                className="checkout-btn"
                onClick={() => setShowForm(true)}
              >
                Checkout
              </button>

              <button className="clear-btn" onClick={clearCart}>
                Clear Cart
              </button>
            </div>
          </>
        )}
      </div>

      {/* CHECKOUT FORM */}
      {showForm && (
        <div className="popup">
          <div className="popup-content">
            <h3>
              {orderType === "restaurant"
                ? "Restaurant Order"
                : "Home Delivery Order"}
            </h3>

            <form onSubmit={handleSubmit}>
              <input
                name="name"
                placeholder="Your Name"
                value={customer.name}
                onChange={handleChange}
                required
              />

              <input
                type="email"
                name="email"
                placeholder="Email (optional, for receipt)"
                value={customer.email}
                onChange={handleChange}
              />

              <select
                value={orderType}
                onChange={(e) => handleOrderTypeChange(e.target.value)}
              >
                <option value="restaurant">Restaurant Mode (Table)</option>
                <option value="home">Home Delivery Mode</option>
              </select>

              {orderType === "restaurant" && (
                <input
                  name="table"
                  placeholder="Table Number (e.g. T-4)"
                  value={customer.table}
                  onChange={handleChange}
                  required
                />
              )}

              {orderType === "home" && (
                <>
                  <input
                    name="mobile"
                    placeholder="Mobile Number"
                    value={customer.mobile}
                    onChange={handleChange}
                    required
                  />

                  <textarea
                    name="address"
                    placeholder="Full Delivery Address"
                    value={customer.address}
                    onChange={handleChange}
                    required
                  />
                </>
              )}

              <div className="form-buttons">
                <button
                  type="submit"
                  className="confirm-btn"
                  disabled={submitting}
                >
                  {submitting ? "Placing Order..." : `Confirm Order (₹ ${total})`}
                </button>

                <button
                  type="button"
                  className="cancel-btn"
                  onClick={() => setShowForm(false)}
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

export default Menu;
