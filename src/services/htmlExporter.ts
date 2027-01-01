import { Subject, Quiz } from '../types/quiz';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function safeJsonForScript(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
}

export function generateSubjectHtml(subject: Subject, quizzes: Quiz[]): string {
  const payload = {
    exportId: subject.id || `subj-${Date.now().toString(36)}`,
    title: subject.title,
    description: subject.description || '',
    color: subject.color || '#4F46E5',
    lectures: quizzes.map((q, idx) => ({
      id: q.id || `lec-${idx}`,
      title: q.title,
      difficulty: q.difficulty || 'medium',
      language: q.language || 'ar',
      questions: (q.questions || []).map((ques, qIdx) => ({
        id: ques.id || `q-${idx}-${qIdx}`,
        question_text: ques.question_text,
        options: ques.options || [],
        correct_index: ques.correct_index,
        explanation: ques.explanation || '',
      })),
    })),
  };

  const totalQuestions = payload.lectures.reduce((s, l) => s + l.questions.length, 0);

  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject.title)} — اختبار تفاعلي</title>
  <style>
    :root {
      --bg: #09090b;
      --card: #121216;
      --card-2: #18181d;
      --border: #27272a;
      --text: #f4f4f5;
      --muted: #a1a1aa;
      --accent: #00bcff;
      --accent-bg: rgba(0, 188, 255, 0.12);
      --ok: #10b981;
      --ok-bg: rgba(16, 185, 129, 0.12);
      --err: #ef4444;
      --err-bg: rgba(239, 68, 68, 0.12);
      --warn: #f59e0b;
      --warn-bg: rgba(245, 158, 11, 0.12);
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, "Segoe UI", Tahoma, Arial, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.6;
      min-height: 100vh;
    }
    .container { max-width: 920px; margin: 0 auto; padding: 16px; }
    .topbar {
      position: sticky; top: 0; z-index: 20;
      background: rgba(9, 9, 11, 0.92); backdrop-filter: blur(8px);
      border-bottom: 1px solid var(--border);
      padding: 12px 16px;
    }
    .topbar-inner {
      max-width: 920px; margin: 0 auto;
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
    }
    .brand { font-weight: 800; font-size: 16px; letter-spacing: -0.3px; display: flex; align-items: center; gap: 8px; }
    .brand-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--accent); display: inline-block; }
    .card {
      background: var(--card);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 20px;
      margin-bottom: 14px;
    }
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 6px;
      padding: 9px 14px; border-radius: 10px; font-size: 13px; font-weight: 600;
      border: 1px solid var(--border); background: var(--card-2); color: var(--text);
      cursor: pointer; transition: 0.15s ease;
    }
    .btn:hover { border-color: #3f3f46; }
    .btn:disabled { opacity: 0.45; cursor: not-allowed; }
    .btn-primary {
      background: var(--accent); color: #09090b; border-color: var(--accent);
    }
    .btn-primary:hover { filter: brightness(1.08); }
    .btn-warn {
      background: var(--warn-bg); color: #fbbf24; border-color: rgba(245, 158, 11, 0.35);
    }
    .pill {
      display: inline-flex; align-items: center; gap: 5px;
      padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 600;
      background: var(--card-2); border: 1px solid var(--border); color: var(--muted);
    }
    .pill-ok { background: var(--ok-bg); color: #34d399; border-color: rgba(16,185,129,0.3); }
    .pill-err { background: var(--err-bg); color: #f87171; border-color: rgba(239,68,68,0.3); }
    .pill-accent { background: var(--accent-bg); color: var(--accent); border-color: rgba(0,188,255,0.3); }
    .input {
      width: 100%; padding: 11px 14px; border-radius: 12px;
      background: var(--card-2); border: 1px solid var(--border); color: var(--text);
      font-size: 14px; outline: none;
    }
    .input:focus { border-color: var(--accent); }
    .tabs { display: flex; gap: 8px; margin-bottom: 16px; }
    .tab { padding: 8px 14px; border-radius: 10px; font-size: 13px; font-weight: 600; cursor: pointer; border: 1px solid var(--border); background: transparent; color: var(--muted); }
    .tab.active { background: var(--text); color: var(--bg); border-color: var(--text); }
    .lecture-row {
      display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px;
    }
    .option-btn {
      width: 100%; text-align: start; padding: 13px 15px; border-radius: 12px;
      background: var(--card-2); border: 1px solid var(--border); color: var(--text);
      font-size: 14px; cursor: pointer; display: flex; align-items: flex-start; gap: 10px;
      margin-bottom: 10px; transition: 0.15s ease;
    }
    .option-btn:hover { border-color: #52525b; }
    .option-btn.selected { border-color: var(--accent); background: var(--accent-bg); }
    .option-btn.correct { border-color: var(--ok); background: var(--ok-bg); color: #d1fae5; }
    .option-btn.wrong { border-color: var(--err); background: var(--err-bg); color: #fee2e2; }
    .opt-letter {
      width: 24px; height: 24px; border-radius: 7px; flex-shrink: 0;
      display: inline-flex; align-items: center; justify-content: center;
      font-size: 12px; font-weight: 700; background: rgba(255,255,255,0.06);
    }
    .progress-track { width: 100%; height: 6px; background: var(--card-2); border-radius: 999px; overflow: hidden; margin: 10px 0; }
    .progress-fill { height: 100%; background: var(--accent); transition: width 0.25s ease; }
    .explanation {
      margin-top: 14px; padding: 14px; border-radius: 12px;
      background: rgba(255,255,255,0.03); border: 1px solid var(--border);
      font-size: 15px; line-height: 1.85; white-space: pre-line; unicode-bidi: plaintext;
    }
    .grid-nav {
      display: grid; grid-template-columns: repeat(auto-fill, minmax(36px, 1fr)); gap: 6px; margin-top: 12px;
    }
    .grid-dot {
      height: 34px; border-radius: 8px; border: 1px solid var(--border);
      background: var(--card-2); color: var(--muted); font-size: 12px; font-weight: 600; cursor: pointer;
    }
    .grid-dot.current { border-color: var(--accent); color: var(--accent); }
    .grid-dot.answered { background: var(--accent-bg); color: var(--text); }
    .hidden { display: none !important; }
  </style>
</head>
<body>
  <div class="topbar">
    <div class="topbar-inner">
      <div class="brand">
        <span class="brand-dot"></span>
        <span>${escapeHtml(subject.title)}</span>
        <span class="pill">${payload.lectures.length} محاضرات • ${totalQuestions} سؤال</span>
      </div>
      <div id="topbar-user" class="hidden" style="display:flex;align-items:center;gap:8px;">
        <button class="btn" onclick="editName()" id="guest-name-btn"></button>
      </div>
    </div>
  </div>

  <div class="container" id="app"></div>

  <script>
    const SUBJECT_DATA = ${safeJsonForScript(payload)};
    const STORAGE_KEY_NAME = 'cequ_html_name_' + SUBJECT_DATA.exportId;
    const STORAGE_KEY_ATTEMPTS = 'cequ_html_attempts_' + SUBJECT_DATA.exportId;

    let guestName = localStorage.getItem(STORAGE_KEY_NAME) || '';
    let attempts = [];
    try { attempts = JSON.parse(localStorage.getItem(STORAGE_KEY_ATTEMPTS) || '[]'); } catch { attempts = []; }

    let activeTab = 'lectures';
    let quizState = null;

    function saveAttempts() {
      try { localStorage.setItem(STORAGE_KEY_ATTEMPTS, JSON.stringify(attempts.slice(0, 100))); } catch {}
    }

    function escapeHtml(str) {
      return String(str || '')
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    function isEnglishText(str) {
      return /^[A-Za-z0-9\\s.,;:?!'"()\\-_/]+$/.test((str || '').trim());
    }

    function editName() {
      const next = prompt('اكتب اسمك لحفظ التقدم والنتائج:', guestName || '');
      if (next && next.trim()) {
        guestName = next.trim();
        localStorage.setItem(STORAGE_KEY_NAME, guestName);
        render();
      }
    }

    function getLectureProgress(lecId) {
      const list = attempts.filter(a => a.quizId === lecId);
      if (!list.length) return { count: 0, last: null, missedIds: [] };
      return {
        count: list.length,
        last: list[0].accuracy,
        missedIds: list[0].missedIds || []
      };
    }

    function getSubjectMastery() {
      const scores = [];
      for (const l of SUBJECT_DATA.lectures) {
        const list = attempts.filter(a => a.quizId === l.id);
        if (list.length) scores.push(list[0].accuracy);
      }
      if (!scores.length) return 0;
      return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
    }

    function startQuiz(lecId, shuffle, onlyMissedIds, mode) {
      let sourceQuestions = [];
      let title = SUBJECT_DATA.title;

      if (lecId === '__ALL__') {
        title = SUBJECT_DATA.title + ' (اختبار شامل)';
        sourceQuestions = SUBJECT_DATA.lectures.flatMap(l => l.questions);
      } else {
        const lec = SUBJECT_DATA.lectures.find(l => l.id === lecId);
        if (!lec) return;
        title = lec.title;
        sourceQuestions = [...lec.questions];
      }

      if (onlyMissedIds && onlyMissedIds.length) {
        const set = new Set(onlyMissedIds);
        sourceQuestions = sourceQuestions.filter(q => set.has(q.id));
      }

      if (shuffle) {
        for (let i = sourceQuestions.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [sourceQuestions[i], sourceQuestions[j]] = [sourceQuestions[j], sourceQuestions[i]];
        }
      }

      if (!sourceQuestions.length) return;

      quizState = {
        quizId: lecId,
        title,
        mode: mode || 'instant',
        questions: sourceQuestions,
        index: 0,
        answers: {},
        submittedInstant: {},
        startedAt: Date.now(),
        completed: false,
        result: null,
        showGrid: false
      };
      render();
    }

    function selectOption(optIdx) {
      if (!quizState || quizState.completed) return;
      const q = quizState.questions[quizState.index];
      if (quizState.mode === 'instant' && quizState.submittedInstant[q.id]) return;
      quizState.answers[q.id] = optIdx;
      if (quizState.mode === 'instant') {
        quizState.submittedInstant[q.id] = true;
      }
      render();
    }

    function nextQuestion() {
      if (!quizState) return;
      if (quizState.index < quizState.questions.length - 1) {
        quizState.index++;
        render();
      } else {
        finishQuiz();
      }
    }

    function prevQuestion() {
      if (!quizState || quizState.index <= 0) return;
      quizState.index--;
      render();
    }

    function jumpTo(i) {
      if (!quizState) return;
      quizState.index = i;
      render();
    }

    function finishQuiz() {
      if (!quizState) return;
      let score = 0;
      const missedIds = [];
      for (const q of quizState.questions) {
        const sel = quizState.answers[q.id];
        if (sel === q.correct_index) score++;
        else missedIds.push(q.id);
      }
      const total = quizState.questions.length;
      const accuracy = total ? Math.round((score / total) * 100) : 0;
      const timeSec = Math.max(1, Math.round((Date.now() - quizState.startedAt) / 1000));

      const att = {
        id: 'att-' + Date.now(),
        quizId: quizState.quizId,
        title: quizState.title,
        score,
        total,
        accuracy,
        timeSec,
        missedIds,
        timestamp: Date.now()
      };
      attempts.unshift(att);
      saveAttempts();
      quizState.completed = true;
      quizState.result = att;
      render();
    }

    function renderNameGate(app) {
      app.innerHTML = \`
        <div class="card" style="max-width:440px;margin:48px auto;text-align:center;">
          <h2 style="margin:0 0 8px 0;">\${escapeHtml(SUBJECT_DATA.title)}</h2>
          <p style="color:var(--muted);font-size:13px;margin:0 0 18px 0;">
            \${SUBJECT_DATA.lectures.length} محاضرات • ${totalQuestions} سؤال
          </p>
          <form onsubmit="handleNameSubmit(event)" style="text-align:start;">
            <label style="display:block;font-size:13px;font-weight:600;margin-bottom:8px;">اكتب اسمك للبدء وحفظ تقدمك:</label>
            <input id="name-field" class="input" type="text" required placeholder="مثال: أحمد محمد" autofocus />
            <button type="submit" class="btn btn-primary" style="width:100%;margin-top:12px;padding:11px;">دخول للمادة</button>
          </form>
        </div>
      \`;
    }

    function handleNameSubmit(e) {
      e.preventDefault();
      const val = document.getElementById('name-field').value.trim();
      if (!val) return;
      guestName = val;
      localStorage.setItem(STORAGE_KEY_NAME, guestName);
      render();
    }

    function renderQuiz(app) {
      const st = quizState;
      if (st.completed && st.result) {
        const r = st.result;
        const reviewHtml = st.questions.map((q, idx) => {
          const sel = st.answers[q.id];
          const ok = sel === q.correct_index;
          return \`
            <div class="card" style="border-color:\${ok ? 'rgba(16,185,129,0.35)' : 'rgba(239,68,68,0.35)'};">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <span class="pill">سؤال \${idx + 1}</span>
                <span class="pill \${ok ? 'pill-ok' : 'pill-err'}">\${ok ? 'إجابة صحيحة' : 'إجابة خاطئة'}</span>
              </div>
              <div dir="auto" style="font-weight:600;margin-bottom:10px;">\${escapeHtml(q.question_text)}</div>
              <div style="font-size:13px;color:var(--muted);">
                <div>إجابتك: <strong style="color:\${ok ? '#34d399' : '#f87171'};">\${sel !== undefined ? escapeHtml(q.options[sel]) : 'لم يتم الحل'}</strong></div>
                \${!ok ? \`<div>الإجابة الصحيحة: <strong style="color:#34d399;">\${escapeHtml(q.options[q.correct_index])}</strong></div>\` : ''}
              </div>
              \${q.explanation ? \`<div class="explanation">\${escapeHtml(q.explanation)}</div>\` : ''}
            </div>
          \`;
        }).join('');

        app.innerHTML = \`
          <div class="card" style="text-align:center;">
            <span class="pill pill-accent">\${escapeHtml(guestName)}</span>
            <h2 style="margin:10px 0 4px 0;">\${r.accuracy}%</h2>
            <p style="color:var(--muted);font-size:14px;margin:0 0 16px 0;">
              \${r.score} من \${r.total} إجابة صحيحة • المدة: \${Math.floor(r.timeSec / 60)}:\${String(r.timeSec % 60).padStart(2,'0')}
            </p>
            <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;">
              <button class="btn" onclick="quizState=null;render();">العودة للمادة</button>
              <button class="btn btn-primary" onclick="startQuiz('\${st.quizId}', true, null, '\${st.mode}')">إعادة (عشوائي)</button>
              \${r.missedIds.length ? \`<button class="btn btn-warn" onclick="startQuiz('\${st.quizId}', false, \${escapeHtml(JSON.stringify(r.missedIds))}, 'instant')">مراجعة الأخطاء (\${r.missedIds.length})</button>\` : ''}
            </div>
          </div>
          \${reviewHtml}
        \`;
        return;
      }

      const q = st.questions[st.index];
      const sel = st.answers[q.id];
      const isSubmitted = !!st.submittedInstant[q.id];
      const pct = Math.round(((st.index + (isSubmitted ? 1 : 0)) / st.questions.length) * 100);
      const letters = ['A', 'B', 'C', 'D'];

      const optsHtml = q.options.map((opt, idx) => {
        let cls = 'option-btn';
        if (st.mode === 'instant' && isSubmitted) {
          if (idx === q.correct_index) cls += ' correct';
          else if (idx === sel) cls += ' wrong';
        } else if (sel === idx) {
          cls += ' selected';
        }
        const optDir = isEnglishText(opt) ? 'ltr' : 'auto';
        return \`
          <button class="\${cls}" dir="\${optDir}" onclick="selectOption(\${idx})">
            <span class="opt-letter">\${letters[idx] || idx + 1}</span>
            <span style="flex:1;">\${escapeHtml(opt)}</span>
          </button>
        \`;
      }).join('');

      const gridHtml = st.showGrid ? \`
        <div class="grid-nav">
          \${st.questions.map((item, i) => \`
            <button class="grid-dot \${i === st.index ? 'current' : ''} \${st.answers[item.id] !== undefined ? 'answered' : ''}" onclick="jumpTo(\${i})">\${i + 1}</button>
          \`).join('')}
        </div>
      \` : '';

      app.innerHTML = \`
        <div class="card">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <button class="btn" onclick="quizState=null;render();">← خروج</button>
            <span class="pill">سؤال \${st.index + 1} من \${st.questions.length}</span>
            <div style="display:flex;gap:6px;">
              <button class="btn" onclick="quizState.showGrid=!quizState.showGrid;render();">الشبكة</button>
              <button class="btn" onclick="quizState.mode = quizState.mode === 'instant' ? 'exam' : 'instant'; render();">
                \${st.mode === 'instant' ? 'الوضع: فوري' : 'الوضع: امتحان'}
              </button>
            </div>
          </div>
          <div class="progress-track"><div class="progress-fill" style="width:\${pct}%"></div></div>
          \${gridHtml}
        </div>

        <div class="card">
          <h3 dir="auto" style="margin:0 0 16px 0;font-size:17px;line-height:1.7;">\${escapeHtml(q.question_text)}</h3>
          <div>\${optsHtml}</div>
          \${st.mode === 'instant' && isSubmitted && q.explanation ? \`<div class="explanation">\${escapeHtml(q.explanation)}</div>\` : ''}
          <div style="display:flex;justify-content:space-between;margin-top:16px;gap:8px;">
            <button class="btn" onclick="prevQuestion()" \${st.index === 0 ? 'disabled' : ''}>السابق</button>
            \${st.mode === 'exam' && st.index === st.questions.length - 1
              ? '<button class="btn btn-primary" onclick="finishQuiz()">إنهاء وتسليم الامتحان</button>'
              : \`<button class="btn btn-primary" onclick="nextQuestion()">\${st.index === st.questions.length - 1 ? 'عرض النتيجة' : 'التالي'}</button>\`}
          </div>
        </div>
      \`;
    }

    function renderWorkspace(app) {
      const mastery = getSubjectMastery();
      const lecturesHtml = SUBJECT_DATA.lectures.map((lec, idx) => {
        const prog = getLectureProgress(lec.id);
        return \`
          <div class="card lecture-row">
            <div style="flex:1;min-width:220px;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:6px;">
                <span class="pill">المحاضرة \${idx + 1}</span>
                <span class="pill">\${lec.questions.length} سؤال</span>
                \${prog.last !== null ? \`<span class="pill \${prog.last >= 70 ? 'pill-ok' : 'pill-accent'}">آخر نتيجة: \${prog.last}%</span>\` : '<span class="pill">لم يُختبر بعد</span>'}
                \${prog.missedIds.length ? \`<span class="pill pill-err">\${prog.missedIds.length} أخطاء</span>\` : ''}
              </div>
              <div dir="auto" style="font-weight:700;font-size:15px;">\${escapeHtml(lec.title)}</div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              \${prog.missedIds.length ? \`<button class="btn btn-warn" onclick='startQuiz("\${lec.id}", false, \${JSON.stringify(prog.missedIds)}, "instant")'>مراجعة الأخطاء</button>\` : ''}
              <button class="btn" onclick="startQuiz('\${lec.id}', true, null, 'instant')">عشوائي</button>
              <button class="btn btn-primary" onclick="startQuiz('\${lec.id}', false, null, 'instant')">ابدأ الاختبار</button>
            </div>
          </div>
        \`;
      }).join('');

      const historyHtml = !attempts.length
        ? '<div class="card" style="text-align:center;color:var(--muted);">لم تقم بأي محاولة بعد.</div>'
        : attempts.map(a => \`
            <div class="card lecture-row">
              <div>
                <div style="font-weight:700;">\${escapeHtml(a.title)}</div>
                <div style="font-size:12px;color:var(--muted);margin-top:4px;">
                  \${a.score} / \${a.total} (\${a.accuracy}%) • \${new Date(a.timestamp).toLocaleString('ar-EG')}
                </div>
              </div>
              \${a.missedIds && a.missedIds.length ? \`<button class="btn btn-warn" onclick='startQuiz("\${a.quizId}", false, \${JSON.stringify(a.missedIds)}, "instant")'>مراجعة الأخطاء (\${a.missedIds.length})</button>\` : ''}
            </div>
          \`).join('');

      app.innerHTML = \`
        <div class="card lecture-row">
          <div>
            <div style="font-size:12px;color:var(--muted);">مادة دراسية • \${SUBJECT_DATA.lectures.length} محاضرات (\${${totalQuestions}} سؤالاً)</div>
            <h2 style="margin:4px 0 0 0;">\${escapeHtml(SUBJECT_DATA.title)}</h2>
          </div>
          <div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;">
            \${attempts.length ? \`<span class="pill pill-accent">الإتقان: \${mastery}%</span>\` : ''}
            \${SUBJECT_DATA.lectures.length >= 2 ? \`<button class="btn btn-primary" onclick="startQuiz('__ALL__', true, null, 'instant')">اختبار شامل (${totalQuestions} سؤال)</button>\` : ''}
          </div>
        </div>

        <div class="tabs">
          <button class="tab \${activeTab === 'lectures' ? 'active' : ''}" onclick="activeTab='lectures';render();">المحاضرات (\${SUBJECT_DATA.lectures.length})</button>
          <button class="tab \${activeTab === 'history' ? 'active' : ''}" onclick="activeTab='history';render();">سجل المحاولات (\${attempts.length})</button>
        </div>

        \${activeTab === 'lectures' ? lecturesHtml : historyHtml}
      \`;
    }

    function render() {
      const topUser = document.getElementById('topbar-user');
      const nameBtn = document.getElementById('guest-name-btn');
      if (guestName) {
        topUser.classList.remove('hidden');
        nameBtn.textContent = '👤 ' + guestName + ' ✎';
      } else {
        topUser.classList.add('hidden');
      }

      const app = document.getElementById('app');
      if (!guestName) return renderNameGate(app);
      if (quizState) return renderQuiz(app);
      return renderWorkspace(app);
    }

    render();
  </script>
</body>
</html>`;
}

export function downloadSubjectHtml(subject: Subject, quizzes: Quiz[]): void {
  const html = generateSubjectHtml(subject, quizzes);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const safeName = (subject.title || 'cequ-exam')
    .replace(/[\\/:*?"<>|]/g, '-')
    .trim();
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}.html`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
