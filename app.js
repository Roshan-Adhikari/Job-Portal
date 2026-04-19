/* js/app.js — JobScout v2: dark/light mode + city dropdown + fixed resume */

/* ============================================================  CITIES  */
const CITIES = [
  { group:"Metro",   cities:[
    { label:"Bengaluru", value:"bengaluru", flag:"🏙️" },
    { label:"Mumbai",    value:"mumbai",    flag:"🌊" },
    { label:"Delhi NCR", value:"delhi",     flag:"🏛️" },
    { label:"Hyderabad", value:"hyderabad", flag:"💎" },
    { label:"Chennai",   value:"chennai",   flag:"🌴" },
    { label:"Pune",      value:"pune",      flag:"🎓" },
    { label:"Kolkata",   value:"kolkata",   flag:"🎭" },
  ]},
  { group:"Tier 2",  cities:[
    { label:"Ahmedabad", value:"ahmedabad", flag:"🏗️" },
    { label:"Jaipur",    value:"jaipur",    flag:"🏯" },
    { label:"Kochi",     value:"kochi",     flag:"⛵" },
    { label:"Chandigarh",value:"chandigarh",flag:"🌳" },
    { label:"Indore",    value:"indore",    flag:"🏪" },
    { label:"Nagpur",    value:"nagpur",    flag:"🍊" },
    { label:"Coimbatore",value:"coimbatore",flag:"⚙️" },
  ]},
  { group:"Remote",  cities:[
    { label:"Remote / WFH", value:"remote", flag:"🌐" },
    { label:"Pan India",    value:"pan_india", flag:"🇮🇳" },
  ]},
];

let selectedCity = { label:"Bengaluru", value:"bengaluru" };
let allCityFlat  = CITIES.flatMap(g => g.cities);

/* ============================================================  STATE  */
const State = {
  jobs: [...JOBS_DATA],
  saved: new Set(),
  resumeSkills: [],
  hasResume: false,
  currentView: "dashboard",
  filters: { search:"", sources:["linkedin","naukri","indeed","iimjobs"], subvertical:"all", type:"", level:"", sort:"recent" }
};

/* ============================================================  INIT  */
document.addEventListener("DOMContentLoaded", () => {
  loadTheme();
  setupNavigation();
  setupChips();
  setupSourceToggles();
  setupDragDrop();
  setupResumeClick();
  buildCityList(allCityFlat);
  updateStats();
  renderJobs(State.jobs);
});

/* ============================================================  THEME  */
function loadTheme() {
  const saved = localStorage.getItem("js_theme") || "light";
  document.documentElement.setAttribute("data-theme", saved);
}
function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme");
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("js_theme", next);
}

/* ============================================================  CITY DROPDOWN  */
function buildCityList(cities) {
  const list = document.getElementById("cityList");
  if (!list) return;
  list.innerHTML = "";

  // Group render
  const groups = {};
  cities.forEach(c => {
    const grp = CITIES.find(g => g.cities.some(x => x.value === c.value))?.group || "Other";
    if (!groups[grp]) groups[grp] = [];
    groups[grp].push(c);
  });

  Object.entries(groups).forEach(([grp, items]) => {
    const lbl = document.createElement("div");
    lbl.className = "city-group-label";
    lbl.textContent = grp;
    list.appendChild(lbl);
    items.forEach(c => {
      const opt = document.createElement("div");
      opt.className = "city-option" + (c.value === selectedCity.value ? " active" : "");
      opt.innerHTML = `<span class="city-flag">${c.flag}</span>${c.label}`;
      opt.onclick = () => selectCity(c);
      list.appendChild(opt);
    });
  });
}

function filterCities(q) {
  const filtered = q.trim()
    ? allCityFlat.filter(c => c.label.toLowerCase().includes(q.toLowerCase()))
    : allCityFlat;
  buildCityList(filtered);
}

function selectCity(city) {
  selectedCity = city;
  document.getElementById("cityLabel").textContent = city.label;
  closeCityMenu();
  applyAllFilters();
}

function toggleCityMenu() {
  const menu = document.getElementById("cityMenu");
  const overlay = document.getElementById("cityOverlay");
  const isOpen = menu.classList.contains("open");
  if (isOpen) { closeCityMenu(); return; }
  menu.classList.add("open");
  overlay.style.display = "block";
  // Reset search
  const inp = document.getElementById("citySearch");
  if (inp) { inp.value = ""; buildCityList(allCityFlat); inp.focus(); }
}

function closeCityMenu() {
  document.getElementById("cityMenu")?.classList.remove("open");
  const ov = document.getElementById("cityOverlay");
  if (ov) ov.style.display = "none";
}

/* ============================================================  NAVIGATION  */
function setupNavigation() {
  document.querySelectorAll(".nav-item").forEach(item => {
    item.addEventListener("click", e => { e.preventDefault(); switchView(item.dataset.view); });
  });
}
function switchView(view) {
  State.currentView = view;
  document.querySelectorAll(".view").forEach(v => v.classList.remove("active"));
  document.getElementById("view-" + view).classList.add("active");
  document.querySelectorAll(".nav-item").forEach(n => n.classList.toggle("active", n.dataset.view === view));
  if (view === "saved") renderSavedJobs();
}
function toggleSidebar() { document.getElementById("sidebar").classList.toggle("open"); }

/* ============================================================  CHIPS & SOURCES  */
function setupChips() {
  document.querySelectorAll("#subverticalChips .chip").forEach(chip => {
    chip.addEventListener("click", () => {
      document.querySelectorAll("#subverticalChips .chip").forEach(c => c.classList.remove("active"));
      chip.classList.add("active");
      State.filters.subvertical = chip.dataset.sv;
      applyAllFilters();
    });
  });
}
function setupSourceToggles() {
  document.querySelectorAll("#sourceToggles input").forEach(input => {
    input.addEventListener("change", () => {
      State.filters.sources = [...document.querySelectorAll("#sourceToggles input:checked")].map(i => i.value);
      applyAllFilters();
    });
  });
}

/* ============================================================  FILTERING  */
function applyAllFilters() {
  State.filters.search = (document.getElementById("globalSearch").value||"").toLowerCase().trim();
  State.filters.type   = document.getElementById("typeFilter").value;
  State.filters.level  = document.getElementById("levelFilter").value;
  State.filters.sort   = document.getElementById("sortFilter").value;

  let filtered = State.jobs.filter(job => {
    const q = State.filters.search;
    const matchSearch = !q || job.title.toLowerCase().includes(q) || job.company.toLowerCase().includes(q) ||
      (job.skills||[]).some(s => s.toLowerCase().includes(q)) || job.desc.toLowerCase().includes(q);
    return matchSearch &&
      State.filters.sources.includes(job.source) &&
      (State.filters.subvertical === "all" || job.subvertical === State.filters.subvertical) &&
      (!State.filters.type  || job.type  === State.filters.type) &&
      (!State.filters.level || job.level === State.filters.level);
  });

  if (State.filters.sort === "recent") filtered.sort((a,b) => new Date(b.posted)-new Date(a.posted));
  else if (State.filters.sort === "applicants") filtered.sort((a,b) => parseInt(a.applicants||999)-parseInt(b.applicants||999));
  else if (State.filters.sort === "match" && State.hasResume) filtered = ResumeEngine.matchJobs(filtered, State.resumeSkills);

  updateStats(filtered);
  renderJobs(filtered);
}

/* ============================================================  STATS  */
function updateStats(jobs) {
  const list = jobs || State.jobs;
  document.getElementById("s-total").textContent = list.length;
  document.getElementById("s-today").textContent = list.filter(j => daysSince(j.posted) <= 1).length;
  document.getElementById("s-companies").textContent = new Set(list.map(j => j.company)).size;
  document.getElementById("s-remote").textContent = list.filter(j => j.workplace==="Remote"||j.workplace==="Hybrid").length;
  const lbl = document.getElementById("resultsLabel");
  if (lbl) lbl.textContent = `${list.length} job${list.length!==1?"s":""} found · ${selectedCity.label}`;
}

/* ============================================================  RENDER  */
function renderJobs(jobs) {
  const container = document.getElementById("jobsList");
  if (!jobs || !jobs.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">🔍</div><p>No jobs match your filters. Try adjusting your search or sub-verticals.</p></div>`;
    return;
  }
  container.innerHTML = jobs.map(j => jobCardHTML(j)).join("");
}

function jobCardHTML(job) {
  const src = SOURCE_META[job.source]||{name:job.source,tagClass:""};
  const days = daysSince(job.posted);
  const postedLabel = days===0?"Today":days===1?"Yesterday":`${days}d ago`;
  const isSaved = State.saved.has(job.id);
  const applyHref = job.applyUrl||job.linkedinUrl||"#";
  const matchBar = State.hasResume && job.matchScore !== undefined
    ? `<div class="match-bar"><div class="match-bar-track"><div class="match-bar-fill" style="width:${job.matchScore}%"></div></div><span class="match-score-text">${job.matchScore}%</span></div>` : "";
  return `<div class="job-card" onclick="openJobModal('${job.id}')">
    <div class="job-card-top">
      <div class="job-card-left">
        <div class="job-title">${esc(job.title)}</div>
        <div class="job-company">${esc(job.company)} &nbsp;·&nbsp; <span class="${src.tagClass}">${src.name}</span></div>
      </div>
      ${job.salary?`<div class="job-salary">${esc(job.salary)}</div>`:""}
    </div>
    ${matchBar}
    <div class="job-tags">
      <span class="tag tag-type">${esc(job.type)}</span>
      <span class="tag tag-work">${esc(job.workplace)}</span>
      ${job.level&&job.level!=="Not Applicable"?`<span class="tag tag-level">${esc(job.level)}</span>`:""}
      ${State.hasResume&&job.matchScore!==undefined?`<span class="tag tag-match">🎯 ${job.matchScore}% match</span>`:""}
      <span class="tag tag-applicants">${esc(job.applicants)} applicants</span>
    </div>
    <div class="job-desc">${esc(job.desc)}</div>
    <div class="job-card-footer">
      <span class="job-date">📍 ${esc(job.location)} &nbsp;·&nbsp; ${postedLabel}</span>
      <div class="job-actions" onclick="event.stopPropagation()">
        <button class="btn-save${isSaved?" saved":""}" id="save-${job.id}" onclick="toggleSave('${job.id}')">${isSaved?"Saved ✓":"Save"}</button>
        <a class="btn-apply" href="${applyHref}" target="_blank" rel="noopener">Apply ↗</a>
      </div>
    </div>
  </div>`;
}

/* ============================================================  MODAL  */
function openJobModal(jobId) {
  const job = State.jobs.find(j => j.id === jobId); if (!job) return;
  const src = SOURCE_META[job.source]||{name:job.source,tagClass:""};
  const applyHref = job.applyUrl||job.linkedinUrl||"#";
  const isSaved = State.saved.has(job.id);
  document.getElementById("modalContent").innerHTML = `
    <div class="modal-title">${esc(job.title)}</div>
    <div class="modal-company">${esc(job.company)} · ${esc(job.location)}</div>
    <div class="modal-tags">
      <span class="tag tag-type">${esc(job.type)}</span>
      <span class="tag tag-work">${esc(job.workplace)}</span>
      ${job.level&&job.level!=="Not Applicable"?`<span class="tag tag-level">${esc(job.level)}</span>`:""}
      <span class="tag ${src.tagClass}">${src.name}</span>
      ${job.salary?`<span class="tag tag-match">${esc(job.salary)}</span>`:""}
      ${State.hasResume&&job.matchScore!==undefined?`<span class="tag tag-match">🎯 ${job.matchScore}% match</span>`:""}
    </div>
    <div class="modal-section"><h4>About the role</h4><p>${esc(job.desc)}</p></div>
    ${job.skills&&job.skills.length?`<div class="modal-section"><h4>Key skills</h4><div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:4px">${job.skills.map(s=>`<span class="skill-tag">${esc(s)}</span>`).join("")}</div></div>`:""}
    <div class="modal-section"><h4>Details</h4><p>📅 Posted: ${formatDate(job.posted)}<br/>👥 Applicants: ${esc(job.applicants)}<br/>🏢 Workplace: ${esc(job.workplace)}<br/>📊 Seniority: ${esc(job.level||"Not specified")}</p></div>
    <div style="display:flex;gap:10px;margin-top:0.5rem">
      <a class="modal-apply" href="${applyHref}" target="_blank" rel="noopener">Apply on ${src.name} ↗</a>
      <button class="btn-ghost${isSaved?" saved":""}" id="modal-save-${job.id}" onclick="toggleSave('${job.id}')">${isSaved?"Saved ✓":"Save job"}</button>
    </div>`;
  document.getElementById("modalOverlay").classList.add("open");
  document.body.style.overflow = "hidden";
}
function closeJobModal() { document.getElementById("modalOverlay").classList.remove("open"); document.body.style.overflow=""; }
function closeModal(e) { if (e.target===document.getElementById("modalOverlay")) closeJobModal(); }
document.addEventListener("keydown", e => { if (e.key==="Escape") closeJobModal(); });

/* ============================================================  SAVE  */
function toggleSave(jobId) {
  State.saved.has(jobId) ? State.saved.delete(jobId) : State.saved.add(jobId);
  document.getElementById("savedBadge").textContent = State.saved.size;
  const isSaved = State.saved.has(jobId);
  const cardBtn = document.getElementById("save-"+jobId);
  if (cardBtn) { cardBtn.textContent=isSaved?"Saved ✓":"Save"; cardBtn.classList.toggle("saved",isSaved); }
  const modalBtn = document.getElementById("modal-save-"+jobId);
  if (modalBtn) { modalBtn.textContent=isSaved?"Saved ✓":"Save job"; modalBtn.classList.toggle("saved",isSaved); }
  if (State.currentView==="saved") renderSavedJobs();
}
function renderSavedJobs() {
  const saved = State.jobs.filter(j => State.saved.has(j.id));
  const c = document.getElementById("savedJobsList");
  c.innerHTML = saved.length ? saved.map(j=>jobCardHTML(j)).join("") : `<div class="empty-state"><div class="empty-state-icon">🔖</div><p>No saved jobs yet. Click "Save" on any job card.</p></div>`;
}
function exportSaved() {
  const jobs = State.jobs.filter(j => State.saved.has(j.id));
  if (!jobs.length) { alert("No saved jobs to export."); return; }
  const rows = [["Title","Company","Location","Source","Type","Workplace","Level","Salary","Posted","Apply URL"],
    ...jobs.map(j=>[j.title,j.company,j.location,SOURCE_META[j.source]?.name||j.source,j.type,j.workplace,j.level,j.salary||"",j.posted,j.applyUrl||j.linkedinUrl])];
  const csv = rows.map(r=>r.map(v=>`"${(v||"").replace(/"/g,'""')}"`).join(",")).join("\n");
  const a = Object.assign(document.createElement("a"),{href:URL.createObjectURL(new Blob([csv],{type:"text/csv"})),download:"jobscout-saved.csv"});
  a.click();
}

/* ============================================================  RESUME (FIXED)  */
function setupResumeClick() {
  const inner = document.getElementById("uploadInner");
  const input = document.getElementById("resumeInput");
  if (!inner || !input) return;
  inner.addEventListener("click", () => input.click());
  input.addEventListener("change", (e) => {
    const f = e.target.files && e.target.files[0];
    if (f) processResumeFile(f);
  });
}

function setupDragDrop() {
  const area = document.getElementById("uploadArea");
  if (!area) return;
  area.addEventListener("dragover", e => { e.preventDefault(); area.classList.add("drag-over"); });
  area.addEventListener("dragleave", () => area.classList.remove("drag-over"));
  area.addEventListener("drop", e => {
    e.preventDefault(); area.classList.remove("drag-over");
    const f = e.dataTransfer.files && e.dataTransfer.files[0];
    if (f) processResumeFile(f);
  });
}

async function processResumeFile(file) {
  // Validate
  const allowedTypes = ["application/pdf","text/plain","application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"];
  const allowedExts = [".pdf",".txt",".doc",".docx"];
  const ext = "." + file.name.split(".").pop().toLowerCase();
  if (!allowedTypes.includes(file.type) && !allowedExts.includes(ext)) {
    showResumeError("Unsupported file type. Please upload a PDF, DOC, DOCX, or TXT file.");
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    showResumeError("File too large. Please upload a file under 5 MB.");
    return;
  }

  // Hide error, show processing
  hideResumeError();
  document.getElementById("resumeStatus").style.display = "none";
  document.getElementById("resumeResults").style.display = "none";
  showProcessing("Reading your resume…");

  try {
    // If PDF, update message after load
    if (file.type === "application/pdf" || ext === ".pdf") {
      setProcessingMsg("Loading PDF parser…");
    }

    const { skills } = await ResumeEngine.processResume(file);

    setProcessingMsg("Matching against " + State.jobs.length + " jobs…");
    await new Promise(r => setTimeout(r, 300)); // brief UX pause

    if (!skills.length) {
      hideProcessing();
      showResumeError("We couldn't detect skills in your resume. Try a TXT copy for best results.");
      return;
    }

    State.resumeSkills = skills;
    State.hasResume = true;
    const scored = ResumeEngine.matchJobs(State.jobs, skills);
    State.jobs = scored;

    hideProcessing();

    // Show status
    document.getElementById("resumeStatus").style.display = "block";
    document.getElementById("resumeFileName").textContent = file.name;
    document.getElementById("resumeSkillCount").textContent = `${skills.length} skills detected · ${scored.filter(j=>j.matchScore>=50).length} strong job matches`;
    document.getElementById("extractedSkills").innerHTML =
      skills.slice(0,30).map(s=>`<span class="skill-tag">${esc(s)}</span>`).join("") +
      (skills.length>30 ? `<span class="skill-tag">+${skills.length-30} more</span>` : "");

    // Match banner on dashboard
    document.getElementById("matchBanner").style.display = "flex";
    document.getElementById("matchBannerText").textContent =
      `Resume loaded — ${skills.length} skills · ${scored.filter(j=>j.matchScore>=50).length} strong matches · sorted by fit`;

    // Auto-sort by match
    document.getElementById("sortFilter").value = "match";
    State.filters.sort = "match";

    showResumeResults(scored);
    applyAllFilters();

  } catch (err) {
    hideProcessing();
    console.error("Resume error:", err);
    showResumeError("Could not read this file. Try saving your resume as a .txt file and uploading that.");
  }
}

function showProcessing(msg) {
  document.getElementById("resumeProcessing").style.display = "flex";
  document.getElementById("procMsg").textContent = msg;
}
function setProcessingMsg(msg) {
  const el = document.getElementById("procMsg");
  if (el) el.textContent = msg;
}
function hideProcessing() { document.getElementById("resumeProcessing").style.display = "none"; }

function showResumeError(msg) {
  document.getElementById("resumeError").style.display = "flex";
  document.getElementById("resumeErrorMsg").textContent = msg;
}
function hideResumeError() { document.getElementById("resumeError").style.display = "none"; }
function resetUpload() {
  hideResumeError();
  document.getElementById("resumeInput").value = "";
}

function showResumeResults(scored) {
  document.getElementById("resumeResults").style.display = "block";
  document.getElementById("resumeJobsList").innerHTML = scored.slice(0,5).map(job => {
    const src = SOURCE_META[job.source]||{name:job.source,tagClass:""};
    return `<div class="job-card" onclick="openJobModal('${job.id}')">
      <div class="job-card-top"><div class="job-card-left"><div class="job-title">${esc(job.title)}</div><div class="job-company">${esc(job.company)} · <span class="${src.tagClass}">${src.name}</span></div></div></div>
      <div class="match-bar"><div class="match-bar-track"><div class="match-bar-fill" style="width:${job.matchScore}%"></div></div><span class="match-score-text">${job.matchScore}%</span></div>
      <div class="job-desc">${esc(job.desc)}</div>
      <div class="job-card-footer"><span class="job-date">${esc(job.location)} · ${daysSince(job.posted)===0?"Today":daysSince(job.posted)+"d ago"}</span><a class="btn-apply" href="${job.applyUrl||job.linkedinUrl||"#"}" target="_blank" onclick="event.stopPropagation()">Apply ↗</a></div>
    </div>`;
  }).join("");
}

function clearResume() {
  State.resumeSkills=[]; State.hasResume=false;
  State.jobs = State.jobs.map(j => { const c={...j}; delete c.matchScore; return c; });
  ResumeEngine.clearResume();
  ["matchBanner","resumeStatus","resumeResults","resumeProcessing","resumeError"].forEach(id => {
    const el=document.getElementById(id); if(el) el.style.display="none";
  });
  document.getElementById("resumeInput").value="";
  document.getElementById("sortFilter").value="recent"; State.filters.sort="recent";
  applyAllFilters();
}

/* ============================================================  REFRESH  */
async function refreshJobs() {
  const btn = document.querySelector(".refresh-btn");
  btn.classList.add("spinning");
  /* Live Apify: paste your APIFY_TOKEN here and uncomment:
  const APIFY_TOKEN = "";
  const run = await fetch(`https://api.apify.com/v2/acts/curious_coder~linkedin-jobs-scraper/runs?token=${APIFY_TOKEN}`,
    { method:"POST", headers:{"Content-Type":"application/json"},
      body: JSON.stringify({ urls:["https://www.linkedin.com/jobs/search/?keywords=program+manager&location="+selectedCity.label+"&f_TPR=r604800"], count:30 }) });
  */
  await new Promise(r => setTimeout(r, 1000));
  applyAllFilters();
  btn.classList.remove("spinning");
}

/* ============================================================  UTILS  */
function daysSince(d) { return Math.max(0,Math.floor((new Date("2026-04-18")-new Date(d))/86400000)); }
function formatDate(d) { return new Date(d).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}); }
function esc(s) {
  if(s===null||s===undefined) return "";
  return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
