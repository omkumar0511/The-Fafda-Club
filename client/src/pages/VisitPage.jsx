import { useState } from "react";
import { VISIT_INFO } from "../data/siteData.js";
import "./VisitPage.css";

export default function VisitPage() {
  const [form, setForm] = useState({ name: "", contact: "", message: "" });
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setErrors((prev) => ({ ...prev, [name]: "" }));
    setSubmitted(false);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!form.name.trim()) nextErrors.name = "Please enter your name.";
    if (!form.contact.trim()) nextErrors.contact = "Please enter a phone number or email.";
    if (!form.message.trim()) nextErrors.message = "Please enter a short message.";

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setSubmitted(false);
      return;
    }

    setErrors({});
    setSubmitted(true);
    setForm({ name: "", contact: "", message: "" });
  };

  return (
    <main className="page-shell">
      <h1 className="page-title">Visit Us</h1>
      <p className="page-lead">
        Shop address, phone, and morning pickup hours below are placeholders until final
        counter details are confirmed.
      </p>

      <div className="visit-grid">
        <section className="visit-panel" aria-labelledby="counter-details-heading">
          <h2 id="counter-details-heading">Counter Details</h2>
          <dl className="visit-details">
            <div>
              <dt>Address</dt>
              <dd className="placeholder-tag">{VISIT_INFO.address}</dd>
            </div>
            <div>
              <dt>Opening Hours</dt>
              <dd className="placeholder-tag">{VISIT_INFO.hours}</dd>
            </div>
            <div>
              <dt>Phone</dt>
              <dd className="placeholder-tag">{VISIT_INFO.phone}</dd>
            </div>
            <div>
              <dt>Email</dt>
              <dd className="placeholder-tag">{VISIT_INFO.email}</dd>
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
            <p className="placeholder-tag">{VISIT_INFO.mapLabel}</p>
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

            <button type="submit" className="btn-primary">
              Send message
            </button>

            <p className="form-note">
              Form UI only — messages are not sent yet in Phase 2.
            </p>

            <div aria-live="polite">
              {submitted && (
                <p className="form-status">
                  Thanks! This is a preview form for Phase 2 — your message was validated
                  locally and was not sent.
                </p>
              )}
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}
