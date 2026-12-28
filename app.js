(() => {
  'use strict';

  const STORAGE_KEY = 'ius-gano-tracker:v1';
  const SYNC_KEY = 'ius-gano-tracker:sync';
  const TARGET_GRADES = [
    { label: 'A',  min: 95 },
    { label: 'A-', min: 85 },
    { label: 'B+', min: 80 },
    { label: 'B',  min: 75 },
    { label: 'B-', min: 70 },
    { label: 'C+', min: 65 },
    { label: 'C',  min: 55 }
  ];

  const COURSE_COLORS = ['#38bdf8', '#a78bfa', '#34d399', '#f59e0b', '#ec4899', '#60a5fa', '#fb7185', '#22d3ee'];

  let state = null;
  let defaultData = null;
  let mode = 'projected'; // 'projected' | 'guaranteed'

  const els = {
    semesterLabel: document.getElementById('semesterLabel'),
    iusGpa: document.getElementById('iusGpa'),
    iusGpaSub: document.getElementById('iusGpaSub'),
    bhAvg: document.getElementById('bhAvg'),
    bhAvgSub: document.getElementById('bhAvgSub'),
    creditProgress: document.getElementById('creditProgress'),
    courseCountSub: document.getElementById('courseCountSub'),
    modeHint: document.getElementById('modeHint'),
    overviewBars: document.getElementById('overviewBars'),
    coursesContainer: document.getElementById('coursesContainer'),
    saveStatus: document.getElementById('saveStatus'),
    scaleTableBody: document.getElementById('scaleTableBody'),
    toast: document.getElementById('toast')
  };

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('show');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => els.toast.classList.remove('show'), 2200);
  }

  function clone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function round(value, digits = 2) {
    const p = 10 ** digits;
    return Math.round(value * p) / p;
  }

  function formatNum(value, digits = 2) {
    return Number.isFinite(value) ? value.toFixed(digits) : '—';
  }

  function formatWeight(w) {
    if (!Number.isFinite(w)) return '0';
    return Number.isInteger(w) ? String(w) : w.toFixed(3).replace(/\.?0+$/, '');
  }

  function getGradeInfo(score, scale) {
    if (score === null || !Number.isFinite(score)) return null;
    const rounded = Math.round(score);
    for (const row of scale) {
      if (rounded >= row.min && rounded <= row.max) return row;
    }
    return rounded > 100 ? scale[0] : scale[scale.length - 1];
  }

  function letterClass(grade) {
    if (!grade) return 'letter-empty';
    if (grade.coeff >= 3.7) return 'letter-pass-high';
    if (grade.coeff >= 3.0) return 'letter-pass-mid';
    if (grade.coeff >= 2.0) return 'letter-pass-low';
    return 'letter-fail';
  }

  function computeCourse(course, calcMode) {
    let totalWeight = 0;
    let earnedPoints = 0;
    let enteredWeight = 0;

    for (const comp of course.components) {
      const w = Number(comp.weight) || 0;
      totalWeight += w;
      if (comp.score !== null && comp.score !== '' && Number.isFinite(Number(comp.score))) {
        const s = Math.min(100, Math.max(0, Number(comp.score)));
        earnedPoints += (s * w) / 100;
        enteredWeight += w;
      }
    }

    const remainingWeight = Math.max(0, totalWeight - enteredWeight);
    let effectiveScore = null;
    if (enteredWeight > 0) {
      if (calcMode === 'guaranteed') {
        effectiveScore = totalWeight > 0 ? (earnedPoints / totalWeight) * 100 : 0;
      } else {
        effectiveScore = (earnedPoints / enteredWeight) * 100;
      }
    }

    const grade = getGradeInfo(effectiveScore, state.gradingScale);
    return {
      totalWeight,
      earnedPoints,
      enteredWeight,
      remainingWeight,
      effectiveScore,
      grade
    };
  }

  function computeOverall(calcMode) {
    let totalCredits = 0;
    let gradedCredits = 0;
    let iusWeightedSum = 0;
    let bhWeightedSum = 0;
    let passedCredits = 0;

    const results = state.courses.map((course) => {
      const stats = computeCourse(course, calcMode);
      const credits = Number(course.credits) || 0;
      const included = course.includeInGpa !== false;
      if (included) {
        totalCredits += credits;
        if (stats.grade) {
          gradedCredits += credits;
          iusWeightedSum += stats.grade.coeff * credits;
          bhWeightedSum += stats.grade.bhNum * credits;
          if (stats.grade.coeff >= 2.0) passedCredits += credits;
        }
      }

      return { course, stats, included };
    });

    return {
      results,
      totalCredits,
      gradedCredits,
      passedCredits,
      iusGpa: gradedCredits > 0 ? iusWeightedSum / gradedCredits : null,
      bhAvg: gradedCredits > 0 ? bhWeightedSum / gradedCredits : null
    };
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      const now = new Date();
      const time = now.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
      els.saveStatus.textContent = `Kaydedildi • ${time}`;
    } catch {
      els.saveStatus.textContent = 'Kayıt başarısız';
    }
  }

  function renderScaleTable() {
    els.scaleTableBody.innerHTML = state.gradingScale
      .map((row) => {
        const pass = row.coeff >= 2.0;
        return `
          <tr>
            <td class="mono">${row.min} – ${row.max}</td>
            <td><span class="tag">${row.ius}</span></td>
            <td class="mono">${row.coeff.toFixed(1)}</td>
            <td>${row.bhLetter}</td>
            <td class="mono">${row.bhNum}</td>
            <td style="color:${pass ? 'var(--good)' : 'var(--bad)'};font-weight:600">${pass ? 'Geçer' : 'Kalır'}</td>
          </tr>
        `;
      })
      .join('');
  }

  function renderSummary(overall) {
    els.semesterLabel.textContent = `${state.semester} • Detaylı Not & Ağırlık Motoru`;

    if (overall.iusGpa !== null) {
      els.iusGpa.textContent = formatNum(overall.iusGpa, 2);
      els.iusGpaSub.textContent = `${overall.passedCredits} / ${overall.gradedCredits} kredi geçer durumda`;
    } else {
      els.iusGpa.textContent = '—';
      els.iusGpaSub.textContent = 'Henüz not girilmedi';
    }

    if (overall.bhAvg !== null) {
      els.bhAvg.textContent = formatNum(overall.bhAvg, 2);
      els.bhAvgSub.textContent = `${overall.gradedCredits} kredilik aktif ortalama`;
    } else {
      els.bhAvg.textContent = '—';
      els.bhAvgSub.textContent = 'Bosna-Hersek sayısal skala';
    }

    els.creditProgress.textContent = `${overall.gradedCredits} / ${overall.totalCredits}`;
    const excludedCount = overall.results.filter((r) => !r.included).length;
    els.courseCountSub.textContent = excludedCount > 0
      ? `${state.courses.length} ders (${excludedCount} GANO dışı) • ${overall.totalCredits} GANO ECTS`
      : `${state.courses.length} aktif ders • ${overall.totalCredits} toplam ECTS`;
    els.modeHint.textContent =
      mode === 'projected'
        ? 'Girilen ağırlığa göre normalize edilir.'
        : 'Boş kalemler 0 sayılarak garanti puan gösterilir.';

    els.overviewBars.innerHTML = overall.results
      .map(({ course, stats, included }) => {
        const pct = stats.effectiveScore !== null ? Math.min(100, Math.max(0, stats.effectiveScore)) : 0;
        const label = stats.grade ? stats.grade.ius : '—';
        return `
          <div class="mini-bar" data-scroll="${course.id}" style="${included ? '' : 'opacity:0.65'}">
            <div class="mini-bar-top">
              <span class="mini-bar-name">${escapeHtml(course.name)}</span>
              <span class="mono" style="color:${course.color}">${label}</span>
            </div>
            <div class="mini-track">
              <div class="mini-fill" style="width:${pct}%;background:${course.color}"></div>
            </div>
            <div class="mini-meta mono">
              <span>${stats.effectiveScore !== null ? formatNum(stats.effectiveScore, 1) : '—'}</span>
              <span>${included ? `${course.credits} ECTS` : 'GANO Dışı'}</span>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderTargets(stats) {
    if (stats.remainingWeight <= 0.001) {
      return `<div class="target-sim-title"><span>Tüm kalemler girildi</span><span class="mono">Kalan: %0</span></div>`;
    }
    const pills = TARGET_GRADES.map((t) => {
      const needed = ((t.min - stats.earnedPoints) / stats.remainingWeight) * 100;
      if (needed <= 0) {
        return `<span class="target-pill reachable"><strong>${t.label}</strong>: Garanti</span>`;
      }
      if (needed > 100) {
        return `<span class="target-pill impossible">${t.label}: ${Math.ceil(needed)}</span>`;
      }
      const cls = needed >= 85 ? 'hard' : 'reachable';
      return `<span class="target-pill ${cls}"><strong>${t.label}</strong>: min <span class="mono">${needed.toFixed(1)}</span></span>`;
    }).join('');

    return `
      <div class="target-sim-title">
        <span>Kalan %${formatWeight(stats.remainingWeight)} için hedef ortalaması</span>
        <span class="mono">Mevcut: ${formatNum(stats.earnedPoints, 2)} / ${formatWeight(stats.totalWeight)}</span>
      </div>
      <div class="target-pills">${pills}</div>
    `;
  }

  function renderCourses(overall) {
    els.coursesContainer.innerHTML = overall.results
      .map(({ course, stats, included }) => {
        const weightOk = Math.abs(stats.totalWeight - 100) < 0.01;
        const pct = stats.totalWeight > 0 ? Math.min(100, (stats.enteredWeight / stats.totalWeight) * 100) : 0;
        const wideClass = course.components.length >= 8 ? 'expanded-wide' : '';
        const excludedClass = included ? '' : 'gpa-excluded';

        const rows = course.components
          .map((comp) => {
            const hasScore = comp.score !== null && comp.score !== '' && Number.isFinite(Number(comp.score));
            const contrib = hasScore ? (Number(comp.score) * Number(comp.weight)) / 100 : null;
            return `
              <div class="comp-row" data-course="${course.id}" data-comp="${comp.id}">
                <div class="comp-name">
                  <strong title="${escapeHtml(comp.name)}">${escapeHtml(comp.name)}</strong>
                  <span>${escapeHtml(comp.group || 'Değerlendirme')}</span>
                </div>
                <div class="weight-input-wrap">
                  <input class="weight-input" type="number" min="0" max="100" step="0.125"
                    value="${formatWeight(Number(comp.weight))}"
                    data-action="weight" aria-label="${escapeHtml(comp.name)} ağırlık" />
                  <span class="weight-suffix">%</span>
                </div>
                <div class="score-input-wrap">
                  <input class="score-input" type="number" min="0" max="100" step="0.5"
                    placeholder="—"
                    value="${hasScore ? comp.score : ''}"
                    data-action="score" aria-label="${escapeHtml(comp.name)} not" />
                </div>
                <div class="comp-contrib mono">
                  ${contrib !== null ? `<strong>+${contrib.toFixed(2)}</strong>` : '—'}
                </div>
                <button class="icon-btn" type="button" data-action="remove-comp" title="Kalemi sil" aria-label="Sil">×</button>
              </div>
            `;
          })
          .join('');

        return `
          <article class="course-card ${wideClass} ${excludedClass}" id="course-${course.id}">
            <div class="course-head">
              <div>
                <div class="course-title-row">
                  <span class="course-dot" style="background:${course.color};color:${course.color}"></span>
                  <h3>${escapeHtml(course.name)}</h3>
                </div>
                <div class="course-tags">
                  <span class="tag">${course.credits} ECTS</span>
                  <span class="tag">${escapeHtml(course.category || 'Ders')}</span>
                  <span class="tag ${weightOk ? '' : 'warn'}">Ağırlık: %${formatWeight(round(stats.totalWeight, 3))}</span>
                  <span class="tag">Girilen: %${formatWeight(round(stats.enteredWeight, 3))}</span>
                  ${included ? '' : '<span class="tag excluded">GANO Dışı</span>'}
                </div>
              </div>
              <div class="grade-badge-group">
                <div class="grade-box">
                  <div class="grade-score mono">${stats.effectiveScore !== null ? formatNum(stats.effectiveScore, 1) : '—'}</div>
                  <div class="grade-sub mono">${stats.grade ? `IUS ${stats.grade.coeff.toFixed(1)} • B&H ${stats.grade.bhNum}` : 'Not bekleniyor'}</div>
                </div>
                <div class="letter-chip ${letterClass(stats.grade)}">${stats.grade ? stats.grade.ius : '—'}</div>
              </div>
            </div>

            <div class="course-progress-bar" title="Girilen ağırlık: %${formatWeight(round(stats.enteredWeight, 2))}">
              <div class="course-progress-fill" style="width:${pct}%;background:${course.color}"></div>
            </div>

            <div class="comp-list">
              <div class="comp-header">
                <span>Kalem</span>
                <span>Etki</span>
                <span>Puan</span>
                <span>Katkı</span>
                <span></span>
              </div>
              ${rows}
            </div>

            <div class="target-sim">${renderTargets(stats)}</div>

            <div class="course-notes">
              <label for="notes-${course.id}">Ders Notları</label>
              <textarea id="notes-${course.id}" data-action="notes" data-course="${course.id}" placeholder="Sınav tarihleri, konular veya hatırlatmalar...">${escapeHtml(course.notes || '')}</textarea>
            </div>

            <div class="course-foot">
              <label class="gpa-toggle" title="Bu dersi GANO ortalamasına dahil et">
                <input type="checkbox" data-action="toggle-gpa" data-course="${course.id}" ${included ? 'checked' : ''} />
                <span>GANO'ya dahil</span>
              </label>
              <div class="foot-actions">
                <button class="btn-xs" type="button" data-action="add-comp" data-course="${course.id}">+ Kalem Ekle</button>
                <button class="btn-xs" type="button" data-action="clear-scores" data-course="${course.id}">Notları Temizle</button>
                <button class="btn-xs danger" type="button" data-action="delete-course" data-course="${course.id}">Dersi Sil</button>
              </div>
            </div>
          </article>
        `;
      })
      .join('');
  }

  function renderAll(updateInputs = true) {
    const overall = computeOverall(mode);
    renderSummary(overall);
    if (updateInputs) {
      renderCourses(overall);
    } else {
      overall.results.forEach(({ course, stats }) => {
        const card = document.getElementById(`course-${course.id}`);
        if (!card) return;
        const scoreEl = card.querySelector('.grade-score');
        const subEl = card.querySelector('.grade-sub');
        const chipEl = card.querySelector('.letter-chip');
        const fillEl = card.querySelector('.course-progress-fill');
        const simEl = card.querySelector('.target-sim');
        if (scoreEl) scoreEl.textContent = stats.effectiveScore !== null ? formatNum(stats.effectiveScore, 1) : '—';
        if (subEl) subEl.textContent = stats.grade ? `IUS ${stats.grade.coeff.toFixed(1)} • B&H ${stats.grade.bhNum}` : 'Not bekleniyor';
        if (chipEl) {
          chipEl.textContent = stats.grade ? stats.grade.ius : '—';
          chipEl.className = `letter-chip ${letterClass(stats.grade)}`;
        }
        if (fillEl) {
          const pct = stats.totalWeight > 0 ? Math.min(100, (stats.enteredWeight / stats.totalWeight) * 100) : 0;
          fillEl.style.width = `${pct}%`;
        }
        if (simEl) simEl.innerHTML = renderTargets(stats);

        const tags = card.querySelectorAll('.course-tags .tag');
        const weightOk = Math.abs(stats.totalWeight - 100) < 0.01;
        if (tags[2]) {
          tags[2].textContent = `Ağırlık: %${formatWeight(round(stats.totalWeight, 3))}`;
          tags[2].className = `tag ${weightOk ? '' : 'warn'}`;
        }
        if (tags[3]) {
          tags[3].textContent = `Girilen: %${formatWeight(round(stats.enteredWeight, 3))}`;
        }

        course.components.forEach((comp) => {
          const row = card.querySelector(`.comp-row[data-comp="${comp.id}"] .comp-contrib`);
          if (!row) return;
          const hasScore = comp.score !== null && comp.score !== '' && Number.isFinite(Number(comp.score));
          row.innerHTML = hasScore
            ? `<strong>+${((Number(comp.score) * Number(comp.weight)) / 100).toFixed(2)}</strong>`
            : '—';
        });
      });
    }
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  function findCourse(courseId) {
    return state.courses.find((c) => c.id === courseId);
  }

  function bindEvents() {
    // Mode switch
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        mode = btn.dataset.mode;
        document.querySelectorAll('.mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
        renderAll(true);
      });
    });

    // Overview bar scroll
    els.overviewBars.addEventListener('click', (e) => {
      const bar = e.target.closest('.mini-bar');
      if (!bar) return;
      const target = document.getElementById(`course-${bar.dataset.scroll}`);
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    // Toggle GANO inclusion
    els.coursesContainer.addEventListener('change', (e) => {
      const input = e.target;
      if (input.dataset.action !== 'toggle-gpa') return;
      const course = findCourse(input.dataset.course);
      if (!course) return;
      course.includeInGpa = input.checked;
      saveState();
      renderAll(true);
      showToast(input.checked ? `${course.name} GANO'ya dahil edildi` : `${course.name} GANO dışı bırakıldı`);
    });

    // Live input updates
    els.coursesContainer.addEventListener('input', (e) => {
      const input = e.target;
      const action = input.dataset.action;
      if (action === 'notes') {
        const course = findCourse(input.dataset.course);
        if (!course) return;
        course.notes = input.value;
        saveState();
        return;
      }
      if (action !== 'score' && action !== 'weight') return;
      const row = input.closest('.comp-row');
      const course = findCourse(row.dataset.course);
      const comp = course?.components.find((c) => c.id === row.dataset.comp);
      if (!comp) return;

      if (action === 'score') {
        if (input.value === '') {
          comp.score = null;
        } else {
          const val = Math.min(100, Math.max(0, Number(input.value)));
          comp.score = Number.isFinite(val) ? val : null;
        }
      } else {
        const val = Math.max(0, Number(input.value));
        comp.weight = Number.isFinite(val) ? val : 0;
      }

      saveState();
      renderAll(false);
    });

    // Course / component actions
    els.coursesContainer.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;

      if (action === 'remove-comp') {
        const row = btn.closest('.comp-row');
        const course = findCourse(row.dataset.course);
        if (!course) return;
        course.components = course.components.filter((c) => c.id !== row.dataset.comp);
        saveState();
        renderAll(true);
        showToast('Kalem silindi');
        return;
      }

      const course = findCourse(btn.dataset.course);
      if (!course) return;

      if (action === 'add-comp') {
        const name = prompt('Yeni değerlendirme kalemi adı (ör. Quiz 3, Bonus Ödev):');
        if (!name || !name.trim()) return;
        const wRaw = prompt('Ağırlık yüzdesi (ör. 10):', '10');
        const weight = Math.max(0, Number(wRaw) || 0);
        course.components.push({
          id: `${course.id}-${Date.now()}`,
          name: name.trim(),
          group: 'Ek',
          weight,
          score: null
        });
        saveState();
        renderAll(true);
        showToast(`${name.trim()} eklendi`);
      } else if (action === 'clear-scores') {
        if (!confirm(`${course.name} dersindeki tüm girilen notlar temizlensin mi?`)) return;
        course.components.forEach((c) => { c.score = null; });
        saveState();
        renderAll(true);
        showToast(`${course.name} notları temizlendi`);
      } else if (action === 'delete-course') {
        if (!confirm(`${course.name} dersini tamamen silmek istiyor musun?`)) return;
        state.courses = state.courses.filter((c) => c.id !== course.id);
        saveState();
        renderAll(true);
        showToast(`${course.name} silindi`);
      }
    });

    // Modals
    document.getElementById('toggleScaleBtn').addEventListener('click', () => {
      document.getElementById('scaleModal').hidden = false;
    });
    document.getElementById('githubSyncBtn').addEventListener('click', () => {
      try {
        const savedSync = JSON.parse(localStorage.getItem(SYNC_KEY) || '{}');
        if (savedSync.repo) document.getElementById('syncRepo').value = savedSync.repo;
        if (savedSync.token) document.getElementById('syncToken').value = savedSync.token;
      } catch { /* ignore */ }
      document.getElementById('syncModal').hidden = false;
    });
    document.getElementById('clearTokenBtn').addEventListener('click', () => {
      localStorage.removeItem(SYNC_KEY);
      document.getElementById('syncToken').value = '';
      showToast("Token tarayıcıdan silindi");
    });
    document.getElementById('syncForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const repo = document.getElementById('syncRepo').value.trim();
      const token = document.getElementById('syncToken').value.trim();
      const submitBtn = document.getElementById('syncSubmitBtn');
      if (!repo || !token) return;

      submitBtn.disabled = true;
      submitBtn.textContent = 'Kaydediliyor...';
      try {
        const apiUrl = `https://api.github.com/repos/${repo}/contents/data/courses.json`;
        const headers = {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json'
        };
        const getRes = await fetch(apiUrl, { headers });
        if (!getRes.ok) throw new Error(`Dosya okunamadı (${getRes.status})`);
        const fileMeta = await getRes.json();

        const jsonText = JSON.stringify(state, null, 2) + '\n';
        const bytes = new TextEncoder().encode(jsonText);
        let binary = '';
        for (const b of bytes) binary += String.fromCharCode(b);
        const content = btoa(binary);

        const putRes = await fetch(apiUrl, {
          method: 'PUT',
          headers: { ...headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: `chore: update grades and notes (${new Date().toISOString().slice(0, 10)})`,
            content,
            sha: fileMeta.sha
          })
        });
        if (!putRes.ok) throw new Error(`Commit başarısız (${putRes.status})`);

        localStorage.setItem(SYNC_KEY, JSON.stringify({ repo, token }));
        document.getElementById('syncModal').hidden = true;
        els.saveStatus.textContent = 'GitHub ile senkronize edildi';
        showToast("GitHub'a kaydedildi!");
      } catch (err) {
        alert(`GitHub kaydı başarısız: ${err.message}`);
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Şimdi Commit Et';
      }
    });
    document.getElementById('addCourseBtn').addEventListener('click', () => {
      document.getElementById('courseModal').hidden = false;
      document.getElementById('newCourseName').focus();
    });
    document.querySelectorAll('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.getElementById(btn.dataset.close).hidden = true;
      });
    });
    document.querySelectorAll('.modal-backdrop').forEach((bd) => {
      bd.addEventListener('click', (e) => {
        if (e.target === bd) bd.hidden = true;
      });
    });

    // Add course submit
    document.getElementById('courseForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('newCourseName').value.trim();
      const credits = Number(document.getElementById('newCourseCredits').value) || 3;
      const category = document.getElementById('newCourseCategory').value.trim() || 'Genel';
      if (!name) return;

      const id = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}-${Date.now().toString(36)}`;
      state.courses.push({
        id,
        name,
        credits,
        category,
        color: COURSE_COLORS[state.courses.length % COURSE_COLORS.length],
        components: [
          { id: `${id}-midterm`, name: 'Midterm', group: 'Sınav', weight: 40, score: null },
          { id: `${id}-final`,   name: 'Final',   group: 'Sınav', weight: 60, score: null }
        ]
      });

      e.target.reset();
      document.getElementById('courseModal').hidden = true;
      saveState();
      renderAll(true);
      showToast(`${name} eklendi`);
    });

    // Export JSON
    document.getElementById('exportBtn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'courses.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('courses.json indirildi');
    });

    // Import JSON
    document.getElementById('importInput').addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const parsed = JSON.parse(await file.text());
        if (!Array.isArray(parsed.courses) || !Array.isArray(parsed.gradingScale)) {
          throw new Error('Geçersiz JSON şeması');
        }
        state = parsed;
        saveState();
        renderScaleTable();
        renderAll(true);
        showToast('Veriler başarıyla yüklendi');
      } catch (err) {
        alert(`JSON okunamadı: ${err.message}`);
      } finally {
        e.target.value = '';
      }
    });

    // Reset
    document.getElementById('resetBtn').addEventListener('click', () => {
      if (!confirm('Tüm değişiklikler silinip data/courses.json varsayılanlarına dönülsün mü?')) return;
      state = clone(defaultData);
      localStorage.removeItem(STORAGE_KEY);
      renderAll(true);
      els.saveStatus.textContent = 'Varsayılan veriler yüklendi';
      showToast('Varsayılana sıfırlandı');
    });
  }

  function migrateCourses(data) {
    if (!data || !Array.isArray(data.courses)) return false;
    let changed = false;
    const cs = data.courses.find((c) => c.id === 'programciliga-giris');
    if (cs && Array.isArray(cs.components)) {
      const tuts = cs.components.filter((comp) => /^cs-tut-\d+$/.test(comp.id));
      if (tuts.length > 0) {
        const entered = tuts.filter((t) => t.score !== null && t.score !== '' && Number.isFinite(Number(t.score)));
        const avgScore = entered.length > 0
          ? round(entered.reduce((sum, t) => sum + Number(t.score), 0) / entered.length, 2)
          : null;
        const firstIdx = cs.components.findIndex((comp) => /^cs-tut-\d+$/.test(comp.id));
        const filtered = cs.components.filter((comp) => !/^cs-tut-\d+$/.test(comp.id));
        filtered.splice(Math.max(0, firstIdx), 0, {
          id: 'cs-tutorial',
          name: 'Tutorial Assignment',
          group: 'Tutorial',
          weight: 15,
          score: avgScore
        });
        cs.components = filtered;
        changed = true;
      }
    }
    const at = data.courses.find((c) => c.id === 'ataturk');
    if (at) {
      if (at.includeInGpa === false && !data._migratedAtaturkRestore) {
        at.includeInGpa = true;
        data._migratedAtaturkRestore = true;
        changed = true;
      }
      if (!Array.isArray(at.components) || at.components.length === 0) {
        at.components = [
          { id: 'at-midterm', name: 'Midterm', group: 'Sınav', weight: 40, score: null },
          { id: 'at-final',   name: 'Final',   group: 'Sınav', weight: 60, score: null }
        ];
        changed = true;
      } else {
        if (!at.components.some((c) => c.id === 'at-midterm')) {
          at.components.unshift({ id: 'at-midterm', name: 'Midterm', group: 'Sınav', weight: 40, score: null });
          changed = true;
        }
        if (!at.components.some((c) => c.id === 'at-final')) {
          at.components.push({ id: 'at-final', name: 'Final', group: 'Sınav', weight: 60, score: null });
          changed = true;
        }
      }
    }
    return changed;
  }

  async function init() {
    const res = await fetch(`data/courses.json?t=${Date.now()}`, { cache: 'no-store' });
    defaultData = await res.json();

    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      state = saved ? JSON.parse(saved) : clone(defaultData);
    } catch {
      state = clone(defaultData);
    }

    if (migrateCourses(state)) {
      saveState();
    }

    renderScaleTable();
    bindEvents();
    renderAll(true);
  }

  init().catch((err) => {
    els.coursesContainer.innerHTML = `<div class="glass-panel" style="padding:24px;color:var(--bad)">Veri yüklenemedi: ${escapeHtml(err.message)}</div>`;
  });
})();
