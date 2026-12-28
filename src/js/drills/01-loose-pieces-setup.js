  /* settings state */
  const settings = { sideToMove:'random', difficulty:'medium', time:30, reveal:'fill' };

  // Shared by every drill's setting rows: light up the clicked toggle and
  // write its value into that drill's own settings object.
  function wireToggleRow(rowId, key, target){
    const row = document.getElementById(rowId);
    row.querySelectorAll('.toggle').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        row.querySelectorAll('.toggle').forEach(b=>b.classList.remove('active'));
        btn.classList.add('active');
        target[key] = isNaN(btn.dataset.val) ? btn.dataset.val : Number(btn.dataset.val);
      });
    });
  }
  // Independent toggles rather than one-of-many -- for a row like Ghosts'
  // pack picker, where any subset can be active. Refuses to let the last
  // one turn off, or a run would have nothing left to draw from.
  function wireMultiToggleRow(rowId, key, target){
    const row = document.getElementById(rowId);
    const buttons = [...row.querySelectorAll('.toggle')];
    function sync(){
      target[key] = buttons.filter(b=>b.classList.contains('active')).map(b=>b.dataset.val);
    }
    buttons.forEach(btn=>{
      btn.addEventListener('click', ()=>{
        const activeCount = buttons.filter(b=>b.classList.contains('active')).length;
        if(btn.classList.contains('active') && activeCount<=1) return;
        btn.classList.toggle('active');
        sync();
      });
    });
    sync();
  }
  // A clock row with a free-form option can't use the generic toggle wiring —
  // that would set the time to the string "custom".
  function wireCustomClock(rowId, inputId, target){
    const row = document.getElementById(rowId);
    const input = document.getElementById(inputId);
    const customBtn = row.querySelector('[data-val="custom"]');
    const MIN_TIME = 1, MAX_TIME = 60;

    function readCustom(){
      const v = parseFloat(input.value);
      // A half-typed or empty box keeps the last good value rather than
      // dropping the clock to something unplayable.
      if(!isFinite(v)) return target.time;
      return Math.min(MAX_TIME, Math.max(MIN_TIME, v));
    }
    function select(btn){
      row.querySelectorAll('.toggle').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      const isCustom = btn === customBtn;
      input.disabled = !isCustom;
      target.time = isCustom ? readCustom() : Number(btn.dataset.val);
    }
    row.querySelectorAll('.toggle').forEach(btn=>{
      btn.addEventListener('click', ()=>{
        select(btn);
        if(btn===customBtn) input.focus();
      });
    });
    // Typing a number means you want that number, so adopt Custom for them.
    input.addEventListener('input', ()=>{
      if(!customBtn.classList.contains('active')) select(customBtn);
      else target.time = readCustom();
    });
    // Normalise once they leave the field, so the box shows what will be used.
    input.addEventListener('change', ()=>{
      const v = readCustom();
      input.value = v;
      target.time = v;
    });
  }

  wireToggleRow('side-row','sideToMove',settings);
  wireToggleRow('diff-row','difficulty',settings);
  wireToggleRow('time-row','time',settings);
  wireToggleRow('reveal-row','reveal',settings);

  /* session stats */
  const stats = { rounds:0, correctTotal:0, targetTotal:0, streak:0, best:0 };
  function refreshStats(){
    document.getElementById('stat-rounds').textContent = stats.rounds;
    document.getElementById('stat-acc').textContent = stats.targetTotal
      ? Math.round(100*stats.correctTotal/stats.targetTotal)+'%' : '\u2014';
    document.getElementById('stat-streak').textContent = stats.streak;
    document.getElementById('stat-best').textContent = stats.best;
  }

  /* round state: selected maps square idx -> 'loose' | 'hanging' */
  let round = { board:null, analysis:null, selected:new Map(), locked:false, timeLeft:0, timerId:null };
  let roundNum = 0;

  const boardEl = document.getElementById('board');
  const marks1 = newMarks();
  marks1.pos = ()=> round && round.board ? { board:round.board, turn:round.side } : null;
  const arrowSvg1 = makeArrowOverlay();
  const rankLabelsEl = document.getElementById('rank-labels');
  const fileLabelsEl = document.getElementById('file-labels');
  const clockEl = document.getElementById('clock');
  const hudModeTextEl = document.getElementById('hud-mode-text');
  const sideDotEl = document.getElementById('side-dot');
  const hudRoundEl = document.getElementById('hud-round');
  const selCountEl = document.getElementById('sel-count');
  const resultBanner = document.getElementById('result-banner');
  const resultLine = document.getElementById('result-line');
  const resultSub = document.getElementById('result-sub');
  const submitBtn = document.getElementById('submit-round');
  const clearBtn = document.getElementById('clear-sel');

  function fmtTime(s){
    const m = Math.floor(s/60), r = s%60;
    return m + ':' + String(r).padStart(2,'0');
  }

