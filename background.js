// Relays gestures from the GitHub Pages controller tab to Zoom web tabs.
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || message.type !== "PORTAL_GESTURE") return;

  chrome.tabs.query(
    { url: ["https://zoom.us/*", "https://*.zoom.us/*"] },
    (tabs) => {
      for (const tab of tabs) {
        if (tab.id != null) {
          chrome.tabs.sendMessage(
            tab.id,
            { type: "PORTAL_GESTURE", gesture: message.gesture }
          ).catch(() => {
            // A tab may not have a matching content-script frame yet.
          });
        }
      }
    }
  );

  sendResponse({ ok: true });
  return true;
});