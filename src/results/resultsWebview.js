const vscode = acquireVsCodeApi();

const tabs = [...document.querySelectorAll(".tab")];
const panels = [...document.querySelectorAll(".panel")];
const tableContainer = document.getElementById("table");
const jsonContent = document.getElementById("jsonContent");
const statsContent = document.getElementById("statsContent");
const planContent = document.getElementById("planContent");

let rows = [];
let page = 0;
const pageSize = 50;

function setTab(tabId) {
  tabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === tabId));
  panels.forEach((panel) => panel.classList.toggle("active", panel.id === tabId));
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => setTab(tab.dataset.tab));
});

[...document.querySelectorAll("[data-export]")].forEach((button) => {
  button.addEventListener("click", () => {
    vscode.postMessage({ type: "export", format: button.dataset.export, rows });
  });
});

function formatCell(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function renderTable() {
  const current = rows.slice(page * pageSize, (page + 1) * pageSize);
  const columns = [...new Set(current.flatMap((row) => (row && typeof row === "object" ? Object.keys(row) : ["value"])))];

  const table = document.createElement("table");
  table.className = "table";

  const head = document.createElement("thead");
  const headRow = document.createElement("tr");
  columns.forEach((col) => {
    const th = document.createElement("th");
    th.textContent = col;
    headRow.appendChild(th);
  });
  head.appendChild(headRow);
  table.appendChild(head);

  const body = document.createElement("tbody");
  current.forEach((row) => {
    const tr = document.createElement("tr");
    columns.forEach((col) => {
      const td = document.createElement("td");
      if (row && typeof row === "object" && col in row) {
        td.textContent = formatCell(row[col]);
      } else if (col === "value") {
        td.textContent = formatCell(row);
      }
      tr.appendChild(td);
    });
    body.appendChild(tr);
  });
  table.appendChild(body);

  tableContainer.innerHTML = "";
  tableContainer.appendChild(table);

  const pagination = document.createElement("div");
  pagination.className = "pagination";

  const prev = document.createElement("button");
  prev.textContent = "Prev";
  prev.disabled = page === 0;
  prev.addEventListener("click", () => {
    page -= 1;
    renderTable();
  });

  const next = document.createElement("button");
  next.textContent = "Next";
  next.disabled = (page + 1) * pageSize >= rows.length;
  next.addEventListener("click", () => {
    page += 1;
    renderTable();
  });

  const info = document.createElement("span");
  info.textContent = `Page ${page + 1} / ${Math.max(1, Math.ceil(rows.length / pageSize))}`;

  pagination.appendChild(prev);
  pagination.appendChild(next);
  pagination.appendChild(info);
  tableContainer.appendChild(pagination);
}

window.addEventListener("message", (event) => {
  const message = event.data;
  if (message.type === "render") {
    rows = message.rows ?? [];
    page = 0;
    jsonContent.textContent = JSON.stringify(message.rows, null, 2);
    statsContent.textContent = JSON.stringify(message.stats ?? {}, null, 2);
    planContent.textContent = JSON.stringify(message.plan ?? {}, null, 2);
    renderTable();
  }
});
