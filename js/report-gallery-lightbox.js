(function () {
  const gallery = document.querySelector("section[aria-labelledby='gal-h'] .gallery");
  const lightbox = document.getElementById("galleryLightbox");
  if (!gallery || !lightbox) return;

  const lightboxPanel = lightbox.querySelector(".gallery-lightbox-panel");
  const lightboxImg = lightbox.querySelector("img");
  const lightboxTitle = lightbox.querySelector(".gallery-lightbox-title");
  const lightboxPrev = lightbox.querySelector("[data-lightbox-prev]");
  const lightboxNext = lightbox.querySelector("[data-lightbox-next]");

  let slides = [];
  let lightboxIndex = 0;
  let touchStartX = 0;
  let touchStartY = 0;

  function collectSlides() {
    return Array.from(gallery.querySelectorAll("figure"))
      .map(function (fig) {
        const img = fig.querySelector("img");
        const cap = fig.querySelector("figcaption");
        return {
          src: img ? img.currentSrc || img.src : "",
          label:
            (cap && cap.textContent.trim()) ||
            (img && img.alt) ||
            "Boarding life at TACS",
        };
      })
      .filter(function (slide) {
        return slide.src;
      });
  }

  function updateNavUi() {
    const multi = slides.length > 1;
    if (lightboxPrev) {
      lightboxPrev.disabled = !multi;
      lightboxPrev.hidden = !multi;
    }
    if (lightboxNext) {
      lightboxNext.disabled = !multi;
      lightboxNext.hidden = !multi;
    }
  }

  function showSlide(index) {
    if (!lightboxImg || !slides.length) return;
    const total = slides.length;
    lightboxIndex = ((index % total) + total) % total;
    const slide = slides[lightboxIndex];
    lightboxImg.src = slide.src;
    lightboxImg.alt = slide.label;
    if (lightboxTitle) lightboxTitle.textContent = slide.label;
    updateNavUi();
  }

  function stepLightbox(delta) {
    if (slides.length < 2) return;
    showSlide(lightboxIndex + delta);
  }

  function openAtIndex(startIndex) {
    slides = collectSlides();
    if (!slides.length) return;
    lightboxIndex = Math.max(0, Math.min(startIndex, slides.length - 1));
    showSlide(lightboxIndex);
    lightbox.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeLightbox() {
    lightbox.hidden = true;
    document.body.style.overflow = "";
    slides = [];
    lightboxIndex = 0;
    if (lightboxImg) lightboxImg.src = "";
  }

  Array.from(gallery.querySelectorAll("figure")).forEach(function (fig) {
    const cap = fig.querySelector("figcaption");
    const label = (cap && cap.textContent.trim()) || "View photo";
    fig.setAttribute("tabindex", "0");
    fig.setAttribute("role", "button");
    fig.setAttribute("aria-label", "View larger: " + label);
  });

  gallery.addEventListener("click", function (e) {
    const fig = e.target.closest("figure");
    if (!fig || !gallery.contains(fig)) return;
    const figures = Array.from(gallery.querySelectorAll("figure"));
    const idx = figures.indexOf(fig);
    if (idx >= 0) openAtIndex(idx);
  });

  gallery.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    const fig = e.target.closest("figure");
    if (!fig || !gallery.contains(fig)) return;
    e.preventDefault();
    const figures = Array.from(gallery.querySelectorAll("figure"));
    const idx = figures.indexOf(fig);
    if (idx >= 0) openAtIndex(idx);
  });

  lightbox.addEventListener("click", function (e) {
    if (e.target.matches("[data-lightbox-close]")) closeLightbox();
    if (e.target.matches("[data-lightbox-prev]")) stepLightbox(-1);
    if (e.target.matches("[data-lightbox-next]")) stepLightbox(1);
  });

  document.addEventListener("keydown", function (e) {
    if (lightbox.hidden) return;
    if (e.key === "Escape") closeLightbox();
    else if (e.key === "ArrowLeft") stepLightbox(-1);
    else if (e.key === "ArrowRight") stepLightbox(1);
  });

  if (!lightboxPanel) return;

  lightboxPanel.addEventListener(
    "touchstart",
    function (e) {
      if (lightbox.hidden || slides.length < 2) return;
      const touch = e.changedTouches[0];
      if (!touch) return;
      touchStartX = touch.clientX;
      touchStartY = touch.clientY;
    },
    { passive: true },
  );

  lightboxPanel.addEventListener(
    "touchend",
    function (e) {
      if (lightbox.hidden || slides.length < 2) return;
      const touch = e.changedTouches[0];
      if (!touch) return;
      const dx = touch.clientX - touchStartX;
      const dy = touch.clientY - touchStartY;
      if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy)) return;
      if (dx < 0) stepLightbox(1);
      else stepLightbox(-1);
    },
    { passive: true },
  );
})();