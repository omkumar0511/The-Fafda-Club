import { useState } from "react";
import { siteInfo } from "../siteInfo.js";
import "./VisitPage.css";

export default function VisitPage() {
  const [form, setForm] = useState({ name: "", contact: "", message: "" });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ type: "", text: "" });
  const [isSending, setIsSending] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
    setStatus({ type: "", text: "" });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = "Please enter your name.";
    if (!form.contact.trim()) nextErrors.contact = "Please enter a phone number or email.";
    if (!form.message.trim()) {
      nextErrors.message = "Please enter a short message.";
    } else if (form.message.trim().length < 5) {
      nextErrors.message = "Message must be at least 5 characters.";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setStatus({ type: "", text: "" });
      return;
    }

    setErrors({});
    setIsSending(true);
    try {
      const res = await fetch("/api/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          contact: form.contact.trim(),
          message: form.message.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (data.fields) setErrors(data.fields);
        setStatus({
          type: "error",
          text: data.error || "Could not send message. Please try again later.",
        });
        return;
      }

      setForm({ name: "", contact: "", message: "" });
      setStatus({
        type: "success",
        text: "Thanks! Your message has been received.",
      });
    } catch {
      setStatus({
        type: "error",
        text: "Could not reach the server. Please try again when the server is running.",
      });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <main className="page-shell">
      <h1 className="page-title">Visit Us</h1>
      <p className="page-lead">
        Stop by the counter for morning pickup or send us a note below.
      </p>

      <div className="visit-grid">
        <section className="visit-panel" aria-labelledby="counter-details-heading">
          <h2 id="counter-details-heading">Counter Details</h2>
          <dl className="visit-details">
            <div>
              <dt>Address</dt>
              <dd>{siteInfo.address}</dd>
            </div>
            <div>
              <dt>Opening Hours</dt>
              <dd>
                {siteInfo.hours.map((line) => (
                  <span key={line} style={{ display: "block" }}>
                    {line}
                  </span>
                ))}
              </dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd>
                <a href={siteInfo.phoneHref}>{siteInfo.phone}</a>
              </dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd className="placeholder-tag">{siteInfo.email}</dd>
            </div>
          </dl>

          <div
            className="map-placeholder"
            role="region"
            aria-label="Map location placeholder"
          >
            <svg
              width="32"
              height="32"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z" />
              <circle cx="12" cy="11" r="2.2" />
            </svg>
            <p className="placeholder-tag">{siteInfo.mapLabel}</p>
          </div>
        </section>

        <section className="visit-panel" aria-labelledby="contact-form-heading">
          <h2 id="contact-form-heading">Send a Note</h2>
          <form className="contact-form" onSubmit={handleSubmit} noValidate>
            <div className="form-field">
              <label htmlFor="contact-name">Name</label>
              <input
                id="contact-name"
                name="name"
                type="text"
                value={form.name}
                onChange={handleChange}
                autoComplete="name"
                aria-invalid={Boolean(errors.name)}
              />
              {errors.name && <p className="form-error">{errors.name}</p>}
            </div>

            <div className="form-field">
              <label htmlFor="contact-info">Phone or email</label>
              <input
                id="contact-info"
                name="contact"
                type="text"
                value={form.contact}
                onChange={handleChange}
                aria-invalid={Boolean(errors.contact)}
              />
              {errors.contact && <p className="form-error">{errors.contact}</p>}
            </div>

            <div className="form-field">
              <label htmlFor="contact-message">Message</label>
              <textarea
                id="contact-message"
                name="message"
                value={form.message}
                onChange={handleChange}
                aria-invalid={Boolean(errors.message)}
              />
              {errors.message && <p className="form-error">{errors.message}</p>}
            </div>

            <button type="submit" className="btn-primary" disabled={isSending}>
              {isSending ? "Sending..." : "Send message"}
            </button>

            <div aria-live="polite">
              {status.text && (
                <p
                  className="form-status"
                  style={
                    status.type === "error"
                      ? { borderLeftColor: "var(--color-rust)" }
                      : undefined
                  }
                >
                  {status.text}
                </p>
              )}
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
