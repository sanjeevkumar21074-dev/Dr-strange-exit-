
(() => {
  "use strict";

  if (window.__STRANGE_PORTAL__) return;
  window.__STRANGE_PORTAL__ = true;

  const FPS = 30;
  const DURATION = 4000;

  let canvas, ctx, stream, camera;
  let active = false;
  let mode = "test";
  let started = 0;
  let particles = [];
  let raf = 0;

  const random = (a, b) => a + Math.random() * (b - a);

  // ----------------------------------
  // CAMERA INTERCEPTION
  // ----------------------------------

  const media = navigator.mediaDevices;

  if (media && media.getUserMedia) {
    const original = media.getUserMedia.bind(media);

    media.getUserMedia = async constraints => {
      const originalStream = await original(constraints);

      if (!constraints?.video || stream) {
        return originalStream;
      }

      const track = originalStream.getVideoTracks()[0];

      if (!track) return originalStream;

      const settings = track.getSettings();

      camera = document.createElement("video");
      camera.muted = true;
      camera.playsInline = true;
      camera.srcObject = new MediaStream([track]);

      await camera.play().catch(() => {});

      canvas = document.createElement("canvas");
      canvas.width = settings.width || 1280;
      canvas.height = settings.height || 720;

      ctx = canvas.getContext("2d", {
        alpha: false
      });

      stream = canvas.captureStream(FPS);

      for (let i = 0; i < 220; i++) {
        particles.push({
          angle: random(0, Math.PI * 2),
          distance: random(0.7, 1.5),
          speed: random(0.5, 2.5),
          size: random(1, 4),
          phase: random(0, 10)
        });
      }

      render();

      return new MediaStream([
        ...stream.getVideoTracks(),
        ...originalStream.getAudioTracks()
      ]);
    };
  }

  // ----------------------------------
  // COSMIC BACKGROUND
  // ----------------------------------

  function cosmic(cx, cy, radius, time) {
    const gradient = ctx.createRadialGradient(
      cx, cy, 0,
      cx, cy, radius
    );

    gradient.addColorStop(0, "#30125c");
    gradient.addColorStop(0.5, "#130c35");
    gradient.addColorStop(1, "#03020b");

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 14; i++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(time * 0.0003 + i);

      ctx.beginPath();
      ctx.ellipse(
        0, 0,
        radius * (0.25 + i * 0.04),
        radius * (0.15 + i * 0.04),
        0, 0, Math.PI * 2
      );

      ctx.strokeStyle = "rgba(151,90,255,0.2)";
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();
    }
  }

  // ----------------------------------
  // PORTAL FIRE AND RING
  // ----------------------------------

  function portalRing(cx, cy, radius, time, intensity) {
    ctx.save();
    ctx.translate(cx, cy);

    const glow = ctx.createRadialGradient(
      0, 0, radius * 0.7,
      0, 0, radius * 1.15
    );

    glow.addColorStop(0, "rgba(255,100,0,0)");
    glow.addColorStop(0.7, "rgba(255,100,0,0.3)");
    glow.addColorStop(0.9, "rgba(255,145,0,0.8)");
    glow.addColorStop(1, "rgba(255,50,0,0)");

    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, radius * 1.15, 0, Math.PI * 2);
    ctx.fill();

    for (let ring = 0; ring < 5; ring++) {
      ctx.save();

      ctx.rotate(
        time * 0.0015 * (ring % 2 ? -1 : 1)
      );

      ctx.beginPath();
      ctx.ellipse(
        0, 0,
        radius * (0.85 + ring * 0.035),
        radius * (0.95 + ring * 0.02),
        0, 0, Math.PI * 2
      );

      ctx.strokeStyle = [
        "#ffb52b",
        "#ff6900",
        "#fff0a0",
        "#e94c00",
        "#ff8500"
      ][ring];

      ctx.lineWidth = 2 + ring;
      ctx.shadowColor = "#ff7700";
      ctx.shadowBlur = 20 * intensity;
      ctx.stroke();

      ctx.restore();
    }

    // Moving orange fire arcs.
    for (let i = 0; i < 150; i++) {
      const angle =
        i * Math.PI * 2 / 150 +
        time * 0.002;

      const r = radius * (
        0.85 + ((i * 37) % 100) / 800
      );

      const x = Math.cos(angle) * r;
      const y = Math.sin(angle) * r;

      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(
        x + Math.cos(angle) * random(5, 17),
        y + Math.sin(angle) * random(5, 17)
      );

      ctx.strokeStyle =
        i % 4 === 0 ? "#fff4a5" : "#ff7900";

      ctx.lineWidth = random(1, 4);
      ctx.shadowColor = "#ff6900";
      ctx.shadowBlur = 14;
      ctx.stroke();
    }

    ctx.restore();
  }

  // ----------------------------------
  // SPARK PARTICLE PHYSICS
  // ----------------------------------

  function drawParticles(cx, cy, radius, time) {
    for (const p of particles) {
      p.angle += 0.015 * p.speed;

      const r = radius * p.distance;

      const x = cx + Math.cos(p.angle) * r;
      const y = cy + Math.sin(p.angle) * r;

      const flicker =
        0.5 + Math.sin(time * 0.012 + p.phase) * 0.5;

      ctx.beginPath();
      ctx.arc(x, y, p.size * flicker, 0, Math.PI * 2);

      ctx.fillStyle =
        flicker > 0.7 ? "#fff3a0" : "#ff7b00";

      ctx.shadowColor = "#ff6500";
      ctx.shadowBlur = 15;
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(
        x - Math.cos(p.angle) * 15,
        y - Math.sin(p.angle) * 15
      );

      ctx.strokeStyle = "rgba(255,150,20,0.7)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }

  // ----------------------------------
  // CAMERA FEED
  // ----------------------------------

  function drawCamera(width, height, progress) {
    if (!camera || camera.readyState < 2) return;

    const cx = width / 2;
    const cy = height / 2;

    ctx.save();

    const scale = Math.max(0.002, 1 - progress * 0.98);

    ctx.translate(cx, cy);
    ctx.rotate(progress * 0.8);
    ctx.scale(scale, scale);
    ctx.globalAlpha = 1 - progress;

    ctx.drawImage(
      camera,
      -cx, -cy,
      width, height
    );

    ctx.restore();
  }

  // ----------------------------------
  // MAIN RENDER LOOP
  // ----------------------------------

  function render() {
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;

    const now = performance.now();

    ctx.clearRect(0, 0, width, height);

    if (!active) {
      if (camera && camera.readyState >= 2) {
        ctx.drawImage(camera, 0, 0, width, height);
      }

      raf = requestAnimationFrame(render);
      return;
    }

    const progress = Math.min(
      1,
      (now - started) / DURATION
    );

    const cx = width / 2;
    const cy = height / 2;

    const maxRadius = Math.min(width, height) * 0.32;

    const expansion = Math.sin(progress * Math.PI);

    const radius = maxRadius * (
      0.15 + expansion * 0.85
    );

    const intensity = Math.sin(progress * Math.PI);

    ctx.fillStyle = "#08030d";
    ctx.fillRect(0, 0, width, height);

    cosmic(cx, cy, radius, now);

    ctx.save();

    ctx.beginPath();
    ctx.arc(cx, cy, radius * 0.92, 0, Math.PI * 2);
    ctx.clip();

    drawCamera(width, height, progress);

    ctx.restore();

    portalRing(cx, cy, radius, now, intensity);

    drawParticles(cx, cy, radius, now);

    // Final bright flash.
    if (progress > 0.88) {
      const alpha = (progress - 0.88) / 0.12;

      ctx.fillStyle = `rgba(255,220,140,${alpha})`;

      ctx.beginPath();
      ctx.arc(cx, cy, radius * alpha, 0, Math.PI * 2);
      ctx.fill();
    }

    if (progress >= 1) {
      active = false;

      if (mode === "leave") {
        window.postMessage({
          source: "STRANGE_PORTAL",
          action: "FINISHED"
        }, "*");
      }
    }

    raf = requestAnimationFrame(render);
  }

  // ----------------------------------
  // PORTAL ACTIVATION
  // ----------------------------------

  function activate(type) {
    if (active || !stream) return;

    mode = type;
    started = performance.now();
    active = true;
  }

  // ----------------------------------
  // COMMAND HANDLER
  // ----------------------------------

  window.addEventListener("message", event => {
    if (event.source !== window) return;

    const data = event.data;

    if (data?.source !== "STRANGE_COMMAND") return;

    if (data.action === "TEST") {
      activate("test");
    }

    if (data.action === "LEAVE") {
      activate("leave");
    }
  });

  // ----------------------------------
  // FLOATING USER INTERFACE
  // ----------------------------------

  function createUI() {
    if (window !== window.top) return;

    if (!document.body) return;

    if (document.getElementById("strange-portal-ui")) {
      return;
    }

    const style = document.createElement("style");

    style.textContent = `
      #strange-portal-ui {
        position: fixed;
        right: 20px;
        bottom: 100px;
        z-index: 2147483647;
        display: flex;
        flex-direction: column;
        gap: 10px;
        font-family: Arial, sans-serif;
      }

      #strange-portal-ui button {
        border: 1px solid #ffb347;
        border-radius: 30px;
        padding: 13px 18px;
        color: white;
        background: linear-gradient(120deg,#4b225c,#d45c08);
        font-size: 13px;
        font-weight: bold;
        cursor: pointer;
        box-shadow: 0 0 18px #ff780066;
      }

      #strange-portal-ui button:hover {
        filter: brightness(1.3);
        transform: scale(1.04);
      }
    `;

    document.head.appendChild(style);

    const ui = document.createElement("div");
    ui.id = "strange-portal-ui";

    const test = document.createElement("button");
    test.textContent = "✨ Test Portal";

    const leave = document.createElement("button");
    leave.textContent = "🌀 Open Portal & Leave";

    test.onclick = () => {
      window.postMessage({
        source: "STRANGE_COMMAND",
        action: "TEST"
      }, "*");
    };

    leave.onclick = () => {
      window.postMessage({
        source: "STRANGE_COMMAND",
        action: "LEAVE"
      }, "*");
    };

    ui.append(test, leave);
    document.body.appendChild(ui);
  }

  // ----------------------------------
  // ZOOM LEAVE BUTTON
  // ----------------------------------

  function leaveZoom() {
    const buttons = [...document.querySelectorAll(
      'button,[role="button"]'
    )];

    const leave = buttons.find(button => {
      const text = [
        button.innerText,
        button.getAttribute("aria-label"),
        button.getAttribute("title")
      ].filter(Boolean).join(" ").trim().toLowerCase();

      return (
        text === "leave" ||
        text === "leave meeting"
      ) && button.offsetWidth > 0 &&
        !button.disabled;
    });

    if (leave) {
      leave.click();

      setTimeout(() => {
        const confirmation = [
          ...document.querySelectorAll(
            'button,[role="button"]'
          )
        ].find(button => {
          const text = (
            button.innerText ||
            button.getAttribute("aria-label") ||
            ""
          ).trim().toLowerCase();

          return (
            text === "leave meeting" ||
            text === "leave"
          ) && button.offsetWidth > 0 &&
            !button.disabled;
        });

        if (confirmation) confirmation.click();

      }, 800);

    } else {
      console.warn("Zoom Leave button not found.");
    }
  }

  // ----------------------------------
  // COMPLETION MESSAGE
  // ----------------------------------

  window.addEventListener("message", event => {
    if (event.source !== window) return;

    if (
      event.data?.source === "STRANGE_PORTAL" &&
      event.data?.action === "FINISHED"
    ) {
      leaveZoom();
    }
  });

  // ----------------------------------
  // INITIALIZE UI
  // ----------------------------------

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      createUI,
      { once: true }
    );
  } else {
    createUI();
  }

})();
