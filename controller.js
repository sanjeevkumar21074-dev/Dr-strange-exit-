// Receives gesture events posted by the existing GitHub Pages demo.
// The page must post: window.postMessage({type:"PORTAL_GESTURE", gesture:"OPEN|SPIN|FIST"}, "*")
(() => {
  const allowed = new Set(["OPEN", "SPIN", "FIST"]);
  let lastSent = "";
  let lastSentAt = 0;

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.type !== "PORTAL_GESTURE") return;
    if (!allowed.has(data.gesture)) return;

    const now = Date.now();
    // Avoid flooding the service worker with the same gesture every video frame.
    if (data.gesture === lastSent && now - lastSentAt < 250) return;
    lastSent = data.gesture;
    lastSentAt = now;

    chrome.runtime.sendMessage({
      type: "PORTAL_GESTURE",
      gesture: data.gesture
    }).catch(() => {});
  });
})();