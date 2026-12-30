"use client";

/* The icon and the label both follow html[data-theme] in CSS, so the button is
 * right from the first paint, before React has loaded. */
export default function ThemeToggle() {
  const toggle = () => {
    const root = document.documentElement;
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    root.setAttribute("data-theme", next);
    try {
      localStorage.setItem("theme", next);
    } catch {
      /* Storage can be blocked; the choice then lasts until the page closes. */
    }
  };

  return (
    <button type="button" className="theme-toggle" onClick={toggle}>
      <svg viewBox="0 0 20 20" className="when-light" aria-hidden="true">
        <path d="M16.6 12.3A7 7 0 0 1 7.7 3.4a7 7 0 1 0 8.9 8.9Z" />
      </svg>
      <svg viewBox="0 0 20 20" className="when-dark" aria-hidden="true">
        <circle cx="10" cy="10" r="3.6" />
        <path d="M10 1.8v2M10 16.2v2M1.8 10h2M16.2 10h2M4.2 4.2l1.4 1.4M14.4 14.4l1.4 1.4M15.8 4.2l-1.4 1.4M5.6 14.4l-1.4 1.4" />
      </svg>
      <span className="sr-only when-light">Use the dark theme</span>
      <span className="sr-only when-dark">Use the light theme</span>
    </button>
  );
}
