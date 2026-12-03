import { useState } from "react";
import { Link } from "react-router-dom";

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  const closeMenu = () => setMenuOpen(false);

  return (
    <nav className="navbar">
      <Link to="/" onClick={closeMenu}>
        <img src={`${process.env.PUBLIC_URL}/images/logo.png`} alt="logo" className="logo" />
      </Link>

      {/* Hamburger Icon */}
      <div
        className="menu-icon"
        onClick={() => setMenuOpen(!menuOpen)}
      >
        ☰
      </div>

      <ul className={menuOpen ? "nav-links active" : "nav-links"}>
        <li><Link to="/" onClick={closeMenu}>Home</Link></li>
        <li><Link to="/about" onClick={closeMenu}>About</Link></li>
        <li><Link to="/menu" onClick={closeMenu}>Menu</Link></li>
        <li><Link to="/contact" onClick={closeMenu}>Contact</Link></li>
        <li><Link to="/active-orders" onClick={closeMenu}>Active Orders</Link></li>
        <li><Link to="/admin" onClick={closeMenu}>Owner</Link></li>
      </ul>
    </nav>
  );
}

export default Navbar;
