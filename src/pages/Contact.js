function Contact() {
  return (
  <div className="contact-container">
        <div className="contact-card">
  <h2>Our Branches ☕</h2>

  <div className="branch-grid">
    <div className="branch-card">
      <h3>Delhi Branch</h3>
      <p>
                  <strong>📍 Address:</strong><br />
                  Masjid Wali Gali,<br /> Block D,
                  New Ashok Nagar, New Delhi - 110096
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






        <form className="contact-form">
          <input type="text" placeholder="Your Name" required />
          <input type="text" placeholder="Mobile" required />
          <textarea placeholder="Your Message" rows="4" required></textarea>
          <button type="submit">Send Message</button>
        </form>

      </div>
    </div>
  );
}

export default Contact;