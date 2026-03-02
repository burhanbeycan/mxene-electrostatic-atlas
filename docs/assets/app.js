async function loadJSON(path) {
  const res = await fetch(path);
  if (!res.ok) throw new Error(`Failed to load ${path}`);
  return await res.json();
}

function uniq(values) {
  return Array.from(new Set(values)).sort();
}

function populateSelect(sel, values, allLabel="All") {
  sel.innerHTML = "";
  const optAll = document.createElement("option");
  optAll.value = "";
  optAll.textContent = allLabel;
  sel.appendChild(optAll);
  values.forEach(v => {
    const opt = document.createElement("option");
    opt.value = v;
    opt.textContent = v;
    sel.appendChild(opt);
  });
}

function formatNumber(x) {
  if (x === null || x === undefined || x === "") return "";
  const n = Number(x);
  if (!Number.isFinite(n)) return String(x);
  return n.toFixed(3);
}

function renderTable(tbody, rows) {
  tbody.innerHTML = "";
  rows.forEach(r => {
    const tr = document.createElement("tr");
    const cells = [
      r.material_id, r.mxene_formula, r.family, r.M_element, r.termination_top,
      formatNumber(r.work_function_eV),
      formatNumber(r.surface_field_strength_V_perA),
      formatNumber(r.esp_surface_rms_eV),
      formatNumber(r.polymer_stabilization_score)
    ];
    cells.forEach(c => {
      const td = document.createElement("td");
      td.textContent = c ?? "";
      tr.appendChild(td);
    });
    tr.addEventListener("click", () => showDetails(r));
    tbody.appendChild(tr);
  });
}

function renderScatter(rows) {
  const x = rows.map(r => r.work_function_eV);
  const y = rows.map(r => r.surface_field_strength_V_perA);
  const text = rows.map(r => r.material_id);
  const trace = { x, y, text, mode: "markers", type: "scatter" };
  const layout = { xaxis: { title: "Work function (eV)" }, yaxis: { title: "Surface field strength (V/Å)" }, margin: { t: 20 } };
  Plotly.newPlot("scatter", [trace], layout, {displayModeBar: false});
}

async function showDetails(row) {
  const card = document.getElementById("detailCard");
  const box = document.getElementById("detailBox");
  card.style.display = "block";
  box.innerHTML = "";

  const fields = [
    ["material_id", row.material_id],
    ["formula", row.mxene_formula],
    ["family", row.family],
    ["M", row.M_element],
    ["X", row.X_element],
    ["termination_top", row.termination_top],
    ["termination_bottom", row.termination_bottom],
    ["work_function_eV", formatNumber(row.work_function_eV)],
    ["vacuum_level_eV", formatNumber(row.vacuum_level_eV)],
    ["surface_field_strength_V_perA", formatNumber(row.surface_field_strength_V_perA)],
    ["dipole_density_D_perA2", formatNumber(row.dipole_density_D_perA2)],
    ["esp_surface_rms_eV", formatNumber(row.esp_surface_rms_eV)],
  ];
  fields.forEach(([k,v]) => {
    const div = document.createElement("div");
    div.innerHTML = `<strong>${k}</strong><br/>${v ?? ""}`;
    box.appendChild(div);
  });

  // Load planar V(z) profile if available
  const profilePath = `data/esp_profiles/${row.material_id}_Vplanar.json`;
  try {
    const prof = await loadJSON(profilePath);
    const z = prof.map(p => p.z_A);
    const V = prof.map(p => p.Vplanar_eV);
    const trace = { x: z, y: V, mode: "lines", type: "scatter" };
    const layout = { xaxis: { title: "z (Å)" }, yaxis: { title: "V(z) (eV)" }, margin: { t: 20 } };
    Plotly.newPlot("vzPlot", [trace], layout, {displayModeBar: false});
  } catch (e) {
    Plotly.purge("vzPlot");
    document.getElementById("vzPlot").innerHTML = `<p class="note">No V(z) profile found for this material (expected: ${profilePath}).</p>`;
  }

  card.scrollIntoView({behavior:"smooth"});
}

function applyFilters(allRows) {
  const m = document.getElementById("filterM").value;
  const fam = document.getElementById("filterFamily").value;
  const term = document.getElementById("filterTerm").value;
  const q = document.getElementById("searchBox").value.toLowerCase();

  return allRows.filter(r => {
    if (m && r.M_element !== m) return false;
    if (fam && r.family !== fam) return false;
    if (term && r.termination_top !== term) return false;
    if (q) {
      const hay = `${r.material_id} ${r.mxene_formula} ${r.family} ${r.M_element} ${r.termination_top}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

async function main() {
  const rows = await loadJSON("data/mxene_descriptors_example.json");

  populateSelect(document.getElementById("filterM"), uniq(rows.map(r => r.M_element)));
  populateSelect(document.getElementById("filterFamily"), uniq(rows.map(r => r.family)));
  populateSelect(document.getElementById("filterTerm"), uniq(rows.map(r => r.termination_top)));

  const tbody = document.querySelector("#mxTable tbody");

  function rerender() {
    const filtered = applyFilters(rows);
    renderTable(tbody, filtered);
    renderScatter(filtered);
  }

  ["filterM","filterFamily","filterTerm","searchBox"].forEach(id => {
    document.getElementById(id).addEventListener("input", rerender);
    document.getElementById(id).addEventListener("change", rerender);
  });

  rerender();
}

main().catch(err => {
  console.error(err);
  document.body.innerHTML = `<pre style="padding:16px; color:#b00020;">${err}</pre>`;
});
