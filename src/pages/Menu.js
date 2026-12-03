import { useState } from "react";
import { menuData } from "../data.js";
import emailjs from "@emailjs/browser";

function Menu() {

  const [cart, setCart] = useState([]);
  const [showForm, setShowForm] = useState(false);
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
    setTimeout(() => setMessage(""), 2000);
  };

  const addToCart = (item) => {
    const exist = cart.find(p => p.id === item.id);

    if (exist) {
      setCart(cart.map(p =>
        p.id === item.id ? { ...p, qty: p.qty + 1 } : p
      ));
    } else {
      setCart([...cart, { ...item, qty: 1 }]);
    }

    showMsg(`${item.name} added to cart`);
  };

  const increase = (id) => {
    setCart(cart.map(p =>
      p.id === id ? { ...p, qty: p.qty + 1 } : p
    ));
  };

  const decrease = (id) => {
    setCart(
      cart.map(p =>
        p.id === id ? { ...p, qty: p.qty - 1 } : p
      ).filter(p => p.qty > 0)
    );
  };

  const removeItem = (id) => {
    setCart(cart.filter(p => p.id !== id));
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
      setCustomer({ ...customer, mobile: "", address: "" });
    }

    if (type === "home") {
      setCustomer({ ...customer, table: "" });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const products = cart.map(p => `${p.name} x${p.qty}`).join(", ");

    try {
      const formData = new FormData();

      // Google Form Entry IDs
      formData.append("entry.150111258", customer.name);       // Name
      formData.append("entry.789277842", customer.email);      // Email
      formData.append("entry.312034536", customer.mobile);     // Mobile
      formData.append("entry.1703090026", customer.address);   // Address
      formData.append("entry.2066540069", customer.table);     // Table
      formData.append("entry.467535634", orderType);           // Order Type
      formData.append("entry.266986643", products);            // Products
      formData.append("entry.1871733710", total);              // Total
      formData.append("entry.818826125", "New Order");         // Status

      await fetch(
        "https://docs.google.com/forms/d/e/1FAIpQLSf2IU3_IO4NO9lQptnv-HukI9sbb_nbbOH8kJloZBpG0HQhQA/formResponse",
        {
          method: "POST",
          mode: "no-cors",
          body: formData
        }
      );

      await emailjs.send(
        "service_szjclhc",
        "template_zfly35j",
        {
          name: customer.name,
          email: customer.email,
          mobile: customer.mobile,
          address: customer.address,
          table: customer.table,
          orderType: orderType,
          product: products,
          total: total
        },
        "ByOTNmExEEpGWkkCj"
      );

      setShowForm(false);
      setCart([]);

      setCustomer({
        name: "",
        email: "",
        mobile: "",
        address: "",
        table: ""
      });

      showMsg("Order Placed Successfully");

    } catch (err) {
      console.log(err);
      alert("Error");
    }
  };

  return (
    <div className="menu-container">

      <h2 className="menu-title">Our Special Menu ☕</h2>

      {message && <div className="toast">{message}</div>}

      {/* MENU */}
      <div className="menu-grid">
        {menuData.map(item => (
          <div key={item.id} className="menu-card">
            <img src={item.image} alt={item.name} />
            <h3>{item.name}</h3>
            <p>₹ {item.price}</p>
            <button onClick={() => addToCart(item)}>Add To Cart</button>
          </div>
        ))}
      </div>

      {/* CART */}
      <div className="cart-container">

        <h2>Cart</h2>

        {cart.length === 0 && <p>Your cart is empty</p>}

        {cart.map(item => (
          <div key={item.id} className="cart-item">

            <div className="cart-name">{item.name}</div>

            <div className="cart-qty">
              <button onClick={() => decrease(item.id)}>-</button>
              <span>{item.qty}</span>
              <button onClick={() => increase(item.id)}>+</button>
            </div>

            <div className="cart-price">
              ₹ {item.price * item.qty}
            </div>

            <button className="remove-btn" onClick={() => removeItem(item.id)}>
              Remove
            </button>

          </div>
        ))}

        {cart.length > 0 && (
          <>
            <div className="cart-total">Total ₹ {total}</div>

            <div className="cart-actions">
              <button className="checkout-btn" onClick={() => setShowForm(true)}>
                Checkout
              </button>

              <button className="clear-btn" onClick={clearCart}>
                Clear Cart
              </button>
            </div>
          </>
        )}
      </div>

      {/* FORM */}
      {showForm && (
        <div className="popup">
          <div className="popup-content">

            <form onSubmit={handleSubmit}>

              <input
                name="name"
                placeholder="Name"
                value={customer.name}
                onChange={handleChange}
                required
              />

              <input
                name="email"
                placeholder="Email"
                value={customer.email}
                onChange={handleChange}
                required
              />

              <select
                value={orderType}
                onChange={(e) => handleOrderTypeChange(e.target.value)}
              >
                <option value="restaurant">Restaurant</option>
                <option value="home">Home</option>
              </select>

              {orderType === "restaurant" && (
                <input
                  name="table"
                  placeholder="Table"
                  value={customer.table}
                  onChange={handleChange}
                  required
                />
              )}

              {orderType === "home" && (
                <>
                  <input
                    name="mobile"
                    placeholder="Mobile"
                    value={customer.mobile}
                    onChange={handleChange}
                    required
                  />

                  <textarea
                    name="address"
                    placeholder="Address"
                    value={customer.address}
                    onChange={handleChange}
                    required
                  />
                </>
              )}

              <div className="form-buttons">

                <button type="submit" className="confirm-btn">
                  Confirm Order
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