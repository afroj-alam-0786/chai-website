import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  createProduct,
  getAdminToken,
  isGoogleSheetMode,
  loginAdmin,
  setAdminToken,
  verifyAdmin
} from "../api";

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
    description: "",
    imageUrl: ""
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
    verifyAdmin(token)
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
      const data = await loginAdmin(loginForm.username, loginForm.password);
      setAdminToken(data.token);
      setToken(data.token);
      setIsAuthorized(true);
      setLoginForm({ username: "", password: "" });
    } catch (err) {
      setLoginError(err.message || "Invalid credentials");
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

    if (!isGoogleSheetMode() && !image) {
      alert("Please select a product image");
      return;
    }

    setSubmitting(true);
    try {
      const data = await createProduct({
        token,
        id: product.id,
        name: product.name,
        price: product.price,
        status: product.status,
        description: product.description,
        imageFile: image,
        imageUrl: product.imageUrl
      });

      setMessage(data.message || "Product added successfully");

      setProduct({
        id: "",
        name: "",
        price: "",
        status: "active",
        description: "",
        imageUrl: ""
      });

      setImage(null);
      e.target.reset();

      setTimeout(() => {
        setMessage("");
      }, 3000);
    } catch (error) {
      if (error.status === 401) {
        setAdminToken("");
        setToken("");
        setIsAuthorized(false);
        alert("Session expired. Please log in again.");
        return;
      }
      alert(error.message || "Product add failed");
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
            required={!isGoogleSheetMode()}
          />

          {isGoogleSheetMode() && (
            <input
              type="url"
              name="imageUrl"
              placeholder="Or paste Image URL (optional if file selected)"
              value={product.imageUrl}
              onChange={handleChange}
            />
          )}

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
