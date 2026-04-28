// Vertex Defuse — разминирование бомбы с процедурной задачей
// window.Defuse = { start, stop, drawIdle }

(function() {
  'use strict';

  // ==================== Конфиг ====================
  const TOTAL_TIME = 30;       // сек
  const WIRES_NEEDED = 3;      // сколько проводов нужно обрезать
  const WIRE_COLORS = [
    { id: 'red',    label: 'КРАСНЫЙ',  hex: '#E24B4A' },
    { id: 'blue',   label: 'СИНИЙ',    hex: '#5A8FE8' },
    { id: 'green',  label: 'ЗЕЛЁНЫЙ',  hex: '#3BCB7F' },
    { id: 'yellow', label: 'ЖЁЛТЫЙ',   hex: '#F4D03F' },
    { id: 'white',  label: 'БЕЛЫЙ',    hex: '#E8ECEF' },
  ];

  // ==================== Утилиты ====================
  function shuffle(arr) {
    const a = [...arr];
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  // ==================== Типы задач ====================
  // Каждая задача возвращает { type, data, solution: ['red','blue','green'] }
  // solution — массив из 3 цветов проводов в правильном порядке обрезки

  // 1. Memory Sequence — показываем последовательность 5 УНИКАЛЬНЫХ миганий, обрезать в ОБРАТНОМ порядке первые 3
  function genMemorySequence() {
    // 5 разных цветов в случайном порядке (каждый цвет 1 раз — как и проводов 1 каждого)
    const seq = shuffle(WIRE_COLORS.map(c => c.id));
    // Первые 3 клика = последние 3 элемента seq в обратном порядке
    const solution = [seq[4], seq[3], seq[2]];
    return { type: 'memory', data: { sequence: seq }, solution };
  }

  // 2. Symbol Cipher — 3 символа, decoder таблица → цвета
  function genSymbolCipher() {
    const symbols = ['▲', '●', '■', '★', '◆', '⬢', '♦', '✦'];
    const chosenSymbols = shuffle(symbols).slice(0, 5);
    const decoder = {};
    const colorIds = shuffle(WIRE_COLORS.map(c => c.id));
    for (let i = 0; i < 5; i++) decoder[chosenSymbols[i]] = colorIds[i];
    // Выбираем 3 символа для шифровки
    const cipherSymbols = [];
    for (let i = 0; i < 3; i++) cipherSymbols.push(pick(chosenSymbols));
    const solution = cipherSymbols.map(s => decoder[s]);
    return { type: 'cipher', data: { symbols: chosenSymbols, decoder, cipher: cipherSymbols }, solution };
  }

  // 3. Simon Says — последовательность 3 УНИКАЛЬНЫХ цветов, проигрывается с нарастанием (1,2,3 флеша)
  function genSimon() {
    // 3 разных цвета из 5 (шаффлим и берём первые 3)
    const seq = shuffle(WIRE_COLORS.map(c => c.id)).slice(0, 3);
    return { type: 'simon', data: { sequence: seq }, solution: [...seq] };
  }

  // 4. Maze Trace — генерим путь через лабиринт, считаем повороты (L/R/S)
  // Задача: "сколько было левых/правых поворотов + прямых участков"
  // Ответ мапится на проводы через order.
  // Решение = 3 цвета проводов, где каждый цвет = индекс-1
  function genMaze() {
    // Генерим путь через 5x5 сетку
    // Starting direction: вправо.
    // Делаем 6-8 "шагов", каждый шаг = 1 клетка + выбор: прямо / лево / право
    // Считаем отдельно левые повороты, правые, прямые
    const colorIds = WIRE_COLORS.map(c => c.id);
    // Рандомизируем отображение: "левые → проведи с indexом X из 5, etc"
    // Для простоты: 3 типа счетчиков = 3 разных провода (из 5 случайных)
    const mapping = shuffle(colorIds).slice(0, 3); // [colorForLeft, colorForRight, colorForStraight]

    let dir = 0; // 0=right 1=down 2=left 3=up
    let x = 0, y = 2; // старт слева-середина
    const path = [{x, y}];
    let leftTurns = 0, rightTurns = 0, straights = 0;
    for (let step = 0; step < 7; step++) {
      // Решаем: прямо (60%), лево (20%), право (20%)
      const r = Math.random();
      let action;
      if (r < 0.6) action = 'S';
      else if (r < 0.8) action = 'L';
      else action = 'R';
      if (action === 'L') { dir = (dir + 3) % 4; leftTurns++; }
      else if (action === 'R') { dir = (dir + 1) % 4; rightTurns++; }
      else straights++;
      // Шагаем
      const [dx, dy] = [[1,0],[0,1],[-1,0],[0,-1]][dir];
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || nx > 4 || ny < 0 || ny > 4) {
        // Не можем — откатываем
        if (action === 'L') { dir = (dir + 1) % 4; leftTurns--; }
        else if (action === 'R') { dir = (dir + 3) % 4; rightTurns--; }
        else straights--;
        step--;
        continue;
      }
      x = nx; y = ny;
      path.push({x, y});
    }
    // Ответ: solution = сначала [leftTurns раз mapping[0]]? — нет, решение =
    // 3 провода где каждый представляет один счетчик.
    // Ответ: "порядок обрезки" = первый провод = mapping[0] (левые), второй = mapping[1] (правые), третий = mapping[2] (прямые)
    // Но ВСЕГДА только 3 обреза. Число поворотов нужно не для количества, а для "обрезать тот у кого число X"?
    // ПРОЩЕ: solution = [leftColor, rightColor, straightColor] если leftTurns != rightTurns != straights
    // Но это не имеет отношения к числам. Придумаем иначе:
    // Правило: у нас 5 проводов, на каждом написано число (счетчик). Надо обрезать 3 провода в порядке
    // L-count, R-count, S-count. На проводах цифры: случайные 0-5 на каждом. Игрок найдёт провод с числом = leftTurns, потом с R-count, потом S-count.
    //
    // Переделаем так: каждому проводу присваиваем случайное число 0-4.
    // Ответ = провод с числом (leftTurns mod 5), потом (rightTurns mod 5), потом (straights mod 5)
    const wireNumbers = {};
    const colorsAvail = [...WIRE_COLORS.map(c => c.id)];
    const nums = shuffle([0, 1, 2, 3, 4]);
    WIRE_COLORS.forEach((c, i) => wireNumbers[c.id] = nums[i]);
    // Ответ
    const findColorByNum = (n) => {
      const idx = WIRE_COLORS.findIndex(c => wireNumbers[c.id] === (n % 5));
      return idx >= 0 ? WIRE_COLORS[idx].id : WIRE_COLORS[0].id;
    };
    const solution = [
      findColorByNum(leftTurns),
      findColorByNum(rightTurns),
      findColorByNum(straights),
    ];
    return {
      type: 'maze',
      data: { path, leftTurns, rightTurns, straights, wireNumbers },
      solution,
    };
  }

  // 5. Odd One Out — 3 раунда по 5 символов, тыкай лишний
  function genOddOneOut() {
    // Генерируем 3 раунда задач
    const rounds = [];
    for (let r = 0; r < 3; r++) {
      rounds.push(genOddOneOutRound(r));
    }
    // solution — 3 провода (по одному за правильный ответ в каждом раунде)
    // Провода присваиваем случайно 5 символам в каждом раунде
    return { type: 'odd', data: { rounds }, solution: rounds.map(r => r.answerColor) };
  }

  function genOddOneOutRound(idx) {
    // Правила варьируются:
    // a) 4 симметричные + 1 не-симметричная фигура
    // b) 4 с чётным числом сторон + 1 с нечётным
    // c) 4 пустые + 1 заполнённая
    const ruleType = idx % 3;
    const items = []; // {shape, rotation, fill}
    const colorIds = shuffle(WIRE_COLORS.map(c => c.id));
    let oddIndex = Math.floor(Math.random() * 5);

    if (ruleType === 0) {
      // Симметрия: 4 круга/квадрата (симметричные), 1 треугольник (не симметричный с такой осью)
      for (let i = 0; i < 5; i++) {
        items.push({ shape: i === oddIndex ? 'tri' : (Math.random() < 0.5 ? 'circle' : 'square'), color: '#E8ECEF' });
      }
    } else if (ruleType === 1) {
      // Чётность сторон: 4 квадрата (4 стороны) / все четные, 1 с нечётным числом сторон (треугольник или пятиугольник)
      for (let i = 0; i < 5; i++) {
        items.push({ shape: i === oddIndex ? (Math.random() < 0.5 ? 'tri' : 'penta') : (Math.random() < 0.5 ? 'square' : 'hexa'), color: '#E8ECEF' });
      }
    } else {
      // Заполнение: 4 пустые, 1 заполненная
      for (let i = 0; i < 5; i++) {
        items.push({ shape: 'square', fill: i === oddIndex, color: '#E8ECEF' });
      }
    }
    return { items, oddIndex, ruleType, colors: colorIds.slice(0, 5), answerColor: colorIds[oddIndex] };
  }

  // Генератор случайной задачи (только лампочки)
  const TASK_GENERATORS = [genMemorySequence, genSimon];
  function generateTask() {
    const gen = pick(TASK_GENERATORS);
    return gen();
  }

  // ==================== HTML генерация задачи ====================
  // Возвращает HTML строку с интерфейсом задачи
  function renderTaskPanel(task) {
    if (task.type === 'memory')   return renderMemoryPanel(task);
    if (task.type === 'cipher')   return renderCipherPanel(task);
    if (task.type === 'simon')    return renderSimonPanel(task);
    if (task.type === 'maze')     return renderMazePanel(task);
    if (task.type === 'odd')      return renderOddPanel(task);
    return '';
  }

  function renderMemoryPanel(task) {
    return (
      '<div class="defuse-task-title">ЗАПОМНИ ПОСЛЕДОВАТЕЛЬНОСТЬ</div>' +
      '<div class="defuse-task-desc">Огоньки мигнут 5 раз. Обрежь провода цветов <b>трёх последних</b> огней в <b>обратном порядке</b>.</div>' +
      '<div class="defuse-memory-container">' +
        '<div class="defuse-memory-lights" id="defuse-memory-lights">' +
          Array.from({length: 5}, (_, i) =>
            '<div class="defuse-memory-light" id="defuse-memory-light-' + i + '"></div>'
          ).join('') +
        '</div>' +
        '<button class="defuse-replay-btn" id="defuse-memory-replay">▶ Повторить</button>' +
      '</div>'
    );
  }

  function renderCipherPanel(task) {
    const { symbols, decoder, cipher } = task.data;
    const rows = symbols.map(sym => {
      const color = WIRE_COLORS.find(c => c.id === decoder[sym]);
      return (
        '<tr>' +
          '<td class="defuse-cipher-sym">' + sym + '</td>' +
          '<td>' +
            '<span class="defuse-cipher-swatch" style="background:' + color.hex + ';"></span>' +
            color.label +
          '</td>' +
        '</tr>'
      );
    }).join('');
    const cipherHtml = cipher.map((s, i) =>
      '<span class="defuse-cipher-big">' + s + '</span>' +
      (i < cipher.length - 1 ? '<span class="defuse-cipher-arrow">→</span>' : '')
    ).join('');
    return (
      '<div class="defuse-task-title">РАСШИФРУЙ КОД</div>' +
      '<div class="defuse-task-desc">Код на бомбе зашифрован символами. Используй таблицу и обрежь провода в соответствующем порядке.</div>' +
      '<div class="defuse-cipher-code">' + cipherHtml + '</div>' +
      '<table class="defuse-cipher-table">' +
        '<thead><tr><th>Символ</th><th>Провод</th></tr></thead>' +
        '<tbody>' + rows + '</tbody>' +
      '</table>'
    );
  }

  function renderSimonPanel(task) {
    return (
      '<div class="defuse-task-title">ПОВТОРИ ПАТТЕРН</div>' +
      '<div class="defuse-task-desc">Огоньки мигнут последовательностью. Обрежь провода в <b>том же порядке</b>.</div>' +
      '<div class="defuse-memory-container">' +
        '<div class="defuse-memory-lights" id="defuse-memory-lights">' +
          Array.from({length: 3}, (_, i) =>
            '<div class="defuse-memory-light" id="defuse-memory-light-' + i + '"></div>'
          ).join('') +
        '</div>' +
        '<button class="defuse-replay-btn" id="defuse-simon-replay">▶ Повторить</button>' +
      '</div>'
    );
  }

  function renderMazePanel(task) {
    const { path, leftTurns, rightTurns, straights, wireNumbers } = task.data;
    // Canvas 5x5 с путём
    const cells = [];
    for (let y = 0; y < 5; y++) {
      for (let x = 0; x < 5; x++) {
        let cls = 'defuse-maze-cell';
        const idx = path.findIndex(p => p.x === x && p.y === y);
        if (idx === 0) cls += ' start';
        else if (idx === path.length - 1) cls += ' end';
        else if (idx > 0) cls += ' path';
        cells.push('<div class="' + cls + '"></div>');
      }
    }
    const wireNumbersHtml = WIRE_COLORS.map(c =>
      '<div class="defuse-maze-wirenum">' +
        '<span class="defuse-cipher-swatch" style="background:' + c.hex + ';"></span>' +
        c.label.slice(0, 3) + ': <b>' + wireNumbers[c.id] + '</b>' +
      '</div>'
    ).join('');
    return (
      '<div class="defuse-task-title">СЛЕДИ ПО ЛАБИРИНТУ</div>' +
      '<div class="defuse-task-desc">Пройди путь и посчитай: <b>левые повороты</b>, <b>правые</b>, <b>прямые</b>. Обрежь провода у которых числа совпадают (по модулю 5), в порядке: Л → П → Прямо.</div>' +
      '<div class="defuse-maze-grid">' + cells.join('') + '</div>' +
      '<div class="defuse-maze-counts">' +
        '<div>↰ Левых: <b>' + leftTurns + '</b></div>' +
        '<div>↱ Правых: <b>' + rightTurns + '</b></div>' +
        '<div>⬆ Прямо: <b>' + straights + '</b></div>' +
      '</div>' +
      '<div class="defuse-maze-wires">' + wireNumbersHtml + '</div>'
    );
  }

  function renderOddPanel(task) {
    // Рисуем первый раунд, дальше — динамически
    return (
      '<div class="defuse-task-title">НАЙДИ ЛИШНИЙ</div>' +
      '<div class="defuse-task-desc">В каждом раунде 4 фигуры подчиняются правилу, одна — нет. <b>Ткни в неё</b>. 3 раунда.</div>' +
      '<div class="defuse-odd-round" id="defuse-odd-round">РАУНД 1 / 3</div>' +
      '<div class="defuse-odd-grid" id="defuse-odd-grid"></div>' +
      '<div class="defuse-odd-hint" id="defuse-odd-hint">После клика провод соответствующего цвета обрежется автоматически.</div>'
    );
  }

  // SVG для фигур odd-one-out
  function shapeSvg(item) {
    const fill = item.fill ? '#E8ECEF' : 'none';
    const stroke = '#E8ECEF';
    if (item.shape === 'circle') return '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="14" fill="' + fill + '" stroke="' + stroke + '" stroke-width="2"/></svg>';
    if (item.shape === 'square') return '<svg viewBox="0 0 40 40"><rect x="7" y="7" width="26" height="26" fill="' + fill + '" stroke="' + stroke + '" stroke-width="2"/></svg>';
    if (item.shape === 'tri')    return '<svg viewBox="0 0 40 40"><polygon points="20,6 34,33 6,33" fill="' + fill + '" stroke="' + stroke + '" stroke-width="2"/></svg>';
    if (item.shape === 'penta')  return '<svg viewBox="0 0 40 40"><polygon points="20,6 35,17 29,34 11,34 5,17" fill="' + fill + '" stroke="' + stroke + '" stroke-width="2"/></svg>';
    if (item.shape === 'hexa')   return '<svg viewBox="0 0 40 40"><polygon points="20,5 33,12 33,28 20,35 7,28 7,12" fill="' + fill + '" stroke="' + stroke + '" stroke-width="2"/></svg>';
    return '';
  }

  // ==================== State ====================
  let state = null;

  function start(opts) {
    if (state) stop();
    const container = opts.container;
    const task = generateTask();
    state = {
      container,
      task,
      startTime: performance.now(),
      timeLimit: opts.timeLimit || TOTAL_TIME,
      cuts: [],                 // ['red', 'blue', ...] — в порядке обрезки
      finished: false,
      onFinish: opts.onFinish || (()=>{}),
      tickRaf: null,
      // Specific state для задач
      memoryShown: false,     // была ли уже показана анимация
      simonRound: 0,          // 0, 1, 2 — сколько раундов Simon отыграно
      simonInProgress: false,
      oddRoundIdx: 0,         // текущий раунд Odd One Out
    };
    renderBomb();
    // Автоматически запускаем сценарий задачи (для memory/simon — анимация)
    setTimeout(() => {
      if (state && state.task.type === 'memory') playMemorySequence();
      if (state && state.task.type === 'simon') startSimonRound();
      if (state && state.task.type === 'odd') renderOddRound();
    }, 400);
    // Tick
    state.tickRaf = requestAnimationFrame(tickLoop);
  }

  function stop() {
    if (state) {
      state.finished = true;
      if (state.tickRaf) cancelAnimationFrame(state.tickRaf);
    }
    state = null;
  }

  function tickLoop() {
    if (!state || state.finished) return;
    const elapsed = (performance.now() - state.startTime) / 1000;
    const remain = Math.max(0, state.timeLimit - elapsed);
    updateTimer(remain);
    if (remain <= 0) {
      finishResult(false, 'timeout');
      return;
    }
    state.tickRaf = requestAnimationFrame(tickLoop);
  }

  function updateTimer(remain) {
    const el = document.getElementById('defuse-timer');
    if (!el) return;
    const sec = Math.ceil(remain);
    el.textContent = String(sec).padStart(2, '0');
    // Цвет
    let color = '#3BCB7F';
    if (sec <= 10) color = '#F4D03F';
    if (sec <= 5) color = '#E24B4A';
    el.style.color = color;
    // Мигание в последние 3 сек
    el.style.textShadow = sec <= 5 ? '0 0 18px ' + color : '0 0 8px ' + color;
    if (sec <= 3 && sec % 2 === 0) el.style.opacity = '0.4';
    else el.style.opacity = '1';
  }

  function finishResult(defused, reason) {
    if (!state || state.finished) return;
    state.finished = true;
    if (state.tickRaf) cancelAnimationFrame(state.tickRaf);
    const onFinish = state.onFinish;
    const time = (performance.now() - state.startTime) / 1000;
    // Небольшая задержка + анимация
    if (defused) {
      // Успех — зелёная вспышка
      const bomb = document.querySelector('.defuse-bomb');
      if (bomb) bomb.classList.add('defused');
    } else {
      // BOOM
      const bomb = document.querySelector('.defuse-bomb');
      if (bomb) bomb.classList.add('exploded');
    }
    setTimeout(() => {
      onFinish({ defused, reason, time });
    }, defused ? 1000 : 1400);
  }

  // Клик по проводу
  function onWireCut(colorId) {
    if (!state || state.finished) return;
    const wireEl = document.getElementById('defuse-wire-' + colorId);
    if (!wireEl || wireEl.classList.contains('cut')) return;

    state.cuts.push(colorId);
    wireEl.classList.add('cut');

    // Звук клик
    try { const a = document.getElementById('flick-sound'); if (a) { a.currentTime = 0; a.play().catch(()=>{}); } } catch {}

    // Проверяем правильность — сравниваем с solution на этом индексе
    const idx = state.cuts.length - 1;
    const expected = state.task.solution[idx];
    if (colorId !== expected) {
      // ОШИБКА — взрыв
      finishResult(false, 'wrong-wire');
      return;
    }
    // Если все 3 обрезаны правильно — успех
    if (state.cuts.length === WIRES_NEEDED) {
      finishResult(true, 'success');
    }
  }

  // Odd One Out — клик по фигуре
  function onOddPick(idx) {
    if (!state || state.task.type !== 'odd') return;
    const round = state.task.data.rounds[state.oddRoundIdx];
    if (!round) return;
    // Правильно?
    if (idx !== round.oddIndex) {
      finishResult(false, 'wrong-odd');
      return;
    }
    // Правильно — обрезаем нужный провод
    const correctColor = round.answerColor;
    onWireCut(correctColor);
    state.oddRoundIdx++;
    if (state.oddRoundIdx < 3 && !state.finished) {
      setTimeout(renderOddRound, 300);
    }
  }

  function renderOddRound() {
    if (!state || state.task.type !== 'odd' || state.finished) return;
    const roundEl = document.getElementById('defuse-odd-round');
    const gridEl = document.getElementById('defuse-odd-grid');
    if (!roundEl || !gridEl) return;
    const idx = state.oddRoundIdx;
    roundEl.textContent = 'РАУНД ' + (idx + 1) + ' / 3';
    const round = state.task.data.rounds[idx];
    gridEl.innerHTML = round.items.map((item, i) =>
      '<div class="defuse-odd-item" data-idx="' + i + '">' + shapeSvg(item) + '</div>'
    ).join('');
    gridEl.querySelectorAll('.defuse-odd-item').forEach(el => {
      el.onclick = () => onOddPick(parseInt(el.dataset.idx));
    });
  }

  // Memory — проиграть анимацию
  function playMemorySequence() {
    if (!state || state.task.type !== 'memory' || state.finished) return;
    const seq = state.task.data.sequence;
    const lights = seq.map((_, i) => document.getElementById('defuse-memory-light-' + i));
    let i = 0;
    function flash() {
      if (!state || state.finished) return;
      if (i >= seq.length) return;
      const color = WIRE_COLORS.find(c => c.id === seq[i]);
      const el = lights[i];
      if (el && color) {
        el.style.background = color.hex;
        el.style.boxShadow = '0 0 16px ' + color.hex;
        setTimeout(() => {
          if (el) {
            el.style.background = '#0E1418';
            el.style.boxShadow = 'none';
          }
        }, 450);
      }
      i++;
      setTimeout(flash, 600);
    }
    flash();
  }

  // Simon — нарастающая последовательность
  function startSimonRound() {
    if (!state || state.task.type !== 'simon' || state.finished) return;
    // Играем последовательность из (simonRound+1) цветов
    const seq = state.task.data.sequence;
    const round = state.simonRound;
    const length = round + 1;
    const playSeq = seq.slice(0, length);
    state.simonInProgress = true;
    let i = 0;
    function flash() {
      if (!state || state.finished) return;
      if (i >= playSeq.length) {
        // Закончили проигрывать — ждём клики игрока. Сам переход раунда — в обработчике onWireCut
        state.simonInProgress = false;
        return;
      }
      const color = WIRE_COLORS.find(c => c.id === playSeq[i]);
      const el = document.getElementById('defuse-memory-light-' + i);
      if (el && color) {
        el.style.background = color.hex;
        el.style.boxShadow = '0 0 16px ' + color.hex;
        setTimeout(() => {
          if (el) {
            el.style.background = '#0E1418';
            el.style.boxShadow = 'none';
          }
        }, 400);
      }
      i++;
      setTimeout(flash, 550);
    }
    flash();
  }

  // ==================== Рендер бомбы ====================
  function renderBomb() {
    const t = state.task;
    // Серийный номер (случайный)
    const serial = generateSerial();
    // LED indicators (2 из 3 горят с случайной последовательностью)
    const leds = ['ARMED', 'PWR', 'LINK'].map(name =>
      ({ name, on: Math.random() > 0.4 })
    );

    const wireButtons = WIRE_COLORS.map(c =>
      '<div class="defuse-wire-row">' +
        '<button class="defuse-wire" id="defuse-wire-' + c.id + '" data-color="' + c.id + '" ' +
          'style="--wire: ' + c.hex + ';">' +
          '<span class="defuse-wire-line"></span>' +
          '<span class="defuse-wire-cutbadge">✂</span>' +
        '</button>' +
        '<span class="defuse-wire-label">' + c.label + '</span>' +
      '</div>'
    ).join('');

    state.container.innerHTML = (
      '<div class="defuse-layout">' +
        // Левая часть — бомба
        '<div class="defuse-bomb-wrap">' +
          '<div class="defuse-bomb">' +
            // LCD таймер
            '<div class="defuse-lcd">' +
              '<div class="defuse-lcd-label">TIME</div>' +
              '<div class="defuse-timer" id="defuse-timer">30</div>' +
            '</div>' +
            // Серийник + LEDs
            '<div class="defuse-panel">' +
              '<div class="defuse-serial">SN: <b>' + serial + '</b></div>' +
              '<div class="defuse-leds">' +
                leds.map(l =>
                  '<div class="defuse-led ' + (l.on ? 'on' : '') + '">' +
                    '<div class="defuse-led-bulb"></div>' +
                    '<div class="defuse-led-name">' + l.name + '</div>' +
                  '</div>'
                ).join('') +
              '</div>' +
            '</div>' +
            // Проводы
            '<div class="defuse-wires">' +
              wireButtons +
            '</div>' +
            // Счётчик обрезанных
            '<div class="defuse-cuts-info">Обрезано: <b id="defuse-cuts-count">0</b> / 3</div>' +
          '</div>' +
        '</div>' +
        // Правая часть — задача
        '<div class="defuse-task-wrap" id="defuse-task-wrap">' +
          renderTaskPanel(t) +
        '</div>' +
      '</div>'
    );

    // Хэндлеры проводов
    state.container.querySelectorAll('.defuse-wire').forEach(el => {
      el.onclick = () => {
        const color = el.dataset.color;
        onWireCut(color);
        const cnt = document.getElementById('defuse-cuts-count');
        if (cnt) cnt.textContent = state.cuts.length;
      };
    });

    // Специальные хэндлеры для задач:
    const memRep = document.getElementById('defuse-memory-replay');
    if (memRep) memRep.onclick = playMemorySequence;
    const simRep = document.getElementById('defuse-simon-replay');
    if (simRep) simRep.onclick = () => {
      // Повторяем текущий раунд
      if (!state.simonInProgress) startSimonRound();
    };
  }

  function generateSerial() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const digits = '23456789';
    return chars[Math.floor(Math.random()*chars.length)] +
           digits[Math.floor(Math.random()*digits.length)] +
           chars[Math.floor(Math.random()*chars.length)] +
           '-' +
           digits[Math.floor(Math.random()*digits.length)] +
           chars[Math.floor(Math.random()*chars.length)] +
           digits[Math.floor(Math.random()*digits.length)];
  }

  // Idle — статичная бомба без логики
  function drawIdle(container) {
    container.innerHTML = (
      '<div class="defuse-layout">' +
        '<div class="defuse-bomb-wrap">' +
          '<div class="defuse-bomb defuse-bomb-idle">' +
            '<div class="defuse-lcd">' +
              '<div class="defuse-lcd-label">TIME</div>' +
              '<div class="defuse-timer" style="color: #3BCB7F;">30</div>' +
            '</div>' +
            '<div class="defuse-panel">' +
              '<div class="defuse-serial">SN: <b>A7F-2B9</b></div>' +
              '<div class="defuse-leds">' +
                '<div class="defuse-led on"><div class="defuse-led-bulb"></div><div class="defuse-led-name">ARMED</div></div>' +
                '<div class="defuse-led"><div class="defuse-led-bulb"></div><div class="defuse-led-name">PWR</div></div>' +
                '<div class="defuse-led on"><div class="defuse-led-bulb"></div><div class="defuse-led-name">LINK</div></div>' +
              '</div>' +
            '</div>' +
            '<div class="defuse-wires">' +
              WIRE_COLORS.map(c =>
                '<div class="defuse-wire-row">' +
                  '<div class="defuse-wire" style="--wire: ' + c.hex + '; cursor: default;">' +
                    '<span class="defuse-wire-line"></span>' +
                  '</div>' +
                  '<span class="defuse-wire-label">' + c.label + '</span>' +
                '</div>'
              ).join('') +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="defuse-task-wrap defuse-task-idle">' +
          '<div class="defuse-idle-message">💣 Разминируй бомбу за 30 секунд</div>' +
          '<div class="defuse-idle-sub">Огоньки мигнут последовательностью цветов. Запомни и обрежь нужные провода за 30 секунд. Сделай ставку.</div>' +
        '</div>' +
      '</div>'
    );
  }

  window.Defuse = {
    start: start,
    stop: stop,
    drawIdle: drawIdle,
  };
})();
