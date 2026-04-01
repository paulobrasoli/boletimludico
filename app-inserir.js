
import { OBJETIVOS_BNCC } from "./objetivos.js";
import { seedObjetivosIfEmpty, listObjetivos, createAluno, listAlunos, upsertNota, getBoletim, resetDb } from "./db.js";

const $ = (s) => document.querySelector(s);

function setMsg(el, text, ok=true){
  el.textContent = text;
  el.style.color = ok ? "#a7f3d0" : "#fecaca";
}

function groupLabel(o){
  return `${o.campo} — ${o.codigo}`;
}

async function carregarCombos(){
  // garante objetivos no banco
  await seedObjetivosIfEmpty(OBJETIVOS_BNCC);

  const alunos = await listAlunos();
  const objetivos = await listObjetivos();

  $("#selAluno").innerHTML =
    alunos.map(a => `<option value="${a.id}">${a.nome}${a.matricula ? " ("+a.matricula+")":""}</option>`).join("")
    || `<option value="">(Cadastre um aluno primeiro)</option>`;

  $("#selObjetivo").innerHTML = objetivos.map(o => `
    <option value="${o.id}">
      ${groupLabel(o)} — ${o.descricao.slice(0,80)}${o.descricao.length>80?"...":""}
    </option>
  `).join("");
}

async function atualizarTabela(){
  const alunoId = $("#selAluno").value;
  const tbody = $("#tblNotas tbody");

  if (!alunoId){
    tbody.innerHTML = `<tr><td colspan="5" class="small">Cadastre e selecione um aluno.</td></tr>`;
    return;
  }

  const { rows } = await getBoletim(alunoId);
  tbody.innerHTML = rows.map(r => `
    <tr>
      <td><span class="badge">${r.codigo}</span></td>
      <td>${r.campo}</td>
      <td>${r.descricao}</td>
      <td><strong>${r.nota}</strong></td>
      <td>${new Date(r.atualizado_em).toLocaleString("pt-BR")}</td>
    </tr>
  `).join("") || `<tr><td colspan="5" class="small">Ainda não há notas para este aluno.</td></tr>`;
}

$("#btnCriarAluno").addEventListener("click", async () => {
  try{
    const nome = $("#alunoNome").value;
    const matricula = $("#alunoMatricula").value;
    await createAluno({ nome, matricula });
    setMsg($("#msgAluno"), "Aluno cadastrado com sucesso!");
    $("#alunoNome").value = "";
    $("#alunoMatricula").value = "";
    await carregarCombos();
    await atualizarTabela();
  }catch(e){
    setMsg($("#msgAluno"), e.message, false);
  }
});

$("#btnSalvarNota").addEventListener("click", async () => {
  try{
    const aluno_id = Number($("#selAluno").value);
    const objetivo_id = Number($("#selObjetivo").value);
    const nota = Number($("#nota").value);

    if (!aluno_id) throw new Error("Selecione um aluno.");

    await upsertNota({ aluno_id, objetivo_id, nota });
    setMsg($("#msgNota"), "Nota salva/atualizada!");
    await atualizarTabela();
  }catch(e){
    setMsg($("#msgNota"), e.message, false);
  }
});

$("#selAluno").addEventListener("change", atualizarTabela);

$("#btnReset").addEventListener("click", async () => {
  // Sem confirmação extra: executa e informa
  await resetDb();
  setMsg($("#msgAluno"), "Dados apagados deste navegador.", true);
  await carregarCombos();
  await atualizarTabela();
});

(async function init(){
  await carregarCombos();
  await atualizarTabela();
})();
