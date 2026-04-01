

function hashColor(str){
  let h = 0;
  for (let i=0; i<str.length; i++) h = (h*31 + str.charCodeAt(i)) >>> 0;
  const hue = h % 360;
  return `hsl(${hue} 85% 55%)`;
}

export function renderStepChart(rows, opts={ maxNota: 10 }){
  const maxNota = opts.maxNota ?? 10;
  const w = 980, h = 380, pad = 50;

  const svgNS = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(svgNS, "svg");
  svg.setAttribute("viewBox", `0 0 ${w} ${h}`);

  const bg = document.createElementNS(svgNS, "rect");
  bg.setAttribute("x", 0); bg.setAttribute("y", 0);
  bg.setAttribute("width", w); bg.setAttribute("height", h);
  bg.setAttribute("rx", 16);
  bg.setAttribute("fill", "rgba(255,255,255,0.03)");
  bg.setAttribute("stroke", "rgba(255,255,255,0.10)");
  svg.appendChild(bg);

  if (!rows || rows.length === 0){
    const t = document.createElementNS(svgNS, "text");
    t.setAttribute("x", pad);
    t.setAttribute("y", h/2);
    t.setAttribute("fill", "rgba(255,255,255,0.7)");
    t.textContent = "Sem notas cadastradas para este aluno.";
    svg.appendChild(t);
    return { svg, legend: [] };
  }

  const title = document.createElementNS(svgNS, "text");
  title.setAttribute("x", pad);
  title.setAttribute("y", 28);
  title.setAttribute("fill", "rgba(255,255,255,0.92)");
  title.setAttribute("font-size", "16");
  title.textContent = `Boletim (degraus) — ${rows[0].aluno_nome}`;
  svg.appendChild(title);

  const plotX0 = pad, plotY0 = 55, plotW = w - pad*1.4, plotH = h - plotY0 - pad;

  const yScale = (nota) => plotY0 + plotH - (nota / maxNota) * plotH;
  const n = rows.length;
  const dx = plotW / Math.max(1, n);

  // grade + eixo y
  for (let y=0; y<=maxNota; y+=2){
    const line = document.createElementNS(svgNS, "line");
    line.setAttribute("x1", plotX0);
    line.setAttribute("x2", plotX0 + plotW);
    line.setAttribute("y1", yScale(y));
    line.setAttribute("y2", yScale(y));
    line.setAttribute("stroke", "rgba(255,255,255,0.08)");
    svg.appendChild(line);

    const label = document.createElementNS(svgNS, "text");
    label.setAttribute("x", 18);
    label.setAttribute("y", yScale(y)+4);
    label.setAttribute("fill", "rgba(255,255,255,0.55)");
    label.setAttribute("font-size", "11");
    label.textContent = String(y);
    svg.appendChild(label);
  }

  const legendMap = new Map();

  rows.forEach((r, i) => {
    const color = hashColor(r.codigo);
    legendMap.set(r.codigo, { codigo: r.codigo, campo: r.campo, color });

    const x = plotX0 + i*dx;
    const y = yScale(r.nota);
    const height = plotY0 + plotH - y;

    const rect = document.createElementNS(svgNS, "rect");
    rect.setAttribute("x", x + 1);
    rect.setAttribute("y", y);
    rect.setAttribute("width", Math.max(3, dx - 2));
    rect.setAttribute("height", height);
    rect.setAttribute("fill", color);
    rect.setAttribute("opacity", "0.78");
    rect.setAttribute("rx", "7");
    svg.appendChild(rect);

    // rótulo do código embaixo (curto)
    const tx = document.createElementNS(svgNS, "text");
    tx.setAttribute("x", x + dx/2);
    tx.setAttribute("y", plotY0 + plotH + 18);
    tx.setAttribute("fill", "rgba(255,255,255,0.55)");
    tx.setAttribute("font-size", "10");
    tx.setAttribute("text-anchor", "middle");
    tx.textContent = r.codigo;
    svg.appendChild(tx);
  });

  return { svg, legend: [...legendMap.values()] };
}
