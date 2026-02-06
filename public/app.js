let state = {
  page: 1,
  limit: 5,
  done: "",
  priority: "",
  q: ""
};

const el = (id) => document.getElementById(id);

const list = el("list");
const info = el("info");
const prev = el("prev");
const next = el("next");

function buildUrl() {
  const params = new URLSearchParams();
  params.set("page", String(state.page));
  params.set("limit", String(state.limit));
  if (state.done) params.set("done", state.done);
  if (state.priority) params.set("priority", state.priority);
  if (state.q) params.set("q", state.q);
  return `/api/tasks?${params.toString()}`;
}

async function load() {
  const res = await fetch(buildUrl());
  const data = await res.json();

  list.innerHTML = "";
  data.items.forEach(t => {
    const li = document.createElement("li");
    li.className = t.done ? "done" : "";

    // checkbox para toggle done (PATCH)
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = t.done;
    cb.style.marginRight = "8px";
    cb.onchange = async () => {
      await fetch(`/api/tasks/${t.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ done: cb.checked })
      });
      load();
    };

    // botón borrar
    const del = document.createElement("button");
    del.textContent = "Borrar";
    del.style.marginLeft = "10px";
    del.onclick = async () => {
      await fetch(`/api/tasks/${t.id}`, { method: "DELETE" });
      // si borras la última de una página, intenta retroceder
      if (data.items.length === 1 && state.page > 1) state.page--;
      load();
    };

    li.appendChild(cb);
    li.appendChild(document.createTextNode(`${t.title} [${t.priority}] (id:${t.id})`));
    li.appendChild(del);

    list.appendChild(li);
  });

  info.textContent = `Página ${data.page} / ${data.totalPages} — Total: ${data.count}`;

  prev.disabled = state.page <= 1;
  next.disabled = state.page >= data.totalPages;
}

prev.onclick = () => { state.page--; load(); };
next.onclick = () => { state.page++; load(); };

el("btnApply").onclick = () => {
  state.q = el("q").value.trim();
  state.done = el("done").value;
  state.priority = el("priority").value;
  state.limit = parseInt(el("limit").value, 10);
  state.page = 1;
  load();
};

el("btnCreate").onclick = async () => {
  const title = el("newTitle").value.trim();
  const priority = el("newPriority").value;

  if (!title) {
    alert("Escribe un título");
    return;
  }

  await fetch("/api/tasks", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, priority })
  });

  el("newTitle").value = "";
  state.page = 1;
  load();
};

const statsEl = el("stats");

el("btnStats").onclick = async () => {

  const res = await fetch("/api/tasks/stats");
  const data = await res.json();

  statsEl.innerHTML = `
    <b>Total:</b> ${data.total}<br>
    <b>Hechas:</b> ${data.done}<br>
    <b>Pendientes:</b> ${data.pending}<br>

    <b>Por prioridad:</b><br>
    Baja: ${data.byPriority.baja}<br>
    Alta: ${data.byPriority.alta}<br>
    Media: ${data.byPriority.media}<br>
  `
};

// Primera carga
load();
