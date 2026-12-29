// Isolated-world Zoom content script: forwards gesture commands to the page
// bridge and attempts to activate Zoom's Leave control after the 4-second exit.
(() => {
  let exitTimer = null;
  let exitStarted = false;
  let statusNode = null;

  function showStatus(message) {
    if (!document.documentElement) return;
    if (!statusNode) {
      statusNode = document.createElement("div");
      statusNode.id = "doctor-strange-status";
      statusNode.textContent = "PORTAL";
      document.documentElement.appendChild(statusNode);
    }
    statusNode.textContent = message;
    statusNode.style.display = "block";
    clearTimeout(statusNode._hideTimer);
    statusNode._hideTimer = setTimeout(() => {
      if (statusNode) statusNode.style.display = "none";
    }, 3500);
  }

  function sendToPage(gesture) {
    window.postMessage({
      __doctorStrangeCommand: true,
      gesture
    }, "*");
  }

  function visible(el) {
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return rect.width > 0 && rect.height > 0 &&
      style.visibility !== "hidden" && style.display !== "none";
  }

  function findLeaveButton() {
    const candidates = [...document.querySelectorAll(
      'button, [role="button"], a'
    )].filter(visible);

    // Prefer explicit accessible labels and common Zoom leave text.
    const exact = candidates.find(el => {
      const label = [
        el.getAttribute("aria-label"),
        el.getAttribute("title"),
        el.innerText,
        el.textContent
      ].filter(Boolean).join(" ").trim().toLowerCase();

      return /^(leave|leave meeting|end meeting)$/.test(label) ||
        /\bleave meeting\b/.test(label);
    });

    if (exact) return exact;

    return candidates.find(el => {
      const label = (el.innerText || el.textContent || "")
        .trim().toLowerCase();
      return label === "leave";
    }) || null;
  }

  function clickLeave() {
    const button = findLeaveButton();
    if (!button) {
      showStatus("Portal closed. Could not find Zoom Leave button — please leave manually.");
      exitStarted = false;
      return;
    }

    button.click();
    showStatus("Portal exit complete — selecting Leave Meeting.");

    // Zoom may show a confirmation dialog after the first click.
    setTimeout(() => {
      const confirm = findLeaveButton();
      if (confirm && visible(confirm)) {
        const label = (confirm.innerText || confirm.textContent || "")
          .trim().toLowerCase();
        if (label.includes("leave")) confirm.click();
      }
    }, 700);

    exitStarted = false;
  }

  chrome.runtime.onMessage.addListener((message) => {
    if (!message || message.type !== "PORTAL_GESTURE") return;

    const gesture = message.gesture;
    if (!["OPEN", "SPIN", "FIST"].includes(gesture)) return;

    sendToPage(gesture);

    if (gesture === "OPEN") {
      showStatus("Open palm detected — portal opening");
    } else if (gesture === "SPIN") {
      showStatus("Circular movement — portal spinning");
    } else if (gesture === "FIST" && !exitStarted) {
      exitStarted = true;
      showStatus("Fist detected — portal exit in progress");
      clearTimeout(exitTimer);
      exitTimer = setTimeout(clickLeave, 4300);
    }
  });
})();