(() => {
    const THEMES = ["obsidian", "bone", "phosphor"];
    let themeIdx = 0;

    const telemetryEl = document.getElementById("telemetry-readout");
    const themeToggle = document.getElementById("theme-toggle");
    const themeLabel = document.getElementById("theme-label");
    const audioToggle = document.getElementById("audio-toggle");
    const audioStateEl = document.getElementById("audio-state");

    const modal = document.getElementById("video-modal");
    const modalVideo = document.getElementById("modal-video");
    const modalClose = document.getElementById("modal-close");
    const modalBackdrop = document.getElementById("modal-backdrop");
    const cyberdeckTrigger = document.getElementById("cyberdeck-trigger");

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // -------------------------------------------------------------------------
    // Opt-in Analog Harmonic Synth (muted until user enables AUDIO)
    // -------------------------------------------------------------------------
    let audioCtx = null;
    let audioEnabled = false;

    function playTone(freq, duration = 0.45, type = "sine", gainPeak = 0.06) {
        if (!audioEnabled) return;
        try {
            if (!audioCtx) {
                audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            }
            if (audioCtx.state === "suspended") audioCtx.resume();

            const now = audioCtx.currentTime;
            const osc = audioCtx.createOscillator();
            const filter = audioCtx.createBiquadFilter();
            const gain = audioCtx.createGain();

            osc.type = type;
            osc.frequency.setValueAtTime(freq, now);
            osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.96), now + duration);

            filter.type = "lowpass";
            filter.frequency.setValueAtTime(900, now);

            gain.gain.setValueAtTime(0.0001, now);
            gain.gain.linearRampToValueAtTime(gainPeak, now + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

            osc.connect(filter);
            filter.connect(gain);
            gain.connect(audioCtx.destination);

            osc.start(now);
            osc.stop(now + duration + 0.02);
        } catch {
            // Ignore audio errors on restricted devices
        }
    }

    audioToggle.addEventListener("click", (e) => {
        e.stopPropagation();
        audioEnabled = !audioEnabled;
        audioToggle.setAttribute("aria-pressed", audioEnabled ? "true" : "false");
        audioStateEl.textContent = audioEnabled ? "ON" : "OFF";
        if (audioEnabled) playTone(110, 0.4, "sine", 0.05);
    });

    // -------------------------------------------------------------------------
    // Theme Cycling
    // -------------------------------------------------------------------------
    function cycleTheme() {
        themeIdx = (themeIdx + 1) % THEMES.length;
        const t = THEMES[themeIdx];
        document.body.dataset.theme = t;
        themeLabel.textContent = t.toUpperCase();
        readPalette();
    }

    themeToggle.addEventListener("click", (e) => {
        e.stopPropagation();
        cycleTheme();
    });

    // -------------------------------------------------------------------------
    // Living Harmonic ASCII Field (#field-canvas)
    // -------------------------------------------------------------------------
    const fieldCanvas = document.getElementById("field-canvas");
    const fctx = fieldCanvas.getContext("2d");

    const GLYPH_SETS = {
        resonance: " ·.:;+=×░▒",
        kinetics: " ·─│+┼╬░▒",
        embedded: " ·─═•›░▒▓",
        baremetal: " ·01.:░▒▓",
    };

    const fieldState = {
        mode: "resonance",
        freq: 1.0,
        energy: 1.0,
        targetFreq: 1.0,
        targetEnergy: 1.0,
        t: 0,
        scrollY: 0,
        pointerX: -9999,
        pointerY: -9999,
        pointerActive: false,
        pulses: [],
    };

    let palette = {
        fieldRgb: "235, 230, 219",
        accent: "#ff003c",
    };

    function readPalette() {
        const s = getComputedStyle(document.body);
        palette.fieldRgb = s.getPropertyValue("--field-rgb").trim() || "235, 230, 219";
        palette.accent = s.getPropertyValue("--accent").trim() || "#ff003c";
    }
    readPalette();

    let vw = 0;
    let vh = 0;
    let cols = 0;
    let rows = 0;
    const CELL_W = 15;
    const CELL_H = 23;

    function resizeField() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        vw = window.innerWidth;
        vh = window.innerHeight;
        fieldCanvas.width = Math.floor(vw * dpr);
        fieldCanvas.height = Math.floor(vh * dpr);
        fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        cols = Math.ceil(vw / CELL_W) + 1;
        rows = Math.ceil(vh / CELL_H) + 1;
    }
    resizeField();
    window.addEventListener("resize", resizeField);

    window.addEventListener("scroll", () => {
        fieldState.scrollY = window.scrollY || 0;
    }, { passive: true });

    window.addEventListener("pointermove", (e) => {
        fieldState.pointerX = e.clientX;
        fieldState.pointerY = e.clientY;
        fieldState.pointerActive = true;
    }, { passive: true });

    window.addEventListener("pointerleave", () => {
        fieldState.pointerActive = false;
    });

    function spawnPulse(x, y, strength = 1.0) {
        fieldState.pulses.push({ x, y, r: 10, strength, born: performance.now() });
        if (fieldState.pulses.length > 5) fieldState.pulses.shift();
    }

    document.addEventListener("click", (e) => {
        if (e.target.closest("button, a, .artifact-media, .modal-shell")) return;
        spawnPulse(e.clientX, e.clientY, 1.0);
        playTone(146.83, 0.35, "sine", 0.04);
    });

    // Hovering Core Systems rows shifts the physical field law
    document.querySelectorAll(".index-row[data-field-mode]").forEach((row) => {
        const m = row.dataset.fieldMode;
        const enter = () => {
            fieldState.mode = m;
            telemetryEl.textContent = `FIELD // ${m.toUpperCase()}`;
        };
        const leave = () => {
            fieldState.mode = "resonance";
            telemetryEl.textContent = "FIELD // 60.0 Hz";
        };
        row.addEventListener("mouseenter", enter);
        row.addEventListener("focus", enter);
        row.addEventListener("mouseleave", leave);
        row.addEventListener("blur", leave);
    });

    // Resonance footer controls
    function exciteField(kind, btn) {
        if (btn) {
            btn.classList.add("is-firing");
            setTimeout(() => btn.classList.remove("is-firing"), 650);
        }

        if (kind === "energy") {
            fieldState.targetEnergy = 2.3;
            fieldState.energy = 2.3;
            spawnPulse(vw * 0.5, vh * 0.5, 1.5);
            telemetryEl.textContent = "FIELD // ENERGY_SURGE";
            playTone(110, 0.65, "triangle", 0.07);
            setTimeout(() => {
                fieldState.targetEnergy = 1.0;
                telemetryEl.textContent = "FIELD // 60.0 Hz";
            }, 1400);
        } else if (kind === "frequency") {
            fieldState.targetFreq = 2.6;
            fieldState.freq = 2.6;
            telemetryEl.textContent = "FIELD // 156.0 Hz SWEEP";
            playTone(220, 0.7, "sine", 0.06);
            setTimeout(() => {
                fieldState.targetFreq = 1.0;
                telemetryEl.textContent = "FIELD // 60.0 Hz";
            }, 1600);
        } else if (kind === "vibration") {
            spawnPulse(vw * 0.5, vh * 0.7, 1.8);
            setTimeout(() => spawnPulse(vw * 0.5, vh * 0.7, 1.4), 160);
            telemetryEl.textContent = "FIELD // KINETIC_PULSE";
            playTone(82.41, 0.75, "sine", 0.08);
            setTimeout(() => {
                telemetryEl.textContent = "FIELD // 60.0 Hz";
            }, 1400);
        }
    }

    document.querySelectorAll(".res-btn[data-excite]").forEach((btn) => {
        btn.addEventListener("click", (e) => {
            e.stopPropagation();
            exciteField(btn.dataset.excite, btn);
        });
    });

    function renderField(now) {
        fctx.clearRect(0, 0, vw, vh);
        fctx.font = '12px "IBM Plex Mono", monospace';
        fctx.textBaseline = "middle";
        fctx.textAlign = "center";

        // Smooth decay toward baseline
        fieldState.freq += (fieldState.targetFreq - fieldState.freq) * 0.05;
        fieldState.energy += (fieldState.targetEnergy - fieldState.energy) * 0.05;
        fieldState.t += 0.018 * fieldState.freq;

        // Advance pulses
        for (let i = fieldState.pulses.length - 1; i >= 0; i--) {
            fieldState.pulses[i].r += 11;
            if (fieldState.pulses[i].r > Math.max(vw, vh) * 1.15) {
                fieldState.pulses.splice(i, 1);
            }
        }

        const glyphs = GLYPH_SETS[fieldState.mode] || GLYPH_SETS.resonance;
        const gLen = glyphs.length - 1;
        const scrollShift = fieldState.scrollY * 0.0025;
        const t = fieldState.t;

        for (let r = 0; r < rows; r++) {
            const y = r * CELL_H + CELL_H * 0.5;
            const ny = r * 0.14 + scrollShift;

            for (let c = 0; c < cols; c++) {
                const x = c * CELL_W + CELL_W * 0.5;
                const nx = c * 0.11;

                // Harmonic interference base wave
                let val = 0;
                if (fieldState.mode === "kinetics") {
                    val = Math.sin(nx * 1.8 + t) * Math.cos(ny * 1.8 - t * 0.7);
                } else if (fieldState.mode === "embedded") {
                    val = Math.sin(nx * 2.4 - t * 2.2 + Math.floor(ny) * 1.3) * 0.7 + Math.cos(ny * 3.0) * 0.3;
                } else if (fieldState.mode === "baremetal") {
                    val = Math.sin(ny * 3.1 - t * 2.8 + (c % 4)) * 0.65 + Math.cos(nx * 1.5 + t) * 0.35;
                } else {
                    val =
                        Math.sin(nx + t * 0.9) * Math.cos(ny - t * 0.6) * 0.6 +
                        Math.sin((nx + ny) * 0.8 - t * 1.1) * 0.4;
                }

                let intensity = (val * 0.5 + 0.5) * 0.68 * fieldState.energy;
                let accentHit = 0;

                // Pointer magnetic flux probe
                if (fieldState.pointerActive) {
                    const dx = x - fieldState.pointerX;
                    const dy = y - fieldState.pointerY;
                    const d2 = dx * dx + dy * dy;
                    if (d2 < 40000) {
                        const boost = Math.exp(-d2 / 15000);
                        intensity += boost * 0.6;
                        accentHit = Math.max(accentHit, boost * 0.72);
                    }
                }

                // Radial wave pulses
                for (let p = 0; p < fieldState.pulses.length; p++) {
                    const pulse = fieldState.pulses[p];
                    const dist = Math.hypot(x - pulse.x, y - pulse.y);
                    const delta = Math.abs(dist - pulse.r);
                    if (delta < 75) {
                        const ring = (1 - delta / 75) * pulse.strength;
                        intensity += ring * 0.8;
                        accentHit = Math.max(accentHit, ring);
                    }
                }

                const clamped = Math.max(0, Math.min(1, intensity));
                const idx = Math.floor(clamped * gLen);
                if (idx <= 0) continue;

                const ch = glyphs[idx];
                if (accentHit > 0.44) {
                    fctx.fillStyle = palette.accent;
                    fctx.globalAlpha = Math.min(0.92, 0.3 + accentHit * 0.62);
                } else {
                    fctx.fillStyle = `rgb(${palette.fieldRgb})`;
                    fctx.globalAlpha = Math.min(0.45, 0.06 + clamped * 0.34);
                }
                fctx.fillText(ch, x, y);
            }
        }
        fctx.globalAlpha = 1;

        if (!reducedMotion) {
            requestAnimationFrame(renderField);
        }
    }
    requestAnimationFrame(renderField);

    // -------------------------------------------------------------------------
    // EDC_MACHINE Bare-Metal Bringup Canvas (#edc-canvas)
    // -------------------------------------------------------------------------
    const edcCanvas = document.getElementById("edc-canvas");
    if (edcCanvas) {
        const ectx = edcCanvas.getContext("2d");
        let ew = 0;
        let eh = 0;

        const resizeEdc = () => {
            const rect = edcCanvas.parentElement.getBoundingClientRect();
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            ew = Math.max(320, Math.floor(rect.width));
            eh = Math.max(200, Math.floor(rect.height));
            edcCanvas.width = ew * dpr;
            edcCanvas.height = eh * dpr;
            ectx.setTransform(dpr, 0, 0, dpr, 0, 0);
        };
        resizeEdc();
        window.addEventListener("resize", resizeEdc);

        const regs = ["R0", "R1", "SP", "PC", "LR", "PSR", "BUS", "IRQ"];
        let tick = 0;

        const renderEdc = () => {
            tick += 0.04;
            ectx.clearRect(0, 0, ew, eh);

            // Subtle grid
            ectx.strokeStyle = `rgba(${palette.fieldRgb}, 0.07)`;
            ectx.lineWidth = 1;
            for (let gx = 0; gx < ew; gx += 32) {
                ectx.beginPath();
                ectx.moveTo(gx, 0);
                ectx.lineTo(gx, eh);
                ectx.stroke();
            }
            for (let gy = 0; gy < eh; gy += 32) {
                ectx.beginPath();
                ectx.moveTo(0, gy);
                ectx.lineTo(ew, gy);
                ectx.stroke();
            }

            // Live clock & bus trace
            ectx.strokeStyle = palette.accent;
            ectx.lineWidth = 1.5;
            ectx.beginPath();
            const midY = eh * 0.44;
            for (let x = 24; x < ew - 24; x += 4) {
                const sq = Math.sin(x * 0.06 - tick * 3.0) > 0 ? -18 : 18;
                const env = Math.sin(x * 0.015 + tick) * 0.5 + 0.5;
                const y = midY + sq * env;
                if (x === 24) ectx.moveTo(x, y);
                else ectx.lineTo(x, y);
            }
            ectx.stroke();

            // Register readout lines
            ectx.font = '11px "IBM Plex Mono", monospace';
            ectx.textAlign = "left";
            ectx.fillStyle = `rgba(${palette.fieldRgb}, 0.65)`;
            const colStep = Math.max(100, Math.floor((ew - 48) / 4));
            regs.forEach((reg, idx) => {
                const col = idx % 4;
                const row = Math.floor(idx / 4);
                const val = Math.floor(((Math.sin(tick * (idx + 1) * 0.4) * 0.5 + 0.5) * 0xffff))
                    .toString(16)
                    .toUpperCase()
                    .padStart(4, "0");
                ectx.fillText(`${reg}: 0x${val}`, 24 + col * colStep, eh * 0.66 + row * 20);
            });

            if (!reducedMotion) {
                requestAnimationFrame(renderEdc);
            }
        };
        requestAnimationFrame(renderEdc);
    }

    // -------------------------------------------------------------------------
    // Cinema Modal & Direct Link Routing (CYBERDECK_01 Reel)
    // -------------------------------------------------------------------------
    const ASSET_ROOT = document.currentScript && document.currentScript.src
        ? new URL(".", document.currentScript.src).href
        : "./";
    const VIDEO_SRC = new URL("OnePeiceCyberDeck(GOAT).mp4", ASSET_ROOT).href;
    const VIDEO_POSTER = new URL("assets/cyberdeck.jpeg", ASSET_ROOT).href;
    const isCyberdeckRoute = document.body.dataset.route === "cyberdeck";

    const videoPlayOverlay = document.getElementById("video-play-overlay");
    const modalCopyBtn = document.getElementById("modal-copy");
    const cardCopyBtn = document.getElementById("cyberdeck-copy-link");

    function getCyberdeckShareUrl() {
        if (window.location.protocol === "file:") {
            return new URL("index.html#cyberdeck", ASSET_ROOT).href;
        }
        return new URL("cyberdeck/", ASSET_ROOT).href;
    }

    function setPlayOverlayVisible(visible) {
        if (!videoPlayOverlay) return;
        videoPlayOverlay.classList.toggle("hidden", !visible);
    }

    function hasCyberdeckDeepLink() {
        const params = new URLSearchParams(window.location.search);
        const reel = (params.get("reel") || params.get("video") || "").toLowerCase();
        const hash = window.location.hash.replace(/^#/, "").toLowerCase();
        return reel === "cyberdeck" || hash === "cyberdeck";
    }

    function clearDeepLinkFromUrl() {
        if (window.location.protocol === "file:" || !hasCyberdeckDeepLink()) return;
        const cleanUrl = new URL(window.location.href);
        cleanUrl.searchParams.delete("reel");
        cleanUrl.searchParams.delete("video");
        if (cleanUrl.hash.toLowerCase() === "#cyberdeck") cleanUrl.hash = "";
        window.history.replaceState(null, "", cleanUrl.pathname + cleanUrl.search + cleanUrl.hash);
    }

    function openModal({ autoplay = true } = {}) {
        if (modalVideo.src !== VIDEO_SRC) {
            modalVideo.src = VIDEO_SRC;
        }
        if (!modalVideo.poster) {
            modalVideo.poster = VIDEO_POSTER;
        }
        modalVideo.muted = false;
        modal.classList.remove("hidden");

        if (autoplay) {
            setPlayOverlayVisible(false);
            modalVideo.play().catch(() => {
                setPlayOverlayVisible(true);
            });
        } else {
            modalVideo.pause();
            setPlayOverlayVisible(true);
        }
    }

    function closeModal() {
        if (isCyberdeckRoute) {
            window.location.href = ASSET_ROOT;
            return;
        }
        modal.classList.add("hidden");
        setPlayOverlayVisible(false);
        modalVideo.pause();
        modalVideo.removeAttribute("src");
        modalVideo.load();
        clearDeepLinkFromUrl();
    }

    function fallbackCopyText(text) {
        const tmp = document.createElement("textarea");
        tmp.value = text;
        tmp.setAttribute("readonly", "");
        tmp.style.position = "fixed";
        tmp.style.left = "-9999px";
        tmp.style.top = "0";
        document.body.appendChild(tmp);
        tmp.focus({ preventScroll: true });
        tmp.select();
        tmp.setSelectionRange(0, text.length);
        const ok = document.execCommand("copy");
        tmp.remove();
        return ok;
    }

    async function copyShareLink(btn, copiedLabel = "COPIED") {
        const url = getCyberdeckShareUrl();
        let copied = false;
        if (navigator.clipboard && window.isSecureContext) {
            try {
                await navigator.clipboard.writeText(url);
                copied = true;
            } catch {
                copied = false;
            }
        }
        if (!copied) {
            try {
                copied = fallbackCopyText(url);
            } catch {
                copied = false;
            }
        }
        if (!copied) {
            window.prompt("Copy direct video link:", url);
            return;
        }
        const original = btn.dataset.label || btn.textContent;
        btn.dataset.label = original;
        btn.textContent = copiedLabel;
        btn.classList.add("is-copied");
        clearTimeout(btn._copyTimer);
        btn._copyTimer = setTimeout(() => {
            btn.textContent = original;
            btn.classList.remove("is-copied");
        }, 1800);
    }

    if (videoPlayOverlay) {
        videoPlayOverlay.addEventListener("click", (e) => {
            e.stopPropagation();
            modalVideo.muted = false;
            modalVideo.play().catch(() => {});
        });
    }

    modalVideo.addEventListener("play", () => {
        setPlayOverlayVisible(false);
    });

    if (modalCopyBtn) {
        modalCopyBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            copyShareLink(modalCopyBtn, "COPIED ✓");
        });
    }

    if (cardCopyBtn) {
        cardCopyBtn.addEventListener("click", (e) => {
            e.stopPropagation();
            copyShareLink(cardCopyBtn, "LINK COPIED ✓");
        });
    }

    if (cyberdeckTrigger) {
        cyberdeckTrigger.addEventListener("click", () => openModal({ autoplay: true }));
        cyberdeckTrigger.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                openModal({ autoplay: true });
            }
        });
    }

    modalClose.addEventListener("click", closeModal);
    modalBackdrop.addEventListener("click", closeModal);

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !modal.classList.contains("hidden")) {
            closeModal();
        } else if (e.key === "t" && modal.classList.contains("hidden")) {
            cycleTheme();
        }
    });

    window.addEventListener("hashchange", () => {
        if (hasCyberdeckDeepLink() && modal.classList.contains("hidden")) {
            openModal({ autoplay: false });
        }
    });

    if (isCyberdeckRoute || hasCyberdeckDeepLink()) {
        openModal({ autoplay: false });
    }
})();
