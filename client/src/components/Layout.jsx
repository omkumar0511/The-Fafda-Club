import Header from "./Header.jsx";
import Footer from "./Footer.jsx";
import "./Layout.css";

export default function Layout({ children }) {
  return (
    <div className="site-wrapper">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <Header />
      <div id="main-content" className="site-content" tabIndex={-1}>
        {children}
      </div>
      <Footer />
    </div>
  );
}
