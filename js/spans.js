// spans.js – Module 3: Span Calculator
// Uses Haversine formula for accurate ground distance from GPS coordinates

function haversineM(lat1, lon1, lat2, lon2) {
  const R = 6371000; // Earth radius in meters
  const φ1 = lat1 * Math.PI / 180;
  const φ2 = lat2 * Math.PI / 180;
  const Δφ = (lat2 - lat1) * Math.PI / 180;
  const Δλ = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(Δφ/2)**2 + Math.cos(φ1)*Math.cos(φ2)*Math.sin(Δλ/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

function computeBearing(lat1, lon1, lat2, lon2) {
  const φ1 = lat1 * Math.PI / 180;
  const φ2 = lat2 * Math.PI / 180;
  const Δλ = (lon2 - lon1) * Math.PI / 180;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1)*Math.sin(φ2) - Math.sin(φ1)*Math.cos(φ2)*Math.cos(Δλ);
  let bearing = Math.atan2(y, x) * 180 / Math.PI;
  return (bearing + 360) % 360;
}

function renderSpans() {
  const container = document.getElementById('spansContent');
  if (!activeProject) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon"><svg viewBox="0 0 24 24" stroke="var(--teal-400)" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/></svg></div>
        <div class="empty-title">No project selected</div>
        <div class="empty-sub">Activate a project to compute spans</div>
      </div>`;
    return;
  }

  PolesDB.getByProject(activeProject.id).then(poles => {
    poles.sort((a,b) => (a.sequence||0)-(b.sequence||0));

    if (poles.length < 2) {
      container.innerHTML = `
        <div class="card">
          <div class="card-header"><div class="card-title">Span Calculator</div></div>
        </div>
        <div class="empty-state">
          <div class="empty-icon"><svg viewBox="0 0 24 24" stroke="var(--teal-400)" fill="none" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/></svg></div>
          <div class="empty-title">Need at least 2 poles</div>
          <div class="empty-sub">Capture more poles to compute spans</div>
        </div>`;
      return;
    }

    // Compute spans
    const spans = [];
    let totalLength = 0;
    let longestSpan = 0;
    let longestIdx = -1;

    for (let i = 0; i < poles.length - 1; i++) {
      const p1 = poles[i], p2 = poles[i+1];
      const dist = haversineM(p1.latitude, p1.longitude, p2.latitude, p2.longitude);
      const bearing = computeBearing(p1.latitude, p1.longitude, p2.latitude, p2.longitude);
      spans.push({ label: `${p1.poleNo}–${p2.poleNo}`, dist, bearing });
      totalLength += dist;
      if (dist > longestSpan) { longestSpan = dist; longestIdx = i; }
    }
    const avgSpan = totalLength / spans.length;

    // Ruling span (for sag calculations): RS = sqrt(Σl³ / Σl)
    let sumCubed = 0, sumDist = 0;
    spans.forEach(s => { sumCubed += Math.pow(s.dist, 3); sumDist += s.dist; });
    const rulingSpan = Math.sqrt(sumCubed / sumDist);

    const bearingLabel = (b) => {
      const dirs = ['N','NE','E','SE','S','SW','W','NW','N'];
      return dirs[Math.round(b/45)];
    };

    let html = `
      <div class="card">
        <div class="card-header">
          <div class="card-title">
            <svg viewBox="0 0 24 24" width="16" height="16" stroke="var(--teal-600)" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"/></svg>
            Span Calculator
          </div>
          <span class="badge badge-teal">${poles.length} poles · ${spans.length} spans</span>
        </div>
        <div class="stat-grid">
          <div class="stat-card">
            <div class="stat-label">Total Length</div>
            <div class="stat-value">${totalLength.toFixed(1)}<span class="stat-unit"> m</span></div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Average Span</div>
            <div class="stat-value">${avgSpan.toFixed(1)}<span class="stat-unit"> m</span></div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Longest Span</div>
            <div class="stat-value" style="color:var(--amber-600)">${longestSpan.toFixed(1)}<span class="stat-unit"> m</span></div>
          </div>
          <div class="stat-card">
            <div class="stat-label">Ruling Span</div>
            <div class="stat-value">${rulingSpan.toFixed(1)}<span class="stat-unit"> m</span></div>
          </div>
        </div>
      </div>

      <div class="section-label">Span Table</div>
      <div class="card" style="margin-top:0;overflow:auto">
        <table class="span-table">
          <thead>
            <tr>
              <th>Span</th>
              <th>Distance</th>
              <th>Bearing</th>
              <th>Dir</th>
            </tr>
          </thead>
          <tbody>`;

    spans.forEach((s, i) => {
      const isLong = i === longestIdx;
      html += `<tr class="${isLong ? 'span-highlight' : ''}">
        <td class="mono">${escHtml(s.label)}</td>
        <td class="mono"><strong>${s.dist.toFixed(1)} m</strong>${isLong ? ' <span class="badge badge-amber" style="font-size:10px">Longest</span>' : ''}</td>
        <td class="mono">${s.bearing.toFixed(1)}°</td>
        <td style="color:var(--text-muted)">${bearingLabel(s.bearing)}</td>
      </tr>`;
    });

    html += `</tbody></table></div>`;

    // Summary note for engineering
    html += `
      <div class="card">
        <div class="card-header"><div class="card-title">Engineering Notes</div></div>
        <div class="card-body">
          <div class="flex items-center gap-2" style="margin-bottom:8px">
            <span class="badge ${totalLength >= 1000 ? 'badge-amber' : 'badge-teal'}">${(totalLength/1000).toFixed(3)} km</span>
            <span class="text-sm text-muted">Total line length</span>
          </div>
          <div class="flex items-center gap-2" style="margin-bottom:8px">
            <span class="badge ${longestSpan > 60 ? 'badge-red' : longestSpan > 50 ? 'badge-amber' : 'badge-teal'}">${longestSpan.toFixed(1)} m</span>
            <span class="text-sm text-muted">Longest span ${longestSpan > 60 ? '⚠ Review for sag' : longestSpan > 50 ? '⚠ Check clearance' : '✓ Within standard'}</span>
          </div>
          <div class="flex items-center gap-2">
            <span class="badge badge-gray">${rulingSpan.toFixed(1)} m</span>
            <span class="text-sm text-muted">Ruling span (use for sag-tension tables)</span>
          </div>
        </div>
      </div>
      <div style="height:80px"></div>`;

    container.innerHTML = html;
  });
}
