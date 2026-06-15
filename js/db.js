// db.js – IndexedDB wrapper for DLSS
const DB_NAME = 'dlss_db';
const DB_VERSION = 1;

let db = null;

function openDB() {
  return new Promise((resolve, reject) => {
    if (db) { resolve(db); return; }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const d = e.target.result;
      if (!d.objectStoreNames.contains('projects')) {
        const ps = d.createObjectStore('projects', { keyPath: 'id', autoIncrement: true });
        ps.createIndex('projectNo', 'projectNo', { unique: false });
      }
      if (!d.objectStoreNames.contains('poles')) {
        const pol = d.createObjectStore('poles', { keyPath: 'id', autoIncrement: true });
        pol.createIndex('projectId', 'projectId', { unique: false });
        pol.createIndex('sequence', 'sequence', { unique: false });
      }
    };
    req.onsuccess = (e) => { db = e.target.result; resolve(db); };
    req.onerror = () => reject(req.error);
  });
}

// Generic CRUD helpers
function dbGetAll(store, indexName, indexValue) {
  return openDB().then(d => new Promise((resolve, reject) => {
    const tx = d.transaction(store, 'readonly');
    const os = tx.objectStore(store);
    let req;
    if (indexName && indexValue !== undefined) {
      req = os.index(indexName).getAll(indexValue);
    } else {
      req = os.getAll();
    }
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}

function dbGet(store, id) {
  return openDB().then(d => new Promise((resolve, reject) => {
    const tx = d.transaction(store, 'readonly');
    const req = tx.objectStore(store).get(id);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}

function dbPut(store, obj) {
  return openDB().then(d => new Promise((resolve, reject) => {
    const tx = d.transaction(store, 'readwrite');
    const req = tx.objectStore(store).put(obj);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}

function dbDelete(store, id) {
  return openDB().then(d => new Promise((resolve, reject) => {
    const tx = d.transaction(store, 'readwrite');
    const req = tx.objectStore(store).delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  }));
}

// Projects
const ProjectsDB = {
  getAll: () => dbGetAll('projects'),
  get: (id) => dbGet('projects', id),
  save: (obj) => dbPut('projects', obj),
  delete: (id) => dbDelete('projects', id)
};

// Poles
const PolesDB = {
  getByProject: (projectId) => dbGetAll('poles', 'projectId', projectId),
  get: (id) => dbGet('poles', id),
  save: (obj) => dbPut('poles', obj),
  delete: (id) => dbDelete('poles', id)
};
