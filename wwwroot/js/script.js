const STORAGE_KEY = "rps_moves";
const DEFAULT_MOVES = ["Rock", "Paper", "Scissors"];

let currentCommit = null;
let lastReveal = null;

function showAlert(msg) {
    const box = document.getElementById("alertBox");
    box.textContent = msg;
    box.classList.remove("d-none");
}

function hideAlert() {
    document.getElementById("alertBox").classList.add("d-none");
}

function getMoves() {
    try {
        const raw = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
        if (Array.isArray(raw) && raw.length >= 3 && raw.length % 2 === 1) {
            return raw;
        }
    } catch {}
    return [...DEFAULT_MOVES];
}

function renderMoves() {
    const moves = getMoves();

    const grid = document.getElementById("movesGrid");
    grid.innerHTML = "";
    moves.forEach((move, idx) => {
        const col = document.createElement("div");
        col.className = "col";
        col.innerHTML = `
                    <button type="button" class="card move-btn w-100 text-start p-3">
                        <span class="font-monospace text-body-secondary" style="font-size: 0.75rem;">#${idx + 1}</span>
                        <span class="fw-semibold fs-6">${move}</span>
                    </button>
                `;
        col.querySelector("button").addEventListener("click", () => playMove(move));
        grid.appendChild(col);
    });
}

async function initCommit() {
    const moves = getMoves();
    const res = await fetch("/api/commit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moves })
    });
    if (!res.ok) return;
    currentCommit = await res.json();
    document.getElementById("commitHash").textContent = `commit: ${currentCommit.commit}`;
    document.getElementById("verifyCommit").textContent = currentCommit.commit;
}

async function playMove(move) {
    hideAlert();
    const moves = getMoves();
    document.getElementById("playerPick").textContent = move;

    const res = await fetch("/api/play", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ move, moves, roundId: currentCommit?.roundId })
    });

    if (res.status === 400) {
        sessionStorage.removeItem(STORAGE_KEY);
        showAlert("Invalid move set in sessionStorage — reset to Rock / Paper / Scissors.");
        renderMoves();
        await initCommit();
        return;
    }
    if (!res.ok) return;

    const data = await res.json();
    lastReveal = data;
    document.getElementById("cpuPick").textContent = data.cpuMove;
    document.getElementById("verifyReveal").textContent = JSON.stringify({
        cpuMove: data.cpuMove,
        nonce: data.nonce
    });

    const badge = document.getElementById("outcomeBadge");
    badge.textContent = data.outcome;
    badge.className = "badge text-uppercase px-3 py-2 " + (
        data.outcome === "win" ? "text-bg-success" :
            data.outcome === "lose" ? "text-bg-danger" :
                "text-bg-secondary"
    );

    await initCommit();
}

document.getElementById("newRoundBtn").addEventListener("click", initCommit);

document.getElementById("verifyBtn").addEventListener("click", async () => {
    const status = document.getElementById("verifyStatus");
    if (!lastReveal) {
        status.textContent = "Play a round first.";
        return;
    }
    const res = await fetch("/api/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(lastReveal)
    });
    const ok = res.ok && (await res.json()).valid;
    status.textContent = ok ? "Valid — CPU did not cheat" : "Mismatch!";
});

document.getElementById("chatForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const input = document.getElementById("chatInput");
    const q = input.value.trim();
    if (!q) return;
    input.value = "";

    const log = document.getElementById("chatLog");
    log.innerHTML += `<div class="p-2 rounded bg-warning-subtle text-warning-emphasis small ms-4">${q}</div>`;

    const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: q, moves: getMoves() })
    });
    const data = res.ok ? await res.json() : { answer: "AI endpoint unavailable." };
    log.innerHTML += `<div class="p-2 rounded border bg-body-secondary small me-4">${data.answer}</div>`;
    log.scrollTop = log.scrollHeight;
});

renderMoves();
initCommit();