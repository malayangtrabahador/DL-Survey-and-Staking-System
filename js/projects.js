// projects.js – Module 1: Project Management
let activeProject = null;

function openProjectModal(project) {
  document.getElementById('editProjectId').value = project ? project.id : '';
  document.getElementById('projectModalTitle').textContent = project ? 'Edit Project' : 'New Project';
  document.getElementById('pProjectNo').value = project ? project.projectNo : '';
  document.getElementById('pProjectName').value = project ? project.projectName : '';
  document.getElementById('pBarangay').value = project ? project.barangay : '';
  document.getElementById('pMunicipality').value = project ? project.municipality : '';
  document.getElementById('pFeeder').value = project ? project.feeder : '';
  document.getElementById('pEngineer').value = project ? project.engineer : '';
  document.getElementById('pDate').value = project ? project.dateSurveyed : new Date().toISOString().split('T')[0];
  document.getElementById('projectModal').classList.add('open');
}

function saveProject() {
  const id = document.getElementById('editProjectId').value;
  const name = document.getElementById('pProjectName').value.trim();
  if (!name) { showToast('Project name is required'); return; }
  const obj = {
    projectNo: document.getElementById('pProjectNo').value.trim(),
    projectName: name,
    barangay: document.getElementById('pBarangay').value.trim(),
    municipality: document.getElementById('pMunicipality').value.trim(),
    feeder: document.getElementById('pFeeder').value.trim(),
    engineer: document.getElementById('pEngineer').value.trim(),
    dateSurveyed: document.getElementById('pDate').value,
    createdAt: id ? undefined : new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  if (id) obj.id = Number(id);
  ProjectsDB.save(obj).then((newId) => {
    closeModal('projectModal');
    showToast(id ? 'Project updated' : 'Project created');
    if (!id) {
      obj.id = newId;
      setActiveProject(obj);
    }
    renderProjects();
  });
}

function renderProjects() {
  ProjectsDB.getAll().then(projects => {
    const container = document.getElementById('projectList');
    if (projects.length === 0) {
      container.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">
            <svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h7"/><circle cx="17" cy="17" r="4"/><path d="M19 15.5v1.5l1 1"/></svg>
          </div>
          <div class="empty-title">No projects yet</div>
          <div class="empty-sub">Tap + to create your first survey project</div>
        </div>`;
      return;
    }
    // Sort newest first
    projects.sort((a,b) => new Date(b.createdAt||0) - new Date(a.createdAt||0));
    container.innerHTML = projects.map(p => `
      <div class="list-item" onclick="setActiveProject(${JSON.stringify(p).replace(/"/g,'&quot;')})">
        <div class="list-icon teal">
          <svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>
        </div>
        <div class="list-body">
          <div class="list-title">${escHtml(p.projectName)}</div>
          <div class="list-sub">${p.projectNo ? escHtml(p.projectNo)+' · ' : ''}${p.feeder ? escHtml(p.feeder)+' · ' : ''}${escHtml(p.municipality||'')}</div>
        </div>
        <div style="display:flex;gap:6px;align-items:center">
          ${activeProject && activeProject.id === p.id ? '<span class="badge badge-teal">Active</span>' : ''}
          <button class="btn btn-sm btn-secondary" onclick="event.stopPropagation();openProjectModal(${JSON.stringify(p).replace(/"/g,'&quot;')})">Edit</button>
          <button class="btn btn-sm btn-danger" onclick="event.stopPropagation();confirmDeleteProject(${p.id})">Del</button>
        </div>
      </div>
    `).join('');
  });
}

function setActiveProject(project) {
  activeProject = project;
  document.getElementById('activeProjectBadge').textContent = project.projectName;
  renderProjects();
  renderPoles();
  renderSpans();
  switchPage('poles', document.querySelectorAll('.nav-item')[1]);
  showToast('Active: ' + project.projectName);
}

function showProjectPicker() {
  switchPage('projects', document.querySelectorAll('.nav-item')[0]);
}

function confirmDeleteProject(id) {
  document.getElementById('confirmMsg').textContent = 'Delete this project? All poles will also be deleted.';
  document.getElementById('confirmOkBtn').onclick = () => {
    // Delete all poles in project first
    PolesDB.getByProject(id).then(poles => {
      return Promise.all(poles.map(p => PolesDB.delete(p.id)));
    }).then(() => ProjectsDB.delete(id)).then(() => {
      if (activeProject && activeProject.id === id) {
        activeProject = null;
        document.getElementById('activeProjectBadge').textContent = 'No project';
        renderPoles();
        renderSpans();
      }
      closeModal('confirmModal');
      showToast('Project deleted');
      renderProjects();
    });
  };
  document.getElementById('confirmModal').classList.add('open');
}
