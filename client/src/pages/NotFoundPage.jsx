import { Link } from "react-router-dom";
import PageMeta from "../components/PageMeta.jsx";

export default function NotFoundPage() {
  return (
    <main className="page-shell">
      <PageMeta
        title="Page Not Found"
        description="The page you are looking for could not be found on The Fafda Club."
        noIndex
      />
      <h1 className="page-title">404 — Page Not Found</h1>
      <p className="page-lead">
        We could not find that page at the counter. Head back to the platter or check the rate board.
      </p>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
        <Link to="/" className="btn-primary">
          Back to Home
        </Link>
        <Link to="/menu" className="btn-secondary">
          View Menu
        </Link>
      </div>
    </main>
  );
}
