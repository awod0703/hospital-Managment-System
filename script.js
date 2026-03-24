// Hospital Management System - client-side (localStorage)
// Features: Patients, Doctors, Appointments CRUD, search/filter, export/import JSON
// Author: demo

(() => {
  // Utility functions
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,8);

  // Storage keys
  const STORE_KEY = 'hms_demo_v1';

  // Default data
  const defaultData = {
    patients: [
      { id: 'p1', name: 'Alice Johnson', age: 32, gender: 'Female', phone: '555-0123' },
      { id: 'p2', name: 'Bob Smith', age: 45, gender: 'Male', phone: '555-0456' }
    ],
    doctors: [
      { id: 'd1', name: 'Dr. Emily Carter', specialty: 'Cardiology', phone: '555-1010' },
      { id: 'd2', name: 'Dr. Mark Patel', specialty: 'General Practice', phone: '555-2020' }
    ],
    appointments: [
      { id: 'a1', patientId: 'p1', doctorId: 'd2', datetime: new Date(Date.now()+86400000).toISOString(), reason: 'Check-up' }
    ]
  };

  // Data manager
  const Store = {
    data: { patients: [], doctors: [], appointments: [] },
    load() {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) {
        try {
          this.data = JSON.parse(raw);
        } catch(e){
          console.error('Corrupt storage, resetting', e);
          this.data = JSON.parse(JSON.stringify(defaultData));
          this.save();
        }
      } else {
        this.data = JSON.parse(JSON.stringify(defaultData));
        this.save();
      }
    },
    save() {
      localStorage.setItem(STORE_KEY, JSON.stringify(this.data));
    },
    reset() {
      localStorage.removeItem(STORE_KEY);
      this.load();
    },
    exportJSON() {
      return JSON.stringify(this.data, null, 2);
    },
    importJSON(json) {
      try {
        const parsed = JSON.parse(json);
        // Basic validation
        if (!parsed.patients || !parsed.doctors || !parsed.appointments) throw new Error('Missing top-level arrays');
        this.data = parsed;
        this.save();
        return true;
      } catch(e){
        console.error(e);
        return false;
      }
    }
  };

  // App UI and actions
  function init() {
    Store.load();

    // Navigation
    $$('.sidebar button[data-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        $$('.sidebar button').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        showView(btn.dataset.view);
      });
    });

    // Export/Import/Reset
    $('#exportBtn').addEventListener('click', () => {
      const data = Store.exportJSON();
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'hms-export.json';
      a.click();
      URL.revokeObjectURL(url);
    });
    $('#importBtn').addEventListener('click', () => $('#importFile').click());
    $('#importFile').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        if (Store.importJSON(reader.result)) {
          renderAll();
          alert('Import successful');
        } else alert('Import failed: invalid format');
      };
      reader.readAsText(file);
      e.target.value = '';
    });
    $('#resetBtn').addEventListener('click', () => confirmAction('Reset all data? This cannot be undone.', () => {
      Store.reset();
      renderAll();
    }));

    // Forms
    initPatients();
    initDoctors();
    initAppointments();

    // Initial render
    showView('dashboard');
    renderAll();
  }

  function showView(id){
    $$('.view').forEach(v => v.classList.add('hidden'));
    $(`#${id}`).classList.remove('hidden');
  }

  function renderAll(){
    renderDashboard();
    renderPatients();
    renderDoctors();
    renderAppointments();
    populateAppointmentSelects();
  }

  // Dashboard
  function renderDashboard(){
    $('#countPatients').textContent = Store.data.patients.length;
    $('#countDoctors').textContent = Store.data.doctors.length;
    $('#countAppointments').textContent = Store.data.appointments.length;

    const tbody = $('#upcomingTable tbody');
    tbody.innerHTML = '';
    const upcoming = Store.data.appointments
      .map(a => ({...a, date: new Date(a.datetime)}))
      .filter(a => a.date >= new Date())
      .sort((a,b) => a.date - b.date)
      .slice(0,6);

    for (const ap of upcoming){
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${formatDate(ap.datetime)}</td><td>${getPatientName(ap.patientId)}</td><td>${getDoctorName(ap.doctorId)}</td><td>${escapeHtml(ap.reason || '')}</td>`;
      tbody.appendChild(tr);
    }
  }

  // Patients
  function initPatients(){
    const form = $('#patientForm');
    const clearBtn = $('#clearPatient');

    form.addEventListener('submit', e => {
      e.preventDefault();
      const data = new FormData(form);
      const id = data.get('id') || uid();
      const patient = {
        id,
        name: data.get('name').trim(),
        age: Number(data.get('age')),
        gender: data.get('gender').trim(),
        phone: data.get('phone').trim()
      };
      if (!patient.name) return alert('Name required');
      const idx = Store.data.patients.findIndex(p => p.id === id);
      if (idx >= 0) Store.data.patients[idx] = patient;
      else Store.data.patients.push(patient);
      Store.save();
      form.reset();
      renderPatients();
      renderDashboard();
      populateAppointmentSelects();
    });

    clearBtn.addEventListener('click', () => form.reset());

    $('#searchPatient').addEventListener('input', renderPatients);
  }

  function renderPatients(){
    const q = $('#searchPatient').value.trim().toLowerCase();
    const tbody = $('#patientsTable tbody');
    tbody.innerHTML = '';
    const list = Store.data.patients.filter(p => !q || `${p.name} ${p.phone} ${p.gender}`.toLowerCase().includes(q));
    for (const p of list){
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${escapeHtml(p.name)}</td><td>${p.age}</td><td>${escapeHtml(p.gender)}</td><td>${escapeHtml(p.phone)}</td>
      <td class="actions">
        <button class="edit" data-id="${p.id}">Edit</button>
        <button class="delete" data-id="${p.id}">Delete</button>
      </td>`;
      tbody.appendChild(tr);
    }
    // actions
    $$('.edit', tbody).forEach(btn => btn.addEventListener('click', () => {
      const p = Store.data.patients.find(x => x.id === btn.dataset.id);
      const form = $('#patientForm');
      form.name.value = p.name;
      form.age.value = p.age;
      form.gender.value = p.gender;
      form.phone.value = p.phone;
      form.id.value = p.id;
      showView('patients');
    }));
    $$('.delete', tbody).forEach(btn => btn.addEventListener('click', () => {
      confirmAction('Delete patient? This will also remove their appointments.', () => {
        const id = btn.dataset.id;
        Store.data.patients = Store.data.patients.filter(x => x.id !== id);
        Store.data.appointments = Store.data.appointments.filter(a => a.patientId !== id);
        Store.save();
        renderAll();
      });
    }));
  }

  // Doctors
  function initDoctors(){
    const form = $('#doctorForm');
    const clearBtn = $('#clearDoctor');

    form.addEventListener('submit', e => {
      e.preventDefault();
      const data = new FormData(form);
      const id = data.get('id') || uid();
      const doctor = {
        id,
        name: data.get('name').trim(),
        specialty: data.get('specialty').trim(),
        phone: data.get('phone').trim()
      };
      if (!doctor.name) return alert('Name required');
      const idx = Store.data.doctors.findIndex(d => d.id === id);
      if (idx >= 0) Store.data.doctors[idx] = doctor;
      else Store.data.doctors.push(doctor);
      Store.save();
      form.reset();
      renderDoctors();
      renderDashboard();
      populateAppointmentSelects();
    });

    clearBtn.addEventListener('click', () => form.reset());
    $('#searchDoctor').addEventListener('input', renderDoctors);
  }

  function renderDoctors(){
    const q = $('#searchDoctor').value.trim().toLowerCase();
    const tbody = $('#doctorsTable tbody');
    tbody.innerHTML = '';
    const list = Store.data.doctors.filter(d => !q || `${d.name} ${d.specialty}`.toLowerCase().includes(q));
    for (const d of list){
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${escapeHtml(d.name)}</td><td>${escapeHtml(d.specialty)}</td><td>${escapeHtml(d.phone)}</td>
      <td class="actions">
        <button class="edit" data-id="${d.id}">Edit</button>
        <button class="delete" data-id="${d.id}">Delete</button>
      </td>`;
      tbody.appendChild(tr);
    }
    $$('.edit', tbody).forEach(btn => btn.addEventListener('click', () => {
      const d = Store.data.doctors.find(x => x.id === btn.dataset.id);
      const form = $('#doctorForm');
      form.name.value = d.name;
      form.specialty.value = d.specialty;
      form.phone.value = d.phone;
      form.id.value = d.id;
      showView('doctors');
    }));
    $$('.delete', tbody).forEach(btn => btn.addEventListener('click', () => {
      confirmAction('Delete doctor? This will also remove their appointments.', () => {
        const id = btn.dataset.id;
        Store.data.doctors = Store.data.doctors.filter(x => x.id !== id);
        Store.data.appointments = Store.data.appointments.filter(a => a.doctorId !== id);
        Store.save();
        renderAll();
      });
    }));
  }

  // Appointments
  function initAppointments(){
    const form = $('#appointmentForm');
    const clearBtn = $('#clearAppointment');

    form.addEventListener('submit', e => {
      e.preventDefault();
      const data = new FormData(form);
      const id = data.get('id') || uid();
      const appt = {
        id,
        patientId: data.get('patientId'),
        doctorId: data.get('doctorId'),
        datetime: new Date(data.get('datetime')).toISOString(),
        reason: data.get('reason').trim()
      };
      if (!appt.patientId || !appt.doctorId || !appt.datetime) return alert('Missing required fields');
      const idx = Store.data.appointments.findIndex(a => a.id === id);
      if (idx >= 0) Store.data.appointments[idx] = appt;
      else Store.data.appointments.push(appt);
      Store.save();
      form.reset();
      renderAppointments();
      renderDashboard();
    });

    clearBtn.addEventListener('click', () => form.reset());

    $('#searchAppointment').addEventListener('input', renderAppointments);
    $('#filterDate').addEventListener('change', renderAppointments);
  }

  function renderAppointments(){
    const q = $('#searchAppointment').value.trim().toLowerCase();
    const filter = $('#filterDate').value;
    const tbody = $('#appointmentsTable tbody');
    tbody.innerHTML = '';

    let list = Store.data.appointments.map(a => ({...a, dateObj: new Date(a.datetime)}));
    // filter date
    const now = new Date();
    if (filter === 'today') {
      list = list.filter(a => sameDay(a.dateObj, now));
    } else if (filter === 'week') {
      const future = new Date(); future.setDate(now.getDate()+7);
      list = list.filter(a => a.dateObj >= now && a.dateObj <= future);
    }
    // search by patient/doctor/reason
    if (q) {
      list = list.filter(a => {
        const patient = getPatientName(a.patientId).toLowerCase();
        const doctor = getDoctorName(a.doctorId).toLowerCase();
        return patient.includes(q) || doctor.includes(q) || (a.reason||'').toLowerCase().includes(q);
      });
    }

    list.sort((a,b) => a.dateObj - b.dateObj);

    for (const a of list){
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${formatDate(a.datetime)}</td><td>${escapeHtml(getPatientName(a.patientId))}</td><td>${escapeHtml(getDoctorName(a.doctorId))}</td><td>${escapeHtml(a.reason || '')}</td>
      <td class="actions">
        <button class="edit" data-id="${a.id}">Edit</button>
        <button class="delete" data-id="${a.id}">Delete</button>
      </td>`;
      tbody.appendChild(tr);
    }

    // actions
    $$('.edit', tbody).forEach(btn => btn.addEventListener('click', () => {
      const a = Store.data.appointments.find(x => x.id === btn.dataset.id);
      const form = $('#appointmentForm');
      form.patientId.value = a.patientId;
      form.doctorId.value = a.doctorId;
      // datetime-local expects local format
      form.datetime.value = toLocalDatetimeInput(a.datetime);
      form.reason.value = a.reason;
      form.id.value = a.id;
      showView('appointments');
    }));
    $$('.delete', tbody).forEach(btn => btn.addEventListener('click', () => {
      confirmAction('Delete appointment?', () => {
        Store.data.appointments = Store.data.appointments.filter(x => x.id !== btn.dataset.id);
        Store.save();
        renderAll();
      });
    }));
  }

  // Helpers
  function populateAppointmentSelects(){
    const pSel = $('select[name=patientId]');
    const dSel = $('select[name=doctorId]');
    pSel.innerHTML = '<option value="">Select patient</option>';
    dSel.innerHTML = '<option value="">Select doctor</option>';
    for (const p of Store.data.patients) {
      const opt = document.createElement('option');
      opt.value = p.id; opt.textContent = `${p.name} (${p.phone||'—'})`;
      pSel.appendChild(opt);
    }
    for (const d of Store.data.doctors) {
      const opt = document.createElement('option');
      opt.value = d.id; opt.textContent = `${d.name} — ${d.specialty||'—'}`;
      dSel.appendChild(opt);
    }
  }

  function getPatientName(id){
    const p = Store.data.patients.find(x => x.id === id);
    return p ? p.name : '[deleted patient]';
  }
  function getDoctorName(id){
    const d = Store.data.doctors.find(x => x.id === id);
    return d ? d.name : '[deleted doctor]';
  }

  function formatDate(iso) {
    try {
      const d = new Date(iso);
      return d.toLocaleString();
    } catch { return iso; }
  }
  function toLocalDatetimeInput(iso){
    const d = new Date(iso);
    const tzOffset = d.getTimezoneOffset() * 60000;
    const local = new Date(d - tzOffset);
    return local.toISOString().slice(0,16);
  }
  function sameDay(a,b){
    return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate();
  }
  function escapeHtml(s){
    if (!s) return '';
    return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  // small confirm helper using template
  function confirmAction(text, onYes){
    const tpl = document.getElementById('confirmTemplate').content.cloneNode(true);
    tpl.getElementById('confirmText').textContent = text;
    const yes = tpl.getElementById('confirmYes');
    const no = tpl.getElementById('confirmNo');
    document.body.appendChild(tpl);
    const overlay = document.querySelector('.confirm-overlay');
    yes.focus();
    yes.onclick = () => { onYes(); overlay.remove(); };
    no.onclick = () => overlay.remove();
  }

  // Init app
  init();

})();