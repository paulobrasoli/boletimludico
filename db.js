
const DB_NAME = "bncc_boletim_db";
const DB_VERSION = 1;

function openDb(){
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (e) => {
      const db = req.result;

      if (!db.objectStoreNames.contains("alunos")) {
        const alunos = db.createObjectStore("alunos", { keyPath: "id", autoIncrement: true });
        alunos.createIndex("nome", "nome", { unique:false });
        alunos.createIndex("matricula", "matricula", { unique:false });
      }

      if (!db.objectStoreNames.contains("objetivos")) {
        const obj = db.createObjectStore("objetivos", { keyPath: "id", autoIncrement: true });
        obj.createIndex("codigo", "codigo", { unique:true });
        obj.createIndex("campo", "campo", { unique:false });
      }

      if (!db.objectStoreNames.contains("notas")) {
        const notas = db.createObjectStore("notas", { keyPath: "id", autoIncrement: true });
        notas.createIndex("aluno_id", "aluno_id", { unique:false });
        // chave composta para garantir 1 nota por objetivo por aluno:
        notas.createIndex("aluno_objetivo", ["aluno_id","objetivo_id"], { unique:true });
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function tx(db, storeName, mode="readonly"){
  return db.transaction(storeName, mode).objectStore(storeName);
}

export async function seedObjetivosIfEmpty(objetivosArray){
  const db = await openDb();
  const store = tx(db, "objetivos");
  const countReq = store.count();

  const count = await new Promise((resolve, reject) => {
    countReq.onsuccess = () => resolve(countReq.result);
    countReq.onerror = () => reject(countReq.error);
  });

  if (count > 0) return { seeded:false, count };

  // inserir
  await new Promise((resolve, reject) => {
    const wtx = db.transaction("objetivos", "readwrite");
    const st = wtx.objectStore("objetivos");
    objetivosArray.forEach(o => st.add({
      codigo: o.codigo,
      campo: o.campo,
      descricao: o.descricao
    }));
    wtx.oncomplete = () => resolve();
    wtx.onerror = () => reject(wtx.error);
  });

  return { seeded:true, count: objetivosArray.length };
}

export async function listObjetivos(){
  const db = await openDb();
  const store = tx(db, "objetivos");
  const req = store.getAll();
  const rows = await new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
  return rows.sort((a,b) => (a.campo+a.codigo).localeCompare(b.campo+b.codigo, "pt-BR"));
}

export async function createAluno({ nome, matricula }){
  if (!nome || String(nome).trim().length < 2) throw new Error("Nome inválido.");
  const db = await openDb();
  const id = await new Promise((resolve, reject) => {
    const wtx = db.transaction("alunos", "readwrite");
    const st = wtx.objectStore("alunos");
    const req = st.add({
      nome: String(nome).trim(),
      matricula: matricula ? String(matricula).trim() : "",
      criado_em: new Date().toISOString()
    });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return id;
}

export async function listAlunos(){
  const db = await openDb();
  const store = tx(db, "alunos");
  const req = store.getAll();
  const rows = await new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
  return rows.sort((a,b) => a.nome.localeCompare(b.nome, "pt-BR"));
}

export async function upsertNota({ aluno_id, objetivo_id, nota }){
  const n = Number(nota);
  if (!Number.isInteger(n) || n < 0 || n > 10) throw new Error("Nota deve ser inteiro de 0 a 10.");
  const db = await openDb();

  return new Promise((resolve, reject) => {
    const wtx = db.transaction("notas", "readwrite");
    const st = wtx.objectStore("notas");
    const idx = st.index("aluno_objetivo");
    const getReq = idx.get([Number(aluno_id), Number(objetivo_id)]);

    getReq.onsuccess = () => {
      const existing = getReq.result;
      const payload = {
        aluno_id: Number(aluno_id),
        objetivo_id: Number(objetivo_id),
        nota: n,
        atualizado_em: new Date().toISOString()
      };

      if (existing) {
        payload.id = existing.id;
        payload.criado_em = existing.criado_em;
        st.put(payload);
      } else {
        payload.criado_em = new Date().toISOString();
        st.add(payload);
      }
    };

    wtx.oncomplete = () => resolve(true);
    wtx.onerror = () => reject(wtx.error);
  });
}

export async function getBoletim(alunoId){
  const db = await openDb();

  const aluno = await new Promise((resolve, reject) => {
    const req = tx(db, "alunos").get(Number(alunoId));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

  if (!aluno) return { aluno:null, rows:[] };

  const notas = await new Promise((resolve, reject) => {
    const store = tx(db, "notas");
    const idx = store.index("aluno_id");
    const req = idx.getAll(Number(alunoId));
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });

  const objetivos = await listObjetivos();
  const objMap = new Map(objetivos.map(o => [o.id, o]));

  const rows = notas
    .map(n => {
      const o = objMap.get(n.objetivo_id);
      if (!o) return null;
      return {
        aluno_id: aluno.id,
        aluno_nome: aluno.nome,
        objetivo_id: o.id,
        codigo: o.codigo,
        campo: o.campo,
        descricao: o.descricao,
        nota: n.nota,
        atualizado_em: n.atualizado_em
      };
    })
    .filter(Boolean)
    .sort((a,b) => (a.campo+a.codigo).localeCompare(b.campo+b.codigo, "pt-BR"));

  return { aluno, rows };
}

// utilitário opcional: limpar tudo
export async function resetDb(){
  const db = await openDb();
  const stores = ["alunos","objetivos","notas"];
  for (const s of stores){
    await new Promise((resolve, reject) => {
      const wtx = db.transaction(s, "readwrite");
      wtx.objectStore(s).clear();
      wtx.oncomplete = () => resolve();
      wtx.onerror = () => reject(wtx.error);
    });
  }
}
