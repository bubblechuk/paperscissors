const STORAGE_KEY = 'rps_moves'
const DEFAULT_MOVES = ["Rock", "Paper", "Scissors"];
const NAMES = [
    "Osiris",
    "Fire",
    "Borg",
    "Well",
    "Water",
    "Wind",
    "Earth",
    "Spark",
    "Anubis",
    "Ra",
    "Thor",
    "Loki",
    "Chronos",
    "Atlas",
    "Titan",
    "Golem",
    "Wraith",
    "Mirage",
    "Echo",
    "Void",
    "Prism",
    "Vortex",
    "Ash",
    "Frost",
    "Storm"
];
const loadMoves = () => {
    let moves = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
    try {
        if (Array.isArray(moves) && moves.length >=3 && moves.length % 2 === 1) {
            return moves;
        }
    }
    catch {}
    return [...DEFAULT_MOVES];
}

const randomName = (used) => {
    const free = NAMES.filter(n => !used.has(n));
    const pool = free.length ? free : NAMES;
    return pool[Math.floor(Math.random() * pool.length)];
}

const saveMoves = async () => {
    if (moves.length < 3 || moves.length % 2 === 0) {
        setMsg("Need an odd number ≥ 3", "text-danger");
        return;
    }
    const res = await fetch("/api/settings/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moves })
    });
    if (!res.ok) {
        setMsg("Server rejected moves", "text-danger");
        return;
    }
    const data = await res.json();
    moves = data.moves ?? moves;
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(moves));
    setMsg(`Saved (${moves.length} moves)`, "text-success");
}
const setMsg = (text, cls) => {
    const vm = document.getElementById("validationMsg");
    vm.textContent = text;
    vm.className = `ms-auto small ${cls}`;
}
const render = () =>  {
    const list = document.getElementById("moveList");
    list.innerHTML = "";

    moves.forEach((name, idx) => {
        const li = document.createElement("li");
        li.draggable = true;
        li.className = "list-group-item d-flex align-items-center gap-2 rounded border";
        li.innerHTML = `
                    <span class="drag-handle font-monospace text-body-secondary px-1">⋮⋮</span>
                    <span class="font-monospace small text-body-secondary" style="width: 24px;">${idx + 1}</span>
                    <input type="text" class="form-control form-control-sm" value="${name.replace(/"/g, "&quot;")}" />
                    <button type="button" class="btn btn-outline-danger btn-sm" ${moves.length <= 3 ? "disabled" : ""}><i class="bi bi-trash3"></i></button>
                `;

        const input = li.querySelector("input");
        const placeCaretAtEnd = () => input.setSelectionRange(input.value.length, input.value.length);

        input.addEventListener("focus", () => requestAnimationFrame(placeCaretAtEnd));
        input.addEventListener("click", () => requestAnimationFrame(() => {
            if (input.selectionStart === 0 && input.selectionEnd === 0) placeCaretAtEnd();
        }));

        input.addEventListener("change", (e) => {
            moves[idx] = e.target.value.trim() || randomName(new Set(moves));
            saveMoves();
        });

        li.querySelector("button").addEventListener("click", () => {
            if (moves.length <= 3) return;
            moves.splice(idx, 1);
            render();
            saveMoves();
        });

        li.addEventListener("dragstart", () => { dragIndex = idx; li.classList.add("opacity-50"); });
        li.addEventListener("dragend", () => { dragIndex = null; li.classList.remove("opacity-50"); });
        li.addEventListener("dragover", (e) => e.preventDefault());

        list.appendChild(li);
    });
}

const moveList = document.getElementById("moveList");
moveList.addEventListener("dragover", (e) => e.preventDefault());
moveList.addEventListener("drop", (e) => {
    e.preventDefault();
    if (dragIndex === null) return;

    const items = [...moveList.children];
    let targetIndex = 0;
    while (targetIndex < items.length) {
        const rect = items[targetIndex].getBoundingClientRect();
        if (e.clientY < rect.top + rect.height / 2) break;
        targetIndex++;
    }

    if (targetIndex > dragIndex) targetIndex--;
    if (targetIndex === dragIndex) return;

    const [moved] = moves.splice(dragIndex, 1);
    moves.splice(targetIndex, 0, moved);
    render();
    saveMoves();
});
document.getElementById("addBtn").addEventListener("click", async () => {
    const used = new Set(moves);
    const a = randomName(used); used.add(a);
    moves.push(a);
    render();
    saveMoves();
});

document.getElementById("resetBtn").addEventListener("click", async () => {
    moves = [...DEFAULT_MOVES];
    render();
    saveMoves();
});

let moves = loadMoves();
let dragIndex = null;
render();