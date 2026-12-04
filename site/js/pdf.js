(function () {
  const CAT_COLORS = {
    "الصلوات والسنن": "#D8F0D8",
    "القرآن الكريم": "#FFF4C2",
    "الأذكار": "#FADCE6",
    "عبادات أخرى": "#D9ECFA",
    "العلمي": "#FDE4CF",
    "العادات": "#E6E6E6",
    "مهام أخرى": "#EFEFEF"
  };

  function toArNum(n) {
    return String(n).replace(/[0-9]/g, d => "٠١٢٣٤٥٦٧٨٩"[d]);
  }

  function pad2(n) { return String(n).padStart(2, "0"); }

  function getFirstRecordedDate(done) {
    const dates = Object.keys(done || {})
      .filter(k => k.startsWith("d") && (done[k] || []).length > 0)
      .map(k => k.slice(1))
      .sort();
    return dates.length ? dates[0] : null;
  }

  function getWeeksInMonth(year, monthIdx) {
    const first = new Date(year, monthIdx, 1);
    const last = new Date(year, monthIdx + 1, 0);
    const weeks = [];
    const seen = new Set();
    for (let d = new Date(first); d <= last; d.setDate(d.getDate() + 1)) {
      const day = d.getDay(); // 0 Sun .. 6 Sat
      const diffToSat = (day + 1) % 7;
      const sat = new Date(d);
      sat.setDate(d.getDate() - diffToSat);
      const key = `${sat.getFullYear()}-${pad2(sat.getMonth() + 1)}-${pad2(sat.getDate())}`;
      if (!seen.has(key)) {
        seen.add(key);
        weeks.push(key);
      }
    }
    return weeks;
  }

  async function exportMonthlyPdf({ userName, year, monthIdx, data }) {
    const daysCount = new Date(year, monthIdx + 1, 0).getDate();
    const monthKey = `${year}-${pad2(monthIdx + 1)}`;
    const monthLabel = new Intl.DateTimeFormat("ar-SA", { month: "long", year: "numeric" }).format(new Date(year, monthIdx, 1));
    const todayIso = (() => {
      const n = new Date();
      return `${n.getFullYear()}-${pad2(n.getMonth() + 1)}-${pad2(n.getDate())}`;
    })();
    const firstLog = getFirstRecordedDate(data.done);

    const dailyTasks = (data.tasks || []).filter(t => t.k === "d");
    const weeklyTasks = (data.tasks || []).filter(t => t.k === "w");
    const monthlyTasks = (data.tasks || []).filter(t => t.k === "m");

    // تجميع المهام اليومية حسب التصنيف
    const groups = [];
    const groupMap = new Map();
    dailyTasks.forEach(t => {
      const cat = t.c && t.c.trim() ? t.c.trim() : "مهام أخرى";
      if (!groupMap.has(cat)) {
        const g = { cat, items: [] };
        groupMap.set(cat, g);
        groups.push(g);
      }
      groupMap.get(cat).items.push(t);
    });

    const totalDailyRows = dailyTasks.length;
    const rowFontSize = totalDailyRows > 26 ? 9 : (totalDailyRows > 20 ? 10 : 11);
    const cellPad = totalDailyRows > 26 ? "1.5px 2px" : "2.5px 3px";

    const dayHeadersHtml = Array.from({ length: daysCount }, (_, i) =>
      `<th style="width:22px;text-align:center;border:1px solid #555;padding:3px 1px;font-size:10px;">${toArNum(i + 1)}</th>`
    ).join("");

    let dailyRowsHtml = "";
    groups.forEach(g => {
      const bg = CAT_COLORS[g.cat] || "#EFEFEF";
      g.items.forEach((task, idx) => {
        let cells = "";
        for (let d = 1; d <= daysCount; d++) {
          const iso = `${year}-${pad2(monthIdx + 1)}-${pad2(d)}`;
          const doneList = (data.done || {})["d" + iso] || [];
          let mark = "";
          let color = "#111";
          if (doneList.includes(task.id)) {
            mark = "✓";
            color = "#1B5E20";
          } else if (iso < todayIso && firstLog && iso >= firstLog) {
            mark = "✗";
            color = "#999";
          }
          cells += `<td style="border:1px solid #555;text-align:center;font-weight:700;color:${color};font-size:${rowFontSize}px;padding:${cellPad};">${mark}</td>`;
        }
        const catCell = idx === 0
          ? `<td rowspan="${g.items.length}" style="background:${bg};border:1px solid #555;font-weight:700;text-align:center;padding:3px 4px;font-size:${rowFontSize}px;width:90px;">${g.cat}</td>`
          : "";
        dailyRowsHtml += `<tr>${catCell}<td style="border:1px solid #555;text-align:right;padding:${cellPad} 6px;font-size:${rowFontSize}px;width:185px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${task.t}</td>${cells}</tr>`;
      });
    });

    const weeks = getWeeksInMonth(year, monthIdx);
    const weekNames = ["الأسبوع ١", "الأسبوع ٢", "الأسبوع ٣", "الأسبوع ٤", "الأسبوع ٥", "الأسبوع ٦"];
    const weekHeadersHtml = weeks.map((_, i) =>
      `<th style="background:#D6E8F7;color:#111;border:1px solid #555;padding:3px 4px;font-size:10px;">${weekNames[i] || ("أسبوع " + toArNum(i + 1))}</th>`
    ).join("");

    const weeklyRowsHtml = weeklyTasks.map((t, idx) => {
      const catCell = idx === 0
        ? `<td rowspan="${weeklyTasks.length}" style="background:#E9DFF5;border:1px solid #555;font-weight:700;text-align:center;width:78px;font-size:10px;">الأعمال الأسبوعية</td>`
        : "";
      const wCells = weeks.map(wk => {
        const done = ((data.done || {})["w" + wk] || []).includes(t.id);
        return `<td style="border:1px solid #555;text-align:center;font-weight:700;color:#1B5E20;font-size:10px;">${done ? "✓" : ""}</td>`;
      }).join("");
      return `<tr>${catCell}<td style="border:1px solid #555;padding:2px 6px;font-size:10px;">${t.t}</td>${wCells}</tr>`;
    }).join("");

    const monthlyRowsHtml = monthlyTasks.map((t, idx) => {
      const catCell = idx === 0
        ? `<td rowspan="${monthlyTasks.length}" style="background:#D4F0F7;border:1px solid #555;font-weight:700;text-align:center;width:78px;font-size:10px;">الأعمال الشهرية</td>`
        : "";
      const done = ((data.done || {})["m" + monthKey] || []).includes(t.id);
      return `<tr>${catCell}<td style="border:1px solid #555;padding:2px 6px;font-size:10px;">${t.t}</td><td style="border:1px solid #555;text-align:center;font-weight:700;color:#1B5E20;font-size:10px;width:62px;">${done ? "✓" : ""}</td></tr>`;
    }).join("");

    // بناء حاوية مخفية بدقة A4 بالعرض (1122x794 بكسل)
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;left:-9999px;top:0;width:1122px;background:#fff;color:#111;padding:14px 16px;direction:rtl;font-family:'IBM Plex Sans Arabic',sans-serif;";
    host.innerHTML = `
      <div style="background:#D6E8F7;border:1px solid #555;padding:8px 14px;display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
        <span style="font-weight:700;font-size:12px;">${userName || ""}</span>
        <span style="font-family:'Amiri',serif;font-weight:700;font-size:20px;">جدول المتابعة اليومية والأسبوعية والشهرية</span>
        <span style="font-weight:700;font-size:12px;">${monthLabel}</span>
      </div>
      <table style="width:100%;border-collapse:collapse;table-layout:fixed;margin-bottom:8px;">
        <thead>
          <tr style="background:#2F7D1C;color:#fff;">
            <th style="width:90px;border:1px solid #555;padding:4px;font-size:10.5px;">التصنيف</th>
            <th style="width:185px;border:1px solid #555;padding:4px;font-size:10.5px;">المهمة</th>
            ${dayHeadersHtml}
          </tr>
        </thead>
        <tbody>${dailyRowsHtml}</tbody>
      </table>
      <div style="display:flex;gap:10px;align-items:flex-start;">
        <table style="flex:1.25;border-collapse:collapse;">
          <thead>
            <tr>
              <th style="background:#E9DFF5;border:1px solid #555;padding:3px;font-size:10px;">القسم</th>
              <th style="background:#D6E8F7;border:1px solid #555;padding:3px;font-size:10px;">المهمة الأسبوعية</th>
              ${weekHeadersHtml}
            </tr>
          </thead>
          <tbody>${weeklyRowsHtml || '<tr><td colspan="4" style="border:1px solid #555;text-align:center;padding:6px;font-size:10px;">لا توجد مهام أسبوعية</td></tr>'}</tbody>
        </table>
        <table style="flex:1;border-collapse:collapse;">
          <thead>
            <tr>
              <th style="background:#D4F0F7;border:1px solid #555;padding:3px;font-size:10px;">القسم</th>
              <th style="background:#2A7B7B;color:#fff;border:1px solid #555;padding:3px;font-size:10px;">المهمة الشهرية</th>
              <th style="background:#2A7B7B;color:#fff;border:1px solid #555;padding:3px;font-size:10px;width:62px;">هل تمت؟</th>
            </tr>
          </thead>
          <tbody>${monthlyRowsHtml || '<tr><td colspan="3" style="border:1px solid #555;text-align:center;padding:6px;font-size:10px;">لا توجد مهام شهرية</td></tr>'}</tbody>
        </table>
      </div>
    `;
    document.body.appendChild(host);

    try {
      const canvas = await window.html2canvas(host, { scale: 2, backgroundColor: "#ffffff", useCORS: true });
      const imgData = canvas.toDataURL("image/png");
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      const pageW = pdf.internal.pageSize.getWidth();
      const pageH = pdf.internal.pageSize.getHeight();
      const margin = 4;
      const maxW = pageW - margin * 2;
      const maxH = pageH - margin * 2;
      const ratio = Math.min(maxW / canvas.width, maxH / canvas.height);
      const drawW = canvas.width * ratio;
      const drawH = canvas.height * ratio;
      pdf.addImage(imgData, "PNG", (pageW - drawW) / 2, (pageH - drawH) / 2, drawW, drawH);
      pdf.save(`muhasabati-${monthKey}.pdf`);
    } finally {
      document.body.removeChild(host);
    }
  }

  window.MuhasabatiPDF = { exportMonthlyPdf };
})();
