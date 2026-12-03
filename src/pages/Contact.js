import { useState } from "react";
import { API_BASE_URL } from "../api";

function Contact() {
  const [form, setForm] = useState({ name: "", mobile: "", message: "" });
  const [status, setStatus] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setStatus("");

    try {
      const res = await fetch(`${API_BASE_URL}/api/contact`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      const data = await res.json();
      if (!res.ok) {
        setStatus(data.message || "Failed to send message");
        return;
      }
      setStatus(data.message || "Thank you! Your message has been sent.");
      setForm({ name: "", mobile: "", message: "" });
    } catch {
      setStatus("Could not connect to server. Please try again later.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="contact-container">
      <div className="contact-card">
        <h2>Our Branches ☕</h2>

        <div className="branch-grid">
          <div className="branch-card">
            <h3>Delhi Branch</h3>
            <p>
              <strong>📍 Address:</strong>
              <br />
              Masjid Wali Gali,
              <br /> Block D, New Ashok Nagar, New Delhi - 110096
            </p>
            <p>📞 9876543210</p>
            <p>📧 desicp@gmail.com</p>
          </div>

          <div className="branch-card">
            <h3>Mumbai Branch</h3>
            <p>Andheri East</p>
            <p>📞 9123456780</p>
          </div>
        </div>

        <form className="contact-form" onSubmit={handleSubmit}>
          <input
            type="text"
            placeholder="Your Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <input
            type="text"
            placeholder="Mobile"
            value={form.mobile}
            onChange={(e) => setForm({ ...form, mobile: e.target.value })}
            required
          />
          <textarea
            placeholder="Your Message"
            rows="4"
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            required
          ></textarea>
          <button type="submit" disabled={submitting}>
            {submitting ? "Sending..." : "Send Message"}
          </button>
          {status && <p className="contact-status">{status}</p>}
        </form>
      </div>
    </div>
  );
}

export default Contact;
