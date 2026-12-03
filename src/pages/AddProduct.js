import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { API_BASE_URL, getAdminToken, setAdminToken } from "../api";

function AddProduct() {
  const [token, setToken] = useState(() => getAdminToken());
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [checkingAuth, setCheckingAuth] = useState(Boolean(getAdminToken()));

  const [loginForm, setLoginForm] = useState({ username: "", password: "" });
  const [loginError, setLoginError] = useState("");

  const [product, setProduct] = useState({
    id: "",
    name: "",
    price: "",
    status: "active",
    description: ""
  });

  const [image, setImage] = useState(null);
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) {
      setCheckingAuth(false);
      setIsAuthorized(false);
      return;
    }

    let cancelled = false;
    fetch(`${API_BASE_URL}/api/admin/verify`, {
      headers: { Authorization: `Bearer ${token}` }
    })
      .then((res) => {
        if (!res.ok) throw new Error("Unauthorized");
        return res.json();
      })
      .then(() => {
        if (!cancelled) setIsAuthorized(true);
      })
      .catch(() => {
        if (!cancelled) {
          setAdminToken("");
          setToken("");
          setIsAuthorized(false);
        }
      })
      .finally(() => {
        if (!cancelled) setCheckingAuth(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError("");

    try {
      const res = await fetch(`${API_BASE_URL}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(loginForm)
      });
      const data = await res.json();
      if (!res.ok) {
        setLoginError(data.message || "Invalid credentials");
        return;
      }
      setAdminToken(data.token);
      setToken(data.token);
      setIsAuthorized(true);
      setLoginForm({ username: "", password: "" });
    } catch {
      setLoginError("Backend server unreachable. Start node backend/server.js");
    }
  };

  const handleChange = (e) => {
    setProduct({
      ...product,
      [e.target.name]: e.target.value
    });
  };

  const handleImageChange = (e) => {
    setImage(e.target.files[0] || null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!image) {
      alert("Please select a product image");
      return;
    }

    setSubmitting(true);
    const formData = new FormData();
    if (product.id.trim()) {
      formData.append("id", product.id.trim());
    }
    formData.append("name", product.name);
    formData.append("price", product.price);
    formData.append("status", product.status);
    formData.append("description", product.description);
    formData.append("image", image);

    try {
      const response = await fetch(`${API_BASE_URL}/api/products`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`
        },
        body: formData
      });

      const data = await response.json();

      if (response.status === 401) {
        setAdminToken("");
        setToken("");
        setIsAuthorized(false);
        alert("Session expired. Please log in again.");
        return;
      }

      if (!response.ok) {
        alert(data.message || "Product add failed");
        return;
      }

      setMessage(data.message || "Product added successfully");

      setProduct({
        id: "",
        name: "",
        price: "",
        status: "active",
        description: ""
      });

      setImage(null);
      e.target.reset();

      setTimeout(() => {
        setMessage("");
      }, 3000);
    } catch (error) {
      console.log("FETCH ERROR:", error);
      alert("Fetch failed: " + error.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (checkingAuth) {
    return (
      <div className="login-container">
        <h2>Checking Owner Session...</h2>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="login-container">
        <h2>Owner Login Required ☕</h2>
        <form onSubmit={handleLogin}>
          <input
            type="text"
            placeholder="Owner Email"
            value={loginForm.username}
            onChange={(e) =>
              setLoginForm({ ...loginForm, username: e.target.value })
            }
            required
          />
          <input
            type="password"
            placeholder="Password"
            value={loginForm.password}
            onChange={(e) =>
              setLoginForm({ ...loginForm, password: e.target.value })
            }
            required
          />
          <button type="submit">Login to Add Products</button>
          {loginError && <p>{loginError}</p>}
        </form>
      </div>
    );
  }

  return (
    <div className="add-product-page">
      <div className="add-product-container">
        <div className="add-product-header">
          <h2>Add New Tea Product ☕</h2>
          <Link to="/admin" className="admin-link-btn">
            Manage Products & Prices
          </Link>
        </div>

        {message && <p className="success-message">{message}</p>}

        <form onSubmit={handleSubmit} className="add-product-form">
          <input
            type="text"
            name="id"
            placeholder="Product ID (optional, auto-generated if empty)"
            value={product.id}
            onChange={handleChange}
          />

          <input
            type="text"
            name="name"
            placeholder="Product Name (e.g. Elaichi Chai)"
            value={product.name}
            onChange={handleChange}
            required
          />

          <input
            type="number"
            min="1"
            name="price"
            placeholder="Product Price (₹)"
            value={product.price}
            onChange={handleChange}
            required
          />

          <input
            type="file"
            accept="image/*"
            onChange={handleImageChange}
            required
          />

          <select
            name="status"
            value={product.status}
            onChange={handleChange}
            required
          >
            <option value="active">active</option>
            <option value="inactive">inactive</option>
          </select>

          <textarea
            name="description"
            placeholder="Product Description (optional)"
            value={product.description}
            onChange={handleChange}
            rows="3"
          />

          <button type="submit" disabled={submitting}>
            {submitting ? "Adding Product..." : "Add Product"}
          </button>
        </form>
      </div>
    </div>
  );
}

export default AddProduct;
