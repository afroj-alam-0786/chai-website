import { useState } from "react";

function AddProduct() {
  const [product, setProduct] = useState({
    id: "",
    name: "",
    price: "",
    status: "active",
    description: ""
  });

  const [image, setImage] = useState(null);
  const [message, setMessage] = useState("");

  const API_URL = "http://127.0.0.1:5000/upload-product";

  const handleChange = (e) => {
    setProduct({
      ...product,
      [e.target.name]: e.target.value
    });
  };

  const handleImageChange = (e) => {
    setImage(e.target.files[0]);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!image) {
      alert("Please select product image");
      return;
    }

    const formData = new FormData();

    formData.append("id", product.id);
    formData.append("name", product.name);
    formData.append("price", product.price);
    formData.append("status", product.status);
    formData.append("description", product.description);
    formData.append("image", image);

    try {
      const response = await fetch(API_URL, {
        method: "POST",
        body: formData
      });

      const data = await response.json();

      if (!response.ok) {
        alert(data.message || "Product add failed");
        return;
      }

      setMessage(data.message || "Product added successfully");

      alert("Product added successfully");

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
    }
  };

  return (
    <div className="add-product-container">
      <h2>Add Product</h2>

      {message && <p className="success-message">{message}</p>}

      <form onSubmit={handleSubmit} className="add-product-form">
        <input
          type="text"
          name="id"
          placeholder="Product Id"
          value={product.id}
          onChange={handleChange}
          required
        />

        <input
          type="text"
          name="name"
          placeholder="Product Name"
          value={product.name}
          onChange={handleChange}
          required
        />

        <input
          type="number"
          name="price"
          placeholder="Product Price"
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
          <option value="deleted">deleted</option>
        </select>

        <textarea
          name="description"
          placeholder="Product Description"
          value={product.description}
          onChange={handleChange}
        />

        <button type="submit">Add Product</button>
      </form>
    </div>
  );
}

export default AddProduct;