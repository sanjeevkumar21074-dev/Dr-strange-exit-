/*
 * MAIN-world Zoom page bridge.
 * It wraps getUserMedia video tracks with a canvas stream so the portal can
 * be composited into the camera stream Zoom receives. Browser/site behavior
 * can vary; this is an experimental integration, not a guaranteed Zoom API.
 */
(() => {
  if (window.__doctorStrangePortalInstalled) return;
  window.__doctorStrangePortalInstalled = true;

  const state = {
    portal: 0,
    rotation: 0,
    closing: false,
    closeStarted: 0,
    finished: false
  };

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.__doctorStrangeCommand !== true) return;

    if (data.gesture === "OPEN") {
      if (!state.closing) {
        state.portal = Math.min(1, state.portal + 0.18);
        state.finished = false;
      }
    } else if (data.gesture === "SPIN") {
      state.rotation += 0.22;
      state.portal = Math.max(state.portal, 0.75);
    } else if (data.gesture === "FIST") {
      if (!state.closing && !state.finished) {
        state.closing = true;
        state.closeStarted = performance.now();
      }
    }
  });

  const mediaDevices = navigator.mediaDevices;
  if (!mediaDevices || !mediaDevices.getUserMedia) return;

  const originalGetUserMedia = mediaDevices.getUserMedia.bind(mediaDevices);

  mediaDevices.getUserMedia = async function (constraints) {
    const originalStream = await originalGetUserMedia(constraints);

    if (!constraints || !constraints.video) return originalStream;
    if (!HTMLCanvasElement.prototype.captureStream) return originalStream;

    const sourceTrack = originalStream.getVideoTracks()[0];
    if (!sourceTrack) return originalStream;

    const settings = sourceTrack.getSettings ? sourceTrack.getSettings() : {};
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(640, settings.width || 1280);
    canvas.height = Math.max(360, settings.height || 720);
    const ctx = canvas.getContext("2d", { alpha: false });

    const sourceVideo = document.createElement("video");
    sourceVideo.muted = true;
    sourceVideo.playsInline = true;
    sourceVideo.autoplay = true;
    sourceVideo.srcObject = new MediaStream([sourceTrack]);
    sourceVideo.play().catch(() => {});

    const outputStream = canvas.captureStream(30);
    const outputTrack = outputStream.getVideoTracks()[0];

    // Keep the original audio tracks; replace only the video track.
    const combined = new MediaStream([
      ...originalStream.getAudioTracks(),
      outputTrack
    ]);

    let rafId = 0;

    function drawFrame(now) {
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = "#05030a";
      ctx.fillRect(0, 0, w, h);

      if (sourceVideo.readyState >= 2) {
        let scale = 1;

        if (state.closing) {
          const elapsed = now - state.closeStarted;
          const progress = Math.min(1, elapsed / 4000);
          scale = Math.max(0.015, 1 - progress);
          if (progress >= 1) {
            state.closing = false;
            state.finished = true;
            state.portal = 0;
          }
        }

        const drawW = w * scale;
        const drawH = h * scale;
        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.drawImage(sourceVideo, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      }

      if (!state.closing && !state.finished && state.portal > 0) {
        state.portal = Math.max(0, state.portal - 0.0018);
      }

      if (state.portal > 0.01 || state.closing) {
        const progress = state.closing
          ? Math.min(1, (now - state.closeStarted) / 4000)
          : 0;
        const portalScale = state.closing
          ? Math.max(0.02, 1 - progress * 0.78)
          : Math.max(0.2, state.portal);
        const rx = Math.min(w, h) * 0.29 * portalScale;
        const ry = rx * 0.58;

        ctx.save();
        ctx.translate(w / 2, h / 2);
        ctx.rotate(state.rotation + now * 0.0008);

        for (let i = 0; i < 4; i++) {
          ctx.beginPath();
          ctx.ellipse(0, 0, rx * (1 + i * 0.075), ry * (1 + i * 0.075),
            i * 0.16, 0, Math.PI * 2);
          ctx.strokeStyle = i % 2 ? "#ff7b16" : "#ffe3a0";
          ctx.lineWidth = Math.max(2, 7 - i);
          ctx.shadowBlur = 24;
          ctx.shadowColor = "#ff6500";
          ctx.stroke();
        }

        for (let i = 0; i < 42; i++) {
          const angle = now * 0.002 + i * (Math.PI * 2 / 42);
          const radius = rx * (0.82 + (i % 5) * 0.045);
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius * 0.58;
          ctx.beginPath();
          ctx.arc(x, y, 2 + (i % 3), 0, Math.PI * 2);
          ctx.fillStyle = "#ffb347";
          ctx.shadowBlur = 12;
          ctx.shadowColor = "#ff6b00";
          ctx.fill();
        }
        ctx.restore();
      }

      rafId = requestAnimationFrame(drawFrame);
    }

    rafId = requestAnimationFrame(drawFrame);

    // Stop the canvas renderer when Zoom stops the replacement track.
    outputTrack.addEventListener("ended", () => {
      cancelAnimationFrame(rafId);
      for (const track of originalStream.getTracks()) track.stop();
    });

    return combined;
  };
})();