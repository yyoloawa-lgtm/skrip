"use client";

import { useEffect } from "react";

// Oneko.js — ported to Next.js React component
// Original: https://github.com/adryd325/oneko.js  (MIT License)
export function LivePet() {
  useEffect(() => {
    const isReducedMotion =
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (isReducedMotion) return;

    // ── Sprite positions on the oneko.gif sheet (col, row) ─────────────
    const spriteSets: Record<string, [number, number][]> = {
      idle: [[-3, -3]],
      alert: [[-7, -3]],
      scratchSelf: [[-5, 0], [-6, 0], [-7, 0]],
      scratchWallN: [[0, 0], [0, -1]],
      scratchWallS: [[-7, -1], [-6, -2]],
      scratchWallE: [[-2, -2], [-2, -3]],
      scratchWallW: [[-4, 0], [-4, -1]],
      tired: [[-3, -2]],
      sleeping: [[-2, 0], [-2, -1]],
      N:  [[-1, -2], [-1, -3]],
      NE: [[0, -2],  [0, -3]],
      E:  [[-3, 0],  [-3, -1]],
      SE: [[-5, -1], [-5, -2]],
      S:  [[-6, -3], [-7, -2]],
      SW: [[-5, -3], [-6, -1]],
      W:  [[-4, -2], [-4, -3]],
      NW: [[-1, 0],  [-1, -1]],
    };

    // ── DOM element ────────────────────────────────────────────────────
    const neko = document.createElement("div");
    neko.id = "oneko";
    neko.setAttribute("aria-hidden", "true");
    Object.assign(neko.style, {
      width: "32px",
      height: "32px",
      position: "fixed",
      pointerEvents: "none",
      imageRendering: "pixelated",
      zIndex: "9999",
      backgroundImage: "url('/cat/oneko.gif')",
    });
    document.body.appendChild(neko);

    // ── State ──────────────────────────────────────────────────────────
    let nekoPosX = 32;
    let nekoPosY = 32;
    let mousePosX = 0;
    let mousePosY = 0;
    let frameCount = 0;
    let idleTime = 0;
    let idleAnimation: string | null = null;
    let idleAnimationFrame = 0;
    const nekoSpeed = 10;

    // ── Helpers ────────────────────────────────────────────────────────
    function setSprite(name: string, frame: number) {
      const sprite = spriteSets[name][frame % spriteSets[name].length];
      neko.style.backgroundPosition = `${sprite[0] * 32}px ${sprite[1] * 32}px`;
    }

    function resetIdleAnimation() {
      idleAnimation = null;
      idleAnimationFrame = 0;
    }

    function idle() {
      idleTime++;

      // Every 20 frames while idle, decide an animation
      if (
        idleTime > 10 &&
        Math.floor(Math.random() * 200) === 0 &&
        idleAnimation === null
      ) {
        const idleAnimations = ["sleeping", "scratchSelf"];
        idleAnimation =
          idleAnimations[Math.floor(Math.random() * idleAnimations.length)];
      }

      switch (idleAnimation) {
        case "sleeping":
          if (idleAnimationFrame < 8) {
            setSprite("tired", 0);
          } else {
            setSprite("sleeping", Math.floor(idleAnimationFrame / 4));
            if (idleAnimationFrame > 192) {
              resetIdleAnimation();
            }
          }
          idleAnimationFrame++;
          break;

        case "scratchSelf":
          setSprite("scratchSelf", idleAnimationFrame);
          if (idleAnimationFrame > 9) {
            resetIdleAnimation();
          }
          idleAnimationFrame++;
          break;

        default:
          setSprite("idle", 0);
          break;
      }
    }

    // ── Main animation loop ────────────────────────────────────────────
    let rafId: number;

    function frame() {
      rafId = requestAnimationFrame(frame);
      frameCount++;
      if (frameCount % 2 !== 0) return; // ~30 fps logic updates

      const diffX = nekoPosX - mousePosX;
      const diffY = nekoPosY - mousePosY;
      const distance = Math.sqrt(diffX ** 2 + diffY ** 2);

      if (distance < nekoSpeed || distance < 48) {
        idle();
        return;
      }

      idleAnimation = null;
      idleAnimationFrame = 0;
      idleTime = 0;

      // Determine direction
      let direction = "";
      if (diffY / distance > 0.5) direction = "N";
      else if (diffY / distance < -0.5) direction = "S";

      if (diffX / distance > 0.5) direction += "W";
      else if (diffX / distance < -0.5) direction += "E";

      setSprite(direction, Math.floor(frameCount / 2));

      nekoPosX -= (diffX / distance) * nekoSpeed;
      nekoPosY -= (diffY / distance) * nekoSpeed;

      // Clamp to viewport
      nekoPosX = Math.min(Math.max(16, nekoPosX), window.innerWidth - 16);
      nekoPosY = Math.min(Math.max(16, nekoPosY), window.innerHeight - 16);

      neko.style.left = `${nekoPosX - 16}px`;
      neko.style.top  = `${nekoPosY - 16}px`;
    }

    // ── Mouse tracking ─────────────────────────────────────────────────
    function onMouseMove(e: MouseEvent) {
      mousePosX = e.clientX;
      mousePosY = e.clientY;
    }

    // Start the cat at the center of the screen
    nekoPosX = window.innerWidth / 2;
    nekoPosY = window.innerHeight / 2;
    neko.style.left = `${nekoPosX - 16}px`;
    neko.style.top  = `${nekoPosY - 16}px`;

    document.addEventListener("mousemove", onMouseMove);
    rafId = requestAnimationFrame(frame);

    // ── Cleanup ────────────────────────────────────────────────────────
    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener("mousemove", onMouseMove);
      neko.remove();
    };
  }, []);

  return null; // DOM is managed imperatively
}
