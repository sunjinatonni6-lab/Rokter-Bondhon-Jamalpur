/**
 * Centralized page scroll locking for dialogs, drawers and mobile overlays.
 * Locks the document at its current position and restores it when the last
 * registered overlay closes.
 */
const activeLocks = new Set();
let savedScrollY = 0;
let previousBodyStyles = null;

function lockBodyScroll(id) {
  if (!id || activeLocks.has(id)) return;
  if (activeLocks.size === 0) {
    savedScrollY = window.scrollY || window.pageYOffset || 0;
    previousBodyStyles = {
      position: document.body.style.position,
      top: document.body.style.top,
      left: document.body.style.left,
      right: document.body.style.right,
      width: document.body.style.width,
      overflow: document.body.style.overflow
    };
    document.body.style.position = "fixed";
    document.body.style.top = `-${savedScrollY}px`;
    document.body.style.left = "0";
    document.body.style.right = "0";
    document.body.style.width = "100%";
    document.body.style.overflow = "hidden";
    document.documentElement.classList.add("has-open-overlay");
  }
  activeLocks.add(id);
}

function unlockBodyScroll(id) {
  if (!activeLocks.delete(id) || activeLocks.size > 0) return;
  const styles = previousBodyStyles || {};
  Object.assign(document.body.style, styles);
  document.documentElement.classList.remove("has-open-overlay");
  window.scrollTo(0, savedScrollY);
  previousBodyStyles = null;
}

function isScrollableTarget(target) {
  if (!(target instanceof Element)) return false;
  const scroller = target.closest(
    ".modal, .admin-modal-card, .admin-sidebar, [data-overlay-scroll]"
  );
  if (!scroller) return false;
  return scroller.scrollHeight > scroller.clientHeight;
}

document.addEventListener("touchmove", event => {
  if (activeLocks.size && !isScrollableTarget(event.target)) {
    event.preventDefault();
  }
}, { passive: false });

export { lockBodyScroll, unlockBodyScroll };
