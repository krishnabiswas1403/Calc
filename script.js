const state = {
  expression: '',
  result: ''
};

const elements = {
  displayInput: document.getElementById('displayInput'),
  displayResult: document.getElementById('displayResult'),
  buttons: document.querySelectorAll('.button')
};

const operators = ['+', '-', '*', '/', '%'];

function initializeCalculator() {
  elements.buttons.forEach(button => {
    button.addEventListener('click', () => handleButton(button));
  });

  window.addEventListener('keydown', handleKeyboard);
  refreshDisplay();
}

function handleButton(button) {
  const action = button.dataset.action;
  const value = button.dataset.value;

  if (action === 'clear') {
    clearCalculator();
    return;
  }

  if (action === 'delete') {
    deleteLastEntry();
    return;
  }

  if (action === 'equals') {
    finalizeCalculation();
    return;
  }

  if (value) {
    appendInput(value);
  }
}

function handleKeyboard(event) {
  if (event.defaultPrevented) return;

  const key = event.key;
  if (/^[0-9]$/.test(key)) {
    appendInput(key);
    return;
  }

  if (key === '.') {
    appendInput('.');
    return;
  }

  if (key === 'Enter' || key === '=') {
    event.preventDefault();
    finalizeCalculation();
    return;
  }

  if (key === 'Backspace') {
    deleteLastEntry();
    return;
  }

  if (key === 'Escape') {
    clearCalculator();
    return;
  }

  const keyMap = {
    '/': '/',
    '*': '*',
    '-': '-',
    '+': '+',
    '%': '%'
  };

  if (keyMap[key]) {
    appendInput(keyMap[key]);
  }
}

function appendInput(value) {
  if (state.result === 'Error') {
    state.expression = '';
    state.result = '';
  }

  if (operators.includes(value)) {
    appendOperator(value);
    return;
  }

  if (value === '.') {
    appendDecimal();
    return;
  }

  appendNumber(value);
}

function appendNumber(digit) {
  state.expression += digit;
  updateResult();
  refreshDisplay();
}

function appendOperator(operator) {
  if (state.expression === '' && operator !== '-') {
    return;
  }

  const lastChar = state.expression.slice(-1);
  if (operators.includes(lastChar)) {
    state.expression = state.expression.slice(0, -1) + operator;
  } else {
    state.expression += operator;
  }

  updateResult();
  refreshDisplay();
}

function appendDecimal() {
  const parts = state.expression.split(/([+\-*/%])/).filter(Boolean);
  const current = parts[parts.length - 1] || '';

  if (current.includes('.')) return;
  if (operators.includes(current) || current === '') {
    state.expression += '0.';
    refreshDisplay();
    return;
  }

  state.expression += '.';
  refreshDisplay();
}

function deleteLastEntry() {
  state.expression = state.expression.slice(0, -1);
  updateResult();
  refreshDisplay();
}

function clearCalculator() {
  state.expression = '';
  state.result = '';
  refreshDisplay();
}

function finalizeCalculation() {
  const sanitized = sanitizeExpression(state.expression);
  if (!sanitized) {
    state.result = 'Error';
    refreshDisplay();
    return;
  }

  const value = computeValue(sanitized);
  if (value === null || Number.isNaN(value) || !Number.isFinite(value)) {
    state.result = 'Error';
    state.expression = '';
  } else {
    state.result = formatNumber(value);
    state.expression = state.result;
  }

  refreshDisplay();
}

function updateResult() {
  const sanitized = sanitizeExpression(state.expression, { allowTrailingOperator: true });
  if (!sanitized) {
    state.result = '';
    return;
  }

  const value = computeValue(sanitized);
  state.result = value === null || Number.isNaN(value) || !Number.isFinite(value) ? '' : formatNumber(value);
}

function sanitizeExpression(expression, options = {}) {
  if (!expression) return '';

  let sanitized = expression.replace(/×/g, '*').replace(/÷/g, '/');
  sanitized = sanitized.replace(/[^0-9.+\-*/%]/g, '');

  if (!options.allowTrailingOperator && operators.includes(sanitized.slice(-1))) {
    return '';
  }

  while (operators.includes(sanitized.slice(-1))) {
    sanitized = sanitized.slice(0, -1);
  }

  if (sanitized === '') return '';
  return sanitized;
}

function computeValue(expression) {
  const tokens = tokenizeExpression(expression);
  if (!tokens || tokens.length === 0) return null;

  const outputQueue = [];
  const operatorStack = [];
  const precedence = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2 };

  for (const token of tokens) {
    if (isNumberToken(token)) {
      outputQueue.push(token);
      continue;
    }

    while (
      operatorStack.length > 0 &&
      precedence[operatorStack.at(-1)] >= precedence[token]
    ) {
      outputQueue.push(operatorStack.pop());
    }
    operatorStack.push(token);
  }

  while (operatorStack.length > 0) {
    outputQueue.push(operatorStack.pop());
  }

  const evaluationStack = [];
  for (const token of outputQueue) {
    if (isNumberToken(token)) {
      evaluationStack.push(parseFloat(token));
      continue;
    }

    const right = evaluationStack.pop();
    const left = evaluationStack.pop();
    if (left === undefined || right === undefined) return null;

    switch (token) {
      case '+':
        evaluationStack.push(left + right);
        break;
      case '-':
        evaluationStack.push(left - right);
        break;
      case '*':
        evaluationStack.push(left * right);
        break;
      case '/':
        if (right === 0) return null;
        evaluationStack.push(left / right);
        break;
      case '%':
        evaluationStack.push(left % right);
        break;
      default:
        return null;
    }
  }

  const result = evaluationStack.pop();
  return typeof result === 'number' ? result : null;
}

function tokenizeExpression(expression) {
  const regex = /\d*\.?\d+|[+\-*/%]/g;
  const tokens = expression.match(regex);
  if (!tokens) return null;

  const normalized = [];
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    const previous = normalized.at(-1);

    if (
      token === '-' &&
      (i === 0 || operators.includes(previous)) &&
      tokens[i + 1] &&
      /^\d*\.?\d+$/.test(tokens[i + 1])
    ) {
      normalized.push(`-${tokens[i + 1]}`);
      i += 1;
      continue;
    }

    normalized.push(token);
  }

  return normalized;
}

function isNumberToken(token) {
  return /^\d*\.?\d+$/.test(token);
}

function formatNumber(value) {
  const rounded = Math.round((value + Number.EPSILON) * 1e12) / 1e12;
  return rounded.toString();
}

function refreshDisplay() {
  elements.displayInput.textContent = state.expression || '0';
  elements.displayResult.textContent = state.result || '0';
  adjustInputFontSize();
}

function adjustInputFontSize() {
  const length = state.expression.length;
  if (length > 14) {
    elements.displayInput.style.fontSize = '1.75rem';
  } else if (length > 10) {
    elements.displayInput.style.fontSize = '2.25rem';
  } else {
    elements.displayInput.style.fontSize = '';
  }
}

function toggleTheme() {
  state.theme = state.theme === 'light' ? 'dark' : 'light';
  applyTheme();
  saveThemePreference();
}

function applyTheme() {
  document.body.classList.toggle('dark', state.theme === 'dark');
  const icon = state.theme === 'dark' ? '☀️' : '🌙';
  elements.themeToggle.querySelector('.theme-icon').textContent = icon;
}

initializeCalculator();
