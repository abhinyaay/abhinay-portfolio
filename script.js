const tabs = document.querySelectorAll(".tab");
const pages = document.querySelectorAll(".page");

tabs.forEach((tab) => {
  tab.addEventListener("click", () => {
    tabs.forEach((t) => t.classList.remove("active"));
    pages.forEach((p) => p.classList.remove("active"));
    tab.classList.add("active");
    document.getElementById(tab.dataset.tab).classList.add("active");
  });
});


/* ------------------------------------------------------------- demo clips
   Play on hover with a mouse; play when mostly on screen with a touch one.
   Both paths go through the same two functions so a device that reports
   both does not end up with two controllers fighting over one element. */
(() => {
  const figures = [...document.querySelectorAll(".demo")];
  if (!figures.length) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const play = (figure) => {
    const video = figure.querySelector("video");
    if (!video) return;
    figure.classList.add("playing");
    // play() rejects if the element is detached or the tab is hidden.
    // Nothing to recover from, and an unhandled rejection in the console
    // of a portfolio is worse than a clip that did not start.
    video.play().catch(() => figure.classList.remove("playing"));
  };

  const pause = (figure) => {
    const video = figure.querySelector("video");
    if (!video) return;
    figure.classList.remove("playing");
    video.pause();
  };

  if (!reduced) {
    for (const figure of figures) {
      figure.addEventListener("mouseenter", () => play(figure));
      figure.addEventListener("mouseleave", () => pause(figure));
    }

    if (window.matchMedia("(hover: none)").matches && "IntersectionObserver" in window) {
      const seen = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            entry.isIntersecting ? play(entry.target) : pause(entry.target);
          }
        },
        { threshold: 0.6 },
      );
      figures.forEach((figure) => seen.observe(figure));
    }
  }

  // The card is a link. A click on the clip should still open the repo,
  // so nothing here calls preventDefault.
})();
