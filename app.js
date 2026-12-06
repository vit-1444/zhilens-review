const byId = id => document.getElementById(id);
const select = byId('example');
const reportSection = byId('report');
let examples = [];
let current;
let history = [];

function add(parent, tag, value) {
  const element = document.createElement(tag);
  element.textContent = value;
  parent.append(element);
  return element;
}

function list(id, items) {
  const parent = byId(id);
  parent.replaceChildren();
  for (const item of items) add(parent, 'li', item);
}

function sourceText(view) {
  return view.sources.map(n => '回答 ' + n).join('、');
}

function changeSample() {
  list('answers', examples[Number(select.value)].answers);
  reportSection.hidden = true;
  byId('copy-status').textContent = '';
}

select.addEventListener('change', changeSample);
byId('run').addEventListener('click', () => {
  current = examples[Number(select.value)];
  history = [];
  const {report, followups} = current;
  byId('report-title').textContent = current.title;
  byId('summary').textContent = report.summary;
  const rows = byId('views');
  rows.replaceChildren();
  for (const view of report.views) {
    const row = rows.insertRow();
    for (const value of [view.label, view.position, view.argument, sourceText(view)]) {
      row.insertCell().textContent = value;
    }
  }
  list('consensus', report.consensus);
  list('disagreements', report.disagreements);
  byId('history').replaceChildren();
  byId('copy-status').textContent = '';
  const prompts = byId('prompts');
  prompts.replaceChildren();
  for (const followup of followups) {
    const button = add(prompts, 'button', followup.question);
    button.className = 'secondary';
    button.addEventListener('click', () => {
      history.push(followup);
      const item = add(byId('history'), 'article', '');
      item.className = 'followup';
      add(item, 'strong', followup.question);
      add(item, 'p', followup.answer);
    });
  }
  reportSection.hidden = false;
  byId('report-title').focus();
});

function markdown() {
  const {report, title, answers} = current;
  const escapeCell = value => value.replaceAll('|', '\\|').replace(/\s+/g, ' ');
  const rows = report.views.map(view =>
    '| ' + [view.label, view.position, view.argument, sourceText(view)].map(escapeCell).join(' | ') + ' |');
  return [
    '# 知览分析报告 · ' + title, '', '> 预设演示 · ' + answers.length + ' 条模拟回答', '',
    '## 核心摘要', '', report.summary, '', '## 观点对比', '',
    '| 观点类别 | 主要立场 | 核心论据 | 来自 |', '| --- | --- | --- | --- |', ...rows, '',
    '## 共识', '', ...report.consensus.map(item => '- ' + item), '',
    '## 分歧', '', ...report.disagreements.map(item => '- ' + item), '',
    ...(history.length ? ['## 追问记录', '', ...history.flatMap(item => ['### ' + item.question, '', item.answer, ''])] : []),
  ].join('\n');
}

byId('download').addEventListener('click', () => {
  const url = URL.createObjectURL(new Blob([markdown()], {type: 'text/markdown;charset=utf-8'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'ZhiLens-report.md';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
byId('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(markdown());
    byId('copy-status').textContent = '已复制。';
  } catch {
    byId('copy-status').textContent = '浏览器未允许复制，请使用下载。';
  }
});

try {
  const response = await fetch('./examples.json');
  if (!response.ok) throw new Error('Cannot load examples');
  examples = await response.json();
  if (!Array.isArray(examples) || !examples.length) throw new Error('Empty examples');
  for (const [index, example] of examples.entries()) {
    add(select, 'option', example.title).value = String(index);
  }
  changeSample();
  select.disabled = false;
  byId('run').disabled = false;
} catch {
  byId('load-status').textContent = '暂时无法读取示例，请刷新页面重试。';
}

