/* 일지 원본의 줄 ID를 사용하므로 같은 이월을 두 기기에서 실행해도 병합 키가 같다. */
function installJournalCapture(host, state, api) {
 const day = api.day;
 const suffix = ' · 보류 → ' + day;
 const marks = new Set(['todo', 'star', 'urg']);
 const linked = line => / → (T-\d{4,})$/.exec(line.t)?.[1];
 const titleKey = line => linked(line) || line.t.trim().normalize('NFC').toLowerCase();
 const uid = (line, index) => line.uid || 'old-' + index;
 const today = () => state.jr[day] || [];
 let dialog;

 function candidates() {
  const [month, date] = day.split('/').map(Number);
  const cursor = new Date(Date.UTC(new Date().getFullYear(), month - 1, date));
  const seen = new Set(today().filter(l => linked(l) || (l.m && l.m !== 'done')).map(titleKey));
  const existingIds = new Set(today().map(line => line.uid));
  const items = [];
  for (let back = 1; back <= 14; back++) {
   cursor.setUTCDate(cursor.getUTCDate() - 1);
   const md = (cursor.getUTCMonth() + 1) + '/' + cursor.getUTCDate();
   for (const source of [md, cursor.getUTCFullYear() + '-' + md]) {
    for (const [index, line] of (state.jr[source] || []).entries()) {
     if (!marks.has(line.m) || !line.t.trim() || line.img || line.tb || / · 보류 → \d+\/\d+$/.test(line.t)) continue;
     const key = titleKey(line);
     const id = uid(line, index), copyId = 'carry:' + source + ':' + id;
     if (seen.has(key) || existingIds.has(copyId)) continue;
     const task = linked(line) && state.todos.find(t => t.id === linked(line));
     if (linked(line) && (!task || task.done || task.day === day)) continue;
     seen.add(key);
     items.push({source, id, copyId, index, next:state.jr[source][index + 1]?.uid, line, task});
     if (items.length === 50) return items;
    }
   }
  }
  return items;
 }

 function carry(selected) {
  let count = 0;
  for (const item of candidates()) {
   if (!selected.some(p => p.id === item.id && p.source === item.source && p.snapshot === JSON.stringify(item.line))) continue;
   const {source, line, task, id, copyId} = item;
   const lines = state.jr[source], index = lines.indexOf(line);
   const copy = {...MI_NOTE.legacy(line, index), uid: copyId};
   delete copy.carry;
   // 열 경계와 하위 줄 접힘은 원래 문서의 배치다.
   delete copy.col;
   delete copy.fold;
   const receipt = {source, id, index:item.index, next:item.next, before: {...MI_NOTE.legacy(line, index), uid: id}};
   if (task) {
    receipt.taskDay = task.day;
    task.day = day;
    lines.splice(index, 1);
   } else {
    delete receipt.before.carry;
    line.uid = id;
    line.t += suffix;
    if (line.rich) line.rich += suffix;
   }
   copy.carry = receipt;
   (state.jr[day] ||= []).push(copy);
   count++;
  }
  return count;
 }

 function undo(copies) {
  let count = 0;
  for (const copy of copies.slice().reverse()) {
   const {carry: r, ...current} = copy;
   if (!r || !today().includes(copy)) continue;
   const original = r.before;
   const expected = {...original, uid: copy.uid};
   delete expected.carry;
   delete expected.col;
   delete expected.fold;
   if (Object.keys({...expected, ...current}).some(k => JSON.stringify(expected[k]) !== JSON.stringify(current[k]))) continue;
   const lines = state.jr[r.source] || [];
   const index = lines.findIndex((l, i) => uid(l, i) === r.id);
   if (linked(copy)) {
    const task = state.todos.find(t => t.id === linked(copy));
    if (index >= 0 || !task || task.day !== day || task.done) continue;
    const next = r.next && lines.findIndex(l => l.uid === r.next);
    lines.splice(Number.isInteger(next) && next >= 0 ? next : Math.min(r.index, lines.length), 0, original);
    state.jr[r.source] = lines;
    task.day = r.taskDay;
   } else {
    const line = lines[index];
    if (!line || !line.t.endsWith(suffix) || (line.rich && !line.rich.endsWith(suffix))) continue;
    line.t = line.t.slice(0, -suffix.length);
    if (line.rich?.endsWith(suffix)) line.rich = line.rich.slice(0, -suffix.length);
   }
   today().splice(today().indexOf(copy), 1);
   count++;
  }
  return count;
 }

 function open(title) {
  if (dialog?.open) return;
  if (!api.ready()) { api.toast('개인 일지를 불러온 뒤 다시 열어 주세요'); return; }
  dialog = document.createElement('dialog');
  dialog.setAttribute('aria-label', title);
  dialog.style.cssText = 'width:min(400px,90%);max-height:75%;padding:12px;background:var(--surface);color:var(--text);border:1px solid var(--line);border-radius:8px';
  host.append(dialog);
  dialog.addEventListener('keydown', e => e.stopPropagation());
  dialog.addEventListener('close', e => e.target.remove(), {once:true});
  dialog.innerHTML = '<form><strong>' + title + '</strong><div class="capture-content" style="margin:8px 0"></div><div class="row-f"><button type="submit" class="btn pri sm">저장</button><button type="button" class="btn sm">닫기</button></div><div role="status" class="t3"></div></form>';
  dialog.querySelector('[type=button]').onclick = () => dialog.close();
  return dialog.querySelector('form');
 }

 function selectLines(revert) {
  const form = open(revert ? '이월 되돌리기' : '전일 미완료 이월');
  if (!form) return;
  const choices = revert ? today().filter(l => l.carry).map(line => ({line, source:line.carry.source})) : candidates();
  const content = form.querySelector('.capture-content');
  const picks = choices.map(item => {
   const label = document.createElement('label'), box = document.createElement('input');
   box.type = 'checkbox';
   box.checked = true;
   label.style.display = 'block';
   label.append(box, ' ' + item.source + ' · ' + item.line.t);
   content.append(label);
   return {...item, box, snapshot:JSON.stringify(item.line)};
  });
  if (!choices.length) content.textContent = revert ? '되돌릴 이월 줄이 없어요' : '가져올 미완료 줄이 없어요';
  const submit = form.querySelector('[type=submit]');
  submit.textContent = revert ? '선택한 이월 되돌리기' : '선택한 줄 가져오기';
  form.onchange = () => {submit.disabled = !picks.some(p => p.box.checked);};
  form.onchange();
  form.onsubmit = e => {
   e.preventDefault();
   const selected = picks.filter(p => p.box.checked);
   const count = revert ? undo(selected.map(p => p.line)) : carry(selected);
   if (count) api.save(new Set([day, ...selected.map(p => p.source)]));
   dialog.close();
   api.refresh();
   api.toast(MI_STORE.s.draftError || (count + '줄 ' + (revert ? '되돌렸어요' : '가져왔어요') +
    (count < selected.length ? ' · 바뀐 줄은 건너뛰었어요' : '')));
  };
  dialog.showModal();
 }

 function memo() {
  const form = open('빠른 메모');
  if (!form) return;
  const captured = new Date();
  const time = new Intl.DateTimeFormat('en-GB', {timeZone:'Asia/Seoul', hour:'2-digit', minute:'2-digit'}).format(captured);
  const memoDay = api.plain ? new Intl.DateTimeFormat('en-US', {timeZone:'Asia/Seoul', month:'numeric', day:'numeric'}).format(captured) : day;
  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = '오늘 일지에 남길 한 줄';
  input.setAttribute('aria-label', input.placeholder);
  input.style.width = '100%';
  form.querySelector('.capture-content').append(input);
  const status = form.querySelector('[role=status]');
  let composing = false, pending;
  input.addEventListener('compositionstart', () => {composing = true;});
  input.addEventListener('compositionend', () => {composing = false;});
  input.onkeydown = e => {if (e.key === 'Enter' && (e.isComposing || composing || e.keyCode === 229)) e.preventDefault();};
  form.onsubmit = e => {
   e.preventDefault();
   const text = input.value.trim();
   if (composing || !text) return;
   if (!pending) {
    pending = {uid:MI_NOTE.id(), d:0, b:0, m:'', t:time + ' · ' + text};
    (state.jr[memoDay] ||= []).push(pending);
   }
   api.save();
   if (MI_STORE.s.draftError) {input.readOnly = true; status.textContent = MI_STORE.s.draftError; return;}
   dialog.close();
   api.refresh();
   api.toast('오늘 일지에 메모를 저장했어요');
  };
  dialog.showModal();
  input.focus();
 }

 host.addEventListener('click', e => {
  const action = e.target.closest('[data-jcapture]')?.dataset.jcapture;
  if (action === 'memo') memo();
  if (action === 'carry' || action === 'undo') selectLines(action === 'undo');
 });
 return {
  toolbar: key => '<div class="row-f">'+(key !== day ? '' : '<button class="btn ghost sm" data-jcapture="carry">전일 미완료 이월</button><button class="btn ghost sm" data-jcapture="undo">이월 되돌리기</button><button class="btn ghost sm" data-jcapture="memo" title="Alt+Shift+P">빠른 메모</button>')+MI_WRITING.tpl('day')+MI_WRITING.tpl('lot')+'</div>',
  key(e) {
   if (!e.ctrlKey && !e.metaKey && e.altKey && e.shiftKey && e.code === 'KeyP') {
    e.preventDefault();
    if (!e.repeat) memo();
    return true;
   }
   return false;
  },
  active: () => !!dialog?.open
 };
}
