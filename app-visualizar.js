
import { OBJETIVOS_BNCC } from "./objetivos.js";
import { seedObjetivosIfEmpty, listAlunos, getBoletim } from "./db.js";
import { renderStepChart } from "./chartSteps.js";

const $ = (s) => document.querySelector(s);

async function carregarAlunos(){
  await seedObjetivosIfEmpty(OBJETIVOS_BNCC);
  const alunos = await listAlunos();

  $("#selAluno").innerHTML =
    alunos.map(a => `<option value="${a.id}">${a.nome}${a.matricula ? " ("+a.matricula+")":""}</option>`).join("")
    || `<option value="">(Nenhum aluno cadastrado)</option>`;
}

$("#btnGerar").addEventListener("click", async () => {
  const alunoId = $("#selAluno").value;
  const { rows } = await getBoletim(alunoId);

  const { svg, legend } = renderStepChart(rows, { maxNota: 10 });

  $("#areaGrafico").innerHTML = "";
  $("#areaGrafico").appendChild(svg);

  $("#legenda").innerHTML = "";
  for (const item of legend){
    const div = document.createElement("div");
    div.className = "legend-item";
    div.innerHTML = `
      <span class="swatch" style="background:${item.color}"></span>
      <span class="small"><span class="badge">${item.codigo}</span> ${item.campo}</span>
    `;
    $("#legenda").appendChild(div);
  }
});

(async function init(){
  await carregarAlunos();
})();
