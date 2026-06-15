// poles.js – Module 2: GPS Pole Capture
let gpsWatchId = null;
let currentGPS = null;
let selectedPoleType = 'Tangent';

function openPoleModal(pole) {
  if (!activeProject) { showToast('Select a project first'); return; }
  document.getElementById('editPoleId').value = pole ? pole.id : '';
  document.getElementById('poleModalTitle').textContent = pole ? 'Edit Pole' : 'Add Pole';
  document.getElementById('poleRemarks').value = pole ? (pole.remarks||'') : '';
  document.getElementById('poleElev').value = pole ? pole.elevation : '';

  if (pole) {
    document.getElementById('poleLat').value = pole.latitude;
    document.getElementById('poleLng').value = pole.longitude;
    document.getElementById('polePoleNo').value = pole.poleNo;
    setGPSStatus('manual', pole.latitude, pole.longitude);
    selectPoleTypeChip(pole.poleType);
  } else {
    // Auto-generate next pole number
    PolesDB.getByProject(activeProject.id).then(poles => {
      const next = poles.length + 1;
      document.getElementById('polePoleNo').value = 'P-' + String(next).padStart(3,'0');
    });
    document.getElementById('poleLat').value = '';
    document.getElementById('poleLng').value = '';
    selectPoleTypeChip('Tangent');
    startGPS();
  }
  document.getElementById('poleModal').classList.add('open');
}

function startGPS() {
  setGPSStatus('acquiring');
  if (!navigator.geolocation) { setGPSStatus('unsupported'); return; }
  gpsWatchId = navigator.geolocation.watchPosition(
    pos => {
      currentGPS = pos.coords;
      document.getElementById('poleLat').value = pos.coords.latitude.toFixed(7);
      document.getElementById('poleLng').value = pos.coords.longitude.toFixed(7);
      if (pos.coords.altitude !== null) {
        document.getElementById('poleElev').value = pos.coords.altitude.toFixed(1);
      }
      setGPSStatus('fixed', pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy);
    },
    err => { setGPSStatus('error', null, null, null, err.message); },
    { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 }
  );
}

function stopGPS() {
  if (gpsWatchId !== null) { navigator.geolocation.clearWatch(gpsWatchId); gpsWatchId = null; }
}

function setGPSStatus(state, lat, lng, acc, msg) {
  const dot = document.getElementById('gpsDot');
  const text = document.getElementById('gpsText');
  if (!dot || !text) return;
  dot.className = 'gps-dot';
  if (state === 'acquiring') { dot.classList.add('acquiring'); text.textContent = 'Acquiring GPS signal…'; }
  else if (state === 'fixed') { dot.style.background='var(--teal-400)'; text.textContent = `GPS fixed · ±${acc ? acc.toFixed(0) : '?'}m`; }
  else if (state === 'manual') { dot.style.background='var(--blue-400)'; text.textContent = `Coords: ${lat}, ${lng}`; }
  else if (state === 'unsupported') { dot.style.background='var(--red-400)'; text.textContent = 'GPS not supported – enter manually'; }
  else if (state === 'error') { dot.style.background='var(--amber-400)'; dot.classList.add('acquiring'); text.textContent = 'GPS error – enter manually'; }
}

function selectChip(el, type) {
  document.querySelectorAll('#poleTypeChips .chip').forEach(c => c.classList.remove('selected'));
  el.classList.add('selected');
  selectedPoleType = type;
}

function selectPoleTypeChip(type) {
  selectedPoleType = type;
  document.querySelectorAll('#poleTypeChips .chip').forEach(c => {
    c.classList.toggle('selected', c.textContent.trim() === type);
  });
}

function savePole() {
  const lat = parseFloat(document.getElementById('poleLat').value);
  const lng = parseFloat(document.getElementById('poleLng').value);
  if (isNaN(lat) || isNaN(lng)) { showToast('GPS coordinates required'); return; }
  const id = document.getElementById('editPoleId').value;
  const poleNo = document.getElementById('polePoleNo').value;

  const obj = {
    projectId: activeProject.id,
    poleNo,
    latitude: lat,
    longitude: lng,
    elevation: parseFloat(document.getElementById('poleElev').value) || 0,
    poleType: selectedPoleType,
    remarks: document.getElementById('poleRemarks').value.trim(),
    capturedAt: id ? undefined : new Date().toISOString()
  };
  if (id) obj.id = Number(id);
  else {
    // sequence for ordering
    PolesDB.getByProject(activeProject.id).then(poles => {
      obj.sequence = poles.length + 1;
      return PolesDB.save(obj);
    }).then(() => { stopGPS(); closeModal('poleModal'); showToast('Pole saved'); renderPoles(); renderSpans(); });
    return;
  }
  PolesDB.save(obj).then(() => { stopGPS(); closeModal('poleModal'); showToast('Pole updated'); renderPoles(); renderSpans(); });
}

function renderPoles() {
  const container = document.getElementById('polesContent');
  if (!activeProject) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon"><svg viewBox="0 0 24 24"><path d="M12 2v20M8 6h8M9 10h6M10 14h4"/></svg></div>
        <div class="empty-title">No project selected</div>
        <div class="empty-sub">Go to Projects and tap a project to activate it</div>
        <button class="btn btn-primary mt-2" onclick="switchPage('projects',document.querySelectorAll('.nav-item')[0])">Go to Projects</button>
      </div>`;
    return;
  }
  PolesDB.getByProject(activeProject.id).then(poles => {
    poles.sort((a,b) => (a.sequence||0) - (b.sequence||0));

    const badge = (type) => {
      const map = { Tangent:'badge-teal', Angle:'badge-amber', 'Dead-end':'badge-red', Transformer:'badge-green' };
      return `<span class="badge ${map[type]||'badge-gray'}">${type}</span>`;
    };

    let html = `
      <div class="card">
        <div class="card-header">
          <div class="card-title">
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="var(--teal-600)" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="10" r="3"/><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/></svg>
            ${escHtml(activeProject.projectName)}
          </div>
          <span class="badge badge-teal">${poles.length} pole${poles.length!==1?'s':''}</span>
        </div>
        <div style="padding:10px 16px 8px;display:flex;gap:6px;flex-wrap:wrap">
          <span class="text-sm text-muted">${activeProject.feeder||'No feeder'}</span>
          <span class="text-sm text-muted">·</span>
          <span class="text-sm text-muted">${activeProject.engineer||'No engineer'}</span>
          <span class="text-sm text-muted">·</span>
          <span class="text-sm text-muted">${activeProject.dateSurveyed||'No date'}</span>
        </div>
      </div>`;

    if (poles.length === 0) {
      html += `<div class="empty-state">
        <div class="empty-icon"><svg viewBox="0 0 24 24"><line x1="12" y1="2" x2="12" y2="22"/><path d="M8 6h8M9 10h6M10 14h4"/></svg></div>
        <div class="empty-title">No poles captured</div>
        <div class="empty-sub">Tap + to add the first pole with GPS</div>
      </div>`;
    } else {
      html += `<div class="section-label">Captured Poles</div><div class="card" style="margin-top:0">`;
      html += poles.map((p,i) => `
        <div class="list-item">
          <div class="list-icon teal" style="font-size:12px;font-weight:700;color:var(--teal-800)">${i+1}</div>
          <div class="list-body">
            <div class="list-title">${escHtml(p.poleNo)} ${badge(p.poleType)}</div>
            <div class="list-sub">${p.latitude.toFixed(5)}, ${p.longitude.toFixed(5)} · elev ${p.elevation.toFixed(1)}m</div>
            ${p.remarks ? `<div class="list-sub" style="color:var(--amber-600)">${escHtml(p.remarks)}</div>` : ''}
          </div>
          <div style="display:flex;gap:5px">
            <button class="btn btn-sm btn-secondary" onclick="event.stopPropagation();openPoleModal(${JSON.stringify(p).replace(/"/g,'&quot;')})">Edit</button>
            <button class="btn btn-sm btn-danger" onclick="event.stopPropagation();confirmDeletePole(${p.id})">Del</button>
          </div>
        </div>
      `).join('');
      html += `</div>`;
    }
    container.innerHTML = html;
  });
}

function confirmDeletePole(id) {
  document.getElementById('confirmMsg').textContent = 'Delete this pole? Span calculations will be updated.';
  document.getElementById('confirmOkBtn').onclick = () => {
    PolesDB.delete(id).then(() => {
      // Re-sequence
      PolesDB.getByProject(activeProject.id).then(poles => {
        poles.sort((a,b) => (a.sequence||0)-(b.sequence||0));
        return Promise.all(poles.map((p,i) => {
          const updated = {...p, sequence: i+1, poleNo: 'P-'+String(i+1).padStart(3,'0')};
          return PolesDB.save(updated);
        }));
      }).then(() => { closeModal('confirmModal'); showToast('Pole deleted'); renderPoles(); renderSpans(); });
    });
  };
  document.getElementById('confirmModal').classList.add('open');
}

// Stop GPS when modal closes
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('poleModal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) { stopGPS(); closeModal('poleModal'); }
  });
});
