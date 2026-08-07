document.addEventListener("click", (event) => {
  const target = event.target instanceof Element
    ? event.target.closest("[data-pdf-open]")
    : null;
  if (!(target instanceof HTMLAnchorElement)) return;

  const href = target.getAttribute("href");
  if (!href || href === "#") return;
  event.preventDefault();
  document.documentElement.classList.add("pdf-is-loading");
  requestAnimationFrame(() => window.location.assign(href));
});
