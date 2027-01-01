import { Link } from "react-router-dom";
import { siteInfo } from "../siteInfo.js";

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div>
          <p className="footer-brand">The Fafda Club</p>
          <p className="footer-note">
            A Gujarati farsan counter dedicated to the complete fafda plate,
            served alongside warm jalebi and classic accompaniments.
          </p>
        </div>

        <div>
          <h2 className="footer-heading">Pages</h2>
          <ul className="footer-links">
            <li><Link to="/">Home</Link></li>
            <li><Link to="/menu">Menu</Link></li>
            <li><Link to="/story">Our Story</Link></li>
            <li><Link to="/visit">Visit</Link></li>
            <li><Link to="/cart">Cart</Link></li>
            <li><Link to="/admin">Owner</Link></li>
          </ul>
        </div>

        <div className="footer-placeholders">
          <h2 className="footer-heading">Counter details</h2>
          <p>{siteInfo.address}</p>
          {siteInfo.hours.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <p>
            <a href={siteInfo.phoneHref} style={{ color: "inherit", textDecoration: "none" }}>
              {siteInfo.phone}
            </a>
          </p>
        </div>
      </div>

      <div className="footer-bottom">
        <p>© {new Date().getFullYear()} The Fafda Club. Counter details are sample data.</p>
      </div>
    </footer>
  );
}
