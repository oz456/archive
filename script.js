(() => {
    const BUFFERS = [
        { id: "manifesto", file: "00_manifesto.md", meta: "utf-8 · md" },
        { id: "systems", file: "01_systems.sys", meta: "utf-8 · sys" },
        { id: "cyberdeck", file: "02_cyberdeck_01.hw", meta: "utf-8 · hw" },
        { id: "edc", file: "03_edc_machine.os", meta: "utf-8 · bare-metal" },
        { id: "signal", file: "04_signal_lab.dsp", meta: "utf-8 · dsp" },
    ];

    const THEMES = ["obsidian", "phosphor", "amber", "paper"];

    let activeIndex = 0;
    let themeIndex = 0;

    // DOM refs
    const tree = document.getElementById("tree");
    const mobileToggle = document.getElementById("mobile-tree-toggle");
    const mobileActiveFile = document.getElementById("mobile-active-file");
    const winbarPath = document.getElementById("winbar-path");
    const winbarMeta = document.getElementById("winbar-meta");
    const statePos = document.getElementById("state-pos");
    const stateSig = document.getElementById("state-sig");
    const modeBadge = document.getElementById("mode-badge");
    const themeToggle = document.getElementById("theme-toggle");
    const themeName = document.getElementById("theme-name");

    const cmdline = document.getElementById("cmdline");
    const cmdInput = document.getElementById("cmd-input");
    const cmdTrigger = document.getElementById("cmd-trigger");
    const cmdHint = document.getElementById("cmd-hint");

    const modal = document.getElementById("video-modal");
    const modalVideo = document.getElementById("modal-video");
    const modalClose = document.getElementById("modal-close");
    const modalBg = document.getElementById("modal-bg");
    const playCyberdeck = document.getElementById("play-cyberdeck");

    const treeItems = Array.from(document.querySelectorAll(".tree-item"));
    const bufViews = Array.from(document.querySelectorAll(".buf-view"));

    // Signal Lab State
    const signalState = {
        mode: "IDLE",
        freq: 2.2,
        amp: 0.38,
        kick: 0,
        phase: 0,
        sweepTarget: null,
    };

    function setBuffer(index, updateHash = true) {
        const clamped = (index + BUFFERS.length) % BUFFERS.length;
        activeIndex = clamped;
        const buf = BUFFERS[clamped];

        treeItems.forEach((btn, i) => {
            const active = i === clamped;
            btn.classList.toggle("is-active", active);
            btn.setAttribute("aria-selected", active ? "true" : "false");
        });

        bufViews.forEach((view) => {
            view.classList.toggle("is-active", view.dataset.buf === buf.id);
        });

        winbarPath.textContent = `~/archive/${buf.file}`;
        winbarMeta.textContent = buf.meta;
        mobileActiveFile.textContent = buf.file;
        statePos.textContent = `${clamped + 1}/${BUFFERS.length}`;

        if (updateHash) {
            history.replaceState(null, "", `#${buf.file}`);
        }

        // Collapse mobile tree after selection
        tree.classList.remove("is-open");
        mobileToggle.setAttribute("aria-expanded", "false");
    }

    function setBufferById(id) {
        const idx = BUFFERS.findIndex((b) => b.id === id);
        if (idx !== -1) setBuffer(idx);
    }

    function cycleTheme(nextName) {
        if (nextName && THEMES.includes(nextName)) {
            themeIndex = THEMES.indexOf(nextName);
        } else {
            themeIndex = (themeIndex + 1) % THEMES.length;
        }
        const theme = THEMES[themeIndex];
        document.body.dataset.theme = theme;
        themeName.textContent = theme;
    }

    function openCmdline() {
        cmdline.classList.add("is-open");
        cmdline.setAttribute("aria-hidden", "false");
        modeBadge.textContent = "COMMAND";
        cmdInput.value = "";
        cmdHint.textContent = "ESC to close";
        cmdInput.focus();
    }

    function closeCmdline() {
        cmdline.classList.remove("is-open");
        cmdline.setAttribute("aria-hidden", "true");
        modeBadge.textContent = "NORMAL";
        cmdInput.blur();
    }

    function openModal(src) {
        modalVideo.src = src;
        modal.classList.remove("hidden");
        modeBadge.textContent = "PLAY";
        modalVideo.play().catch(() => {});
    }

    function closeModal() {
        modal.classList.add("hidden");
        modalVideo.pause();
        modalVideo.src = "";
        modeBadge.textContent = "NORMAL";
    }

    function triggerSignal(kind) {
        const readout = document.getElementById("osc-readout");
        document.querySelectorAll(".sig-btn").forEach((b) => {
            b.classList.toggle("is-active", b.dataset.sig === kind && kind !== "reset");
        });

        if (kind === "energy") {
            signalState.mode = "SURGE";
            signalState.amp = 0.86;
            signalState.freq = 3.4;
            signalState.kick = 1.0;
        } else if (kind === "frequency") {
            signalState.mode = "SWEEP";
            signalState.amp = 0.55;
            signalState.freq = 7.5;
            signalState.sweepTarget = Date.now() + 2400;
        } else if (kind === "vibration") {
            signalState.mode = "KINETIC";
            signalState.amp = 0.72;
            signalState.freq = 4.5;
            signalState.kick = 1.4;
        } else {
            signalState.mode = "IDLE";
            signalState.amp = 0.38;
            signalState.freq = 2.2;
            signalState.kick = 0;
            signalState.sweepTarget = null;
        }

        stateSig.textContent = signalState.mode;
        if (readout) {
            const hz = (signalState.freq * 27.2).toFixed(1);
            const vpp = (signalState.amp * 1.1).toFixed(2);
            readout.textContent = `MODE: ${signalState.mode} // ${hz} Hz // ${vpp} Vpp`;
        }
    }

    function runCommand(raw) {
        const cmd = raw.trim().toLowerCase();
        if (!cmd) {
            closeCmdline();
            return;
        }

        if (cmd === "help" || cmd === "h" || cmd === "?") {
            cmdHint.textContent = "cmds: 1-5, theme, obsidian/phosphor/amber/paper, play, energy, freq, vib";
            return;
        }
        if (cmd === "theme" || cmd === "t") {
            cycleTheme();
            closeCmdline();
            return;
        }
        if (THEMES.includes(cmd)) {
            cycleTheme(cmd);
            closeCmdline();
            return;
        }
        if (["1", "2", "3", "4", "5"].includes(cmd)) {
            setBuffer(Number(cmd) - 1);
            closeCmdline();
            return;
        }
        if (cmd === "manifesto" || cmd === "home") {
            setBufferById("manifesto");
            closeCmdline();
            return;
        }
        if (cmd === "systems" || cmd === "sys") {
            setBufferById("systems");
            closeCmdline();
            return;
        }
        if (cmd === "cyberdeck" || cmd === "hw") {
            setBufferById("cyberdeck");
            closeCmdline();
            return;
        }
        if (cmd === "play") {
            setBufferById("cyberdeck");
            openModal("OnePeiceCyberDeck(GOAT).mp4");
            closeCmdline();
            return;
        }
        if (cmd === "edc" || cmd === "os") {
            setBufferById("edc");
            closeCmdline();
            return;
        }
        if (cmd === "signal" || cmd === "dsp") {
            setBufferById("signal");
            closeCmdline();
            return;
        }
        if (cmd === "energy" || cmd === "freq" || cmd === "vib" || cmd === "reset") {
            const map = { energy: "energy", freq: "frequency", vib: "vibration", reset: "reset" };
            setBufferById("signal");
            triggerSignal(map[cmd]);
            closeCmdline();
            return;
        }

        cmdHint.textContent = `unknown: ${cmd} (try 'help')`;
    }

    // Bind UI events
    treeItems.forEach((btn, idx) => {
        btn.addEventListener("click", () => setBuffer(idx));
    });

    document.querySelectorAll("[data-jump]").forEach((btn) => {
        btn.addEventListener("click", () => setBufferById(btn.dataset.jump));
    });

    document.querySelector(".brand").addEventListener("click", (e) => {
        e.preventDefault();
        setBufferById("manifesto");
    });

    mobileToggle.addEventListener("click", () => {
        const open = tree.classList.toggle("is-open");
        mobileToggle.setAttribute("aria-expanded", open ? "true" : "false");
    });

    themeToggle.addEventListener("click", () => cycleTheme());
    cmdTrigger.addEventListener("click", openCmdline);

    if (playCyberdeck) {
        playCyberdeck.addEventListener("click", () => openModal("OnePeiceCyberDeck(GOAT).mp4"));
    }
    modalClose.addEventListener("click", closeModal);
    modalBg.addEventListener("click", closeModal);

    document.querySelectorAll(".sig-btn").forEach((btn) => {
        btn.addEventListener("click", () => triggerSignal(btn.dataset.sig));
    });

    cmdInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            runCommand(cmdInput.value);
        } else if (e.key === "Escape") {
            e.preventDefault();
            closeCmdline();
        }
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            if (!modal.classList.contains("hidden")) {
                closeModal();
                return;
            }
            if (cmdline.classList.contains("is-open")) {
                closeCmdline();
                return;
            }
        }

        // Ignore shortcuts while typing in command input
        if (document.activeElement === cmdInput) return;
        if (!modal.classList.contains("hidden")) return;

        if (e.key === ":" || (e.key === "k" && (e.metaKey || e.ctrlKey))) {
            e.preventDefault();
            openCmdline();
        } else if (e.key === "j" || e.key === "ArrowDown") {
            e.preventDefault();
            setBuffer(activeIndex + 1);
        } else if (e.key === "k" || e.key === "ArrowUp") {
            e.preventDefault();
            setBuffer(activeIndex - 1);
        } else if (["1", "2", "3", "4", "5"].includes(e.key)) {
            setBuffer(Number(e.key) - 1);
        } else if (e.key === "t") {
            cycleTheme();
        } else if (e.key === "?") {
            openCmdline();
            runCommand("help");
        }
    });

    // Procedural Hardware Bus Noise (EDC Machine)
    function initNoiseCanvas() {
        const canvas = document.getElementById("noise-canvas");
        if (!canvas) return;
        const ctx = canvas.getContext("2d");
        let w = 0;
        let h = 0;

        const resize = () => {
            const rect = canvas.parentElement.getBoundingClientRect();
            w = canvas.width = Math.max(160, Math.floor(rect.width / 2));
            h = canvas.height = Math.max(100, Math.floor(rect.height / 2));
        };
        resize();
        window.addEventListener("resize", resize);

        const draw = () => {
            if (BUFFERS[activeIndex].id === "edc") {
                const img = ctx.createImageData(w, h);
                const data = img.data;
                const accent = getComputedStyle(document.body).getPropertyValue("--accent").trim();
                for (let i = 0; i < data.length; i += 4) {
                    const r = Math.random();
                    if (r > 0.92) {
                        const v = Math.floor(Math.random() * 110 + 40);
                        data[i] = v;
                        data[i + 1] = v;
                        data[i + 2] = v;
                        data[i + 3] = 255;
                    } else {
                        data[i] = 12;
                        data[i + 1] = 11;
                        data[i + 2] = 13;
                        data[i + 3] = 255;
                    }
                }
                ctx.putImageData(img, 0, 0);

                // Subtle scan bar
                const y = (Date.now() * 0.04) % h;
                ctx.fillStyle = accent;
                ctx.globalAlpha = 0.22;
                ctx.fillRect(0, y, w, 2);
                ctx.globalAlpha = 1;
            }
            requestAnimationFrame(draw);
        };
        requestAnimationFrame(draw);
    }

    // Real-time Oscilloscope (Signal Lab)
    function initSignalCanvas() {
        const canvas = document.getElementById("signal-canvas");
        if (!canvas) return;
        const ctx = canvas.getContext("2d");

        const resize = () => {
            const rect = canvas.parentElement.getBoundingClientRect();
            canvas.width = Math.max(300, Math.floor(rect.width));
            canvas.height = Math.max(160, Math.floor(rect.height));
        };
        resize();
        window.addEventListener("resize", resize);

        const draw = () => {
            if (BUFFERS[activeIndex].id === "signal") {
                const w = canvas.width;
                const h = canvas.height;
                const styles = getComputedStyle(document.body);
                const bg = styles.getPropertyValue("--bg-elev").trim();
                const line = styles.getPropertyValue("--line").trim();
                const accent = styles.getPropertyValue("--accent").trim();
                const dim = styles.getPropertyValue("--dim").trim();

                ctx.fillStyle = bg;
                ctx.fillRect(0, 0, w, h);

                // Grid lines
                ctx.strokeStyle = line;
                ctx.lineWidth = 1;
                for (let x = 0; x < w; x += 48) {
                    ctx.beginPath();
                    ctx.moveTo(x, 0);
                    ctx.lineTo(x, h);
                    ctx.stroke();
                }
                for (let y = 0; y < h; y += 48) {
                    ctx.beginPath();
                    ctx.moveTo(0, y);
                    ctx.lineTo(w, y);
                    ctx.stroke();
                }

                // Sweep modulation
                let activeFreq = signalState.freq;
                if (signalState.sweepTarget) {
                    const rem = signalState.sweepTarget - Date.now();
                    if (rem > 0) {
                        activeFreq = 2.5 + Math.sin((rem / 2400) * Math.PI) * 8.0;
                    } else {
                        signalState.sweepTarget = null;
                    }
                }

                // Decay kinetic kick
                signalState.kick *= 0.94;
                signalState.phase += 0.045;

                // Secondary harmonic trace
                ctx.strokeStyle = dim;
                ctx.lineWidth = 1;
                ctx.beginPath();
                for (let x = 0; x < w; x++) {
                    const t = (x / w) * Math.PI * 2 * (activeFreq * 0.5);
                    const y = h / 2 + Math.sin(t - signalState.phase * 0.7) * (h * 0.18);
                    if (x === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.stroke();

                // Primary trace
                ctx.strokeStyle = accent;
                ctx.lineWidth = 2;
                ctx.beginPath();
                for (let x = 0; x < w; x++) {
                    const t = (x / w) * Math.PI * 2 * activeFreq;
                    const jitter = signalState.kick > 0.02 ? (Math.random() - 0.5) * signalState.kick * 28 : 0;
                    const amp = h * 0.36 * signalState.amp;
                    const y = h / 2 + Math.sin(t + signalState.phase) * amp + jitter;
                    if (x === 0) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }
                ctx.stroke();
            }
            requestAnimationFrame(draw);
        };
        requestAnimationFrame(draw);
    }

    // Boot from URL hash if present
    const hash = window.location.hash.replace("#", "");
    const initialIdx = BUFFERS.findIndex((b) => b.file === hash || b.id === hash);
    setBuffer(initialIdx !== -1 ? initialIdx : 0, false);

    initNoiseCanvas();
    initSignalCanvas();
})();
