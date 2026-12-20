const KEYS = { students: "attendease_students_v1", records: "attendease_records_v1" };
let students = read(KEYS.students);
let records = read(KEYS.records);
let selections = {};

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; }
}
function persist() {
  localStorage.setItem(KEYS.students, JSON.stringify(students));
  localStorage.setItem(KEYS.records, JSON.stringify(records));
}
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function today() {
  const d = new Date();
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,"0"), String(d.getDate()).padStart(2,"0")].join("-");
}
function initials(name) { return name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join("").toUpperCase(); }

const dateInput = document.getElementById("attendanceDate");
dateInput.value = today();
document.getElementById("todayLabel").textContent = new Date().toLocaleDateString(undefined,{weekday:"short",day:"numeric",month:"short",year:"numeric"});

function render() {
  const date = dateInput.value;
  const todays = records.filter(r => r.date === date);
  const present = todays.filter(r => r.status === "Present").length;
  const absent = todays.filter(r => r.status === "Absent").length;
  document.getElementById("totalStudents").textContent = students.length;
  document.getElementById("presentToday").textContent = present;
  document.getElementById("absentToday").textContent = absent;
  document.getElementById("attendanceRate").textContent = todays.length ? Math.round(present/todays.length*100)+"%" : "0%";
  document.getElementById("studentCountChip").textContent = `${students.length} student${students.length===1?"":"s"}`;

  renderAttendance();
  renderStudents();
  renderHistory();
}
function renderAttendance() {
  const query = document.getElementById("attendanceSearch").value.toLowerCase();
  const saved = records.filter(r=>r.date===dateInput.value);
  const rows = document.getElementById("attendanceRows");
  const filtered = students.filter(s => `${s.name} ${s.roll}`.toLowerCase().includes(query));
  if (!filtered.length) {
    rows.innerHTML = `<div class="empty-small">${students.length ? "No matching students." : "Add students to begin marking attendance."}</div>`;
  } else {
    rows.innerHTML = filtered.map(s => {
      const existing = saved.find(r=>r.studentId===s.id);
      const status = selections[s.id] || (existing ? existing.status : "");
      return `<div class="attendance-row"><div class="student-info"><span class="avatar">${escapeHTML(initials(s.name))}</span><div><strong>${escapeHTML(s.name)}</strong><small>Roll: ${escapeHTML(s.roll)}</small></div></div><div class="choice"><button data-id="${s.id}" data-status="Present" class="${status==="Present"?"selected-present":""}">Present</button><button data-id="${s.id}" data-status="Absent" class="${status==="Absent"?"selected-absent":""}">Absent</button></div></div>`;
    }).join("");
  }
  document.getElementById("markedCount").textContent = `${Object.keys(selections).length} selected`;
}
function renderStudents() {
  const target = document.getElementById("studentList");
  if (!students.length) { target.innerHTML = '<div class="empty-small">No students added yet.</div>'; return; }
  target.innerHTML = students.map(s=>`<div class="student-item"><div class="student-info"><span class="avatar">${escapeHTML(initials(s.name))}</span><div><strong>${escapeHTML(s.name)}</strong><small>Roll: ${escapeHTML(s.roll)}</small></div></div><button class="delete-btn" data-delete="${s.id}">Remove</button></div>`).join("");
}
function renderHistory() {
  const body = document.getElementById("historyBody");
  const recent = records.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,30);
  document.getElementById("historyEmpty").hidden = recent.length > 0;
  body.innerHTML = recent.map(r=>`<tr><td>${escapeHTML(r.date)}</td><td>${escapeHTML(r.name)}</td><td>${escapeHTML(r.roll)}</td><td><span class="status-tag ${r.status.toLowerCase()}">${r.status}</span></td></tr>`).join("");
}

document.getElementById("studentForm").addEventListener("submit", e=>{
  e.preventDefault();
  const name = document.getElementById("studentName").value.trim();
  const roll = document.getElementById("studentRoll").value.trim();
  if (!name || !roll) return;
  if (students.some(s=>s.roll.toLowerCase()===roll.toLowerCase())) {
    alert("That roll number already exists. Please use a unique roll number."); return;
  }
  students.push({id:Date.now()+Math.floor(Math.random()*1000),name,roll});
  persist(); e.target.reset(); render();
});
document.getElementById("studentList").addEventListener("click", e=>{
  const id = Number(e.target.dataset.delete);
  if (!id) return;
  if (!confirm("Remove this student and their saved attendance records?")) return;
  students = students.filter(s=>s.id!==id);
  records = records.filter(r=>r.studentId!==id);
  delete selections[id]; persist(); render();
});
document.getElementById("attendanceRows").addEventListener("click", e=>{
  const id = Number(e.target.dataset.id), status = e.target.dataset.status;
  if (!id || !status) return;
  selections[id] = status; renderAttendance();
});
document.getElementById("saveAttendance").addEventListener("click", ()=>{
  if (!students.length) { document.getElementById("attendanceMessage").textContent="Add students before saving attendance."; return; }
  const date = dateInput.value;
  if (!date) return;
  records = records.filter(r=>!(r.date===date && students.some(s=>s.id===r.studentId)));
  students.forEach(s=>{
    const status = selections[s.id];
    if (status) records.push({studentId:s.id,name:s.name,roll:s.roll,date,status});
  });
  persist();
  document.getElementById("attendanceMessage").textContent = "Attendance saved successfully.";
  render();
});
document.getElementById("attendanceDate").addEventListener("change", ()=>{ selections={}; render(); });
document.getElementById("attendanceSearch").addEventListener("input", renderAttendance);
document.getElementById("exportCsv").addEventListener("click", ()=>{
  if (!records.length) { alert("There are no attendance records to export yet."); return; }
  const lines = [["Date","Student Name","Roll Number","Status"],...records.map(r=>[r.date,r.name,r.roll,r.status])];
  const csv = lines.map(row=>row.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\n");
  const blob = new Blob([csv],{type:"text/csv;charset=utf-8;"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href=url; a.download="attendance-records.csv"; a.click();
  URL.revokeObjectURL(url);
});
render();
