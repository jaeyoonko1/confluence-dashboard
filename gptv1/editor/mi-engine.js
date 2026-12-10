/* MI_Planner @ 85ee466851ba0e6355b2dce8e0b5d54f2efc500e
MIT License

Copyright (c) 2026 jaeyoonko1

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
var GPTNoteEngine = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key3 of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key3) && key3 !== except)
          __defProp(to, key3, { get: () => from[key3], enumerable: !(desc = __getOwnPropDesc(from, key3)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // web/js/entry.js
  var entry_exports = {};
  __export(entry_exports, {
    mdToHtml: () => mdToHtml,
    mountEditor: () => mountEditor,
    mountNoteColumns: () => mountNoteColumns
  });

  // web/js/editor-datetime.js
  var seoulClock = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  });
  function dateTimeAction(event, enabled) {
    if (!enabled || event.defaultPrevented || !event.ctrlKey || event.metaKey || event.altKey || event.isComposing || event.keyCode === 229 || event.getModifierState?.("AltGraph")) return null;
    if (event.code !== "Semicolon" && event.key !== (event.shiftKey ? ":" : ";")) return null;
    return event.shiftKey ? "time" : "date";
  }
  function dateTimeText(action, now = /* @__PURE__ */ new Date()) {
    const parts = Object.fromEntries(seoulClock.formatToParts(now).map(({ type, value }) => [type, value]));
    return action === "time" ? `${parts.hour}:${parts.minute}` : `${parts.year}-${parts.month}-${parts.day}`;
  }

  // web/js/lineeditor-core.js
  var STEP = 2;
  var MARK_ORDER = ["", " ", "x", "*", "!"];
  function keyAction(e, on) {
    const ctrl = e.ctrlKey || e.metaKey;
    const code = e.code || "";
    const key3 = (e.key || "").toLowerCase();
    if (e.key === "Tab" && !ctrl && !e.altKey) return e.shiftKey ? "outdent" : "indent";
    if (e.key === "Enter" && !ctrl && !e.altKey && !e.shiftKey) return "enter";
    if (e.key === "Backspace" && !ctrl && !e.altKey && !e.shiftKey) return "backspace";
    if (!on) return null;
    if (ctrl && !e.altKey && !e.shiftKey && (key3 === "." || code === "Period")) return "bullet";
    if (!e.shiftKey && (ctrl || e.altKey) && (code === "Digit1" || key3 === "1")) return "cycle";
    if (ctrl && !e.altKey && !e.shiftKey && e.key === "Enter") return "done";
    if (ctrl && e.altKey && !e.shiftKey && key3 === "s" || e.altKey && e.shiftKey && !ctrl && key3 === "s") return "star";
    if (ctrl && e.altKey && !e.shiftKey && key3 === "h" || e.altKey && e.shiftKey && !ctrl && key3 === "h") return "highlight";
    if (e.altKey && !ctrl && !e.shiftKey && e.key === "ArrowUp") return "up";
    if (e.altKey && !ctrl && !e.shiftKey && e.key === "ArrowDown") return "down";
    return null;
  }

  // web/js/note-table-model.js
  var DELIMITER = /^:?-+:?$/;
  function splitRow(line) {
    const cells = [""];
    let backslashes = 0;
    let pipes = 0;
    let trailing = false;
    for (const char of line) {
      if (char === "|" && backslashes % 2 === 0) {
        cells.push("");
        pipes++;
        trailing = true;
      } else {
        cells[cells.length - 1] += char;
        if (char.trim()) trailing = false;
      }
      backslashes = char === "\\" ? backslashes + 1 : 0;
    }
    if (line.trimStart().startsWith("|")) cells.shift();
    if (trailing) cells.pop();
    return { cells: cells.map((cell) => cell.trim()), pipes };
  }
  function tableWidth(header, delimiter) {
    if (!delimiter || /^(?: {4}|\t)/.test(header) || /^(?: {4}|\t)/.test(delimiter)) return 0;
    const first = splitRow(header);
    const second = splitRow(delimiter);
    return first.pipes && second.cells.length === first.cells.length && second.cells.every((cell) => DELIMITER.test(cell)) ? first.cells.length : 0;
  }
  var hasTablePipe = (line) => splitRow(line).pipes > 0;
  function parseNoteTable(source) {
    const lines = source.split(/(\r\n|\r|\n)/);
    const width = tableWidth(lines[0], lines[2]);
    if (!width) return null;
    const row = (raw) => ({ raw, cells: splitRow(raw).cells });
    const rows = [row(lines[0])];
    for (let index = 4; index < lines.length; index += 2) rows.push(row(lines[index]));
    return {
      rows,
      width,
      delimiter: lines[2],
      alignments: splitRow(lines[2]).cells,
      breaks: lines.filter((_, index) => index % 2 === 1)
    };
  }
  var serializeRow = (cells) => "| " + cells.join(" | ") + " |";
  function writeNoteTable(table) {
    const lines = table.rows.map((row) => row.raw ?? serializeRow(row.cells));
    lines.splice(1, 0, table.delimiter ?? serializeRow(table.alignments));
    const fallback = table.breaks[0] || "\n";
    return lines.map((line, index) => index ? (table.breaks[index - 1] || fallback) + line : line).join("");
  }
  var cellText = (value) => (value || "").replace(/(\\+)\|/g, (whole, slashes) => slashes.length % 2 ? "\\".repeat((slashes.length - 1) / 2) + "|" : whole).replace(/<br\s*\/?>|&#9;|&#32;|&amp;|&lt;/gi, (token) => {
    if (token.startsWith("<")) return "\n";
    return { "&#9;": "	", "&#32;": " ", "&amp;": "&", "&lt;": "<" }[token.toLowerCase()];
  });
  var KEEP_TAG = /<(?!(?:\/(?:u|mark|span)|u|mark(?: style="background:#[0-9a-fA-F]{6}")?|span style="color:#[0-9a-fA-F]{6}")>)/g;
  function cellSource(text) {
    return text.replace(/&/g, "&amp;").replace(KEEP_TAG, "&lt;").replace(/(\\*)\|/g, (_, slashes) => "\\".repeat(slashes.length * 2 + 1) + "|").replace(/\r\n|\r|\n/g, "<br>").replace(/\t/g, "&#9;").replace(/^ +| +$/g, (spaces) => "&#32;".repeat(spaces.length));
  }
  function setTableCell(table, rowIndex, column, text) {
    const row = table.rows[rowIndex];
    if (cellText(row.cells[column]) === text) return false;
    while (row.cells.length < table.width) row.cells.push("");
    row.cells[column] = cellSource(text);
    row.raw = null;
    return true;
  }
  function setTableCellSource(table, rowIndex, column, source) {
    const row = table.rows[rowIndex];
    if ((row.cells[column] ?? "") === source) return false;
    while (row.cells.length < table.width) row.cells.push("");
    row.cells[column] = source;
    row.raw = null;
    return true;
  }
  function growTable(table, rowIndex, column, rows, cols) {
    let changed = false;
    const needed = column + cols;
    if (needed > table.width) {
      changed = true;
      table.width = needed;
      table.delimiter = null;
      while (table.alignments.length < needed) table.alignments.push("---");
      for (const [index, row] of table.rows.entries()) {
        while (row.cells.length < needed) row.cells.push(index ? "" : "열 " + (row.cells.length + 1));
        row.raw = null;
      }
    }
    while (table.rows.length < rowIndex + rows) {
      table.rows.push({ raw: null, cells: Array(table.width).fill("") });
      changed = true;
    }
    return changed;
  }
  var blankRow = (width) => ({ raw: null, cells: Array(width).fill("") });
  var padCells = (cells, width) => Array.from({ length: width }, (_, index) => cells[index] ?? "");
  var clamp = (value, low, high) => Math.min(Math.max(value, low), high);
  var TABLE_CONFIRM_CELLS = 3;
  var PLACEHOLDER_HEADER = /^열 \d+$/;
  function tableFilledCells(table) {
    let count = 0;
    table.rows.forEach((row, index) => {
      for (const cell of row.cells) {
        const text = cellText(cell).trim();
        if (text && !(index === 0 && PLACEHOLDER_HEADER.test(text))) count++;
      }
    });
    return count;
  }
  function insertTableRows(table, index, count = 1) {
    const at2 = clamp(index, 1, table.rows.length);
    table.rows.splice(at2, 0, ...Array.from({ length: count }, () => blankRow(table.width)));
    return at2;
  }
  function deleteTableRows(table, from, to = from) {
    const first = clamp(Math.min(from, to), 0, table.rows.length - 1);
    const last = clamp(Math.max(from, to), 0, table.rows.length - 1);
    const keep = table.rows.filter((_, index) => index < first || index > last);
    if (!keep.length) return { empty: true };
    if (first === 0) keep[0] = { raw: null, cells: padCells(keep[0].cells, table.width) };
    table.rows = keep;
    return { empty: false, removed: last - first + 1 };
  }
  function insertTableColumns(table, index, count = 1) {
    const at2 = clamp(index, 0, table.width);
    for (const [rowIndex, row] of table.rows.entries()) {
      const cells = padCells(row.cells, table.width);
      cells.splice(at2, 0, ...Array.from({ length: count }, (_, k) => rowIndex ? "" : "열 " + (table.width + k + 1)));
      row.cells = cells;
      row.raw = null;
    }
    table.alignments.splice(at2, 0, ...Array(count).fill("---"));
    table.width += count;
    table.delimiter = null;
    return at2;
  }
  function deleteTableColumns(table, from, to = from) {
    const first = clamp(Math.min(from, to), 0, table.width - 1);
    const last = clamp(Math.max(from, to), 0, table.width - 1);
    const count = last - first + 1;
    if (count >= table.width) return { empty: true };
    for (const row of table.rows) {
      const cells = padCells(row.cells, table.width);
      cells.splice(first, count);
      row.cells = cells;
      row.raw = null;
    }
    table.alignments.splice(first, count);
    table.width -= count;
    table.delimiter = null;
    return { empty: false, removed: count };
  }
  var tableHeaderBlank = (table) => table.rows[0].cells.every((cell) => !cell.trim());
  function toggleTableHeader(table) {
    if (!tableHeaderBlank(table)) {
      const old = table.rows[0];
      table.rows.splice(0, 1, blankRow(table.width), { raw: null, cells: padCells(old.cells, table.width) });
      return "off";
    }
    if (table.rows.length < 2) return null;
    const next = table.rows[1];
    table.rows.splice(0, 2, { raw: null, cells: padCells(next.cells, table.width) });
    return "on";
  }
  var collator = new Intl.Collator("ko", { numeric: true, sensitivity: "base" });
  var NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  function tableSortValue(text, textOnly = false) {
    const number = !textOnly && NUMBER.test(text) ? Number(text) : NaN;
    return { text, number: Number.isFinite(number) ? number : null };
  }
  function compareTableValues(first, second, direction) {
    if (!first.text || !second.text) return Number(!first.text) - Number(!second.text);
    const firstIsNumber = first.number !== null;
    const secondIsNumber = second.number !== null;
    if (firstIsNumber && secondIsNumber) return (first.number - second.number) * direction;
    if (firstIsNumber !== secondIsNumber) return (Number(secondIsNumber) - Number(firstIsNumber)) * direction;
    return collator.compare(first.text, second.text) * direction;
  }
  function sortTableRows(table, column, direction, read = cellText) {
    const previous = table.rows.slice(1);
    const ordered = previous.map((row) => ({ row, key: tableSortValue(read(row.cells[column])) })).sort((a, b) => compareTableValues(a.key, b.key, direction)).map(({ row }) => row);
    if (ordered.every((row, index) => row === previous[index])) return false;
    table.rows.splice(1, previous.length, ...ordered);
    return true;
  }
  function quotedFieldEnd(text, start) {
    let end = text.indexOf('"', start + 1);
    while (end !== -1 && text[end + 1] === '"') {
      end = text.indexOf('"', end + 2);
    }
    return end !== -1 && (end + 1 === text.length || /[\t\r\n]/.test(text[end + 1])) ? end : -1;
  }
  function parseClipboardTable(text, maxCells = Infinity) {
    const grid = [[]];
    let cellCount = 0;
    let value = "";
    for (let index = 0; index < text.length; index++) {
      const char = text[index];
      if (char === '"' && !value) {
        const end = quotedFieldEnd(text, index);
        if (end !== -1) {
          value = text.slice(index + 1, end).replaceAll('""', '"');
          index = end;
          continue;
        }
      }
      if (/[\t\r\n]/.test(char)) {
        if (++cellCount > maxCells) return null;
        grid.at(-1).push(value);
        value = "";
        if (char !== "	") {
          if (char === "\r" && text[index + 1] === "\n") index++;
          if (index === text.length - 1) return grid;
          grid.push([]);
        }
      } else {
        value += char;
      }
    }
    if (cellCount >= maxCells) return null;
    grid.at(-1).push(value);
    return grid;
  }
  function clipboardTableText(rows) {
    return rows.map((row, index) => {
      if (rows.length > 1 && index === rows.length - 1 && row.length === 1 && row[0] === "") return '""';
      return row.map((value) => /["\r\n\t]/.test(value) ? '"' + value.replace(/"/g, '""') + '"' : value).join("	");
    }).join("\r\n");
  }

  // web/js/memocore.js
  var SMALL_PX = 240;
  var MIN_W = 60;
  var MAX_W = 2400;
  var IMG_ATTR_RE = "(?:\\{(?:width=\\d{2,4}|size=(?:small|orig))\\})?";
  function parseImgAttr(s) {
    const m = /^\{(?:width=(\d{2,4})|size=(small|orig))\}$/.exec(s || "");
    if (!m) return null;
    if (m[2]) return m[2];
    return String(clampWidth(+m[1]));
  }
  function imgSuffix(w) {
    if (w === "small" || w === "orig") return `{size=${w}}`;
    if (/^\d{2,4}$/.test(w || "")) return `{width=${clampWidth(+w)}}`;
    return "";
  }
  function clampWidth(n) {
    return Math.max(MIN_W, Math.min(MAX_W, Math.round(Number(n) || 0)));
  }
  function imgCssWidth(w) {
    if (w === "small") return `${SMALL_PX}px`;
    if (/^\d{2,4}$/.test(w || "")) return `${clampWidth(+w)}px`;
    return "";
  }
  function foldPlan(blocks2, folded) {
    const seen = /* @__PURE__ */ new Map();
    const out = blocks2.map((b) => ({ key: null, hidden: false, count: 0, folded: false }));
    const keys = blocks2.map((b) => {
      if (!b.level) return null;
      const base = `h${b.level}|${String(b.text || "").trim().slice(0, 60)}`;
      const n = seen.get(base) || 0;
      seen.set(base, n + 1);
      return `${base}|${n}`;
    });
    for (let i = 0; i < blocks2.length; i++) {
      if (!blocks2[i].level) continue;
      let end = i + 1;
      while (end < blocks2.length && !(blocks2[end].level && blocks2[end].level <= blocks2[i].level)) end++;
      out[i].key = keys[i];
      out[i].count = end - i - 1;
      if (out[i].count && folded.has(keys[i])) {
        out[i].folded = true;
        for (let j = i + 1; j < end; j++) out[j].hidden = true;
      }
    }
    return out;
  }
  function ownerHeading(blocks2, index) {
    for (let i = Math.min(index, blocks2.length - 1); i >= 0; i--) if (blocks2[i].level) return i;
    return -1;
  }
  function pruneFolds(blocks2, folded) {
    const live = new Set(foldPlan(blocks2, /* @__PURE__ */ new Set()).map((p) => p.key).filter(Boolean));
    return new Set([...folded].filter((k) => live.has(k)));
  }

  // web/js/mdblocks.js
  var FENCE_RE = /^ {0,3}(`{3,}|~{3,})(.*)$/;
  var HR_RE = /^ {0,3}([-*_])(?: *\1){2,} *$/;
  var HEAD_RE = /^(#{1,3})[ \t]+(.*)$/;
  var DEEP_HEAD_RE = /^#{4,}(?:[ \t]|$)/;
  var TABLE_RE = /^\s*\|/;
  var QUOTE_RE = /^ {0,3}>/;
  var LIST_RE = /^([ \t]*)([-*+]|\d+[.)])(?:[ \t]+(.*))?$/;
  var expandTabs = (s) => s.replace(/\t/g, "  ");
  var isBlank = (l) => l.trim() === "";
  var listType = (marker) => /^\d/.test(marker) ? "ol" : "ul";
  function parseListLine(line) {
    const m = LIST_RE.exec(line.replace(/\s+$/, ""));
    if (!m) return null;
    const type = listType(m[2]);
    let text = m[3] ?? "";
    let mark2 = null;
    if (type === "ul") {
      const mm = /^\[([ xX*!])\](?:[ \t]+|$)([\s\S]*)$/.exec(text);
      if (mm) {
        mark2 = mm[1] === "X" ? "x" : mm[1];
        text = mm[2];
      }
    }
    return { ind: expandTabs(m[1]).length, type, mark: mark2, text };
  }
  function blockEnd(lines, i) {
    const line = lines[i];
    const trimmed = line.replace(/\s+$/, "");
    let m = FENCE_RE.exec(line);
    if (m) {
      const ch = m[1][0];
      const need = m[1].length;
      const close = new RegExp(`^ {0,3}\\${ch}{${need},}\\s*$`);
      let j = i + 1;
      while (j < lines.length && !close.test(lines[j])) j++;
      return { end: Math.min(j, lines.length - 1), kind: "code" };
    }
    if (line.trimStart().startsWith("<!--")) {
      let j = i;
      while (j < lines.length && !lines[j].includes("-->")) j++;
      return { end: Math.min(j, lines.length - 1), kind: "comment" };
    }
    const startsOtherBlock = (value) => FENCE_RE.test(value) || QUOTE_RE.test(value) || HEAD_RE.test(value) || DEEP_HEAD_RE.test(value) || LIST_RE.test(value) || value.trimStart().startsWith("<!--");
    const tableHeader = !startsOtherBlock(line) && tableWidth(line, lines[i + 1]);
    if (tableHeader || TABLE_RE.test(line)) {
      let j = tableHeader ? i + 1 : i;
      while (j + 1 < lines.length && !startsOtherBlock(lines[j + 1])) {
        const next = lines[j + 1];
        if (!(tableHeader ? hasTablePipe(next) : TABLE_RE.test(next))) break;
        j++;
      }
      return { end: j, kind: "table" };
    }
    if (QUOTE_RE.test(line)) {
      let j = i;
      while (j + 1 < lines.length && QUOTE_RE.test(lines[j + 1])) j++;
      return { end: j, kind: "quote" };
    }
    if (HR_RE.test(line)) return { end: i, kind: "hr" };
    if (DEEP_HEAD_RE.test(line)) return { end: i, kind: "deep" };
    if (HEAD_RE.test(trimmed)) return { end: i, kind: "h" };
    const first = parseListLine(line);
    if (first) {
      let j = i;
      while (j + 1 < lines.length) {
        const nx = lines[j + 1];
        if (HR_RE.test(nx)) break;
        const p = parseListLine(nx);
        if (!p || p.ind <= first.ind && p.type !== first.type) break;
        j++;
      }
      return { end: j, kind: "list" };
    }
    return { end: i, kind: "p" };
  }
  function segment(md) {
    const parts = md.split(/(\r\n|\r|\n)/);
    const eol = parts[1] || "\n";
    const lines = [];
    const offs = [];
    let offset = 0;
    for (let i2 = 0; i2 < parts.length; i2 += 2) {
      lines.push(parts[i2]);
      offs.push(offset);
      offset += parts[i2].length + (parts[i2 + 1]?.length || 0);
    }
    const blocks2 = [];
    let i = 0;
    let pre = "";
    while (i < lines.length) {
      if (isBlank(lines[i])) {
        i++;
        continue;
      }
      const { end, kind } = blockEnd(lines, i);
      const a = offs[i];
      const b = offs[end] + lines[end].length;
      if (!blocks2.length) pre = md.slice(0, a);
      blocks2.push({ kind, src: md.slice(a, b), a, b });
      i = end + 1;
    }
    if (!blocks2.length) return { eol, pre: "", blocks: [], rest: md };
    blocks2.forEach((bl, k) => {
      bl.gap = md.slice(bl.b, k + 1 < blocks2.length ? blocks2[k + 1].a : md.length);
      delete bl.a;
      delete bl.b;
    });
    return { eol, pre, blocks: blocks2, rest: "" };
  }
  var joinBlocks = (seg) => seg.pre + seg.blocks.map((b) => b.src + b.gap).join("") + seg.rest;
  function listTree(src) {
    const root = { kids: [] };
    const stack = [{ ind: -1, node: root }];
    for (const line of src.split(/\r\n?|\n/)) {
      const p = parseListLine(line);
      if (!p) continue;
      while (stack.length > 1 && stack[stack.length - 1].ind >= p.ind) stack.pop();
      const node2 = { type: p.type, mark: p.mark, text: p.text, kids: [] };
      stack[stack.length - 1].node.kids.push(node2);
      stack.push({ ind: p.ind, node: node2 });
    }
    return root.kids;
  }

  // web/js/paste-excel.js
  var isExcelDimension = (value) => typeof value === "string" && value.length <= 256 && /^(?:\d+(?:\.\d+)?|\.\d+)(?:px|pt)?$/i.test(value);
  var isExcelTextLink = (value) => typeof value === "string" && value.length <= 8192 && /^(?:https?:|mailto:|onenote:|ftp:)[^\s<>"\\\u0000-\u001f\u007f]+$/i.test(value);
  var dimension = (value) => isExcelDimension(value) ? value : void 0;
  var color = /^(?:#[\da-f]{3}(?:[\da-f]{3})?|[a-z]+|rgba?\([\d., %/]+\))$/i;
  var fontFamily = /^(?:[\p{L}\p{M}\d _-]+|"[^"<>&\\]+"|'[^'<>&\\]+')(?:\s*,\s*(?:[\p{L}\p{M}\d _-]+|"[^"<>&\\]+"|'[^'<>&\\]+'))*$/u;
  var border = /^(?:none|(?:[\d.]+(?:px|pt)|0|thin|medium|thick)\s+(?:none|hidden|dotted|dashed|solid|double|groove|ridge|inset|outset)(?:\s+(?:#[\da-f]{3,6}|[a-z]+|rgba?\([\d., %/]+\)))?)$/i;
  var cellProperties = {
    "font-family": fontFamily,
    "font-size": /^(?:\d+(?:\.\d+)?|\.\d+)(?:px|pt)$/i,
    "font-weight": /^(?:normal|bold|[1-9]00)$/i,
    "font-style": /^(?:normal|italic|oblique)$/i,
    "text-decoration": /^(?:(?:none|underline|line-through|overline|double)\s*)+$/i,
    "text-decoration-line": /^(?:(?:none|underline|line-through|overline)\s*)+$/i,
    "text-decoration-style": /^(?:solid|double|dotted|dashed|wavy)$/i,
    "text-underline-style": /^(?:single|double)$/i,
    color,
    "background-color": color,
    border,
    "border-top": border,
    "border-right": border,
    "border-bottom": border,
    "border-left": border,
    "text-align": /^(?:general|start|end|left|right|center|justify)$/i,
    "vertical-align": /^(?:top|middle|center|bottom|baseline|justify)$/i,
    "white-space": /^(?:normal|nowrap|pre|pre-wrap|pre-line)$/i,
    "text-indent": /^-?(?:\d+(?:\.\d+)?|\.\d+)(?:px|pt|%)$/i,
    "padding-left": /^(?:\d+(?:\.\d+)?|\.\d+)(?:px|pt)$/i,
    "padding-right": /^(?:\d+(?:\.\d+)?|\.\d+)(?:px|pt)$/i,
    "writing-mode": /^(?:horizontal-tb|vertical-rl|vertical-lr|tb-rl|tb-lr|lr-tb)$/i,
    "mso-rotate": /^-?\d{1,3}$/,
    "mso-text-control": /^shrinktofit$/i,
    "layout-flow": /^vertical-ideographic$/i
  };
  var numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
  var isExcelNumber = (value) => typeof value === "string" && numeric.test(value) && Number.isFinite(Number(value));
  var isExcelStyle = (name, value) => Object.hasOwn(cellProperties, name) && typeof value === "string" && value.length <= 256 && cellProperties[name].test(value);
  var fillPatterns = /* @__PURE__ */ new Set([
    "gray-0625",
    "gray-125",
    "gray-25",
    "gray-50",
    "gray-75",
    "horz-stripe",
    "vert-stripe",
    "diag-stripe",
    "reverse-diag-stripe",
    "diag-cross",
    "thick-diag-cross",
    "thin-horz-stripe",
    "thin-vert-stripe",
    "thin-diag-stripe",
    "thin-reverse-diag-stripe",
    "thin-horz-cross",
    "thin-diag-cross"
  ]);
  var isExcelFillPattern = (pattern, foreground) => fillPatterns.has(pattern) && typeof foreground === "string" && foreground.length <= 256 && color.test(foreground);
  function excelFillPattern(declaration) {
    if (!declaration || declaration.length > 256) return void 0;
    const match = /^(.+?)\s+([a-z][\da-z-]*)$/i.exec(declaration);
    if (!match) return void 0;
    const [, foreground, name] = match;
    const pattern = name.toLowerCase();
    return isExcelFillPattern(pattern, foreground) ? { pattern, foreground } : void 0;
  }
  var textProperties = [
    "font-family",
    "font-size",
    "font-weight",
    "font-style",
    "color",
    "background-color",
    "text-decoration-style"
  ];
  var decorationTags = {
    u: "underline",
    ins: "underline",
    s: "line-through",
    strike: "line-through",
    del: "line-through"
  };
  function excelTextStyles({ tag, attrs }, css, inherited = {}) {
    const styles = { ...inherited };
    const candidates = {
      "font-family": tag === "font" ? attrs.face : void 0,
      color: tag === "font" ? attrs.color : void 0,
      "font-weight": tag === "b" || tag === "strong" ? "bold" : void 0,
      "font-style": tag === "i" || tag === "em" ? "italic" : void 0,
      ...css
    };
    for (const name of textProperties) {
      const value = candidates[name];
      if (isExcelStyle(name, value)) styles[name] = value;
    }
    const declared = css["text-decoration-line"] ?? css["text-decoration"];
    const decoration2 = declared?.length <= 128 && cellProperties["text-decoration-line"].test(declared) ? declared.toLowerCase().trim() : inherited["text-decoration-line"];
    const lines = new Set(decoration2 && decoration2 !== "none" ? decoration2.split(/\s+/) : []);
    if (declared && decoration2 === "none") delete styles["text-decoration-style"];
    const tagLine = Object.hasOwn(decorationTags, tag) ? decorationTags[tag] : void 0;
    if (tagLine) lines.add(tagLine);
    if (decoration2 || tagLine) styles["text-decoration-line"] = [...lines].join(" ") || "none";
    const underlineStyle = css["text-underline-style"] ?? "";
    if (lines.has("underline") && cellProperties["text-underline-style"].test(underlineStyle)) {
      styles["text-underline-style"] = underlineStyle.toLowerCase();
    } else if (!lines.has("underline")) {
      delete styles["text-underline-style"];
    }
    return styles;
  }
  function sameExcelTextStyles(left, right) {
    const names = Object.keys(left);
    return names.length === Object.keys(right).length && names.every((name) => left[name] === right[name]);
  }
  function excelCellMetadata(attrs, css, displayText, rowSpan, colSpan) {
    const styles = {};
    const cssAlignment = css["text-align"];
    const htmlAlignment = attrs.align?.trim().toLowerCase();
    const hasExcelAlignment = (!cssAlignment || /^general$/i.test(cssAlignment)) && /^(?:left|center|right|justify)$/.test(htmlAlignment ?? "");
    const candidates = {
      ...css,
      "text-align": hasExcelAlignment ? htmlAlignment : cssAlignment,
      "background-color": css["background-color"] ?? css.background ?? attrs.bgcolor,
      "vertical-align": css["vertical-align"] ?? attrs.valign
    };
    for (const name of Object.keys(cellProperties)) {
      const value2 = candidates[name];
      if (isExcelStyle(name, value2)) styles[name] = value2;
    }
    const rawNumber = attrs["x:num"];
    const rawText = attrs["x:str"];
    let value = null;
    if (rawText !== void 0) {
      value = { type: "text", raw: rawText || displayText };
    } else if (isExcelNumber(rawNumber)) {
      value = { type: "number", raw: rawNumber };
    }
    const fillPattern = excelFillPattern(css["mso-pattern"]);
    return {
      displayText,
      value,
      styles,
      rowSpan,
      colSpan,
      ...fillPattern ? { fillPattern } : {},
      numberFormat: css["mso-number-format"] ?? null,
      width: dimension(css.width ?? attrs.width),
      height: dimension(css.height ?? attrs.height)
    };
  }
  function excelNumberSeparators(css) {
    const decimal = css["mso-displayed-decimal-separator"];
    const thousands = css["mso-displayed-thousand-separator"];
    return {
      decimal: decimal && decimal.length <= 32 ? decimal : null,
      thousands: thousands && thousands.length <= 32 ? thousands : null
    };
  }
  function excelColumnLayout(table, columnCount, styleOf2, spanOf) {
    const columns = [];
    for (const child of table.children) {
      const definitions = child.tag === "colgroup" ? child.children.filter((node2) => node2.tag === "col") : [child];
      for (const column of definitions) {
        if (column.tag !== "col") continue;
        const css = styleOf2(column);
        const width = dimension(css.width ?? column.attrs.width) ?? null;
        const hidden = /^none$/i.test(css.display ?? "");
        for (let count = 0, span = spanOf(column.attrs.span); count < span && columns.length < columnCount; count++) {
          columns.push({ width, hidden });
        }
      }
      if (columns.length === columnCount) break;
    }
    return columns;
  }
  function excelRowHeights(rows, styleOf2) {
    return rows.map((row) => dimension(styleOf2(row).height ?? row.attrs.height) ?? null);
  }

  // web/js/excel-richtext-edit.js
  var graphemes = new Intl.Segmenter("ko", { granularity: "grapheme" });
  var fonts = ["font-family", "font-size", "font-weight", "font-style", "color"];
  var lineKeys = ["text-decoration", "text-decoration-line", "text-decoration-style", "text-underline-style"];
  var defaults = { "font-family": "맑은 고딕", "font-size": "11pt", "font-weight": "normal", "font-style": "normal" };
  function bounds(text, start, end) {
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end > text.length || start > end)
      throw new RangeError("문자 선택 범위를 확인해 주세요.");
    const parts = graphemes.segment(text);
    const left = parts.containing(start)?.index ?? start;
    if (start === end) return [left, left];
    const last = parts.containing(end - 1);
    return [left, last.index + last.segment.length];
  }
  function runsOf(cell) {
    const lines = cell.richText ?? cell.displayText.split("\n").map((text) => [{ text, styles: {} }]);
    const runs = lines.flatMap((line, i) => i ? [{ text: "\n", styles: {} }, ...line] : line);
    if (runs.map((run) => run.text).join("") !== cell.displayText)
      throw new Error("표시 값과 문자 서식 원문이 달라 편집할 수 없어요.");
    return runs;
  }
  function sliceRuns(runs, start, end) {
    let offset = 0;
    const result = [];
    for (const run of runs) {
      const a = Math.max(0, start - offset);
      const b = Math.min(run.text.length, end - offset);
      if (a < b) result.push({ ...run, text: run.text.slice(a, b) });
      offset += run.text.length;
      if (offset >= end) break;
    }
    return result;
  }
  function toLines(runs, merge = true) {
    const lines = [[]];
    for (const run of runs) {
      run.text.split("\n").forEach((text, index) => {
        if (index) lines.push([]);
        if (!text) return;
        const line = lines.at(-1);
        const prev = line.at(-1);
        if (merge && prev && Object.keys(prev).length === 2 && Object.keys(run).length === 2 && sameExcelTextStyles(prev.styles, run.styles)) prev.text += text;
        else line.push({ ...run, text });
      });
    }
    return lines;
  }
  function decoration(styles) {
    return (styles["text-decoration-line"] ?? styles["text-decoration"] ?? "").toLowerCase().split(/\s+/).filter((v) => ["underline", "line-through", "overline"].includes(v));
  }
  function hasMark(styles, name) {
    if (name === "bold") return /^(bold|[6-9]00)$/i.test(styles["font-weight"]);
    if (name === "italic") return /^(italic|oblique)$/i.test(styles["font-style"]);
    return decoration(styles).includes("underline") && (name !== "doubleUnderline" || [styles["text-underline-style"], styles["text-decoration-style"], ...(styles["text-decoration"] ?? "").split(/\s+/)].includes("double"));
  }
  function copyCharacterFormat(cell, start, end, inherited = {}) {
    [start, end] = bounds(cell.displayText, start, end);
    const run = sliceRuns(runsOf(cell), start, end).find((r) => r.text !== "\n");
    if (!run) return null;
    const effective = { ...defaults, ...inherited, ...cell.styles, ...run.styles };
    return Object.fromEntries([...fonts, ...lineKeys].filter((k) => effective[k] !== void 0).map((k) => [k, effective[k]]));
  }
  function formatCharacters(cell, start, end, command, value, inherited = {}) {
    [start, end] = bounds(cell.displayText, start, end);
    if (start === end) return cell;
    const runs = runsOf(cell);
    const selected = sliceRuns(runs, start, end);
    const visible = selected.filter((r) => r.text !== "\n");
    if (!visible.length) return cell;
    const effective = (run) => ({ ...defaults, ...inherited, ...cell.styles, ...run.styles });
    const marks = ["bold", "italic", "underline", "doubleUnderline"];
    const on = !visible.every((r) => hasMark(effective(r), command));
    function change(run) {
      if (command === "superscript" || command === "subscript") {
        const script = command === "superscript" ? "sup" : "sub";
        const active = visible.every((r) => r.script === script);
        const next = { ...run };
        if (active) delete next.script;
        else next.script = script;
        return next;
      }
      const styles = { ...run.styles };
      const base = effective(run);
      if (fonts.includes(command) && isExcelStyle(command, value)) styles[command] = value;
      else if (command === "grow" || command === "shrink") {
        const size = base["font-size"];
        const pt = parseFloat(size) * (/px$/i.test(size) ? 0.75 : 1);
        styles["font-size"] = Math.max(1, Math.min(409, pt + (command === "grow" ? 1 : -1))) + "pt";
      } else if (marks.includes(command)) {
        if (command === "bold") styles["font-weight"] = on ? "bold" : "normal";
        else if (command === "italic") styles["font-style"] = on ? "italic" : "normal";
        else {
          const lines = new Set(decoration(base));
          if (on) lines.add("underline");
          else lines.delete("underline");
          delete styles["text-decoration"];
          styles["text-decoration-line"] = [...lines].join(" ") || "none";
          styles["text-underline-style"] = on && command === "doubleUnderline" ? "double" : "single";
          styles["text-decoration-style"] = on && command === "doubleUnderline" ? "double" : "solid";
        }
      } else if (command === "pasteFormat" && value && Object.entries(value).every(([k, v]) => [...fonts, ...lineKeys].includes(k) && isExcelStyle(k, v))) {
        for (const k of [...fonts, ...lineKeys]) delete styles[k];
        Object.assign(styles, { "text-decoration-line": decoration(value).join(" ") || "none" }, value);
      } else throw new Error("지원하지 않는 문자 서식이에요.");
      return { ...run, styles };
    }
    const changed = selected.map((run) => run.text === "\n" ? run : change(run));
    if (selected.every((r, i) => r.script === changed[i].script && sameExcelTextStyles(r.styles, changed[i].styles))) return cell;
    return { ...cell, richText: toLines([
      ...sliceRuns(runs, 0, start),
      ...changed,
      ...sliceRuns(runs, end, cell.displayText.length)
    ]) };
  }
  function sliceExcelCharacters(cell, start, end) {
    return { ...cell, displayText: cell.displayText.slice(start, end), richText: toLines(sliceRuns(runsOf(cell), start, end)) };
  }
  function replaceCharacters(cell, start, end, text, { inherit = true } = {}) {
    [start, end] = bounds(cell.displayText, start, end);
    if (cell.displayText.slice(start, end) === text) return cell;
    const runs = runsOf(cell);
    const prefix2 = sliceRuns(runs, 0, start);
    const target = inherit ? sliceRuns(runs, start, end)[0] ?? prefix2.at(-1) ?? runs[0] : null;
    const displayText = cell.displayText.slice(0, start) + text + cell.displayText.slice(end);
    const next = { ...cell, displayText };
    if (cell.richText) next.richText = toLines([
      ...prefix2,
      { ...target, text, styles: target?.styles ?? {} },
      ...sliceRuns(runs, end, cell.displayText.length)
    ]);
    return next;
  }
  function replaceCharacterMatches(cell, matches, replacement) {
    const runs = runsOf(cell), edited = [];
    let index = 0, offset = 0, consumed = 0;
    function consume(end, keep) {
      let first;
      while (consumed < end) {
        const run = runs[index];
        const next = Math.min(end, offset + run.text.length);
        if (next > consumed) {
          first ??= run;
          if (keep) edited.push({ ...run, text: run.text.slice(consumed - offset, next - offset) });
        }
        consumed = next;
        if (consumed === offset + run.text.length) {
          index++;
          offset = consumed;
        }
      }
      return first;
    }
    for (const match of matches) {
      consume(match.index, true);
      const unchanged = match[0] === replacement;
      const first = consume(match.index + match[0].length, unchanged);
      if (!unchanged && replacement) edited.push({ ...first, text: replacement });
    }
    consume(cell.displayText.length, true);
    return toLines(edited, false);
  }
  function mountRichTextEditor(host2, { cell, submit, close, isRibbonTarget = () => false, label = "셀 내용" }) {
    runsOf(cell);
    const doc = host2.ownerDocument;
    const field2 = doc.createElement("div");
    field2.className = "note-excel-rich-field";
    field2.contentEditable = "plaintext-only";
    field2.spellcheck = false;
    field2.setAttribute("role", "textbox");
    field2.setAttribute("aria-multiline", "true");
    field2.setAttribute("aria-label", label);
    field2.title = "Enter 확정 · Esc 취소 · Alt+Enter 줄바꿈";
    const original = [...host2.childNodes];
    let draft = cell;
    let selection2 = [0, cell.displayText.length];
    let composing = false, disposed = false, finishing = false;
    const undo = [], redo = [];
    function inheritedStyle() {
      const style = doc.defaultView.getComputedStyle(field2);
      return Object.fromEntries(fonts.map((k) => [k, style.getPropertyValue(k)]).filter(([k, v]) => isExcelStyle(k, v)));
    }
    function offset(node2, index) {
      const range = doc.createRange();
      range.selectNodeContents(field2);
      range.setEnd(node2, index);
      return range.toString().length;
    }
    function capture() {
      const s = doc.getSelection();
      if (s?.anchorNode && field2.contains(s.anchorNode) && field2.contains(s.focusNode))
        selection2 = [offset(s.anchorNode, s.anchorOffset), offset(s.focusNode, s.focusOffset)];
      return selection2;
    }
    function point(index) {
      const walker = doc.createTreeWalker(field2, 4);
      let node2;
      while (node2 = walker.nextNode()) {
        if (index <= node2.length) return [node2, index];
        index -= node2.length;
      }
      return [field2, field2.childNodes.length];
    }
    function restore() {
      field2.focus({ preventScroll: true });
      doc.getSelection().setBaseAndExtent(...point(selection2[0]), ...point(selection2[1]));
    }
    function paint3() {
      const fragment = doc.createDocumentFragment();
      for (const run of runsOf(draft)) {
        if (!run.text) continue;
        const span = doc.createElement("span");
        for (const [key3, val] of Object.entries(run.styles))
          if (isExcelStyle(key3, val)) span.style.setProperty(key3, val);
        if (run.styles["text-underline-style"] === "double") span.style.textDecorationStyle = "double";
        if (run.script === "sup" || run.script === "sub") span.style.verticalAlign = run.script === "sup" ? "super" : "sub";
        span.textContent = run.text;
        fragment.append(span);
      }
      field2.replaceChildren(fragment);
      restore();
    }
    function update(next, after) {
      if (draft !== next) {
        undo.push([draft, selection2]);
        if (undo.length > 100) undo.shift();
        redo.length = 0;
        draft = next;
      }
      selection2 = after;
      paint3();
    }
    function history(from, to) {
      if (composing || disposed || !from.length) return false;
      to.push([draft, capture()]);
      [draft, selection2] = from.pop();
      paint3();
      return true;
    }
    function interval() {
      const [a, b] = capture();
      return bounds(draft.displayText, Math.min(a, b), Math.max(a, b));
    }
    function insert(text) {
      const [a, b] = interval();
      update(replaceCharacters(draft, a, b, text), [a + text.length, a + text.length]);
    }
    function reconcile() {
      const before = draft.displayText, after = field2.textContent;
      if (before === after) return;
      const saved = selection2;
      const caret = [...capture()];
      const limit2 = Math.min(...saved, before.length, after.length);
      let a = 0, b = before.length, c = after.length;
      while (a < limit2 && before[a] === after[a]) a++;
      while (b > a && c > a && before[b - 1] === after[c - 1]) {
        b--;
        c--;
      }
      const insideCluster = b === a && graphemes.segment(before).containing(a)?.index < a;
      const [left, right] = bounds(before, a, insideCluster ? b + 1 : b);
      selection2 = saved;
      update(replaceCharacters(draft, left, right, after.slice(left, c + right - b)), caret);
    }
    function finish(save = true, focus = true) {
      if (disposed || composing || finishing) return false;
      finishing = true;
      let accepted;
      try {
        accepted = !save || draft === cell || submit({ original: cell, draft, textChanged: cell.displayText !== draft.displayText }) === true;
      } finally {
        finishing = false;
      }
      if (!accepted) {
        restore();
        return false;
      }
      disposed = true;
      if (field2.parentNode === host2) host2.replaceChildren(...original);
      close({ focus, saved: save });
      return true;
    }
    field2.addEventListener("beforeinput", (event) => {
      event.stopPropagation();
      if (composing || event.isComposing) return;
      capture();
      const target = event.getTargetRanges()[0];
      if (event.cancelable && target && (event.inputType === "insertText" || event.inputType === "insertReplacementText" || event.inputType.startsWith("delete")) && (event.data !== null || event.inputType.startsWith("delete"))) {
        event.preventDefault();
        const [a, b] = bounds(
          draft.displayText,
          offset(target.startContainer, target.startOffset),
          offset(target.endContainer, target.endOffset)
        );
        const text = event.data ?? "";
        const caret = a + text.length;
        update(replaceCharacters(draft, a, b, text), [caret, caret]);
      } else if (event.inputType === "insertParagraph" || event.inputType === "insertLineBreak") {
        event.preventDefault();
        insert("\n");
      } else if (event.inputType === "historyUndo" || event.inputType === "historyRedo") {
        event.preventDefault();
        if (event.inputType === "historyUndo") history(undo, redo);
        else history(redo, undo);
      }
    });
    field2.addEventListener("compositionstart", () => {
      capture();
      composing = true;
    });
    field2.addEventListener("compositionend", () => {
      composing = false;
      reconcile();
    });
    field2.addEventListener("input", (event) => {
      event.stopPropagation();
      if (!composing && !event.isComposing) reconcile();
    });
    field2.addEventListener("paste", (event) => {
      event.stopPropagation();
      event.preventDefault();
      if (!composing && event.clipboardData) insert(event.clipboardData.getData("text/plain").replace(/\r\n?/g, "\n"));
    });
    field2.addEventListener("drop", (event) => {
      event.preventDefault();
      event.stopPropagation();
    });
    field2.addEventListener("keydown", (event) => {
      event.stopPropagation();
      if (composing || event.isComposing || event.keyCode === 229) return;
      const key3 = event.key.toLowerCase();
      if ((event.ctrlKey || event.metaKey) && !event.altKey && ["b", "i", "u"].includes(key3)) {
        event.preventDefault();
        applyFormat({ b: "bold", i: "italic", u: "underline" }[key3]);
      } else if ((event.ctrlKey || event.metaKey) && ["z", "y"].includes(key3)) {
        event.preventDefault();
        if (key3 === "z" && !event.shiftKey) history(undo, redo);
        else history(redo, undo);
      } else if (key3 === "enter" || key3 === "escape") {
        event.preventDefault();
        if (key3 === "enter" && (event.altKey || event.shiftKey)) insert("\n");
        else finish(key3 === "enter");
      }
    });
    field2.addEventListener("focusout", (event) => {
      capture();
      if (!isRibbonTarget(event.relatedTarget)) finish(true, false);
    });
    function applyFormat(command, value) {
      if (composing || disposed) return false;
      const [a, b] = interval();
      if (a === b) return false;
      const backwards = selection2[0] > selection2[1];
      update(formatCharacters(draft, a, b, command, value, inheritedStyle()), backwards ? [b, a] : [a, b]);
      return true;
    }
    host2.replaceChildren(field2);
    paint3();
    return {
      field: field2,
      finish,
      getDraft: () => draft,
      isComposing: () => composing,
      replaceSelection(text) {
        if (composing || disposed || typeof text !== "string") return false;
        insert(text);
        return true;
      },
      copyFormat() {
        return composing || disposed ? null : copyCharacterFormat(draft, ...interval(), inheritedStyle());
      },
      format: applyFormat,
      undo: () => history(undo, redo),
      redo: () => history(redo, undo)
    };
  }
  function openRichTextEditor(host2, context, { resolveText, reportError, editableCell = (cell) => cell, projectDraft = (draft) => draft, ...options }) {
    const opening = context.getState();
    const { markdown, table, tableId, rowId, columnId } = opening;
    const cell = editableCell(opening.cell ?? { displayText: "", value: null });
    if (!cell) throw new Error("원문과 문자 서식을 안전하게 분리할 수 없어요.");
    return mountRichTextEditor(host2, {
      ...options,
      cell,
      submit({ draft, textChanged }) {
        const current = context.getState();
        if (!current || current.markdown !== markdown || current.tableId !== tableId || current.rowId !== rowId || current.columnId !== columnId) {
          reportError("원문이나 선택 셀이 바뀌었어요. 작성 중인 내용을 보관하고 있어요.");
          return false;
        }
        let updated = table;
        if (textChanged) {
          const result = resolveText({ table, rowId, columnId, text: draft.displayText });
          if (!result?.table || result.error) {
            reportError(result?.error || "셀 값을 해석할 수 없어요.");
            return false;
          }
          updated = result.table;
        }
        const x = updated.columns.indexOf(columnId), y = updated.rows.findIndex((row) => row.id === rowId);
        const target = updated.rows[y]?.cells[x];
        const projected = target && !target.formula && draft.richText ? projectDraft(draft, target) : null;
        if (!target || draft.richText && !target.formula && projected?.displayText !== target.displayText) {
          reportError("계산된 표시 값에 문자 서식을 안전하게 적용할 수 없어요.");
          return false;
        }
        if (projected) {
          const rows = [...updated.rows];
          rows[y] = { ...rows[y], cells: [...rows[y].cells] };
          rows[y].cells[x] = { ...target, richText: projected.richText };
          updated = { ...updated, rows };
        }
        const next = replaceExcelTable(markdown, tableId, updated);
        if (next === null) {
          reportError("표 형식이나 크기 한도를 확인해 주세요.");
          return false;
        }
        return next === markdown || context.commit(next, { expected: markdown, label: "셀 내용 및 문자 서식" });
      }
    });
  }

  // web/js/excel-number-format.js
  var ok = (displayText) => ({ supported: true, displayText });
  var fail = (error2) => ({ supported: false, error: error2 });
  var unsupported = () => fail("지원하지 않는 표시 형식입니다.");
  var pad = (value, digits) => String(value).padStart(digits, "0");
  function sectionsOf(code) {
    const sections = [[]];
    let section = sections[0];
    for (let i = 0; i < code.length; i++) {
      const ch = code[i];
      if (ch === ";") {
        if (sections.length === 4) return null;
        section = [];
        sections.push(section);
      } else if (ch === '"') {
        const end = code.indexOf('"', i + 1);
        if (end < 0) return null;
        section.push({ literal: code.slice(i + 1, end) });
        i = end;
      } else if (ch === "\\") {
        if (++i === code.length) return null;
        section.push({ literal: code[i] });
      } else {
        section.push(ch);
      }
    }
    return sections;
  }
  var affix = (token) => typeof token === "object" || /^[ $₩€£¥()+-]$/.test(token);
  var join = (tokens) => tokens.map((token) => token.literal ?? token).join("");
  var clock = "(?:hh?:mm(?::ss)?|\\[h\\]:mm(?::ss)?)";
  var calendar = "(?:yyyy|yy)([-/.])m{1,2}\\1d{1,2}";
  var dateTime = new RegExp("^" + calendar + "(?: hh?:mm(?::ss)?)?$", "i");
  var timeOnly = new RegExp("^" + clock + "$", "i");
  function serialDisplay(value, code, dateSystem) {
    if (![1900, 1904, "1900", "1904"].includes(dateSystem)) {
      return fail("날짜 체계를 확인할 수 없습니다.");
    }
    const legacy = Number(dateSystem) === 1900;
    const lastDay = legacy ? 2958465 : 2957003;
    if (value < 0 || value >= lastDay + 1) return fail("날짜 범위를 벗어났습니다.");
    const hasTime = code.includes(":");
    const precision = code.includes("ss") ? 1 : 60;
    const day = Math.floor(value);
    const seconds = hasTime ? Math.round((value - day) * 86400 / precision) * precision : 0;
    const serial = day + Math.floor(seconds / 86400);
    if (serial > lastDay) return fail("날짜 범위를 벗어났습니다.");
    const epoch = legacy ? Date.UTC(1899, 11, 31) : Date.UTC(1904, 0, 1);
    const date = new Date(epoch + (serial - Number(legacy && serial >= 60)) * 864e5);
    let [year, month, dateDay] = [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()];
    if (legacy && serial === 0) [year, month, dateDay] = [1900, 1, 0];
    if (legacy && serial === 60) [year, month, dateDay] = [1900, 2, 29];
    const hours = Math.floor(seconds / 3600);
    const display = code.replace(/\[h\]|yyyy|yy|m{1,2}|d{1,2}|h{1,2}|ss/g, (token, offset) => {
      if (token === "[h]") return String(day * 24 + hours);
      const values = {
        y: token === "yy" ? year % 100 : year,
        d: dateDay,
        m: code[offset - 1] === ":" ? Math.floor(seconds / 60) % 60 : month,
        h: hours % 24,
        s: seconds % 60
      };
      return pad(values[token[0]], token.length);
    });
    return ok(display);
  }
  function mixedFraction(value, width) {
    let whole = Math.floor(value);
    const remainder = value - whole;
    let bestError = remainder, numerator = 0, denominator = 1;
    for (let d = 1; d < 10 ** width; d++) {
      const n = Math.round(remainder * d);
      const error2 = Math.abs(remainder - n / d);
      if (error2 < bestError || error2 === bestError && n / d > numerator / denominator) {
        bestError = error2;
        numerator = n;
        denominator = d;
      }
      if (bestError === 0) break;
    }
    if (numerator === denominator) {
      whole++;
      numerator = 0;
    }
    const integer = numerator && !whole ? "" : BigInt(whole).toString();
    return [integer, numerator ? numerator + "/" + denominator : ""].filter(Boolean).join(" ");
  }
  var decimalPattern = /^(0{1,10}|#,##0)(?:\.(0{0,10})(#{0,10}))?(%)?$/;
  var scientificPattern = /^0(?:\.(0{1,10}))?E([+-])(0{1,3})$/i;
  function parseSection(tokens) {
    if (tokens.every((token) => typeof token === "string")) {
      const code2 = tokens.join("").toLowerCase();
      if (code2 === "general") return { kind: "general" };
      if (dateTime.test(code2) || timeOnly.test(code2)) return { kind: "date", code: code2 };
    }
    let start = 0, end = tokens.length;
    while (start < end && affix(tokens[start])) start++;
    while (end > start && affix(tokens[end - 1])) end--;
    const prefix2 = join(tokens.slice(0, start)), suffix = join(tokens.slice(end));
    const core = tokens.slice(start, end);
    if (core.some((token) => typeof token !== "string")) return null;
    const code = core.join("");
    if (!code) return { kind: "literal", prefix: prefix2, suffix };
    if (code === "@") return { kind: "text", prefix: prefix2, suffix };
    const decimal = decimalPattern.exec(code);
    if (decimal && (!code.includes(".") || decimal[2] || decimal[3]) && (decimal[2]?.length ?? 0) + (decimal[3]?.length ?? 0) <= 10) {
      return { kind: "decimal", prefix: prefix2, suffix, decimal };
    }
    const scientific = scientificPattern.exec(code);
    if (scientific) return { kind: "scientific", prefix: prefix2, suffix, scientific };
    const fraction = /^# (\?{1,2})\/\1$/.exec(code);
    return fraction ? { kind: "fraction", prefix: prefix2, suffix, width: fraction[1].length } : null;
  }
  var numberFormats = /* @__PURE__ */ new Map();
  function numericText(value, section, separators) {
    const { decimal, scientific } = section;
    const pattern = (decimal ?? scientific)[0];
    let formatter = numberFormats.get(pattern);
    if (!formatter) {
      const digits = (decimal ? decimal[2] : scientific[1])?.length ?? 0;
      formatter = new Intl.NumberFormat("ko-KR", {
        useGrouping: decimal?.[1] === "#,##0",
        minimumIntegerDigits: decimal && !decimal[1].includes(",") ? decimal[1].length : 1,
        minimumFractionDigits: digits,
        maximumFractionDigits: digits + (decimal?.[3]?.length ?? 0),
        style: decimal?.[4] ? "percent" : "decimal",
        notation: scientific ? "scientific" : "standard"
      });
      numberFormats.set(pattern, formatter);
    }
    const parts = formatter.formatToParts(value);
    return parts.map(({ type, value: part }) => {
      if (type === "decimal") return separators?.decimal ?? part;
      if (type === "group") return separators?.thousands ?? part;
      if (type === "exponentInteger") return pad(part, scientific[3].length);
      if (type === "exponentSeparator") {
        return scientific[2] === "+" && !parts.some((p) => p.type === "exponentMinusSign") ? "E+" : "E";
      }
      return part;
    }).join("");
  }
  function excelFormatNeedsDateSystem(code) {
    if (typeof code !== "string" || code.length > 512) return false;
    const sections = sectionsOf(code)?.map(parseSection);
    return !!sections && sections.some((section) => section?.kind === "date");
  }
  function formatSections(code) {
    if (typeof code !== "string" || code.length > 512) return null;
    const sections = sectionsOf(code)?.map(parseSection);
    if (!sections || sections.includes(null) || sections.length === 4 && !["text", "literal"].includes(sections[3].kind) || sections.length > 1 && sections.slice(0, 3).some((section) => section.kind === "text")) return null;
    return sections;
  }
  function textSection(sections) {
    return sections[3] ?? (sections[0].kind === "text" ? sections[0] : null);
  }
  function renderText(section, raw) {
    return section ? section.prefix + (section.kind === "text" ? raw : "") + section.suffix : raw;
  }
  function excelTextBodyRange(displayText, raw, code) {
    const sections = code ? formatSections(code) : null;
    if (code && !sections) return null;
    const section = sections ? textSection(sections) : null;
    if (section?.kind === "literal" || renderText(section, raw) !== displayText) return null;
    const start = section?.prefix.length ?? 0;
    return [start, start + raw.length];
  }
  function formatExcelResult(result, cell, numberSeparators, options) {
    if (result?.type === "blank") return ok("");
    if (result?.type === "error" && typeof result.code === "string") return ok(result.code);
    const isText = result?.type === "text" && typeof result.value === "string";
    if (!isText && !(result?.type === "number" && Number.isFinite(result.value))) {
      return fail("명시적인 숫자 또는 텍스트 값이 필요합니다.");
    }
    const code = cell?.numberFormat ?? "";
    if (code === "") return ok(String(result.value));
    const sections = formatSections(code);
    if (!sections) return unsupported();
    const value = result.value;
    if (isText) return ok(renderText(textSection(sections), value));
    const explicitNegative = value < 0 && sections.length >= 2;
    const section = sections[explicitNegative ? 1 : value === 0 && sections.length >= 3 ? 2 : 0];
    if (section.kind === "date") return serialDisplay(value, section.code, options?.dateSystem);
    if (section.kind === "general") return ok(String(explicitNegative ? -value : value));
    if (section.kind === "text") return ok(String(value));
    if (section.kind === "literal") return ok(section.prefix);
    const negativeZero = Object.is(value, -0) && sections.length < 3;
    const sign = !explicitNegative && (value < 0 || negativeZero) ? "-" : "";
    const magnitude = Math.abs(value);
    const text = section.kind === "fraction" ? mixedFraction(magnitude, section.width) : numericText(magnitude, section, numberSeparators);
    return ok(sign + section.prefix + text + section.suffix);
  }

  // web/js/excel-number-presentation.js
  function excelEditableTextCell(cell) {
    const raw = cell.value?.type === "text" ? cell.value.raw : cell.displayText;
    if (!cell.richText || raw === cell.displayText) return { ...cell, displayText: raw };
    const range = excelTextBodyRange(cell.displayText, raw, cell.numberFormat);
    return range ? sliceExcelCharacters(cell, ...range) : null;
  }
  function replaceExcelDisplay(cell, text, numberFormat = cell.numberFormat) {
    if (!cell.richText || cell.displayText === text) return { ...cell, displayText: text };
    if (cell.value?.type === "text") {
      const editable = excelEditableTextCell(cell);
      const range = excelTextBodyRange(text, cell.value.raw, numberFormat);
      if (editable && range) {
        const [start2, end] = range;
        const suffix = replaceCharacters(editable, editable.displayText.length, editable.displayText.length, text.slice(end), { inherit: false });
        return replaceCharacters(suffix, 0, 0, text.slice(0, start2), { inherit: false });
      }
      if (range) return null;
    }
    const runs = cell.richText.flat(), marks = new Set(runs.map(({ text: text2, ...marks2 }) => JSON.stringify(marks2)));
    if (marks.size <= 1) return replaceCharacters(cell, 0, cell.displayText.length, text);
    const start = text.indexOf(cell.displayText);
    if (!cell.displayText || start < 0 || start !== text.lastIndexOf(cell.displayText)) return null;
    let next = replaceCharacters(cell, 0, 0, text.slice(0, start));
    return replaceCharacters(next, next.displayText.length, next.displayText.length, text.slice(start + cell.displayText.length));
  }
  function excelNumberDisplayCell(cell, result, separators, options) {
    if (!cell.formula && !(cell.value?.type === "number" && cell.numberFormat)) return { cell, warning: null };
    const formatted = formatExcelResult(result, cell, separators, options);
    if (cell.formula) {
      const displayText = formatted.supported ? formatted.displayText : options?.showFormatError && excelFormatNeedsDateSystem(cell.numberFormat) ? "#DATE?" : String(result.value);
      return {
        cell: { ...cell, displayText, value: result.type === "number" ? { type: "number", raw: String(result.value) } : null },
        warning: formatted.supported ? null : formatted.error
      };
    }
    if (!formatted.supported) return { cell, warning: formatted.error };
    const next = replaceExcelDisplay(cell, formatted.displayText);
    return next ? { cell: next } : { cell, warning: "문자별 서식을 보존하기 위해 기존 표시를 유지했어요." };
  }

  // web/js/excel-formula.js
  var MAX_EXCEL_FORMULA_LENGTH = 4096;
  var MAX_TOKENS = 256;
  var MAX_DEPTH = 32;
  var MAX_CHAIN = 128;
  var MAX_EVALUATION_DEPTH = 192;
  var MAX_WORK = 25e4;
  var FUNCTIONS = /* @__PURE__ */ new Set(["SUM", "AVERAGE", "COUNT", "MIN", "MAX"]);
  var REFERENCE = /^(\$?)([A-Za-z]{1,3})(\$?)([1-9][0-9]{0,6})$/;
  var TOKEN = /\s+|#REF!|"(?:[^"]|"")*"|(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?|[A-Za-z_$][A-Za-z0-9_.$]*|<>|<=|>=|[-+*/(),:<>=]/gy;
  var COMPARISONS = /* @__PURE__ */ new Set(["=", "<>", "<", "<=", ">", ">="]);
  var LOGICAL = /* @__PURE__ */ new Set(["AND", "OR", "NOT"]);
  var FormulaError = class extends Error {
  };
  function fail2(code) {
    throw new FormulaError(code);
  }
  function reference(text) {
    const match = REFERENCE.exec(text);
    if (!match) return null;
    const [, columnLock, letters, rowLock, digits] = match;
    const col = [...letters.toUpperCase()].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
    return { row: Number(digits) - 1, col, rowLock, columnLock };
  }
  function address(ref, row, col) {
    if (row < 0 || col < 0) return "#REF!";
    let letters = "";
    for (let n = col + 1; n; n = Math.floor((n - 1) / 26)) {
      letters = String.fromCharCode(65 + (n - 1) % 26) + letters;
    }
    return ref.columnLock + letters + ref.rowLock + (row + 1);
  }
  function parse(source, condition) {
    if (typeof source !== "string" || !source.startsWith("=")) fail2("#FORMULA!");
    if (source.length > MAX_EXCEL_FORMULA_LENGTH) fail2("#LIMIT!");
    const tokens = [];
    let end = 1;
    while (end < source.length) {
      TOKEN.lastIndex = end;
      const match = TOKEN.exec(source);
      if (!match) fail2("#UNSUPPORTED!");
      end = TOKEN.lastIndex;
      if (!match[0].trim()) continue;
      tokens.push({ text: match[0], start: match.index, end });
      if (tokens.length > MAX_TOKENS) fail2("#LIMIT!");
    }
    const refs = [];
    const ranges = [];
    let cursor = 0;
    const next = () => tokens[cursor]?.text;
    function takeRef() {
      const token = tokens[cursor++];
      const ref = reference(token.text);
      const index = refs.length;
      refs.push({ ...token, ref });
      return { kind: "ref", index };
    }
    function primary(depth) {
      if (depth > MAX_DEPTH) fail2("#LIMIT!");
      const text = next();
      if (condition && text?.startsWith('"')) {
        cursor++;
        return { kind: "literal", result: { type: "text", value: text.slice(1, -1).replaceAll('""', '"') } };
      }
      if (text === "+" || text === "-") {
        cursor++;
        return { kind: "unary", op: text, arg: primary(depth + 1) };
      }
      if (text === "(") {
        cursor++;
        const value = expression(depth + 1);
        if (next() !== ")") fail2("#FORMULA!");
        cursor++;
        return value;
      }
      if (text && (text === "#REF!" || reference(text) && tokens[cursor + 1]?.text !== "(")) {
        const first = takeRef();
        if (next() !== ":") return first;
        cursor++;
        if (next() !== "#REF!" && !reference(next() ?? "")) fail2("#FORMULA!");
        const last = takeRef();
        ranges.push([first.index, last.index]);
        return { kind: "range", first, last };
      }
      if (text && /^[\d.]/.test(text)) {
        cursor++;
        return { kind: "number", value: Number(text) };
      }
      if (text && /^[A-Za-z_$]/.test(text)) {
        const name = text.toUpperCase();
        if (condition && ["TRUE", "FALSE"].includes(name) && tokens[cursor + 1]?.text !== "(") {
          cursor++;
          return { kind: "literal", result: { type: "boolean", value: name === "TRUE" } };
        }
        if (!FUNCTIONS.has(name) && !(condition && LOGICAL.has(name))) fail2("#NAME?");
        if (tokens[++cursor]?.text !== "(") fail2("#FORMULA!");
        cursor++;
        const args = [expression(depth + 1)];
        while (next() === ",") {
          cursor++;
          args.push(expression(depth + 1));
        }
        if (next() !== ")") fail2("#FORMULA!");
        cursor++;
        if (name === "NOT" && args.length !== 1) fail2("#FORMULA!");
        return { kind: "function", name, args };
      }
      fail2("#FORMULA!");
    }
    function expression(depth, precedence = -1) {
      let left = primary(depth);
      while (["+", "-", "*", "/"].includes(next()) || condition && COMPARISONS.has(next())) {
        const op = next();
        const priority = COMPARISONS.has(op) ? 0 : op === "*" || op === "/" ? 2 : 1;
        if (priority <= precedence) break;
        cursor++;
        left = { kind: "binary", op, left, right: expression(depth, priority) };
      }
      return left;
    }
    const ast = expression(0);
    if (cursor !== tokens.length) fail2("#FORMULA!");
    return { ast, refs, ranges };
  }
  function parsed(source, condition = false) {
    try {
      return parse(source, condition);
    } catch (error2) {
      if (!(error2 instanceof FormulaError)) throw error2;
      return { error: error2.message };
    }
  }
  function positions(table) {
    return {
      rows: new Map(table.rows.map((row, index) => [row.id, index])),
      columns: new Map(table.columns.map((id, index) => [id, index]))
    };
  }
  function locate(indexes, binding) {
    return [indexes.rows.get(binding?.rowId) ?? -1, indexes.columns.get(binding?.columnId) ?? -1];
  }
  function bind(table, row, col) {
    const rowId = table.rows[row]?.id;
    const columnId = table.columns[col];
    return rowId === void 0 || columnId === void 0 ? null : { rowId, columnId };
  }
  function bindExcelFormula(table, source) {
    const { refs = [] } = parsed(source);
    return { source, references: refs.map(({ ref }) => ref ? bind(table, ref.row, ref.col) : null) };
  }
  function isExcelFormula(formula) {
    if (typeof formula?.source !== "string" || !formula.source.startsWith("=") || formula.source.length > MAX_EXCEL_FORMULA_LENGTH || !Array.isArray(formula.references) || Object.keys(formula).length !== 2) return false;
    const { refs = [] } = parsed(formula.source);
    const id = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
    return formula.references.length === refs.length && refs.every(({ ref }, index) => {
      const binding = formula.references[index];
      return binding === null || ref && binding && Object.keys(binding).length === 2 && typeof binding.rowId === "string" && id.test(binding.rowId) && typeof binding.columnId === "string" && id.test(binding.columnId);
    });
  }
  function mapSource(formula, mapRef) {
    const { refs = [] } = parsed(formula.source);
    let end = 0;
    let source = "";
    for (const [index, token] of refs.entries()) {
      source += formula.source.slice(end, token.start) + mapRef(token, formula.references[index]);
      end = token.end;
    }
    return source + formula.source.slice(end);
  }
  function currentAddress(token, row, col) {
    if (!token.ref) return token.text;
    if (token.ref.row === row && token.ref.col === col) return token.text;
    return address(token.ref, row, col);
  }
  function excelFormulaSource(table, formula) {
    const indexes = positions(table);
    return mapSource(formula, (token, binding) => currentAddress(token, ...locate(indexes, binding)));
  }
  function copyExcelFormula(table, formula, sourceRow, sourceColumn, row, column) {
    const source = mapSource(formula, ({ ref, text }, binding) => {
      if (!ref || !binding) return "#REF!";
      const y = ref.row + (ref.rowLock ? 0 : row - sourceRow);
      const x = ref.col + (ref.columnLock ? 0 : column - sourceColumn);
      if (y < 0 || y >= table.rows.length || x < 0 || x >= table.columns.length) return "#REF!";
      if (y === ref.row && x === ref.col) return text;
      return address(ref, y, x);
    });
    return bindExcelFormula(table, source);
  }
  function remapExcelFormulas(before, after, { removed, reordered = false } = {}) {
    if (before.version !== 2) return after;
    const previous = positions(before);
    const next = positions(after);
    let remaining = MAX_WORK;
    let split = false;
    const updated = {
      ...after,
      rows: after.rows.map((row) => ({
        ...row,
        cells: row.cells.map((cell) => {
          if (!cell?.formula || split) return cell;
          const { formula } = cell;
          const references = [...formula.references];
          const { ranges = [] } = parsed(formula.source);
          if (reordered) {
            for (const [a, b] of ranges) {
              const [start] = locate(previous, references[a]);
              const [end] = locate(previous, references[b]);
              if (start < 0 || end < 0 || start === end) continue;
              let first = Infinity;
              let last = -Infinity;
              for (let r = Math.min(start, end); r <= Math.max(start, end); r++) {
                if (--remaining < 0) {
                  split = true;
                  return cell;
                }
                const position = next.rows.get(before.rows[r].id);
                first = Math.min(first, position);
                last = Math.max(last, position);
              }
              if (last - first !== Math.abs(start - end)) {
                split = true;
                return cell;
              }
              references[a] = { ...references[a], rowId: after.rows[start < end ? first : last].id };
              references[b] = { ...references[b], rowId: after.rows[start < end ? last : first].id };
            }
          }
          if (removed) {
            const byRow = removed.axis === "row";
            const { index: index2, count } = removed;
            const coordinate2 = (binding) => locate(previous, binding)[byRow ? 0 : 1];
            for (const [a, b] of ranges) {
              const start = coordinate2(references[a]);
              const end = coordinate2(references[b]);
              if (start < 0 || end < 0) continue;
              for (const [endpoint, original, opposite] of [[a, start, end], [b, end, start]]) {
                if (original < index2 || original >= index2 + count) continue;
                const keep = opposite < index2 ? index2 - 1 : index2 + count;
                if (opposite >= index2 && opposite < index2 + count) continue;
                const target = references[endpoint];
                references[endpoint] = byRow ? { ...target, rowId: before.rows[keep].id } : { ...target, columnId: before.columns[keep] };
              }
            }
          }
          let index = 0;
          const source = mapSource({ ...formula, references }, (token, target) => {
            const [r, c] = locate(next, target);
            if (r < 0 || c < 0) references[index] = null;
            index++;
            return currentAddress(token, r, c);
          });
          return { ...cell, formula: { source, references } };
        })
      }))
    };
    return split ? null : updated;
  }
  function excelCellMoveReferences(before, after, changes) {
    const previous = positions(before), next = positions(after), moves = /* @__PURE__ */ new Map(), destinations = /* @__PURE__ */ new Set();
    const key3 = (point2) => point2.rowId + "/" + point2.columnId;
    if (!Array.isArray(changes) || changes.length > 1e4) fail2("#LIMIT!");
    for (const { from, to } of changes) {
      if (locate(previous, from).some((n) => n < 0) || moves.has(key3(from)) || to !== null && (locate(next, to).some((n) => n < 0) || destinations.has(key3(to)))) fail2("#REF!");
      moves.set(key3(from), to);
      if (to) destinations.add(key3(to));
    }
    let remaining = MAX_WORK;
    const tick = () => {
      if (--remaining < 0) fail2("#LIMIT!");
    };
    const point = (original) => {
      tick();
      if (!original) return null;
      const mapped = moves.has(key3(original)) ? moves.get(key3(original)) : original;
      return mapped && locate(next, mapped).every((n) => n >= 0) ? { ...mapped } : null;
    };
    function rewrite(source, references, condition, oldPosition, newPosition) {
      const syntax = parsed(source, condition);
      if (syntax.error) {
        if (!condition) return { source, references: structuredClone(references) };
        fail2(syntax.error);
      }
      const oldDelta = oldPosition ? [oldPosition.row - oldPosition.anchor.row, oldPosition.column - oldPosition.anchor.column] : [0, 0];
      const newDelta = newPosition ? [newPosition.row - newPosition.anchor.row, newPosition.column - newPosition.anchor.column] : [0, 0];
      const original = syntax.refs.map((token, i) => condition && token.ref ? bind(
        before,
        token.ref.row + (token.ref.rowLock ? 0 : oldDelta[0]),
        token.ref.col + (token.ref.columnLock ? 0 : oldDelta[1])
      ) : references?.[i] ?? null);
      const mapped = original.map(point);
      for (const [a, b] of syntax.ranges) {
        const start = locate(previous, original[a]), end = locate(previous, original[b]);
        if ([...start, ...end].some((n) => n < 0)) continue;
        const points = /* @__PURE__ */ new Map();
        for (let r = Math.min(start[0], end[0]); r <= Math.max(start[0], end[0]); r++)
          for (let c = Math.min(start[1], end[1]); c <= Math.max(start[1], end[1]); c++) {
            const destination = point(bind(before, r, c));
            if (destination) points.set(key3(destination), locate(next, destination));
          }
        if (!points.size) {
          mapped[a] = mapped[b] = null;
          continue;
        }
        const coords = [...points.values()];
        const low = [Math.min(...coords.map((p) => p[0])), Math.min(...coords.map((p) => p[1]))];
        const high = [Math.max(...coords.map((p) => p[0])), Math.max(...coords.map((p) => p[1]))];
        if ((high[0] - low[0] + 1) * (high[1] - low[1] + 1) !== points.size) fail2("#SPLIT!");
        mapped[a] = bind(after, start[0] <= end[0] ? low[0] : high[0], start[1] <= end[1] ? low[1] : high[1]);
        mapped[b] = bind(after, start[0] <= end[0] ? high[0] : low[0], start[1] <= end[1] ? high[1] : low[1]);
      }
      let rebuilt = "", cursor = 0;
      for (const [i, token] of syntax.refs.entries()) {
        let [r, c] = locate(next, mapped[i]);
        if (condition && token.ref && r >= 0 && c >= 0) {
          r -= token.ref.rowLock ? 0 : newDelta[0];
          c -= token.ref.columnLock ? 0 : newDelta[1];
        }
        rebuilt += source.slice(cursor, token.start) + (token.ref ? address(token.ref, r, c) : "#REF!");
        cursor = token.end;
      }
      return { source: rebuilt + source.slice(cursor), references: mapped };
    }
    return {
      point,
      formula: (formula) => rewrite(formula.source, formula.references, false),
      condition: (source, oldPosition, newPosition) => rewrite(source, null, true, oldPosition, newPosition).source
    };
  }
  function literal(cell) {
    if (cell?.value?.type === "number") {
      const value2 = Number(cell.value.raw);
      return Number.isFinite(value2) ? { type: "number", value: value2 } : { type: "error", code: "#NUM!" };
    }
    const value = cell?.value?.raw ?? cell?.displayText ?? "";
    return value === "" ? { type: "blank" } : { type: "text", value };
  }
  function finite(value) {
    if (!Number.isFinite(value)) fail2("#NUM!");
    return { type: "number", value: Object.is(value, -0) ? 0 : value };
  }
  function numeric2(result) {
    if (result.type === "error") fail2(result.code);
    if (result.type === "blank") return 0;
    if (result.type === "number") return result.value;
    fail2("#VALUE!");
  }
  function truth(result) {
    if (result.type === "error") fail2(result.code);
    if (result.type !== "boolean") fail2("#VALUE!");
    return result.value;
  }
  function compare(op, left, right) {
    if (left.type === "error") fail2(left.code);
    if (right.type === "error") fail2(right.code);
    if (left.type !== right.type) fail2("#VALUE!");
    const a = left.value;
    const b = right.value;
    if (op === "=") return a === b;
    if (op === "<>") return a !== b;
    if (!["number", "text"].includes(left.type)) fail2("#VALUE!");
    if (op === "<") return a < b;
    if (op === "<=") return a <= b;
    if (op === ">") return a > b;
    return a >= b;
  }
  function evaluateExpression(ast, coordinates3, getCell, tick) {
    const tasks = [{ kind: "evaluate", node: ast, depth: 0 }];
    const values = [];
    const consume = (frame, item) => {
      if (item.type === "error") fail2(item.code);
      if (item.type !== "number") return;
      frame.count++;
      frame.sum += item.value;
      frame.min = Math.min(frame.min, item.value);
      frame.max = Math.max(frame.max, item.value);
    };
    while (tasks.length) {
      const task = tasks.pop();
      const { node: node2, depth } = task;
      if (task.kind === "unary") {
        values.push(finite((node2.op === "-" ? -1 : 1) * numeric2(values.pop())));
        continue;
      }
      if (task.kind === "binary") {
        const right = values.pop(), left = values.pop();
        if (COMPARISONS.has(node2.op)) values.push({ type: "boolean", value: compare(node2.op, left, right) });
        else {
          const a = numeric2(left), b = numeric2(right);
          if (node2.op === "+") values.push(finite(a + b));
          else if (node2.op === "-") values.push(finite(a - b));
          else if (node2.op === "*") values.push(finite(a * b));
          else {
            if (b === 0) fail2("#DIV/0!");
            values.push(finite(a / b));
          }
        }
        continue;
      }
      if (task.kind === "argument") {
        if (LOGICAL.has(task.frame.node.name)) task.frame.logical.push(truth(values.pop()));
        else consume(task.frame, values.pop());
        continue;
      }
      if (task.kind === "range") {
        tick();
        consume(task.frame, getCell(task.row, task.column));
        if (++task.column > task.c1) {
          task.column = task.c0;
          task.row++;
        }
        if (task.row <= task.r1) tasks.push(task);
        continue;
      }
      if (task.kind === "function") {
        if (task.index < node2.args.length) {
          const arg = node2.args[task.index++];
          tasks.push(task);
          if (arg.kind === "range" && !LOGICAL.has(node2.name)) {
            const [r0, c0] = coordinates3(arg.first), [r1, c1] = coordinates3(arg.last);
            if (Math.min(r0, c0, r1, c1) < 0) fail2("#REF!");
            tasks.push({
              kind: "range",
              frame: task,
              row: Math.min(r0, r1),
              column: Math.min(c0, c1),
              r1: Math.max(r0, r1),
              c0: Math.min(c0, c1),
              c1: Math.max(c0, c1)
            });
          } else tasks.push({ kind: "argument", frame: task }, { kind: "evaluate", node: arg, depth: depth + 1 });
        } else if (LOGICAL.has(node2.name)) {
          values.push({ type: "boolean", value: node2.name === "NOT" ? !task.logical[0] : node2.name === "AND" ? task.logical.every(Boolean) : task.logical.some(Boolean) });
        } else {
          const value = node2.name === "COUNT" ? task.count : node2.name === "SUM" ? task.sum : node2.name === "MIN" ? task.count ? task.min : 0 : node2.name === "MAX" ? task.count ? task.max : 0 : task.count ? task.sum / task.count : null;
          if (value === null) fail2("#DIV/0!");
          values.push(finite(value));
        }
        continue;
      }
      tick();
      if (depth >= MAX_EVALUATION_DEPTH) fail2("#LIMIT!");
      switch (node2.kind) {
        case "literal":
          values.push(node2.result);
          break;
        case "number":
          values.push(finite(node2.value));
          break;
        case "ref":
          values.push(getCell(...coordinates3(node2)));
          break;
        case "unary":
          tasks.push({ kind: "unary", node: node2 }, { kind: "evaluate", node: node2.arg, depth: depth + 1 });
          break;
        case "binary":
          tasks.push({ kind: "binary", node: node2 }, { kind: "evaluate", node: node2.right, depth: depth + 1 }, { kind: "evaluate", node: node2.left, depth: depth + 1 });
          break;
        case "range":
          fail2("#VALUE!");
          break;
        case "function":
          tasks.push({ kind: "function", node: node2, depth, index: 0, count: 0, sum: 0, min: Infinity, max: -Infinity, logical: [] });
          break;
        default:
          fail2("#FORMULA!");
      }
    }
    return values[0];
  }
  function checkExcelCondition(source) {
    return parsed(source, true).error ?? null;
  }
  function calculateExcelTable(table) {
    const indexes = positions(table);
    const cached = /* @__PURE__ */ new Map();
    const active = /* @__PURE__ */ new Set();
    const chain = [];
    let remaining = MAX_WORK;
    let conditionRemaining = MAX_WORK;
    const conditions = /* @__PURE__ */ new Map();
    const inside = (row, col) => Number.isInteger(row) && Number.isInteger(col) && row >= 0 && col >= 0 && row < table.rows.length && col < table.columns.length;
    function tick() {
      if (--remaining < 0) fail2("#LIMIT!");
    }
    function dependency(result, depth) {
      const parent = chain.at(-1);
      if (parent) parent.depth = Math.max(parent.depth, depth + 1);
      return active.size + depth > MAX_CHAIN ? { type: "error", code: "#LIMIT!" } : result;
    }
    function getCell(row, col) {
      if (!inside(row, col)) return { type: "error", code: "#REF!" };
      const cell = table.rows[row].cells[col];
      if (!cell?.formula) return dependency(literal(cell), 0);
      const key3 = row * table.columns.length + col;
      if (cached.has(key3)) {
        const { result: result2, depth } = cached.get(key3);
        return dependency(result2, depth);
      }
      if (active.has(key3)) return { type: "error", code: "#CYCLE!" };
      if (active.size >= MAX_CHAIN) return { type: "error", code: "#LIMIT!" };
      active.add(key3);
      const frame = { depth: 1 };
      chain.push(frame);
      let result;
      try {
        tick();
        const { ast, error: error2 } = parsed(cell.formula.source);
        if (error2) fail2(error2);
        const coordinates3 = (ref) => locate(indexes, cell.formula.references[ref.index]);
        result = evaluateExpression(ast, coordinates3, getCell, tick);
        if (result.type === "blank") result = finite(0);
      } catch (error2) {
        if (!(error2 instanceof FormulaError)) throw error2;
        result = { type: "error", code: error2.message };
      } finally {
        chain.pop();
        active.delete(key3);
      }
      if (result.type !== "error" || result.code !== "#LIMIT!") cached.set(key3, { result, depth: frame.depth });
      return dependency(result, frame.depth);
    }
    for (const [r, row] of table.rows.entries()) {
      for (const [c, cell] of row.cells.entries()) {
        if (cell?.formula) Object.freeze(getCell(r, c));
      }
    }
    const getCellById = (rowId, columnId) => getCell(indexes.rows.get(rowId), indexes.columns.get(columnId));
    function evaluateCondition(source, { row, column, anchor } = {}) {
      if (!inside(row, column) || !inside(anchor?.row, anchor?.column)) return { type: "error", code: "#REF!" };
      const tickCondition = () => {
        if (--conditionRemaining < 0) fail2("#LIMIT!");
      };
      try {
        tickCondition();
        let condition = conditions.get(source);
        if (!condition) {
          condition = parsed(source, true);
          if (typeof source === "string" && source.length <= MAX_EXCEL_FORMULA_LENGTH && conditions.size < 64) {
            conditions.set(source, condition);
          }
        }
        const { ast, refs, error: error2 } = condition;
        if (error2) fail2(error2);
        const coordinates3 = ({ index }) => {
          const ref = refs[index].ref;
          if (!ref) fail2("#REF!");
          const r = ref.row + (ref.rowLock ? 0 : row - anchor.row);
          const c = ref.col + (ref.columnLock ? 0 : column - anchor.column);
          if (!inside(r, c)) fail2("#REF!");
          return [r, c];
        };
        const value = truth(evaluateExpression(ast, coordinates3, getCell, tickCondition));
        return { type: "boolean", value };
      } catch (error2) {
        if (!(error2 instanceof FormulaError)) throw error2;
        return { type: "error", code: error2.message };
      }
    }
    return Object.freeze({ getCell, getCellById, evaluateCondition });
  }
  function excelCalculatedDisplay(result, cell, separators, options) {
    const formatted = formatExcelResult(result, cell, separators, options);
    if (formatted.supported) return formatted.displayText;
    if (options?.showFormatError) return cell?.formula && excelFormatNeedsDateSystem(cell?.numberFormat) ? "#DATE?" : cell?.displayText ?? String(result.value);
    return String(result.value);
  }

  // web/js/excel-table-block.js
  var OPEN = /^(`{3,}|~{3,})mi-excel-table[ \t]*$/;
  var ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
  var MAX_SOURCE_LENGTH = 4 * 1024 * 1024;
  var MAX_ROWS = 1e3;
  var MAX_COLS = 60;
  var MAX_CELLS = 1e4;
  var EXCEL_RANGE_TYPE = "application/x-mi-excel-range";
  var isRecord = (value) => Object.getPrototypeOf(value ?? false) === Object.prototype;
  var isExcelTableId = (value) => typeof value === "string" && ID.test(value);
  var hasOnly = (value, keys) => Object.keys(value).every((key3) => keys.includes(key3));
  var optionalDimension = (value) => value === void 0 || value === null || isExcelDimension(value);
  var validStyles = (styles) => isRecord(styles) && Object.entries(styles).every(([key3, value]) => isExcelStyle(key3, value));
  var separator = (value) => value === null || typeof value === "string" && value.length <= 32;
  function validValue(value) {
    if (value === null) return true;
    return isRecord(value) && hasOnly(value, ["type", "raw"]) && typeof value.raw === "string" && (value.type === "text" || value.type === "number" && isExcelNumber(value.raw));
  }
  function validRichText(lines) {
    return Array.isArray(lines) && [...lines].every((line) => Array.isArray(line) && [...line].every((run) => isRecord(run) && hasOnly(run, ["text", "styles", "script", "href"]) && typeof run.text === "string" && validStyles(run.styles) && (run.script === void 0 || run.script === "sup" || run.script === "sub") && (run.href === void 0 || isExcelTextLink(run.href))));
  }
  function validFill(fill2) {
    return isRecord(fill2) && hasOnly(fill2, ["pattern", "foreground"]) && isExcelFillPattern(fill2.pattern, fill2.foreground);
  }
  var CELL_KEYS = [
    "displayText",
    "value",
    "numberFormat",
    "rowSpan",
    "colSpan",
    "styles",
    "richText",
    "fillPattern",
    "width",
    "height",
    "overflowRight"
  ];
  var FORMULA_CELL_KEYS = [...CELL_KEYS, "formula"];
  function validCell(cell, allowsFormula) {
    return isRecord(cell) && hasOnly(cell, allowsFormula ? FORMULA_CELL_KEYS : CELL_KEYS) && typeof cell.displayText === "string" && validValue(cell.value) && (!Object.hasOwn(cell, "formula") || cell.displayText === "" && cell.value === null && !Object.hasOwn(cell, "richText") && isExcelFormula(cell.formula)) && (cell.numberFormat === void 0 || cell.numberFormat === null || typeof cell.numberFormat === "string") && (cell.styles === void 0 || validStyles(cell.styles)) && (cell.richText === void 0 || validRichText(cell.richText)) && (cell.fillPattern === void 0 || validFill(cell.fillPattern)) && (cell.overflowRight === void 0 || Number.isInteger(cell.overflowRight) && cell.overflowRight > 0 && cell.overflowRight < MAX_COLS) && optionalDimension(cell.width) && optionalDimension(cell.height);
  }
  function validGrid(rows, cols, allowsFormula) {
    const ids = /* @__PURE__ */ new Set();
    const occupied = new Uint8Array(rows.length * cols);
    for (const [r, row] of rows.entries()) {
      if (!isRecord(row) || !hasOnly(row, ["id", "cells", "height"]) || !isExcelTableId(row.id) || ids.has(row.id) || !optionalDimension(row.height) || !Array.isArray(row.cells) || row.cells.length !== cols) return false;
      ids.add(row.id);
      for (const [c, cell] of row.cells.entries()) {
        if (cell === null) continue;
        if (!validCell(cell, allowsFormula)) return false;
        const rowSpan = cell.rowSpan === void 0 ? 1 : cell.rowSpan;
        const colSpan = cell.colSpan === void 0 ? 1 : cell.colSpan;
        if (!Number.isInteger(rowSpan) || rowSpan < 1 || rowSpan > rows.length - r || !Number.isInteger(colSpan) || colSpan < 1 || colSpan > cols - c) return false;
        for (let y = r; y < r + rowSpan; y++) {
          for (let x = c; x < c + colSpan; x++) {
            const offset = y * cols + x;
            if (occupied[offset]) return false;
            occupied[offset] = 1;
          }
        }
      }
    }
    return true;
  }
  function validSize(rows, cols) {
    return Number.isInteger(rows) && Number.isInteger(cols) && rows > 0 && rows <= MAX_ROWS && cols > 0 && cols <= MAX_COLS && rows * cols <= MAX_CELLS;
  }
  var hasFormula = (rows) => rows.some((row) => row.cells.some((cell) => cell?.formula));
  var withRows = (table, rows) => ({ ...table, rows, version: hasFormula(rows) ? 2 : 1 });
  function isSupported(table) {
    if (!isRecord(table) || !hasOnly(table, ["version", "id", "columns", "rows", "columnWidths", "numberSeparators"]) || ![1, 2].includes(table.version) || !isExcelTableId(table.id)) return false;
    const { rows, columns, columnWidths, numberSeparators } = table;
    if (!Array.isArray(columns) || !Array.isArray(rows) || !validSize(rows.length, columns.length) || ![...columns].every(isExcelTableId)) return false;
    const columnIds = new Set(columns);
    if (columnIds.size !== columns.length) return false;
    const validWidths = columnWidths === void 0 || isRecord(columnWidths) && Object.entries(columnWidths).every(([id, width]) => columnIds.has(id) && isExcelDimension(width));
    const validSeparators = numberSeparators === void 0 || isRecord(numberSeparators) && hasOnly(numberSeparators, ["decimal", "thousands"]) && separator(numberSeparators.decimal) && separator(numberSeparators.thousands);
    return validWidths && validSeparators && validGrid(rows, columns.length, table.version === 2) && (table.version === 1 || hasFormula(rows));
  }
  function excelTableFromPaste(block, { id, rowIds, columnIds }) {
    if (!block?.excel || !Array.isArray(block.rows) || !Array.isArray(rowIds) || !Array.isArray(columnIds) || !validSize(rowIds.length, columnIds.length) || rowIds.length !== block.rows.length || columnIds.length !== block.cols) return null;
    const { columnWidths, rowHeights, cells, numberSeparators } = block.excel;
    if (!Array.isArray(columnWidths) || columnWidths.length !== columnIds.length || !Array.isArray(rowHeights) || rowHeights.length !== rowIds.length || !Array.isArray(cells)) return null;
    const columns = [...columnIds];
    const widths = Object.fromEntries(columns.flatMap((key3, index) => columnWidths[index] == null ? [] : [[key3, columnWidths[index]]]));
    const rows = rowIds.map((key3, index) => ({
      id: key3,
      height: rowHeights[index] ?? null,
      cells: Array(columns.length).fill(null)
    }));
    for (const { row, col, ...cell } of cells) {
      if (!Number.isInteger(row) || !Number.isInteger(col) || col < 0 || col >= columns.length || !rows[row] || rows[row].cells[col] !== null) return null;
      rows[row].cells[col] = cell;
    }
    const table = { version: 1, id, columns, rows, columnWidths: widths, numberSeparators };
    return isSupported(table) ? structuredClone(table) : null;
  }
  function readPayload(block) {
    if (block.kind !== "code" || block.src.length > MAX_SOURCE_LENGTH) return null;
    const lines = block.src.split(/\r\n?|\n/);
    const open = OPEN.exec(lines[0]);
    if (!open || lines.length < 3) return null;
    const [marker] = open[1];
    const close = new RegExp(`^ {0,3}\\${marker}{${open[1].length},}[ \\t]*$`);
    if (!close.test(lines.at(-1))) return null;
    try {
      return JSON.parse(lines.slice(1, -1).join("\n"));
    } catch {
      return null;
    }
  }
  function inspectExcelTableBlock(block) {
    const table = readPayload(block);
    return isRecord(table) && isExcelTableId(table.id) ? { id: table.id, table: isSupported(table) ? table : null } : null;
  }
  function* tablesWithId(document2, id) {
    for (const block of document2.blocks) {
      const table = readPayload(block);
      if (isRecord(table) && table.id === id) yield { block, table };
    }
  }
  function findBlock(document2, id) {
    let match = null;
    for (const entry of tablesWithId(document2, id)) {
      if (match) return null;
      match = entry;
    }
    return match && isSupported(match.table) ? match : null;
  }
  function copyExcelTable(table, destinationMarkdown, { id, rowIds, columnIds }) {
    if (!isSupported(table) || !isExcelTableId(id) || id === table.id || !Array.isArray(rowIds) || rowIds.length !== table.rows.length || !Array.isArray(columnIds) || columnIds.length !== table.columns.length || ![...rowIds].every(isExcelTableId) || ![...columnIds].every(isExcelTableId)) return null;
    const originalRows = new Set(table.rows.map((row) => row.id));
    const originalColumns = new Set(table.columns);
    if (rowIds.some((key3) => originalRows.has(key3)) || columnIds.some((key3) => originalColumns.has(key3)) || !tablesWithId(segment(destinationMarkdown), id).next().done) return null;
    const copy = structuredClone(table);
    copy.id = id;
    copy.columns = [...columnIds];
    for (const [index, row] of copy.rows.entries()) row.id = rowIds[index];
    if (table.version === 2) {
      const copiedRows = new Map(table.rows.map((row, index) => [row.id, rowIds[index]]));
      const copiedColumns = new Map(table.columns.map((column, index) => [column, columnIds[index]]));
      for (const row of copy.rows) {
        for (const cell of row.cells) {
          if (!cell?.formula) continue;
          cell.formula.references = cell.formula.references.map((ref) => {
            const rowId = copiedRows.get(ref?.rowId);
            const columnId = copiedColumns.get(ref?.columnId);
            return rowId && columnId ? { rowId, columnId } : null;
          });
        }
      }
    }
    if (table.columnWidths !== void 0) {
      copy.columnWidths = Object.fromEntries(table.columns.flatMap((key3, index) => Object.hasOwn(table.columnWidths, key3) ? [[columnIds[index], table.columnWidths[key3]]] : []));
    }
    return serializeExcelTable(copy) === null ? null : copy;
  }
  function reorderExcelRows(table, rowIds) {
    if (!isSupported(table) || !Array.isArray(rowIds) || rowIds.length !== table.rows.length || new Set(rowIds).size !== rowIds.length) return null;
    const rowsById = new Map(table.rows.map((row) => [row.id, row]));
    const rows = Array.from(rowIds, (id) => rowsById.get(id));
    if (rows.includes(void 0)) return null;
    const positions3 = new Map(rowIds.map((id, index) => [id, index]));
    for (const [index, row] of table.rows.entries()) {
      const span = Math.max(1, ...row.cells.map((cell) => cell?.rowSpan ?? 1));
      const start = positions3.get(row.id);
      for (let offset = 1; offset < span; offset++) {
        if (rowIds[start + offset] !== table.rows[index + offset].id) return null;
      }
    }
    const result = remapExcelFormulas(table, { ...table, rows }, { reordered: true });
    return result && (table.version === 1 || serializeExcelTable(result) !== null) ? result : null;
  }
  function sortExcelRows(table, column, direction) {
    if (!isSupported(table) || !table.columns.includes(column) || direction !== 1 && direction !== -1) return null;
    const index = table.columns.indexOf(column);
    const calculation = table.version === 2 ? calculateExcelTable(table) : null;
    const rows = table.rows.slice(1).map((row, offset) => {
      const cell = row.cells[index];
      if (cell?.formula) {
        const result = calculation.getCell(offset + 1, index);
        const text2 = result.type === "error" ? "" : excelCalculatedDisplay(result);
        return { row, key: tableSortValue(text2, result.type === "text") };
      }
      const text = cell?.value?.type === "number" ? cell.value.raw : cell?.displayText ?? "";
      return { row, key: tableSortValue(text, cell?.value?.type === "text") };
    }).sort((a, b) => compareTableValues(a.key, b.key, direction)).map(({ row }) => row);
    if (rows.every((row, index2) => row === table.rows[index2 + 1])) return table;
    return reorderExcelRows(table, [table.rows[0].id, ...rows.map((row) => row.id)]);
  }
  function resizeExcelAxis(table, { axis, index, count, ids }) {
    if (axis !== "row" && axis !== "column" || !isSupported(table)) return { error: "invalid" };
    const byRow = axis === "row";
    const inserting = ids !== void 0;
    const oldIds = byRow ? table.rows.map((row) => row.id) : table.columns;
    if (!Number.isInteger(index) || !Number.isInteger(count) || count < 1 || index < 0 || index + (inserting ? 0 : count) > oldIds.length) return { error: "invalid" };
    const length = oldIds.length + (inserting ? count : -count);
    if (length === 0) return { error: "last" };
    if (!validSize(byRow ? length : table.rows.length, byRow ? table.columns.length : length)) {
      return { error: "limit" };
    }
    if (inserting && (!Array.isArray(ids) || ids.length !== count || ![...ids].every(isExcelTableId) || (/* @__PURE__ */ new Set([...oldIds, ...ids])).size !== length)) {
      return { error: "invalid" };
    }
    const spanKey = byRow ? "rowSpan" : "colSpan";
    const rows = [];
    for (const [y, row] of table.rows.entries()) {
      const cells = [...row.cells];
      for (const [x, cell] of cells.entries()) {
        if (!cell) continue;
        const start = byRow ? y : x;
        const span = cell[spanKey] ?? 1;
        const end = start + span;
        if (inserting && start < index && index < end) {
          cells[x] = { ...cell, [spanKey]: span + count };
        } else if (!inserting && start < index + count && index < end && (start < index || end > index + count)) {
          return { error: "merge" };
        }
      }
      if (!byRow) cells.splice(index, inserting ? 0 : count, ...Array(inserting ? count : 0).fill(null));
      rows.push({ ...row, cells });
    }
    const result = { ...table, rows };
    if (byRow) {
      const added = inserting ? ids.map((id) => ({ id, cells: Array(table.columns.length).fill(null) })) : [];
      rows.splice(index, inserting ? 0 : count, ...added);
    } else {
      const columns = [...table.columns];
      columns.splice(index, inserting ? 0 : count, ...ids ?? []);
      result.columns = columns;
      if (table.columnWidths) {
        const widths = { ...table.columnWidths };
        if (inserting) {
          const near = Math.min(index, oldIds.length - 1);
          const neighbor = [oldIds[near], oldIds[near - 1]].find((id) => id !== void 0 && Object.hasOwn(widths, id));
          if (neighbor !== void 0) {
            for (const id of ids) widths[id] = widths[neighbor];
          }
        } else {
          for (const id of oldIds.slice(index, index + count)) delete widths[id];
        }
        result.columnWidths = widths;
      }
    }
    const resized = remapExcelFormulas(table, withRows(result, rows), {
      removed: inserting ? void 0 : { axis, index, count }
    });
    return serializeExcelTable(resized) === null ? { error: "limit" } : { table: resized };
  }
  function withCellValue(cell, displayText, value) {
    const replacement = { ...cell, displayText, value };
    delete replacement.formula;
    if (cell?.displayText !== displayText || displayText === "" && value === null) delete replacement.richText;
    return replacement;
  }
  function editExcelCell(table, rowId, columnId, { displayText, value, formulaSource, richText }) {
    if (!isSupported(table) || typeof displayText !== "string" || !validValue(value)) return null;
    if (richText !== void 0 && (formulaSource !== void 0 || !validRichText(richText) || richText.map((line) => line.map((run) => run.text).join("")).join("\n") !== displayText)) return null;
    if (formulaSource !== void 0 && (typeof formulaSource !== "string" || !formulaSource.startsWith("=") || formulaSource.length > MAX_EXCEL_FORMULA_LENGTH || displayText !== "" || value !== null)) return null;
    const y = table.rows.findIndex((row2) => row2.id === rowId);
    const x = table.columns.indexOf(columnId);
    if (y < 0 || x < 0) return null;
    const row = table.rows[y];
    const cell = row.cells[x];
    if (cell === null) {
      for (let r = 0; r <= y; r++) {
        for (let c = 0; c <= x; c++) {
          const anchor = table.rows[r].cells[c];
          if (anchor && r + (anchor.rowSpan ?? 1) > y && c + (anchor.colSpan ?? 1) > x) return null;
        }
      }
    }
    const rows = [...table.rows];
    rows[y] = { ...row, cells: [...row.cells] };
    rows[y].cells[x] = withCellValue(cell, displayText, value);
    if (richText !== void 0) rows[y].cells[x].richText = richText;
    if (formulaSource !== void 0) rows[y].cells[x].formula = bindExcelFormula(table, formulaSource);
    const edited = withRows(table, rows);
    return serializeExcelTable(edited) === null ? null : edited;
  }
  function editExcelCellInput(table, rowId, columnId, input2, displayOptions) {
    if (typeof input2 !== "string" || !Array.isArray(table?.rows) || !Array.isArray(table?.columns)) return null;
    const row = table.rows.find((item) => item.id === rowId);
    const cell = row?.cells[table.columns.indexOf(columnId)];
    const textFormat = cell?.numberFormat?.replaceAll("\\", "") === "@";
    if (input2.startsWith("=") && !textFormat) {
      return editExcelCell(table, rowId, columnId, { displayText: "", value: null, formulaSource: input2 });
    }
    const escaped = input2.startsWith("'=");
    let displayText = escaped ? input2.slice(1) : input2;
    let value = !escaped && !textFormat && isExcelNumber(input2) ? { type: "number", raw: input2 } : null;
    if (displayOptions && cell?.numberFormat && (displayText || value)) {
      const result = value ? { type: "number", value: Number(value.raw) } : { type: "text", value: displayText };
      const formatted = formatExcelResult(result, cell, table.numberSeparators, displayOptions);
      if (formatted.supported) {
        if (!value && formatted.displayText !== displayText) value = { type: "text", raw: displayText };
        displayText = formatted.displayText;
      }
    }
    return editExcelCell(table, rowId, columnId, { displayText, value });
  }
  function validRange(table, { r0, r1, c0, c1 }) {
    return isSupported(table) && [r0, r1, c0, c1].every(Number.isInteger) && r0 >= 0 && c0 >= 0 && r1 >= r0 && c1 >= c0 && r1 < table.rows.length && c1 < table.columns.length;
  }
  function includesWholeMerges(table, { r0, r1, c0, c1 }) {
    for (let r = 0; r <= r1; r++) {
      for (let c = 0; c <= c1; c++) {
        const cell = table.rows[r].cells[c];
        if (!cell) continue;
        const lastRow = r + (cell.rowSpan ?? 1) - 1;
        const lastColumn = c + (cell.colSpan ?? 1) - 1;
        if (lastRow >= r0 && lastColumn >= c0 && (r < r0 || c < c0 || lastRow > r1 || lastColumn > c1)) return false;
      }
    }
    return true;
  }
  function clearExcelRange(table, range) {
    if (!validRange(table, range)) return null;
    const { r0, r1, c0, c1 } = range;
    let changed = false;
    const rows = table.rows.map((row, y) => {
      if (y < r0 || y > r1) return row;
      let cells;
      for (let x = c0; x <= c1; x++) {
        const cell = row.cells[x];
        if (!cell || !(cell.displayText || cell.value || cell.richText || cell.formula)) continue;
        cells ??= [...row.cells];
        cells[x] = withCellValue(cell, "", null);
      }
      if (!cells) return row;
      changed = true;
      return { ...row, cells };
    });
    return changed ? withRows(table, rows) : table;
  }
  function validClipboardGrid(cells, allowsFormula = false) {
    const width = cells?.[0]?.length;
    return Array.isArray(cells) && validSize(cells.length, width) && validGrid(cells.map((row, i) => ({ id: `r${i}`, cells: row })), width, allowsFormula);
  }
  function copiedValue(cell, result, separators, displayOptions) {
    const displayText = excelCalculatedDisplay(result, cell, separators, displayOptions);
    const value = result.type === "number" ? { type: "number", raw: String(result.value) } : { type: "text", raw: displayText };
    return { displayText, value };
  }
  function copyExcelRange(table, range, displayOptions) {
    if (!validRange(table, range) || !includesWholeMerges(table, range)) return null;
    const { r0, r1, c0, c1 } = range;
    const cells = table.rows.slice(r0, r1 + 1).map((row) => row.cells.slice(c0, c1 + 1));
    const formulas = cells.some((row) => row.some((cell) => cell?.formula));
    if (!validClipboardGrid(cells, formulas)) return null;
    const calculation = formulas || displayOptions ? calculateExcelTable(table) : null;
    const values = cells.map((row, r) => row.map((cell, c) => cell?.formula ? copiedValue(cell, calculation.getCell(r + r0, c + c0), table.numberSeparators, displayOptions) : cell && { displayText: displayOptions ? excelNumberDisplayCell(cell, calculation.getCell(r + r0, c + c0), table.numberSeparators, displayOptions).cell.displayText : cell.displayText, value: cell.value }));
    const data = JSON.stringify(formulas ? { version: 2, cells, values, r0, c0 } : { version: 1, cells });
    if (data.length > MAX_SOURCE_LENGTH) return null;
    return { data, text: clipboardTableText(values.map((row) => row.map((cell) => cell?.displayText ?? ""))) };
  }
  function pasteCopiedExcelRange(table, rowId, columnId, data, { valuesOnly = false } = {}) {
    if (typeof data !== "string" || data.length > MAX_SOURCE_LENGTH) return { error: "source" };
    let payload2;
    try {
      payload2 = JSON.parse(data);
    } catch {
      return { error: "source" };
    }
    const formulas = payload2?.version === 2;
    if (!formulas && payload2?.version !== 1 || !validClipboardGrid(payload2.cells, formulas)) return { error: "source" };
    const { cells, r0, c0, values } = payload2;
    if (!formulas) {
      return replaceExcelRange(table, rowId, columnId, cells.length, cells[0].length, valuesOnly, () => cells);
    }
    if (!isSupported(table) || !Number.isInteger(r0) || r0 < 0 || r0 + cells.length > MAX_ROWS || !Number.isInteger(c0) || c0 < 0 || c0 + cells[0].length > MAX_COLS || !validClipboardGrid(values) || values.length !== cells.length || values[0].length !== cells[0].length) {
      return { error: "source" };
    }
    const y = table.rows.findIndex((row) => row.id === rowId);
    const x = table.columns.indexOf(columnId);
    return replaceExcelRange(table, rowId, columnId, cells.length, cells[0].length, valuesOnly, () => valuesOnly ? values : cells.map((row, r) => row.map((cell, c) => cell?.formula ? {
      ...cell,
      formula: copyExcelFormula(table, cell.formula, r + r0, c + c0, r + y, c + x)
    } : cell)));
  }
  function fillExcelRange(table, range, direction) {
    if (!validRange(table, range) || !["down", "right"].includes(direction)) return { error: "source" };
    if (!includesWholeMerges(table, range)) return { error: "merge" };
    const { r0, r1, c0, c1 } = range;
    const down = direction === "down";
    if (down ? r0 === r1 : c0 === c1) return { table };
    const rows = [...table.rows];
    for (let r = r0; r <= r1; r++) {
      const cells = [...rows[r].cells];
      for (let c = c0; c <= c1; c++) {
        const from = table.rows[down ? r0 : r].cells[down ? c : c0];
        const to = cells[c];
        if ((from?.rowSpan ?? 1) !== (to?.rowSpan ?? 1) || (from?.colSpan ?? 1) !== (to?.colSpan ?? 1)) return { error: "merge" };
        cells[c] = from?.formula && (down ? r !== r0 : c !== c0) ? {
          ...from,
          formula: copyExcelFormula(table, from.formula, down ? r0 : r, down ? c : c0, r, c)
        } : from;
      }
      rows[r] = { ...rows[r], cells };
    }
    return { table: withRows(table, rows) };
  }
  function pasteExcelRange(table, rowId, columnId, block, { valuesOnly = false } = {}) {
    if (!block?.excel || !Array.isArray(block.rows) || block.truncated) return { error: "source" };
    return replaceExcelRange(table, rowId, columnId, block.rows.length, block.cols, valuesOnly, (ids) => excelTableFromPaste(block, ids)?.rows.map((row) => row.cells));
  }
  function pasteExcelTextRange(table, rowId, columnId, text) {
    if (text.length > MAX_SOURCE_LENGTH) return { error: "source" };
    const grid = parseClipboardTable(text, MAX_CELLS);
    const width = grid?.[0].length;
    if (!width || grid.some((row) => row.length !== width)) return { error: "source" };
    if (grid.length === 1 && width === 1) return { error: "single-cell" };
    return replaceExcelRange(table, rowId, columnId, grid.length, width, true, () => grid.map((row) => row.map((displayText) => displayText ? { displayText, value: null } : null)));
  }
  function replaceExcelRange(table, rowId, columnId, height, width, valuesOnly, readCells) {
    if (!isSupported(table)) return { error: "source" };
    const y = table.rows.findIndex((row) => row.id === rowId);
    const x = table.columns.indexOf(columnId);
    if (!validSize(height, width)) return { error: "source" };
    const bottom = y + height;
    const right = x + width;
    if (y < 0 || x < 0 || bottom > table.rows.length || right > table.columns.length) {
      return { error: "bounds" };
    }
    const covered = valuesOnly ? new Uint8Array(height * width) : null;
    for (let r = 0; r < bottom; r++) {
      for (let c = 0; c < right; c++) {
        const cell = table.rows[r].cells[c];
        if (!cell) continue;
        const endRow = r + (cell.rowSpan ?? 1);
        const endColumn = c + (cell.colSpan ?? 1);
        if (endRow > y && endColumn > x && (r < y || c < x || endRow > bottom || endColumn > right)) {
          return { error: "merge" };
        }
        if (!covered || r < y || c < x) continue;
        for (let ry = r; ry < endRow; ry++) {
          for (let cx = c; cx < endColumn; cx++) {
            if (ry !== r || cx !== c) covered[(ry - y) * width + cx - x] = 1;
          }
        }
      }
    }
    const source = readCells({
      id: table.id,
      rowIds: table.rows.slice(y, bottom).map((row) => row.id),
      columnIds: table.columns.slice(x, right)
    });
    if (!source) return { error: "source" };
    const rows = [...table.rows];
    for (const [offset, row] of source.entries()) {
      const destination = rows[y + offset];
      const cells = [...destination.cells];
      for (const [c, cell] of row.entries()) {
        if (!valuesOnly) {
          cells[x + c] = cell;
        } else if (covered[offset * width + c]) {
          if (cell?.displayText || cell?.value) return { error: "merge" };
        } else if (cell || cells[x + c]) {
          cells[x + c] = withCellValue(cells[x + c], cell?.displayText ?? "", cell?.value ?? null);
        }
      }
      rows[y + offset] = { ...destination, cells };
    }
    return { table: withRows(table, rows) };
  }
  function readExcelTable(markdown, id) {
    return isExcelTableId(id) ? findBlock(segment(markdown), id)?.table ?? null : null;
  }
  function serializeExcelTable(table, eol = "\n") {
    if (!isSupported(table) || !["\n", "\r\n", "\r"].includes(eol)) return null;
    const json = JSON.stringify(table, null, 2).replaceAll("\n", eol);
    const source = ["```mi-excel-table", json, "```"].join(eol);
    return source.length <= MAX_SOURCE_LENGTH ? source : null;
  }
  function replaceExcelTable(markdown, id, replacement) {
    if (!isExcelTableId(id) || replacement?.id !== id) return null;
    const document2 = segment(markdown);
    const match = findBlock(document2, id);
    if (!match) return null;
    const eol = match.block.src.match(/\r\n?|\n/)[0];
    const source = serializeExcelTable(replacement, eol);
    if (source === null) return null;
    match.block.src = source;
    return joinBlocks(document2);
  }

  // web/js/excel-number-context.js
  var opener = /^(`{3,}|~{3,})mi-excel-number-context[ \t]*$/;
  var maximum = 64 * 1024;
  function payload(block) {
    if (block.kind !== "code" || block.src.length > maximum) return null;
    const lines = block.src.split(/\r\n?|\n/), marker = opener.exec(lines[0]);
    if (!marker || lines.length < 3 || !new RegExp("^ {0,3}" + marker[1][0] + "{" + marker[1].length + ",}[ \\t]*$").test(lines.at(-1))) return null;
    try {
      const source = lines.slice(1, -1).join("\n"), value = JSON.parse(source);
      if (value && typeof value === "object" && (source.match(/"(?:\\.|[^"\\])*"\s*:/g) ?? []).length !== Object.keys(value).length)
        return { ...value, ambiguous: true };
      return value;
    } catch {
      return null;
    }
  }
  function valid(value) {
    return value && Object.getPrototypeOf(value) === Object.prototype && Object.keys(value).length === 3 && value.version === 1 && typeof value.tableId === "string" && /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(value.tableId) && [1900, 1904].includes(value.dateSystem);
  }
  function find(document2, tableId) {
    if (document2.blocks.some((block) => block.kind === "code" && opener.test(block.src.split(/\r\n?|\n/, 1)[0]) && typeof payload(block)?.tableId !== "string")) return { status: "unsupported", dateSystem: null };
    const matches = document2.blocks.flatMap((block) => {
      const value = payload(block);
      return value?.tableId === tableId ? [{ block, value }] : [];
    });
    if (!matches.length) return { status: "empty", dateSystem: null };
    if (matches.length !== 1 || matches[0].block.src.length > maximum || !valid(matches[0].value))
      return { status: "unsupported", dateSystem: null };
    return { status: "ready", dateSystem: matches[0].value.dateSystem, block: matches[0].block };
  }
  function readExcelNumberContext(markdown, tableId) {
    if (!readExcelTable(markdown, tableId)) return { status: "unsupported", dateSystem: null };
    const { status, dateSystem } = find(segment(markdown), tableId);
    return { status, dateSystem };
  }
  function excelNumberDisplayOptions(markdown, tableId) {
    const context = readExcelNumberContext(markdown, tableId);
    return { dateSystem: context.dateSystem ?? void 0, showFormatError: true, numberContextStatus: context.status };
  }
  function replaceExcelNumberContext(markdown, tableId, dateSystem) {
    if (!readExcelTable(markdown, tableId) || ![null, 1900, 1904].includes(dateSystem)) return null;
    const document2 = segment(markdown), entry = find(document2, tableId);
    if (entry.status === "unsupported") return null;
    const table = document2.blocks.find((block) => inspectExcelTableBlock(block)?.id === tableId);
    const eol = (entry.block ?? table).src.match(/\r\n?|\n/)[0];
    if (dateSystem === null) {
      if (entry.block) entry.block.src = "";
    } else {
      const src = ["```mi-excel-number-context", JSON.stringify({ version: 1, tableId, dateSystem }), "```"].join(eol);
      if (entry.block) entry.block.src = src;
      else {
        document2.blocks.splice(document2.blocks.indexOf(table) + 1, 0, { kind: "code", src, gap: table.gap });
        table.gap = eol.repeat(2);
      }
    }
    const updated = joinBlocks(document2), next = readExcelNumberContext(updated, tableId);
    return next.status === (dateSystem === null ? "empty" : "ready") ? updated : null;
  }
  function copyExcelNumberContext(markdown, source, destination) {
    const old = readExcelNumberContext(markdown, source.id), next = readExcelNumberContext(markdown, destination.id);
    if (source.id === destination.id || old.status === "unsupported" || next.status !== "empty") return null;
    return old.status === "empty" ? markdown : replaceExcelNumberContext(markdown, destination.id, old.dateSystem);
  }
  function isExcelNumberContextMetadata(markdown, block) {
    const value = payload(block);
    return !!valid(value) && block.src.length <= maximum && readExcelNumberContext(markdown, value.tableId).status === "ready";
  }
  function removeExcelNumberTable(markdown, tableId) {
    if (!readExcelTable(markdown, tableId)) return null;
    const context = readExcelNumberContext(markdown, tableId);
    const next = context.status === "ready" ? replaceExcelNumberContext(markdown, tableId, null) : markdown;
    if (next === null) return null;
    const document2 = segment(next), index = document2.blocks.findIndex((block2) => inspectExcelTableBlock(block2)?.table?.id === tableId);
    if (index < 0) return null;
    const block = document2.blocks[index];
    if (index > 0) document2.blocks[index - 1].gap += block.gap;
    else document2.pre += block.gap;
    document2.blocks.splice(index, 1);
    return joinBlocks(document2);
  }

  // web/js/note-format-core.js
  var NOTE_SIZE_PT_MIN = 4;
  var NOTE_SIZE_PT_MAX = 21;
  function noteSizeInPoints(value) {
    if (!/^\d{1,2}(?:\.\d{1,2})?$/.test(value)) return null;
    const pt = Number(value);
    return pt >= NOTE_SIZE_PT_MIN && pt <= NOTE_SIZE_PT_MAX ? pt : null;
  }
  var KEYS = {
    bold: "Ctrl+B",
    italic: "Ctrl+I",
    underline: "Ctrl+U",
    strike: "Ctrl+-",
    highlight: "Ctrl+Alt+H",
    clear: "Ctrl+Space",
    sizeUp: "Ctrl+Shift+.",
    sizeDown: "Ctrl+Shift+,",
    body: "Ctrl+Alt+0",
    h1: "Ctrl+Alt+1",
    h2: "Ctrl+Alt+2",
    h3: "Ctrl+Alt+3",
    bullet: "Ctrl+.",
    foldHere: "Ctrl+Shift+[",
    unfoldHere: "Ctrl+Shift+]"
  };
  function rgbToHex(css) {
    const m = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+))?\s*\)$/i.exec(String(css || "").trim());
    if (m) {
      if (m[4] !== void 0 && Number(m[4]) === 0) return "";
      return "#" + [m[1], m[2], m[3]].map((n) => Number(n).toString(16).padStart(2, "0")).join("");
    }
    return /^#[0-9a-f]{6}$/i.test(String(css || "").trim()) ? css.trim().toLowerCase() : "";
  }
  function presetIndex(css, presets2) {
    const hex3 = rgbToHex(css);
    return hex3 ? presets2.findIndex((p) => p.toLowerCase() === hex3) : -1;
  }
  function sizeIndex(px, sizes) {
    return sizes.findIndex((z) => Math.abs(z - px) < 0.5);
  }
  function stepSizeIndex(px, dir, sizes) {
    let i = sizes.findIndex((z) => z >= px - 0.5);
    if (i < 0) i = sizes.length - 1;
    return Math.max(0, Math.min(sizes.length - 1, i + dir));
  }
  function formatKeyAction(e, on) {
    if (!on) return null;
    const ctrl = e.ctrlKey || e.metaKey;
    if (!ctrl) return null;
    const code = e.code || "";
    const key3 = e.key || "";
    if (e.altKey && !e.shiftKey && /^[0-3]$/.test(key3)) return { type: "block", value: key3 };
    if (e.shiftKey && !e.altKey && (code === "BracketLeft" || code === "BracketRight")) {
      return { type: "fold", value: code === "BracketLeft" };
    }
    if (e.shiftKey && !e.altKey) {
      if (key3 === "." || key3 === ">" || code === "Period") return { type: "size", value: 1 };
      if (key3 === "," || key3 === "<" || code === "Comma") return { type: "size", value: -1 };
      if (key3 === "N" || key3 === "n") return { type: "clear" };
    }
    if (!e.altKey && !e.shiftKey) {
      if (key3 === " " || code === "Space") return { type: "clear" };
      if (key3 === "-" || code === "Minus") return { type: "strike" };
    }
    return null;
  }
  function tip(label, keys, on = true) {
    return keys && on ? `${label} · ${keys}` : label;
  }

  // web/js/journal-excerpt-links.js
  var SOURCE_PATH = String.raw`#/journal-source/(\d{4}-\d{2}-\d{2})/([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})/(\d{1,3})`;
  var journalSourceLink = new RegExp(`^${SOURCE_PATH}$`);

  // web/js/mdconv.js
  var SIZES = [11, 13, 15, 18, 22, 28];
  var BASE_PX = 15;
  var COLORS = ["#1f2430", "#d93025", "#e8710a", "#188038", "#1a73e8", "#7b1fa2", "#6b7280"];
  var HLS = ["#fff176", "#a5f3a5", "#a5d8ff", "#ffc9de", "#ffd8a8"];
  var LINK_HREF = /^(?:https?:|mailto:|onenote:|ftp:)[^\s<>"]*$/i;
  var LINK_TITLE = "Ctrl+클릭으로 열기";
  function markNoteLink(link) {
    link.dataset.md = "1";
    link.title = LINK_TITLE;
    return link;
  }
  var LINK_MD = /\[([^\[\]\n]+)\]\(((?:https?:|mailto:|onenote:|ftp:|#\/journal-source\/)[^\s()<>"]*)\)/gi;
  function markdownUrl(href) {
    return String(href).trim().replace(/[\s()<>*`|"\\]/g, (ch) => "%" + ch.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")).replace(/~~/g, "%7E%7E");
  }
  var esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  var WIKI_TOKEN = /\[\[[^\x00\[\]\\\r\n]+\]\]/g;
  var escAttr = (s) => esc(s).replace(/"/g, "&quot;").replace(/\r/g, "&#13;");
  function pointFontSize(value) {
    const pt = value?.endsWith("pt") ? noteSizeInPoints(value.slice(0, -2)) : null;
    return pt === null ? "" : `${pt}pt`;
  }
  function inlineToHtml(text, fileUrl) {
    const hold = [];
    const put = (html) => {
      hold.push(html);
      return `\0${hold.length - 1}\0`;
    };
    let s = text.replace(/\u0000/g, "");
    s = s.replace(/\\([\\*`~<>[\]!#\-.+_)|])/g, (_, c, offset, line) => put(
      c === "[" && line[offset + 2] === "[" ? "<span data-wiki-literal>[</span>" : esc(c)
    ));
    s = s.replace(new RegExp(`!\\[([^\\]]*)\\]\\((files\\/[^)\\s]+)\\)(${IMG_ATTR_RE})`, "g"), (_, alt, f, attr) => {
      const w = parseImgAttr(attr);
      const css = imgCssWidth(w);
      return put(`<img src="${escAttr(fileUrl(f))}" data-file="${escAttr(f)}" alt="${escAttr(alt)}"${w ? ` data-w="${w}"` : ""}${css ? ` style="width:${css}"` : ""}>`);
    });
    s = s.replace(/`([^`]+)`/g, (_, c) => put(`<code>${esc(c)}</code>`));
    s = s.replace(WIKI_TOKEN, (token) => put(esc(token)));
    s = s.replace(LINK_MD, (whole, label, url) => {
      const source = journalSourceLink.test(url);
      if (!source && !LINK_HREF.test(url)) return whole;
      const attrs = source ? 'tabindex="0" title="일지 원문 보기"' : `title="${LINK_TITLE}"`;
      return put(`<a href="${escAttr(url)}" data-md="1" ${attrs}>`) + label + put("</a>");
    });
    s = s.replace(/<(\/?)u>/gi, (_, c) => put(`<${c}u>`));
    s = s.replace(/<mark style="background:(#[0-9a-fA-F]{6})">/gi, (_, c) => put(`<mark${c.toLowerCase() === HLS[0] ? ' data-s="1"' : ""} style="background:${c}">`));
    s = s.replace(/<mark>/gi, () => put(`<mark style="background:${HLS[0]}">`));
    s = s.replace(/<\/mark>/gi, () => put("</mark>"));
    s = s.replace(/<span style="([^"]*)">/gi, (_, css) => {
      const color2 = /color:\s*(#[0-9a-fA-F]{6})/.exec(css);
      const value = /(?:^|;)\s*font-size:\s*([^;]+)\s*(?=;|$)/.exec(css)?.[1].trim();
      const size = /^\d{1,2}px$/.test(value) ? value : pointFontSize(value);
      const decl = [color2 && `color:${color2[1]}`, size && `font-size:${size}`].filter(Boolean).join(";");
      return put(decl ? `<span style="${decl}">` : "<span>");
    });
    s = s.replace(/<\/span>/gi, () => put("</span>"));
    s = esc(s).replace(/\*\*\*(.+?)\*\*\*/g, "<b><i>$1</i></b>").replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\*(.+?)\*/g, "<i>$1</i>").replace(/~~(.+?)~~/g, "<s>$1</s>");
    return s.replace(/\u0000(\d+)\u0000/g, (_, i) => hold[+i]);
  }
  var HEAD_RE2 = /^(#{1,3})[ \t]+(.*)$/;
  function listHtml(nodes, inl2, forceType) {
    let out = "";
    let i = 0;
    while (i < nodes.length) {
      const t = forceType || nodes[i].type;
      let items = "";
      while (i < nodes.length && (forceType || nodes[i].type === t)) {
        const n = nodes[i++];
        const body = inl2(n.text);
        const kids = n.kids.length ? listHtml(n.kids, inl2) : "";
        items += `<li${n.mark !== null && t === "ul" ? ` data-m="${n.mark}"` : ""}>${body || "<br>"}${kids}</li>`;
      }
      out += `<${t}>${items}</${t}>`;
    }
    return out;
  }
  var excelLength = (value) => !value || /[a-z]$/i.test(value) ? value : `${value}px`;
  function excelStyle(styles) {
    const declarations = Object.entries(styles).filter(([, value]) => value != null);
    return declarations.length ? ` style="${escAttr(declarations.map(([name, value]) => `${name}:${value}`).join(";"))}"` : "";
  }
  var excelStripes = {
    "horz-stripe": [2, 0],
    "vert-stripe": [2, 90],
    "diag-stripe": [2, 45],
    "reverse-diag-stripe": [2, 135],
    "diag-cross": [1.5, 45, 135],
    "thick-diag-cross": [2, 45, 135],
    "thin-horz-stripe": [1, 0],
    "thin-vert-stripe": [1, 90],
    "thin-diag-stripe": [1, 45],
    "thin-reverse-diag-stripe": [1, 135],
    "thin-horz-cross": [1, 0, 90],
    "thin-diag-cross": [1, 45, 135]
  };
  function excelFillStyles(fill2) {
    if (!fill2) return {};
    const { pattern, foreground } = fill2;
    if (Object.hasOwn(excelStripes, pattern)) {
      const [width, ...angles] = excelStripes[pattern];
      const layers = angles.map((angle) => `repeating-linear-gradient(${angle}deg, ${foreground} 0 ${width}px, transparent 0 4px)`);
      return { "background-image": layers.join(", ") };
    }
    if (pattern === "gray-50") {
      return {
        "background-image": `conic-gradient(${foreground} 25%, transparent 0 50%, ${foreground} 0 75%, transparent 0)`,
        "background-size": "2px 2px"
      };
    }
    const dotSize = { "gray-0625": "4px 4px", "gray-125": "4px 2px", "gray-25": "2px 2px", "gray-75": "2px 2px" };
    const colors = pattern === "gray-75" ? [foreground, "transparent"] : ["transparent", foreground];
    return {
      "background-image": `conic-gradient(at 1px 1px, ${colors[0]} 270deg, ${colors[1]} 0)`,
      "background-size": dotSize[pattern]
    };
  }
  function excelCellText(displayText, richText) {
    if (richText) {
      return richText.map((line) => line.map((run) => {
        const decoration2 = run.styles["text-underline-style"] === "double" ? { "text-decoration-style": "double" } : {};
        let text = `<span${excelStyle({ ...run.styles, ...decoration2 })}>${esc(run.text)}</span>`;
        if (run.script === "sup" || run.script === "sub") text = `<${run.script}>${text}</${run.script}>`;
        if (run.href) text = `<a href="${escAttr(run.href)}" data-md="1" title="${LINK_TITLE}">${text}</a>`;
        return text;
      }).join("")).join("<br>");
    }
    return esc(displayText).replace(/\r\n?|\n/g, "<br>");
  }
  function orientExcelText(html, rotation, layout) {
    const angle = Number(rotation);
    let orientation;
    if (layout?.toLowerCase() === "vertical-ideographic") {
      orientation = { "writing-mode": "vertical-rl", "text-orientation": "upright" };
    } else if (Math.abs(angle) === 90) {
      orientation = { "writing-mode": "vertical-rl", "text-orientation": "sideways", rotate: angle > 0 ? "180deg" : null };
    } else if (angle && Math.abs(angle) < 90) {
      orientation = { transform: `rotate(${-angle}deg)` };
    }
    return orientation ? `<span class="note-excel-oriented"${excelStyle(orientation)}>${html}</span>` : html;
  }
  function blocksExcelOverflow(cell) {
    if (!cell) return false;
    return !!(cell.displayText || cell.value || cell.fillPattern || cell.styles?.["background-color"] || (cell.rowSpan ?? 1) > 1 || (cell.colSpan ?? 1) > 1 || Object.entries(cell.styles ?? {}).some(([name, value]) => /^border(?:-|$)/.test(name) && !/\b(?:none|hidden)\b/i.test(value)));
  }
  var excelResizeHandle = '<span class="note-excel-resize" aria-hidden="true" title="끌어서 열 너비 조절"></span>';
  function excelGridHtml(table, displayOptions) {
    let formatWarning = "";
    if (table.version === 2 || table.rows.some((row) => row.cells.some((cell) => cell?.value?.type === "number" && cell.numberFormat))) {
      const calculation = calculateExcelTable(table);
      table = { ...table, rows: table.rows.map((row, y) => ({ ...row, cells: row.cells.map((cell, x) => {
        if (!cell || !cell.formula && !(cell.value?.type === "number" && cell.numberFormat)) return cell;
        const result = calculation.getCell(y, x);
        const view = excelNumberDisplayCell(cell, result, table.numberSeparators, displayOptions);
        formatWarning ||= view.warning ?? "";
        return view.cell;
      }) })) };
    }
    const width = table.columns.length;
    const covered = new Uint8Array(table.rows.length * width);
    const widths = table.columns.map((id) => excelLength(table.columnWidths?.[id]));
    const columns = widths.map((width2) => `<col${excelStyle({ width: width2 })}>`).join("");
    const hasColumnWidths = widths.map(Number.parseFloat).every((width2) => Number.isFinite(width2) && width2 > 0);
    const layout = hasColumnWidths ? ` data-excel-fixed${excelStyle({ width: `calc(${widths.join(" + ")})` })}` : "";
    const rows = table.rows.map((row, y) => {
      const cells = row.cells.map((cell, x) => {
        if (covered[y * width + x]) return "";
        const location3 = `tabindex="-1" data-excel-row="${row.id}" data-excel-column="${table.columns[x]}" data-excel-x="${x}"`;
        if (!cell) return `<td ${location3}>${excelResizeHandle}</td>`;
        const { rowSpan = 1, colSpan = 1, styles = {} } = cell;
        for (let r = y; r < y + rowSpan; r++) {
          covered.fill(1, r * width + x + (r === y ? 1 : 0), r * width + x + colSpan);
        }
        const dimensions = { width: excelLength(cell.width), height: excelLength(cell.height) };
        const alignment = /^(?:general)?$/i.test(styles["text-align"] ?? "") && cell.value?.type === "number" ? { "text-align": "right" } : {};
        const { displayText, richText } = cell;
        const runs = richText?.map((line) => line.map((run) => run.text).join("")).join("\n") === displayText ? richText : null;
        const { "mso-rotate": rotation, "layout-flow": layout2, "mso-text-control": textControl, ...renderedStyles } = styles;
        const cellStyles3 = { ...renderedStyles, ...alignment, ...excelFillStyles(cell.fillPattern) };
        if (runs) {
          delete cellStyles3["text-decoration"];
          delete cellStyles3["text-decoration-line"];
        } else if (styles["text-underline-style"] === "double") {
          cellStyles3["text-decoration-style"] = "double";
        }
        let text = orientExcelText(excelCellText(displayText, runs), rotation, layout2);
        if (hasColumnWidths && textControl?.toLowerCase() === "shrinktofit" && displayText && !/[\r\n]/.test(displayText) && !Number(rotation) && !layout2 && !/^(?:vertical|tb)/i.test(styles["writing-mode"] ?? "") && !/^(?:normal|pre-wrap|pre-line)$/i.test(styles["white-space"] ?? "")) {
          text = `<span class="note-excel-fit"><span>${text}</span></span>`;
        }
        const horizontal = cellStyles3["text-align"]?.toLowerCase() ?? "";
        const extendsLeft = horizontal === "center" || horizontal === "right";
        const rightLimit = horizontal === "right" ? 0 : horizontal === "center" ? width - x - 1 : /^(?:general|left|start)?$/.test(horizontal) ? cell.overflowRight ?? 0 : 0;
        if (hasColumnWidths && (extendsLeft || rightLimit) && rowSpan === 1 && colSpan === 1 && displayText.trim() && cell.value?.type !== "number" && !/[\r\n]/.test(displayText) && !textControl && !Number(rotation) && !layout2 && !/^(?:vertical|tb)/i.test(styles["writing-mode"] ?? "") && !/^(?:normal|pre-wrap|pre-line)$/i.test(styles["white-space"] ?? "")) {
          const spillInset = (direction, limit2) => {
            const spillWidths = [];
            for (let step = 1; step <= limit2; step++) {
              const next = x + direction * step;
              if (covered[y * width + next] || blocksExcelOverflow(row.cells[next])) break;
              spillWidths.push(widths[next]);
            }
            return spillWidths.length ? `calc(0px - ${spillWidths.join(" - ")})` : "0px";
          };
          const left = spillInset(-1, extendsLeft ? x : 0);
          const right = spillInset(1, Math.min(rightLimit, width - x - 1));
          if (extendsLeft || right !== "0px") {
            const clip = `inset(0 ${right} 0 ${left})`;
            const align = extendsLeft ? horizontal : void 0;
            const content = align ? `<span>${text}</span>` : text;
            text = `<span class="note-excel-overflow"${align ? ` data-align="${align}"` : ""}${excelStyle({ "clip-path": clip })}>${content}</span>`;
          }
        }
        return `<td ${location3} rowspan="${rowSpan}" colspan="${colSpan}"${excelStyle({ ...dimensions, ...cellStyles3 })}>${text}${excelResizeHandle}</td>`;
      }).join("");
      return `<tr${excelStyle({ height: excelLength(row.height) })}>${cells}</tr>`;
    }).join("");
    const warning = formatWarning ? ` data-excel-number-warning="${escAttr(formatWarning)}"` : "";
    return `<table class="note-excel-grid" aria-label="Excel 표"${layout}${warning} hidden><colgroup>${columns}</colgroup><tbody>${rows}</tbody></table>`;
  }
  function refreshExcelTableViews(root) {
    const blocks2 = root.querySelectorAll("[data-excel-id][data-raw]");
    const ids = /* @__PURE__ */ new Map();
    for (const block of blocks2) {
      const id = block.dataset.excelId;
      ids.set(id, ids.has(id) ? null : block);
    }
    for (const block of blocks2) {
      const table = block.querySelector(":scope > .note-excel-grid");
      if (!table) continue;
      const unique = ids.get(block.dataset.excelId) === block;
      table.hidden = !unique;
      block.querySelector(":scope > pre").hidden = unique;
      block.toggleAttribute("data-excel-visible", unique);
      block.title = unique && block._tableHistory ? "셀 편집 · F2 또는 더블클릭 | 셀 내용 지우기 · Delete" : "앱이 편집하지 않는 블록이에요. 파일에는 원문 그대로 남아요.";
    }
  }
  function rawHtml(b, at2, numberMarkdown) {
    const lines = b.src.split(/\r\n?|\n/);
    let inner2;
    let excelId = "";
    if (b.kind === "code") {
      const lang = (/^ {0,3}(?:`{3,}|~{3,})\s*(\S*)/.exec(lines[0]) || [])[1] || "";
      const body = lines.slice(1);
      if (body.length && /^ {0,3}(?:`{3,}|~{3,})\s*$/.test(body[body.length - 1])) body.pop();
      inner2 = `<pre>${lang ? `<span class="rb-tag">${esc(lang)}</span>` : ""}<code>${esc(body.join("\n"))}</code></pre>`;
      const excel = inspectExcelTableBlock(b);
      if (excel) {
        excelId = ` data-excel-id="${escAttr(excel.id)}"`;
        if (excel.table) inner2 += excelGridHtml(excel.table, excelNumberDisplayOptions(numberMarkdown, excel.id));
      }
    } else if (b.kind === "table") {
      const table = parseNoteTable(b.src);
      if (table) {
        const rowHtml = (row, tag) => Array.from(
          { length: table.width },
          (_, index) => `<${tag}>${esc(cellText(row.cells[index]))}</${tag}>`
        ).join("");
        const head = rowHtml(table.rows[0], "th");
        const body = table.rows.slice(1).map((row) => `<tr>${rowHtml(row, "td")}</tr>`).join("");
        inner2 = `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
      } else {
        inner2 = `<code class="rb-plain">${esc(b.src)}</code>`;
      }
    } else if (b.kind === "quote") {
      inner2 = `<blockquote>${lines.map((l) => esc(l.replace(/^ {0,3}> ?/, ""))).join("<br>")}</blockquote>`;
    } else if (b.kind === "hr") {
      inner2 = "<hr>";
    } else {
      inner2 = `<code class="rb-plain">${esc(b.src)}</code>`;
    }
    return `<div class="raw"${at2}${excelId} data-raw="1" data-k="${b.kind}" contenteditable="false" title="앱이 편집하지 않는 블록이에요. 파일에는 원문 그대로 남아요.">${inner2}</div>`;
  }
  function mdToHtml(md, fileUrl = (f) => f, journalExcerpt = false, numberMarkdown = md) {
    const seg = segment(md);
    const inl2 = (t) => inlineToHtml(t, fileUrl);
    const out = seg.blocks.map((b, k) => {
      const at2 = ` data-src="${escAttr(b.src)}" data-gap="${escAttr(b.gap)}" data-i="${k}"` + (k === 0 && seg.pre ? ` data-pre="${escAttr(seg.pre)}"` : "") + (k === seg.blocks.length - 1 ? ' data-end="1"' : "");
      if (b.kind === "h") {
        const m = HEAD_RE2.exec(b.src.replace(/\s+$/, ""));
        return `<h${m[1].length}${at2}>${inl2(m[2])}</h${m[1].length}>`;
      }
      if (b.kind === "p") {
        const spaces = b.src.match(/^(?: {2})*/)[0].length;
        const depth = spaces / STEP;
        const indent = depth ? ` data-indent="${depth}" style="--note-depth:${Math.min(depth, 10)}"` : "";
        return `<div${at2}${indent}>${inl2(b.src.trim())}</div>`;
      }
      if (b.kind === "list") {
        const tree = listTree(b.src);
        const marker = journalExcerpt && /^([ \t]*)(?:(\d+)[.)]|[-*+])/.exec(b.src);
        const depth = marker ? Math.floor(marker[1].replace(/\t/g, "  ").length / STEP) : 0;
        const indent = depth ? ` style="margin-inline-start:${22 * Math.min(depth, 10)}px"` : "";
        const number = marker && marker[2] && /^\d{1,9}$/.test(marker[2]) ? ` start="${marker[2]}"` : "";
        return listHtml(tree, inl2, tree[0].type).replace(/^<(ul|ol)>/, `<$1${at2}${indent}${number}>`);
      }
      return rawHtml(b, at2, numberMarkdown);
    });
    return out.join("") || "<div><br></div>";
  }
  function loadInto(root, md, fileUrl, journalExcerpt = false) {
    root.innerHTML = mdToHtml(md, fileUrl, journalExcerpt);
    refreshExcelTableViews(root);
    root.dataset.eol = md.match(/\r\n|\r|\n/)?.[0] || "\n";
    for (const n of root.children) {
      if (!n.hasAttribute("data-src") || n.hasAttribute("data-raw")) continue;
      const t = [];
      elementBlocks(n, t);
      n.setAttribute("data-sig", t.map((b) => b.text).join("\n\n"));
    }
  }
  function hex(c) {
    const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(c || "");
    if (!m) return /^#[0-9a-f]{6}$/i.test(c || "") ? c.toLowerCase() : null;
    if (m[4] !== void 0 && +m[4] === 0) return null;
    return "#" + [m[1], m[2], m[3]].map((v) => (+v).toString(16).padStart(2, "0")).join("");
  }
  function escPlain(text, linkLabel = false) {
    const escaped = text.replace(/\u00a0/g, " ").replace(/[\\*`~<]/g, "\\$&");
    return linkLabel ? escaped.replace(/[\[\]]/g, "\\$&") : escaped.replace(/!\[/g, "\\!\\[");
  }
  function escText(text, linkLabel) {
    if (linkLabel) return escPlain(text, true);
    let out = "", offset = 0;
    for (const match of text.matchAll(WIKI_TOKEN)) {
      const prefix2 = text.slice(offset, match.index);
      const escapes = prefix2.match(/\\+$/)?.[0].length || 0;
      out += escapes % 2 ? escPlain(prefix2.slice(0, -1)) + "\\" + match[0] : escPlain(prefix2) + match[0];
      offset = match.index + match[0].length;
    }
    return out + escPlain(text.slice(offset));
  }
  function inlineCodeMd(node2, linkLabel) {
    const text = node2.textContent;
    if (!text || text.includes("`")) return escText(text, linkLabel);
    const runs = [];
    function collect(parent, inheritedSize) {
      const size = pointFontSize(parent.style?.fontSize) || inheritedSize;
      for (const child of parent.childNodes) {
        if (child.nodeType === 1) {
          collect(child, size);
        } else if (child.nodeType === 3 && child.data) {
          const last = runs.at(-1);
          if (last?.size === size) last.text += child.data;
          else runs.push({ text: child.data, size });
        }
      }
    }
    collect(node2, "");
    return runs.map(({ text: text2, size }) => {
      const code = `\`${text2}\``;
      return size ? `<span style="font-size:${size}">${code}</span>` : code;
    }).join("");
  }
  function inl(node2, linkLabel = false) {
    let s = "";
    for (const n of node2.childNodes) {
      if (n.nodeType === 3) {
        s += escText(n.textContent, linkLabel);
        continue;
      }
      if (n.nodeType !== 1) continue;
      const t = n.tagName.toLowerCase();
      if (n.hasAttribute("data-wiki-literal") && n.textContent === "[") {
        s += "\\[";
        continue;
      }
      if (t === "br") {
        s += "\n";
        continue;
      }
      if (t === "img") {
        const f = n.getAttribute("data-file");
        if (f) s += `![${(n.getAttribute("alt") || "").replace(/[\]\n]/g, "")}](${f})${imgSuffix(n.getAttribute("data-w"))}`;
        continue;
      }
      if (t === "code") {
        s += inlineCodeMd(n, linkLabel);
        continue;
      }
      if (/^(ul|ol|div|p|h[1-6]|li)$/.test(t)) {
        s += inl(n, linkLabel);
        continue;
      }
      const href = t === "a" ? n.getAttribute("href") || "" : "";
      if (t === "a" && !LINK_HREF.test(href) && !journalSourceLink.test(href)) {
        s += inl(n, linkLabel);
        continue;
      }
      let inner2 = inl(n, linkLabel || Boolean(href));
      if (!inner2) continue;
      const st = n.style || {};
      const fw = st.fontWeight;
      if (t === "b" || t === "strong" || fw === "bold" || +fw >= 600) inner2 = `**${inner2}**`;
      if (t === "i" || t === "em" || st.fontStyle === "italic") inner2 = `*${inner2}*`;
      const deco = st.textDecorationLine || st.textDecoration || "";
      if (t === "s" || t === "strike" || t === "del" || deco.includes("line-through")) inner2 = `~~${inner2}~~`;
      if (t === "u" || deco.includes("underline")) inner2 = `<u>${inner2}</u>`;
      const bg = hex(st.backgroundColor);
      if (bg) {
        inner2 = bg === HLS[0] && !n.hasAttribute("data-s") ? `<mark>${inner2}</mark>` : `<mark style="background:${bg}">${inner2}</mark>`;
      }
      const col = hex(st.color);
      const fs = /^(\d{1,2})px$/.exec(st.fontSize)?.[1];
      const size = SIZES.includes(+fs) && +fs !== BASE_PX ? st.fontSize : pointFontSize(st.fontSize);
      const css = [];
      if (col && COLORS.includes(col) && col !== COLORS[0]) css.push(`color:${col}`);
      if (size) css.push(`font-size:${size}`);
      if (css.length) inner2 = `<span style="${css.join(";")}">${inner2}</span>`;
      if (href) inner2 = `[${inner2}](${markdownUrl(href)})`;
      s += inner2;
    }
    return s;
  }
  var LINE_START = /^(#{1,6}(?:\s|$)|[-+](?:\s|$)|-{3,}\s*$|_{3,}\s*$|[>|])/;
  function paragraphText(raw) {
    const lines = raw.split("\n").map((l) => l.replace(/^\s+|\s+$/g, ""));
    return lines.filter((l, i) => l || i > 0 && i < lines.length - 1).map((l) => LINE_START.test(l) ? "\\" + l : l.replace(/^(\d+)([.)])(\s|$)/, "$1\\$2$3")).join("\n");
  }
  var MARK_VALUES = [" ", "x", "*", "!"];
  function itemText(li) {
    const body = document.createElement("div");
    const subs = [];
    for (const c of li.childNodes) {
      if (c.nodeType === 1 && /^(UL|OL)$/.test(c.tagName)) subs.push(c);
      else body.append(c.cloneNode(true));
    }
    const text = inl(body).replace(/\s*\n\s*/g, " ").trim();
    return { text: /^\[[ xX*!]\](\s|$)/.test(text) ? "\\" + text : text, subs };
  }
  function listLines(list, depth, out) {
    const ordered = list.tagName === "OL";
    let i = 0;
    for (const li of list.children) {
      if (/^(UL|OL)$/.test(li.tagName)) {
        listLines(li, depth + 1, out);
        continue;
      }
      if (li.tagName !== "LI") continue;
      i++;
      const { text, subs } = itemText(li);
      const m = li.getAttribute("data-m");
      const mark2 = !ordered && MARK_VALUES.includes(m) ? `[${m}] ` : "";
      out.push((" ".repeat(depth * 2) + (ordered ? `${i}. ` : "- ") + mark2 + text).replace(/\s+$/, ""));
      subs.forEach((s) => listLines(s, depth + 1, out));
    }
  }
  var BLOCK_CHILD = /^(div|p|h[1-6]|ul|ol)$/i;
  function elementBlocks(n, out) {
    const t = n.tagName.toLowerCase();
    if (/^h[1-6]$/.test(t)) {
      const text = inl(n).replace(/\s*\n\s*/g, " ").trim();
      if (text) out.push({ text: "#".repeat(Math.min(+t[1], 3)) + " " + text });
    } else if (t === "ul" || t === "ol") {
      const lines = [];
      listLines(n, 0, lines);
      if (lines.length) out.push({ text: lines.join("\n"), list: true });
    } else if ([...n.children].some((c) => BLOCK_CHILD.test(c.tagName))) {
      blocks(n, out);
    } else {
      const text = paragraphText(inl(n));
      if (text.trim()) {
        const depth = Number(n.dataset.indent) || 0;
        const prefix2 = " ".repeat(depth * STEP);
        out.push({ text: prefix2 ? text.replace(/^/gm, prefix2) : text });
      }
    }
  }
  var BLOCK_TAG = /^(div|p|h[1-6]|ul|ol|blockquote|pre|table)$/;
  function blocks(root, out, top = false) {
    let loose = [];
    const flushLoose = () => {
      const wrap = document.createElement("div");
      loose.forEach((n) => wrap.append(n.cloneNode(true)));
      loose = [];
      const text = paragraphText(inl(wrap));
      if (text.trim()) out.push({ text });
    };
    for (const n of root.childNodes) {
      const t = n.nodeType === 1 ? n.tagName.toLowerCase() : "";
      if (!t || !BLOCK_TAG.test(t)) {
        loose.push(n);
        continue;
      }
      flushLoose();
      if (!top) {
        elementBlocks(n, out);
        continue;
      }
      const src = n.getAttribute("data-src");
      if (src !== null && n.hasAttribute("data-raw")) {
        out.push({ text: src, el: n, end: true, original: true });
        continue;
      }
      const mine = [];
      elementBlocks(n, mine);
      if (src !== null && n.getAttribute("data-sig") === mine.map((b) => b.text).join("\n\n")) {
        out.push({ text: src, el: n, end: true, original: true });
      } else {
        mine.forEach((b, k) => out.push({ ...b, el: n, end: k === mine.length - 1 }));
      }
    }
    flushLoose();
  }
  function assemble(pieces, root) {
    if (!pieces.length) return "";
    const num = (e, a) => e && e.hasAttribute(a) ? +e.getAttribute(a) : NaN;
    let res = "";
    const eol = root.dataset?.eol || "\n";
    const first = pieces[0].el;
    if (first && num(first, "data-i") === 0 && first.hasAttribute("data-pre")) res += first.getAttribute("data-pre");
    pieces.forEach((p, k) => {
      res += p.original ? p.text : p.text.replace(/\n/g, eol);
      const nx = pieces[k + 1];
      const el4 = p.el;
      const keep = el4 && p.end && el4.hasAttribute("data-gap");
      if (!nx) res += keep && el4.hasAttribute("data-end") ? el4.getAttribute("data-gap") : eol;
      else res += keep && nx.el && nx.el !== el4 && num(nx.el, "data-i") === num(el4, "data-i") + 1 ? el4.getAttribute("data-gap") : eol + eol;
    });
    return res;
  }
  function htmlToMd(root) {
    const pieces = [];
    blocks(root, pieces, true);
    return assemble(pieces, root);
  }

  // web/js/note-table-range.js
  var PAYLOAD_TYPE = "application/x-mi-planner-cells";
  var RICH = /\*|~~|`|<u>|<mark|<span |\\[\\*`~<\[]/;
  var isRichCell = (source) => RICH.test(cellText(source));
  function cellHtml(source) {
    return cellText(source).split("\n").map((line) => inlineToHtml(line, (file) => file)).join("<br>");
  }
  var ENTITIES = { "&lt;": "<", "&gt;": ">", "&quot;": '"', "&amp;": "&" };
  function cellPlain(source) {
    const text = cellText(source);
    if (!RICH.test(text)) return text;
    return cellHtml(source).replace(/<br>/g, "\n").replace(/<[^>]*>/g, "").replace(/&(?:lt|gt|quot|amp);/g, (e) => ENTITIES[e]);
  }
  var escapeHtml = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  var normalizeRange = (a, b) => ({
    r0: Math.min(a[0], b[0]),
    r1: Math.max(a[0], b[0]),
    c0: Math.min(a[1], b[1]),
    c1: Math.max(a[1], b[1])
  });
  var isSingleCell = (rc) => rc.r0 === rc.r1 && rc.c0 === rc.c1;
  function rangeSources(table, rc) {
    const out = [];
    for (let r = rc.r0; r <= rc.r1; r++) {
      const row = table.rows[r];
      const line = [];
      for (let c = rc.c0; c <= rc.c1; c++) line.push(row?.cells[c] ?? "");
      out.push(line);
    }
    return out;
  }
  function rangeToTsv(table, rc) {
    return clipboardTableText(rangeSources(table, rc).map((row) => row.map(cellPlain)));
  }
  function rangeToHtml(table, rc) {
    const rows = rangeSources(table, rc).map((row) => {
      const cells = row.map((source, index) => {
        const align = /^:?-+:$/.test(table.alignments[rc.c0 + index] || "") ? table.alignments[rc.c0 + index].startsWith(":") ? "center" : "right" : "";
        const inner2 = RICH.test(cellText(source)) ? cellHtml(source).replace(/<mark /g, "<span ").replace(/<\/mark>/g, "</span>") : escapeHtml(cellText(source)).replace(/\n/g, "<br>");
        return "<td" + (align ? ` style="text-align:${align}"` : "") + ">" + inner2 + "</td>";
      });
      return "<tr>" + cells.join("") + "</tr>";
    });
    return "<table><tbody>" + rows.join("") + "</tbody></table>";
  }
  function rangeToPayload(table, rc) {
    return JSON.stringify({ v: 1, rows: rangeSources(table, rc) });
  }
  function parsePayload(text) {
    try {
      const data = JSON.parse(text);
      if (data?.v === 1 && Array.isArray(data.rows) && data.rows.length && data.rows.every((row) => Array.isArray(row) && row.every((v) => typeof v === "string"))) {
        return data.rows;
      }
    } catch {
    }
    return null;
  }
  function clearRange(table, rc) {
    let changed = false;
    for (let r = rc.r0; r <= rc.r1; r++) {
      for (let c = rc.c0; c <= rc.c1; c++) changed = setTableCellSource(table, r, c, "") || changed;
    }
    return changed;
  }
  function pasteSources(table, r, c, grid) {
    const cols = Math.max(...grid.map((row) => row.length));
    let changed = growTable(table, r, c, grid.length, cols);
    grid.forEach((row, dr) => row.forEach((source, dc) => {
      changed = setTableCellSource(table, r + dr, c + dc, source) || changed;
    }));
    return changed;
  }
  function pasteIntoRange(table, rc, grid) {
    if (grid.length === 1 && grid[0].length === 1 && !isSingleCell(rc)) {
      let changed = false;
      for (let r = rc.r0; r <= rc.r1; r++) for (let c = rc.c0; c <= rc.c1; c++) changed = setTableCellSource(table, r, c, grid[0][0]) || changed;
      return changed;
    }
    return pasteSources(table, rc.r0, rc.c0, grid);
  }
  function fillDown(table, rc) {
    const fromRow = rc.r1 > rc.r0 ? rc.r0 : rc.r0 - 1;
    if (fromRow < 0) return false;
    let changed = false;
    for (let r = fromRow === rc.r0 ? rc.r0 + 1 : rc.r0; r <= rc.r1; r++) {
      for (let c = rc.c0; c <= rc.c1; c++) changed = setTableCellSource(table, r, c, table.rows[fromRow].cells[c] ?? "") || changed;
    }
    return changed;
  }
  function fillRight(table, rc) {
    const fromCol = rc.c1 > rc.c0 ? rc.c0 : rc.c0 - 1;
    if (fromCol < 0) return false;
    let changed = false;
    for (let r = rc.r0; r <= rc.r1; r++) {
      const value = table.rows[r].cells[fromCol] ?? "";
      for (let c = fromCol === rc.c0 ? rc.c0 + 1 : rc.c0; c <= rc.c1; c++) changed = setTableCellSource(table, r, c, value) || changed;
    }
    return changed;
  }
  var nextSortDirection = (current) => current === 1 ? -1 : current === -1 ? 0 : 1;
  function restoreRowOrder(table, original) {
    const body = table.rows.slice(1);
    const known = original.filter((row) => body.includes(row));
    const extra = body.filter((row) => !original.includes(row));
    const ordered = [...known, ...extra];
    if (ordered.every((row, index) => row === body[index])) return false;
    table.rows.splice(1, body.length, ...ordered);
    return true;
  }
  var clamp2 = (value, low, high) => Math.min(Math.max(value, low), high);
  function moveCursor([r, c], key3, { rows, cols }, ctrl = false) {
    if (key3 === "ArrowUp") return [ctrl ? 0 : clamp2(r - 1, 0, rows - 1), c];
    if (key3 === "ArrowDown") return [ctrl ? rows - 1 : clamp2(r + 1, 0, rows - 1), c];
    if (key3 === "ArrowLeft") return [r, ctrl ? 0 : clamp2(c - 1, 0, cols - 1)];
    if (key3 === "ArrowRight") return [r, ctrl ? cols - 1 : clamp2(c + 1, 0, cols - 1)];
    if (key3 === "Home") return ctrl ? [0, 0] : [r, 0];
    if (key3 === "End") return ctrl ? [rows - 1, cols - 1] : [r, cols - 1];
    return [r, c];
  }
  function tabTarget([r, c], { rows, cols }, back = false) {
    if (back) return c > 0 ? { pos: [r, c - 1] } : r > 0 ? { pos: [r - 1, cols - 1] } : { pos: [r, c] };
    if (c < cols - 1) return { pos: [r, c + 1] };
    if (r < rows - 1) return { pos: [r + 1, 0] };
    return { pos: [r, c], append: true };
  }

  // web/js/excel-clipboard.js
  var EXCEL_HTML_NS = "urn:schemas-microsoft-com:office:excel";
  function unwrapClipboardHtml(input2) {
    const header = /^\uFEFF?Version:\d+(?:\.\d+)?\r?\n(?:[A-Za-z]+:[^\r\n]*\r?\n)*/i.exec(input2.slice(0, 8192));
    if (!header) return input2;
    const field2 = (name) => Number(new RegExp("^" + name + ":(-?\\d+)[ \\t]*\\r?$", "mi").exec(header[0])?.[1]);
    const start = field2("StartHTML");
    const end = field2("EndHTML");
    if (Number.isNaN(start) && Number.isNaN(end)) return input2;
    const encoder = new TextEncoder();
    const headerBytes = encoder.encode(header[0]).length;
    if (start === -1 && end === -1) return input2.slice(header[0].length).split("\0", 1)[0];
    const bytes = encoder.encode(input2);
    if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < headerBytes || end <= start || end > bytes.length) {
      return "";
    }
    try {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes.subarray(start, end)).replace(/\0+$/, "");
    } catch {
      return "";
    }
  }
  var entities = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  var escapeHtml2 = (value) => value.replace(/[&<>"']/g, (char) => entities[char]);
  function cssAttribute(styles) {
    return styles.length ? ' style="' + escapeHtml2(styles.join(";")) + '"' : "";
  }
  var cellStyles = (styles = {}) => Object.entries(styles).flatMap(([name, value]) => isExcelStyle(name, value) ? [name + ":" + value] : []);
  var dimension2 = (value) => isExcelDimension(value) ? /[a-z]$/i.test(value) ? value : value + "px" : "";
  function officeCssString(value) {
    if (!value) return "";
    if (/^"(?:\\[^\r\n\f]|[^"\\\r\n\f])*"$/.test(value)) return value;
    if (/^'(?:\\[^\r\n\f]|[^'\\\r\n\f])*'$/.test(value)) return value;
    return '"' + value.replace(/\\[^\r\n\f]|\\|["\r\n\f]/g, (token) => {
      if (token.length > 1) return token;
      if (token === "\\") return "\\\\";
      if (token === '"') return '\\"';
      return "\\" + token.charCodeAt(0).toString(16) + " ";
    }) + '"';
  }
  var lineBreak = '<br style="mso-data-placement:same-cell">';
  var clipboardLine = (text) => escapeHtml2(text).replace(/^ +| {2,}| +$/g, (spaces) => '<span style="mso-spacerun:yes">' + "&nbsp;".repeat(spaces.length) + "</span>");
  var multiline = (text) => text.split(/\r\n?|\n/).map(clipboardLine).join(lineBreak);
  function cellHtml2(cell, rowSpan, colSpan) {
    if (!cell) return "<td></td>";
    const styles = cellStyles(cell.styles);
    const { displayText, value, richText, numberFormat, fillPattern } = cell;
    const width = dimension2(cell.width);
    const height = dimension2(cell.height);
    if (width) styles.push("width:" + width);
    if (height) styles.push("height:" + height);
    if (fillPattern) {
      styles.push("mso-pattern:" + fillPattern.foreground + " " + fillPattern.pattern);
    }
    const isNumber = value?.type === "number" && isExcelNumber(value.raw);
    const isText = value?.type === "text";
    const literal2 = isText || !isNumber && /^[=+@-]/.test(displayText.trimStart());
    if (numberFormat && (isNumber || isText || !displayText)) {
      styles.push("mso-number-format:" + officeCssString(numberFormat));
    } else if (!isNumber && (displayText || isText)) {
      styles.push('mso-number-format:"\\@"');
    }
    const type = isNumber ? ' x:num="' + escapeHtml2(value.raw) + '"' : literal2 ? ' x:str="' + escapeHtml2(value?.raw ?? displayText) + '"' : "";
    const merge = (rowSpan > 1 ? ' rowspan="' + rowSpan + '"' : "") + (colSpan > 1 ? ' colspan="' + colSpan + '"' : "");
    const runsMatch = richText?.map((line) => line.map((run) => run.text).join("")).join("\n") === displayText;
    const content = runsMatch ? richText.map((line) => line.map((run) => {
      let text = "<span" + cssAttribute(cellStyles(run.styles)) + ">" + clipboardLine(run.text) + "</span>";
      if (run.script === "sup" || run.script === "sub") text = "<" + run.script + ">" + text + "</" + run.script + ">";
      if (run.href) text = '<a href="' + escapeHtml2(run.href) + '">' + text + "</a>";
      return text;
    }).join("")).join(lineBreak) : multiline(displayText);
    return "<td" + merge + type + cssAttribute(styles) + ">" + content + "</td>";
  }
  function formatExcelClipboardHtml(table, { r0, r1, c0, c1 }, displayOptions) {
    const calculation = table.version === 2 || displayOptions ? calculateExcelTable(table) : null;
    const columns = table.columns.slice(c0, c1 + 1).map((key3) => {
      const width2 = dimension2(table.columnWidths?.[key3]);
      return "<col" + cssAttribute(width2 ? ["width:" + width2] : []) + ">";
    });
    const rows = [];
    const width = c1 - c0 + 1;
    const covered = new Uint8Array((r1 - r0 + 1) * width);
    for (let r = r0; r <= r1; r++) {
      const height = dimension2(table.rows[r].height);
      const cells = [];
      for (let c = c0; c <= c1; c++) {
        if (covered[(r - r0) * width + c - c0]) continue;
        let cell = table.rows[r].cells[c];
        if ((cell?.formula || displayOptions && cell?.value?.type === "number" && cell.numberFormat) && calculation) {
          const result = calculation.getCell(r, c);
          cell = excelNumberDisplayCell(cell, result, table.numberSeparators, displayOptions).cell;
          if (cell.formula && result.type !== "number" && result.type !== "blank") {
            cell = { ...cell, value: { type: "text", raw: cell.displayText } };
          }
        }
        const rowSpan = cell?.rowSpan ?? 1;
        const colSpan = cell?.colSpan ?? 1;
        for (let y = r; y < r + rowSpan; y++) {
          const start = (y - r0) * width + c - c0;
          covered.fill(1, start, start + colSpan);
        }
        cells.push(cellHtml2(cell, rowSpan, colSpan));
      }
      rows.push("<tr" + cssAttribute(height ? ["height:" + height] : []) + ">" + cells.join("") + "</tr>");
    }
    const separators = table.numberSeparators;
    const styles = [];
    if (separators?.decimal) styles.push("mso-displayed-decimal-separator:" + officeCssString(separators.decimal));
    if (separators?.thousands) styles.push("mso-displayed-thousand-separator:" + officeCssString(separators.thousands));
    return '<html xmlns:x="' + EXCEL_HTML_NS + '"><head><meta charset="utf-8"><meta name="ProgId" content="Excel.Sheet"></head><body><!--StartFragment--><table xmlns:x="' + EXCEL_HTML_NS + '"' + cssAttribute(styles) + "><colgroup>" + columns.join("") + "</colgroup><tbody>" + rows.join("") + "</tbody></table><!--EndFragment--></body></html>";
  }
  function writeExcelClipboard(clipboard, table, range, contents, displayOptions) {
    const html = formatExcelClipboardHtml(table, range, displayOptions);
    clipboard.setData("text/plain", contents.text);
    clipboard.setData(EXCEL_RANGE_TYPE, contents.data);
    clipboard.setData("text/html", html);
  }
  function onRangeCopy({ clipboardData, table, range, displayOptions }) {
    if (!clipboardData) return { error: "clipboard" };
    const contents = table && copyExcelRange(table, range, displayOptions);
    if (!contents) return { error: "source" };
    try {
      writeExcelClipboard(clipboardData, table, range, contents, displayOptions);
    } catch {
      return { error: "clipboard" };
    }
    return true;
  }

  // web/js/paste-html.js
  var PASTE_LIMITS = { cells: 1e4, rows: 1e3, cols: 60 };
  var PASTE_IMAGE_LIMIT = 30;
  var VOID = /* @__PURE__ */ new Set(["br", "col", "hr", "img", "meta", "link", "input", "wbr", "area", "base", "param", "source", "track"]);
  var RAW_TEXT = /* @__PURE__ */ new Set(["style", "script"]);
  var CELL = /* @__PURE__ */ new Set(["td", "th"]);
  var ROW_GROUP = /* @__PURE__ */ new Set(["thead", "tbody", "tfoot"]);
  var CLOSES = {
    td: ["td", "th"],
    th: ["td", "th"],
    tr: ["td", "th", "tr"],
    thead: ["td", "th", "tr", "thead", "tbody", "tfoot"],
    tbody: ["td", "th", "tr", "thead", "tbody", "tfoot"],
    tfoot: ["td", "th", "tr", "thead", "tbody", "tfoot"],
    li: ["li"],
    p: ["p"],
    option: ["option"]
  };
  var SCOPE = { td: "table", th: "table", tr: "table", thead: "table", tbody: "table", tfoot: "table", li: "ul|ol", p: "" };
  var NAMED = {
    nbsp: " ",
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    copy: "©",
    reg: "®",
    deg: "°",
    plusmn: "±",
    times: "×",
    middot: "·",
    hellip: "…",
    ndash: "–",
    mdash: "—",
    ensp: " ",
    emsp: " ",
    thinsp: " ",
    lsquo: "‘",
    rsquo: "’",
    ldquo: "“",
    rdquo: "”",
    bull: "•",
    micro: "µ",
    le: "≤",
    ge: "≥",
    ne: "≠",
    rarr: "→",
    larr: "←",
    uarr: "↑",
    darr: "↓",
    alpha: "α",
    beta: "β",
    mu: "μ",
    sigma: "σ",
    Delta: "Δ",
    delta: "δ",
    Omega: "Ω"
  };
  function decodeEntities(text) {
    return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]*);/gi, (whole, name) => {
      if (name[0] === "#") {
        const code = name[1].toLowerCase() === "x" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
        return code > 0 && code <= 1114111 ? String.fromCodePoint(code) : whole;
      }
      return NAMED[name] ?? NAMED[name.toLowerCase()] ?? whole;
    });
  }
  function readAttributes(source) {
    const attrs = {};
    const re = /([^\s=/>"']+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
    let match;
    while (match = re.exec(source)) {
      attrs[match[1].toLowerCase()] = decodeEntities(match[2] ?? match[3] ?? match[4] ?? "");
    }
    return attrs;
  }
  function parseHtml(html) {
    const root = { tag: "#root", attrs: {}, children: [], parent: null };
    let current = root;
    let styles = "";
    const tagRe = /<!--[\s\S]*?-->|<![^>]*>|<\/\s*([a-z][^\s>/]*)\s*>|<([a-z][^\s>/]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/gi;
    let last = 0;
    const addText = (text) => {
      if (text) current.children.push({ text: decodeEntities(text), parent: current });
    };
    const inScope = (tag, scopeTags) => {
      for (let node2 = current; node2 && node2.tag !== "#root"; node2 = node2.parent) {
        if (node2.tag === tag) return node2;
        if (scopeTags && scopeTags.split("|").includes(node2.tag)) return null;
      }
      return null;
    };
    let match;
    while (match = tagRe.exec(html)) {
      addText(html.slice(last, match.index));
      last = tagRe.lastIndex;
      if (match[1]) {
        const name2 = match[1].toLowerCase();
        const open = inScope(name2, "");
        if (open) current = open.parent;
        continue;
      }
      if (!match[2]) continue;
      const name = match[2].toLowerCase();
      const attrs = readAttributes(match[3] || "");
      const selfClosed = /\/\s*$/.test(match[3] || "");
      if (RAW_TEXT.has(name)) {
        const close = new RegExp("</" + name + "\\s*>", "i");
        const rest = html.slice(last);
        const end = close.exec(rest);
        const body = end ? rest.slice(0, end.index) : rest;
        if (name === "style") styles += "\n" + body;
        last += end ? end.index + end[0].length : rest.length;
        tagRe.lastIndex = last;
        continue;
      }
      for (const closing of CLOSES[name] || []) {
        const open = inScope(closing, SCOPE[name]);
        if (open) {
          current = open.parent;
          break;
        }
      }
      const node2 = { tag: name, attrs, children: [], parent: current };
      current.children.push(node2);
      if (!VOID.has(name) && !selfClosed) current = node2;
    }
    addText(html.slice(last));
    return { root, styles };
  }
  function* walk(node2) {
    yield node2;
    for (const child of node2.children || []) yield* walk(child);
  }
  var textOf = (node2) => node2.text ?? (node2.children || []).map(textOf).join("");
  function parseDeclarations(css) {
    const out = {};
    const declarations = css.match(/(?:\\[\s\S]|"(?:(?:\\[\s\S])|[^"\\])*"|'(?:(?:\\[\s\S])|[^'\\])*'|[^;"'\\])+/g) || [];
    for (const part of declarations) {
      const at2 = part.indexOf(":");
      if (at2 < 0) continue;
      const name = part.slice(0, at2).trim().toLowerCase();
      const value = part.slice(at2 + 1).replace(/\s*!important\s*$/i, "").trim();
      if (name) out[name] = value;
    }
    return out;
  }
  function parseStyleSheet(css) {
    const rules = [];
    const clean = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/<!--|-->/g, "");
    const re = /([^{}@]+)\{([^{}]*)\}/g;
    let match;
    while (match = re.exec(clean)) {
      const decl = parseDeclarations(match[2]);
      for (const selector of match[1].split(",")) {
        const m = /^\s*([a-z][a-z0-9]*)?((?:\.[\w-]+)*)\s*$/i.exec(selector);
        if (!m || !m[1] && !m[2]) continue;
        rules.push({ tag: m[1]?.toLowerCase() || "", classes: m[2].split(".").filter(Boolean), decl });
      }
    }
    return rules;
  }
  function styleOf(node2, rules = []) {
    if (!node2.attrs) return {};
    if (node2.style) return node2.style;
    const classes = (node2.attrs.class || "").split(/\s+/).filter(Boolean);
    const merged = {};
    for (const rule of rules) {
      if (rule.tag && rule.tag !== node2.tag) continue;
      if (!rule.classes.length && rule.tag) Object.assign(merged, rule.decl);
    }
    for (const rule of rules) {
      if (!rule.classes.length) continue;
      if (rule.tag && rule.tag !== node2.tag) continue;
      if (rule.classes.every((name) => classes.includes(name))) Object.assign(merged, rule.decl);
    }
    if (node2.attrs.style) Object.assign(merged, parseDeclarations(node2.attrs.style));
    if (node2.attrs.align && !merged["text-align"]) merged["text-align"] = node2.attrs.align.toLowerCase();
    node2.style = merged;
    return merged;
  }
  var NAMED_COLORS = {
    black: [0, 0, 0],
    white: [255, 255, 255],
    red: [255, 0, 0],
    yellow: [255, 255, 0],
    lime: [0, 255, 0],
    blue: [0, 0, 255],
    green: [0, 128, 0],
    orange: [255, 165, 0],
    gray: [128, 128, 128],
    grey: [128, 128, 128],
    silver: [192, 192, 192],
    navy: [0, 0, 128],
    maroon: [128, 0, 0],
    purple: [128, 0, 128],
    teal: [0, 128, 128],
    aqua: [0, 255, 255],
    cyan: [0, 255, 255],
    fuchsia: [255, 0, 255],
    magenta: [255, 0, 255],
    olive: [128, 128, 0],
    pink: [255, 192, 203],
    brown: [165, 42, 42],
    gold: [255, 215, 0],
    violet: [238, 130, 238],
    lightgreen: [144, 238, 144],
    lightblue: [173, 216, 230],
    lightyellow: [255, 255, 224],
    lightgray: [211, 211, 211],
    lightgrey: [211, 211, 211],
    darkblue: [0, 0, 139],
    darkgreen: [0, 100, 0],
    darkred: [139, 0, 0],
    coral: [255, 127, 80],
    salmon: [250, 128, 114]
  };
  function parseColor(value) {
    const v = String(value || "").trim().toLowerCase();
    if (!v || /^(inherit|initial|transparent|none|auto|windowtext|window|currentcolor|windowframe)$/.test(v)) return null;
    let m = /^#([0-9a-f]{3})$/.exec(v);
    if (m) return [...m[1]].map((h) => parseInt(h + h, 16));
    m = /^#([0-9a-f]{6})/.exec(v);
    if (m) return [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16));
    m = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)(?:[,\s/]+([\d.]+%?))?\s*\)$/.exec(v);
    if (m) return m[4] !== void 0 && parseFloat(m[4]) === 0 ? null : [+m[1], +m[2], +m[3]];
    return NAMED_COLORS[v] || null;
  }
  var distance = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  var nearest = (rgb, presets2) => presets2.reduce((best, hex3) => {
    const d = distance(rgb, parseColor(hex3));
    return d < best.d ? { hex: hex3, d } : best;
  }, { hex: presets2[0], d: Infinity }).hex;
  function hueOf([r, g, b]) {
    const max = Math.max(r, g, b);
    const d = max - Math.min(r, g, b) || 1;
    const h = max === r ? (g - b) / d % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (h * 60 + 360) % 360;
  }
  var chroma = (rgb) => Math.max(...rgb) - Math.min(...rgb);
  var nearestHue = (rgb, presets2) => presets2.reduce((best, hex3) => {
    const diff = Math.abs(hueOf(parseColor(hex3)) - hueOf(rgb));
    const d = Math.min(diff, 360 - diff);
    return d < best.d ? { hex: hex3, d } : best;
  }, { hex: presets2[0], d: Infinity }).hex;
  function textPreset(value) {
    const rgb = parseColor(value);
    if (!rgb) return "";
    if (chroma(rgb) < 28 && Math.max(...rgb) < 90) return "";
    if (chroma(rgb) < 28 && Math.min(...rgb) > 235) return "";
    const hex3 = chroma(rgb) >= 40 ? nearestHue(rgb, COLORS.slice(1, 6)) : nearest(rgb, COLORS);
    return hex3 === COLORS[0] ? "" : hex3;
  }
  function highlightPreset(value) {
    const rgb = parseColor(value);
    if (!rgb || chroma(rgb) < 30) return "";
    const hue = hueOf(rgb);
    return HLS.reduce((best, hex3) => {
      const diff = Math.abs(hueOf(parseColor(hex3)) - hue);
      const d = Math.min(diff, 360 - diff);
      return d < best.d ? { hex: hex3, d } : best;
    }, { hex: HLS[0], d: Infinity }).hex;
  }
  var baseStyle = () => ({ b: false, i: false, u: false, s: false, color: "", bg: "" });
  function applyStyle(ctx, node2, rules) {
    const next = { ...ctx };
    const tag = node2.tag;
    if (tag === "b" || tag === "strong") next.b = true;
    if (tag === "i" || tag === "em" || tag === "cite") next.i = true;
    if (tag === "u" || tag === "ins") next.u = true;
    if (tag === "s" || tag === "strike" || tag === "del") next.s = true;
    if (tag === "font" && node2.attrs.color) next.color = textPreset(node2.attrs.color);
    if (tag === "a") next.href = safeHref(node2.attrs.href);
    if (ctx.excelStyles) {
      const script = tag === "sup" ? "sup" : tag === "sub" ? "sub" : styleOf(node2, rules)["vertical-align"];
      if (script === "super" || script === "sup") next.script = "sup";
      else if (script === "sub") next.script = "sub";
      else if (script === "baseline") delete next.script;
    }
    if (tag === "mark") next.bg = highlightPreset(styleOf(node2, rules).background) || HLS[0];
    const css = styleOf(node2, rules);
    const weight = css["font-weight"];
    if (weight) next.b = /^(bold|bolder)$/i.test(weight) || Number(weight) >= 600;
    const fontStyle = css["font-style"];
    if (fontStyle) next.i = /italic|oblique/i.test(fontStyle);
    const deco = (css["text-decoration"] || "") + " " + (css["text-decoration-line"] || "");
    if (deco.trim()) {
      next.u = /underline/.test(deco);
      next.s = /line-through/.test(deco);
    }
    if (css.color) next.color = textPreset(css.color);
    if (ctx.px !== void 0) applySize(next, ctx, node2, css);
    const fill2 = css["background-color"] || css.background || css["mso-highlight"];
    if (fill2 && !/^(none|transparent)$/i.test(fill2.trim())) next.bg = highlightPreset(fill2.split(/\s+/)[0]) || (tag === "td" || tag === "th" ? "" : next.bg);
    if (next.href) {
      next.u = false;
      next.color = "";
    }
    return next;
  }
  var SIZE_KEYWORDS = { "xx-small": 9, "x-small": 10, small: 13, medium: 16, large: 18, "x-large": 24, "xx-large": 32, "xxx-large": 48 };
  var FONT_TAG_PX = [0, 10, 13, 16, 18, 24, 32, 48];
  function cssPx(value, parentPx) {
    const v = String(value || "").trim().toLowerCase();
    if (SIZE_KEYWORDS[v]) return SIZE_KEYWORDS[v];
    if (v === "larger") return parentPx * 1.2;
    if (v === "smaller") return parentPx / 1.2;
    const m = /^([\d.]+)\s*(pt|px|em|rem|%|in|cm|mm|pc)?$/.exec(v);
    if (!m) return null;
    const n = parseFloat(m[1]);
    if (!(n > 0)) return null;
    const px = { pt: n * 4 / 3, px: n, em: n * parentPx, rem: n * 16, "%": n * parentPx / 100, in: n * 96, cm: n * 37.8, mm: n * 3.78, pc: n * 16 }[m[2] || "px"];
    return px > 1 && px < 400 ? px : null;
  }
  function sizePreset(px, ref) {
    const scaled = px * BASE_PX / ref;
    const best = SIZES.reduce((a, size) => Math.abs(size - scaled) < Math.abs(a - scaled) ? size : a, SIZES[0]);
    return best === BASE_PX ? 0 : best;
  }
  function applySize(next, ctx, node2, css) {
    let px = ctx.px;
    if (node2.tag === "font" && /^[1-7]$/.test(node2.attrs.size || "")) px = FONT_TAG_PX[+node2.attrs.size];
    if (css["font-size"]) px = cssPx(css["font-size"], ctx.px) || px;
    next.px = px;
    next.size = px === ctx.px ? ctx.size : sizePreset(px, ctx.ref || 16);
  }
  var SAFE_HREF = /^(https?:|mailto:|onenote:|ftp:|file:\/\/|\\)/i;
  function safeHref(value) {
    const v = String(value || "").trim();
    if (!v || /[\u0000-\u001f]/.test(v)) return "";
    return SAFE_HREF.test(v) ? v : "";
  }
  var BLOCK_TAGS = /^(p|div|li|ul|ol|tr|h[1-6]|blockquote|pre|center)$/;
  function collectRuns(node2, ctx, rules, out = [], state = { pre: false }) {
    for (const child of node2.children || []) {
      if (child.text !== void 0) {
        let text = child.text.replace(/[​﻿]/g, "");
        if (!state.pre && !ctx.excelSpaceRun) text = text.replace(/[ \t\r\n\f]+/g, " ");
        else text = text.replace(/\r\n?/g, "\n");
        if (text) {
          if (state.pre && text.includes("\n")) {
            text.split("\n").forEach((part, index) => {
              if (index) out.push({ br: true });
              if (part) out.push({ text: part, ...ctx });
            });
          } else {
            out.push({ text, ...ctx });
          }
        }
        continue;
      }
      if (child.tag === "br") {
        out.push({ br: true });
        continue;
      }
      if (child.tag === "img" && state.image) {
        const run = state.image(child);
        if (run) out.push(run);
        continue;
      }
      if (["style", "script", "head", "xml", "o:p", "img", "col", "input", "meta", "link", "title", "object", "iframe", "svg", "canvas", "template", "noscript"].includes(child.tag)) continue;
      const css = styleOf(child, rules);
      if (/^none$/i.test(css.display || "") && (child !== state.excelOverflow || !out.some((run) => run.text?.trim()))) continue;
      if (/mso-hide:\s*all/i.test(child.attrs.style || "")) continue;
      if (/mso-list:\s*ignore/i.test(child.attrs.style || "")) continue;
      if (child.tag === "span" && /mso-tab-count/i.test(child.attrs.style || "")) {
        out.push({ text: " ", ...ctx });
        continue;
      }
      const pre = state.pre || /^pre/.test(css["white-space"] || "") || child.tag === "pre";
      const nextCtx = applyStyle(ctx, child, rules);
      if (ctx.excelStyles) {
        nextCtx.excelStyles = excelTextStyles(child, css, ctx.excelStyles);
        if (/^yes$/i.test(css["mso-spacerun"] ?? "")) nextCtx.excelSpaceRun = true;
        if (child.tag === "a") {
          const rejected = child.attrs.href?.trim() && !isExcelTextLink(nextCtx.href);
          nextCtx.excelRejectedLink = rejected ? child : void 0;
          if (rejected) nextCtx.href = "";
        }
      }
      if (BLOCK_TAGS.test(child.tag) && out.length && !out[out.length - 1].br) out.push({ br: true });
      collectRuns(child, nextCtx, rules, out, { pre, image: state.image });
      if (BLOCK_TAGS.test(child.tag) && out.length && !out[out.length - 1].br) out.push({ br: true });
    }
    return out;
  }
  var sameStyle = (a, b) => a.b === b.b && a.i === b.i && a.u === b.u && a.s === b.s && a.color === b.color && a.bg === b.bg && a.size === b.size && a.href === b.href;
  var isMark = (run) => run.image || run.tag;
  function runsToLines(runs, stylesMatch = sameStyle) {
    const lines = [[]];
    for (const run of runs) {
      if (run.br) {
        lines.push([]);
        continue;
      }
      const line = lines[lines.length - 1];
      if (isMark(run)) {
        line.push({ ...run });
        continue;
      }
      let text = run.text.replace(/ /g, " ");
      const prev = line[line.length - 1];
      if (prev && !isMark(prev) && !run.excelSpaceRun && prev.text.endsWith(" ")) text = text.replace(/^ +/, "");
      if (!text) continue;
      if (prev && !isMark(prev) && prev.excelSpaceRun === run.excelSpaceRun && stylesMatch(prev, run)) prev.text += text;
      else line.push({ ...run, text });
    }
    const textOf2 = (run) => isMark(run) ? "x" : run.text;
    for (const line of lines) {
      if (line.length && !isMark(line[0]) && !line[0].excelSpaceRun) line[0].text = line[0].text.replace(/^ +/, "");
      const last = line.at(-1);
      if (last && !isMark(last) && !last.excelSpaceRun) last.text = last.text.replace(/ +$/, "");
      while (line.length && !textOf2(line[line.length - 1])) line.pop();
      while (line.length && !textOf2(line[0])) line.shift();
    }
    while (lines.length && !lines[lines.length - 1].length) lines.pop();
    while (lines.length && !lines[0].length) lines.shift();
    return lines;
  }
  var ESCAPABLE_TAG = /<(?=\/?(?:u|mark|span)[\s>])/g;
  var LINK_OPENER = /\[(?=\[|[^\[\]\r\n]*\]\((?:https?:|mailto:|onenote:|ftp:|files\/))/gi;
  function escapeInline(text) {
    return text.replace(/\\(?=[\\*`~<\[])/g, "\\\\").replace(/([*`])/g, "\\$1").replace(/~(?=~)|(?<=~)~/g, "\\~").replace(ESCAPABLE_TAG, "\\<").replace(LINK_OPENER, "\\[");
  }
  function wrapRun(run) {
    const [, lead, core, trail] = /^( *)([\s\S]*?)( *)$/.exec(run.text);
    if (!core) return escapeInline(run.text);
    let out = escapeInline(core);
    if (run.b) out = `**${out}**`;
    if (run.i) out = `*${out}*`;
    if (run.s) out = `~~${out}~~`;
    if (run.u) out = `<u>${out}</u>`;
    if (run.bg) out = HLS[0] === run.bg ? `<mark>${out}</mark>` : `<mark style="background:${run.bg}">${out}</mark>`;
    const css = [];
    if (run.color) css.push(`color:${run.color}`);
    if (run.size) css.push(`font-size:${run.size}px`);
    if (css.length) out = `<span style="${css.join(";")}">${out}</span>`;
    return lead + out + trail;
  }
  var hasStyle = (run) => run.b || run.i || run.u || run.s || run.color || run.bg || run.size;
  var runMarkdown = (run, format) => format && hasStyle(run) ? wrapRun(run) : escapeInline(run.text);
  function linkMarkdown(runs, format) {
    const href = runs[0].href;
    const raw = runs.map((run) => run.text).join("");
    if (!raw.trim()) return "";
    const [, lead, , trail] = /^(\s*)([\s\S]*?)(\s*)$/.exec(raw);
    const text = runs.map((run) => runMarkdown({
      ...run,
      text: run.text.replace(/[[\]]/g, (ch) => ch === "[" ? "(" : ")")
    }, format)).join("").trim();
    if (raw.trim() === href.trim()) return lead + escapeInline(href.trim()) + trail;
    return lead + `[${text}](${markdownUrl(href)})` + trail;
  }
  function imageMarkdown(image, refs) {
    const rel = refs?.get(image.src);
    if (!rel) return "";
    const alt = String(image.alt || "").replace(/[\]\[\r\n]+/g, " ").trim().slice(0, 80);
    return `![${/automatically generated|자동 생성|^(image|picture|그림|이미지)$/i.test(alt) ? "" : alt}](${rel})${imgSuffix(image.width)}`;
  }
  function lineMarkdown(line, format, refs) {
    let out = "";
    for (let i = 0; i < line.length; ) {
      const run = line[i];
      if (run.image) {
        out += imageMarkdown(run.image, refs);
        i++;
        continue;
      }
      if (run.tag) {
        i++;
        continue;
      }
      if (format && run.href) {
        let j = i;
        while (j < line.length && !isMark(line[j]) && line[j].href === run.href) j++;
        out += linkMarkdown(line.slice(i, j), format);
        i = j;
        continue;
      }
      out += runMarkdown(run, format);
      i++;
    }
    return out;
  }
  function runsToMarkdown(lines, format = true, refs = null) {
    return lines.map((line) => lineMarkdown(line, format, refs)).join("\n");
  }
  var MAX_SPAN = 1e3;
  var toInt = (value, fallback = 1) => Math.min(Math.max(parseInt(value, 10) || fallback, 1), MAX_SPAN);
  function rowsOfTable(table) {
    const rows = [];
    const visit = (node2) => {
      for (const child of node2.children || []) {
        if (child.tag === "tr") rows.push(child);
        else if (ROW_GROUP.has(child.tag) || child.tag === "colgroup") visit(child);
        else if (child.tag && child.tag !== "table" && !CELL.has(child.tag) && child.children) visit(child);
      }
    };
    visit(table);
    return rows;
  }
  var alignOf = (css) => {
    const a = String(css["text-align"] || "").toLowerCase();
    return a === "center" ? "center" : a === "right" || a === "end" ? "right" : a === "left" ? "left" : "";
  };
  function excelOverflowOf(cell) {
    const tail = cell.children.findLast((child) => child.text === void 0 || child.text.trim());
    if (tail?.tag !== "span" || Object.keys(tail.attrs).length !== 1) return null;
    if (!/^\s*display\s*:\s*none\s*;?\s*$/i.test(tail.attrs.style || "")) return null;
    if (!tail.children.length || tail.children.some((child) => child.text === void 0)) return null;
    return tail;
  }
  function tableFromNode(tableNode, rules, limits = PASTE_LIMITS, excel = false) {
    const isVisible = (node2) => !/^none$/i.test(styleOf(node2, rules).display || "");
    const sourceRows = rowsOfTable(tableNode);
    const rowNodes = excel ? sourceRows : sourceRows.filter(isVisible);
    const visibleRows = rowNodes.flatMap((row, index) => !excel || isVisible(row) ? [index] : []);
    const keptRows = visibleRows.slice(0, limits.rows);
    const lastKeptRow = keptRows.at(-1) ?? -1;
    const grid = [];
    const occupied = [];
    let totalCols = 0;
    let merged = 0;
    const picturedCells = /* @__PURE__ */ new Map();
    rowNodes.forEach((rowNode, r) => {
      const rowVisible = !excel || isVisible(rowNode);
      let c = 0;
      const cells = rowNode.children.filter((node2) => CELL.has(node2.tag) && isVisible(node2));
      for (const cellNode of cells) {
        while (occupied[r]?.[c]) c++;
        const css = styleOf(cellNode, rules);
        const layoutColspan = toInt(cellNode.attrs.colspan);
        const layoutOnly = excel && /(?:^|\s)colspan(?:\s|$)/i.test(css["mso-ignore"] ?? "");
        const colspan = layoutOnly ? 1 : layoutColspan;
        const rowspan = toInt(cellNode.attrs.rowspan);
        if (colspan > 1 || rowspan > 1) merged++;
        if (r <= lastKeptRow && (rowVisible || rowspan > 1)) {
          const origin = { r, c, colspan, rowspan, node: cellNode };
          const ctx = applyStyle(baseStyle(), cellNode, rules);
          if (excel) ctx.excelStyles = excelTextStyles(cellNode, css);
          const excelOverflow = excel ? excelOverflowOf(cellNode) : null;
          const collectPicture = (node2) => {
            if (!node2.attrs.src || !isVisible(node2)) return null;
            const pictures = picturedCells.get(origin) || { nodes: [], total: 0 };
            pictures.total++;
            if (pictures.nodes.length < PASTE_IMAGE_LIMIT) pictures.nodes.push(node2.attrs);
            picturedCells.set(origin, pictures);
            return null;
          };
          const runs = collectRuns(cellNode, ctx, rules, [], { excelOverflow, image: collectPicture });
          origin.lines = runsToLines(runs);
          if (excel) origin.rejectedLinks = new Set(runs.filter((run) => run.excelRejectedLink && run.text?.trim()).map((run) => run.excelRejectedLink)).size;
          if (layoutOnly && layoutColspan > 1 && cellNode.attrs["x:num"] === void 0) {
            origin.displaySpan = layoutColspan;
          }
          if (excel && runs.some((run) => !run.br && (run.script || isExcelTextLink(run.href) || !sameExcelTextStyles(run.excelStyles, ctx.excelStyles)))) {
            origin.richText = runsToLines(runs, (a, b) => a.script === b.script && a.href === b.href && sameExcelTextStyles(a.excelStyles, b.excelStyles)).map((line) => line.map(({ text, excelStyles, script, href }) => ({
              text,
              styles: excelStyles,
              ...script ? { script } : {},
              ...isExcelTextLink(href) ? { href } : {}
            })));
          }
          origin.align = alignOf(css);
          for (let dr = 0; dr < rowspan && r + dr <= lastKeptRow; dr++) {
            for (let dc = 0; dc < colspan; dc++) {
              (occupied[r + dr] ||= [])[c + dc] = origin;
            }
          }
        }
        c += layoutColspan;
      }
      if (rowVisible) totalCols = Math.max(totalCols, c, occupied[r]?.length ?? 0);
    });
    const excelColumns = excel ? excelColumnLayout(tableNode, totalCols, (node2) => styleOf(node2, rules), toInt) : [];
    const visibleColumns = [];
    let visibleCount = 0;
    for (let sourceCol = 0; sourceCol < totalCols; sourceCol++) {
      if (excelColumns[sourceCol]?.hidden) continue;
      visibleCount++;
      if (visibleColumns.length < limits.cols) visibleColumns.push(sourceCol);
    }
    const cols = visibleColumns.length;
    for (const [r, sourceRow] of keptRows.entries()) {
      const row = [];
      for (let c = 0; c < cols; c++) {
        const from = occupied[sourceRow]?.[visibleColumns[c]];
        if (!from) {
          row.push({ md: "", plain: "", align: "" });
          continue;
        }
        if (c > 0 && visibleColumns[c - 1] >= from.c) {
          row.push({ md: "", plain: "", align: from.align });
          continue;
        }
        row.push({
          md: runsToMarkdown(from.lines, true),
          plain: runsToMarkdown(from.lines, false),
          align: from.align,
          repeated: r > 0 && keptRows[r - 1] >= from.r
        });
      }
      grid.push(row);
    }
    const block = finishBlock(grid, { merged: excel ? 0 : merged, totalRows: visibleRows.length, totalCols: visibleCount });
    if (picturedCells.size) {
      const pictures = [];
      let total = 0;
      for (let row = 0; row < block.rows.length; row++) {
        for (let col = 0; col < block.cols; col++) {
          const cell = occupied[keptRows[row]]?.[visibleColumns[col]];
          const group = picturedCells.get(cell);
          if (!group) continue;
          picturedCells.delete(cell);
          total += group.total;
          for (const attrs of group.nodes.slice(0, PASTE_IMAGE_LIMIT - pictures.length)) {
            pictures.push({ row, col, src: attrs.src, alt: attrs.alt || "", width: attrs["data-w"] });
          }
        }
      }
      if (pictures.length) {
        block.pictures = pictures;
        block.skippedPictures = total - pictures.length;
      }
    }
    if (excel) {
      const columnWidths = visibleColumns.map((sourceCol) => excelColumns[sourceCol]?.width ?? null);
      const rowHeights = excelRowHeights(keptRows.slice(0, block.rows.length).map((r) => rowNodes[r]), (node2) => styleOf(node2, rules));
      const cells = [];
      const formulas = [];
      const links = [];
      const rejectedLinks = [];
      for (let r = 0; r < block.rows.length; r++) {
        const sourceRow = keptRows[r];
        for (let c = 0; c < cols; c++) {
          const from = occupied[sourceRow]?.[visibleColumns[c]];
          if (!from || r > 0 && keptRows[r - 1] >= from.r || c > 0 && visibleColumns[c - 1] >= from.c) continue;
          let colSpan = 1;
          while (c + colSpan < cols && visibleColumns[c + colSpan] < from.c + from.colspan) colSpan++;
          let rowSpan = 1;
          while (r + rowSpan < block.rows.length && keptRows[r + rowSpan] < from.r + from.rowspan) rowSpan++;
          if (rowSpan > 1 || colSpan > 1) block.merged++;
          const displayText = from.lines.map((line) => line.map((run) => run.text).join("")).join("\n");
          let overflowRight = 0;
          if (displayText.trim() && from.displaySpan && rowSpan === 1 && colSpan === 1) {
            while (visibleColumns[c + overflowRight + 1] < from.c + from.displaySpan) overflowRight++;
          }
          const source = from.node.attrs["x:fmla"];
          if (source) formulas.push({ row: r, col: c, source });
          const targets2 = /* @__PURE__ */ new Set();
          for (const line of from.lines) {
            for (const { href } of line) {
              if (isExcelTextLink(href)) targets2.add(href);
            }
          }
          if (targets2.size) links.push({ row: r, col: c, targets: [...targets2] });
          if (from.rejectedLinks) rejectedLinks.push({ row: r, col: c, count: from.rejectedLinks });
          cells.push({
            row: r,
            col: c,
            ...from.richText ? { richText: from.richText } : {},
            ...overflowRight ? { overflowRight } : {},
            ...excelCellMetadata(
              from.node.attrs,
              styleOf(from.node, rules),
              displayText,
              rowSpan,
              colSpan
            )
          });
        }
      }
      block.excel = {
        columnWidths,
        rowHeights,
        numberSeparators: excelNumberSeparators(styleOf(tableNode, rules)),
        cells,
        ...formulas.length ? { formulas } : {},
        ...links.length ? { links } : {},
        ...rejectedLinks.length ? { rejectedLinks } : {}
      };
    }
    return block;
  }
  function finishBlock(grid, info) {
    const cols = Math.max(0, ...grid.map((row) => row.length));
    for (const row of grid) while (row.length < cols) row.push({ md: "", plain: "", align: "" });
    let truncated = null;
    let rows = grid;
    const total = { rows: info.totalRows ?? rows.length, cols: info.totalCols ?? cols };
    if (rows.length * cols > PASTE_LIMITS.cells) {
      const keep = Math.max(2, Math.floor(PASTE_LIMITS.cells / Math.max(cols, 1)));
      rows = rows.slice(0, keep);
    }
    if (rows.length < total.rows || cols < total.cols) {
      truncated = { rows: total.rows, cols: total.cols, keptRows: rows.length, keptCols: cols };
    }
    const aligns = Array.from({ length: cols }, (_, c) => {
      const counts = { left: 0, center: 0, right: 0 };
      let filled = 0;
      rows.slice(1).forEach((row) => {
        if (row[c].md) filled++;
        if (row[c].md && row[c].align) counts[row[c].align]++;
      });
      const top = Object.entries(counts).sort((x, y) => y[1] - x[1])[0];
      return top[1] > filled / 2 && top[0] !== "left" ? top[0] : "";
    });
    let hasFormat = false;
    for (const row of rows) for (const cell of row) if (cell.md !== cell.plain) hasFormat = true;
    hasFormat = hasFormat || aligns.some(Boolean);
    return {
      type: "table",
      rows,
      cols,
      aligns,
      hasFormat,
      merged: info.merged || 0,
      truncated,
      repeated: rows.some((row) => row.some((cell) => cell.repeated))
    };
  }
  function tableBlockToSource(block, { format = true, eol = "\n" } = {}) {
    const field2 = (cell) => cellSource(format ? cell.md : cell.plain);
    const line = (cells) => "| " + cells.join(" | ") + " |";
    const delimiter = block.aligns.map((a) => !format ? "---" : a === "center" ? ":---:" : a === "right" ? "---:" : "---");
    const lines = block.rows.map((row) => line(row.map(field2)));
    lines.splice(1, 0, line(delimiter));
    if (lines.length === 2) lines.push(line(Array(block.cols).fill("")));
    return lines.join(eol);
  }
  var blockParsers = [];
  function registerBlockParser(name, parse2) {
    blockParsers.push({ name, parse: parse2 });
  }
  function hasContentOutsideTables(root) {
    const SKIP3 = /* @__PURE__ */ new Set(["style", "script", "head", "xml", "title", "table", "o:p"]);
    const visit = (node2) => {
      for (const child of node2.children || []) {
        if (child.text !== void 0) {
          if (/[^\s ​﻿]/.test(child.text)) return true;
          continue;
        }
        if (SKIP3.has(child.tag)) continue;
        if (child.tag === "img" || visit(child)) return true;
      }
      return false;
    };
    return visit(root);
  }
  function isExcelHtml({ root, rules }) {
    const html = root.children.find((node2) => node2.tag === "html");
    if (html?.attrs["xmlns:x"]?.toLowerCase() === EXCEL_HTML_NS) return true;
    if ([...walk(root)].some((node2) => node2.tag === "table" && node2.attrs["xmlns:x"]?.toLowerCase() === EXCEL_HTML_NS)) return true;
    const head = (html || root).children.find((node2) => node2.tag === "head");
    if (head?.children.some((node2) => node2.tag === "meta" && (/^progid$/i.test(node2.attrs.name || "") && /^excel\.sheet(?:\.\d+)?$/i.test(node2.attrs.content || "") || /^generator$/i.test(node2.attrs.name || "") && /^microsoft excel(?:\s|$)/i.test(node2.attrs.content || "")))) return true;
    return rules.some(({ tag, decl }) => tag === "br" && decl["mso-data-placement"] === "same-cell") && rules.some(({ tag, decl }) => tag === "td" && decl["mso-number-format"]);
  }
  registerBlockParser("table", (doc, { keepSingleExcelCell = false } = {}) => {
    const table = [...walk(doc.root)].find((node2) => node2.tag === "table");
    if (!table || hasContentOutsideTables(doc.root)) return null;
    const excel = isExcelHtml(doc);
    if (!(excel && keepSingleExcelCell) && [...walk(table)].filter((node2) => CELL.has(node2.tag)).length < 2) return null;
    return tableFromNode(table, doc.rules, PASTE_LIMITS, excel);
  });
  function htmlToBlocks(html, options) {
    const doc = parseHtml(unwrapClipboardHtml(html));
    doc.rules = parseStyleSheet(doc.styles);
    for (const { parse: parse2 } of blockParsers) {
      const block = parse2(doc, options);
      if (block) return block;
    }
    return null;
  }
  function blockSources(block, format = true) {
    return block.rows.map((row) => row.map((cell) => cellSource(format ? cell.md : cell.plain)));
  }
  function tsvToBlock(text) {
    if (!/\t/.test(text)) return null;
    const grid = parseClipboardTable(text.replace(/\r\n?/g, "\n"));
    while (grid.length && grid[grid.length - 1].length === 1 && !grid[grid.length - 1][0]) grid.pop();
    if (grid.length < 2) return null;
    const tabbed = grid.filter((row) => row.length > 1).length;
    if (tabbed < grid.length * 0.6) return null;
    const cells = grid.slice(0, PASTE_LIMITS.rows).map((row) => row.slice(0, PASTE_LIMITS.cols).map((value) => {
      const plain = escapeInline(value);
      return { md: plain, plain, align: "" };
    }));
    const cols = Math.max(...grid.map((row) => row.length));
    return finishBlock(cells, { merged: 0, totalRows: grid.length, totalCols: cols });
  }
  function clipboardToTable({ html = "", text = "" }) {
    if (/<table[\s>]/i.test(html)) {
      const block2 = htmlToBlocks(html);
      if (block2?.type === "table" && block2.rows.length) return { block: block2, via: "html" };
    }
    const block = tsvToBlock(text);
    return block ? { block, via: "tsv" } : null;
  }
  function pasteNotes(block, { preserveMerges = false, notePictures = false } = {}) {
    const notes = [];
    if (!notePictures && block.pictures?.length) notes.push("셀 안 그림은 노트 본문에 표를 붙이면 셀 주소와 함께 옮길 수 있어요.");
    if (block.merged && !preserveMerges) notes.push("병합 셀 " + block.merged + "개를 풀었어요 (가로는 빈 칸, 세로는 값 반복)");
    if (block.truncated) {
      const t = block.truncated;
      notes.push(t.rows + "행 × " + t.cols + "열 중 앞 " + t.keptRows + "행 × " + t.keptCols + "열만 붙였어요 (한도 " + PASTE_LIMITS.cells.toLocaleString("ko-KR") + "칸)");
    }
    notes.push(...excelClipboardNotes(block));
    return notes;
  }
  function excelClipboardNotes(block) {
    const notes = [];
    const excel = block.excel;
    if (excel?.formulas?.length) notes.push("Excel 수식은 계산된 값만 붙였어요.");
    if (excel?.rejectedLinks?.length) {
      const count = excel.rejectedLinks.reduce((total, link) => total + link.count, 0);
      notes.push("Excel 링크 " + count + "개는 보안상 표시 글자만 붙였어요.");
    }
    if (excel?.cells?.some((cell) => cell.value === null && cell.displayText.trim())) {
      notes.push("Excel 원본 자료형을 확인할 수 없는 셀은 표시값만 붙였어요.");
    }
    return notes;
  }

  // web/js/icons.js
  var NS = "http://www.w3.org/2000/svg";
  function icon(id, cls = "i") {
    const svg3 = document.createElementNS(NS, "svg");
    svg3.setAttribute("class", cls);
    svg3.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(NS, "use");
    use.setAttribute("href", "#" + id);
    svg3.append(use);
    return svg3;
  }

  // web/js/ui.js
  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== void 0) e.textContent = text;
    return e;
  }
  function svg(id, cls = "i") {
    return icon(id, cls);
  }

  // web/js/paste-chip.js
  var bar = null;
  var timer = null;
  function hidePasteChip() {
    clearTimeout(timer);
    bar?.classList.remove("show");
  }
  function showPasteChip(opts) {
    hidePasteChip();
    bar?.remove();
    bar = el("div", "paste-chip");
    bar.setAttribute("role", "status");
    const text = el("div", "paste-chip-text");
    text.append(el("span", "paste-chip-msg", opts.message));
    for (const note of opts.notes || []) text.append(el("span", "paste-chip-note", note));
    const parts = [text];
    if (opts.canFormat) {
      const group = el("div", "paste-chip-group");
      group.setAttribute("role", "group");
      group.setAttribute("aria-label", "붙여넣기 방식");
      const make = (label, value) => {
        const chip2 = el("button", "chip", label);
        chip2.type = "button";
        chip2.setAttribute("aria-pressed", String(opts.format === value));
        chip2.addEventListener("click", () => {
          if (opts.format === value) return;
          if (opts.onFormat(value) === false) return;
          opts.format = value;
          for (const other of group.children) other.setAttribute("aria-pressed", String(other === chip2));
          arm();
        });
        return chip2;
      };
      group.append(make("원본 서식 유지", true), make(opts.plainLabel ?? "텍스트만", false));
      parts.push(group);
    } else if (opts.canFormat === false) {
      parts.push(el("span", "paste-chip-note", "서식 없음"));
    }
    const undo = el("button", "toast-act", "되돌리기");
    undo.type = "button";
    undo.addEventListener("click", () => {
      hidePasteChip();
      opts.onUndo();
    });
    const close = el("button", "toast-x", "×");
    close.type = "button";
    close.setAttribute("aria-label", "닫기");
    close.addEventListener("click", hidePasteChip);
    parts.push(undo, close);
    bar.append(...parts);
    bar.addEventListener("mouseenter", () => clearTimeout(timer));
    bar.addEventListener("mouseleave", arm);
    bar.addEventListener("keydown", (event) => {
      if (event.key === "Escape") hidePasteChip();
    });
    document.body.append(bar);
    requestAnimationFrame(() => bar?.classList.add("show"));
    arm();
  }
  function arm() {
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!bar?.matches(":focus-within, :hover")) hidePasteChip();
      else arm();
    }, 1e4);
  }

  // web/js/toast.js
  var host = null;
  var timer2 = null;
  function ensure() {
    if (host) return host;
    host = el("div", "toast");
    host.setAttribute("role", "status");
    host.setAttribute("aria-live", "polite");
    document.body.append(host);
    return host;
  }
  function hideToast() {
    clearTimeout(timer2);
    host?.classList.remove("show");
  }
  function toast(message, opts = {}) {
    const t = ensure();
    clearTimeout(timer2);
    t.className = "toast" + (opts.error ? " err" : "");
    t.setAttribute("role", opts.error ? "alert" : "status");
    const msg = el("span", "toast-msg", message);
    const parts = [msg];
    if (opts.action) {
      const b = el("button", "toast-act", opts.action.label);
      b.type = "button";
      b.addEventListener("click", async () => {
        hideToast();
        try {
          await opts.action.run();
        } catch (e) {
          toast(e.message, { error: true });
        }
      });
      parts.push(b);
    }
    if (opts.error || opts.action) {
      const x = el("button", "toast-x", "×");
      x.type = "button";
      x.setAttribute("aria-label", "닫기");
      x.addEventListener("click", hideToast);
      parts.push(x);
    }
    t.replaceChildren(...parts);
    const pendingShow = requestAnimationFrame(() => t.classList.add("show"));
    if (!opts.error) timer2 = setTimeout(hideToast, opts.ms ?? (opts.action ? 7e3 : 2600));
    return () => {
      cancelAnimationFrame(pendingShow);
      if (msg.parentNode === t) hideToast();
    };
  }

  // web/js/contextmenu.js
  var registry = /* @__PURE__ */ new WeakMap();
  var POPOVER = typeof HTMLElement !== "undefined" && "showPopover" in HTMLElement.prototype;
  var openState = null;
  function registerContext(node2, provider) {
    const list = registry.get(node2) || [];
    list.push(provider);
    registry.set(node2, list);
    return () => {
      const rest = (registry.get(node2) || []).filter((p) => p !== provider);
      rest.length ? registry.set(node2, rest) : registry.delete(node2);
    };
  }
  var inMenu = (node2) => Boolean(openState && node2 instanceof Node && openState.menus.some((m) => m.el.contains(node2)));
  async function readClipboard() {
    try {
      const out = { text: "", html: "", files: [] };
      for (const item of await navigator.clipboard.read()) {
        for (const type of item.types) {
          const blob = await item.getType(type);
          if (type === "text/plain") out.text = await blob.text();
          else if (type === "text/html") out.html = await blob.text();
          else if (type.startsWith("image/")) out.files.push(new File([blob], "clipboard." + type.slice(6).replace("jpeg", "jpg"), { type }));
        }
      }
      return out;
    } catch {
      try {
        return { text: await navigator.clipboard.readText(), html: "", files: [] };
      } catch {
        return null;
      }
    }
  }
  async function pasteClipboard(plain = false) {
    const clip = await readClipboard();
    if (!clip || !clip.text && !clip.html && !clip.files.length) {
      toast(clip ? "붙여넣을 내용이 없어요" : "클립보드를 읽지 못했어요 · Ctrl+V로 붙여넣어 주세요", { error: !clip });
      return false;
    }
    const field2 = document.activeElement || document.body;
    const data = new DataTransfer();
    if (clip.text) data.setData("text/plain", clip.text);
    if (!plain) {
      if (clip.html) data.setData("text/html", clip.html);
      clip.files.forEach((file) => data.items.add(file));
    }
    const event = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
    field2.dispatchEvent(event);
    if (!event.defaultPrevented && clip.text) document.execCommand("insertText", false, clip.text);
    return true;
  }
  var hasSelection = (field2) => {
    if (!field2) return false;
    if (field2 instanceof HTMLInputElement || field2 instanceof HTMLTextAreaElement) return field2.selectionStart !== field2.selectionEnd;
    const sel = getSelection();
    return Boolean(sel && !sel.isCollapsed && field2.contains(sel.anchorNode));
  };
  function textGroup(field2, { plain = true, readonly = false } = {}) {
    const selected = hasSelection(field2);
    const locked = readonly || field2.readOnly || field2.disabled;
    return [
      { id: "cut", label: "잘라내기", icon: "cut", keys: "Ctrl+X", disabled: locked ? "읽기 전용" : !selected && "선택한 글이 없어요", run: () => document.execCommand("cut") },
      { id: "copy", label: "복사", icon: "copy", keys: "Ctrl+C", disabled: !selected && "선택한 글이 없어요", run: () => document.execCommand("copy") },
      { id: "paste", label: "붙여넣기", icon: "paste", keys: "Ctrl+V", disabled: locked && "읽기 전용", run: () => pasteClipboard(false) },
      plain ? { id: "paste-plain", label: "텍스트로 붙여넣기", icon: "paste-plain", keys: "Ctrl+Shift+V", disabled: locked && "읽기 전용", run: () => pasteClipboard(true) } : null,
      { id: "select-all", label: "모두 선택", icon: "select-all", keys: "Ctrl+A", run: () => field2.select ? field2.select() : document.execCommand("selectAll") }
    ].filter(Boolean);
  }

  // web/js/excel-ribbon-model.js
  function columnName(index) {
    let name = "";
    for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) name = String.fromCharCode(65 + (n - 1) % 26) + name;
    return name;
  }
  function validRange2(table, range) {
    return serializeExcelTable(table) !== null && range && ["r0", "r1", "c0", "c1"].every((k) => Number.isInteger(range[k])) && range.r0 >= 0 && range.c0 >= 0 && range.r1 >= range.r0 && range.c1 >= range.c0 && range.r1 < table.rows.length && range.c1 < table.columns.length;
  }
  function rangeAnchors(table, range) {
    if (!validRange2(table, range)) return null;
    const anchors = [];
    for (let r = 0; r <= range.r1; r++) for (let c = 0; c <= range.c1; c++) {
      const cell = table.rows[r].cells[c];
      if (!cell) continue;
      const bottom = r + (cell.rowSpan ?? 1) - 1, right = c + (cell.colSpan ?? 1) - 1;
      if (bottom < range.r0 || right < range.c0) continue;
      if (r < range.r0 || c < range.c0 || bottom > range.r1 || right > range.c1) return null;
      anchors.push([r, c]);
    }
    return anchors;
  }
  function formatExcelRange(table, range, patch, { clear: clear2 = false } = {}) {
    const anchors = rangeAnchors(table, range);
    if (!anchors || !patch || !Object.entries(patch).every(([k, v]) => v === null || isExcelStyle(k, v))) return { error: "style" };
    const next = structuredClone(table);
    const covered = /* @__PURE__ */ new Set();
    for (const [r, c] of anchors) {
      const cell = table.rows[r].cells[c];
      for (let y = r; y < r + (cell.rowSpan ?? 1); y++) for (let x = c; x < c + (cell.colSpan ?? 1); x++) covered.add(`${y}:${x}`);
    }
    const positions3 = [...anchors];
    for (let r = range.r0; r <= range.r1; r++) for (let c = range.c0; c <= range.c1; c++) {
      if (!covered.has(`${r}:${c}`)) positions3.push([r, c]);
    }
    for (const [r, c] of positions3) {
      const cell = next.rows[r].cells[c] ?? { displayText: "", value: null };
      const styles = clear2 ? {} : { ...cell.styles };
      if (Object.hasOwn(patch, "text-decoration-line")) {
        delete styles["text-decoration"];
        delete styles["text-underline-style"];
      }
      for (const [k, v] of Object.entries(patch)) {
        if (v === null) delete styles[k];
        else styles[k] = v;
      }
      cell.styles = styles;
      if (clear2) {
        delete cell.richText;
        delete cell.fillPattern;
        delete cell.numberFormat;
      } else if (cell.richText) {
        cell.richText = cell.richText.map((line) => line.map((run) => {
          const styles2 = { ...run.styles };
          if (Object.hasOwn(patch, "text-decoration-line")) {
            delete styles2["text-decoration"];
            delete styles2["text-underline-style"];
          }
          for (const [k, v] of Object.entries(patch)) {
            if (!/^(?:font-|color$|text-decoration|text-underline-style)/.test(k)) continue;
            if (v === null) delete styles2[k];
            else styles2[k] = v;
          }
          return { ...run, styles: styles2 };
        }));
      }
      next.rows[r].cells[c] = cell;
    }
    return serializeExcelTable(next) ? { table: next } : { error: "limit" };
  }
  function mergeExcelRange(table, range, { unmerge = false, center = false } = {}) {
    const anchors = rangeAnchors(table, range);
    if (!anchors) return { error: "merge" };
    const next = structuredClone(table);
    if (unmerge) {
      for (const [r, c] of anchors) {
        const cell = next.rows[r].cells[c];
        const { rowSpan = 1, colSpan = 1 } = cell;
        for (let y = r; y < r + rowSpan; y++) for (let x = c; x < c + colSpan; x++) {
          if (y !== r || x !== c) next.rows[y].cells[x] = { displayText: "", value: null, styles: { ...cell.styles } };
        }
        delete cell.rowSpan;
        delete cell.colSpan;
      }
    } else {
      if (anchors.some(([r, c]) => (r !== range.r0 || c !== range.c0) && (table.rows[r].cells[c].displayText !== "" || table.rows[r].cells[c].value !== null || table.rows[r].cells[c].formula))) return { error: "content" };
      const first = next.rows[range.r0].cells[range.c0] ?? { displayText: "", value: null };
      for (let r = range.r0; r <= range.r1; r++) for (let c = range.c0; c <= range.c1; c++) next.rows[r].cells[c] = null;
      first.rowSpan = range.r1 - range.r0 + 1;
      first.colSpan = range.c1 - range.c0 + 1;
      if (center) first.styles = { ...first.styles, "text-align": "center" };
      next.rows[range.r0].cells[range.c0] = first;
    }
    return serializeExcelTable(next) ? { table: next } : { error: "limit" };
  }
  function sizeExcelRange(table, range, axis, size) {
    if (!validRange2(table, range) || !["row", "column"].includes(axis) || !isExcelDimension(size) || parseFloat(size) <= 0) return { error: "size" };
    const next = structuredClone(table);
    if (axis === "row") for (let r = range.r0; r <= range.r1; r++) {
      next.rows[r].height = size;
      for (const cell of next.rows[r].cells) if (cell) delete cell.height;
    }
    else {
      next.columnWidths = { ...next.columnWidths };
      for (let c = range.c0; c <= range.c1; c++) next.columnWidths[next.columns[c]] = size;
    }
    return serializeExcelTable(next) ? { table: next } : { error: "limit" };
  }
  function aggregateExcelRange(table, range, fn, newRowId) {
    if (!rangeAnchors(table, range) || !["SUM", "AVERAGE", "COUNT", "MIN", "MAX"].includes(fn)) return { error: "range" };
    const row = range.r1 + 1, column = range.c0;
    let next = table;
    if (row === table.rows.length) next = resizeExcelAxis(table, { axis: "row", index: row, count: 1, ids: [newRowId] }).table;
    if (!next) return { error: "limit" };
    const cell = next.rows[row].cells[column];
    if (cell && (cell.displayText !== "" || cell.value !== null || cell.formula)) return { error: "destination" };
    const source = `=${fn}(${columnName(range.c0)}${range.r0 + 1}:${columnName(range.c1)}${range.r1 + 1})`;
    const updated = editExcelCellInput(next, next.rows[row].id, next.columns[column], source);
    return updated ? { table: updated } : { error: "merge" };
  }

  // web/js/paste-doc.js
  var DOC_LIMITS = { html: 6e6, items: 4e3, images: PASTE_IMAGE_LIMIT, imageBytes: 12 * 1024 * 1024, level: 8 };
  var INDENT_PX = 44;
  var NBSP_LEVEL = 4;
  var BLOCKISH = /* @__PURE__ */ new Set([
    "p",
    "div",
    "section",
    "article",
    "header",
    "footer",
    "main",
    "aside",
    "nav",
    "center",
    "blockquote",
    "form",
    "fieldset",
    "address",
    "figure",
    "figcaption",
    "dl",
    "dt",
    "dd",
    "details",
    "summary",
    "body",
    "html",
    "ul",
    "ol",
    "table",
    "pre",
    "hr",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "li",
    "caption",
    "tbody",
    "thead",
    "tfoot",
    "tr",
    "td",
    "th"
  ]);
  var NOT_CONTENT = /* @__PURE__ */ new Set(["head", "style", "script", "xml", "title", "meta", "link", "template", "noscript", "object", "iframe", "svg", "canvas", "o:p"]);
  var HEADING = /^h([1-6])$/;
  var hiddenNode = (node2, rules) => {
    const css = styleOf(node2, rules);
    return /^none$/i.test(css.display || "") || /mso-hide:\s*all/i.test(node2.attrs?.style || "") || node2.attrs?.hidden !== void 0;
  };
  function indentPxOf(css) {
    const px = (value) => value ? cssPx(String(value).trim().split(/\s+/)[0], 16) || 0 : 0;
    let left = px(css["margin-left"]) + px(css["padding-left"]);
    if (css.margin && !css["margin-left"]) {
      const parts = css.margin.trim().split(/\s+/);
      left += px(parts.length === 4 ? parts[3] : parts.length >= 2 ? parts[1] : parts[0]);
    }
    return left > 0 ? left : 0;
  }
  var levelOf = (px) => Math.min(DOC_LIMITS.level, Math.max(0, Math.round(px / INDENT_PX)));
  function leadingIndent(node2) {
    let tabs = 0;
    let nbsp = 0;
    let done = false;
    const visit = (n) => {
      if (done) return;
      if (n.text !== void 0) {
        for (const ch of n.text) {
          if (ch === "	") tabs++;
          else if (ch === " ") nbsp++;
          else if (ch === " " || ch === " ") nbsp += 2;
          else if (/\s/.test(ch)) continue;
          else {
            done = true;
            return;
          }
        }
        return;
      }
      const count = n.tag === "span" ? /mso-tab-count:\s*(\d+)/i.exec(n.attrs?.style || "") : null;
      if (count) {
        tabs += +count[1];
        return;
      }
      if (n.tag === "br" || n.tag === "img" || n.tag === "input" || NOT_CONTENT.has(n.tag)) {
        if (n.tag !== "o:p") done = true;
        return;
      }
      for (const child of n.children || []) visit(child);
    };
    visit(node2);
    return Math.min(DOC_LIMITS.level, tabs + Math.floor(nbsp / NBSP_LEVEL));
  }
  var GLYPH = {
    "☐": " ",
    "□": " ",
    "❏": " ",
    "❐": " ",
    "❑": " ",
    "⬜": " ",
    "🔲": " ",
    "☑": "x",
    "☒": "x",
    "✅": "x",
    "✔": "x",
    "✓": "x",
    "🗹": "x",
    "★": "*",
    "☆": "*",
    "⭐": "*",
    "✰": "*",
    "🌟": "*",
    "❗": "!",
    "❕": "!",
    "‼": "!"
  };
  function tagMark(value) {
    const v = String(value || "").toLowerCase();
    if (!v) return null;
    if (/to-?do/.test(v) && /(complete|checked|done)/.test(v)) return "x";
    if (/to-?do|checkbox/.test(v)) return " ";
    if (/important|critical|urgent/.test(v)) return "!";
    if (/\bstar\b/.test(v)) return "*";
    return null;
  }
  function tagFromImage(alt, small) {
    const a = String(alt || "").toLowerCase();
    if (!a || !small) return null;
    if (/(to ?do|check ?box|task|할 ?일|확인란)/.test(a)) return /(complete|checked|done|완료)/.test(a) ? "x" : " ";
    if (/(important|critical|중요)/.test(a)) return "!";
    if (/(star|별)/.test(a)) return "*";
    return null;
  }
  function nodeMark(node2) {
    const own = node2.attrs || {};
    if (own["data-m"] !== void 0 && " x*!".includes(own["data-m"]) && own["data-m"].length === 1) return own["data-m"];
    let mark2 = tagMark(own["data-tag"]);
    if (mark2 !== null) return mark2;
    const first = (node2.children || []).find((c) => c.tag);
    mark2 = first && first.tag !== "ul" && first.tag !== "ol" ? tagMark(first.attrs?.["data-tag"]) : null;
    if (mark2 !== null) return mark2;
    for (const n of walk(node2)) {
      if (n.text !== void 0 && /\S/.test(n.text)) break;
      if (n.tag === "input" && /checkbox/i.test(n.attrs.type || "")) return n.attrs.checked !== void 0 ? "x" : " ";
      if (n.tag === "ul" || n.tag === "ol") break;
    }
    return null;
  }
  function takeMark(node2, lines) {
    let mark2 = nodeMark(node2);
    const first = lines[0];
    if (!first) return mark2;
    for (let k = first.length - 1; k >= 0; k--) {
      if (first[k].tag === void 0) continue;
      mark2 = first[k].tag;
      first.splice(k, 1);
    }
    const head = first[0];
    if (head && head.text) {
      const [ch] = head.text;
      const glyph = GLYPH[ch];
      if (glyph) {
        mark2 = glyph;
        head.text = head.text.slice(ch.length).replace(/^\s+/, "");
        if (!head.text) first.shift();
      }
    }
    return mark2;
  }
  var ATTACHMENT_PATH = /^\/api\/(?:pages|todos\/\d+)\/file$/;
  function classifyImageSrc(src, origin = globalThis.location?.origin) {
    const s = String(src || "").trim();
    if (/^data:image\//i.test(s)) return "data";
    if (/^file:/i.test(s) || /^[a-z]:[\\/]/i.test(s) || s.startsWith("\\\\")) return "file";
    if (/^(?:https?:|blob:|\/)/i.test(s)) {
      try {
        if (!origin && s.startsWith("/")) return ATTACHMENT_PATH.test(s.split(/[?#]/, 1)[0]) ? "app" : "web";
        const url = new URL(s, origin);
        if (url.protocol === "blob:") return !origin || url.origin === origin ? "blob" : "web";
        if (url.origin === origin && ATTACHMENT_PATH.test(url.pathname)) return "app";
        return "web";
      } catch {
        return "other";
      }
    }
    return "other";
  }
  var IMAGE_TYPES = { "image/png": ".png", "image/jpeg": ".jpg", "image/jpg": ".jpg", "image/gif": ".gif", "image/webp": ".webp", "image/bmp": ".bmp" };
  function decodeDataUri(src) {
    const m = /^data:(image\/[a-z0-9.+-]+)((?:;[^,;]*)*),([\s\S]*)$/i.exec(String(src || "").trim());
    if (!m) return null;
    const type = m[1].toLowerCase();
    const ext = IMAGE_TYPES[type];
    if (!ext) return null;
    try {
      if (/;base64/i.test(m[2])) {
        const bin2 = atob(m[3].replace(/\s+/g, ""));
        const bytes = new Uint8Array(bin2.length);
        for (let i = 0; i < bin2.length; i++) bytes[i] = bin2.charCodeAt(i);
        return bytes.length ? { type: type === "image/jpg" ? "image/jpeg" : type, ext, bytes } : null;
      }
      const bin = decodeURIComponent(m[3]);
      return bin ? { type, ext, bytes: new TextEncoder().encode(bin) } : null;
    } catch {
      return null;
    }
  }
  function detectSource(root) {
    let seen = 0;
    for (const node2 of walk(root)) {
      if (++seen > 600) break;
      if (node2.tag === "meta" && /^generator$/i.test(node2.attrs.name || "")) {
        const g = node2.attrs.content || "";
        if (/onenote/i.test(g)) return "OneNote";
        if (/outlook/i.test(g)) return "Outlook";
        if (/word/i.test(g)) return "Word";
      }
      if (/\b(OutlineElement|TextRun|NormalTextRun|ListContainerWrapper)\b/.test(node2.attrs?.class || "")) return "OneNote 웹";
      if (/\bMso[A-Z]\w*/.test(node2.attrs?.class || "")) return "Word";
    }
    return "";
  }
  function msoListLevel(css) {
    const m = /level(\d+)/i.exec(css["mso-list"] || "");
    return m ? +m[1] : 0;
  }
  function wordMarker(node2) {
    for (const n of walk(node2)) {
      if (n.attrs && /mso-list:\s*ignore/i.test(n.attrs.style || "")) return textOf(n).replace(/[\s ]+/g, " ").trim();
    }
    return null;
  }
  var ORDERED_MARKER = /^(\(?\d+|[a-z]{1,3}|[ivxlcdm]+)[.)]$/i;
  var LEADING_SYMBOL = /^[\s ]*(?:[·•o§Ø●■□◦▪\-–—]|\(?\d+[.)]|\(?[a-z][.)])[\s ]+/i;
  function mergeLines(lines) {
    const merged = [];
    for (const line of lines) {
      const last = merged.findLast((run) => run.text !== void 0);
      if (last && line.length) merged.push({ ...last, text: " ", href: void 0 });
      merged.push(...line);
    }
    return runsToLines(merged)[0] || [];
  }
  function tableItems(table) {
    return [{ k: "table", block: table }, ...(table.pictures || []).map((image) => ({
      k: "p",
      level: 0,
      cellPicture: image.src,
      lines: [[{ ...baseStyle(), text: columnName(image.col) + (image.row + 1) + " · " }, { image }]]
    }))];
  }
  function walkDocument(body, doc, rules) {
    const st = {
      rules,
      items: [],
      images: /* @__PURE__ */ new Map(),
      truncated: false,
      remember(image) {
        if (st.images.has(image.src)) return true;
        if (st.images.size >= DOC_LIMITS.images) {
          st.skippedImages = (st.skippedImages || 0) + 1;
          return false;
        }
        st.images.set(image.src, image);
        return true;
      },
      image(node2) {
        const css = styleOf(node2, rules);
        const num = (v) => v ? parseFloat(v) || 0 : 0;
        const w = num(node2.attrs.width) || num(css.width);
        const h = num(node2.attrs.height) || num(css.height);
        const src = (node2.attrs.src || "").trim();
        const attachment = Boolean(node2.attrs["data-file"]);
        const tag = !attachment ? tagFromImage(node2.attrs.alt || node2.attrs.title, w && w <= 32 || h && h <= 32 || !w && !h) : null;
        if (tag !== null) return { tag };
        if (!src || !attachment && (w && w <= 2 || h && h <= 2)) return null;
        const image = { src, alt: node2.attrs.alt || "", width: node2.attrs["data-w"] };
        return st.remember(image) ? { image } : null;
      }
    };
    const push = (item) => {
      if (st.items.length >= DOC_LIMITS.items) {
        st.truncated = true;
        return;
      }
      st.items.push(item);
    };
    const emitList = (list, ctx) => {
      const ordered = list.tag === "ol";
      const depth = ctx.listDepth + 1;
      for (const child of list.children) {
        if (child.text !== void 0 || NOT_CONTENT.has(child.tag) || hiddenNode(child, rules)) continue;
        if (child.tag === "li") emitListItem(child, ordered, depth, ctx);
        else if (child.tag === "ul" || child.tag === "ol") emitList(child, { ...ctx, listDepth: depth });
        else {
          const loose = [];
          walkChild(child, { ...ctx, listDepth: depth }, loose);
          flushLoose(loose, { ...ctx, listDepth: depth });
        }
      }
    };
    const emitListItem = (li, ordered, depth, ctx) => {
      const aria = parseInt(li.attrs["data-aria-level"], 10);
      const structural = aria > 0 ? aria - 1 : depth;
      const style = applyStyle(ctx.style, li, rules);
      const content = { tag: "li", attrs: li.attrs, children: li.children.filter((c) => c.tag !== "ul" && c.tag !== "ol"), parent: li.parent };
      const lines = runsToLines(collectRuns(content, style, rules, [], { image: st.image }));
      const mark2 = takeMark(li, lines);
      const line = mergeLines(lines);
      if (line.length) push({ k: "li", depth: structural + ctx.baseDepth, ordered: ordered && mark2 === null, mark: mark2, lines: [line] });
      for (const nested of li.children) {
        if (nested.tag === "ul" || nested.tag === "ol") emitList(nested, { ...ctx, listDepth: structural, style });
      }
    };
    const emitLeaf = (node2, ctx, excelOverflow = null) => {
      const css = styleOf(node2, rules);
      const style = applyStyle(ctx.style, node2, rules);
      const lead = leadingIndent(node2);
      const level = Number(node2.attrs?.["data-indent"]) || 0;
      const mso = msoListLevel(css);
      const headingClass = /^(?:Heading|MsoHeading)\s*([1-6])$/i.exec((node2.attrs?.class || "").split(/\s+/)[0] || "");
      const lines = runsToLines(collectRuns(node2, style, rules, [], { image: st.image, excelOverflow }));
      if (!lines.length) return;
      if (excelOverflow) st.hasExcelOverflow = true;
      const indent = Math.min(DOC_LIMITS.level, levelOf(ctx.indentPx + indentPxOf(css)) + lead + level);
      if (mso) {
        const marker = wordMarker(node2);
        let ordered = marker !== null && ORDERED_MARKER.test(marker);
        if (marker === null && lines[0][0]?.text) {
          const m = LEADING_SYMBOL.exec(lines[0][0].text);
          if (m) {
            ordered = /\d|[a-z][.)]/i.test(m[0]) && /[.)]/.test(m[0]);
            lines[0][0].text = lines[0][0].text.slice(m[0].length);
          }
        }
        const mark2 = takeMark(node2, lines);
        const line = mergeLines(lines);
        if (line.length) push({ k: "li", depth: mso - 1 + ctx.baseDepth, ordered: ordered && mark2 === null, mark: mark2, lines: [line] });
        return;
      }
      const heading = HEADING.exec(node2.tag) || headingClass;
      if (heading) {
        const line = mergeLines(lines).map((run) => run.text === void 0 ? run : { ...run, b: false, size: 0 });
        if (line.some((run) => run.text || run.image)) push({ k: "h", level: Math.min(3, +heading[1]), lines: [line] });
        return;
      }
      const tagged = takeMark(node2, lines);
      for (const line of lines) {
        if (!line.length) continue;
        if (tagged !== null && line === lines[0]) push({ k: "li", depth: indent + ctx.baseDepth, ordered: false, mark: tagged, lines: [line] });
        else push({ k: "p", level: indent, lines: [line] });
      }
    };
    const hasBlockChild = (node2) => (node2.children || []).some((c) => c.tag && BLOCKISH.has(c.tag) && c.tag !== "td" && c.tag !== "th");
    function walkChild(child, ctx, loose) {
      if (child.text !== void 0) {
        loose.push(child);
        return;
      }
      if (NOT_CONTENT.has(child.tag) || hiddenNode(child, rules)) return;
      const tag = child.tag;
      if (!BLOCKISH.has(tag)) {
        loose.push(child);
        return;
      }
      flushLoose(loose, ctx);
      if (child.attrs["data-raw"] !== void 0 && child.attrs["data-src"]) {
        push({ k: "raw", src: child.attrs["data-src"] });
        return;
      }
      if (tag === "ul" || tag === "ol") {
        emitList(child, { ...ctx, listDepth: ctx.listDepth ?? -1 });
        return;
      }
      if (tag === "li") {
        emitListItem(child, false, (ctx.listDepth ?? -1) + 1, ctx);
        return;
      }
      if (tag === "table") {
        emitTable(child, ctx);
        return;
      }
      if (tag === "hr") {
        push({ k: "hr" });
        return;
      }
      if (tag === "pre") {
        const text = textOf(child).replace(/\r\n?/g, "\n").replace(/^\n+|\s+$/g, "");
        if (text.trim()) push({ k: "code", text });
        return;
      }
      const css = styleOf(child, rules);
      const mso = msoListLevel(css);
      if (HEADING.test(tag) || mso || !hasBlockChild(child)) {
        emitLeaf(child, ctx);
        return;
      }
      const next = { ...ctx, style: applyStyle(ctx.style, child, rules), indentPx: ctx.indentPx + indentPxOf(css) + (tag === "blockquote" ? INDENT_PX : 0) };
      walkChildren(child, next);
    }
    function flushLoose(loose, ctx) {
      if (!loose.length) return;
      const nodes = loose.splice(0);
      emitLeaf({ tag: "div", attrs: {}, children: nodes, parent: null }, ctx);
    }
    function walkChildren(node2, ctx) {
      const loose = [];
      for (const child of node2.children || []) walkChild(child, ctx, loose);
      flushLoose(loose, ctx);
    }
    function emitTable(node2, ctx) {
      const cells = [...walk(node2)].filter((n) => n.tag === "td" || n.tag === "th");
      if (cells.length === 1) {
        const cell = cells[0];
        const excelOverflow = isExcelHtml(doc) && !hasContentOutsideTables(doc.root) && excelOverflowOf(cell);
        if (excelOverflow) {
          if (!hiddenNode(cell, rules) && !hiddenNode(cell.parent, rules)) emitLeaf(cell, ctx, excelOverflow);
        } else {
          walkChildren(cell, { ...ctx, style: applyStyle(ctx.style, cell, rules) });
        }
        return;
      }
      const block = tableFromNode(node2, rules);
      if (block.rows.length) {
        for (const picture of block.pictures || []) st.remember(picture);
        st.skippedImages = (st.skippedImages || 0) + (block.skippedPictures || 0);
        tableItems(block).forEach(push);
      }
    }
    return { st, walkChildren, emitTable };
  }
  function referenceSize(body, rules, startPx) {
    const histogram = /* @__PURE__ */ new Map();
    const runs = collectRuns(body, { ...baseStyle(), px: startPx, size: 0, ref: 16 }, rules, []);
    for (const run of runs) {
      if (run.text === void 0) continue;
      const key3 = Math.round(run.px * 2) / 2;
      histogram.set(key3, (histogram.get(key3) || 0) + run.text.trim().length);
    }
    let best = 0;
    let bestWeight = 0;
    for (const [px, weight] of histogram) if (weight > bestWeight) {
      best = px;
      bestWeight = weight;
    }
    return best >= 11 && best <= 20 && (best < 14 || best > 16.5) ? best : 11 * 4 / 3;
  }
  var bodyOf = (root) => {
    for (const node2 of walk(root)) if (node2.tag === "body") return node2;
    return root;
  };
  function documentFromParsed(parsed2) {
    const { root } = parsed2;
    const rules = parsed2.rules || [];
    const body = bodyOf(root);
    const bodyCss = body.tag === "body" ? styleOf(body, rules) : {};
    const startPx = cssPx(bodyCss["font-size"], 16) || 16;
    const ref = referenceSize(body, rules, startPx);
    const { st, walkChildren } = walkDocument(body, parsed2, rules);
    const style = { ...baseStyle(), px: startPx, size: 0, ref };
    walkChildren(body, { style, indentPx: 0, listDepth: -1, baseDepth: 0 });
    const items = st.items;
    const block = {
      type: "doc",
      items,
      images: [...st.images.values()],
      source: detectSource(root),
      truncated: st.truncated,
      skippedImages: st.skippedImages || 0,
      hasExcelOverflow: Boolean(st.hasExcelOverflow)
    };
    block.hasFormat = items.some((item) => (item.lines || []).some((line) => line.some((run) => run.b || run.i || run.u || run.s || run.color || run.bg || run.size || run.href)) || item.k === "table" && item.block.hasFormat);
    block.stats = docStats(block);
    return block;
  }
  registerBlockParser("document", documentFromParsed);
  function docStats(block) {
    const stats = { paragraphs: 0, headings: 0, items: 0, todos: 0, tables: 0, code: 0, images: block.images.length };
    for (const item of block.items) {
      if (item.k === "p") stats.paragraphs++;
      else if (item.k === "h") stats.headings++;
      else if (item.k === "li") {
        stats.items++;
        if (item.mark !== null) stats.todos++;
      } else if (item.k === "table") stats.tables++;
      else if (item.k === "code" || item.k === "raw") stats.code++;
    }
    return stats;
  }
  var LINE_START2 = /^(#{1,6}(?:\s|$)|[-+](?:\s|$)|-{3,}\s*$|_{3,}\s*$|[>|]|<!--)/;
  function escapeLineStart(text) {
    if (LINE_START2.test(text)) return "\\" + text;
    return text.replace(/^(\d+)([.)])(\s|$)/, "$1\\$2$3");
  }
  var lineText = (item, format, refs) => runsToMarkdown(item.lines, format, refs).trim();
  function listBlocks(group, format, refs, eol) {
    if (!group.length) return [];
    const shift2 = Math.min(...group.map((item) => item.depth));
    const blocks2 = [];
    let lines = [];
    let prev = -1;
    const levels = [];
    let rootOrdered = null;
    for (const item of group) {
      const text = lineText(item, format, refs);
      if (!text && item.mark === null && !item.lines.some((line) => line.some((run) => run.image))) continue;
      const depth = Math.max(0, Math.min(item.depth - shift2, prev + 1, DOC_LIMITS.level));
      const ordered = item.ordered;
      if (depth === 0 && rootOrdered !== null && rootOrdered !== ordered) {
        blocks2.push(lines.join(eol));
        lines = [];
        levels.length = 0;
      }
      if (depth === 0) rootOrdered = ordered;
      levels.length = depth + 1;
      if (!levels[depth] || levels[depth].ordered !== ordered) levels[depth] = { ordered, n: 0 };
      levels[depth].n++;
      const body = /^\[[ xX*!]\](\s|$)/.test(text) ? "\\" + text : text;
      const mark2 = item.mark !== null ? `[${item.mark}] ` : "";
      lines.push(`${"  ".repeat(depth)}${ordered ? `${levels[depth].n}. ` : "- "}${mark2}${body}`.replace(/\s+$/, ""));
      prev = depth;
    }
    if (lines.length) blocks2.push(lines.join(eol));
    return blocks2;
  }
  function docToMarkdown(block, { format = true, refs = /* @__PURE__ */ new Map(), eol = "\n", tableSource } = {}) {
    const out = [];
    let group = [];
    const flush = () => {
      out.push(...listBlocks(group, format, refs, eol));
      group = [];
    };
    for (const item of block.items) {
      if (item.k === "li") {
        group.push(item);
        continue;
      }
      flush();
      if (item.k === "p") {
        if (item.cellPicture && !refs.has(item.cellPicture)) continue;
        const text = lineText(item, format, refs);
        if (text) out.push("  ".repeat(item.level) + escapeLineStart(text));
      } else if (item.k === "h") {
        const text = lineText(item, format, refs);
        if (text) out.push("#".repeat(item.level) + " " + text);
      } else if (item.k === "code") {
        const fence = "`".repeat(Math.max(3, ...(item.text.match(/`+/g) || []).map((m) => m.length + 1)));
        out.push([fence, ...item.text.split("\n"), fence].join(eol));
      } else if (item.k === "hr") {
        out.push("---");
      } else if (item.k === "raw") {
        out.push(item.src.replace(/\r\n?|\n/g, eol).replace(/\s+$/, ""));
      } else if (item.k === "table") {
        out.push(tableSource?.(item.block, format) ?? tableBlockToSource(item.block, { format, eol }));
      }
    }
    flush();
    return out.length ? out.join(eol + eol) + eol : "";
  }
  function docHasContent(block, refs = /* @__PURE__ */ new Map()) {
    return block.items.some((item) => {
      if (item.k === "table" || item.k === "code" || item.k === "raw" || item.k === "hr") return true;
      return (item.lines || []).some((line) => line.some((run) => run.image ? refs.has(run.image.src) : run.text));
    });
  }
  function isPlainLine(block) {
    if (block.items.length !== 1 || block.images.length) return false;
    const item = block.items[0];
    return item.k === "p" && !item.level && !block.hasFormat;
  }
  function isInlineDoc(block) {
    const item = block.items[0];
    return block.items.length === 1 && item.k === "p" && !item.level && !block.images.length;
  }
  function inlineMarkdown(block, format = true) {
    const item = block.items[0];
    return item?.k === "p" ? lineText(item, format, null) : "";
  }
  function describeDoc(block, storedImages = block.images.length) {
    const s = block.stats;
    const parts = [];
    if (s.headings) parts.push("제목 " + s.headings);
    if (s.paragraphs) parts.push("문단 " + s.paragraphs);
    if (s.items) parts.push("목록 " + s.items + (s.todos ? " (할일 " + s.todos + ")" : ""));
    if (s.tables) parts.push("표 " + s.tables);
    if (s.code) parts.push("코드·원문 블록 " + s.code);
    if (storedImages) parts.push("그림 " + storedImages);
    return parts.join(" · ");
  }
  function docNotes(block, failed = {}, refs = /* @__PURE__ */ new Map(), richTables = /* @__PURE__ */ new Map()) {
    const notes = [];
    const cells = block.items.filter((item) => item.cellPicture && refs.has(item.cellPicture)).length;
    if (cells) notes.push("셀 안 그림 " + cells + "개는 붙인 표의 셀 주소와 함께 표 아래에 놓았어요.");
    if (failed.file) notes.push("그림 " + failed.file + "개는 내 컴퓨터의 파일 경로라 브라우저가 읽을 수 없어요. 원노트에서 그림만 따로 복사해 붙이면 들어가요");
    if (failed.web) notes.push("그림 " + failed.web + "개는 인터넷 주소라 가져오지 않았어요 (외부 접속 금지)");
    if (failed.unsupported) notes.push("그림 " + failed.unsupported + "개는 지원하지 않는 형식(EMF·SVG 등)이에요");
    if (failed.big) notes.push("그림 " + failed.big + "개는 " + Math.round(DOC_LIMITS.imageBytes / 1048576) + "MB가 넘어 건너뛰었어요");
    if (failed.error) notes.push("그림 " + failed.error + "개는 저장하지 못했어요");
    if (failed.other) notes.push("그림 " + failed.other + "개는 클립보드에서 원본을 읽을 수 없어요");
    if (block.skippedImages) notes.push("그림은 " + DOC_LIMITS.images + "개까지만 가져와요 (" + block.skippedImages + "개 건너뜀)");
    if (block.truncated) notes.push("내용이 많아 앞쪽 " + DOC_LIMITS.items.toLocaleString("ko-KR") + "줄만 붙였어요");
    for (const item of block.items) if (item.k === "table") {
      const rich = richTables.get(item.block);
      notes.push(...pasteNotes(rich?.notesBlock || item.block, { preserveMerges: !!rich?.excelSource, notePictures: true }));
    }
    return [...new Set(notes)].slice(0, 4);
  }
  function planPaste({ html = "", text = "", keepSingleExcelCell = false, notePictures = false }) {
    let block = null;
    if (html.trim()) {
      try {
        const input2 = html.length > DOC_LIMITS.html && !/<table[\s>]/i.test(html.slice(0, 2e4)) ? html.slice(0, DOC_LIMITS.html) : html;
        block = htmlToBlocks(input2, { keepSingleExcelCell });
      } catch {
        block = null;
      }
    }
    if (block?.type === "table" && block.rows.length) {
      if (notePictures && block.pictures?.length) {
        const doc = {
          type: "doc",
          items: tableItems(block),
          source: block.excel ? "Excel" : "",
          images: [...new Map(block.pictures.map((image) => [image.src, image])).values()],
          hasFormat: !!block.excel || block.hasFormat,
          skippedImages: block.skippedPictures
        };
        doc.stats = docStats(doc);
        return { kind: "doc", block: doc };
      }
      return { kind: "table", block, via: "html" };
    }
    if (block?.type === "doc" && (block.items.length || block.images.length)) {
      if (!isPlainLine(block) || block.hasExcelOverflow && !text) return { kind: "doc", block };
    }
    const tsv = tsvToBlock(text);
    return tsv ? { kind: "table", block: tsv, via: "tsv" } : null;
  }

  // web/js/note-excel-ribbon.js
  var RANGE_LABEL = (r) => `${columnName(r.c0)}${r.r0 + 1}:${columnName(r.c1)}${r.r1 + 1}`;
  function mountExcelRibbon(block, context, host2) {
    const ribbon = el("section", "excel-ribbon");
    ribbon._excelOwner = block;
    ribbon.contentEditable = "false";
    ribbon.setAttribute("aria-label", "Excel 표 홈 리본");
    const heading = el("div", "excel-ribbon-heading");
    const title = el("strong", "", "표 · 홈");
    const status = el("span", "excel-ribbon-status");
    status.setAttribute("aria-live", "polite");
    heading.append(title);
    const body = el("div", "excel-ribbon-groups");
    body.setAttribute("role", "toolbar");
    body.setAttribute("aria-label", "선택 셀 명령");
    const controls = [];
    const toggles = [];
    const bindings = [];
    function group(name2) {
      const box = el("div", "excel-ribbon-group");
      box.setAttribute("role", "group");
      box.setAttribute("aria-label", name2);
      const items = el("div", "excel-ribbon-items");
      box.append(items, el("span", "excel-ribbon-caption", name2));
      body.append(box);
      return items;
    }
    function button4(parent, label2, command, value2, style) {
      const b = el("button", "excel-ribbon-button", label2);
      b.type = "button";
      b.title = label2;
      b.setAttribute("aria-label", label2);
      b.dataset.command = command;
      b.addEventListener("pointerdown", (e) => {
        if (context.getState()?.richEditing) e.preventDefault();
      });
      b.addEventListener("click", () => context.execute(command, value2));
      parent.append(b);
      controls.push(b);
      if (style) toggles.push({ b, ...style });
      return b;
    }
    function select2(parent, label2, choices, command) {
      const wrap = el("label", "excel-ribbon-control");
      wrap.append(el("span", "sr-only", label2));
      const input2 = el("select");
      input2.setAttribute("aria-label", label2);
      for (const [value2, text] of choices) {
        const option2 = el("option", "", text);
        option2.value = value2;
        input2.append(option2);
      }
      input2.addEventListener("change", () => context.execute(command, input2.value));
      wrap.append(input2);
      parent.append(wrap);
      controls.push(input2);
      if (["font-family", "text-align", "vertical-align", "mso-rotate"].includes(command)) bindings.push({ input: input2, key: command, fallback: choices[0][0] });
      return input2;
    }
    const clipboard = group("클립보드");
    for (const [label2, command] of [["붙여넣기", "paste"], ["텍스트만 붙여넣기", "paste-plain"], ["복사", "copy"], ["잘라내기", "cut"]]) button4(clipboard, label2, command);
    const font = group("글꼴");
    select2(font, "셀 글꼴", [["Malgun Gothic", "맑은 고딕"], ["Arial", "Arial"], ["Consolas", "Consolas"]], "font-family");
    const sizeWrap = el("label", "excel-ribbon-control");
    sizeWrap.append(el("span", "sr-only", "셀 글꼴 크기"));
    const size = el("input");
    size.type = "number";
    size.min = "4";
    size.max = "96";
    size.step = "0.5";
    size.value = "11";
    size.setAttribute("aria-label", "셀 글꼴 크기");
    size.addEventListener("change", () => {
      if (size.validity.valid && size.value) context.execute("font-size", `${size.value}pt`);
    });
    sizeWrap.append(size);
    font.append(sizeWrap);
    controls.push(size);
    button4(font, "굵게", "toggle", ["font-weight", "bold", "normal"], { key: "font-weight", value: "bold" });
    button4(font, "기울임", "toggle", ["font-style", "italic", "normal"], { key: "font-style", value: "italic" });
    button4(font, "밑줄", "toggle", ["text-decoration-line", "underline", "none"], { key: "text-decoration-line", value: "underline" });
    button4(font, "이중 밑줄", "double-underline");
    for (const [label2, command] of [
      ["문자 선택 편집", "character-edit"],
      ["문자 편집 확정", "finish-character-edit"],
      ["문자 서식 복사", "copy-character-format"],
      ["문자 서식 적용", "paste-character-format"],
      ["글자 크게", "grow"],
      ["글자 작게", "shrink"],
      ["위 첨자", "superscript"],
      ["아래 첨자", "subscript"]
    ]) {
      const b = button4(font, label2, command);
      if (command !== "character-edit") b.dataset.characterCommand = "true";
    }
    for (const [label2, key3, initial] of [["글자색", "color", "#1d2634"], ["채우기", "background-color", "#fff3b0"]]) {
      const wrap = el("label", "excel-ribbon-control", label2);
      const input2 = el("input");
      input2.type = "color";
      input2.value = initial;
      input2.setAttribute("aria-label", label2);
      input2.addEventListener("change", () => context.execute(key3, input2.value));
      wrap.append(input2);
      font.append(wrap);
      controls.push(input2);
    }
    select2(font, "테두리", [["", "테두리…"], ["all", "모든 테두리"], ["bottom", "아래 테두리"], ["none", "테두리 없음"]], "border");
    const alignment = group("맞춤");
    select2(alignment, "가로 맞춤", [["left", "왼쪽"], ["center", "가운데"], ["right", "오른쪽"]], "text-align");
    select2(alignment, "세로 맞춤", [["bottom", "아래"], ["middle", "가운데"], ["top", "위"]], "vertical-align");
    button4(alignment, "자동 줄 바꿈", "toggle", ["white-space", "pre-wrap", "nowrap"], { key: "white-space", value: "pre-wrap" });
    select2(alignment, "텍스트 방향", [["0", "방향 0°"], ["45", "45°"], ["-45", "-45°"], ["90", "90°"], ["-90", "-90°"]], "mso-rotate");
    button4(alignment, "들여쓰기 −", "indent", -1);
    button4(alignment, "들여쓰기 +", "indent", 1);
    button4(alignment, "병합·가운데", "merge", { center: true });
    button4(alignment, "병합 해제", "merge", { unmerge: true });
    const cells = group("셀");
    for (const [label2, axis, side] of [["행 위 삽입", "row", "before"], ["행 아래 삽입", "row", "after"], ["열 왼쪽 삽입", "column", "before"], ["열 오른쪽 삽입", "column", "after"], ["행 삭제", "row"], ["열 삭제", "column"]]) button4(cells, label2, "structure", { axis, side });
    button4(cells, "열 자동 맞춤", "autofit");
    button4(cells, "셀 이동·숨김·채우기", "operations");
    for (const [axis, label2] of [["column", "열 너비(px)"], ["row", "행 높이(px)"]]) {
      const wrap = el("label", "excel-ribbon-control", label2);
      const input2 = el("input");
      input2.type = "number";
      input2.min = "1";
      input2.max = "2000";
      input2.setAttribute("aria-label", label2);
      input2.addEventListener("change", () => {
        if (input2.validity.valid && input2.value) context.execute("size", { axis, size: `${input2.value}px` });
      });
      wrap.append(input2);
      cells.append(wrap);
      controls.push(input2);
    }
    const editing = group("편집");
    button4(editing, "자동 합계 ↓", "aggregate", "SUM");
    select2(editing, "선택 범위 집계 · 아래 빈 셀", [["", "빠른 집계…"], ["AVERAGE", "평균 ↓"], ["COUNT", "개수 ↓"], ["MIN", "최소 ↓"], ["MAX", "최대 ↓"]], "aggregate");
    button4(editing, "아래로 채우기", "fill", "down");
    button4(editing, "오른쪽 채우기", "fill", "right");
    button4(editing, "내용 지우기", "clear");
    button4(editing, "서식 지우기", "clear-format");
    button4(editing, "오름차순", "sort", 1);
    button4(editing, "내림차순", "sort", -1);
    button4(editing, "되돌리기", "undo");
    button4(editing, "다시 실행", "redo");
    for (const [label2, mode] of [["찾기·바꾸기", "search"], ["다중 기준 정렬", "sort"], ["필터", "filter"], ["이동·조건 선택", "go"]]) button4(editing, label2, "query", mode);
    const extensions = group("삽입·규칙");
    button4(extensions, "표·연결 차트 복제", "duplicate-bundle");
    for (const [label2, command] of [["차트", "chart"], ["수식 편집", "formula"], ["조건부 서식", "conditional-format"], ["표·셀 서식", "cell-styles"], ["숫자 표시 형식", "number-format"]]) {
      const b = button4(extensions, label2, command);
      b.dataset.extension = command;
    }
    const valueRow = el("form", "excel-ribbon-value");
    const name = el("span", "excel-ribbon-address");
    const label = el("label", "sr-only", "활성 셀 값·수식");
    label.htmlFor = `excel-value-${block.dataset.excelId}`;
    const value = el("input");
    value.id = label.htmlFor;
    value.setAttribute("aria-label", "활성 셀 값·수식");
    const apply = el("button", "excel-ribbon-button", "값 적용");
    apply.type = "submit";
    controls.push(value, apply);
    valueRow.append(name, label, value, apply);
    valueRow.addEventListener("submit", (e) => {
      e.preventDefault();
      context.execute("value", value.value);
    });
    ribbon.append(heading, body, valueRow, status);
    ribbon.hidden = !!host2?.childElementCount;
    if (host2) host2.append(ribbon);
    else block.prepend(ribbon);
    for (const event of ["copy", "cut", "paste", "input"]) ribbon.addEventListener(event, (e) => e.stopPropagation());
    function update() {
      const state = context.getState();
      const valid2 = state && block.hasAttribute("data-excel-visible");
      if (!block.hasAttribute("data-excel-visible")) ribbon.hidden = true;
      const reason = !valid2 ? "표가 중복되었거나 원문이 바뀌었어요." : state.composing ? "한글 조합 중 · 조합을 끝낸 뒤 명령을 사용하세요." : state.noSelection ? "편집 대상 없음 · 보이는 셀을 다시 선택하거나 필터를 초기화하세요." : state.richEditing ? "문자 선택 편집 · 글꼴은 선택 문자만, 나머지 명령은 확정 뒤 셀 전체에 적용해요. Enter 확정 · Esc 취소" : state.editing ? "수식·숫자 원문 입력 중 · 리본 명령은 입력 확정 뒤 셀 전체에 적용해요." : "";
      status.textContent = reason || `${RANGE_LABEL(state.range)} · 셀 전체`;
      name.textContent = valid2 && state.range ? RANGE_LABEL(state.range) : "선택 없음";
      for (const input2 of controls) {
        input2.disabled = !valid2 || !!state?.composing;
        input2.disabled ||= !!state?.noSelection && !["query", "operations", "undo", "redo", "duplicate-bundle"].includes(input2.dataset.command);
        if (input2.dataset.characterCommand) input2.hidden = !state?.richEditing;
        input2.title = reason || input2.getAttribute("aria-label") || input2.textContent;
      }
      if (valid2) {
        const styles = state.characterStyles ?? state.cell?.styles ?? {};
        if (document.activeElement !== value) value.value = state.inputValue ?? state.cell?.displayText ?? "";
        if (document.activeElement !== size) size.value = parseFloat(styles["font-size"]) || 11;
        for (const { input: input2, key: key3, fallback } of bindings) {
          const current = styles[key3] ?? fallback;
          if ([...input2.options].some((option2) => option2.value === current)) input2.value = current;
          else input2.selectedIndex = -1;
        }
        for (const { b, key: key3, value: value2 } of toggles) b.setAttribute("aria-pressed", String(styles[key3] === value2));
        for (const b of extensions.querySelectorAll("[data-extension]")) {
          const why = context.extensionReason(b.dataset.extension);
          b.disabled ||= !!why;
          if (why) b.title = why;
        }
      }
    }
    function activate() {
      if (host2) for (const item of host2.children) item.hidden = item !== ribbon;
      for (const item of block.parentElement?.querySelectorAll(":scope > [data-excel-active]") ?? []) delete item.dataset.excelActive;
      block.dataset.excelActive = "true";
      update();
    }
    ribbon.addEventListener("keydown", (event) => {
      if (event.isComposing || event.keyCode === 229 || event.altKey || event.target.matches("input,textarea,select") || !(event.ctrlKey || event.metaKey)) return;
      const key3 = event.key.toLowerCase();
      if (key3 === "z" || key3 === "y") {
        event.preventDefault();
        event.stopPropagation();
        context.execute(key3 === "y" || event.shiftKey ? "redo" : "undo");
      }
    });
    ribbon.addEventListener("focusout", (event) => {
      if (!ribbon.contains(event.relatedTarget)) context.leave?.(event.relatedTarget);
    });
    update();
    return { root: ribbon, update, activate, destroy: () => ribbon.remove() };
  }

  // web/js/sheet.js
  var seq = 0;
  function openSheet({ title, sub, wide = false, onClose, canClose = () => true }) {
    const opener2 = document.activeElement;
    const dlg = el("dialog", "sheet" + (wide ? " wide" : ""));
    const id = `sheet-${++seq}`;
    dlg.setAttribute("aria-labelledby", id);
    const inner2 = el("div", "sheet-in");
    const head = el("header", "sheet-h");
    const titles = el("div", "sheet-t");
    const h = el("h2", "", title);
    h.id = id;
    titles.append(h);
    if (sub) titles.append(el("p", "sheet-sub", sub));
    const x = el("button", "ib");
    x.type = "button";
    x.setAttribute("aria-label", "닫기");
    x.append(svg("x"));
    x.addEventListener("click", () => {
      if (canClose()) dlg.close();
    });
    head.append(titles, x);
    const body = el("div", "sheet-b");
    const foot = el("footer", "sheet-f");
    inner2.append(head, body, foot);
    dlg.append(inner2);
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg && canClose()) dlg.close();
    });
    dlg.addEventListener("cancel", (e) => {
      if (!canClose()) e.preventDefault();
    });
    dlg.addEventListener("close", () => {
      dlg.remove();
      if (opener2 && document.contains(opener2)) opener2.focus();
      onClose?.();
    });
    document.body.append(dlg);
    dlg.showModal();
    return { dlg, body, foot, close: () => dlg.close(), setTitle: (t) => {
      h.textContent = t;
    } };
  }
  function button(label, cls = "", onClick) {
    const b = el("button", "btn " + cls, label);
    b.type = "button";
    if (onClick) b.addEventListener("click", onClick);
    return b;
  }

  // web/js/excel-formula-panel.js
  function openExcelFormulaPanel(context) {
    const state = context.getState();
    if (!state?.table || !state.rowId || !state.columnId || state.editing) return false;
    const { markdown, table, tableId, rowId, columnId, cell } = state;
    const sheet = openSheet({ title: "셀 수식", onClose: () => context.focus() });
    const label = el("label", "field");
    label.append(el("span", "", "수식 원문"));
    const input2 = el("textarea", "mos-in");
    input2.rows = 2;
    input2.maxLength = MAX_EXCEL_FORMULA_LENGTH;
    input2.spellcheck = false;
    input2.value = cell?.formula ? excelFormulaSource(table, cell.formula) : "=";
    label.append(input2);
    const help = el("p", "sheet-sub", "예: =SUM(A2:A5)+$B$1 · 사칙연산, SUM, AVERAGE, COUNT, MIN, MAX");
    help.id = sheet.dlg.getAttribute("aria-labelledby") + "-help";
    input2.setAttribute("aria-describedby", help.id);
    const feedback = el("p");
    feedback.setAttribute("role", "alert");
    sheet.body.append(label, help, feedback);
    const apply = () => {
      if (!input2.value.startsWith("=") || input2.value.trim() === "=") {
        feedback.textContent = "=로 시작하는 수식을 입력해 주세요.";
        input2.focus();
        return;
      }
      const updated = editExcelCell(table, rowId, columnId, { displayText: "", value: null, formulaSource: input2.value });
      const next = updated && replaceExcelTable(markdown, tableId, updated);
      if (!next) {
        feedback.textContent = "수식을 저장할 수 없어요. 셀과 표 크기를 확인해 주세요.";
        return;
      }
      if (next !== markdown && !context.commit(next, { expected: markdown, label: "셀 수식 편집" })) {
        feedback.textContent = "표가 바뀌었어요. 수식을 복사한 뒤 창을 다시 열어 주세요.";
        return;
      }
      sheet.close();
    };
    input2.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" || event.isComposing || event.keyCode === 229 || event.altKey || event.shiftKey) return;
      event.preventDefault();
      apply();
    });
    sheet.foot.append(button("취소", "", sheet.close), button("적용", "pri", apply));
    input2.focus();
    input2.setSelectionRange(input2.value.length, input2.value.length);
    return true;
  }

  // web/js/excel-chart-data.js
  var isSelection = (ids) => Array.isArray(ids) && ids.length > 0 && new Set(ids).size === ids.length && Array.from(ids).every(isExcelTableId);
  function numberOf(cell) {
    if (cell?.value?.type !== "number") return null;
    const number = Number(cell.value.raw);
    return Number.isFinite(number) ? number : null;
  }
  function isExcelChartSource(source) {
    if (Object.getPrototypeOf(source ?? false) !== Object.prototype || !Object.keys(source).every((key3) => ["tableId", "rowIds", "xColumnId", "yColumnIds", "xAxis", "headerRowId"].includes(key3))) return false;
    const { tableId, rowIds, xColumnId, yColumnIds, xAxis, headerRowId = null } = source;
    return isExcelTableId(tableId) && isExcelTableId(xColumnId) && isSelection(rowIds) && isSelection(yColumnIds) && ["category", "number"].includes(xAxis) && (headerRowId === null || isExcelTableId(headerRowId) && !rowIds.includes(headerRowId));
  }
  function readExcelChartData(markdown, source) {
    if (!isExcelChartSource(source)) return { status: "invalid-source" };
    return resolveExcelChartData(readExcelTable(markdown, source.tableId), source, excelNumberDisplayOptions(markdown, source.tableId));
  }
  function resolveExcelChartData(table, source, displayOptions) {
    const { tableId, rowIds, xColumnId, yColumnIds, xAxis, headerRowId = null } = source;
    if (table?.id !== tableId) return { status: "unavailable-table" };
    if (table.version === 2 || displayOptions) {
      const calculation = calculateExcelTable(table);
      table = { ...table, rows: table.rows.map((row, y) => ({ ...row, cells: row.cells.map((cell, x) => {
        if (!cell || !cell.formula && !(displayOptions && cell.value?.type === "number" && cell.numberFormat)) return cell;
        const result = calculation.getCell(y, x);
        return excelNumberDisplayCell(cell, result, table.numberSeparators, displayOptions).cell;
      }) })) };
    }
    const selectedRows = new Set(rowIds);
    const rows = table.rows.filter((row) => selectedRows.has(row.id));
    const header = headerRowId === null ? null : table.rows.find((row) => row.id === headerRowId);
    const columnIndexes = new Map(table.columns.map((id, index) => [id, index]));
    const xIndex = columnIndexes.get(xColumnId);
    const yIndexes = yColumnIds.map((id) => columnIndexes.get(id));
    if (rows.length !== selectedRows.size || headerRowId !== null && !header || xIndex === void 0 || yIndexes.includes(void 0)) return { status: "missing-reference" };
    return {
      status: "ready",
      series: yColumnIds.map((columnId, index) => ({
        columnId,
        label: header?.cells[yIndexes[index]]?.displayText ?? null
      })),
      rows: rows.map((row) => {
        const xCell = row.cells[xIndex];
        return {
          rowId: row.id,
          x: xAxis === "number" ? numberOf(xCell) : xCell?.displayText ?? null,
          y: yIndexes.map((index) => numberOf(row.cells[index]))
        };
      })
    };
  }

  // web/js/excel-chart-block.js
  var OPEN2 = /^(`{3,}|~{3,})mi-excel-chart[ \t]*$/;
  var CHART_KINDS = ["bar", "line", "scatter"];
  var MAX_BLOCK_LENGTH = 128 * 1024;
  var EXCEL_CHART_LABEL_LIMIT = 120;
  function validPresentation(presentation) {
    return Object.getPrototypeOf(presentation ?? false) === Object.prototype && Object.keys(presentation).length === 3 && ["title", "xTitle", "yTitle"].every((key3) => Object.hasOwn(presentation, key3) && typeof presentation[key3] === "string" && presentation[key3].length <= EXCEL_CHART_LABEL_LIMIT);
  }
  function validChart(chart) {
    return Object.getPrototypeOf(chart ?? false) === Object.prototype && Object.keys(chart).every((key3) => ["version", "id", "kind", "source", "presentation"].includes(key3)) && (chart.version === 1 && !Object.hasOwn(chart, "presentation") || chart.version === 2 && validPresentation(chart.presentation)) && isExcelTableId(chart.id) && CHART_KINDS.includes(chart.kind) && isExcelChartSource(chart.source) && chart.source.xAxis === (chart.kind === "scatter" ? "number" : "category");
  }
  function inspectExcelChartBlock(block) {
    const payload2 = readPayload2(block);
    return isExcelTableId(payload2?.id) ? {
      id: payload2.id,
      definition: validChart(payload2) ? payload2 : null
    } : null;
  }
  function isExcelChartFence(block) {
    return block.kind === "code" && OPEN2.test(block.src.split(/\r\n?|\n/, 1)[0]);
  }
  function readPayload2(block) {
    if (block.kind !== "code" || block.src.length > MAX_BLOCK_LENGTH) return null;
    const lines = block.src.split(/\r\n?|\n/);
    const match = OPEN2.exec(lines[0]);
    if (!match || lines.length < 3) return null;
    const close = new RegExp(`^ {0,3}\\${match[1][0]}{${match[1].length},}[ \\t]*$`);
    if (!close.test(lines.at(-1))) return null;
    try {
      return JSON.parse(lines.slice(1, -1).join("\n"));
    } catch {
      return null;
    }
  }
  function serializeExcelChart(chart, eol = "\n") {
    if (!validChart(chart) || !["\n", "\r\n", "\r"].includes(eol)) return null;
    const json = JSON.stringify(chart, null, 2).replaceAll("\n", eol);
    const block = ["```mi-excel-chart", json, "```"].join(eol);
    return block.length <= MAX_BLOCK_LENGTH ? block : null;
  }
  function findChart(document2, id) {
    let match = null;
    for (const block of document2.blocks) {
      const definition = readPayload2(block);
      if (definition?.id !== id) continue;
      if (match) return null;
      match = { block, definition };
    }
    return match && validChart(match.definition) ? match : null;
  }
  function readExcelChart(markdown, id) {
    if (!isExcelTableId(id)) return null;
    const match = findChart(segment(markdown), id);
    if (!match) return null;
    const { definition } = match;
    return { definition, data: readExcelChartData(markdown, definition.source) };
  }
  function canInsertExcelChart(markdown, id) {
    return isExcelTableId(id) && !segment(markdown).blocks.some((block) => readPayload2(block)?.id === id);
  }
  function insertExcelChart(markdown, chart) {
    if (!validChart(chart) || !canInsertExcelChart(markdown, chart.id)) return null;
    const table = readExcelTable(markdown, chart.source.tableId);
    if (resolveExcelChartData(table, chart.source).status !== "ready") return null;
    const document2 = segment(markdown);
    const index = document2.blocks.findIndex((block) => inspectExcelTableBlock(block)?.id === chart.source.tableId);
    if (index < 0) return null;
    const anchor = document2.blocks[index];
    const eol = anchor.src.match(/\r\n?|\n/)[0];
    const src = serializeExcelChart(chart, eol);
    if (!src) return null;
    document2.blocks.splice(index + 1, 0, { kind: "code", src, gap: anchor.gap });
    anchor.gap = eol.repeat(2);
    return joinBlocks(document2);
  }
  function replaceExcelChart(markdown, id, replacement) {
    if (!isExcelTableId(id) || replacement?.id !== id) return null;
    const document2 = segment(markdown);
    const match = findChart(document2, id);
    if (!match) return null;
    const eol = match.block.src.match(/\r\n?|\n/)[0];
    const source = serializeExcelChart(replacement, eol);
    if (source === null) return null;
    match.block.src = source;
    return joinBlocks(document2);
  }
  function removeExcelChart(markdown, id) {
    if (!isExcelTableId(id)) return null;
    const document2 = segment(markdown);
    const match = findChart(document2, id);
    if (!match) return null;
    const index = document2.blocks.indexOf(match.block);
    if (index > 0) document2.blocks[index - 1].gap += match.block.gap;
    else document2.pre += match.block.gap;
    document2.blocks.splice(index, 1);
    return joinBlocks(document2);
  }
  function copyExcelChart(chart, { id, tableId, rows, columns }, destinationMarkdown) {
    if (!validChart(chart) || id === chart.id || tableId === chart.source.tableId || !canInsertExcelChart(destinationMarkdown, id)) return null;
    const source = {
      ...chart.source,
      tableId,
      rowIds: chart.source.rowIds.map((key3) => rows.get(key3)),
      xColumnId: columns.get(chart.source.xColumnId),
      yColumnIds: chart.source.yColumnIds.map((key3) => columns.get(key3))
    };
    if (chart.source.headerRowId != null) {
      source.headerRowId = rows.get(chart.source.headerRowId);
      if (source.headerRowId === void 0) return null;
    }
    const copy = { ...chart, id, source };
    return validChart(copy) ? copy : null;
  }

  // web/js/excel-chart-plot.js
  var palette = [
    "#4b82ff",
    "#13a696",
    "#9567e4",
    "#d88821",
    "#d65587",
    "#519aac",
    "#7f932c",
    "#a27658",
    "#5873bc",
    "#419359",
    "#db5960",
    "#9a589d"
  ];
  var formatNumber = new Intl.NumberFormat("ko-KR", { maximumSignificantDigits: 5 });
  var formatExponent = new Intl.NumberFormat("ko-KR", { notation: "scientific", maximumSignificantDigits: 4 });
  var formatTick = (value) => Math.abs(value) >= 1e6 || value !== 0 && Math.abs(value) < 1e-3 ? formatExponent.format(value) : formatNumber.format(value);
  function excelChartColor(index) {
    return palette[index] ?? `hsl(${index * 137.508 % 360} 64% 52%)`;
  }
  function scale(values, includeZero = false) {
    let min = includeZero ? 0 : Infinity;
    let max = includeZero ? 0 : -Infinity;
    for (const value of values) {
      min = Math.min(value, min);
      max = Math.max(value, max);
    }
    const magnitude = Math.max(Math.abs(min), Math.abs(max)) || 1;
    let low = min / magnitude;
    let high = max / magnitude;
    if (low === high) {
      low = Math.max(-1, low - 0.25);
      high = Math.min(1, high + 0.25);
    }
    const ticks = Array.from({ length: 5 }, (_, index) => {
      const position = index / 4;
      const value = (low + (high - low) * position) * magnitude;
      return { position, value, label: formatTick(value) };
    });
    if (new Set(ticks.map((tick) => tick.label)).size < new Set(ticks.map((tick) => tick.value)).size) {
      for (const tick of ticks) tick.label = String(tick.value);
    }
    return { at: (value) => (value / magnitude - low) / (high - low), ticks };
  }
  function excelChartGeometry(kind, { rows, series }) {
    const ys = [];
    const xs = [];
    for (const row of rows) {
      if (kind === "scatter" && row.x === null) continue;
      const values = row.y.filter((value) => value !== null);
      if (!values.length) continue;
      if (kind === "scatter") xs.push(row.x);
      ys.push(...values);
    }
    if (!ys.length) return null;
    const y = scale(ys, kind === "bar");
    const x = kind === "scatter" ? scale(xs) : null;
    const categoryAt = (index) => (index + 0.5) / rows.length;
    const labelCount = Math.min(6, rows.length);
    const xTicks = x?.ticks ?? Array.from({ length: labelCount }, (_, tick) => {
      const index = Math.round(tick * (rows.length - 1) / Math.max(1, labelCount - 1));
      return { position: categoryAt(index), label: rows[index].x ?? "" };
    });
    return {
      count: ys.length,
      xTicks,
      yTicks: y.ticks,
      baseline: kind === "bar" ? y.at(0) : null,
      barWidth: 0.76 / rows.length / series.length,
      groups: series.map((_, column) => rows.map((row, index) => {
        const value = row.y[column];
        if (value === null || x && row.x === null) return null;
        return { x: x ? x.at(row.x) : categoryAt(index), y: y.at(value) };
      }))
    };
  }
  function drawExcelChart(canvas, kind, geometry) {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (width < 72 || height < 48) return;
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    const style = getComputedStyle(canvas);
    const foreground = style.color;
    const grid = style.getPropertyValue("--line-2");
    const left = Math.min(68, width * 0.33);
    const right = width - Math.min(26, width * 0.1);
    const top = 12;
    const bottom = height - 28;
    const x = (value) => left + value * (right - left);
    const y = (value) => bottom - value * (bottom - top);
    ctx.font = `11px ${style.fontFamily}`;
    ctx.fillStyle = foreground;
    ctx.strokeStyle = grid;
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    for (const tick of geometry.yTicks) {
      const level = y(tick.position);
      ctx.beginPath();
      ctx.moveTo(left, level);
      ctx.lineTo(right, level);
      ctx.stroke();
      ctx.fillText(tick.label, left - 8, level, left - 10);
    }
    ctx.textAlign = "center";
    const labelWidth = Math.max(16, (right - left) / geometry.xTicks.length - 6);
    for (const tick of geometry.xTicks) {
      const label = Array.from(String(tick.label)).slice(0, 40).join("");
      const limit2 = Math.min(labelWidth, right - left);
      let fitted = label;
      while (fitted && ctx.measureText(fitted + "…").width > limit2) fitted = fitted.slice(0, -1);
      const position = Math.max(left, Math.min(right, x(tick.position)));
      ctx.fillText(fitted === label ? label : fitted + "…", position, bottom + 13, limit2);
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(left - 4, top - 4, right - left + 8, bottom - top + 8);
    ctx.clip();
    if (kind === "bar") {
      ctx.strokeStyle = foreground;
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.moveTo(left, y(geometry.baseline));
      ctx.lineTo(right, y(geometry.baseline));
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
    geometry.groups.forEach((points, index) => {
      ctx.fillStyle = ctx.strokeStyle = excelChartColor(index);
      if (kind === "line") {
        ctx.lineWidth = 2;
        ctx.setLineDash([[], [6, 3], [2, 3], [8, 3, 2, 3]][index % 4]);
        ctx.beginPath();
        let connected = false;
        for (const point of points) {
          if (point) ctx[connected ? "lineTo" : "moveTo"](x(point.x), y(point.y));
          connected = point !== null;
        }
        ctx.stroke();
      }
      for (const point of points) {
        if (!point) continue;
        const px = x(point.x);
        const py = y(point.y);
        if (kind === "bar") {
          const total = geometry.groups.length;
          const bar2 = geometry.barWidth * (right - left);
          const base = y(geometry.baseline);
          const barLeft = px + (index - total / 2) * bar2;
          ctx.fillRect(barLeft, py === base ? py - 1 : py, bar2, py === base ? 2 : base - py);
          continue;
        }
        ctx.beginPath();
        ctx.arc(px, py, geometry.count > 300 ? 1.5 : 2.8, 0, 2 * Math.PI);
        ctx.fill();
      }
    });
    ctx.restore();
  }

  // web/js/note-excel-chart.js
  var kinds = { bar: "막대", line: "꺾은선", scatter: "산점도" };
  var labels = {
    "missing-reference": "연결한 행 또는 열이 사라졌어요. 실행 취소로 복원하거나 데이터 범위를 다시 지정하세요.",
    "unavailable-table": "연결한 표를 찾을 수 없거나 같은 ID의 표가 여러 개 있어요."
  };
  var defaultPresentation = { title: "", xTitle: "", yTitle: "" };
  var dialogs = /* @__PURE__ */ new WeakMap();
  var asCode = (src) => ({ kind: "code", src });
  function element(tag, className, text) {
    const node2 = document.createElement(tag);
    if (className) node2.className = className;
    if (text !== void 0) node2.textContent = text;
    return node2;
  }
  function button2(text, className) {
    const node2 = element("button", className, text);
    node2.type = "button";
    return node2;
  }
  function columnName2(index) {
    return index < 26 ? String.fromCharCode(65 + index) : columnName2(Math.floor(index / 26) - 1) + columnName2(index % 26);
  }
  function formatRows(indexes) {
    const intervals2 = [];
    for (const index of [...indexes].sort((a, b) => a - b)) {
      const last = intervals2.at(-1);
      if (last && last[1] + 1 === index) last[1] = index;
      else intervals2.push([index, index]);
    }
    return intervals2.map(([start, end]) => start === end ? String(start) : `${start}:${end}`).join(", ");
  }
  function parseRows(text, table) {
    const indexes = /* @__PURE__ */ new Set();
    for (const interval of text.trim().split(/\s*,\s*/)) {
      const match = /^(\d{1,4})(?:\s*:\s*(\d{1,4}))?$/.exec(interval);
      if (!match) return null;
      const start = Number(match[1]);
      const end = Number(match[2] ?? start);
      if (start < 1 || end < start || end > table.rows.length) return null;
      for (let row = start; row <= end; row++) indexes.add(row);
    }
    return Array.from(indexes, (index) => table.rows[index - 1].id);
  }
  function lookupRows(table, ids) {
    const indexes = new Map(table.rows.map((row, index) => [row.id, index + 1]));
    return ids.map((id) => indexes.get(id)).filter(Boolean);
  }
  function selectionSource(table, { range, rowId, columnId }) {
    const row = table.rows.findIndex((item) => item.id === rowId);
    const column = table.columns.indexOf(columnId);
    const { r0, r1, c0, c1 } = range ?? { r0: row, r1: row, c0: column, c1: column };
    if (![r0, r1, c0, c1].every(Number.isInteger) || r0 < 0 || c0 < 0 || r1 < r0 || c1 < c0 || r1 >= table.rows.length || c1 >= table.columns.length) return null;
    const columns = table.columns.slice(c0, c1 + 1);
    const yColumnIds = columns.slice(1);
    const header = r0 === 0 && r1 > r0 && yColumnIds.length > 0 && table.rows[r0].cells.slice(c0 + 1, c1 + 1).every((cell) => cell?.displayText.trim() && cell.value?.type !== "number");
    return {
      tableId: table.id,
      xAxis: "category",
      xColumnId: columns[0],
      rowIds: table.rows.slice(r0 + Number(header), r1 + 1).map((item) => item.id),
      yColumnIds,
      headerRowId: header ? table.rows[r0].id : null
    };
  }
  function remove(context, definition) {
    const { markdown } = context.getState();
    const current = readExcelChart(markdown, definition.id);
    if (JSON.stringify(current?.definition) !== JSON.stringify(definition)) return false;
    const next = removeExcelChart(markdown, definition.id);
    return next !== null && context.commit(next, { expected: markdown, label: "차트 삭제" });
  }
  function paintPlot(parent, chart, table, canvasObservers, displayOptions) {
    const data = resolveExcelChartData(table, chart.source, displayOptions);
    const geometry = data.status === "ready" ? excelChartGeometry(chart.kind, data) : null;
    const { title, xTitle, yTitle } = chart.presentation ?? defaultPresentation;
    if (!geometry) {
      parent.append(element(
        "p",
        "note-chart-message",
        labels[data.status] ?? "그릴 수 있는 숫자 데이터가 없어요. 원본 값과 축의 열을 확인하세요."
      ));
      return;
    }
    const plot = element("div", "note-chart-plot");
    if (yTitle) {
      const axis = element("span", "note-chart-y", yTitle);
      axis.title = yTitle;
      plot.append(axis);
    }
    const canvas = element("canvas", "note-chart-canvas");
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", `${title || kinds[chart.kind]} 차트, ${data.series.length}계열, ${geometry.count}값`);
    plot.append(canvas);
    if (xTitle) plot.append(element("span", "note-chart-x", xTitle));
    parent.append(plot);
    const redraw = () => drawExcelChart(canvas, chart.kind, geometry);
    const observer = new ResizeObserver(redraw);
    observer.observe(canvas);
    canvasObservers.set(canvas, { observer, redraw });
    const legend = element("ul", "note-chart-legend");
    for (const [index, series] of data.series.entries()) {
      const key3 = element("span", "note-chart-swatch");
      key3.style.setProperty("--series", excelChartColor(index));
      const letter = columnName2(table.columns.indexOf(series.columnId));
      const item = element("li");
      const text = series.label || `${letter}열`;
      item.append(key3, element("span", "", text));
      item.title = text;
      legend.append(item);
    }
    parent.append(legend);
    const missing = data.rows.length * data.series.length - geometry.count;
    if (missing > 0) parent.append(element("p", "note-chart-message", `숫자가 없거나 축이 비어 있는 값 ${missing}개를 건너뛰었어요.`));
  }
  function mountNoteExcelCharts(root, context) {
    const views = /* @__PURE__ */ new Map();
    const canvasObservers = /* @__PURE__ */ new Map();
    const theme = new MutationObserver(() => {
      for (const { redraw } of canvasObservers.values()) redraw();
    });
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ["data-mode"] });
    let previousMarkdown;
    let chartIds;
    let tables;
    function refresh() {
      const { markdown } = context.getState();
      if (typeof markdown !== "string") return;
      const changed = previousMarkdown !== markdown;
      if (changed) {
        previousMarkdown = markdown;
        chartIds = /* @__PURE__ */ new Map();
        tables = /* @__PURE__ */ new Map();
        for (const block of segment(markdown).blocks) {
          const chart = inspectExcelChartBlock(block);
          if (!chart) continue;
          chartIds.set(chart.id, chartIds.has(chart.id) ? null : chart.definition);
        }
      }
      for (const [block, view] of views) {
        if (!root.contains(block) || view.source !== block.dataset.src || changed) {
          view.cleanup();
          views.delete(block);
        }
      }
      for (const block of root.querySelectorAll('[data-raw][data-k="code"]')) {
        if (views.has(block) || !/^(?:`{3,}|~{3,})mi-excel-chart[ \t]*(?:\r|\n)/.test(block.dataset.src ?? "")) continue;
        const local = inspectExcelChartBlock(asCode(block.dataset.src));
        const chart = chartIds.get(local?.id);
        if (!chart) continue;
        const tableId = chart.source.tableId;
        if (!tables.has(tableId)) tables.set(tableId, readExcelTable(markdown, tableId));
        const table = tables.get(tableId);
        const view = element("figure", "note-chart");
        const heading = element("figcaption", "note-chart-heading");
        const title = chart.presentation?.title || `${kinds[chart.kind]} 차트`;
        view.tabIndex = 0;
        view.setAttribute("aria-label", title);
        view.dataset.noteChartId = chart.id;
        const edit = button2("편집", "note-chart-button");
        const deleteButton = button2("삭제", "note-chart-button note-chart-delete");
        edit.setAttribute("aria-label", `${title} 편집`);
        deleteButton.setAttribute("aria-label", `${title} 삭제`);
        edit.addEventListener("click", () => openNoteExcelChart(context, chart.id));
        const deleteChart = () => {
          if (remove(context, chart)) context.focus();
          else view.querySelector(".note-chart-status").textContent = "차트를 삭제하지 못했어요. 최신 본문에서 다시 시도하세요.";
        };
        deleteButton.addEventListener("click", deleteChart);
        view.addEventListener("keydown", (event) => {
          if (event.target !== view || event.isComposing || event.keyCode === 229 || event.ctrlKey || event.metaKey || event.altKey || !["Enter", "Delete", "Escape"].includes(event.key)) return;
          event.preventDefault();
          event.stopPropagation();
          if (event.key === "Enter") openNoteExcelChart(context, chart.id);
          else if (event.key === "Delete") deleteChart();
          else context.focus();
        });
        heading.append(element("strong", "", title), edit, deleteButton);
        const status = element("p", "note-chart-status");
        status.setAttribute("role", "status");
        view.append(heading, status);
        paintPlot(view, chart, table, canvasObservers, excelNumberDisplayOptions(markdown, tableId));
        block.append(view);
        block.classList.add("note-chart-block");
        const rawTitle = block.title;
        block.removeAttribute("title");
        views.set(block, {
          source: block.dataset.src,
          cleanup() {
            const canvas = view.querySelector("canvas");
            canvasObservers.get(canvas)?.observer.disconnect();
            canvasObservers.delete(canvas);
            view.remove();
            block.classList.remove("note-chart-block");
            if (rawTitle) block.title = rawTitle;
          }
        });
      }
    }
    refresh();
    return {
      refresh,
      destroy() {
        theme.disconnect();
        dialogs.get(context)?.remove();
        dialogs.delete(context);
        for (const view of views.values()) view.cleanup();
        views.clear();
      }
    };
  }
  function addField(parent, label, control) {
    const line = element("label", "note-chart-field");
    line.append(element("span", "", label), control);
    parent.append(line);
  }
  function option(text, value) {
    const node2 = element("option", "", text);
    node2.value = value;
    return node2;
  }
  function openNoteExcelChart(context, chartId) {
    const state = context.getState();
    if (typeof state.markdown !== "string" || document.querySelector(".note-chart-dialog[open]")) return false;
    if (!chartId && state.editing) return false;
    const original = chartId ? readExcelChart(state.markdown, chartId)?.definition : null;
    if (chartId && !original) return false;
    const tableId = original?.source.tableId ?? state.tableId;
    const table = readExcelTable(state.markdown, tableId);
    const source = original?.source ?? (table && selectionSource(table, state));
    if (!source) return false;
    const dialog = element("dialog", "note-chart-dialog");
    const heading = original ? "차트 편집" : "차트 만들기";
    dialog.setAttribute("aria-label", heading);
    const form = element("form", "note-chart-form");
    form.append(element("h2", "", heading));
    const presentation = original?.presentation ?? defaultPresentation;
    const displayFields = element("div", "note-chart-fields");
    const title = element("input");
    const xTitle = element("input");
    const yTitle = element("input");
    for (const [key3, label, input2] of [
      ["title", "차트 제목", title],
      ["xTitle", "가로축 제목", xTitle],
      ["yTitle", "세로축 제목", yTitle]
    ]) {
      input2.maxLength = EXCEL_CHART_LABEL_LIMIT;
      input2.value = presentation[key3];
      addField(displayFields, label, input2);
    }
    const kind = element("select");
    for (const [value, label] of Object.entries(kinds)) kind.append(option(label, value));
    kind.value = original?.kind ?? "bar";
    addField(displayFields, "차트 유형", kind);
    form.append(displayFields);
    const message = element("p", "note-chart-message");
    message.setAttribute("role", "status");
    const initialData = resolveExcelChartData(table, source, excelNumberDisplayOptions(state.markdown, tableId));
    message.textContent = labels[initialData.status] ?? "";
    let buildSource = () => ({ ...source, xAxis: kind.value === "scatter" ? "number" : "category" });
    if (table) {
      const sourceFields = element("div", "note-chart-fields");
      const rows = element("input");
      const heldRows = lookupRows(table, source.rowIds);
      const rowsText = heldRows.length === source.rowIds.length ? formatRows(heldRows) : "";
      rows.value = rowsText;
      rows.placeholder = "예: 2:10, 12";
      rows.title = "행 번호나 범위를 쉼표로 구분해 입력하세요.";
      rows.maxLength = 6e3;
      const header = element("input");
      header.inputMode = "numeric";
      header.placeholder = "없음";
      if (source.headerRowId) header.value = lookupRows(table, [source.headerRowId])[0] ?? "";
      const missingHeader = source.headerRowId != null && !header.value;
      let headerEdited = false;
      header.addEventListener("input", () => {
        headerEdited = true;
      });
      const x = element("select");
      const series = element("fieldset", "note-chart-series");
      series.append(element("legend", "", "세로축 계열"));
      const columns = /* @__PURE__ */ new Set([...source.yColumnIds, ...table.columns]);
      const active = new Set(source.yColumnIds);
      const headerLabel = (column) => {
        const index = table.columns.indexOf(column);
        if (index < 0) return "삭제된 열";
        const row = table.rows[Number(header.value) - 1];
        const letter = columnName2(index);
        const label = row?.cells[index]?.displayText.trim();
        return label ? `${letter} · ${label.slice(0, 60)}` : `${letter}열`;
      };
      if (!table.columns.includes(source.xColumnId)) x.append(option("삭제된 열 · 다시 선택", ""));
      for (const column of table.columns) x.append(option(headerLabel(column), column));
      x.value = table.columns.includes(source.xColumnId) ? source.xColumnId : "";
      for (const column of columns) {
        const checkbox = element("input");
        checkbox.type = "checkbox";
        checkbox.checked = active.has(column);
        const label = element("label");
        label.append(checkbox, element("span", "", headerLabel(column)));
        series.append(label);
        checkbox.addEventListener("change", () => {
          if (checkbox.checked) active.add(column);
          else active.delete(column);
        });
        header.addEventListener("input", () => {
          label.lastChild.textContent = headerLabel(column);
        });
      }
      header.addEventListener("input", () => {
        for (const choice of x.options) {
          if (choice.value) choice.textContent = headerLabel(choice.value);
        }
      });
      addField(sourceFields, `데이터 행 (1–${table.rows.length})`, rows);
      addField(sourceFields, "머리글 행", header);
      addField(sourceFields, "가로축 열", x);
      form.append(sourceFields, series);
      buildSource = () => {
        const rowIds = rowsText && rows.value === rowsText ? source.rowIds : parseRows(rows.value, table);
        const headerValue = header.value.trim();
        const rowNumber = Number(headerValue);
        const headerRowId = headerValue && /^\d{1,4}$/.test(headerValue) ? table.rows[rowNumber - 1]?.id : null;
        if (!rowIds || !x.value || !active.size || [...active].some((column) => !table.columns.includes(column)) || missingHeader && !headerEdited || headerValue && !headerRowId || rowIds.includes(headerRowId)) return null;
        return {
          tableId,
          rowIds,
          headerRowId,
          xColumnId: x.value,
          yColumnIds: [...active],
          xAxis: kind.value === "scatter" ? "number" : "category"
        };
      };
    }
    const actions = element("div", "note-chart-actions");
    const cancel = button2("취소", "note-chart-button");
    const apply = button2(original ? "적용" : "차트 만들기", "note-chart-button note-chart-primary");
    apply.type = "submit";
    actions.append(cancel, apply);
    form.append(message, actions);
    dialog.append(form);
    const activeElement = document.activeElement;
    let committed = false;
    dialog.addEventListener("close", () => {
      dialogs.delete(context);
      dialog.remove();
      if (!committed && activeElement?.isConnected) activeElement.focus();
      else {
        const chartView = [...document.querySelectorAll("[data-note-chart-id]")].find((node2) => node2.dataset.noteChartId === chartId);
        if (chartView) chartView.focus();
        else context.focus();
      }
    });
    cancel.addEventListener("click", () => dialog.close());
    dialog.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && (event.isComposing || event.keyCode === 229)) event.preventDefault();
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const latest = context.getState();
      if (typeof latest.markdown !== "string") return;
      const nextSource = buildSource();
      if (!nextSource) {
        message.textContent = "데이터 행, 머리글 행과 축에 연결할 열을 확인하세요. 세로축 계열을 하나 이상 선택해야 해요.";
        return;
      }
      if (original) {
        const current = readExcelChart(latest.markdown, chartId);
        if (JSON.stringify(current?.definition) !== JSON.stringify(original)) {
          message.textContent = "편집 중 차트가 바뀌었어요. 창을 닫고 다시 여세요.";
          return;
        }
      } else {
        do {
          chartId = crypto.randomUUID();
        } while (!canInsertExcelChart(latest.markdown, chartId));
      }
      if (table) {
        const latestTable = readExcelTable(latest.markdown, tableId);
        const data = resolveExcelChartData(latestTable, nextSource, excelNumberDisplayOptions(latest.markdown, tableId));
        if (data.status !== "ready") {
          message.textContent = labels[data.status];
          return;
        }
      }
      const nextPresentation = { title: title.value.trim(), xTitle: xTitle.value.trim(), yTitle: yTitle.value.trim() };
      if (original && original.kind === kind.value && Object.keys(nextPresentation).every((key3) => nextPresentation[key3] === presentation[key3]) && JSON.stringify({ ...source, headerRowId: source.headerRowId ?? null }) === JSON.stringify({ ...source, ...nextSource, headerRowId: nextSource.headerRowId ?? null })) {
        dialog.close();
        return;
      }
      const usePresentation = Object.values(nextPresentation).some(Boolean);
      const definition = {
        version: usePresentation ? 2 : 1,
        id: chartId,
        kind: kind.value,
        source: nextSource,
        ...usePresentation ? { presentation: nextPresentation } : {}
      };
      const next = original ? replaceExcelChart(latest.markdown, chartId, definition) : insertExcelChart(latest.markdown, definition);
      if (next === latest.markdown) {
        dialog.close();
        return;
      }
      if (next === null || !context.commit(next, {
        expected: latest.markdown,
        label: original ? "차트 편집" : "차트 만들기"
      })) {
        message.textContent = "차트 변경을 적용하지 못했어요. 본문 상태를 확인해 주세요.";
        return;
      }
      committed = true;
      dialog.close();
    });
    document.body.append(dialog);
    dialogs.set(context, dialog);
    dialog.showModal();
    return true;
  }

  // web/js/excel-conditional-block.js
  var FENCE = "mi-excel-conditional";
  var OPEN3 = /^(`{3,}|~{3,})mi-excel-conditional[ \t]*$/;
  var RECORD_LIMIT = 512 * 1024;
  var COLOR = /^#[0-9a-f]{6}$/i;
  var comparisons = ["eq", "ne", "gt", "gte", "lt", "lte", "between", "notBetween"];
  var isRecord2 = (value) => Object.getPrototypeOf(value ?? false) === Object.prototype;
  var only = (value, keys) => isRecord2(value) && Object.keys(value).every((key3) => keys.includes(key3));
  var MAX_EXCEL_CONDITIONAL_RULES = 64;
  function validIds(ids, max) {
    return Array.isArray(ids) && ids.length > 0 && ids.length <= max && new Set(ids).size === ids.length && [...ids].every(isExcelTableId);
  }
  function validCondition(condition) {
    switch (condition?.kind) {
      case "number": {
        if (!only(condition, ["kind", "operator", "operands"]) || !comparisons.includes(condition.operator) || !Array.isArray(condition.operands)) return false;
        const interval = ["between", "notBetween"].includes(condition.operator);
        const { operands } = condition;
        return operands.length === (interval ? 2 : 1) && [...operands].every(Number.isFinite) && (!interval || operands[0] <= operands[1]);
      }
      case "text":
        return only(condition, ["kind", "operator", "text"]) && ["eq", "contains"].includes(condition.operator) && typeof condition.text === "string" && condition.text.length > 0 && condition.text.length <= 256;
      case "blank":
      case "error":
        return only(condition, ["kind"]);
      case "formula":
        return only(condition, ["kind", "formula"]) && typeof condition.formula === "string" && /^=[^\r\n]+$/.test(condition.formula) && condition.formula.length <= 4096;
      default:
        return false;
    }
  }
  function isExcelConditionalRule(rule) {
    return only(rule, ["id", "rowIds", "columnIds", "condition", "style", "enabled", "stopIfTrue"]) && isExcelTableId(rule.id) && validIds(rule.rowIds, 1e3) && validIds(rule.columnIds, 60) && rule.rowIds.length * rule.columnIds.length <= 1e4 && typeof rule.enabled === "boolean" && typeof rule.stopIfTrue === "boolean" && validCondition(rule.condition) && only(rule.style, ["background-color", "color", "font-weight"]) && Object.keys(rule.style).length > 0 && Object.entries(rule.style).every(([key3, value]) => key3 === "font-weight" ? value === "bold" : typeof value === "string" && COLOR.test(value));
  }
  function validDefinition(value) {
    return only(value, ["version", "tableId", "rules"]) && value.version === 1 && isExcelTableId(value.tableId) && Array.isArray(value.rules) && value.rules.length <= MAX_EXCEL_CONDITIONAL_RULES && [...value.rules].every(isExcelConditionalRule) && new Set(value.rules.map((rule) => rule.id)).size === value.rules.length;
  }
  function readPayload3(block) {
    if (block.kind !== "code") return null;
    const match = OPEN3.exec(block.src.split(/\r\n?|\n/, 1)[0]);
    if (!match) return null;
    const lines = block.src.split(/\r\n?|\n/);
    if (lines.length < 3) return null;
    const close = new RegExp(`^ {0,3}\\${match[1][0]}{${match[1].length},}[ \\t]*$`);
    if (!close.test(lines.at(-1))) return null;
    try {
      return JSON.parse(lines.slice(1, -1).join("\n"));
    } catch {
      return null;
    }
  }
  function inspectExcelConditionalBlock(block) {
    if (typeof block?.src !== "string" || block.src.length > RECORD_LIMIT) return null;
    const definition = readPayload3(block);
    return validDefinition(definition) ? definition : null;
  }
  function serializeExcelConditional(definition, eol = "\n") {
    if (!validDefinition(definition) || !["\n", "\r\n", "\r"].includes(eol)) return null;
    const source = ["```" + FENCE, JSON.stringify(definition), "```"].join(eol);
    return source.length <= RECORD_LIMIT ? source : null;
  }
  function findDefinition(document2, tableId) {
    let entry = null;
    for (const block of document2.blocks) {
      const definition = readPayload3(block);
      if (definition?.tableId !== tableId) continue;
      if (entry || block.src.length > RECORD_LIMIT || !validDefinition(definition)) return { status: "unsupported" };
      entry = { status: "ready", block, definition };
    }
    return entry ?? { status: "empty" };
  }
  function readExcelConditional(markdown, tableId) {
    if (!isExcelTableId(tableId)) return { status: "unsupported" };
    const { status, definition } = findDefinition(segment(markdown), tableId);
    return definition ? { status, definition } : { status };
  }
  function replaceExcelConditional(markdown, tableId, rules) {
    if (!readExcelTable(markdown, tableId)) return null;
    const document2 = segment(markdown);
    const entry = findDefinition(document2, tableId);
    if (entry.status === "unsupported") return null;
    const tableBlock = document2.blocks.find((block) => inspectExcelTableBlock(block)?.id === tableId);
    const target = entry.block ?? tableBlock;
    const eol = target.src.match(/\r\n?|\n/)[0];
    const definition = { version: 1, tableId, rules };
    const source = serializeExcelConditional(definition, eol);
    if (source === null) return null;
    if (entry.block) {
      if (!rules.length) {
        const index = document2.blocks.indexOf(entry.block);
        const previous = document2.blocks[index - 1];
        if (previous === tableBlock && previous.gap === eol.repeat(2)) {
          previous.gap = "";
        }
        entry.block.src = "";
      } else {
        entry.block.src = source;
      }
    } else if (rules.length) {
      tableBlock.src += eol.repeat(2) + source;
    }
    const updated = joinBlocks(document2);
    const found = readExcelConditional(updated, tableId);
    return found.status === (rules.length ? "ready" : "empty") ? updated : null;
  }
  function copyExcelConditional(definition, source, destination, newId) {
    if (!validDefinition(definition) || definition.tableId !== source.id || source.id === destination.id || source.rows.length !== destination.rows.length || source.columns.length !== destination.columns.length) return null;
    const rows = new Map(source.rows.map((row, index) => [row.id, destination.rows[index].id]));
    const columns = new Map(source.columns.map((id, index) => [id, destination.columns[index]]));
    const rules = definition.rules.flatMap((rule) => {
      if (rule.condition.kind === "formula" && (!rows.has(rule.rowIds[0]) || !columns.has(rule.columnIds[0]))) return [];
      const rowIds = rule.rowIds.filter((id) => rows.has(id)).map((id) => rows.get(id));
      const columnIds = rule.columnIds.filter((id) => columns.has(id)).map((id) => columns.get(id));
      return rowIds.length && columnIds.length ? [{ ...structuredClone(rule), id: newId(), rowIds, columnIds }] : [];
    });
    const copied = { version: 1, tableId: destination.id, rules };
    return validDefinition(copied) ? copied : null;
  }

  // web/js/excel-conditional.js
  var comparison = /* @__PURE__ */ new Map([
    ["eq", (value, limit2) => value === limit2],
    ["ne", (value, limit2) => value !== limit2],
    ["gt", (value, limit2) => value > limit2],
    ["gte", (value, limit2) => value >= limit2],
    ["lt", (value, limit2) => value < limit2],
    ["lte", (value, limit2) => value <= limit2],
    ["between", (value, lower, upper) => value >= lower && value <= upper],
    ["notBetween", (value, lower, upper) => value < lower || value > upper]
  ]);
  function excelConditionalCellValue(cell) {
    if (!cell) return { type: "blank" };
    if (cell.value?.type === "number" && isExcelNumber(cell.value.raw)) {
      return { type: "number", value: Number(cell.value.raw) };
    }
    if (cell.value?.type === "text") {
      return { type: "text", value: cell.value.raw };
    }
    if (cell.displayText === "") return { type: "blank" };
    return { type: "text", value: cell.displayText };
  }
  function createExcelConditionalStyles(table, rules, { cellValue, evaluateFormula, onFormulaError } = {}) {
    const rowIndex = new Map(table.rows.map((row, index) => [row.id, index]));
    const columnIndex = new Map(table.columns.map((id, index) => [id, index]));
    const byRow = /* @__PURE__ */ new Map();
    for (const rule of rules) {
      if (!rule.enabled) continue;
      const columns = new Set(rule.columnIds.filter((id) => columnIndex.has(id)));
      if (!columns.size) continue;
      const anchor = { row: rowIndex.get(rule.rowIds[0]), column: columnIndex.get(rule.columnIds[0]) };
      for (const rowId of rule.rowIds) {
        if (!rowIndex.has(rowId)) continue;
        if (!byRow.has(rowId)) byRow.set(rowId, []);
        byRow.get(rowId).push({ rule, columns, anchor });
      }
    }
    return (row, column) => {
      const rowId = table.rows[row].id;
      const columnId = table.columns[column];
      const overrides = {};
      let value;
      for (const { rule, columns, anchor } of byRow.get(rowId) ?? []) {
        if (!columns.has(columnId)) continue;
        value ??= cellValue?.(row, column) ?? excelConditionalCellValue(table.rows[row].cells[column]);
        const checkFormula = rule.condition.kind === "formula" ? (formula) => {
          const position = { row, column, anchor, rule };
          const result = !evaluateFormula ? { type: "error", code: "수식 엔진 연결이 필요해요." } : anchor.row === void 0 || anchor.column === void 0 ? { type: "error", code: "#REF!" } : evaluateFormula(formula, position);
          if (result?.type === "error") onFormulaError?.(result.code, position);
          return result;
        } : void 0;
        if (!matchesExcelCondition(rule.condition, value, checkFormula)) continue;
        for (const [key3, setting] of Object.entries(rule.style)) {
          if (!Object.hasOwn(overrides, key3)) overrides[key3] = setting;
        }
        if (rule.stopIfTrue) break;
      }
      return overrides;
    };
  }
  function matchesExcelCondition(condition, cellValue, evaluateFormula) {
    if (!cellValue) return false;
    switch (condition.kind) {
      case "number": {
        const compare2 = comparison.get(condition.operator);
        return cellValue.type === "number" && Number.isFinite(cellValue.value) && compare2?.(cellValue.value, ...condition.operands) === true;
      }
      case "text": {
        if (cellValue.type !== "text") return false;
        const value = cellValue.value.toLowerCase();
        const target = condition.text.toLowerCase();
        return condition.operator === "eq" ? value === target : value.includes(target);
      }
      case "blank":
        return cellValue.type === "blank" || cellValue.type === "text" && cellValue.value === "";
      case "error":
        return cellValue.type === "error";
      case "formula": {
        const result = evaluateFormula?.(condition.formula);
        return result?.type === "boolean" && result.value === true;
      }
      default:
        return false;
    }
  }

  // web/js/excel-conditional-range.js
  function columnName3(index) {
    let result = "";
    for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
      result = String.fromCharCode(65 + (n - 1) % 26) + result;
    }
    return result;
  }
  function excelConditionalAddress(row, column) {
    return columnName3(column) + (row + 1);
  }
  function coordinate(address2) {
    const match = /^\$?([A-Z]{1,2})\$?([1-9]\d{0,3})$/.exec(address2);
    if (!match) return null;
    const column = [...match[1]].reduce((n, char) => n * 26 + char.charCodeAt(0) - 64, 0);
    return [Number(match[2]) - 1, column - 1];
  }
  function intervals(indices) {
    const result = [];
    for (const index of indices) {
      const last = result.at(-1);
      if (last && index === last[1] + 1) last[1] = index;
      else result.push([index, index]);
    }
    return result;
  }
  function excelConditionalRangeLabel(table, { rowIds, columnIds }) {
    const rows = new Set(rowIds);
    const columns = new Set(columnIds);
    const rowRuns = intervals(table.rows.flatMap((row, index) => rows.has(row.id) ? [index] : []));
    const colRuns = intervals(table.columns.flatMap((col, index) => columns.has(col) ? [index] : []));
    return rowRuns.flatMap(([r0, r1]) => colRuns.map(([c0, c1]) => {
      const first = excelConditionalAddress(r0, c0);
      return r0 === r1 && c0 === c1 ? first : first + ":" + excelConditionalAddress(r1, c1);
    })).join(", ");
  }
  function parseExcelConditionalRange(table, source) {
    if (source.length > 1e5) return null;
    const columns = /* @__PURE__ */ new Set();
    const rows = /* @__PURE__ */ new Set();
    const cells = /* @__PURE__ */ new Set();
    const width = table.columns.length;
    let scanned = 0;
    for (const token of source.toUpperCase().split(",")) {
      const corners = token.trim().split(/\s*:\s*/);
      if (corners.length > 2) return null;
      const start = coordinate(corners[0]);
      const finish = coordinate(corners[1] ?? corners[0]);
      if (!start || !finish) return null;
      const [r0, r1] = [start[0], finish[0]].sort((a, b) => a - b);
      const [c0, c1] = [start[1], finish[1]].sort((a, b) => a - b);
      if (r1 >= table.rows.length || c1 >= width) return null;
      scanned += (r1 - r0 + 1) * (c1 - c0 + 1);
      if (scanned > table.rows.length * width * 2) return null;
      for (let row = r0; row <= r1; row++) {
        rows.add(row);
        for (let column = c0; column <= c1; column++) {
          columns.add(column);
          cells.add(row * width + column);
        }
      }
    }
    if (rows.size * columns.size !== cells.size) return null;
    for (const [row, entry] of table.rows.entries()) {
      for (const [column, cell] of entry.cells.entries()) {
        const rowSpan = cell?.rowSpan ?? 1;
        const colSpan = cell?.colSpan ?? 1;
        if (rowSpan === 1 && colSpan === 1) continue;
        let selected = 0;
        for (let y = row; y < row + rowSpan; y++) {
          for (let x = column; x < column + colSpan; x++) {
            if (cells.has(y * width + x)) selected++;
          }
        }
        if (selected && selected !== rowSpan * colSpan) return null;
      }
    }
    return {
      rowIds: table.rows.flatMap((row, index) => rows.has(index) ? [row.id] : []),
      columnIds: table.columns.filter((_, index) => columns.has(index))
    };
  }

  // web/js/excel-conditional-view.js
  var overrideProperties = {
    "background-color": "fill",
    color: "ink",
    "font-weight": "weight"
  };
  var paintedCell = Object.values(overrideProperties).map((part) => `td[data-excel-conditional-${part}]`).join(", ");
  function mountExcelConditionalStylesheet() {
  }
  function paint(cell, styles) {
    for (const [key3, part] of Object.entries(overrideProperties)) {
      const property = `--excel-conditional-${part}`;
      cell.toggleAttribute(`data-excel-conditional-${part}`, !!styles?.[key3]);
      if (styles?.[key3]) cell.style.setProperty(property, styles[key3]);
      else cell.style.removeProperty(property);
    }
  }
  function restrictConditionalSpill(grid) {
    for (const span of grid.querySelectorAll(".note-excel-overflow")) {
      const cell = span.closest("td");
      const saved = span.dataset.conditionalBaseClip ?? span.style.clipPath;
      span.dataset.conditionalBaseClip = saved;
      span.style.clipPath = saved;
      const inner2 = saved.startsWith("inset(") && saved.slice(6, -1);
      if (!inner2) continue;
      const tokens = [];
      let depth = 0, token = "";
      for (const char of inner2) {
        if (char === "(") depth++;
        else if (char === ")") depth--;
        if (/\s/.test(char) && depth === 0) {
          if (token) tokens.push(token);
          token = "";
        } else token += char;
      }
      if (token) tokens.push(token);
      if (tokens.length !== 4) continue;
      const box = cell.getBoundingClientRect();
      let left = tokens[3], right = tokens[1], leftBound = -Infinity, rightBound = -Infinity;
      for (const neighbor of cell.parentElement.cells) {
        if (neighbor === cell || !neighbor.hasAttribute("data-excel-conditional-fill")) continue;
        const bound = neighbor.getBoundingClientRect();
        if (bound.right <= box.left + 0.5) leftBound = Math.max(leftBound, Math.min(0, bound.right - box.left));
        else if (bound.left >= box.right - 0.5) rightBound = Math.max(rightBound, Math.min(0, box.right - bound.left));
      }
      if (Number.isFinite(leftBound)) left = `max(${left}, ${leftBound}px)`;
      if (Number.isFinite(rightBound)) right = `max(${right}, ${rightBound}px)`;
      span.style.clipPath = `inset(${tokens[0]} ${right} ${tokens[2]} ${left})`;
    }
  }
  function refreshExcelConditional(root, markdown, formulaAccessForTable) {
    const selector = "[data-raw][data-excel-id]";
    const blocks2 = root.matches?.(selector) ? [root] : root.querySelectorAll(selector);
    const hasRules = markdown.includes("mi-excel-conditional");
    mountExcelConditionalStylesheet(root.ownerDocument ?? root);
    for (const block of blocks2) {
      const grid = block.querySelector(":scope > .note-excel-grid");
      if (!grid) continue;
      const definition = hasRules && readExcelConditional(markdown, block.dataset.excelId).definition;
      const table = definition && readExcelTable(markdown, definition.tableId);
      if (!table || !definition.rules.some((rule) => rule.enabled)) {
        for (const cell of grid.querySelectorAll(paintedCell)) paint(cell, null);
        restrictConditionalSpill(grid);
        block.querySelector(":scope > .excel-conditional-status")?.remove();
        continue;
      }
      const errors = /* @__PURE__ */ new Set();
      const overlay = createExcelConditionalStyles(table, definition.rules, {
        ...formulaAccessForTable?.(table),
        onFormulaError: (code) => errors.add(code)
      });
      const rowIndices = new Map(table.rows.map((row, index) => [row.id, index]));
      for (const cell of grid.querySelectorAll("td[data-excel-row][data-excel-x]")) {
        const row = rowIndices.get(cell.dataset.excelRow);
        const column = Number(cell.dataset.excelX);
        const style = row !== void 0 && column >= 0 && column < table.columns.length ? overlay(row, column) : null;
        paint(cell, style);
      }
      restrictConditionalSpill(grid);
      let status = block.querySelector(":scope > .excel-conditional-status");
      if (errors.size) {
        if (!status) {
          status = document.createElement("p");
          status.className = "excel-conditional-status";
          status.setAttribute("role", "status");
          block.append(status);
        }
        status.textContent = `조건부 서식 수식 오류: ${[...errors].join(", ")}`;
      } else status?.remove();
    }
    for (const block of root.querySelectorAll('[data-raw][data-k="code"]:not([data-excel-id])')) {
      const definition = inspectExcelConditionalBlock({ kind: "code", src: block.dataset.src });
      const live = definition && readExcelTable(markdown, definition.tableId) && readExcelConditional(markdown, definition.tableId).status === "ready";
      block.toggleAttribute("data-excel-conditional-metadata", !!live);
    }
  }

  // web/js/excel-conditional-dialog.js
  var kinds2 = {
    number: "숫자 비교",
    text: "텍스트",
    blank: "빈 값",
    error: "계산 오류",
    formula: "수식"
  };
  var PREVIEW_CELL_LIMIT = 200;
  var operators = {
    number: {
      gt: "보다 큼",
      gte: "이상",
      lt: "보다 작음",
      lte: "이하",
      eq: "같음",
      ne: "같지 않음",
      between: "사이 (경계 포함)",
      notBetween: "범위 밖"
    },
    text: { contains: "포함", eq: "같음" }
  };
  function ruleTitle(draft) {
    const operator = operators[draft.kind]?.[draft.operator];
    if (draft.kind === "formula") return draft.first || kinds2.formula;
    if (!operator) return kinds2[draft.kind];
    const values = ["between", "notBetween"].includes(draft.operator) ? `${draft.first} ~ ${draft.second}` : draft.first;
    return values ? `${values} ${operator}` : kinds2[draft.kind];
  }
  function draftRule(table, rule) {
    const { condition, style } = rule;
    const range = excelConditionalRangeLabel(table, rule);
    return {
      rule,
      range,
      kind: condition.kind,
      operator: condition.operator,
      first: condition.operands?.[0]?.toString() ?? condition.text ?? condition.formula ?? "",
      second: condition.operands?.[1]?.toString() ?? "",
      enabled: rule.enabled,
      stop: rule.stopIfTrue,
      bold: style["font-weight"] === "bold",
      fill: !!style["background-color"],
      fillColor: style["background-color"] ?? "#9e2f4a",
      ink: !!style.color,
      inkColor: style.color ?? "#ffffff"
    };
  }
  function toRule(table, draft, formulaAccess) {
    const { rule, range, kind, operator, first, second } = draft;
    const ids = range === excelConditionalRangeLabel(table, rule) ? rule : parseExcelConditionalRange(table, range);
    if (!ids) return { error: "표 안의 범위를 입력하고 병합 셀은 전체를 포함해 주세요." };
    const condition = { kind };
    if (kind === "number") {
      const inputs = ["between", "notBetween"].includes(operator) ? [first.trim(), second.trim()] : [first.trim()];
      if (!inputs.every(isExcelNumber)) return { error: "비교할 숫자를 입력해 주세요." };
      condition.operator = operator;
      condition.operands = inputs.map(Number);
      if (condition.operands[0] > condition.operands[1]) return { error: "상한은 하한 이상이어야 해요." };
    } else if (kind === "text") {
      if (!first.length) return { error: "비교할 텍스트를 입력해 주세요." };
      condition.operator = operator;
      condition.text = first;
    } else if (kind === "formula") {
      condition.formula = first.trim();
      if (!condition.formula.startsWith("=") || condition.formula.length < 2) return { error: "=로 시작하는 수식을 입력해 주세요." };
      if (!formulaAccess?.evaluateFormula && condition.formula !== rule.condition.formula) {
        return { error: "수식 규칙 편집에는 수식 엔진 연결이 필요해요." };
      }
      const error2 = formulaAccess?.checkFormula?.(condition.formula);
      if (error2) return { error: `조건 수식을 확인해 주세요. ${error2}` };
    }
    const style = {};
    if (draft.fill) style["background-color"] = draft.fillColor;
    if (draft.ink) style.color = draft.inkColor;
    if (draft.bold) style["font-weight"] = "bold";
    if (!Object.keys(style).length) return { error: "적용할 서식을 하나 이상 선택해 주세요." };
    const result = {
      id: rule.id,
      rowIds: ids.rowIds,
      columnIds: ids.columnIds,
      condition,
      style,
      enabled: draft.enabled,
      stopIfTrue: draft.stop
    };
    return isExcelConditionalRule(result) ? { rule: result } : { error: "규칙의 입력 범위 또는 길이를 확인해 주세요." };
  }
  function selectedIds(table, state) {
    const { range, rowId, columnId } = state;
    if (range) {
      return {
        rowIds: table.rows.slice(range.r0, range.r1 + 1).map((row) => row.id),
        columnIds: table.columns.slice(range.c0, range.c1 + 1)
      };
    }
    return { rowIds: [rowId], columnIds: [columnId] };
  }
  function cellSamples(table, rule) {
    const rows = new Set(rule.rowIds);
    const columns = new Set(rule.columnIds);
    const covered = /* @__PURE__ */ new Set();
    const samples = [];
    const stride = table.columns.length;
    for (const [y, row] of table.rows.entries()) {
      for (const [x, cell] of row.cells.entries()) {
        if (covered.has(y * stride + x)) continue;
        for (let r = y; r < y + (cell?.rowSpan ?? 1); r++) {
          for (let c = x; c < x + (cell?.colSpan ?? 1); c++) {
            if (r !== y || c !== x) covered.add(r * stride + c);
          }
        }
        if (rows.has(row.id) && columns.has(table.columns[x])) samples.push({ x, y, cell });
      }
    }
    return samples;
  }
  function openExcelConditional(context) {
    const visible = document.querySelector(".excel-conditional-dialog[open]");
    if (visible) return false;
    const state = context.getState();
    const table = state && readExcelTable(state.markdown, state.tableId);
    if (!table) return false;
    const initialRules = readExcelConditional(state.markdown, table.id);
    if (initialRules.status === "unsupported") {
      toast("이 표의 조건부 서식 블록이 중복되었거나 지원 버전이 아니에요.", { error: true });
      return false;
    }
    const supportsFormula = !!context.conditionalFormulaAccess?.(table)?.evaluateFormula;
    const drafts = (initialRules.definition?.rules ?? []).map((rule) => draftRule(table, rule));
    const target = selectedIds(table, state);
    let selected = 0;
    let previewFrame;
    mountExcelConditionalStylesheet();
    const dialog = document.createElement("dialog");
    dialog.className = "excel-conditional-dialog";
    dialog.setAttribute("aria-labelledby", "excel-conditional-title");
    dialog.innerHTML = `
    <header class="excel-conditional-heading">
      <div><h2 id="excel-conditional-title">조건부 서식</h2><p data-selection></p></div>
      <button type="button" class="ib" data-close aria-label="닫기">×</button>
    </header>
    <form novalidate>
      <div class="excel-conditional-body">
        <div class="excel-conditional-rules">
          <div class="excel-conditional-rule-heading">
            <h3>우선순위</h3>
            <button type="button" class="btn sm ghost" data-add>규칙 추가</button>
          </div>
          <ol aria-label="규칙 우선순위" data-list></ol>
          <div class="excel-conditional-reorder">
            <button type="button" class="btn sm ghost" data-up aria-label="선택 규칙 위로">↑</button>
            <button type="button" class="btn sm ghost" data-down aria-label="선택 규칙 아래로">↓</button>
            <button type="button" class="btn sm ghost" data-duplicate>복제</button>
            <button type="button" class="btn sm ghost danger" data-delete>삭제</button>
          </div>
        </div>
        <div class="excel-conditional-fields" data-fields hidden>
          <label>적용 범위 <input name="range" type="text" inputmode="text" placeholder="A1:B4" spellcheck="false"></label>
          <div class="excel-conditional-pair">
            <label>조건 <select name="kind"></select></label>
            <label data-operators>비교 <select name="operator"></select></label>
          </div>
          <div class="excel-conditional-pair">
            <label data-first><span data-first-label>기준값</span> <input name="first" type="text" maxlength="4096" autocomplete="off"></label>
            <label data-second>상한 <input name="second" type="text" maxlength="64" autocomplete="off"></label>
          </div>
          <fieldset>
            <legend>표시 서식</legend>
            <label><input name="fill" type="checkbox"> 채우기</label>
            <input name="fillColor" type="color" aria-label="채우기 색">
            <label><input name="ink" type="checkbox"> 글자색</label>
            <input name="inkColor" type="color" aria-label="글자색 선택">
            <label><input name="bold" type="checkbox"> 굵게</label>
          </fieldset>
          <div class="excel-conditional-flags">
            <label><input name="enabled" type="checkbox"> 사용</label>
            <label><input name="stop" type="checkbox"> 일치하면 아래 규칙 중지</label>
          </div>
          <section class="excel-conditional-preview" aria-label="미리보기">
            <h3>미리보기</h3>
            <p data-preview-status></p>
            <ol data-samples></ol>
          </section>
        </div>
        <p class="excel-conditional-empty" data-empty>선택한 범위에 적용할 규칙을 추가하세요.</p>
      </div>
      <footer>
        <p data-error role="alert"></p>
        <div>
          <button type="button" class="btn ghost" data-close>취소</button>
          <button type="submit" class="btn excel-conditional-primary">적용</button>
        </div>
      </footer>
    </form>`;
    const get = (key3) => dialog.querySelector(`[data-${key3}]`);
    const form = dialog.querySelector("form");
    const controls = form.elements;
    const rangeLabel = excelConditionalRangeLabel(table, target);
    get("selection").textContent = rangeLabel ? `현재 선택 ${rangeLabel}` : "Excel 표";
    const options = (control, entries, value) => {
      control.replaceChildren(...Object.entries(entries).map(([id, label]) => new Option(label, id)));
      control.value = value ?? "";
    };
    const checks = ["fill", "ink", "bold", "enabled", "stop"];
    const fields = ["range", "kind", "operator", "first", "second", "fillColor", "inkColor"];
    function preview() {
      const draft = drafts[selected];
      if (!draft) return;
      const formula = context.conditionalFormulaAccess?.(table);
      const { rule, error: error2 } = toRule(table, draft, formula);
      const list = get("samples");
      list.replaceChildren();
      const status = get("preview-status");
      if (error2) {
        status.textContent = error2;
        return;
      }
      const samples = cellSamples(table, rule);
      if (!samples.length) {
        status.textContent = "참조할 셀이 없어요. 적용 범위를 다시 지정할 수 있어요.";
        return;
      }
      const rules = drafts.flatMap((item) => toRule(table, item, formula).rule ?? []);
      const errors = /* @__PURE__ */ new Set();
      const overlay = createExcelConditionalStyles(table, rules, {
        ...formula,
        onFormulaError: (error3) => errors.add(error3)
      });
      let matched = 0;
      const highlights = [];
      const initial = [];
      const previewed = samples.slice(0, PREVIEW_CELL_LIMIT);
      for (const { x, y, cell } of previewed) {
        const style = overlay(y, x);
        const applied = Object.keys(style).length > 0;
        if (applied) matched++;
        const displayText = formula?.displayText?.(y, x) ?? cell?.displayText;
        const sample2 = { x, y, style, cell, displayText };
        if (initial.length < 6) initial.push(sample2);
        if (applied && highlights.length < 6) highlights.push(sample2);
      }
      const diagnostics = errors.size ? ` · 평가 오류 ${[...errors].slice(0, 3).join(", ")}` : "";
      const scope = samples.length === previewed.length ? `범위 ${samples.length}셀` : `앞 ${previewed.length}셀 (전체 ${samples.length}셀)`;
      status.textContent = `${scope} 중 규칙 적용 ${matched}셀` + diagnostics;
      for (const { x, y, style, cell, displayText } of highlights.length ? highlights : initial) {
        const item = document.createElement("li");
        const address2 = document.createElement("span");
        address2.textContent = excelConditionalAddress(y, x);
        const output = document.createElement("span");
        output.textContent = displayText || "빈 값";
        output.title = output.textContent;
        for (const key3 of ["background-color", "color", "font-weight"]) {
          const value = style[key3] ?? cell?.styles?.[key3];
          if (value) output.style.setProperty(key3, value);
        }
        item.append(address2, output);
        list.append(item);
      }
    }
    function updatePreview() {
      cancelAnimationFrame(previewFrame);
      previewFrame = requestAnimationFrame(preview);
    }
    function mapControls(draft) {
      const hasOperator = !!operators[draft.kind];
      options(controls.operator, operators[draft.kind] ?? {}, draft.operator);
      get("operators").hidden = !hasOperator;
      get("first").hidden = !hasOperator && draft.kind !== "formula";
      get("second").hidden = !["between", "notBetween"].includes(draft.operator);
      get("first-label").textContent = draft.kind === "formula" ? "사용자 지정 수식" : draft.kind === "text" ? "찾을 텍스트" : get("second").hidden ? "기준값" : "하한";
      controls.first.placeholder = draft.kind === "formula" ? "=A1>0" : "";
      controls.fillColor.disabled = !draft.fill;
      controls.inkColor.disabled = !draft.ink;
    }
    function renderList() {
      get("list").replaceChildren(...drafts.map((draft, index) => {
        const item = document.createElement("li");
        const button4 = document.createElement("button");
        const title = document.createElement("strong");
        const subtitle = document.createElement("span");
        title.textContent = ruleTitle(draft);
        title.title = title.textContent;
        subtitle.textContent = (draft.range || "범위 없음") + (draft.enabled ? "" : " · 사용 안 함");
        subtitle.title = subtitle.textContent;
        button4.type = "button";
        button4.setAttribute("aria-pressed", String(index === selected));
        button4.append(title, subtitle);
        button4.onclick = () => {
          selected = index;
          render();
          get("list").children[index]?.firstElementChild.focus();
        };
        item.append(button4);
        return item;
      }));
    }
    function render() {
      const draft = drafts[selected];
      get("error").textContent = "";
      get("fields").hidden = !draft;
      get("empty").hidden = !!draft;
      get("add").disabled = drafts.length >= MAX_EXCEL_CONDITIONAL_RULES;
      get("duplicate").disabled = !draft || get("add").disabled;
      get("delete").disabled = !draft;
      get("up").disabled = !draft || selected === 0;
      get("down").disabled = !draft || selected === drafts.length - 1;
      renderList();
      if (!draft) return;
      const availableKinds = { ...kinds2 };
      if (!supportsFormula && draft.kind !== "formula") delete availableKinds.formula;
      options(controls.kind, availableKinds, draft.kind);
      for (const key3 of fields) controls[key3].value = draft[key3] ?? "";
      for (const key3 of checks) controls[key3].checked = draft[key3];
      mapControls(draft);
      updatePreview();
    }
    form.addEventListener("input", (event) => {
      const draft = drafts[selected];
      const name = event.target.name;
      if (!draft || ![...fields, ...checks].includes(name)) return;
      draft[name] = checks.includes(name) ? event.target.checked : event.target.value;
      if (name === "kind") {
        draft.operator = Object.keys(operators[draft.kind] ?? {})[0];
        draft.first = "";
        draft.second = "";
        controls.first.value = "";
        controls.second.value = "";
      }
      mapControls(draft);
      renderList();
      get("error").textContent = "";
      updatePreview();
    });
    get("add").onclick = () => {
      const next = draftRule(table, {
        ...target,
        id: crypto.randomUUID(),
        enabled: true,
        stopIfTrue: false,
        condition: { kind: "number", operator: "gt", operands: [0] },
        style: { "background-color": "#9e2f4a", color: "#ffffff" }
      });
      drafts.push(next);
      selected = drafts.length - 1;
      render();
      controls.kind.focus();
    };
    get("duplicate").onclick = () => {
      const next = structuredClone(drafts[selected]);
      next.rule.id = crypto.randomUUID();
      drafts.splice(selected + 1, 0, next);
      selected++;
      render();
      get("list").children[selected].firstElementChild.focus();
    };
    get("delete").onclick = () => {
      drafts.splice(selected, 1);
      selected = Math.max(0, Math.min(selected, drafts.length - 1));
      render();
      (get("list").children[selected]?.firstElementChild ?? get("add")).focus();
    };
    function move(offset) {
      const [draft] = drafts.splice(selected, 1);
      selected += offset;
      drafts.splice(selected, 0, draft);
      render();
      get("list").children[selected].firstElementChild.focus();
    }
    get("up").onclick = () => move(-1);
    get("down").onclick = () => move(1);
    form.onsubmit = (event) => {
      event.preventDefault();
      const currentState = context.getState();
      const current = currentState && readExcelTable(currentState.markdown, table.id);
      if (!current || currentState.tableId !== table.id || JSON.stringify(current) !== JSON.stringify(table) || JSON.stringify(readExcelConditional(currentState.markdown, table.id)) !== JSON.stringify(initialRules)) {
        get("error").textContent = "표나 규칙이 바뀌었어요. 창을 닫고 현재 표에서 다시 열어 주세요.";
        return;
      }
      const rules = [];
      const formula = context.conditionalFormulaAccess?.(current);
      for (const [index, draft] of drafts.entries()) {
        const { rule, error: error2 } = toRule(current, draft, formula);
        if (error2) {
          selected = index;
          render();
          get("error").textContent = error2;
          controls.range.focus();
          return;
        }
        rules.push(rule);
      }
      const before = currentState.markdown;
      const after = replaceExcelConditional(before, table.id, rules);
      if (after === null || after !== before && !context.commit(after, { expected: before, label: "조건부 서식" })) {
        get("error").textContent = "규칙을 적용할 수 없어요. 적용 범위나 문서 상태를 확인해 주세요.";
        return;
      }
      dialog.close();
    };
    for (const button4 of dialog.querySelectorAll("[data-close]")) button4.onclick = () => dialog.close();
    dialog.addEventListener("close", () => {
      cancelAnimationFrame(previewFrame);
      dialog.remove();
      context.focus();
    }, { once: true });
    document.body.append(dialog);
    render();
    dialog.showModal();
    (get("list").querySelector("button") ?? get("add")).focus();
    return true;
  }

  // web/js/excel-formula-access.js
  function conditionalFormulaAccess(table, displayOptions) {
    const calculation = calculateExcelTable(table);
    return {
      cellValue: (row, column) => calculation.getCell(row, column),
      displayText: (row, column) => {
        const cell = table.rows[row]?.cells[column];
        return cell ? excelNumberDisplayCell(cell, calculation.getCell(row, column), table.numberSeparators, displayOptions).cell.displayText : "";
      },
      checkFormula: checkExcelCondition,
      evaluateFormula: (source, position) => calculation.evaluateCondition(source, position)
    };
  }

  // web/js/excel-clipboard-formula.js
  function applyObservedExcelFormulas(table, block, { r0 = 0, c0 = 0 } = {}) {
    let next = table;
    const rejected = [];
    for (const observation of block.excel?.formulas ?? []) {
      const { row, col, source } = observation;
      const y = row + r0, x = col + c0;
      const rowId = next.rows[y]?.id, columnId = next.columns[x];
      const candidate = Number.isInteger(row) && Number.isInteger(col) && row >= 0 && col >= 0 && rowId && columnId && editExcelCell(next, rowId, columnId, { displayText: "", value: null, formulaSource: source });
      const formula = candidate?.rows[y].cells[x]?.formula;
      const result = formula && !formula.references.length && calculateExcelTable(candidate).getCell(y, x);
      if (!result || result.type === "error" && !["#DIV/0!", "#VALUE!", "#NUM!"].includes(result.code)) rejected.push(observation);
      else next = candidate;
    }
    return { table: next, notesBlock: { ...block, excel: { ...block.excel, formulas: rejected } } };
  }

  // web/js/excel-table-visibility.js
  var prefix = "<!-- mi-excel-visibility ";
  var limit = 80 * 1024;
  var error = () => ({ error: "visibility" });
  function scan(markdown, id) {
    const parts = markdown.split(/(\r\n?|\n)/);
    const comments = [], tables = [];
    let offset = 0, start = 0, close, inComment = false, tableFence = false;
    for (let i = 0; i < parts.length; i += 2) {
      const line = parts[i], eol = parts[i + 1] ?? "", end = offset + line.length;
      if (close) {
        if (close.test(line)) {
          if (tableFence) {
            const info = inspectExcelTableBlock({ kind: "code", src: markdown.slice(start, end) });
            if (info?.id === id) tables.push({ start, supported: Boolean(info.table) });
          }
          close = null;
        }
      } else if (inComment) {
        inComment = !line.includes("-->");
      } else {
        const open = /^ {0,3}(`{3,}|~{3,})/.exec(line);
        if (open) {
          const marker = open[1];
          start = offset;
          tableFence = line.slice(marker.length).trimEnd() === "mi-excel-table" && line.startsWith(marker);
          close = new RegExp("^ {0,3}" + marker[0] + "{" + marker.length + ",}[ \\t]*$");
        } else if (line.trimStart().startsWith("<!--")) {
          const trimmed = line.trimStart();
          inComment = !line.includes("-->");
          if (trimmed.startsWith(prefix + id) && /\s|^$/.test(trimmed.charAt(prefix.length + id.length)))
            comments.push({ src: line, start: offset, end, eol });
        }
      }
      offset = end + eol.length;
    }
    return { tables, comments, eol: parts[1] || "\n" };
  }
  function inspect(markdown, table) {
    const { tables, comments, eol } = scan(markdown, table.id);
    if (tables.length !== 1 || !tables[0].supported) return error();
    if (comments.length > 1) return error();
    const comment = comments[0];
    const result = { eol, start: tables[0].start, comment, hiddenRowIds: [], hiddenColumnIds: [] };
    if (!comment) return result;
    const header = prefix + table.id + " ";
    const { src } = comment;
    if (src.length > limit || !src.startsWith(header) || !src.endsWith(" -->") || /[\r\n]/.test(src)) return error();
    let data;
    try {
      data = JSON.parse(src.slice(header.length, -4));
    } catch {
      return error();
    }
    if (!Array.isArray(data) || data.length !== 3 || data[0] !== 1) return error();
    const valid2 = (ids, allowed) => Array.isArray(ids) && ids.length < allowed.size && new Set(ids).size === ids.length && ids.every((id) => isExcelTableId(id) && allowed.has(id));
    if (!valid2(data[1], new Set(table.rows.map((row) => row.id))) || !valid2(data[2], new Set(table.columns))) return error();
    const rowIds = table.rows.map((row) => row.id);
    for (const [r, row] of table.rows.entries()) for (const [c, cell] of row.cells.entries()) {
      if (!(cell?.rowSpan > 1 || cell?.colSpan > 1)) continue;
      for (const [span, start, axis, hidden] of [
        [cell?.rowSpan ?? 1, r, rowIds, data[1]],
        [cell?.colSpan ?? 1, c, table.columns, data[2]]
      ]) {
        const band = axis.slice(start, start + span);
        if (band.some((id) => hidden.includes(id)) && !band.every((id) => hidden.includes(id))) return error();
      }
    }
    return { ...result, hiddenRowIds: data[1], hiddenColumnIds: data[2] };
  }
  function readExcelVisibility(markdown, table) {
    const { error: error2, hiddenRowIds, hiddenColumnIds } = inspect(markdown, table);
    return error2 ? { error: error2 } : { hiddenRowIds, hiddenColumnIds };
  }
  function isExcelVisibilityMetadata(markdown, block) {
    const match = /^<!-- mi-excel-visibility ([A-Za-z0-9][A-Za-z0-9_-]{0,63}) .+ -->$/.exec(block.src);
    if (!match) return false;
    const table = readExcelTable(markdown, match[1]);
    return !!table && !readExcelVisibility(markdown, table).error;
  }
  function writeExcelVisibility(markdown, table, rows, columns) {
    const info = inspect(markdown, table);
    if (info.error) return info;
    const { eol, comment, start } = info;
    let updated = markdown;
    if (!rows.length && !columns.length) {
      if (comment) updated = markdown.slice(0, comment.start) + markdown.slice(comment.end + comment.eol.length);
    } else {
      const src = prefix + table.id + " " + JSON.stringify([1, rows, columns]) + " -->";
      updated = comment ? markdown.slice(0, comment.start) + src + markdown.slice(comment.end) : markdown.slice(0, start) + src + eol + markdown.slice(start);
    }
    return readExcelVisibility(updated, table).error ? error() : { markdown: updated };
  }
  function removeExcelVisibility(markdown, table) {
    return writeExcelVisibility(markdown, table, [], []);
  }
  function copyExcelVisibility(markdown, source, destination) {
    if (source.id === destination.id || source.rows.length !== destination.rows.length || source.columns.length !== destination.columns.length) return error();
    const old = readExcelVisibility(markdown, source);
    const next = inspect(markdown, destination);
    if (old.error || next.error || next.comment) return error();
    const rowIds = new Set(old.hiddenRowIds), columnIds = new Set(old.hiddenColumnIds);
    return writeExcelVisibility(
      markdown,
      destination,
      destination.rows.filter((_, i) => rowIds.has(source.rows[i].id)).map((row) => row.id),
      destination.columns.filter((_, i) => columnIds.has(source.columns[i]))
    );
  }

  // web/js/excel-bundle-copy.js
  function copyExcelBundle(markdown, tableId, newId = () => crypto.randomUUID()) {
    const source = readExcelTable(markdown, tableId);
    if (!source) return null;
    const conditional = readExcelConditional(markdown, tableId);
    if (conditional.status === "unsupported") return null;
    const copy = copyExcelTable(source, markdown, { id: newId(), rowIds: source.rows.map(newId), columnIds: source.columns.map(newId) });
    if (!copy) return null;
    const document2 = segment(markdown);
    const index = document2.blocks.findIndex((block) => inspectExcelTableBlock(block)?.id === tableId);
    const anchor = document2.blocks[index], eol = anchor.src.match(/\r\n?|\n/)[0];
    const serialized = serializeExcelTable(copy, eol);
    if (!serialized) return null;
    document2.blocks.splice(index + 1, 0, { kind: "code", src: serialized, gap: anchor.gap });
    anchor.gap = eol.repeat(2);
    let next = joinBlocks(document2);
    next = copyExcelNumberContext(next, source, copy);
    if (!next) return null;
    const visibility = copyExcelVisibility(next, source, copy);
    if (visibility.error) return null;
    next = visibility.markdown;
    if (conditional.definition) {
      const rules = copyExcelConditional(conditional.definition, source, copy, newId);
      next = rules && replaceExcelConditional(next, copy.id, rules.rules);
      if (!next) return null;
    }
    const rows = new Map(source.rows.map((row, i) => [row.id, copy.rows[i].id]));
    const columns = new Map(source.columns.map((id, i) => [id, copy.columns[i]]));
    for (const block of segment(markdown).blocks) {
      const chart = inspectExcelChartBlock(block)?.definition;
      if (chart?.source.tableId !== tableId) continue;
      const duplicate = copyExcelChart(chart, { id: newId(), tableId: copy.id, rows, columns }, next);
      next = duplicate && insertExcelChart(next, duplicate);
      if (!next) return null;
    }
    return { markdown: next, table: copy };
  }

  // web/js/excel-cell-styles.js
  var cellStyles2 = {
    neutral: ["기본", "#ffffff", "#263448", "normal"],
    accent: ["강조", "#dbeafe", "#173c74", "bold"],
    good: ["양호", "#d8f3e7", "#15553d", "normal"],
    attention: ["주의", "#fff0cc", "#624408", "bold"]
  };
  var tableStyles = {
    blue: ["청색", "#264b76", "#eaf1f9"],
    teal: ["청록", "#245851", "#e7f3ee"],
    slate: ["회색", "#414b59", "#edf0f3"]
  };
  var sides = ["top", "right", "bottom", "left"];
  var positions2 = [...sides, "horizontal", "vertical"];
  var hex2 = (value) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
  function validate(action) {
    switch (action?.kind) {
      case "table":
        return Object.hasOwn(tableStyles, action.preset) && typeof action.header === "boolean" && typeof action.bands === "boolean";
      case "cell":
        return Object.hasOwn(cellStyles2, action.preset);
      case "pattern":
        return action.pattern === "none" || hex2(action.color) && isExcelFillPattern(action.pattern, action.color);
      case "border":
        return Array.isArray(action.positions) && action.positions.length > 0 && action.positions.every((position) => positions2.includes(position)) && hex2(action.color) && ["solid", "dotted", "dashed", "double", "none"].includes(action.line) && [1, 2, 3].includes(action.width);
      case "clear":
        return ["all", "border", "fill", "text"].includes(action.target);
      default:
        return false;
    }
  }
  function selection(table, ranges) {
    const height = table.rows.length, width = table.columns.length;
    const mask = Array.from({ length: height }, () => new Uint8Array(width));
    if (!Array.isArray(ranges) || !ranges.length) return null;
    for (const range of ranges) {
      if (!range) return null;
      const { r0, r1, c0, c1 } = range;
      if (![r0, r1, c0, c1].every(Number.isInteger) || r0 < 0 || c0 < 0 || r0 > r1 || c0 > c1 || r1 >= height || c1 >= width) return null;
      for (let y = r0; y <= r1; y++) mask[y].fill(1, c0, c1 + 1);
    }
    const anchors = [];
    for (const [r, row] of table.rows.entries()) for (const [c, cell] of row.cells.entries()) {
      if (!cell && mask[r][c] !== 1) continue;
      const bottom = r + (cell?.rowSpan ?? 1) - 1, right = c + (cell?.colSpan ?? 1) - 1;
      let selected = false;
      for (let y = r; y <= bottom && !selected; y++) selected = mask[y].subarray(c, right + 1).includes(1);
      if (!selected) continue;
      for (let y = r; y <= bottom; y++) mask[y].fill(2, c, right + 1);
      anchors.push({ r, c, bottom, right });
    }
    const starts = new Int32Array(width).fill(-1);
    let index = 0;
    for (let r = 0; r < height; r++) {
      for (let c = 0; c < width; c++) {
        if (!mask[r][c]) starts[c] = -1;
        else if (starts[c] < 0) starts[c] = r;
      }
      while (index < anchors.length && anchors[index].r === r) {
        const anchor = anchors[index++];
        anchor.start = starts[anchor.c];
      }
    }
    return { mask, anchors };
  }
  function borderPatch({ r, c, bottom, right }, mask, action) {
    const patch = {};
    for (const side of sides) {
      const horizontal = side === "top" || side === "bottom";
      const outside = horizontal ? side === "top" ? r - 1 : bottom + 1 : side === "left" ? c - 1 : right + 1;
      const start = horizontal ? c : r, end = horizontal ? right : bottom;
      let count = 0;
      for (let i = start; i <= end; i++) {
        const inside = horizontal ? mask[outside]?.[i] : mask[i]?.[outside];
        if (action.positions.includes(inside ? horizontal ? "horizontal" : "vertical" : side)) count++;
      }
      if (count && count !== end - start + 1) return null;
      if (count) patch["border-" + side] = action.line === "none" ? "none" : [action.line === "double" ? Math.max(3, action.width) : action.width, "px ", action.line, " ", action.color].join("");
    }
    return patch;
  }
  function paint2(cell, fill2, color2, weight) {
    const patch = { "background-color": fill2, color: color2, "font-weight": weight };
    Object.assign(cell.styles, patch);
    delete cell.fillPattern;
    for (const line of cell.richText ?? []) for (const run of line) {
      for (const key3 of Object.keys(patch)) delete run.styles[key3];
    }
  }
  function clear(cell, target) {
    for (const key3 of Object.keys(cell.styles)) {
      if (target === "all" || target === "fill" && key3 === "background-color" || target === "border" && /^border(?:-|$)/.test(key3) || target === "text" && /^(font-|color$|text-decoration|text-underline)/.test(key3)) delete cell.styles[key3];
    }
    if (target === "all" || target === "fill") {
      delete cell.fillPattern;
      for (const line of cell.richText ?? []) for (const run of line) delete run.styles["background-color"];
    }
    if (target === "all") {
      delete cell.richText;
      delete cell.numberFormat;
    }
    if (target === "text") for (const line of cell.richText ?? []) for (const run of line) {
      for (const key3 of Object.keys(run.styles)) if (/^(font-|color$|text-decoration|text-underline)/.test(key3)) delete run.styles[key3];
    }
  }
  function applyExcelCellStyles(table, ranges, action) {
    if (!validate(action)) return { error: "action" };
    const selected = selection(table, ranges);
    if (!selected) return { error: "range" };
    const next = { ...table, rows: table.rows.map((row) => ({ ...row, cells: row.cells.slice() })) };
    for (const anchor of selected.anchors) {
      const { r, c } = anchor;
      const original = next.rows[r].cells[c];
      const cell = original ? structuredClone(original) : { displayText: "", value: null };
      cell.styles ??= {};
      if (action.kind === "border") {
        const patch = borderPatch(anchor, selected.mask, action);
        if (!patch) return { error: "partial-edge" };
        if (Object.keys(patch).length && Object.hasOwn(cell.styles, "border")) {
          for (const side of sides) cell.styles["border-" + side] ??= cell.styles.border;
          delete cell.styles.border;
        }
        Object.assign(cell.styles, patch);
      } else if (action.kind === "cell") {
        paint2(cell, ...cellStyles2[action.preset].slice(1));
      } else if (action.kind === "table") {
        const [, head, stripe] = tableStyles[action.preset];
        const start = anchor.start;
        const header = action.header && r === start;
        const band = action.bands && (r - start - Number(action.header)) % 2 === 0;
        paint2(cell, header ? head : band ? stripe : "#ffffff", header ? "#ffffff" : "#263448", header ? "bold" : "normal");
      } else if (action.kind === "clear") clear(cell, action.target);
      else if (action.pattern === "none") delete cell.fillPattern;
      else cell.fillPattern = { pattern: action.pattern, foreground: action.color };
      if (!Object.keys(cell.styles).length) delete cell.styles;
      if (original || cell.styles || cell.fillPattern) next.rows[r].cells[c] = cell;
    }
    return { table: next };
  }
  function styleExcelDocument(markdown, targets2, action) {
    if (!Array.isArray(targets2) || !targets2.length) return { error: "range" };
    let after = markdown;
    const byId = /* @__PURE__ */ new Map();
    for (const { tableId, range } of targets2) {
      if (!byId.has(tableId)) byId.set(tableId, []);
      byId.get(tableId).push(range);
    }
    for (const [id, ranges] of byId) {
      const source = readExcelTable(after, id);
      if (!source) return { error: "table" };
      const result = applyExcelCellStyles(source, ranges, action);
      if (result.error) return result;
      if (JSON.stringify(result.table) === JSON.stringify(source)) continue;
      after = replaceExcelTable(after, id, result.table);
      if (after === null) return { error: "table" };
    }
    return { markdown: after };
  }

  // web/js/excel-cell-styles-panel.js
  var labels2 = { table: "표 스타일", cell: "셀 스타일", border: "사용자 테두리", pattern: "채움 무늬", clear: "서식 지우기" };
  var edges = { top: "위", bottom: "아래", left: "왼쪽", right: "오른쪽", horizontal: "안쪽 가로", vertical: "안쪽 세로" };
  var patterns = {
    none: "무늬 없음",
    "gray-125": "옅은 점",
    "gray-50": "바둑판",
    "thin-horz-stripe": "가로줄",
    "thin-vert-stripe": "세로줄",
    "thin-diag-stripe": "사선",
    "thin-diag-cross": "격자"
  };
  var outer = ["top", "bottom", "left", "right"];
  var inner = ["horizontal", "vertical"];
  var sample = {
    version: 1,
    id: "preview",
    columns: ["a", "b", "c"],
    rows: [["항목", "기준", "결과"], ["시료 A", "12", "12.4"], ["시료 B", "14", "13.8"]].map((row, i) => ({ id: "r" + i, cells: row.map((displayText) => ({ displayText, value: null })) }))
  };
  var full = (table) => ({ r0: 0, r1: table.rows.length - 1, c0: 0, c1: table.columns.length - 1 });
  function mountExcelCellStyles() {
  }
  function openExcelCellStyles(context, { targets: targets2, initial = "table", owner = document } = {}) {
    const state = context.getState();
    if (!state?.table || state.editing || state.composing || !Object.hasOwn(labels2, initial)) return null;
    const original = structuredClone(targets2 ?? [{ tableId: state.tableId, range: state.range }]);
    const expected = state.markdown;
    const active = [state.tableId, state.rowId, state.columnId, ...["r0", "r1", "c0", "c1"].map((k) => state.range[k])];
    mountExcelCellStyles(owner);
    function element6(tag, parent, text) {
      const el4 = owner.createElement(tag);
      if (text !== void 0) el4.textContent = text;
      parent?.append(el4);
      return el4;
    }
    function button4(parent, title2, handler) {
      const b = element6("button", parent, title2);
      b.type = "button";
      b.onclick = handler;
      return b;
    }
    function select2(parent, title2, values) {
      const wrap = element6("label", parent, title2);
      const el4 = element6("select", wrap);
      for (const [id, name] of Object.entries(values)) element6("option", el4, name).value = id;
      return el4;
    }
    function check(parent, title2, checked2) {
      const wrap = element6("label", parent);
      const input2 = element6("input", wrap);
      input2.type = "checkbox";
      input2.checked = checked2;
      wrap.append(title2);
      return input2;
    }
    const dialog = element6("dialog", owner.body);
    dialog.className = "excel-style-panel";
    dialog.setAttribute("aria-label", "표·셀 서식");
    const title = element6("header", dialog);
    element6("h2", title, "표·셀 서식");
    const scope = select2(title, "적용 범위", targets2 ? { range: "선택 영역" } : { range: "선택 영역", table: "표 전체" });
    const modes = element6("nav", dialog);
    modes.setAttribute("aria-label", "서식 종류");
    let mode = initial, preset, read;
    const tabs = Object.entries(labels2).map(([key3, label]) => button4(modes, label, () => {
      mode = key3;
      draw();
    }));
    const options = element6("section", dialog);
    element6("h3", dialog, "서식 예시");
    const preview = element6("div", dialog);
    preview.className = "excel-style-preview";
    const status = element6("p", dialog);
    status.setAttribute("role", "status");
    const foot = element6("footer", dialog);
    button4(foot, "취소", () => dialog.close());
    const apply = button4(foot, "적용", () => {
      const current = context.getState();
      const location3 = current?.range && [
        current.tableId,
        current.rowId,
        current.columnId,
        ...["r0", "r1", "c0", "c1"].map((k) => current.range[k])
      ];
      if (!location3 || current.editing || current.composing || current.markdown !== expected || active.some((v, i) => v !== location3[i])) {
        status.textContent = "선택이나 문서가 바뀌었습니다. 패널을 닫고 다시 선택하세요.";
        return;
      }
      const ranges = scope.value === "table" ? [{ tableId: state.tableId, range: full(state.table) }] : original;
      const result = styleExcelDocument(expected, ranges, read());
      if (result.error) {
        status.textContent = result.error === "partial-edge" ? "병합 셀의 한 변을 나눌 수 없습니다. 범위나 선 위치를 바꾸세요." : "선택 범위와 서식 설정을 확인하세요.";
        return;
      }
      if (result.markdown !== expected && !context.commit(result.markdown, { expected, label: "표·셀 서식" })) {
        status.textContent = "서식을 저장하지 못했습니다. 문서를 확인한 뒤 다시 시도하세요.";
        return;
      }
      dialog.close();
    });
    const clearSample = structuredClone(sample);
    for (const row of clearSample.rows) for (const cell of row.cells) {
      cell.styles = { ...state.cell?.styles };
      if (state.cell?.fillPattern) cell.fillPattern = { ...state.cell.fillPattern };
    }
    function update() {
      const result = applyExcelCellStyles(mode === "clear" ? clearSample : sample, [full(sample)], read());
      apply.disabled = !!result.error;
      status.textContent = result.error ? "적용할 선 위치를 선택하세요." : "";
      preview.replaceChildren();
      if (result.table) {
        const holder = element6("div");
        holder.innerHTML = mdToHtml(serializeExcelTable(result.table));
        const grid = holder.querySelector("table");
        grid.hidden = false;
        grid.querySelectorAll("[tabindex]").forEach((el4) => el4.removeAttribute("tabindex"));
        preview.append(grid);
      }
    }
    function draw() {
      tabs.forEach((tab, i) => tab.setAttribute("aria-pressed", String(Object.keys(labels2)[i] === mode)));
      options.replaceChildren();
      const kind = mode;
      if (kind === "table" || kind === "cell") {
        const palette2 = kind === "table" ? tableStyles : cellStyles2;
        preset = Object.keys(palette2)[0];
        const gallery = element6("div", options);
        gallery.className = "excel-style-gallery";
        for (const [id, [name, color2, ink]] of Object.entries(palette2)) {
          const b = button4(gallery, name, () => {
            preset = id;
            Array.from(gallery.children).forEach((el4) => el4.setAttribute("aria-pressed", String(el4 === b)));
            update();
          });
          b.style.setProperty("--sample-fill", color2);
          b.style.setProperty("--sample-ink", kind === "table" ? "#ffffff" : ink);
          b.setAttribute("aria-pressed", String(id === preset));
        }
        const header = kind === "table" && check(options, "머리글", true);
        const bands = kind === "table" && check(options, "줄무늬 행", true);
        read = () => ({ kind, preset, header: header.checked, bands: bands.checked });
      } else if (kind === "clear") {
        const target = select2(options, "지울 서식", { all: "전체 서식 (표시 형식 포함)", border: "테두리", fill: "채움과 무늬", text: "글꼴과 글자색" });
        read = () => ({ kind, target: target.value });
      } else {
        const wrap = element6("label", options, kind === "pattern" ? "무늬 색" : "선 색");
        const color2 = element6("input", wrap);
        color2.type = "color";
        color2.value = "#64748b";
        if (kind === "pattern") {
          const pattern = select2(options, "무늬", patterns);
          pattern.value = "gray-125";
          read = () => ({ kind, color: color2.value, pattern: pattern.value });
        } else {
          const line = select2(options, "선 종류", { solid: "실선", dashed: "파선", dotted: "점선", double: "이중선", none: "선 제거" });
          const width = select2(options, "선 두께", { 1: "1 px", 2: "2 px", 3: "3 px" });
          const presets2 = element6("div", options);
          presets2.className = "excel-style-row";
          const group = element6("div", options);
          group.className = "excel-style-row";
          const checks = Object.entries(edges).map(([id, name]) => [id, check(group, name, outer.includes(id))]);
          for (const [name, positions3] of [["외곽선", outer], ["내부선", inner]]) button4(presets2, name, () => {
            for (const [id, box] of checks) box.checked = positions3.includes(id);
            update();
          });
          read = () => ({
            kind,
            line: line.value,
            width: Number(width.value),
            color: color2.value,
            positions: checks.filter(([, box]) => box.checked).map(([id]) => id)
          });
        }
      }
      update();
    }
    options.addEventListener("input", update);
    dialog.addEventListener("keydown", (e) => {
      if (e.isComposing || e.keyCode === 229) {
        e.stopPropagation();
        if (e.key === "Escape" || e.key === "Enter") e.preventDefault();
      }
    });
    dialog.addEventListener("close", () => {
      dialog.remove();
      context.focus();
    }, { once: true });
    draw();
    dialog.showModal();
    tabs[Object.keys(labels2).indexOf(initial)].focus();
    return dialog;
  }

  // web/js/excel-number-document.js
  var failure = (error2) => ({ error: error2 });
  function targets(state, table, covered) {
    if (Array.isArray(state.targets)) return state.targets;
    const range = state.range;
    if (!range) return [];
    return table.rows.flatMap((row, r) => table.columns.flatMap((columnId, c) => r >= range.r0 && r <= range.r1 && c >= range.c0 && c <= range.c1 && !covered.has(r * table.columns.length + c) ? [{ rowId: row.id, columnId }] : []));
  }
  function prepareExcelNumberFormat(state, command) {
    const table = readExcelTable(state.markdown, state.tableId);
    if (!table || state.editing) return failure("셀 편집을 마치고 현재 표를 다시 선택하세요.");
    const context = readExcelNumberContext(state.markdown, table.id), changeContext = Object.hasOwn(command, "dateSystem");
    if (changeContext && (context.status === "unsupported" || ![null, 1900, 1904].includes(command.dateSystem)))
      return failure("날짜 체계 기록이 모호하거나 지원되지 않아요. 원문을 보존했으니 기록을 먼저 확인하세요.");
    const dateSystem = changeContext ? command.dateSystem : context.dateSystem;
    const covered = /* @__PURE__ */ new Set();
    for (const [r, row] of table.rows.entries()) for (const [c, cell] of row.cells.entries()) {
      for (let y = r; y < r + (cell?.rowSpan ?? 1); y++) for (let x = c; x < c + (cell?.colSpan ?? 1); x++)
        if (y !== r || x !== c) covered.add(y * table.columns.length + x);
    }
    const selected = Object.hasOwn(command, "numberFormat") ? targets(state, table, covered) : [];
    if (selected.length > 1e4 || selected.some((p) => !p || typeof p.rowId !== "string" || typeof p.columnId !== "string"))
      return failure("선택 대상의 ID와 크기 한도를 확인하세요.");
    if (Object.hasOwn(command, "numberFormat") && (!selected.length || typeof command.numberFormat !== "string" || command.numberFormat.length > 512))
      return failure("서식을 적용할 셀과 512자 이하 표시 형식을 확인하세요.");
    const next = structuredClone(table), calculation = calculateExcelTable(table), samples = [];
    if (Object.hasOwn(command, "numberFormat")) {
      const probe = formatExcelResult({ type: "number", value: 1 }, { numberFormat: command.numberFormat }, table.numberSeparators, { dateSystem });
      if (!probe.supported) return failure(probe.error);
    }
    const selectedKeys = new Set(selected.map((p) => p.rowId + "/" + p.columnId));
    if (selectedKeys.size !== selected.length) return failure("중복된 선택을 다시 확인하세요.");
    for (const target of selected) {
      const r = table.rows.findIndex((row) => row.id === target.rowId), c = table.columns.indexOf(target.columnId);
      if (r < 0 || c < 0 || state.visibleRowIds && !state.visibleRowIds.includes(target.rowId) || state.visibleColumnIds && !state.visibleColumnIds.includes(target.columnId)) return failure("숨은 셀이나 오래된 선택에는 적용하지 않았어요.");
      if (covered.has(r * table.columns.length + c)) return failure("병합 셀의 원래 앵커를 선택하세요.");
      const original = table.rows[r].cells[c];
      let cell = { ...original ?? { displayText: "", value: null }, numberFormat: command.numberFormat };
      const value = calculation.getCell(r, c);
      const result = formatExcelResult(value, cell, table.numberSeparators, { dateSystem });
      if (!result.supported) return failure(result.error);
      if (!cell.formula) {
        if (!cell.value && value.type === "text" && cell.displayText !== result.displayText)
          cell.value = { type: "text", raw: value.value };
        const displayed = replaceExcelDisplay({ ...cell, numberFormat: original?.numberFormat }, result.displayText, command.numberFormat);
        cell = displayed && { ...displayed, numberFormat: command.numberFormat };
        if (!cell) return failure("혼합 문자 서식과 링크를 보존할 수 없어 표시를 바꾸지 않았어요. 문자 편집에서 범위를 먼저 정리하세요.");
      }
      next.rows[r].cells[c] = cell;
      if (samples.length < 8) samples.push({ address: [r, c], raw: original?.formula?.source ?? original?.value?.raw ?? original?.displayText ?? "", display: result.displayText });
    }
    if (changeContext && dateSystem !== null) {
      for (let r = 0; r < next.rows.length; r++) for (let c = 0; c < next.columns.length; c++) {
        const cell = next.rows[r].cells[c];
        if (!cell || cell.formula || cell.value?.type !== "number" || !excelFormatNeedsDateSystem(cell.numberFormat) || selectedKeys.has(next.rows[r].id + "/" + next.columns[c])) continue;
        const result = formatExcelResult(calculation.getCell(r, c), cell, table.numberSeparators, { dateSystem });
        if (!result.supported) continue;
        const updated = replaceExcelDisplay(cell, result.displayText);
        if (!updated) return failure("날짜 체계를 바꾸면 혼합 문자 서식이 손실될 수 있어 적용하지 않았어요.");
        next.rows[r].cells[c] = updated;
      }
    }
    let markdown = replaceExcelTable(state.markdown, table.id, next);
    if (markdown && changeContext) markdown = replaceExcelNumberContext(markdown, table.id, command.dateSystem);
    return markdown === null ? failure("표시 형식이나 날짜 체계 기록을 저장할 수 없어요.") : { markdown, table: next, samples, dateSystem };
  }

  // web/js/excel-number-panel.js
  var presets = [
    ["일반", "General"],
    ["숫자", "#,##0.00"],
    ["백분율", "0.0%"],
    ["통화", "₩#,##0"],
    ["회계", '₩ #,##0.00;₩ (#,##0.00);₩ "-";@'],
    ["분수", "# ??/??"],
    ["지수", "0.00E+00"],
    ["날짜", "yyyy-mm-dd"],
    ["날짜·시각", "yyyy-mm-dd hh:mm:ss"],
    ["누적 시간", "[h]:mm:ss"],
    ["텍스트", "@"]
  ];
  function element2(tag, text) {
    const node2 = document.createElement(tag);
    if (text !== void 0) node2.textContent = text;
    return node2;
  }
  var frozen = (state) => JSON.stringify([state?.markdown, state?.tableId, state?.range, state?.targets, state?.editing]);
  function openExcelNumberPanel(context) {
    const state = context.getState();
    if (!state?.table || state.editing) return { error: "셀 편집을 마친 뒤 다시 여세요." };
    const expected = frozen(state), metadata = readExcelNumberContext(state.markdown, state.tableId);
    const dialog = element2("dialog");
    dialog.className = "excel-number-panel";
    dialog.setAttribute("aria-label", "숫자 표시 형식");
    dialog.append(element2("h2", "숫자 표시 형식"), element2("p", "원래 값·수식은 유지하고 표시만 바꿔요. 날짜 체계는 표별로 직접 확인한 값만 저장해요."));
    const presetLabel = element2("label", "형식 예시"), preset = element2("select");
    preset.setAttribute("aria-label", "표시 형식 예시");
    const custom = element2("option", "사용자 지정");
    custom.value = "";
    preset.append(custom);
    for (const [label, code] of presets) {
      const option2 = element2("option", label);
      option2.value = code;
      preset.append(option2);
    }
    presetLabel.append(preset);
    const formatLabel = element2("label", "표시 형식 코드"), format = element2("input");
    format.setAttribute("aria-label", "표시 형식 코드");
    format.maxLength = 512;
    format.value = state.cell?.numberFormat ?? "General";
    formatLabel.append(format);
    const dateLabel = element2("label", "문서에 저장할 날짜 체계"), date = element2("select");
    date.setAttribute("aria-label", "표 날짜 체계");
    for (const [key3, label] of [["", "미상 · 추정하지 않음"], ["1900", "1900 · 직접 확인"], ["1904", "1904 · 직접 확인"]]) {
      const option2 = element2("option", label);
      option2.value = key3;
      date.append(option2);
    }
    date.value = metadata.dateSystem === null ? "" : String(metadata.dateSystem);
    date.disabled = metadata.status === "unsupported";
    dateLabel.append(date);
    const output = element2("output");
    output.setAttribute("aria-live", "polite");
    const error2 = element2("p");
    error2.className = "excel-number-error";
    error2.setAttribute("role", "alert");
    const footer = element2("footer"), cancel = element2("button", "닫기"), saveContext = element2("button", "날짜 체계만 저장"), apply = element2("button", "선택 셀에 적용");
    footer.append(cancel, saveContext, apply);
    dialog.append(presetLabel, formatLabel, dateLabel, output, error2, footer);
    let dateChanged = false, prepared;
    function command(contextOnly) {
      const result = contextOnly ? {} : { numberFormat: format.value };
      if (dateChanged || contextOnly) result.dateSystem = date.value ? Number(date.value) : null;
      return result;
    }
    function update() {
      prepared = prepareExcelNumberFormat(state, command(false));
      error2.textContent = prepared.error ?? (metadata.status === "unsupported" ? "날짜 체계 기록이 모호해요. 원문은 보존하고 일반 숫자 형식만 적용할 수 있어요." : "");
      apply.disabled = !!prepared.error;
      saveContext.disabled = date.disabled || !dateChanged;
      output.textContent = (dateChanged ? "날짜 체계 변경은 숨긴 셀을 포함한 표 전체의 날짜 표시에 적용돼요. 값·수식은 유지해요.\n" : "") + (prepared.samples ?? []).map((sample2) => `${sample2.address[0] + 1}행 ${sample2.address[1] + 1}열 · ${sample2.raw} → ${sample2.display}`).join("\n");
    }
    preset.onchange = () => {
      if (preset.value) {
        format.value = preset.value;
        update();
      }
    };
    format.oninput = update;
    date.onchange = () => {
      dateChanged = true;
      update();
    };
    async function commit(contextOnly) {
      if (frozen(context.getState()) !== expected) {
        error2.textContent = "원문이나 선택이 바뀌었어요. 창을 닫고 다시 여세요.";
        return;
      }
      const result = prepareExcelNumberFormat(state, command(contextOnly));
      if (result.error) {
        error2.textContent = result.error;
        return;
      }
      apply.disabled = saveContext.disabled = cancel.disabled = true;
      dialog.oncancel = (event) => event.preventDefault();
      try {
        const done = await context.commit(result.markdown, { expected: state.markdown, label: "숫자 표시 형식" });
        if (done === false || done?.error) {
          error2.textContent = done?.error ?? "본문이 바뀌어 적용하지 않았어요.";
          return;
        }
        dialog.close();
      } finally {
        cancel.disabled = false;
        dialog.oncancel = null;
      }
    }
    apply.onclick = () => {
      commit(false).catch((e) => {
        error2.textContent = e.message;
      });
    };
    saveContext.onclick = () => {
      commit(true).catch((e) => {
        error2.textContent = e.message;
      });
    };
    cancel.onclick = () => dialog.close();
    dialog.onclose = () => {
      dialog.remove();
      context.focus?.();
    };
    dialog.addEventListener("keydown", (event) => {
      if (event.isComposing || event.keyCode === 229 || event.key !== "Enter" || event.target.tagName === "BUTTON") return;
      event.preventDefault();
      if (!apply.disabled) apply.click();
    });
    document.body.append(dialog);
    update();
    dialog.showModal();
    return dialog;
  }

  // web/js/excel-table-query.js
  var collator2 = new Intl.Collator("ko-KR", { numeric: false, sensitivity: "variant" });
  var rank = { number: 0, text: 1, error: 2, blank: 3 };
  var budget = 4 * 1024 * 1024;
  var fail3 = (message) => {
    throw new Error(message);
  };
  var key = (rowId, columnId) => rowId + "/" + columnId;
  function literalPattern(text, sensitive) {
    if (typeof text !== "string" || !text.length || text.length > 4096) fail3("검색어는 1~4096자로 입력하세요.");
    const literal2 = text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(literal2, sensitive ? "gu" : "giu");
  }
  function matcher(text, whole, sensitive) {
    const pattern = literalPattern(text, sensitive);
    return function matches(value) {
      pattern.lastIndex = 0;
      const hit = pattern.exec(value);
      return hit !== null && (!whole || pattern.lastIndex === value.length && hit.index === 0);
    };
  }
  function snapshot(state, view = {}) {
    const table = readExcelTable(state.markdown, state.tableId);
    if (!table) fail3("현재 표를 확인할 수 없습니다.");
    const calc = calculateExcelTable(table);
    const displayOptions = state.displayOptions ?? excelNumberDisplayOptions(state.markdown, table.id);
    const groups2 = [], covered = /* @__PURE__ */ new Set();
    for (let r = 0, end = -1; r < table.rows.length; r++) {
      if (r > end) groups2.push([]);
      groups2.at(-1).push(r);
      table.rows[r].cells.forEach((cell, c) => {
        if (!cell) return;
        const bottom = r + (cell.rowSpan ?? 1);
        end = Math.max(end, bottom - 1);
        for (let y = r; y < bottom; y++)
          for (let x = c; x < c + (cell.colSpan ?? 1); x++)
            if (y !== r || x !== c) covered.add(y * table.columns.length + x);
      });
    }
    function display(r, c) {
      const cell = table.rows[r].cells[c];
      if (!cell?.formula && !(cell?.value?.type === "number" && cell.numberFormat)) return cell?.displayText ?? "";
      return excelNumberDisplayCell(cell, calc.getCell(r, c), table.numberSeparators, displayOptions).cell.displayText;
    }
    const filters = (view.filters ?? []).map((f) => {
      const c = table.columns.indexOf(f.columnId);
      if (c < 0) return () => false;
      if (f.condition === "blank" || f.condition === "error") return (r) => calc.getCell(r, c).type === f.condition;
      const match = matcher(f.text, f.whole, f.caseSensitive);
      return (r) => match(display(r, c));
    });
    const hiddenRows = new Set(state.hiddenRowIds ?? []);
    const hiddenColumns = new Set(state.hiddenColumnIds ?? []);
    const filteredRowIds = [], visible = /* @__PURE__ */ new Set();
    for (const group of groups2) {
      const included = view.header !== false && group[0] === 0 || group.some((r) => filters.every((test) => test(r)));
      for (const r of group) {
        const id = table.rows[r].id;
        if (!included) filteredRowIds.push(id);
        if (included && !hiddenRows.has(id)) visible.add(r);
      }
    }
    return { table, calc, groups: groups2, covered, visible, display, filteredRowIds, hiddenRows, hiddenColumns };
  }
  function queryView(state, view) {
    const { table, visible, filteredRowIds, hiddenRows, hiddenColumns } = snapshot(state, view);
    const sourceRows = [...visible];
    const sourceColumns = table.columns.flatMap((id, c) => hiddenColumns.has(id) ? [] : [c]);
    return {
      sourceRows,
      sourceColumns,
      projected: sourceRows.length !== table.rows.length || sourceColumns.length !== table.columns.length,
      visibleRowIds: sourceRows.map((r) => table.rows[r].id),
      visibleColumnIds: sourceColumns.map((c) => table.columns[c]),
      filteredRowIds,
      hiddenRowIds: table.rows.map((row) => row.id).filter((id) => hiddenRows.has(id)),
      hiddenColumnIds: table.columns.filter((id) => hiddenColumns.has(id))
    };
  }
  function sortQueryRows(state, keys, { header = true } = {}) {
    const { table, calc, groups: groups2 } = snapshot(state);
    if (!Array.isArray(keys) || !keys.length || new Set(keys.map((k) => k.columnId)).size !== keys.length) fail3("정렬 열을 중복 없이 선택하세요.");
    const columns = keys.map(({ columnId, direction }) => {
      const c = table.columns.indexOf(columnId);
      if (c < 0 || ![1, -1].includes(direction)) fail3("정렬 기준을 확인하세요.");
      return c;
    });
    const pinned = header ? groups2.shift() : [];
    const sorted = groups2.map((group) => ({ group, values: columns.map((c) => calc.getCell(group[0], c)) })).sort((a, b) => {
      for (let i = 0; i < keys.length; i++) {
        const x = a.values[i], y = b.values[i];
        if (x.type !== y.type) return rank[x.type] - rank[y.type];
        const order = x.type === "number" ? x.value - y.value : collator2.compare(x.value ?? x.code ?? "", y.value ?? y.code ?? "");
        if (order) return order * keys[i].direction;
      }
      return 0;
    });
    const ids = [...pinned, ...sorted.flatMap((entry) => entry.group)].map((r) => table.rows[r].id);
    if (ids.every((id, r) => id === table.rows[r].id)) return state.markdown;
    const result = reorderExcelRows(table, ids);
    if (!result) fail3("병합 또는 수식 참조 범위를 유지할 수 없는 순서입니다.");
    return replaceExcelTable(state.markdown, table.id, result);
  }
  function coordinates(state, snap, scope) {
    const { table, visible, covered } = snap;
    let range = { r0: 0, r1: table.rows.length - 1, c0: 0, c1: table.columns.length - 1 };
    let ids = null;
    if (scope === "selection") {
      if (state.rowId != null && !Array.from(visible).some((r) => table.rows[r].id === state.rowId) || state.columnId != null && (!table.columns.includes(state.columnId) || snap.hiddenColumns.has(state.columnId))) return [];
      if (Array.isArray(state.targets)) ids = new Set(state.targets.map((t) => key(t.rowId, t.columnId)));
      else {
        range = state.range;
        if (!range || !["r0", "r1", "c0", "c1"].every((k) => Number.isInteger(range[k])) || range.r0 < 0 || range.c0 < 0 || range.r1 >= table.rows.length || range.c1 >= table.columns.length || range.r0 > range.r1 || range.c0 > range.c1) fail3("선택 범위를 다시 확인하세요.");
      }
    } else if (scope !== "table") fail3("조회 범위를 확인하세요.");
    const cells = [];
    for (const r of visible) {
      if (r < range.r0 || r > range.r1) continue;
      for (let c = range.c0; c <= range.c1; c++) {
        const rowId = table.rows[r].id, columnId = table.columns[c];
        const cell = table.rows[r].cells[c];
        if (snap.hiddenColumns.has(columnId) || covered.has(r * table.columns.length + c) || ids && !ids.has(key(rowId, columnId))) continue;
        if (cell?.rowSpan > 1 && table.rows.slice(r, r + cell.rowSpan).some((row) => snap.hiddenRows.has(row.id))) continue;
        if (cell?.colSpan > 1 && table.columns.slice(c, c + cell.colSpan).some((id) => snap.hiddenColumns.has(id))) continue;
        let n = c + 1, col = "";
        while (n) {
          n--;
          col = String.fromCharCode(65 + n % 26) + col;
          n = Math.floor(n / 26);
        }
        cells.push({ r, c, rowId, columnId, address: col + (r + 1) });
      }
    }
    return cells;
  }
  function queryTargets(state, view, { address: address2, condition, scope = "table" }) {
    const snap = snapshot(state, view);
    const cells = coordinates(state, snap, scope);
    if (address2 !== void 0) {
      const match = /^([a-z]{1,2})([1-9]\d{0,3})(?::([a-z]{1,2})([1-9]\d{0,3}))?$/i.exec(address2.trim());
      if (!match) fail3("A1 또는 A1:B5 형식으로 입력하세요.");
      const col = (name) => Array.from(name.toUpperCase()).reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
      const r0 = Number(match[2]) - 1, r1 = Number(match[4] ?? match[2]) - 1;
      const c0 = col(match[1]), c1 = col(match[3] ?? match[1]);
      if (Math.max(r0, r1) >= snap.table.rows.length || Math.max(c0, c1) >= snap.table.columns.length) return [];
      return cells.filter(({ r, c }) => r >= Math.min(r0, r1) && r <= Math.max(r0, r1) && c >= Math.min(c0, c1) && c <= Math.max(c0, c1));
    }
    if (!["blank", "number", "text", "formula", "error"].includes(condition)) fail3("이동 주소 또는 조건을 선택하세요.");
    return cells.filter(({ r, c }) => condition === "formula" ? Boolean(snap.table.rows[r].cells[c]?.formula) : snap.calc.getCell(r, c).type === condition);
  }
  function replacementFor(cell, source, before, after, table, pattern, replacement) {
    if (source === "formula") return after.startsWith("=") && after.length <= MAX_EXCEL_FORMULA_LENGTH ? { displayText: "", value: null, formulaSource: after } : null;
    if (cell?.formula) return null;
    let patch;
    if (cell?.value?.type === "number") {
      if (source !== "raw" || !isExcelNumber(after)) return null;
      const format = cell.numberFormat;
      if (format && !/^(?:General|0|#,##0)(?:\.0{1,10})?%?$/i.test(format)) return null;
      patch = { displayText: excelCalculatedDisplay({ type: "number", value: Number(after) }, cell, table.numberSeparators), value: { type: "number", raw: after } };
    } else {
      if (cell?.value && cell.value.raw !== cell.displayText) return null;
      patch = { displayText: after, value: cell?.value ? { type: "text", raw: after } : null };
    }
    if (!cell?.richText) return patch;
    if (cell.displayText !== before || patch.displayText !== after) return null;
    const runText = cell.richText.map((line) => line.map((run) => run.text).join("")).join("\n");
    if (runText !== before) return null;
    return { ...patch, richText: replaceCharacterMatches(cell, before.matchAll(pattern), replacement) };
  }
  function previewQuery(state, view = {}, options) {
    const { source, find: find2, replacement = "", scope = "table", whole = false, caseSensitive = false } = options;
    if (!["display", "raw", "formula", "body"].includes(source) || typeof replacement !== "string" || replacement.length > 4096)
      fail3("검색 대상과 바꿀 값을 확인하세요.");
    const match = matcher(find2, whole, caseSensitive);
    const pattern = literalPattern(find2, caseSensitive);
    const hits = [];
    let size = 0;
    function record(target, before, edit) {
      if (!match(before)) return;
      const after = before.replace(pattern, () => {
        size += replacement.length;
        if (size > budget) fail3("바꿀 목록이 너무 큽니다. 선택 범위를 줄이세요.");
        return replacement;
      });
      const patch = before === after ? null : edit(after);
      hits.push({ ...target, before, after, editable: Boolean(patch) && before !== after, patch });
    }
    if (source === "body") {
      if (scope !== "table") fail3("본문 검색은 문서의 문단·제목·목록 전체에 적용합니다.");
      const doc = segment(state.markdown);
      let offset = doc.pre.length;
      doc.blocks.forEach((entry, block) => {
        const { kind, src, gap } = entry;
        const writable = ["p", "h", "list"].includes(kind);
        if (!inspectExcelTableBlock(entry)?.table && !state.isQueryMetadata?.(entry) && match(src)) {
          for (const m of src.matchAll(pattern)) {
            size += replacement.length;
            if (size > budget || hits.length >= 1e4) fail3("결과가 너무 많습니다. 검색어를 좁혀 주세요.");
            hits.push({
              block,
              offset: offset + m.index,
              start: m.index,
              before: m[0],
              after: replacement,
              editable: writable && m[0] !== replacement,
              address: "본문 " + (block + 1) + " · " + (m.index + 1) + "자"
            });
          }
        }
        offset += src.length + gap.length;
      });
    } else {
      const snap = snapshot(state, view);
      for (const target of coordinates(state, snap, scope)) {
        const { r, c } = target, cell = snap.table.rows[r].cells[c];
        if (source === "formula" && !cell?.formula) continue;
        if (source === "raw" && !cell?.value) continue;
        const before = source === "formula" ? excelFormulaSource(snap.table, cell.formula) : source === "raw" ? cell.value.raw : snap.display(r, c);
        record(target, before, (after) => replacementFor(cell, source, before, after, snap.table, pattern, replacement));
      }
    }
    return { expected: state.markdown, tableId: state.tableId, view: structuredClone(view), options: structuredClone(options), hits };
  }
  function* applySteps(state, view, plan, only2) {
    if (state.editing || state.markdown !== plan.expected || state.tableId !== plan.tableId || JSON.stringify(view ?? {}) !== JSON.stringify(plan.view)) return null;
    const fresh = previewQuery(state, view, plan.options);
    if (JSON.stringify(fresh.hits) !== JSON.stringify(plan.hits)) return null;
    const hits = fresh.hits.filter((h, i) => h.editable && (only2 === void 0 || i === only2));
    if (!hits.length) return null;
    if (plan.options.source === "body") {
      const doc = segment(state.markdown);
      const fragments = /* @__PURE__ */ new Map();
      for (const h of hits) {
        const src = doc.blocks[h.block].src;
        if (!fragments.has(h.block)) fragments.set(h.block, { parts: [], end: 0 });
        const item = fragments.get(h.block);
        item.parts.push(src.slice(item.end, h.start), h.after);
        item.end = h.start + h.before.length;
      }
      for (const [index, { parts, end }] of fragments) {
        doc.blocks[index].src = parts.join("") + doc.blocks[index].src.slice(end);
      }
      const result = joinBlocks(doc);
      const protectedBlocks = (blocks2) => blocks2.filter((b) => !["p", "h", "list"].includes(b.kind)).map((b) => [b.kind, b.src]);
      if (JSON.stringify(protectedBlocks(doc.blocks)) !== JSON.stringify(protectedBlocks(segment(result).blocks))) return null;
      return result;
    }
    let table = readExcelTable(state.markdown, state.tableId);
    for (const h of hits) {
      table = editExcelCell(table, h.rowId, h.columnId, h.patch);
      if (!table) return null;
      yield;
    }
    return replaceExcelTable(plan.expected, plan.tableId, table);
  }
  async function applyQueryAsync(state, view, plan, only2, active = () => true) {
    const steps = applySteps(state, view, plan, only2);
    let start = performance.now();
    for (let part = steps.next(); ; part = steps.next()) {
      if (!active()) return null;
      if (part.done) return part.value;
      if (performance.now() - start >= 16) {
        await new Promise((resolve) => setTimeout(resolve, 0));
        start = performance.now();
      }
    }
  }

  // web/js/excel-table-query-panel.js
  function node(tag, text) {
    const el4 = document.createElement(tag);
    if (text !== void 0) el4.textContent = text;
    return el4;
  }
  function select(entries) {
    const el4 = node("select");
    for (const [value, label] of entries) el4.add(new Option(label, value));
    return el4;
  }
  function field(label, input2) {
    const el4 = node("label");
    input2.setAttribute("aria-label", label);
    el4.append(node("span", label), input2);
    return el4;
  }
  function input(value = "", type = "text") {
    const el4 = node("input");
    el4.type = type;
    el4.value = value;
    if (type === "text") el4.maxLength = 4096;
    return el4;
  }
  function openExcelQueryPanel(context, initial = "search") {
    const tableId = context.getState().tableId;
    const dialog = node("dialog");
    dialog.className = "excel-query";
    dialog.setAttribute("aria-label", "표 조회와 편집");
    const title = node("h2", "표 조회와 편집"), nav = node("nav"), form = node("section");
    const result = node("section"), controls = node("footer"), status = node("output");
    status.setAttribute("aria-live", "polite");
    const header = node("header");
    dialog.append(header, nav, form, status, result, controls);
    function button4(label, fn, primary = false) {
      const b = node("button", label);
      b.type = "button";
      if (primary) b.className = "primary";
      b.onclick = async () => {
        try {
          await fn();
        } catch (e) {
          status.textContent = e.message;
          clearResults();
        }
      };
      return b;
    }
    function current() {
      const s = context.getState();
      if (!s || s.editing || s.tableId !== tableId) throw Error("현재 셀 편집을 마치고 같은 표에서 다시 여세요.");
      return s;
    }
    const view = () => context.getView(tableId) ?? {};
    function dispose() {
      if (dialog.isConnected) {
        context.clearReveal?.();
        dialog.remove();
        context.focus();
      }
    }
    function close() {
      dialog.close();
      dispose();
    }
    dialog.addEventListener("close", dispose, { once: true });
    header.append(title, button4("닫기", close));
    let composing = false, generation = 0;
    dialog.addEventListener("compositionstart", () => {
      composing = true;
    });
    dialog.addEventListener("compositionend", () => {
      composing = false;
    });
    dialog.addEventListener("cancel", (e) => {
      if (composing) e.preventDefault();
    });
    dialog.addEventListener("keydown", (e) => {
      if (e.isComposing || composing || e.keyCode === 229) e.stopPropagation();
      else if (e.key === "Enter" && e.target.matches('input[type="text"]')) {
        e.preventDefault();
        e.target.blur();
        const preview = form.querySelector("button.primary");
        preview?.focus();
        preview?.click();
      }
    });
    function clearResults() {
      context.clearReveal?.();
      result.replaceChildren();
      controls.replaceChildren();
      generation++;
    }
    function changed() {
      clearResults();
      status.textContent = "조건을 변경했습니다. 다시 미리보세요.";
    }
    form.addEventListener("input", changed);
    form.addEventListener("change", changed);
    function commit(expected, markdown, label, targets2 = []) {
      if (!markdown || markdown === expected) throw Error("적용할 변경이 없습니다. 대상을 다시 확인하세요.");
      if (!context.commit(markdown, { expected, label, targets: targets2 })) throw Error("원문이 변경되었습니다. 다시 미리보세요.");
      close();
    }
    function listing(items, reveal, format) {
      let index = 0;
      const actions = node("div"), list = node("ol"), position = node("span");
      actions.className = "query-pager";
      result.append(actions, list);
      function draw() {
        list.replaceChildren();
        const start = Math.floor(index / 12) * 12;
        list.start = start + 1;
        items.slice(start, start + 12).forEach((h, j) => {
          const item = node("li");
          const b = button4(format(h), () => move(start + j));
          b.setAttribute("aria-current", String(start + j === index));
          item.append(b);
          list.append(item);
        });
        position.textContent = index + 1 + " / " + items.length;
      }
      function move(i) {
        index = (i + items.length) % items.length;
        reveal(items[index]);
        draw();
      }
      if (items.length) {
        actions.append(button4("이전", () => move(index - 1)), position, button4("다음", () => move(index + 1)));
        draw();
      }
      return () => index;
    }
    function search() {
      const source = select([["display", "셀 표시값"], ["raw", "셀 원래 값"], ["formula", "수식 원문"], ["body", "본문 원문"]]);
      const scope = scopeInput(), find2 = input(), replace = input(), sensitive = input("", "checkbox"), whole = input("", "checkbox");
      form.append(
        field("검색 대상", source),
        field("범위", scope),
        field("찾을 내용", find2),
        field("바꿀 내용", replace),
        field("대소문자 구분", sensitive),
        field("전체 일치", whole)
      );
      source.addEventListener("change", () => {
        scope.disabled = source.value === "body";
        scope.options[0].text = scope.disabled ? "문서 본문 전체" : "표의 보이는 셀 전체";
        if (scope.disabled) scope.value = "table";
      });
      form.append(button4("미리보기", () => {
        clearResults();
        const q = { source: source.value, scope: scope.value, find: find2.value, replacement: replace.value, caseSensitive: sensitive.checked, whole: whole.checked };
        const s = current(), v = view(), plan = previewQuery(s, v, q);
        const hits = plan.hits, editable = hits.filter((h) => h.editable).length;
        status.textContent = (q.source === "body" ? "본문 전체" : scope.selectedOptions[0].text) + " · 결과 " + hits.length + "개 · 변경 " + editable + "개";
        const selected = listing(hits, (h) => {
          const live = current(), check = previewQuery(live, view(), q);
          if (live.markdown !== plan.expected || !check.hits.some((m) => m.address === h.address && m.before === h.before)) throw Error("조회 대상이 변경되었습니다.");
          context.revealTarget(h, { keepSelection: true });
        }, (h) => h.address + " · " + h.before + (h.editable ? " → " + (h.after || "(빈 값)") : " · 유지"));
        const apply = async (index) => {
          const live = current();
          const version = ++generation;
          const active = () => dialog.open && generation === version;
          status.textContent = "변경할 셀을 처리하고 있습니다.";
          const markdown = await applyQueryAsync(live, view(), plan, index, active);
          if (!active()) return;
          const now = current();
          if (now.markdown !== plan.expected || JSON.stringify(view()) !== JSON.stringify(plan.view) || JSON.stringify(previewQuery(now, view(), q).hits) !== JSON.stringify(hits)) throw Error("원문이나 선택이 변경되었습니다.");
          const targets2 = hits.filter((h, i) => h.editable && (index === void 0 || index === i)).map((h) => q.source === "body" ? { offset: h.offset, length: h.before.length } : { rowId: h.rowId, columnId: h.columnId });
          commit(plan.expected, markdown, "찾기 및 바꾸기", targets2);
        };
        if (editable) controls.append(button4("현재 결과 바꾸기", () => apply(selected())), button4(editable + "개 모두 바꾸기", () => apply(), true));
      }, true));
    }
    function scopeInput() {
      return select([["table", "표의 보이는 셀 전체"], ["selection", "현재 선택의 보이는 셀"]]);
    }
    function go() {
      const mode = select([["address", "셀 주소"], ["blank", "빈 셀"], ["number", "숫자"], ["text", "텍스트"], ["formula", "수식"], ["error", "계산 오류"]]);
      const addr = input(), scope = scopeInput();
      form.append(field("이동 또는 조건", mode), field("원본 셀 주소", addr), field("범위", scope));
      mode.onchange = () => {
        addr.disabled = mode.value !== "address";
      };
      form.append(button4("대상 확인", () => {
        clearResults();
        const s = current(), v = view();
        const q = mode.value === "address" ? { address: addr.value, scope: scope.value } : { condition: mode.value, scope: scope.value };
        const hits = queryTargets(s, v, q);
        const expected = s.markdown;
        status.textContent = "보이는 대상 " + hits.length + "개";
        const ensure2 = () => {
          const live = current();
          if (live.markdown !== expected || JSON.stringify(queryTargets(live, view(), q)) !== JSON.stringify(hits)) throw Error("대상이 변경되었습니다. 다시 확인하세요.");
        };
        listing(hits, (h) => {
          ensure2();
          context.revealTarget(h);
        }, (h) => h.address);
        if (hits.length) controls.append(button4(hits.length + "개 선택", () => {
          ensure2();
          context.selectTargets(hits);
          close();
        }, true));
      }, true));
    }
    function orderOrFilter(sort) {
      const s = current(), table = readExcelTable(s.markdown, tableId);
      if (!table) throw Error("표를 확인할 수 없습니다.");
      const rules = node("div"), headerBox = input("", "checkbox");
      rules.className = "query-criteria";
      headerBox.checked = view().header !== false;
      const cols = table.columns.map((id, c) => [id, (table.rows[0].cells[c]?.displayText || id) + " (" + id + ")"]);
      const getRules = /* @__PURE__ */ new Map();
      function add(seed = {}) {
        const line = node("div"), column = select(cols);
        if (seed.columnId) {
          if (!cols.some(([id]) => id === seed.columnId)) column.add(new Option("삭제된 열 (" + seed.columnId + ")", seed.columnId));
          column.value = seed.columnId;
        }
        const op = sort ? select([["1", "오름차순"], ["-1", "내림차순"]]) : select([["contains", "포함"], ["whole", "전체 일치"], ["blank", "빈 값"], ["error", "계산 오류"]]);
        const text = input(seed.text ?? "");
        op.value = sort ? String(seed.direction ?? 1) : seed.condition ?? (seed.whole ? "whole" : "contains");
        const toggle = () => {
          text.disabled = ["blank", "error"].includes(op.value);
        };
        op.onchange = toggle;
        toggle();
        line.append(field("열", column), field(sort ? "순서" : "조건", op));
        if (!sort) line.append(field("비교할 값", text));
        line.append(button4("제거", () => {
          getRules.delete(line);
          line.remove();
          changed();
        }));
        getRules.set(line, () => sort ? { columnId: column.value, direction: Number(op.value) } : { columnId: column.value, condition: op.value, text: text.value, whole: op.value === "whole", caseSensitive: seed.caseSensitive ?? false });
        rules.append(line);
      }
      if (sort) add();
      else for (const f of view().filters ?? []) add(f);
      form.append(field("첫 행을 머리글로 유지", headerBox), rules, button4("기준 추가", () => {
        add();
        changed();
      }));
      form.append(button4("미리보기", () => {
        clearResults();
        const live = current(), before = structuredClone(view()), keys = Array.from(getRules.values(), (read) => read());
        const expected = live.markdown;
        const originalProjection = JSON.stringify(queryView(live, before));
        const next = { ...before, header: headerBox.checked };
        let markdown = live.markdown;
        if (sort) markdown = sortQueryRows(live, keys, next);
        else next.filters = keys;
        if (!markdown) throw Error("변경할 수 없는 표입니다.");
        const visible = queryView({ ...live, markdown }, next);
        const rows = sort ? readExcelTable(markdown, tableId).rows.map((r) => r.id) : visible.visibleRowIds;
        status.textContent = sort ? "표 전체 " + rows.length + "행 정렬 (숨긴 행 포함)" : "표시 " + rows.length + "행 · 필터 제외 " + visible.filteredRowIds.length + "행 · 수동 숨김 " + visible.hiddenRowIds.length + "행";
        const canonical = readExcelTable(live.markdown, tableId);
        const positions3 = new Map(canonical.rows.map((r, i) => [r.id, i + 1]));
        const summary = rows.map((id, i) => sort ? i + 1 + "행 ← " + positions3.get(id) + "행 (" + id + ")" : positions3.get(id) + "행 (" + id + ")");
        result.append(node("p", summary.join(" · ") || "보이는 행 없음"));
        controls.append(button4(sort ? "정렬 적용" : "보기 적용", () => {
          const now = current();
          if (now.markdown !== expected || JSON.stringify(before) !== JSON.stringify(view()) || JSON.stringify(queryView(now, before)) !== originalProjection) throw Error("표나 보기가 변경되었습니다.");
          if (sort) commit(expected, markdown, "다중 기준 정렬");
          else {
            context.setView(tableId, next);
            close();
          }
        }, true));
      }, true));
    }
    const sections = { search: ["찾기·바꾸기", search], filter: ["필터", () => orderOrFilter(false)], sort: ["정렬", () => orderOrFilter(true)], go: ["이동·조건 선택", go] };
    function show(id) {
      clearResults();
      form.replaceChildren();
      status.textContent = "";
      for (const b of nav.children) b.setAttribute("aria-pressed", String(b.dataset.section === id));
      sections[id][1]();
    }
    for (const [id, [label]] of Object.entries(sections)) {
      const b = button4(label, () => show(id));
      b.dataset.section = id;
      nav.append(b);
    }
    show(Object.hasOwn(sections, initial) ? initial : "search");
    document.body.append(dialog);
    dialog.showModal();
    form.querySelector("input:not([type=checkbox]), select")?.focus();
    return dialog;
  }

  // web/js/excel-query-state.js
  var memory = /* @__PURE__ */ new Map();
  var empty = () => ({ header: true, filters: [] });
  var invalid = () => ({ header: false, filters: [{ columnId: "invalid-view", condition: "contains", text: "" }] });
  function checked(value) {
    if (!value || typeof value !== "object" || typeof value.header !== "boolean" || !Array.isArray(value.filters) || JSON.stringify(value).length > 4 * 1024 * 1024) throw new Error("보기 설정을 확인할 수 없어요. 필터를 초기화하세요.");
    const filters = value.filters.map((rule) => {
      if (!rule || typeof rule.columnId !== "string" || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(rule.columnId) || !["contains", "whole", "blank", "error"].includes(rule.condition) || typeof rule.text !== "string" || rule.text.length > 4096 || rule.whole !== void 0 && typeof rule.whole !== "boolean" || rule.caseSensitive !== void 0 && typeof rule.caseSensitive !== "boolean") throw new Error("필터 조건을 확인하세요.");
      return {
        columnId: rule.columnId,
        condition: rule.condition,
        text: rule.text,
        whole: rule.condition === "whole" || !!rule.whole,
        caseSensitive: !!rule.caseSensitive
      };
    });
    return { header: value.header, filters };
  }
  function excelQueryStore(documentKey, report, storage) {
    if (storage === void 0) {
      try {
        storage = globalThis.localStorage;
      } catch {
        storage = null;
        report?.("브라우저 저장소를 사용할 수 없어 보기는 현재 화면에서만 유지해요.");
      }
    }
    const scope = documentKey || crypto.randomUUID();
    const key3 = (id) => "mi.excel.query.v1:" + encodeURIComponent(scope) + ":" + id;
    return {
      get(id) {
        const name = key3(id);
        if (memory.has(name)) return structuredClone(memory.get(name));
        let view = empty();
        try {
          const raw = documentKey ? storage?.getItem(name) : null;
          if (raw) {
            if (raw.length > 4 * 1024 * 1024) throw new Error("보기 설정이 너무 커요.");
            const record = JSON.parse(raw);
            if (record.version !== 1) throw new Error("지원하지 않는 보기 설정이에요.");
            view = checked(record);
          }
        } catch {
          view = invalid();
          report?.("보기 설정을 읽을 수 없어 편집 대상을 비웠어요. 필터에서 기준을 제거하고 다시 적용하세요.");
        }
        memory.set(name, view);
        return structuredClone(view);
      },
      set(id, value) {
        const view = checked(value), name = key3(id);
        memory.set(name, view);
        try {
          if (documentKey) storage?.setItem(name, JSON.stringify({ version: 1, ...view }));
        } catch {
          report?.("이 브라우저에 보기를 저장하지 못했어요. 현재 화면에는 적용했지만 재열기 뒤에는 유지되지 않을 수 있어요.");
        }
        return structuredClone(view);
      }
    };
  }
  function isExcelQueryMetadata(markdown, block) {
    if (isExcelVisibilityMetadata(markdown, block)) return true;
    const definition = inspectExcelConditionalBlock(block);
    return !!definition && readExcelConditional(markdown, definition.tableId).status === "ready";
  }
  function revealExcelQueryBody(root, markdown, hit) {
    const blocks2 = segment(markdown).blocks, source = blocks2[hit.block];
    if (!source || typeof hit.start !== "number") return () => {
    };
    const occurrence = blocks2.slice(0, hit.block).filter((block) => block.src === source.src).length;
    const target = [...root.querySelectorAll(".note-editor > [data-src]")].filter((node2) => node2.dataset.src === source.src)[occurrence];
    if (!target) return () => {
    };
    target.classList.add("excel-query-hit");
    target.scrollIntoView({ block: "nearest" });
    const text = target.textContent, needle = hit.before;
    const prefix2 = source.src.slice(0, hit.start);
    let index = -1, remaining = needle ? prefix2.split(needle).length : 0;
    while (remaining-- > 0) {
      index = text.indexOf(needle, index + 1);
      if (index < 0) break;
    }
    let highlight;
    if (index >= 0 && typeof Highlight !== "undefined" && globalThis.CSS?.highlights) {
      const doc = target.ownerDocument;
      const point = (offset) => {
        const walker = doc.createTreeWalker(target, 4);
        let node2;
        while (node2 = walker.nextNode()) {
          if (offset <= node2.length) return [node2, offset];
          offset -= node2.length;
        }
        return [target, target.childNodes.length];
      };
      const range = doc.createRange();
      range.setStart(...point(index));
      range.setEnd(...point(index + needle.length));
      highlight = new Highlight(range);
      CSS.highlights.set("excel-query-hit", highlight);
    }
    return () => {
      target.classList.remove("excel-query-hit");
      if (highlight && CSS.highlights.get("excel-query-hit") === highlight) CSS.highlights.delete("excel-query-hit");
    };
  }

  // web/js/excel-table-operations.js
  var fail4 = (error2) => ({ error: error2 });
  var rowsOf = (table) => table.rows.map((row) => row.id);
  var location2 = (table, r, c) => ({ rowId: table.rows[r].id, columnId: table.columns[c] });
  var sameIds = (a, b) => Array.isArray(a) && a.length === b.length && a.every((id, i) => id === b[i]);
  var crosses = (a, b) => a.r0 <= b.r1 && b.r0 <= a.r1 && a.c0 <= b.c1 && b.c0 <= a.c1;
  function touchesMerge(table, area) {
    return table.rows.some((row, r) => row.cells.some((cell, c) => {
      const h = cell?.rowSpan ?? 1, w = cell?.colSpan ?? 1;
      return (h > 1 || w > 1) && crosses(area, { r0: r, r1: r + h - 1, c0: c, c1: c + w - 1 });
    }));
  }
  function visibilityChange(state, command, view, targets2) {
    const { table, markdown } = state;
    const byRow = command.axis === "row";
    if (!byRow && command.axis !== "column") return fail4("axis");
    const ids = byRow ? rowsOf(table) : table.columns;
    const selected = byRow ? targets2.rowIds : targets2.columnIds;
    const hidden = new Set(byRow ? view.hiddenRowIds : view.hiddenColumnIds);
    if (command.kind === "showAll") hidden.clear();
    else for (const id of selected) {
      if (command.kind === "hide") hidden.add(id);
      else hidden.delete(id);
    }
    if (hidden.size === ids.length) return fail4("last");
    if (command.kind === "hide") {
      const visible = byRow ? state.visibleRowIds : state.visibleColumnIds;
      if (!Array.isArray(visible) || selected.some((id) => !visible.includes(id))) return fail4("projection");
    }
    for (const [r, row] of table.rows.entries()) for (const [c, cell] of row.cells.entries()) {
      const span = byRow ? cell?.rowSpan : cell?.colSpan;
      if (span > 1) {
        const start = byRow ? r : c, band = ids.slice(start, start + span);
        if (band.some((id) => hidden.has(id)) && !band.every((id) => hidden.has(id))) return fail4("merge");
      }
    }
    const updated = ids.filter((id) => hidden.has(id));
    const result = writeExcelVisibility(
      markdown,
      table,
      byRow ? updated : view.hiddenRowIds,
      byRow ? view.hiddenColumnIds : updated
    );
    return { ...result, targets: command.kind === "showAll" ? {
      rowIds: byRow ? view.hiddenRowIds : [],
      columnIds: byRow ? [] : view.hiddenColumnIds
    } : targets2 };
  }
  function shift(table, range, direction, ids) {
    const horizontal = direction === "left" || direction === "right";
    const insert = direction === "right" || direction === "down";
    const axis = horizontal ? "column" : "row";
    const start = horizontal ? range.c0 : range.r0;
    const count = (horizontal ? range.c1 : range.r1) - start + 1;
    const end = horizontal ? table.columns.length : table.rows.length;
    const next = structuredClone(table);
    if (insert) {
      const original = horizontal ? table.columns : rowsOf(table);
      if (!Array.isArray(ids) || ids.length !== count || !ids.every(isExcelTableId) || (/* @__PURE__ */ new Set([...original, ...ids])).size !== end + count) return fail4("ids");
      const height = table.rows.length + (horizontal ? 0 : count);
      const width = table.columns.length + (horizontal ? count : 0);
      if (height > 1e3 || width > 60 || width * height > 1e4) return fail4("limit");
      if (horizontal) {
        next.columns.push(...ids);
        for (const row of next.rows) row.cells.push(...Array(count).fill(null));
      } else for (const id of ids) next.rows.push({ id, cells: Array(width).fill(null) });
    }
    const referenceMap = [];
    const laneStart = horizontal ? range.r0 : range.c0;
    const laneEnd = horizontal ? range.r1 : range.c1;
    for (let lane = laneStart; lane <= laneEnd; lane++) {
      for (let pos = start; pos < end + (insert ? count : 0); pos++) {
        const r = horizontal ? lane : pos, c = horizontal ? pos : lane;
        const source = pos + (insert ? -count : count);
        next.rows[r].cells[c] = source >= start && source < end ? structuredClone(table.rows[horizontal ? lane : source].cells[horizontal ? source : lane]) : null;
        if (pos < end) {
          const dest = pos + (insert ? count : -count);
          referenceMap.push({ from: location2(table, r, c), to: dest < start ? null : location2(next, horizontal ? lane : dest, horizontal ? dest : lane) });
        }
      }
    }
    return { table: next, referenceMap, axisChanges: { axis, added: insert ? [...ids] : [], removed: [] } };
  }
  function fill(table, range, command) {
    const vertical = ["up", "down"].includes(command.direction);
    const forward = ["down", "right"].includes(command.direction);
    const edge = vertical ? forward ? range.r0 : range.r1 : forward ? range.c0 : range.c1;
    const next = structuredClone(table), copies = [], seriesCells = [];
    if (command.kind === "series" && !Number.isFinite(command.step)) return fail4("series");
    for (let r = range.r0; r <= range.r1; r++) for (let c = range.c0; c <= range.c1; c++) {
      const y = vertical ? edge : r, x = vertical ? c : edge;
      if (r === y && c === x) continue;
      const cell = structuredClone(table.rows[y].cells[x]);
      if (command.kind === "series") {
        if (cell?.value?.type !== "number" || cell.formula) return fail4("series");
        const n = Number(cell.value.raw) + command.step * Math.abs((vertical ? r : c) - edge);
        if (!Number.isFinite(n)) return fail4("series");
        cell.value = { type: "number", raw: String(n) };
        cell.displayText = cell.value.raw;
        delete cell.richText;
        seriesCells.push(location2(next, r, c));
      } else if (cell?.formula) copies.push({ from: location2(table, y, x), to: location2(next, r, c) });
      next.rows[r].cells[c] = cell;
    }
    return { table: next, referenceMap: [], formulaCopies: copies, seriesCells };
  }
  function previewExcelOperation(state, command) {
    const { table, range } = state;
    if (state.editing) return fail4("editing");
    if (table && table.id === state.tableId && command.kind === "show" && command.ids) {
      const view2 = readExcelVisibility(state.markdown, table);
      if (view2.error) return view2;
      const byRow = command.axis === "row";
      const hidden = byRow ? view2.hiddenRowIds : view2.hiddenColumnIds;
      if (!Array.isArray(command.ids) || !command.ids.length || !command.ids.every((id) => hidden.includes(id)) || new Set(command.ids).size !== command.ids.length) return fail4("range");
      return visibilityChange(state, command, view2, {
        rowIds: byRow ? command.ids : [],
        columnIds: byRow ? [] : command.ids
      });
    }
    if (table && table.id === state.tableId && command.kind === "showAll") {
      const view2 = readExcelVisibility(state.markdown, table);
      return view2.error ? view2 : visibilityChange(state, command, view2, { rowIds: [], columnIds: [] });
    }
    if (!table || table.id !== state.tableId || !range || state.ranges && state.ranges.length !== 1 || ![range.r0, range.r1, range.c0, range.c1].every(Number.isInteger) || range.r0 < 0 || range.c0 < 0 || range.r1 < range.r0 || range.c1 < range.c0 || range.r1 >= table.rows.length || range.c1 >= table.columns.length) return fail4("range");
    const rows = rowsOf(table), columns = table.columns;
    const targets2 = { rowIds: rows.slice(range.r0, range.r1 + 1), columnIds: columns.slice(range.c0, range.c1 + 1) };
    if (!sameIds(state.targets?.rowIds, targets2.rowIds) || !sameIds(state.targets?.columnIds, targets2.columnIds))
      return fail4("range");
    const cells = new Set(state.targets.cells?.map(({ rowId, columnId }) => JSON.stringify([rowId, columnId])));
    if (cells.size !== targets2.rowIds.length * targets2.columnIds.length || !targets2.rowIds.every((rowId) => targets2.columnIds.every((columnId) => cells.has(JSON.stringify([rowId, columnId])))))
      return fail4("range");
    const view = readExcelVisibility(state.markdown, table);
    if (view.error) return view;
    if (["hide", "show", "showAll"].includes(command.kind)) return visibilityChange(state, command, view, targets2);
    const area = { ...range };
    const horizontal = ["left", "right"].includes(command.direction);
    if (command.kind === "insert" || command.kind === "delete") {
      if (!(command.kind === "insert" ? ["down", "right"] : ["up", "left"]).includes(command.direction)) return fail4("direction");
      if (horizontal) area.c1 = columns.length - 1;
      else area.r1 = rows.length - 1;
    } else if (command.kind === "autoHeight") {
      area.c0 = 0;
      area.c1 = columns.length - 1;
    } else if (!["fill", "series"].includes(command.kind) || !["up", "down", "left", "right"].includes(command.direction))
      return fail4("direction");
    const affected = { rowIds: rows.slice(area.r0, area.r1 + 1), columnIds: columns.slice(area.c0, area.c1 + 1) };
    const visible = (ids, shown, hidden) => Array.isArray(shown) && ids.every((id) => shown.includes(id) && !hidden.includes(id));
    if (!visible(affected.rowIds, state.visibleRowIds, view.hiddenRowIds) || !visible(affected.columnIds, state.visibleColumnIds, view.hiddenColumnIds)) return fail4("projection");
    if (touchesMerge(table, area)) return fail4("merge");
    let result;
    if (command.kind === "autoHeight") {
      const next = structuredClone(table);
      for (let r = area.r0; r <= area.r1; r++) {
        delete next.rows[r].height;
        for (const cell of next.rows[r].cells) if (cell) delete cell.height;
      }
      result = { table: next, referenceMap: [] };
    } else if (["insert", "delete"].includes(command.kind)) result = shift(table, range, command.direction, command.ids);
    else result = fill(table, range, command);
    if (result.error) return result;
    if (result.table.version === 2 && !result.table.rows.some((row) => row.cells.some((cell) => cell?.formula)))
      result.table.version = 1;
    return { ...result, targets: affected };
  }
  function snapshot2(state) {
    return JSON.stringify([
      state.markdown,
      state.tableId,
      state.rowId,
      state.columnId,
      state.range,
      state.targets,
      state.ranges,
      state.editing,
      state.visibleRowIds,
      state.visibleColumnIds
    ]);
  }
  async function applyExcelOperation(context, expectedState, command) {
    const expected = snapshot2(expectedState);
    const state = context.getState();
    if (!state || snapshot2(state) !== expected) return fail4("stale");
    const result = previewExcelOperation(state, command);
    if (result.error) return result;
    const prepared = result.table ? await context.prepareOperation?.(state, result) : result;
    if (!prepared || prepared.error || typeof prepared.markdown !== "string") return prepared?.error ? prepared : fail4("prepare");
    if (snapshot2(context.getState() ?? {}) !== expected) return fail4("stale");
    if (prepared.markdown === state.markdown) return { unchanged: true };
    const committed = await context.commit(prepared.markdown, { expected: state.markdown, label: "Excel 표 작업" });
    if (committed === false) return fail4("stale");
    return committed?.error ? committed : { ok: true };
  }

  // web/js/excel-table-operations-panel.js
  var groups = [
    ["셀 이동", [
      ["insert", "right", "오른쪽으로 밀어 삽입"],
      ["insert", "down", "아래로 밀어 삽입"],
      ["delete", "left", "삭제하고 왼쪽으로 이동"],
      ["delete", "up", "삭제하고 위로 이동"]
    ]],
    ["채우기", ["fill", "series"].flatMap((kind) => [["down", "아래로"], ["up", "위로"], ["right", "오른쪽으로"], ["left", "왼쪽으로"]].map(([direction, name]) => [kind, direction, name + (kind === "fill" ? " 복사" : " 숫자 계열")]))],
    ["행·열", [["autoHeight", "row", "행 높이 자동 맞춤"], ...["row", "column"].flatMap((axis) => [["hide", "숨기기"], ["show", "다시 표시"], ["showAll", "모두 다시 표시"]].map(([kind, name]) => [kind, axis, (axis === "row" ? "행 " : "열 ") + name]))]]
  ];
  var messages = {
    editing: "셀 편집을 마친 뒤 적용하세요.",
    range: "연속된 원본 범위를 다시 선택하세요.",
    projection: "숨김 또는 필터가 적용된 대상을 포함합니다. 표시 상태와 선택을 확인하세요.",
    merge: "병합에 걸친 작업입니다. 병합을 해제하거나 범위를 줄이세요.",
    last: "표에 표시할 행과 열을 각각 하나 이상 남겨 주세요.",
    visibility: "표의 숨김 기록을 확인할 수 없습니다. 원문을 확인하세요.",
    series: "숫자 원본과 유한한 증가값이 필요합니다.",
    limit: "표 크기 한도를 넘습니다.",
    stale: "원문 또는 선택이 바뀌었습니다. 창을 닫고 다시 선택하세요.",
    prepare: "참조 갱신 결과를 확인할 수 없습니다.",
    409: "저장 충돌이 발생했습니다. 현재 초안을 확인하세요."
  };
  function element3(tag, text) {
    const node2 = document.createElement(tag);
    if (text !== void 0) node2.textContent = text;
    return node2;
  }
  function openExcelOperationsPanel(context) {
    const current = context.getState();
    if (!current?.table) return { error: "range" };
    const state = structuredClone(Object.fromEntries([
      "markdown",
      "table",
      "tableId",
      "rowId",
      "columnId",
      "range",
      "ranges",
      "targets",
      "editing",
      "visibleRowIds",
      "visibleColumnIds"
    ].map((key3) => [key3, current[key3]])));
    const dialog = element3("dialog");
    dialog.className = "excel-operations-panel";
    dialog.setAttribute("aria-label", "셀 작업");
    const title = element3("h2", "셀 작업");
    const label = element3("label", "작업");
    const select2 = element3("select");
    select2.setAttribute("aria-label", "셀 작업 종류");
    label.append(select2);
    const actions = [];
    for (const [name, items] of groups) {
      const group = element3("optgroup");
      group.label = name;
      for (const [kind, arg, caption] of items) {
        const option2 = element3("option", caption);
        option2.value = String(actions.length);
        group.append(option2);
        actions.push({ kind, ...["row", "column"].includes(arg) ? { axis: arg } : { direction: arg } });
      }
      select2.append(group);
    }
    const stepLabel = element3("label", "증가값");
    const step = element3("input");
    step.type = "number";
    step.step = "any";
    step.value = "1";
    stepLabel.append(step);
    step.setAttribute("aria-label", "계열 증가값");
    const hiddenLabel = element3("label", "복원할 대상");
    const hiddenSelect = element3("select");
    hiddenSelect.multiple = true;
    hiddenLabel.append(hiddenSelect);
    hiddenSelect.setAttribute("aria-label", "복원할 숨김 대상");
    const visibility = readExcelVisibility(state.markdown, state.table);
    const preview = element3("output");
    preview.setAttribute("aria-live", "polite");
    const footer = element3("footer"), cancel = element3("button", "취소"), apply = element3("button", "적용");
    footer.append(cancel, apply);
    dialog.append(title, label, stepLabel, hiddenLabel, preview, footer);
    document.body.append(dialog);
    let command;
    function update() {
      command = { ...actions[Number(select2.value)] };
      stepLabel.hidden = command.kind !== "series";
      hiddenLabel.hidden = command.kind !== "show";
      if (command.kind === "show") {
        if (hiddenSelect.dataset.axis !== command.axis) {
          hiddenSelect.dataset.axis = command.axis;
          hiddenSelect.replaceChildren();
          const byRow = command.axis === "row";
          const original = byRow ? state.table.rows.map((row) => row.id) : state.table.columns;
          for (const id of (byRow ? visibility.hiddenRowIds : visibility.hiddenColumnIds) ?? []) {
            const option2 = element3("option", original.indexOf(id) + 1 + (byRow ? "행" : "열") + " · " + id);
            option2.value = id;
            hiddenSelect.append(option2);
          }
        }
        command.ids = Array.from(hiddenSelect.selectedOptions, (option2) => option2.value);
      }
      if (command.kind === "series") command.step = step.valueAsNumber;
      if (command.kind === "insert" && state.range) {
        const { r0, r1, c0, c1 } = state.range;
        command.ids = Array.from({ length: command.direction === "right" ? c1 - c0 + 1 : r1 - r0 + 1 }, () => crypto.randomUUID());
      }
      const result = previewExcelOperation(state, command);
      apply.disabled = Boolean(result.error);
      preview.textContent = result.error ? messages[result.error] ?? "이 범위에서 적용할 수 없습니다." : [["행", result.targets.rowIds], ["열", result.targets.columnIds]].filter(([, ids]) => ids.length).map(([name, ids]) => name + " " + ids.length + "개 · " + ids.join(", ")).join("\n") || "복원할 대상이 없습니다.";
    }
    select2.onchange = hiddenSelect.onchange = step.oninput = update;
    cancel.onclick = () => dialog.close();
    dialog.onclose = () => {
      dialog.remove();
      context.focus?.();
    };
    apply.onclick = async () => {
      apply.disabled = select2.disabled = hiddenSelect.disabled = step.disabled = cancel.disabled = true;
      dialog.oncancel = (event) => event.preventDefault();
      try {
        const result = await applyExcelOperation(context, state, command);
        if (!result?.error) {
          dialog.close();
          return;
        }
        preview.textContent = messages[result.error] ?? String(result.error);
      } catch (error2) {
        preview.textContent = "작업을 적용할 수 없습니다. " + error2.message;
      } finally {
        cancel.disabled = false;
        dialog.oncancel = null;
      }
    };
    update();
    dialog.showModal();
    return dialog;
  }

  // web/js/excel-operation-document.js
  var key2 = (p) => p.rowId + "/" + p.columnId;
  var coordinates2 = (table, p) => ({ row: table.rows.findIndex((row) => row.id === p.rowId), column: table.columns.indexOf(p.columnId) });
  var fail5 = (error2) => {
    throw new Error(error2);
  };
  var at = (table, p) => {
    const { row, column } = coordinates2(table, p);
    return table.rows[row]?.cells[column];
  };
  function moveChart(chart, mapping) {
    const source = chart.source, cols = [source.xColumnId, ...source.yColumnIds];
    const projected = source.rowIds.map((rowId) => cols.map((columnId) => mapping.point({ rowId, columnId })));
    if (projected.flat().some((p) => !p)) fail5("차트의 삭제된 참조를 현재 저장 형식으로 표현할 수 없어 적용하지 않았어요.");
    const columns = projected[0].map((p) => p.columnId), rows = projected.map((points) => points[0].rowId);
    if (new Set(rows).size !== rows.length || new Set(columns).size !== columns.length || projected.some((points, r) => points.some((p, c) => p.rowId !== rows[r] || p.columnId !== columns[c])))
      fail5("차트 계열이 서로 다른 행·열로 나뉘어 적용하지 않았어요. 차트 범위를 먼저 조정하세요.");
    const updated = { ...source, rowIds: rows, xColumnId: columns[0], yColumnIds: columns.slice(1) };
    if (source.headerRowId != null) {
      const headings = cols.map((columnId) => mapping.point({ rowId: source.headerRowId, columnId }));
      if (headings.some((p, c) => !p || p.columnId !== columns[c] || p.rowId !== headings[0]?.rowId) || rows.includes(headings[0]?.rowId)) fail5("차트 머리글 참조가 분리되어 적용하지 않았어요.");
      updated.headerRowId = headings[0].rowId;
    }
    return { ...chart, source: updated };
  }
  function moveRules(definition, before, after, mapping) {
    return definition.rules.flatMap((rule) => {
      if (rule.rowIds.some((id) => !before.rows.some((row) => row.id === id)) || rule.columnIds.some((id) => !before.columns.includes(id)))
        fail5("조건 규칙에 이미 끊긴 참조가 있어 셀을 이동하지 않았어요. 먼저 규칙 범위를 복구하세요.");
      const pairs = rule.rowIds.flatMap((rowId) => rule.columnIds.map((columnId) => ({ old: { rowId, columnId }, next: mapping.point({ rowId, columnId }) }))).filter((pair) => pair.next);
      if (!pairs.length) return [];
      const rowIds = [...new Set(pairs.map((p) => p.next.rowId))], columnIds = [...new Set(pairs.map((p) => p.next.columnId))];
      if (new Set(pairs.map((p) => key2(p.next))).size !== rowIds.length * columnIds.length)
        fail5("조건 규칙 범위가 여러 조각으로 나뉘어 적용하지 않았어요.");
      let condition = rule.condition;
      if (condition.kind === "formula") {
        const oldAnchor = coordinates2(before, { rowId: rule.rowIds[0], columnId: rule.columnIds[0] });
        const anchor = coordinates2(after, { rowId: rowIds[0], columnId: columnIds[0] });
        if (oldAnchor.row < 0 || oldAnchor.column < 0) fail5("조건 규칙의 기존 기준 셀을 확인하세요.");
        const formulas = new Set(pairs.map((pair) => mapping.condition(
          condition.formula,
          { ...coordinates2(before, pair.old), anchor: oldAnchor },
          { ...coordinates2(after, pair.next), anchor }
        )));
        if (formulas.size !== 1) fail5("조건 수식의 상대 참조를 한 규칙으로 표현할 수 없어 적용하지 않았어요.");
        condition = { ...condition, formula: [...formulas][0] };
      }
      return [{ ...rule, rowIds, columnIds, condition }];
    });
  }
  function prepareExcelOperation(state, result) {
    try {
      const before = readExcelTable(state.markdown, state.tableId);
      if (!before || JSON.stringify(before) !== JSON.stringify(state.table) || !result.table) return { error: "stale" };
      let after = structuredClone(result.table);
      const changes = result.referenceMap ?? [];
      if (changes.length) {
        const mapping = excelCellMoveReferences(before, after, changes);
        for (const row of after.rows) for (const cell of row.cells) if (cell?.formula) cell.formula = mapping.formula(cell.formula);
      }
      for (const { from, to } of result.formulaCopies ?? []) {
        const source = at(before, from), destination = at(after, to);
        if (!source?.formula || !destination) fail5("복사할 수식 원본을 확인하세요.");
        const a = coordinates2(before, from), b = coordinates2(after, to);
        destination.formula = copyExcelFormula(after, source.formula, a.row, a.column, b.row, b.column);
      }
      for (const target of result.seriesCells ?? []) {
        const cell = at(after, target);
        if (!cell || cell.value?.type !== "number") fail5("숫자 계열의 원본 유형을 확인하세요.");
        if (cell.numberFormat && !/^(?:General|0|#,##0)(?:\.0{1,10})?%?$/.test(cell.numberFormat))
          fail5("현재 숫자 표시 형식의 계열 계산은 아직 지원하지 않아요. 일반 숫자 형식을 선택하세요.");
        cell.displayText = excelCalculatedDisplay({ type: "number", value: Number(cell.value.raw) }, cell, after.numberSeparators);
      }
      after.version = after.rows.some((row) => row.cells.some((cell) => cell?.formula)) ? 2 : 1;
      const visibility = readExcelVisibility(state.markdown, before);
      if (visibility.error) return visibility;
      const cleared = removeExcelVisibility(state.markdown, before);
      if (cleared.error) return cleared;
      let markdown = replaceExcelTable(cleared.markdown, before.id, after);
      if (!markdown) fail5("변경한 표를 저장 형식으로 표현할 수 없어요.");
      const hidden = writeExcelVisibility(
        markdown,
        after,
        visibility.hiddenRowIds.filter((id) => after.rows.some((row) => row.id === id)),
        visibility.hiddenColumnIds.filter((id) => after.columns.includes(id))
      );
      if (hidden.error) return hidden;
      markdown = hidden.markdown;
      if (changes.length) {
        const rules = readExcelConditional(state.markdown, before.id);
        if (rules.status === "unsupported") fail5("지원하지 않거나 중복된 조건 규칙이 있어 셀을 이동하지 않았어요.");
        const mapping = excelCellMoveReferences(before, after, changes);
        if (rules.definition) {
          markdown = replaceExcelConditional(markdown, before.id, moveRules(rules.definition, before, after, mapping));
          if (!markdown) fail5("조건 규칙 참조를 갱신할 수 없어요.");
        }
        for (const block of segment(state.markdown).blocks) {
          const chart = inspectExcelChartBlock(block)?.definition;
          if (!chart) {
            if (isExcelChartFence(block)) {
              let payload2;
              try {
                payload2 = JSON.parse(block.src.split(/\r\n?|\n/).slice(1, -1).join("\n"));
              } catch {
              }
              if (payload2?.source?.tableId === before.id) fail5("지원하지 않는 차트가 있어 셀을 이동하지 않았어요.");
            }
            continue;
          }
          if (chart.source.tableId !== before.id) continue;
          const changed = moveChart(chart, mapping);
          if (JSON.stringify(changed) === JSON.stringify(chart)) continue;
          markdown = replaceExcelChart(markdown, chart.id, changed);
          if (!markdown) fail5("차트 참조를 갱신할 수 없어요.");
        }
      }
      return { markdown };
    } catch (error2) {
      return { error: error2.message };
    }
  }

  // web/js/note-excel.js
  var copiedCharacterFormat;
  var directions = {
    ArrowLeft: [-1, 0],
    ArrowRight: [1, 0],
    ArrowUp: [0, -1],
    ArrowDown: [0, 1]
  };
  var structureCommands = [
    [
      { key: "ArrowUp", hint: "↑", label: "위에 행 삽입", icon: "row-above", axis: "row", side: "before" },
      { key: "ArrowDown", hint: "↓", label: "아래에 행 삽입", icon: "row-below", axis: "row", side: "after" },
      { key: "Delete", hint: "Delete", label: "행 삭제", icon: "trash", axis: "row" }
    ],
    [
      { key: "ArrowLeft", hint: "←", label: "왼쪽에 열 삽입", icon: "col-left", axis: "column", side: "before" },
      { key: "ArrowRight", hint: "→", label: "오른쪽에 열 삽입", icon: "col-right", axis: "column", side: "after" },
      { key: "Backspace", hint: "Backspace", label: "열 삭제", icon: "trash", axis: "column" }
    ]
  ];
  function cellBounds(cell) {
    const r0 = cell.parentElement.rowIndex;
    const c0 = Number(cell.dataset.excelX);
    return { r0, c0, r1: r0 + cell.rowSpan - 1, c1: c0 + cell.colSpan - 1 };
  }
  function gridCellAt(table, row, column) {
    for (let r = row; r >= 0; r--) {
      for (const cell of table.rows[r].cells) {
        const left = Number(cell.dataset.excelX);
        if (left <= column && column < left + cell.colSpan && row < r + cell.rowSpan) return cell;
      }
    }
    return null;
  }
  var intersects = (a, b) => a.r0 <= b.r1 && a.r1 >= b.r0 && a.c0 <= b.c1 && a.c1 >= b.c0;
  function expandAcrossMerges(range, cells) {
    const merges = cells.filter(({ cell }) => cell.rowSpan > 1 || cell.colSpan > 1);
    let expanded;
    do {
      expanded = false;
      for (const { bounds: bounds2 } of merges) {
        if (!intersects(range, bounds2)) continue;
        if (bounds2.r0 >= range.r0 && bounds2.r1 <= range.r1 && bounds2.c0 >= range.c0 && bounds2.c1 <= range.c1) continue;
        range.r0 = Math.min(range.r0, bounds2.r0);
        range.r1 = Math.max(range.r1, bounds2.r1);
        range.c0 = Math.min(range.c0, bounds2.c0);
        range.c1 = Math.max(range.c1, bounds2.c1);
        expanded = true;
      }
    } while (expanded);
  }
  function fitExcelText(root) {
    const fits = [...root.querySelectorAll(".note-excel-fit")];
    for (const fit of fits) fit.firstElementChild.style.zoom = "";
    const scales = fits.map((fit) => {
      const available = fit.getBoundingClientRect().width;
      const indent = getComputedStyle(fit).textIndent;
      const inset = Math.max(0, Number.parseFloat(indent) || 0) * (indent.endsWith("%") ? available / 100 : 1);
      const width = fit.firstElementChild.getBoundingClientRect().width;
      const usable = available - inset;
      return usable > 0.5 && width > usable ? (usable - 0.5) / width : 1;
    });
    fits.forEach((fit, index) => {
      if (scales[index] < 1) fit.firstElementChild.style.zoom = scales[index];
    });
  }
  function measureColumnWidths(grid, { c0, c1 }) {
    const samples = [];
    for (const cell of grid.querySelectorAll("td")) {
      const column = Number(cell.dataset.excelX);
      if (column < c0 || column > c1 || cell.colSpan > 1 || !cell.textContent.trim()) continue;
      const wrapper = cell.firstElementChild;
      const content = wrapper?.matches(".note-excel-fit, .note-excel-overflow[data-align]") ? wrapper.firstElementChild : wrapper?.matches(".note-excel-overflow") ? wrapper : cell;
      const probe = document.createElement("span");
      probe.setAttribute("aria-hidden", "true");
      probe.className = "note-excel-width-probe";
      if (content === cell) probe.style.whiteSpace = cell.style.whiteSpace;
      probe.append(...Array.from(content.childNodes, (node2) => node2.cloneNode(true)));
      cell.append(probe);
      const box = probe.firstElementChild?.matches(".note-excel-oriented") ? probe.firstElementChild : probe;
      samples.push({ cell, column, probe, box });
    }
    const widths = /* @__PURE__ */ new Map();
    for (const { cell, column, box } of samples) {
      const style = getComputedStyle(cell);
      const indent = Math.max(0, Number.parseFloat(style.textIndent) || 0);
      const fraction = style.textIndent.endsWith("%") ? indent / 100 : 0;
      if (fraction >= 1) continue;
      const textWidth = box.getBoundingClientRect().width + (fraction ? 0 : indent);
      const insets = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight) + parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth);
      let width = Math.ceil(textWidth / (1 - fraction) + insets);
      if (/^(?:normal|pre-wrap|pre-line)$/i.test(cell.style.whiteSpace)) {
        width = Math.min(width, Math.ceil(cell.getBoundingClientRect().width));
      }
      widths.set(column, Math.max(1, width, widths.get(column) ?? 0));
    }
    for (const { probe } of samples) probe.remove();
    return widths;
  }
  function mountNoteExcel(block, { documentMarkdown, changed, commitDocument, documentHistory, ribbonHost, viewKey, extensions = {} }) {
    const commands = {
      formula: openExcelFormulaPanel,
      chart: openNoteExcelChart,
      "conditional-format": openExcelConditional,
      "cell-styles": openExcelCellStyles,
      "number-format": openExcelNumberPanel,
      ...extensions
    };
    const id = block.dataset.excelId;
    const undo = [];
    const redo = [];
    let active;
    let anchor;
    let field2;
    let richEditor;
    let composing = false;
    let dragging = false;
    let selection2;
    let painted = /* @__PURE__ */ new Set();
    let ribbon;
    let explicitTargets = null;
    let selectionInvalid = false;
    let projectionSignature, projection, appliedProjection;
    let clearQueryReveal = () => {
    };
    const views = excelQueryStore(viewKey, (message) => toast(message, { error: true }));
    let documentRoot = block.closest(".note-layout") ?? block.parentElement;
    const currentBlock = () => documentRoot.querySelector(`[data-excel-id="${CSS.escape(id)}"]`);
    const grid = () => block.querySelector(":scope > .note-excel-grid");
    const location3 = (cell) => [cell.dataset.excelRow, cell.dataset.excelColumn];
    const selectorFor = ([row, column]) => `[data-excel-row="${row}"][data-excel-column="${column}"]`;
    function focusPosition(position) {
      const target = currentBlock()?.querySelector(selectorFor(position));
      if (target) {
        target.tabIndex = 0;
        target.focus();
      }
    }
    const cellAt = (table, [row, column]) => table.rows.find((item) => item.id === row).cells[table.columns.indexOf(column)];
    function select2(cell, focus = true, start = cell) {
      explicitTargets = null;
      selectionInvalid = false;
      if (active && active !== cell) active.tabIndex = -1;
      active = cell;
      anchor = start;
      active.tabIndex = 0;
      paintSelection();
      if (focus) active.focus();
      ribbon?.activate();
    }
    function paintSelection() {
      if (selectionInvalid || !active) {
        for (const cell of painted) {
          delete cell.dataset.edge;
          cell.removeAttribute("aria-selected");
        }
        painted = /* @__PURE__ */ new Set();
        selection2 = active ? cellBounds(active) : null;
        return;
      }
      if (explicitTargets) {
        const ids = new Set(explicitTargets.map((item) => item.rowId + "/" + item.columnId));
        const cells = [...grid().querySelectorAll("td")].filter((cell) => ids.has(location3(cell).join("/")));
        for (const cell of painted) if (!cells.includes(cell)) {
          delete cell.dataset.edge;
          cell.removeAttribute("aria-selected");
        }
        for (const cell of cells) {
          cell.setAttribute("aria-selected", "true");
          cell.dataset.edge = "tblr";
        }
        painted = new Set(cells);
        if (cells.length) {
          const boxes = cells.map(cellBounds);
          selection2 = {
            r0: Math.min(...boxes.map((b) => b.r0)),
            c0: Math.min(...boxes.map((b) => b.c0)),
            r1: Math.max(...boxes.map((b) => b.r1)),
            c1: Math.max(...boxes.map((b) => b.c1))
          };
        }
        return;
      }
      const first = cellBounds(anchor);
      const last = cellBounds(active);
      selection2 = normalizeRange([first.r0, first.c0], [last.r0, last.c0]);
      const selected = /* @__PURE__ */ new Set();
      if (anchor !== active) {
        const cells = [...grid().querySelectorAll("td")].map((cell) => ({ cell, bounds: cellBounds(cell) }));
        expandAcrossMerges(selection2, cells);
        for (const { cell, bounds: bounds2 } of cells) {
          if (!intersects(selection2, bounds2)) continue;
          const edge = (bounds2.r0 === selection2.r0 ? "t" : "") + (bounds2.r1 === selection2.r1 ? "b" : "") + (bounds2.c0 === selection2.c0 ? "l" : "") + (bounds2.c1 === selection2.c1 ? "r" : "");
          if (cell.dataset.edge !== edge) cell.dataset.edge = edge;
          if (!painted.has(cell)) cell.setAttribute("aria-selected", "true");
          selected.add(cell);
        }
      } else {
        selection2 = last;
      }
      for (const cell of painted) {
        if (selected.has(cell)) continue;
        delete cell.dataset.edge;
        cell.removeAttribute("aria-selected");
      }
      painted = selected;
    }
    function show(source, { position, range = false, start = position, layout = false, coords }, focus = true) {
      const template = document.createElement("template");
      const projectedSource = replaceExcelTable(documentMarkdown(), id, readExcelTable(source, id));
      template.innerHTML = mdToHtml(source, void 0, false, projectedSource ?? documentMarkdown());
      const selector = selectorFor(position);
      const table = grid();
      const replacementGrid = template.content.querySelector(".note-excel-grid");
      if (layout) {
        table.style.cssText = replacementGrid.style.cssText;
        table.toggleAttribute("data-excel-fixed", replacementGrid.hasAttribute("data-excel-fixed"));
        table.querySelector("colgroup").replaceWith(replacementGrid.querySelector("colgroup"));
      }
      if (range || layout) {
        table.tBodies[0].replaceWith(replacementGrid.tBodies[0]);
      } else {
        const replacement = template.content.querySelector(selector);
        const cell = table.querySelector(selector);
        cell.style.cssText = replacement.style.cssText;
        cell.replaceChildren(...replacement.childNodes);
        for (const sibling of cell.parentElement.cells) {
          if (sibling === cell) continue;
          const next = replacement.parentElement.cells[sibling.cellIndex];
          if (sibling.firstElementChild?.classList.contains("note-excel-overflow") || next.firstElementChild?.classList.contains("note-excel-overflow")) {
            sibling.replaceChildren(...next.childNodes);
          }
        }
      }
      fitExcelText(range || layout ? table : table.querySelector(selector));
      block.querySelector(":scope > pre > code").textContent = template.content.querySelector("pre > code").textContent;
      block.dataset.src = source;
      if (coords) select2(gridCellAt(table, ...coords), focus);
      else if (range || layout || focus) {
        const target = table.querySelector(selector) || gridCellAt(table, selection2.r0, selection2.c0);
        select2(target, focus, table.querySelector(selectorFor(start)) || target);
      }
      changed();
      ribbon?.update();
    }
    function remember(entry, focus = true) {
      undo.push(entry);
      if (undo.length > 20) undo.shift();
      redo.length = 0;
      show(entry.after, entry, focus);
    }
    function restore(from, to, reverse) {
      const entry = from.at(-1);
      const expected = reverse ? entry?.after : entry?.before;
      if (!entry || block.dataset.src !== expected || !readExcelTable(documentMarkdown(), id)) return;
      from.pop();
      to.push(entry);
      show(reverse ? entry.before : entry.after, reverse ? { ...entry, coords: null } : entry);
    }
    function editStructure({ axis, side }) {
      const current = getState();
      if (!current || current.noSelection || !completeSelection(current) || current.projected) {
        toast("전체 행·열 변경은 숨김과 필터를 해제하고 연속 범위를 다시 선택하세요.");
        return;
      }
      const table = readExcelTable(documentMarkdown(), id);
      if (!table || field2) return;
      const byRow = axis === "row";
      const { r0, r1, c0, c1 } = selection2;
      const first = byRow ? r0 : c0;
      const last = byRow ? r1 : c1;
      const index = side === "after" ? last + 1 : first;
      const count = last - first + 1;
      const ids = side ? Array.from({ length: count }, () => crypto.randomUUID()) : void 0;
      const result = resizeExcelAxis(table, { axis, index, count, ids });
      const before = block.dataset.src;
      const after = result.table && replaceExcelTable(before, id, result.table);
      if (!after) {
        const message = {
          last: "표에는 행과 열이 하나 이상 있어야 해요.",
          merge: "병합 셀에 걸친 행이나 열을 모두 선택해 주세요.",
          limit: "표의 크기 한도를 넘었어요."
        }[result.error] ?? "행이나 열 변경을 저장할 수 없어요.";
        toast(message, { error: true });
        return;
      }
      const bounds2 = cellBounds(active);
      const coords = byRow ? [Math.min(index, result.table.rows.length - 1), bounds2.c0] : [bounds2.r0, Math.min(index, result.table.columns.length - 1)];
      remember({ before, after, position: location3(active), start: location3(anchor), layout: true, coords });
    }
    function sortRows(column, direction) {
      const table = readExcelTable(documentMarkdown(), id);
      if (!table || field2) return;
      const sorted = sortExcelRows(table, table.columns[column], direction);
      if (!sorted) {
        toast("정렬하면 세로 병합 셀이 나뉘어요. 병합을 확인해 주세요.", { error: true });
        return;
      }
      if (sorted === table) return;
      const before = block.dataset.src;
      const after = replaceExcelTable(before, id, sorted);
      if (!after) {
        toast("정렬한 표를 저장할 수 없어요.", { error: true });
        return;
      }
      remember({ before, after, position: location3(active), range: true });
    }
    function autoFitColumns() {
      const table = readExcelTable(documentMarkdown(), id);
      if (!table || field2 || !block.hasAttribute("data-excel-visible")) return;
      const element6 = grid();
      const measured = measureColumnWidths(element6, selection2);
      if (!measured.size) {
        toast("선택한 열에 너비를 맞출 셀 값이 없어요.");
        return;
      }
      saveColumnWidths(table, measured);
    }
    function saveColumnWidths(table, measured) {
      const element6 = grid();
      const columnWidths = { ...table.columnWidths };
      if (!element6.hasAttribute("data-excel-fixed")) {
        element6.querySelectorAll("col").forEach((col, index) => {
          columnWidths[table.columns[index]] = `${Math.max(1, col.getBoundingClientRect().width)}px`;
        });
      }
      for (const [index, width] of measured) columnWidths[table.columns[index]] = `${width}px`;
      const before = block.dataset.src;
      const after = replaceExcelTable(before, id, { ...table, columnWidths });
      if (!after) {
        toast("열 너비를 저장할 수 없어요. 표의 크기 한도를 확인해 주세요.", { error: true });
        return;
      }
      if (before !== after) remember({ before, after, position: location3(active), start: location3(anchor), layout: true });
    }
    function resizeColumn(event) {
      const handle = event.target.closest(".note-excel-resize");
      if (!handle || !event.isPrimary || event.button !== 0 || field2 || !block.hasAttribute("data-excel-visible")) return;
      const table = readExcelTable(documentMarkdown(), id);
      if (!table) return;
      event.preventDefault();
      const element6 = grid();
      const columns = element6.querySelectorAll("col");
      const cell = handle.parentElement;
      const column = cellBounds(cell).c1;
      const before = block.dataset.src;
      const startWidth = columns[column].getBoundingClientRect().width;
      const minWidth = Math.min(16, Math.round(startWidth) || 1);
      const blockRect = block.getBoundingClientRect();
      const startScroll = block.scrollLeft;
      const edge = cell.getBoundingClientRect().right - blockRect.left - block.clientLeft + startScroll;
      const guide = document.createElement("span");
      guide.className = "note-excel-resize-guide";
      guide.setAttribute("aria-hidden", "true");
      guide.hidden = true;
      block.append(guide);
      element6.setPointerCapture(event.pointerId);
      const listeners = new AbortController();
      const options = { signal: listeners.signal };
      let moved = false;
      const delta = (e) => e.clientX - event.clientX + block.scrollLeft - startScroll;
      const width = (e) => Math.max(minWidth, Math.round(startWidth + delta(e)));
      const finish = () => {
        listeners.abort();
        guide.remove();
      };
      element6.addEventListener("pointermove", (e) => {
        if (e.pointerId !== event.pointerId) return;
        moved ||= Math.abs(delta(e)) >= 3;
        if (!moved) return;
        guide.hidden = false;
        guide.style.left = `${edge + width(e) - startWidth - 1}px`;
      }, options);
      element6.addEventListener("pointerup", (e) => {
        if (e.pointerId !== event.pointerId) return;
        const next = width(e);
        finish();
        if (!moved || next === Math.round(startWidth) || field2 || before !== block.dataset.src || !readExcelTable(documentMarkdown(), id)) return;
        saveColumnWidths(table, [[column, next]]);
      }, options);
      for (const type of ["pointercancel", "lostpointercapture"]) {
        element6.addEventListener(type, (e) => {
          if (e.pointerId === event.pointerId) finish();
        }, options);
      }
    }
    function saveCell(table, position, displayText, focus = true) {
      const before = block.dataset.src;
      const updated = editExcelCellInput(table, ...position, displayText, excelNumberDisplayOptions(documentMarkdown(), id));
      const after = updated && replaceExcelTable(before, id, updated);
      if (!after) {
        toast("셀 값을 저장할 수 없어요. 표의 크기 한도를 확인해 주세요.", { error: true });
        return;
      }
      if (before !== after) remember({
        before,
        after,
        position: active ? location3(active) : position,
        range: table.version === 2 || updated.version === 2,
        layout: table.version === 2 || updated.version === 2
      }, focus);
    }
    function editCharacters(cell) {
      if (field2 || !block.hasAttribute("data-excel-visible")) return;
      documentRoot = block.closest(".note-layout") ?? block.parentElement;
      const table = readExcelTable(documentMarkdown(), id);
      const value = table && cellAt(table, location3(cell));
      if (!table || value?.formula) {
        toast("수식 셀은 F2나 수식 편집에서 원문을 바꾸세요. 계산 결과에는 문자 서식을 저장하지 않아요.");
        return;
      }
      select2(cell);
      try {
        richEditor = openRichTextEditor(cell, {
          getState,
          commit: (next, options) => !!commitDocument?.(next, {
            ...options,
            location: { tableId: id, rowId: cell.dataset.excelRow, columnId: cell.dataset.excelColumn }
          })
        }, {
          editableCell: excelEditableTextCell,
          projectDraft: (draft, target) => target.value?.type === "text" ? replaceExcelDisplay({ ...draft, value: target.value }, target.displayText, target.numberFormat) : draft,
          resolveText({ table: table2, rowId, columnId, text }) {
            const next = editExcelCellInput(table2, rowId, columnId, text, excelNumberDisplayOptions(documentMarkdown(), id));
            return next ? { table: next } : { error: "값이나 수식 원문을 확인하세요. 초안은 유지했어요." };
          },
          reportError: (message) => toast(message, { error: true }),
          label: `Excel ${cell.parentElement.rowIndex + 1}행 ${Number(cell.dataset.excelX) + 1}열 문자 선택`,
          isRibbonTarget: (target) => !!target && !!ribbon?.root.contains(target),
          close({ focus }) {
            field2 = null;
            richEditor = null;
            composing = false;
            ribbon?.update();
            if (focus) focusPosition(location3(cell));
          }
        });
        field2 = richEditor.field;
        field2.addEventListener("compositionstart", () => {
          composing = true;
          ribbon?.update();
        });
        field2.addEventListener("compositionend", () => {
          composing = false;
          ribbon?.update();
        });
        ribbon?.update();
      } catch (error2) {
        toast(error2.message, { error: true });
      }
    }
    function edit(cell) {
      if (field2 || !block.hasAttribute("data-excel-visible")) return;
      const table = readExcelTable(documentMarkdown(), id);
      if (!table) return;
      select2(cell);
      const position = location3(cell);
      const sourceCell = cellAt(table, position);
      if (!sourceCell?.formula && sourceCell?.value?.type !== "number") {
        editCharacters(cell);
        return;
      }
      const previous = block.dataset.src;
      const contents = [...cell.childNodes];
      const input2 = document.createElement("textarea");
      input2.className = "note-table-cell note-excel-field";
      input2.rows = 1;
      input2.spellcheck = false;
      input2.setAttribute("aria-label", `Excel ${cell.parentElement.rowIndex + 1}행 ${Number(cell.dataset.excelX) + 1}열 표시 값`);
      input2.title = "Enter 확정 · Esc 취소 · Alt+Enter 줄바꿈";
      input2.value = sourceCell?.formula ? excelFormulaSource(table, sourceCell.formula) : sourceCell?.value?.type === "number" ? sourceCell.value.raw : sourceCell?.displayText ?? "";
      const initial = input2.value;
      function finish(commit, focus) {
        if (field2 !== input2) return;
        field2 = null;
        cell.replaceChildren(...contents);
        ribbon?.update();
        if (focus) select2(cell);
        if (!commit || initial === input2.value) return;
        const current = readExcelTable(documentMarkdown(), id);
        if (block.dataset.src !== previous || !current) {
          toast("표가 바뀌었거나 같은 ID의 표가 있어 셀을 저장하지 못했어요.", { error: true });
          return;
        }
        saveCell(current, position, input2.value, focus);
      }
      input2.addEventListener("input", (event) => event.stopPropagation());
      input2.addEventListener("compositionstart", () => {
        composing = true;
        ribbon?.update();
      });
      input2.addEventListener("compositionend", () => {
        composing = false;
        ribbon?.update();
      });
      input2.addEventListener("paste", (event) => event.stopPropagation());
      input2.addEventListener("blur", () => finish(true, false));
      input2.addEventListener("keydown", (event) => {
        event.stopPropagation();
        if (event.isComposing || event.keyCode === 229) return;
        if (event.key === "Escape") {
          event.preventDefault();
          finish(false, true);
        } else if (event.key === "Enter" && !event.shiftKey) {
          event.preventDefault();
          if (event.altKey) input2.setRangeText("\n", input2.selectionStart, input2.selectionEnd, "end");
          else finish(true, true);
        }
      });
      field2 = input2;
      ribbon?.update();
      cell.replaceChildren(input2);
      input2.focus();
      input2.select();
    }
    grid().setAttribute("role", "grid");
    grid().setAttribute("aria-multiselectable", "true");
    select2(grid().querySelector("td"), false);
    const viewNotice = document.createElement("div");
    viewNotice.className = "excel-query-notice";
    viewNotice.contentEditable = "false";
    viewNotice.hidden = true;
    const viewMessage = document.createElement("span"), resetView = document.createElement("button");
    resetView.type = "button";
    resetView.textContent = "필터 초기화";
    resetView.addEventListener("click", (event) => {
      event.stopPropagation();
      views.set(id, { header: true, filters: [] });
      projectionSignature = null;
      applyProjection();
      ribbon?.update();
    });
    viewNotice.append(viewMessage, resetView);
    block.append(viewNotice);
    function projected(markdown, table) {
      const view = views.get(id), signature = markdown + "\0" + JSON.stringify(view);
      if (signature !== projectionSignature) {
        const visibility = readExcelVisibility(markdown, table);
        projection = queryView({
          markdown,
          tableId: id,
          hiddenRowIds: visibility.error ? table.rows.map((row) => row.id) : visibility.hiddenRowIds,
          hiddenColumnIds: visibility.error ? table.columns : visibility.hiddenColumnIds
        }, view);
        projection.metadataError = visibility.error;
        projectionSignature = signature;
      }
      return projection;
    }
    function applyProjection() {
      if (!block.isConnected || field2) return;
      if (!block.hasAttribute("data-excel-visible")) {
        viewNotice.hidden = true;
        return;
      }
      const markdown = documentMarkdown(), table = readExcelTable(markdown, id);
      if (!table) return;
      const view = projected(markdown, table), rows = new Set(view.visibleRowIds), columns = new Set(view.visibleColumnIds);
      if (appliedProjection && JSON.stringify(appliedProjection) !== JSON.stringify([view.visibleRowIds, view.visibleColumnIds])) {
        selectionInvalid = true;
        explicitTargets = [];
      }
      appliedProjection = [view.visibleRowIds, view.visibleColumnIds];
      for (const [r, row] of [...grid().rows].entries()) {
        row.hidden = !rows.has(table.rows[r]?.id);
        for (const cell of row.cells) cell.hidden = !columns.has(cell.dataset.excelColumn);
      }
      const cols = [...grid().querySelectorAll("colgroup > col")];
      for (const [c, col] of cols.entries()) col.hidden = !columns.has(table.columns[c]);
      if (grid().hasAttribute("data-excel-fixed")) {
        grid()._sourceWidth ??= grid().style.width;
        grid().style.width = view.hiddenColumnIds.length ? `calc(${cols.filter((_, c) => columns.has(table.columns[c])).map((col) => col.style.width || "0px").join(" + ") || "0px"})` : grid()._sourceWidth;
      }
      for (const spill of grid().querySelectorAll(".note-excel-overflow")) {
        spill._sourceClip ??= spill.style.clipPath;
        spill.style.clipPath = view.hiddenColumnIds.length ? "inset(0px)" : spill._sourceClip;
      }
      viewNotice.hidden = !view.projected;
      resetView.hidden = !!view.metadataError;
      viewMessage.textContent = view.metadataError ? "숨김 기록을 확인할 수 없어 편집 대상을 비웠어요. 원문 기록을 확인하세요." : `${view.visibleRowIds.length}/${table.rows.length}행 · ${view.visibleColumnIds.length}/${table.columns.length}열 표시 · 필터 제외 ${view.filteredRowIds.length}행 · 수동 숨김 ${view.hiddenRowIds.length}행/${view.hiddenColumnIds.length}열`;
      if (active && !active.isConnected) {
        const rebound = grid().querySelector(selectorFor(location3(active)));
        if (rebound && rows.has(rebound.dataset.excelRow) && columns.has(rebound.dataset.excelColumn)) {
          const start = anchor && grid().querySelector(selectorFor(location3(anchor)));
          const previousTargets = explicitTargets, wasInvalid = selectionInvalid;
          select2(rebound, false, start ?? rebound);
          explicitTargets = previousTargets;
          selectionInvalid = wasInvalid;
        }
      }
      if (!active || !active.isConnected || !rows.has(active.dataset.excelRow) || !columns.has(active.dataset.excelColumn)) {
        const previous = active ? cellBounds(active) : { r0: 0, c0: 0 };
        const candidates = [...grid().querySelectorAll("td")].filter((cell) => rows.has(cell.dataset.excelRow) && columns.has(cell.dataset.excelColumn));
        candidates.sort((a, b) => Math.abs(cellBounds(a).r0 - previous.r0) + Math.abs(cellBounds(a).c0 - previous.c0) - Math.abs(cellBounds(b).r0 - previous.r0) - Math.abs(cellBounds(b).c0 - previous.c0));
        const hadFocus = active === document.activeElement;
        if (candidates[0]) select2(candidates[0], hadFocus);
        else {
          active = null;
          anchor = null;
        }
        selectionInvalid = true;
        explicitTargets = [];
        paintSelection();
      }
      paintSelection();
    }
    const getState = () => {
      if (!block.isConnected) return null;
      const markdown = documentMarkdown();
      const table = readExcelTable(markdown, id);
      if (!table || !block.isConnected) return null;
      const view = projected(markdown, table);
      const validActive = active && view.visibleRowIds.includes(active.dataset.excelRow) && view.visibleColumnIds.includes(active.dataset.excelColumn);
      const cell = validActive ? cellAt(table, location3(active)) : null;
      const targets2 = !selectionInvalid && validActive ? explicitTargets ?? [...grid().querySelectorAll("td")].filter((cell2) => view.visibleRowIds.includes(cell2.dataset.excelRow) && view.visibleColumnIds.includes(cell2.dataset.excelColumn) && intersects(selection2, cellBounds(cell2))).map((cell2) => ({ rowId: cell2.dataset.excelRow, columnId: cell2.dataset.excelColumn })) : [];
      const inputValue = cell?.formula ? excelFormulaSource(table, cell.formula) : cell?.value?.raw ?? cell?.displayText ?? "";
      return {
        markdown,
        table,
        tableId: id,
        rowId: validActive ? active.dataset.excelRow : null,
        columnId: validActive ? active.dataset.excelColumn : null,
        displayOptions: excelNumberDisplayOptions(markdown, id),
        range: selectionInvalid ? null : { ...selection2 },
        targets: targets2,
        noSelection: !targets2.length,
        ...view,
        isQueryMetadata: (entry) => isExcelQueryMetadata(markdown, entry),
        cell,
        inputValue,
        editing: !!field2,
        richEditing: !!richEditor,
        characterStyles: richEditor?.copyFormat(),
        composing
      };
    };
    function completeSelection(state) {
      if (!state?.range || state.noSelection) return false;
      const ids = new Set(state.targets.map((item) => item.rowId + "/" + item.columnId));
      return [...grid().querySelectorAll("td")].filter((cell) => intersects(state.range, cellBounds(cell))).every((cell) => ids.has(location3(cell).join("/")));
    }
    function changesHiddenCells(before, after, view) {
      for (const row of before.rows) for (const columnId of before.columns) {
        if (view.visibleRowIds.includes(row.id) && view.visibleColumnIds.includes(columnId)) continue;
        const next = after.rows.find((item) => item.id === row.id);
        const c = after.columns.indexOf(columnId);
        if (!next || c < 0 || JSON.stringify(row.cells[before.columns.indexOf(columnId)]) !== JSON.stringify(next.cells[c])) return true;
      }
      return false;
    }
    function clearTargets(state) {
      let table = state.table;
      for (const target of state.targets) {
        const cell = grid().querySelector(selectorFor([target.rowId, target.columnId]));
        table = cell && table && clearExcelRange(table, cellBounds(cell));
      }
      return { table };
    }
    function queryContext() {
      return {
        getState,
        getView: () => views.get(id),
        setView: (tableId, view) => {
          if (tableId !== id) throw new Error("표가 바뀌었어요. 다시 여세요.");
          views.set(id, view);
          projectionSignature = null;
          applyProjection();
          ribbon?.update();
        },
        focus: () => active?.focus(),
        selectTargets: (hits) => {
          const state = getState();
          const cells = hits.map((hit) => grid().querySelector(selectorFor([hit.rowId, hit.columnId])));
          if (!state || !cells.length || cells.some((cell) => !cell || cell.hidden || cell.parentElement.hidden)) throw new Error("보이는 대상을 다시 확인하세요.");
          select2(cells[0], false);
          explicitTargets = hits.map(({ rowId, columnId }) => ({ rowId, columnId }));
          paintSelection();
          ribbon?.update();
        },
        clearReveal: () => clearQueryReveal(),
        revealTarget: (hit, { keepSelection = false } = {}) => {
          clearQueryReveal();
          if (hit.rowId && hit.columnId) {
            const target = grid().querySelector(selectorFor([hit.rowId, hit.columnId]));
            if (!target || target.hidden || target.parentElement.hidden) throw new Error("표시 대상을 다시 확인하세요.");
            if (keepSelection) {
              target.classList.add("excel-query-hit");
              clearQueryReveal = () => target.classList.remove("excel-query-hit");
            } else {
              select2(target, false);
              selectionInvalid = true;
              explicitTargets = [];
              paintSelection();
              ribbon?.update();
            }
            target.scrollIntoView({ block: "nearest", inline: "nearest" });
          } else clearQueryReveal = revealExcelQueryBody(block.closest(".note-layout") ?? block.parentElement, documentMarkdown(), hit);
        },
        commit: (next, options) => {
          const state = getState();
          if (!state || state.markdown !== options.expected) return false;
          const after = readExcelTable(next, id);
          if (!after) return false;
          const reordered = options.label === "다중 기준 정렬" && reorderExcelRows(state.table, after.rows.map((row) => row.id));
          if (reordered ? JSON.stringify(reordered) !== JSON.stringify(after) : changesHiddenCells(state.table, after, state)) return false;
          return !!commitDocument?.(next, {
            ...options,
            location: state.rowId ? { tableId: id, rowId: state.rowId, columnId: state.columnId } : void 0
          });
        }
      };
    }
    function operationsContext() {
      return {
        getState: () => {
          const state = getState();
          return state && { ...state, targets: {
            rowIds: [...new Set(state.targets.map((p) => p.rowId))],
            columnIds: [...new Set(state.targets.map((p) => p.columnId))],
            cells: state.targets
          } };
        },
        focus: () => active?.focus(),
        prepareOperation: prepareExcelOperation,
        commit: (markdown, options) => {
          const state = getState();
          if (!state || state.markdown !== options.expected) return false;
          return commitDocument?.(markdown, {
            ...options,
            location: { tableId: id, rowId: state.rowId, columnId: state.columnId, clearSelection: true }
          }) ?? false;
        }
      };
    }
    function commitTable(result) {
      const state = getState();
      if (state && result?.table && changesHiddenCells(state.table, result.table, state)) {
        toast("숨은 셀에 영향을 주는 작업은 적용하지 않았어요. 필터나 선택을 확인하세요.", { error: true });
        return false;
      }
      if (!result?.table) {
        toast(result?.error === "content" ? "다른 셀에 값이 있어 병합하지 않았어요. 값을 옮긴 뒤 다시 시도하세요." : result?.error === "destination" ? "선택 범위 아래 셀에 값이 있어 합계를 넣지 않았어요. 빈 셀을 확보하세요." : "선택한 범위에 적용할 수 없어요. 병합 범위·입력 값·표 크기를 확인하세요.", { error: true });
        return false;
      }
      const before = block.dataset.src;
      const after = replaceExcelTable(before, id, result.table);
      if (!after) return false;
      if (after !== before) remember({ before, after, position: location3(active), start: location3(anchor), range: true, layout: true });
      ribbon?.update();
      return true;
    }
    function execute(command, value) {
      if (composing) return;
      applyProjection();
      ribbon?.update();
      if (command === "character-edit") {
        editCharacters(active);
        return;
      }
      if (richEditor) {
        if (command === "undo" || command === "redo") {
          richEditor[command]();
          return;
        }
        if (command === "copy-character-format") {
          copiedCharacterFormat = richEditor.copyFormat();
          if (!copiedCharacterFormat) toast("먼저 서식을 복사할 문자를 선택하세요.");
          return;
        }
        if (command === "paste-character-format") {
          if (copiedCharacterFormat) richEditor.format("pasteFormat", copiedCharacterFormat);
          else toast("먼저 문자를 선택하고 문자 서식 복사를 누르세요.");
          return;
        }
        const mark2 = command === "toggle" ? { "font-weight": "bold", "font-style": "italic", "text-decoration-line": "underline" }[value[0]] : command === "double-underline" ? "doubleUnderline" : command;
        if (["bold", "italic", "underline", "doubleUnderline", "font-family", "font-size", "color", "superscript", "subscript", "grow", "shrink"].includes(mark2)) {
          if (!richEditor.format(mark2, value)) toast("먼저 서식을 바꿀 문자를 선택하세요.");
          ribbon?.update();
          return;
        }
        if (!richEditor.finish(true, false)) return;
        if (!block.isConnected) {
          currentBlock()?._excelExecute?.(command, value);
          return;
        }
        if (command === "finish-character-edit") return;
      }
      if (["copy-character-format", "paste-character-format", "superscript", "subscript", "grow", "shrink", "finish-character-edit"].includes(command)) {
        toast("문자 선택 편집을 연 뒤 문자를 선택해 사용하세요.");
        return;
      }
      field2?.blur();
      const state = getState();
      if (!state || field2) return;
      const { table, range, cell } = state;
      if (command === "query") {
        openExcelQueryPanel(queryContext(), value);
        return;
      }
      if (command === "operations") {
        openExcelOperationsPanel(operationsContext());
        return;
      }
      if (state.noSelection && !["undo", "redo", "duplicate-bundle"].includes(command)) {
        toast("편집 대상이 없어요. 보이는 셀을 다시 선택하세요.");
        return;
      }
      if (!completeSelection(state) && ["fill", "merge", "structure", "aggregate", "cell-styles", "chart", "conditional-format", "copy", "cut", "paste", "paste-plain"].includes(command)) {
        toast("이 명령은 보이는 연속 범위에서 사용하세요. 숨은 셀이나 비연속 선택을 포함해 범위를 넓히지 않았어요.");
        return;
      }
      if (["copy", "cut", "paste", "paste-plain"].includes(command)) {
        clipboardCommand(command, state);
        return;
      }
      if (command === "duplicate-bundle") {
        const copy = copyExcelBundle(state.markdown, id);
        if (!copy || !commitDocument?.(copy.markdown, {
          expected: state.markdown,
          location: { tableId: copy.table.id, rowId: copy.table.rows[0].id, columnId: copy.table.columns[0] }
        })) {
          toast("표와 연결을 복제할 수 없어요. 중복 ID·지원하지 않는 규칙·날짜 체계 기록·본문 변경을 확인하세요.", { error: true });
        }
        return;
      }
      if (command === "undo" || command === "redo") {
        if (documentHistory?.[command]()) return;
        restore(command === "undo" ? undo : redo, command === "undo" ? redo : undo, command === "undo");
        return;
      }
      if (command === "structure") {
        editStructure(value);
        return;
      }
      if (command === "sort") {
        sortRows(cellBounds(active).c0, value);
        return;
      }
      if (command === "autofit") {
        autoFitColumns();
        return;
      }
      if (command === "value") {
        saveCell(table, location3(active), value);
        return;
      }
      if (Object.hasOwn(commands, command)) {
        commands[command]({
          getState,
          focus: () => active?.focus(),
          commitTable,
          conditionalFormulaAccess: (table2) => conditionalFormulaAccess(table2, excelNumberDisplayOptions(documentMarkdown(), table2.id)),
          commit: (markdown, options) => {
            const current = getState();
            return !!current && !!commitDocument?.(markdown, {
              ...options,
              location: { tableId: current.tableId, rowId: current.rowId, columnId: current.columnId }
            });
          }
        });
        return;
      }
      let result;
      if (command === "aggregate") result = aggregateExcelRange(table, range, value, crypto.randomUUID());
      else if (command === "fill") result = fillExcelRange(table, range, value);
      else if (command === "clear") result = clearTargets(state);
      else if (command === "merge") result = mergeExcelRange(table, range, value);
      else if (command === "size") {
        if (value.axis === "column") {
          saveColumnWidths(table, Array.from({ length: range.c1 - range.c0 + 1 }, (_, i) => [range.c0 + i, parseFloat(value.size)]));
          return;
        }
        result = sizeExcelRange(table, range, value.axis, value.size);
      } else {
        let patch;
        if (command === "toggle") {
          const [key3, on, off] = value;
          patch = { [key3]: cell?.styles?.[key3] === on ? off : on };
          if (key3 === "text-decoration-line") patch["text-decoration-style"] = "solid";
        } else if (command === "double-underline") patch = { "text-decoration-line": "underline", "text-decoration-style": "double" };
        else if (command === "border") {
          if (!value) return;
          patch = Object.fromEntries(["top", "right", "bottom", "left"].map((side) => [`border-${side}`, value === "all" || value === side ? "1px solid #8f9bb5" : "none"]));
          patch.border = null;
        } else if (command === "indent") patch = { "padding-left": `${Math.max(0, Math.min(200, (parseFloat(cell?.styles?.["padding-left"]) || 0) + value * 12))}px` };
        else patch = command === "clear-format" ? {} : { [command]: value };
        let next = table;
        for (const target of state.targets) {
          const cell2 = grid().querySelector(selectorFor([target.rowId, target.columnId]));
          next = cell2 && formatExcelRange(next, cellBounds(cell2), patch, { clear: command === "clear-format" }).table;
          if (!next) break;
        }
        result = { table: next };
      }
      commitTable(result);
    }
    async function clipboardCommand(command, state) {
      const current = () => {
        const now = getState();
        return now && block.dataset.excelActive && now.markdown === state.markdown && now.rowId === state.rowId && now.columnId === state.columnId && JSON.stringify(now.range) === JSON.stringify(state.range) && JSON.stringify(now.targets) === JSON.stringify(state.targets);
      };
      try {
        if (command === "copy" || command === "cut") {
          const contents = copyExcelRange(state.table, state.range, state.displayOptions);
          if (!contents || !navigator.clipboard?.write || typeof ClipboardItem === "undefined") throw new Error("Ctrl+C 또는 Ctrl+X로 다시 시도하세요.");
          const data2 = {
            "text/plain": new Blob([contents.text], { type: "text/plain" }),
            "text/html": new Blob([formatExcelClipboardHtml(state.table, state.range, state.displayOptions)], { type: "text/html" })
          };
          const internal = "web " + EXCEL_RANGE_TYPE;
          if (ClipboardItem.supports?.(internal)) data2[internal] = new Blob([contents.data], { type: EXCEL_RANGE_TYPE });
          await navigator.clipboard.write([new ClipboardItem(data2)]);
          if (command === "cut") {
            if (!current()) {
              toast("복사했지만 선택이나 본문이 바뀌어 원본은 지우지 않았어요.");
              return;
            }
            commitTable({ table: clearExcelRange(state.table, state.range) });
          }
          return;
        }
        if (!navigator.clipboard?.read) throw new Error("Ctrl+V로 다시 시도하세요.");
        const items = await navigator.clipboard.read();
        const data = new DataTransfer();
        for (const item of items) for (const type of item.types) {
          const internal = type === "web " + EXCEL_RANGE_TYPE;
          if (type !== "text/plain" && (command === "paste-plain" || type !== "text/html" && !internal)) continue;
          data.setData(internal ? EXCEL_RANGE_TYPE : type, await (await item.getType(type)).text());
        }
        if (!current()) {
          toast("선택이나 본문이 바뀌어 붙여넣지 않았어요. 다시 실행하세요.");
          return;
        }
        if (!data.types.length) {
          toast("붙여넣을 표나 텍스트가 없어요.");
          return;
        }
        active.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
      } catch (error2) {
        toast(`클립보드를 사용할 수 없어요 · ${error2.message || "키보드 단축키로 다시 시도하세요."}`, { error: true });
      }
    }
    ribbon = mountExcelRibbon(block, {
      getState,
      execute,
      leave: (target) => {
        if (richEditor && !field2?.contains(target)) richEditor.finish(true, false);
      },
      extensionReason: (command) => Object.hasOwn(commands, command) ? "" : "해당 전용 기능은 아직 연결되지 않았어요. 지원 완료로 처리하지 않아요."
    }, ribbonHost);
    block._excelExecute = execute;
    block._excelRibbonUpdate = () => {
      applyProjection();
      ribbon.update();
    };
    block._excelRestoreFocus = (position) => {
      applyProjection();
      const original = position.rowId && position.columnId && grid().querySelector(selectorFor([position.rowId, position.columnId]));
      const from = original ? cellBounds(original) : { r0: 0, c0: 0 };
      const candidates = [...grid().querySelectorAll("td")].filter((cell) => !cell.hidden && !cell.parentElement.hidden);
      candidates.sort((a, b) => Math.abs(cellBounds(a).r0 - from.r0) + Math.abs(cellBounds(a).c0 - from.c0) - Math.abs(cellBounds(b).r0 - from.r0) - Math.abs(cellBounds(b).c0 - from.c0));
      if (candidates[0]) select2(candidates[0]);
      if (position.clearSelection) {
        selectionInvalid = true;
        explicitTargets = [];
        paintSelection();
      }
      ribbon.activate();
      ribbon.update();
    };
    block._excelQueryCleanup = () => clearQueryReveal();
    block._tableHistory = {
      editing: () => !!field2,
      canUndo: () => undo.length > 0,
      canRedo: () => redo.length > 0,
      undo: () => restore(undo, redo, true),
      redo: () => restore(redo, undo, false)
    };
    registerContext(block, ({ target }) => {
      const cell = target.closest("td[data-excel-row]");
      if (!cell || cell.hidden || cell.parentElement.hidden || field2 || !block.hasAttribute("data-excel-visible")) return null;
      if (selectionInvalid || !intersects(selection2, cellBounds(cell))) select2(cell);
      const groups2 = structureCommands.map((group) => group.map((command) => ({
        label: command.label,
        icon: command.icon,
        keys: "Alt+Shift+" + command.hint,
        danger: !command.side,
        run: () => editStructure(command)
      })));
      const column = cellBounds(cell).c0;
      const sort = {
        label: `${column + 1}열 정렬 · 첫 행 고정`,
        icon: "sort-asc",
        disabled: grid().rows.length < 3 && "정렬할 본문 행이 부족해요",
        items: [
          { label: "오름차순", icon: "sort-asc", run: () => sortRows(column, 1) },
          { label: "내림차순", icon: "sort-desc", run: () => sortRows(column, -1) }
        ]
      };
      return [[{ label: "열 너비 자동 맞춤", run: autoFitColumns }, sort], ...groups2];
    });
    block.addEventListener("focusin", (event) => {
      applyProjection();
      if (event.target !== active && event.target.matches("td[data-excel-row]") && !event.target.hidden && !event.target.parentElement.hidden) select2(event.target, false);
      ribbon?.update();
    });
    block.addEventListener("pointerdown", resizeColumn);
    block.addEventListener("pointerdown", (event) => {
      const cell = event.target.closest("td[data-excel-row]");
      if (event.button !== 0 || !richEditor || !cell || field2?.parentElement === cell) return;
      event.preventDefault();
      event.stopPropagation();
      const position = location3(cell);
      if (richEditor.finish(true, false)) focusPosition(position);
    }, true);
    block.addEventListener("mousedown", (event) => {
      dragging = false;
      applyProjection();
      const cell = event.target.closest("td[data-excel-row]");
      if (cell && (cell.hidden || cell.parentElement.hidden)) return;
      if (richEditor && cell && field2?.parentElement !== cell) {
        event.preventDefault();
        const position = location3(cell);
        if (richEditor.finish(true, false)) focusPosition(position);
        return;
      }
      if (event.button === 2 && !event.ctrlKey && cell && !field2 && intersects(selection2, cellBounds(cell))) {
        event.preventDefault();
        return;
      }
      if (event.button !== 0 || !cell || field2?.parentElement === cell || event.target.closest(".note-excel-resize")) return;
      event.preventDefault();
      select2(cell, true, event.shiftKey ? anchor : cell);
      dragging = true;
    });
    block.addEventListener("mousemove", (event) => {
      if (!(event.buttons & 1)) dragging = false;
      if (!dragging) return;
      const cell = event.target.closest("td[data-excel-row]");
      if (cell && cell !== active) select2(cell, true, anchor);
    });
    block.addEventListener("mouseup", () => {
      dragging = false;
    });
    block.addEventListener("focusout", (event) => {
      if (!block.contains(event.relatedTarget)) dragging = false;
    });
    block.addEventListener("dblclick", (event) => {
      const cell = event.target.closest("td[data-excel-row]");
      if (!cell || event.target.closest(".note-excel-resize")) return;
      event.stopPropagation();
      edit(cell);
    });
    function transferRange(event) {
      if (field2 || !block.hasAttribute("data-excel-visible") || !event.target.closest("td[data-excel-row]")) return;
      event.preventDefault();
      event.stopPropagation();
      if (!completeSelection(getState())) {
        toast("클립보드를 바꾸지 않았어요. 보이는 연속 범위를 다시 선택하세요.");
        return;
      }
      if (!event.clipboardData) return;
      const cut = event.type === "cut";
      const table = readExcelTable(documentMarkdown(), id);
      if (!table) {
        toast(cut ? "선택한 범위를 잘라낼 수 없어요. 표 상태와 크기를 확인해 주세요." : "선택한 범위를 복사할 수 없어요. 표 상태와 크기를 확인해 주세요.", { error: true });
        return;
      }
      const before = block.dataset.src;
      const cleared = cut ? clearExcelRange(table, selection2) : table;
      const after = cleared === table ? before : cleared && replaceExcelTable(before, id, cleared);
      if (!after) {
        toast("선택한 범위를 잘라낼 수 없어요. 표 상태와 크기를 확인해 주세요.", { error: true });
        return;
      }
      const copied = onRangeCopy({
        clipboardData: event.clipboardData,
        table,
        range: selection2,
        cut,
        displayOptions: excelNumberDisplayOptions(documentMarkdown(), id)
      });
      if (copied !== true) {
        toast(copied.error === "source" ? "선택 범위를 복사할 수 없어요. 병합과 범위를 확인하세요." : "클립보드에 쓸 수 없어요.", { error: true });
        return;
      }
      if (before !== after) {
        remember({ before, after, position: location3(active), range: anchor !== active, start: location3(anchor) });
      }
    }
    block.addEventListener("copy", transferRange);
    block.addEventListener("cut", transferRange);
    block.addEventListener("paste", (event) => {
      const cell = event.target.closest("td[data-excel-row]");
      if (!cell) return;
      event.stopPropagation();
      event.preventDefault();
      if (field2 || !block.hasAttribute("data-excel-visible")) return;
      const viewState = getState();
      if (!viewState || viewState.noSelection) {
        toast("보이는 셀을 다시 선택한 뒤 붙여넣으세요.");
        return;
      }
      const payload2 = event.clipboardData?.getData(EXCEL_RANGE_TYPE);
      const html = !payload2 && event.clipboardData?.getData("text/html");
      const plan = html && planPaste({ html, keepSingleExcelCell: true });
      const excel = plan?.kind === "table" && plan.block.excel;
      const text = event.clipboardData?.getData("text/plain") ?? "";
      const table = readExcelTable(documentMarkdown(), id);
      if (!table) {
        toast("표가 바뀌었거나 같은 ID의 표가 있어 붙여넣지 못했어요.", { error: true });
        return;
      }
      const position = location3(cell);
      const paste = payload2 ? (options) => pasteCopiedExcelRange(table, ...position, payload2, options) : excel && ((options) => pasteExcelRange(table, ...position, plan.block, options));
      const result = paste ? paste() : pasteExcelTextRange(table, ...position, text);
      let notesBlock = plan?.block;
      if (excel && result.table) {
        const applied = applyObservedExcelFormulas(result.table, plan.block, { r0: cell.parentElement.rowIndex, c0: Number(cell.dataset.excelX) });
        result.table = applied.table;
        notesBlock = applied.notesBlock;
      }
      if (result.table && changesHiddenCells(table, result.table, viewState)) {
        toast("붙여넣기가 숨은 셀에 닿아 적용하지 않았어요. 필터나 붙일 범위를 확인하세요.", { error: true });
        return;
      }
      const before = block.dataset.src;
      const after = result.table && replaceExcelTable(before, id, result.table);
      if (!after) {
        const message = {
          bounds: "붙여넣을 범위가 표를 벗어나요.",
          merge: paste ? "붙여넣을 범위가 기존 병합 셀의 일부만 덮어요." : "붙여넣을 텍스트 범위가 기존 병합 셀과 겹쳐요.",
          source: "붙여넣을 범위의 크기와 각 행의 열 수를 확인해 주세요.",
          "single-cell": "일반 텍스트를 붙여넣으려면 F2로 셀을 여세요."
        }[result.error] ?? "범위 전체를 붙여넣을 수 없어요. 복사한 범위와 표 크기를 확인해 주세요.";
        toast(message, { error: result.error !== "single-cell" });
        return;
      }
      if (before === after) return;
      const values = paste ? paste({ valuesOnly: true }) : null;
      const valuesSource = values?.table && replaceExcelTable(before, id, values.table);
      const notes = excel ? excelClipboardNotes(notesBlock) : [];
      if (values?.error === "merge") notes.push("기존 병합에 값이 겹쳐 이 범위는 값만 붙일 수 없어요.");
      else if (paste && !valuesSource) notes.push("표 크기 한도로 이 범위는 값만 붙일 수 없어요.");
      const entry = { before, after, position, range: true };
      const pastedView = JSON.stringify(views.get(id));
      remember(entry);
      function isCurrent() {
        return block.isConnected && !field2 && undo.at(-1) === entry && block.dataset.src === entry.after && JSON.stringify(views.get(id)) === pastedView && readExcelTable(documentMarkdown(), id);
      }
      showPasteChip({
        message: excel ? `Excel ${plan.block.rows.length}행 × ${plan.block.cols}열 붙여넣기` : payload2 ? "복사한 Excel 범위를 붙여넣었어요." : "텍스트 범위를 표에 붙여넣었어요.",
        notes,
        canFormat: Boolean(valuesSource && valuesSource !== after) || void 0,
        plainLabel: "값만",
        format: true,
        onFormat: (format) => {
          if (!isCurrent()) {
            hidePasteChip();
            return false;
          }
          entry.after = format ? after : valuesSource;
          show(entry.after, entry, false);
        },
        onUndo: () => {
          if (isCurrent()) restore(undo, redo, true);
        }
      });
    });
    block.addEventListener("keydown", (event) => {
      const cell = event.target.closest("td[data-excel-row]");
      if (!cell || !block.hasAttribute("data-excel-visible")) return;
      event.stopPropagation();
      if (event.isComposing || event.keyCode === 229) return;
      const mod = event.ctrlKey || event.metaKey;
      if (event.altKey) {
        const command = event.shiftKey && !mod && !field2 && structureCommands.flat().find((item) => item.key === event.key);
        if (command) {
          event.preventDefault();
          editStructure(command);
        }
        return;
      }
      const key3 = event.key.toLowerCase();
      if (mod && !event.shiftKey && ["b", "i", "u"].includes(key3)) {
        event.preventDefault();
        const style = {
          b: ["font-weight", "bold", "normal"],
          i: ["font-style", "italic", "normal"],
          u: ["text-decoration-line", "underline", "none"]
        }[key3];
        execute("toggle", style);
        return;
      }
      const fill2 = mod && !event.shiftKey && (key3 === "d" || key3 === "r");
      if (mod && !fill2) return;
      const current = getState();
      if (!current) {
        event.preventDefault();
        toast("표 원문이 바뀌었어요. 현재 표를 다시 여세요.");
        return;
      }
      if (current?.noSelection && (fill2 || event.key === "Delete" || event.key === "F2" || event.key === "Enter" || event.key.length === 1)) {
        event.preventDefault();
        toast("편집 대상이 비워졌어요. 보이는 셀을 다시 선택하세요.");
        return;
      }
      if (event.key === "F2" || event.key === "Enter") {
        event.preventDefault();
        edit(cell);
      } else if (fill2 || event.key === "Delete" && !event.shiftKey) {
        event.preventDefault();
        if (!fill2 && current?.targets?.length) {
          commitTable(clearTargets(current));
          return;
        }
        if (!completeSelection(current)) {
          toast("숨은 셀을 포함한 비연속 범위에는 채우지 않았어요.");
          return;
        }
        const table = readExcelTable(documentMarkdown(), id);
        const result = table && (fill2 ? fillExcelRange(table, selection2, key3 === "d" ? "down" : "right") : { table: clearExcelRange(table, selection2) });
        if (!result?.table) {
          const message = result?.error === "merge" ? "병합 모양이 같은 행이나 열에만 채울 수 있어요." : "표가 바뀌었거나 같은 ID의 표가 있어 선택 범위를 수정하지 못했어요.";
          toast(message, { error: true });
          return;
        }
        if (result.table === table) return;
        const before = block.dataset.src;
        const after = replaceExcelTable(before, id, result.table);
        if (!after) {
          toast("범위 변경을 저장할 수 없어요. 표의 크기 한도를 확인해 주세요.", { error: true });
          return;
        }
        if (before === after) return;
        remember({ before, after, position: location3(cell), range: anchor !== cell, start: location3(anchor) });
      } else if (event.key === "Escape" && anchor !== cell) {
        event.preventDefault();
        select2(cell);
      } else if (!mod && event.key.length === 1 && !event.altKey) {
        event.preventDefault();
        edit(cell);
        if (richEditor) richEditor.replaceSelection(event.key);
        else if (field2) {
          field2.value = event.key;
          field2.setSelectionRange(field2.value.length, field2.value.length);
        }
      } else if (Object.hasOwn(directions, event.key)) {
        event.preventDefault();
        const [dx, dy] = directions[event.key];
        const bounds2 = cellBounds(cell);
        const x = dx > 0 ? current.sourceColumns.find((c) => c > bounds2.c1) : dx < 0 ? current.sourceColumns.findLast((c) => c < bounds2.c0) : bounds2.c0;
        const y = dy > 0 ? current.sourceRows.find((r) => r > bounds2.r1) : dy < 0 ? current.sourceRows.findLast((r) => r < bounds2.r0) : bounds2.r0;
        const table = grid();
        if (x === void 0 || y === void 0 || y >= table.rows.length) return;
        const target = gridCellAt(table, y, x);
        if (target) select2(target, true, event.shiftKey ? anchor : target);
      }
    });
  }

  // web/js/excel-number-view.js
  function refreshExcelNumberViews(root, markdown) {
    for (const block of root.querySelectorAll('[data-raw][data-k="code"]')) {
      const supported = isExcelNumberContextMetadata(markdown, { kind: "code", src: block.dataset.src });
      if (supported) {
        const payload2 = JSON.parse(block.dataset.src.split(/\r\n?|\n/).slice(1, -1).join("\n"));
        block.textContent = `날짜 체계 ${payload2.dateSystem} · 표별 명시 설정`;
        block.hidden = false;
        block.dataset.numberMetadata = "true";
      } else if (block.dataset.numberMetadata) {
        const pre = document.createElement("pre"), code = document.createElement("code");
        code.textContent = block.dataset.src;
        pre.append(code);
        block.replaceChildren(pre);
        block.hidden = false;
        delete block.dataset.numberMetadata;
      }
    }
    for (const block of root.querySelectorAll("[data-excel-id][data-raw]")) {
      if (block.querySelector("textarea.note-excel-field,.note-excel-rich-field")) continue;
      const table = readExcelTable(markdown, block.dataset.excelId);
      if (!table) continue;
      const context = readExcelNumberContext(markdown, table.id), signature = block.dataset.src + "\0" + JSON.stringify(context);
      if (block._numberViewSignature === signature) continue;
      const template = document.createElement("template");
      template.innerHTML = mdToHtml(block.dataset.src, void 0, false, markdown);
      const formatWarning = template.content.querySelector(".note-excel-grid")?.dataset.excelNumberWarning;
      for (const cell of block.querySelectorAll(":scope > table td[data-excel-row]")) {
        const next = template.content.querySelector(`[data-excel-row="${CSS.escape(cell.dataset.excelRow)}"][data-excel-column="${CSS.escape(cell.dataset.excelColumn)}"]`);
        if (next && next.innerHTML !== cell.innerHTML) cell.replaceChildren(...next.childNodes);
      }
      let notice = block.querySelector(":scope > .excel-number-notice");
      const dates = table.rows.some((row) => row.cells.some((cell) => excelFormatNeedsDateSystem(cell?.numberFormat)));
      const message = context.status === "unsupported" ? "날짜 체계 기록을 확인할 수 없어 날짜를 해석하지 않았어요. 일반 숫자 편집은 계속할 수 있어요." : dates && context.dateSystem === null ? "날짜 체계 미상 · 기존 표시 문자열만 보존하며 수식 날짜는 #DATE?로 표시해요. 숫자 표시 형식에서 1900/1904를 직접 선택하세요." : formatWarning ? `${formatWarning} 원래 값과 기존 표시 문자열을 보존했어요. 숫자 표시 형식을 확인하세요.` : "";
      if (message && !notice) {
        notice = document.createElement("div");
        notice.className = "excel-number-notice";
        notice.setAttribute("role", "status");
        notice.contentEditable = "false";
        block.append(notice);
      }
      if (notice) {
        notice.textContent = message;
        notice.hidden = !message;
      }
      block._numberViewSignature = signature;
    }
  }

  // web/js/note-table.js
  var plainCellSource = (text) => cellSource(escapeInline(text));
  var TABLE_KEY_HELP = [
    ["방향키 / Shift+방향키", "칸 이동 / 범위 선택 (Ctrl+방향키는 표 끝까지, 마우스 드래그·Shift+클릭도 가능)"],
    ["Ctrl+A / Shift+Space / Ctrl+Space", "표 전체 / 행 / 열 선택"],
    ["Enter / Shift+Enter / Tab / Shift+Tab", "아래 / 위 / 오른쪽 / 왼쪽 칸으로 (마지막 칸에서 Tab은 행 추가)"],
    ["F2 · 더블클릭 · 그냥 입력", "칸 편집 (입력하면 내용을 바꿔 써요) · Esc 취소 · Alt+Enter 줄바꿈"],
    ["Delete", "선택한 칸 지우기"],
    ["Ctrl+C / X / V", "범위 복사·잘라내기·붙여넣기 (엑셀과 서식 포함 교환, Ctrl+Shift+V는 텍스트만)"],
    ["Ctrl+D / Ctrl+R", "아래로 / 오른쪽으로 채우기 (한 칸이면 위 / 왼쪽 칸 값 복사)"],
    ["Alt+Shift+↑ / ↓", "현재 행의 위 / 아래에 행 삽입 (여러 칸을 선택했으면 그 수만큼)"],
    ["Alt+Shift+← / →", "현재 열의 왼쪽 / 오른쪽에 열 삽입"],
    ["Alt+Shift+Delete", "선택한 행 삭제"],
    ["Alt+Shift+Backspace", "선택한 열 삭제"],
    ["Alt+Shift+H", "머리글 행 켜기 / 끄기"],
    ["Esc", "칸 선택에서 표 전체 선택 (Delete·Backspace로 표 삭제, Enter로 다시 편집)"],
    ["Ctrl+Z / Ctrl+Y", "표 편집 되돌리기 / 다시 실행 (칸 편집 중에는 그 칸의 입력만)"]
  ];
  var SVG_NS = "http://www.w3.org/2000/svg";
  var ICONS = {
    rowAbove: "M2.5 8.5h11v5h-11z M8 1.5v4 M6 3.5h4",
    rowBelow: "M2.5 2.5h11v5h-11z M8 10.5v4 M6 12.5h4",
    rowDelete: "M2.5 5.5h11v5h-11z M6 8h4",
    colLeft: "M8.5 2.5h5v11h-5z M1.5 8h4 M3.5 6v4",
    colRight: "M2.5 2.5h5v11h-5z M10.5 8h4 M12.5 6v4",
    colDelete: "M5.5 2.5h5v11h-5z M6.8 8h2.4",
    header: "M2.5 2.5h11v11h-11z M2.5 6.5h11 M7 6.5v7",
    keys: "M2 4.5h12v7H2z M4.5 7h1 M7.5 7h1 M10.5 7h1 M5 9.5h6",
    remove: "M3 4.5h10 M6.5 4.5V3h3v1.5 M4.5 4.5l.6 8.5h5.8l.6-8.5 M7 7v4 M9 7v4"
  };
  var HISTORY_LIMIT = 100;
  var MIN_COL = 56;
  function element4(tag, className = "", text = "") {
    const node2 = document.createElement(tag);
    node2.className = className;
    if (text) node2.textContent = text;
    return node2;
  }
  function button3(label, activate) {
    const control = element4("button", "chip", label);
    control.type = "button";
    control.addEventListener("click", activate);
    return control;
  }
  function iconButton(id, label, activate) {
    const control = element4("button", "note-col-btn");
    control.type = "button";
    control.title = label;
    control.setAttribute("aria-label", label.split(" · ")[0]);
    const svg3 = document.createElementNS(SVG_NS, "svg");
    svg3.setAttribute("viewBox", "0 0 16 16");
    svg3.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", ICONS[id]);
    svg3.append(path);
    control.append(svg3);
    control.addEventListener("mousedown", (event) => event.preventDefault());
    control.addEventListener("click", activate);
    return control;
  }
  function mountTable(block, table, host2) {
    const changed = host2.changed;
    const tools = element4("div", "note-table-tools");
    tools.setAttribute("role", "toolbar");
    tools.setAttribute("aria-label", "표 도구");
    const status = element4("span", "note-table-status");
    status.setAttribute("role", "status");
    block.tabIndex = 0;
    block.setAttribute("role", "group");
    block.setAttribute("aria-label", "표 · Esc로 선택, Delete로 삭제");
    const grid = element4("table", "note-table-grid");
    grid.setAttribute("aria-label", "노트 표");
    const scroller = element4("div", "note-table-scroll");
    scroller.append(grid);
    let start = [0, 0];
    let end = start;
    let mode = "select";
    let editField = null;
    let editBase = null;
    let internal = false;
    let sort = null;
    let sortBase = null;
    let confirmStrip = null;
    let colWidths = null;
    let fields = [];
    let cells = [];
    let painted = [];
    let dragging = false;
    let textOnlyPaste = false;
    const undoStack = [];
    const redoStack = [];
    const tool = {};
    const position = (field2) => [Number(field2.dataset.row), Number(field2.dataset.column)];
    const fieldAt = ([row, column]) => fields[row]?.[column];
    const rect = () => normalizeRange(start, end);
    const sizeOf = () => ({ rows: table.rows.length, cols: table.width });
    const range = () => {
      const rc = rect();
      return { firstRow: rc.r0, lastRow: rc.r1, firstCol: rc.c0, lastCol: rc.c1, rows: rc.r1 - rc.r0 + 1, cols: rc.c1 - rc.c0 + 1 };
    };
    const announce = (message) => {
      status.textContent = message;
    };
    const selection2 = () => ({ start: [...start], end: [...end] });
    function paintTools() {
      if (!tool.rowAbove) return;
      const r = range();
      tool.rowAbove.disabled = r.firstRow === 0;
      tool.rowDelete.title = (r.rows > 1 ? "선택한 " + r.rows + "개 행 삭제" : "이 행 삭제") + " · Alt+Shift+Delete";
      tool.colDelete.title = (r.cols > 1 ? "선택한 " + r.cols + "개 열 삭제" : "이 열 삭제") + " · Alt+Shift+Backspace";
      const blank = tableHeaderBlank(table);
      tool.header.setAttribute("aria-pressed", String(!blank));
      tool.header.disabled = blank && table.rows.length < 2;
    }
    function paintSelection() {
      for (const cell of painted) {
        cell.removeAttribute("data-selected");
        cell.removeAttribute("data-edge");
      }
      painted = [];
      const rc = rect();
      const single = rc.r0 === rc.r1 && rc.c0 === rc.c1;
      for (let row = rc.r0; row <= rc.r1; row++) {
        for (let col = rc.c0; col <= rc.c1; col++) {
          const cell = cells[row]?.[col];
          if (!cell) continue;
          cell.setAttribute("data-selected", "");
          if (!single) {
            cell.dataset.edge = (row === rc.r0 ? "t" : "") + (row === rc.r1 ? "b" : "") + (col === rc.c0 ? "l" : "") + (col === rc.c1 ? "r" : "");
          }
          painted.push(cell);
        }
      }
      paintTools();
    }
    function setSelection(a, b = a) {
      start = a;
      end = b;
      paintSelection();
    }
    function focusCell(pos) {
      const field2 = fieldAt(pos);
      if (!field2) return;
      internal = true;
      field2.focus();
      field2.select();
      internal = false;
      field2.closest("td, th")?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
    function save() {
      block.dataset.src = writeNoteTable(table);
      changed();
    }
    function record(before, saved) {
      const after = writeNoteTable(table);
      if (after === before) return;
      undoStack.push({ before, after, saved, savedAfter: selection2() });
      if (undoStack.length > HISTORY_LIMIT) undoStack.shift();
      redoStack.length = 0;
    }
    function restoreTo(source, saved, message) {
      if (!block.isConnected) return false;
      closeConfirm();
      mode = "select";
      editField = null;
      table = parseNoteTable(source);
      sort = null;
      sortBase = null;
      start = saved.start;
      end = saved.end;
      render();
      focusCell(end);
      save();
      announce(message);
      return true;
    }
    function undoLocal() {
      commitEdit();
      const entry = undoStack.pop();
      if (!entry) return false;
      redoStack.push(entry);
      return restoreTo(entry.before, entry.saved, "되돌렸어요");
    }
    function redoLocal() {
      commitEdit();
      const entry = redoStack.pop();
      if (!entry) return false;
      undoStack.push(entry);
      return restoreTo(entry.after, entry.savedAfter, "다시 실행했어요");
    }
    block._tableHistory = {
      undo: undoLocal,
      redo: redoLocal,
      editing: () => mode === "edit",
      canUndo: () => undoStack.length > 0,
      canRedo: () => redoStack.length > 0
    };
    function mutate(message, change, focus = end, selectAfter = null) {
      commitEdit();
      const before = writeNoteTable(table);
      const saved = selection2();
      if (!change()) {
        announce("바뀐 내용이 없어요");
        return false;
      }
      sort = null;
      sortBase = null;
      if (selectAfter) setSelection(...selectAfter);
      else setSelection(start, end);
      render();
      focusCell(focus);
      save();
      record(before, saved);
      announce(message);
      return true;
    }
    function commit(message, before, saved, focus) {
      sort = null;
      sortBase = null;
      start = end = focus;
      render();
      focusCell(end);
      save();
      record(before, saved);
      announce(message);
      toast(message, { action: { label: "되돌리기", run: () => {
        if (!undoLocal()) throw new Error("되돌릴 내용이 없어요.");
      } } });
    }
    function insertRows(below) {
      commitEdit();
      const r = range();
      if (!below && r.firstRow === 0) return announce("머리글 위에는 행을 넣을 수 없어요. 머리글을 끄려면 Alt+Shift+H");
      const before = writeNoteTable(table);
      const saved = selection2();
      const first = insertTableRows(table, below ? r.lastRow + 1 : r.firstRow, r.rows);
      commit(r.rows + "개 행을 " + (below ? "아래" : "위") + "에 삽입했어요", before, saved, [first, saved.end[1]]);
    }
    function insertColumns(right) {
      commitEdit();
      const r = range();
      const before = writeNoteTable(table);
      const saved = selection2();
      const first = insertTableColumns(table, right ? r.lastCol + 1 : r.firstCol, r.cols);
      commit(r.cols + "개 열을 " + (right ? "오른쪽" : "왼쪽") + "에 삽입했어요", before, saved, [saved.end[0], first]);
    }
    function deleteRows() {
      commitEdit();
      const r = range();
      const before = writeNoteTable(table);
      const saved = selection2();
      const result = deleteTableRows(table, r.firstRow, r.lastRow);
      if (result.empty) return askRemoveTable("마지막 행이라 표 전체가 삭제돼요.", true);
      commit(r.rows + "개 행을 삭제했어요", before, saved, [Math.min(r.firstRow, table.rows.length - 1), saved.end[1]]);
    }
    function deleteColumns() {
      commitEdit();
      const r = range();
      const before = writeNoteTable(table);
      const saved = selection2();
      const result = deleteTableColumns(table, r.firstCol, r.lastCol);
      if (result.empty) return askRemoveTable("마지막 열이라 표 전체가 삭제돼요.", true);
      if (colWidths) colWidths.splice(r.firstCol, r.cols);
      commit(r.cols + "개 열을 삭제했어요", before, saved, [saved.end[0], Math.min(r.firstCol, table.width - 1)]);
    }
    function flipHeader() {
      commitEdit();
      const before = writeNoteTable(table);
      const saved = selection2();
      const result = toggleTableHeader(table);
      if (!result) return announce("본문 행이 없어서 머리글을 끌 수 없어요.");
      commit(result === "off" ? "머리글을 껐어요" : "머리글을 켰어요", before, saved, [0, saved.end[1]]);
    }
    function appendRow() {
      const before = writeNoteTable(table);
      const saved = selection2();
      const first = insertTableRows(table, table.rows.length, 1);
      commit("행을 추가했어요", before, saved, [first, 0]);
    }
    function closeConfirm(refocus = false) {
      if (!confirmStrip) return;
      confirmStrip.remove();
      confirmStrip = null;
      if (refocus) (fieldAt(end) || block).focus();
    }
    function removeTable() {
      closeConfirm();
      host2.removeBlock(block, "표를 삭제했어요");
    }
    function askRemoveTable(reason = "", always = false) {
      const filled = tableFilledCells(table);
      if (!always && filled <= TABLE_CONFIRM_CELLS) return removeTable();
      closeConfirm();
      const strip = element4("div", "note-table-confirm");
      strip.setAttribute("role", "alertdialog");
      strip.setAttribute("aria-label", "표 삭제 확인");
      const title = element4("span", "note-table-confirm-t", reason || "표 전체를 삭제할까요?");
      const detail = element4(
        "span",
        "note-table-confirm-d",
        (filled ? "내용이 있는 칸 " + filled + "개가 함께 사라져요. " : "") + "삭제 뒤에도 Ctrl+Z로 되돌릴 수 있어요."
      );
      const confirm = button3("표 삭제", removeTable);
      confirm.classList.add("danger");
      const cancel = button3("취소", () => closeConfirm(true));
      strip.append(title, detail, confirm, cancel);
      strip.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          closeConfirm(true);
        }
      });
      tools.after(strip);
      confirmStrip = strip;
      cancel.focus();
    }
    function sortBy(column, want) {
      commitEdit();
      const now = sort?.column === column ? sort.direction : 0;
      const direction = want === void 0 ? nextSortDirection(now) : now === want ? 0 : want;
      const before = writeNoteTable(table);
      const saved = selection2();
      if (!sort) sortBase = table.rows.slice(1);
      if (direction) {
        sortTableRows(table, column, direction, cellPlain);
        sort = { column, direction };
      } else {
        restoreRowOrder(table, sortBase);
        sort = null;
        sortBase = null;
      }
      setSelection([0, column]);
      render();
      grid.querySelector('[data-sort="' + column + '"]')?.focus();
      save();
      record(before, saved);
      announce(direction > 0 ? column + 1 + "열 오름차순" : direction < 0 ? column + 1 + "열 내림차순" : "정렬을 껐어요");
    }
    function refreshView(field2) {
      const box = field2.closest(".note-table-cellbox");
      const [row, column] = position(field2);
      const source = table.rows[row]?.cells[column] ?? "";
      const rich = isRichCell(source);
      if (rich) {
        box.dataset.rich = "1";
        box.querySelector(".note-table-view").innerHTML = cellHtml(source);
      } else {
        box.removeAttribute("data-rich");
        box.querySelector(".note-table-view").textContent = "";
      }
    }
    function beginEdit(field2, atEnd = false) {
      if (mode === "edit" && editField === field2) return;
      commitEdit();
      mode = "edit";
      editField = field2;
      editBase = { source: writeNoteTable(table), value: field2.value, saved: selection2() };
      field2.closest(".note-table-cellbox").dataset.editing = "1";
      if (atEnd) field2.setSelectionRange(field2.value.length, field2.value.length);
      announce("편집 중 · Enter 확정 · Esc 취소");
    }
    function endEdit() {
      const field2 = editField;
      mode = "select";
      editField = null;
      field2?.closest(".note-table-cellbox")?.removeAttribute("data-editing");
      if (field2?.isConnected) refreshView(field2);
      return field2;
    }
    function commitEdit() {
      if (mode !== "edit") return;
      const base = editBase;
      endEdit();
      announce("");
      if (base) record(base.source, base.saved);
    }
    function cancelEdit() {
      if (mode !== "edit") return;
      const field2 = editField;
      const [row, column] = position(field2);
      field2.value = editBase.value;
      setTableCell(table, row, column, field2.value);
      save();
      endEdit();
      field2.select();
      announce("편집을 취소했어요");
    }
    function copyPayload(data) {
      const rc = rect();
      data.setData("text/plain", rangeToTsv(table, rc));
      data.setData("text/html", rangeToHtml(table, rc));
      data.setData(PAYLOAD_TYPE, rangeToPayload(table, rc));
    }
    async function copyFromButton() {
      try {
        await navigator.clipboard.writeText(rangeToTsv(table, rect()));
        status.textContent = "선택 영역을 복사했습니다.";
      } catch {
        fieldAt(end)?.focus();
        status.textContent = "Ctrl+C로 복사하세요.";
      }
    }
    function clearSelection() {
      const rc = rect();
      const count = (rc.r1 - rc.r0 + 1) * (rc.c1 - rc.c0 + 1);
      mutate(count + "칸을 지웠어요", () => clearRange(table, rc));
    }
    function clipboardGrid(data, format) {
      const payload2 = parsePayload(data.getData(PAYLOAD_TYPE));
      if (payload2) {
        const grid2 = format ? payload2 : payload2.map((row) => row.map((source) => plainCellSource(cellPlain(source))));
        return { grid: grid2, notes: [], formatted: format };
      }
      const hit = clipboardToTable({ html: data.getData("text/html"), text: data.getData("text/plain") });
      if (hit) return { grid: blockSources(hit.block, format), notes: pasteNotes(hit.block), formatted: format && hit.block.hasFormat };
      return null;
    }
    function pasteGrid(grid2, notes) {
      const rc = rect();
      const rows = grid2.length;
      const cols = Math.max(...grid2.map((row) => row.length));
      const single = rows === 1 && cols === 1;
      const fill2 = single && !(rc.r0 === rc.r1 && rc.c0 === rc.c1);
      const target = fill2 ? [[rc.r0, rc.c0], [rc.r1, rc.c1]] : [[rc.r0, rc.c0], [rc.r0 + rows - 1, rc.c0 + cols - 1]];
      const ok2 = mutate(
        fill2 ? "선택한 칸을 같은 값으로 채웠어요" : rows + "×" + cols + " 칸을 붙여넣었어요",
        () => pasteIntoRange(table, rc, grid2),
        target[1],
        target
      );
      if (ok2 && notes.length) toast(notes.join(" · "));
    }
    block.addEventListener("copy", (event) => {
      const field2 = fieldFrom(event);
      if (!field2 || !event.clipboardData || mode === "edit") return;
      event.preventDefault();
      copyPayload(event.clipboardData);
    });
    block.addEventListener("cut", (event) => {
      const field2 = fieldFrom(event);
      if (!field2 || !event.clipboardData || mode === "edit") return;
      event.preventDefault();
      copyPayload(event.clipboardData);
      clearSelection();
    });
    block.addEventListener("paste", (event) => {
      const field2 = fieldFrom(event);
      if (!field2) return;
      event.stopPropagation();
      const data = event.clipboardData;
      if (!data) return;
      const format = !textOnlyPaste;
      textOnlyPaste = false;
      const result = clipboardGrid(data, format);
      if (result) {
        event.preventDefault();
        commitEdit();
        pasteGrid(result.grid, result.notes);
        return;
      }
      const text = data.getData("text/plain") || "";
      if (mode === "edit" && !/[\t\r\n]/.test(text)) return;
      if (!text) return;
      event.preventDefault();
      commitEdit();
      pasteGrid(parseClipboardTable(text).map((row) => row.map(plainCellSource)), []);
    });
    function makeRow(row, index) {
      const tr = element4("tr");
      fields[index] = [];
      cells[index] = [];
      if (!index && tableHeaderBlank(table)) tr.dataset.blank = "1";
      for (let column = 0; column < table.width; column++) {
        const cell = element4(index ? "td" : "th");
        const alignment = table.alignments[column] || "";
        if (alignment.endsWith(":")) cell.dataset.align = alignment.startsWith(":") ? "center" : "right";
        const input2 = element4("textarea", "note-table-cell");
        input2.rows = 1;
        input2.spellcheck = false;
        input2.dataset.row = String(index);
        input2.dataset.column = String(column);
        input2.value = cellText(row.cells[column]);
        input2.setAttribute("aria-label", index ? index + "행 " + (column + 1) + "열" : column + 1 + "열 제목");
        const box = element4("div", "note-table-cellbox");
        const view = element4("div", "note-table-view");
        view.setAttribute("aria-hidden", "true");
        box.append(input2, view);
        if (isRichCell(row.cells[column] ?? "")) {
          box.dataset.rich = "1";
          view.innerHTML = cellHtml(row.cells[column]);
        }
        fields[index][column] = input2;
        cells[index][column] = cell;
        if (index) {
          cell.append(box);
        } else {
          cell.scope = "col";
          const active = sort?.column === column;
          const label = active ? sort.direction > 0 ? "↑" : "↓" : "↕";
          const sortButton = button3(label, () => sortBy(column));
          sortButton.dataset.sort = String(column);
          sortButton.setAttribute("aria-label", column + 1 + "열 " + (!active ? "오름차순 정렬" : sort.direction > 0 ? "내림차순 정렬" : "정렬 끄기"));
          if (active) cell.setAttribute("aria-sort", sort.direction > 0 ? "ascending" : "descending");
          const header = element4("div", "note-table-header");
          header.append(box, sortButton);
          cell.append(header);
          const handle = element4("span", "note-table-resize");
          handle.dataset.column = String(column);
          handle.title = "끌어서 열 너비 조절 · 더블클릭으로 원래대로 (이 화면에서만 유지)";
          cell.append(handle);
        }
        tr.append(cell);
      }
      return tr;
    }
    function applyWidths() {
      const columns = grid.querySelectorAll("col");
      if (!colWidths) {
        grid.style.tableLayout = "";
        grid.style.width = "";
        return;
      }
      colWidths.length = table.width;
      columns.forEach((col, index) => {
        col.style.width = (colWidths[index] || MIN_COL * 2) + "px";
      });
      grid.style.tableLayout = "fixed";
      grid.style.width = colWidths.reduce((sum, w) => sum + (w || MIN_COL * 2), 0) + "px";
    }
    function render() {
      fields = [];
      cells = [];
      painted = [];
      const head = element4("thead");
      const body = element4("tbody");
      head.append(makeRow(table.rows[0], 0));
      table.rows.slice(1).forEach((row, index) => body.append(makeRow(row, index + 1)));
      const columns = element4("colgroup");
      for (let column = 0; column < table.width; column++) columns.append(element4("col"));
      grid.replaceChildren(columns, head, body);
      applyWidths();
      start = [Math.min(start[0], table.rows.length - 1), Math.min(start[1], table.width - 1)];
      end = [Math.min(end[0], table.rows.length - 1), Math.min(end[1], table.width - 1)];
      paintSelection();
    }
    grid.addEventListener("pointerdown", (event) => {
      const handle = event.target.closest(".note-table-resize");
      if (!handle) return;
      event.preventDefault();
      event.stopPropagation();
      const column = Number(handle.dataset.column);
      if (!colWidths) colWidths = [...grid.querySelectorAll("thead th")].map((th) => Math.round(th.getBoundingClientRect().width));
      const startX = event.clientX;
      const startWidth = colWidths[column];
      handle.setPointerCapture(event.pointerId);
      handle.dataset.active = "1";
      const move = (e) => {
        colWidths[column] = Math.max(MIN_COL, Math.round(startWidth + e.clientX - startX));
        applyWidths();
      };
      const up = () => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", up);
        handle.removeEventListener("pointercancel", up);
        handle.removeAttribute("data-active");
        announce("열 너비는 이 화면에서만 유지돼요");
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", up);
      handle.addEventListener("pointercancel", up);
    });
    grid.addEventListener("dblclick", (event) => {
      if (!event.target.closest(".note-table-resize")) return;
      colWidths = null;
      applyWidths();
    });
    const fieldFrom = (event) => event.target.closest?.("textarea.note-table-cell");
    const fieldUnder = (event) => {
      const cell = event.target.closest?.("td, th");
      return cell?.querySelector("textarea.note-table-cell") || null;
    };
    block.addEventListener("mousedown", (event) => {
      if (event.button !== 0) return;
      const field2 = fieldUnder(event);
      if (!field2 || event.target.closest("button, .note-table-resize")) return;
      if (mode === "edit" && field2 === editField) return;
      event.preventDefault();
      commitEdit();
      const pos = position(field2);
      setSelection(event.shiftKey ? start : pos, pos);
      focusCell(pos);
      dragging = true;
    });
    block.addEventListener("mousedown", (event) => {
      if (event.button !== 2) return;
      const field2 = fieldUnder(event);
      if (!field2) return;
      const [row, column] = position(field2);
      const rc = rect();
      if (row >= rc.r0 && row <= rc.r1 && column >= rc.c0 && column <= rc.c1 && mode !== "edit") event.preventDefault();
    }, true);
    block.addEventListener("mousemove", (event) => {
      if (!dragging) return;
      if (!(event.buttons & 1)) {
        dragging = false;
        return;
      }
      const field2 = fieldUnder(event);
      if (!field2) return;
      const pos = position(field2);
      if (pos[0] === end[0] && pos[1] === end[1]) return;
      setSelection(start, pos);
    });
    document.addEventListener("mouseup", () => {
      if (!dragging) return;
      dragging = false;
      focusCell(end);
    });
    block.addEventListener("dblclick", (event) => {
      const field2 = fieldUnder(event);
      if (!field2 || event.target.closest("button, .note-table-resize")) return;
      event.preventDefault();
      beginEdit(field2, true);
      field2.focus();
    });
    block.addEventListener("focusin", (event) => {
      const field2 = fieldFrom(event);
      if (!field2 || internal) return;
      if (mode === "edit" && field2 !== editField) commitEdit();
      if (mode === "edit") return;
      const pos = position(field2);
      if (!block.contains(event.relatedTarget)) announce("F2 또는 더블클릭으로 편집 · 방향키로 이동");
      if (pos[0] !== end[0] || pos[1] !== end[1] || start === end) setSelection(pos);
      field2.select();
    });
    block.addEventListener("focusout", (event) => {
      if (!block.contains(event.relatedTarget) && !inMenu(event.relatedTarget)) {
        commitEdit();
        dragging = false;
      }
    });
    block.addEventListener("focus", (event) => {
      if (event.target === block) announce("표를 선택했어요 · Delete로 삭제 · Enter로 편집");
    });
    block.addEventListener("blur", (event) => {
      if (event.target === block) announce("");
    });
    function editCell(event) {
      const field2 = fieldFrom(event);
      if (!field2) return;
      event.stopPropagation();
      if (event.isComposing) return;
      if (mode !== "edit") beginEdit(field2);
      const [row, column] = position(field2);
      if (setTableCell(table, row, column, field2.value)) {
        if (sort && column === sort.column && row > 0) {
          grid.querySelector("[aria-sort]")?.removeAttribute("aria-sort");
          const sortButton = grid.querySelector("[data-sort='" + sort.column + "']");
          sortButton.textContent = "↕";
          sortButton.setAttribute("aria-label", column + 1 + "열 오름차순 정렬");
          sort = null;
        }
        if (row === 0) paintTools();
        save();
      }
    }
    block.addEventListener("input", editCell);
    block.addEventListener("compositionend", editCell);
    const SHORTCUTS = {
      ArrowUp: () => insertRows(false),
      ArrowDown: () => insertRows(true),
      ArrowLeft: () => insertColumns(false),
      ArrowRight: () => insertColumns(true),
      Delete: deleteRows,
      Backspace: deleteColumns
    };
    function go(pos, extend = false) {
      if (extend) setSelection(start, pos);
      else setSelection(pos);
      focusCell(pos);
    }
    function selectKey(event) {
      const mod = event.ctrlKey || event.metaKey;
      const key3 = event.key;
      if (mod && !event.altKey) {
        const k = key3.toLowerCase();
        if (k === "a") {
          event.preventDefault();
          setSelection([0, 0], [table.rows.length - 1, table.width - 1]);
          return;
        }
        if (k === "d") {
          event.preventDefault();
          const rc = rect();
          mutate("아래로 채웠어요", () => fillDown(table, rc));
          return;
        }
        if (k === "r") {
          event.preventDefault();
          const rc = rect();
          mutate("오른쪽으로 채웠어요", () => fillRight(table, rc));
          return;
        }
        if (k === "v" && event.shiftKey) {
          textOnlyPaste = true;
          setTimeout(() => {
            textOnlyPaste = false;
          }, 600);
          return;
        }
        if (key3 === " ") {
          event.preventDefault();
          setSelection([0, end[1]], [table.rows.length - 1, end[1]]);
          return;
        }
        if (!key3.startsWith("Arrow") && key3 !== "Home" && key3 !== "End") return;
      }
      if (key3 === " " && event.shiftKey) {
        event.preventDefault();
        setSelection([end[0], 0], [end[0], table.width - 1]);
        return;
      }
      if (key3.startsWith("Arrow") || key3 === "Home" || key3 === "End") {
        event.preventDefault();
        go(moveCursor(end, key3, sizeOf(), mod), event.shiftKey);
      } else if (key3 === "Tab") {
        event.preventDefault();
        const target = tabTarget(end, sizeOf(), event.shiftKey);
        if (target.append) appendRow();
        else go(target.pos);
      } else if (key3 === "Enter") {
        event.preventDefault();
        go(moveCursor(end, event.shiftKey ? "ArrowUp" : "ArrowDown", sizeOf()));
      } else if (key3 === "F2") {
        event.preventDefault();
        beginEdit(fieldAt(end), true);
      } else if (key3 === "Delete" || key3 === "Backspace") {
        event.preventDefault();
        clearSelection();
      } else if (key3 === "Escape") {
        event.preventDefault();
        block.focus();
      } else if (key3.length === 1 && !mod && !event.altKey) {
        beginEdit(fieldAt(end));
      }
    }
    function editKey(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        cancelEdit();
      } else if (event.key === "Enter" && event.altKey) {
        event.preventDefault();
        editField.setRangeText("\n", editField.selectionStart, editField.selectionEnd, "end");
        editField.dispatchEvent(new Event("input", { bubbles: true }));
      } else if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        commitEdit();
        go(moveCursor(end, "ArrowDown", sizeOf()));
      } else if (event.key === "Tab") {
        event.preventDefault();
        const target = tabTarget(end, sizeOf(), event.shiftKey);
        commitEdit();
        if (target.append) appendRow();
        else go(target.pos);
      }
    }
    block.addEventListener("keydown", (event) => {
      const field2 = fieldFrom(event);
      if (event.target === block) {
        if (event.isComposing || event.keyCode === 229 || event.altKey || event.ctrlKey || event.metaKey) return;
        if (event.key === "Delete" || event.key === "Backspace") {
          event.preventDefault();
          event.stopPropagation();
          askRemoveTable();
        } else if (event.key === "Enter") {
          event.preventDefault();
          event.stopPropagation();
          (fieldAt(end) || fieldAt([0, 0]))?.focus();
        } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
          event.preventDefault();
          event.stopPropagation();
          host2.leave(block, event.key === "ArrowUp" ? -1 : 1);
        }
        return;
      }
      if (!field2 && !event.target.closest("button")) return;
      event.stopPropagation();
      if (!field2) return;
      if (event.isComposing || event.keyCode === 229) {
        if (mode === "select") beginEdit(field2);
        return;
      }
      if (event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey) {
        const run = event.code === "KeyH" ? flipHeader : SHORTCUTS[event.key];
        if (run) {
          event.preventDefault();
          run();
        }
        return;
      }
      if (mode === "edit") editKey(event);
      else selectKey(event);
    });
    const group = (...controls) => {
      const node2 = element4("span", "note-table-group");
      node2.setAttribute("role", "group");
      node2.append(...controls);
      return node2;
    };
    tool.rowAbove = iconButton("rowAbove", "위에 행 삽입 · Alt+Shift+↑", () => insertRows(false));
    tool.rowBelow = iconButton("rowBelow", "아래에 행 삽입 · Alt+Shift+↓", () => insertRows(true));
    tool.rowDelete = iconButton("rowDelete", "이 행 삭제 · Alt+Shift+Delete", deleteRows);
    tool.colLeft = iconButton("colLeft", "왼쪽에 열 삽입 · Alt+Shift+←", () => insertColumns(false));
    tool.colRight = iconButton("colRight", "오른쪽에 열 삽입 · Alt+Shift+→", () => insertColumns(true));
    tool.colDelete = iconButton("colDelete", "이 열 삭제 · Alt+Shift+Backspace", deleteColumns);
    tool.header = iconButton("header", "머리글 행 켜기·끄기 · Alt+Shift+H", flipHeader);
    tool.remove = iconButton("remove", "표 삭제 · 표를 선택하고 Delete", () => askRemoveTable());
    tool.keys = iconButton("keys", "표 단축키 보기", () => {
      const open = help.hidden;
      help.hidden = !open;
      tool.keys.setAttribute("aria-expanded", String(open));
    });
    tool.keys.setAttribute("aria-expanded", "false");
    tool.rowDelete.classList.add("danger");
    tool.colDelete.classList.add("danger");
    tool.remove.classList.add("danger");
    const help = element4("dl", "note-layout-help note-table-help");
    help.hidden = true;
    for (const [keys, text] of TABLE_KEY_HELP) {
      const dt = element4("dt");
      dt.append(element4("kbd", "", keys));
      help.append(dt, element4("dd", "", text));
    }
    const spacer = element4("span", "note-table-spacer");
    tools.append(
      group(tool.rowAbove, tool.rowBelow, tool.rowDelete),
      group(tool.colLeft, tool.colRight, tool.colDelete),
      group(tool.header),
      button3("선택 복사", copyFromButton),
      spacer,
      status,
      group(tool.keys, tool.remove)
    );
    const clipRun = (command) => () => {
      fieldAt(end)?.focus();
      document.execCommand(command);
    };
    function menuGroups(ctx) {
      const cell = ctx.target.closest?.("td, th");
      const field2 = cell?.querySelector("textarea.note-table-cell");
      if (field2) {
        const pos = position(field2);
        const rc = rect();
        const inside = pos[0] >= rc.r0 && pos[0] <= rc.r1 && pos[1] >= rc.c0 && pos[1] <= rc.c1;
        if (!(mode === "edit" && field2 === editField)) {
          commitEdit();
          if (!inside) setSelection(pos);
          focusCell(inside ? end : pos);
        }
      }
      const r = range();
      const many = r.rows * r.cols > 1;
      const editing = mode === "edit";
      const head = r.firstRow === 0;
      const blank = tableHeaderBlank(table);
      const column = r.firstCol;
      const sortNow = sort?.column === column ? sort.direction : 0;
      const keys = (k) => "Alt+Shift+" + k;
      return [
        field2 ? [
          { label: "잘라내기", icon: "cut", keys: "Ctrl+X", run: clipRun("cut") },
          { label: many ? "선택한 칸 복사" : "복사", icon: "copy", keys: "Ctrl+C", run: clipRun("copy") },
          { label: "붙여넣기", icon: "paste", keys: "Ctrl+V", run: () => pasteClipboard(false) },
          { label: "텍스트로 붙여넣기", icon: "paste-plain", keys: "Ctrl+Shift+V", run: () => pasteClipboard(true) },
          { label: many ? `${r.rows * r.cols}칸 지우기` : "칸 지우기", icon: "x", keys: "Delete", disabled: editing && "편집 중에는 글자로 지워요", run: clearSelection }
        ] : null,
        field2 ? [
          { label: "위에 행 삽입", icon: "row-above", keys: keys("↑"), disabled: head && "머리글 위에는 못 넣어요", run: () => insertRows(false) },
          { label: "아래에 행 삽입", icon: "row-below", keys: keys("↓"), run: () => insertRows(true) },
          { label: r.rows > 1 ? `선택한 ${r.rows}개 행 삭제` : "행 삭제", icon: "trash", danger: true, keys: keys("Delete"), run: deleteRows }
        ] : null,
        field2 ? [
          { label: "왼쪽에 열 삽입", icon: "col-left", keys: keys("←"), run: () => insertColumns(false) },
          { label: "오른쪽에 열 삽입", icon: "col-right", keys: keys("→"), run: () => insertColumns(true) },
          { label: r.cols > 1 ? `선택한 ${r.cols}개 열 삭제` : "열 삭제", icon: "trash", danger: true, keys: keys("Backspace"), run: deleteColumns }
        ] : null,
        [
          { label: "머리글 행", checked: !blank, keys: keys("H"), disabled: blank && table.rows.length < 2 && "본문 행이 없어요", run: flipHeader },
          field2 ? {
            label: `${column + 1}열 정렬`,
            icon: "sort-asc",
            items: [
              { label: "오름차순", icon: "sort-asc", radio: true, checked: sortNow === 1, run: () => sortBy(column, 1) },
              { label: "내림차순", icon: "sort-desc", radio: true, checked: sortNow === -1, run: () => sortBy(column, -1) },
              { label: "정렬 끄기 · 원래 순서", disabled: !sortNow && "정렬 중이 아니에요", run: () => sortBy(column, sortNow) }
            ]
          } : null
        ],
        [{ label: "표 삭제", icon: "trash", danger: true, run: () => askRemoveTable() }]
      ].filter(Boolean);
    }
    registerContext(block, menuGroups);
    block.classList.add("note-table");
    block.removeAttribute("title");
    block.replaceChildren(tools, help, scroller);
    render();
  }
  function bindNoteTables(editor, changed, excel) {
    let chartView;
    let numberMetadataSignature;
    const numberMetadata = () => [...editor.querySelectorAll(':scope > [data-raw][data-k="code"]')].map((node2) => node2.dataset.src).filter((src) => /^(?:`{3,}|~{3,})mi-excel-number-context\b/.test(src)).join("\0");
    let disposed = false;
    const chartContext = {
      getState: () => ({ markdown: excel.documentMarkdown() }),
      commit: (next, options) => !!excel.commitDocument?.(next, options),
      focus: () => editor.focus()
    };
    function refreshViews() {
      if (disposed || !editor.isConnected || typeof excel?.documentMarkdown !== "function" || typeof excel.documentMarkdown() !== "string") return;
      if (excel.ribbonHost) {
        for (const ribbon of [...excel.ribbonHost.children]) if (!editor.contains(ribbon._excelOwner)) ribbon.remove();
        if (![...excel.ribbonHost.children].some((ribbon) => !ribbon.hidden) && excel.ribbonHost.firstElementChild) excel.ribbonHost.firstElementChild.hidden = false;
      }
      refreshExcelNumberViews(editor, excel.documentMarkdown());
      numberMetadataSignature = numberMetadata();
      if (!chartView) chartView = mountNoteExcelCharts(editor, chartContext);
      else chartView.refresh();
      refreshExcelConditional(editor, excel.documentMarkdown(), (table) => conditionalFormulaAccess(
        table,
        excelNumberDisplayOptions(excel.documentMarkdown(), table.id)
      ));
      for (const block of editor.querySelectorAll("[data-excel-id]")) block._excelRibbonUpdate?.();
    }
    queueMicrotask(refreshViews);
    const mounted = /* @__PURE__ */ new WeakSet();
    const undoStack = [];
    const redoStack = [];
    const excelLayout = new ResizeObserver((entries) => {
      for (const { target, contentRect } of entries) {
        if (contentRect.width > 0 && target.hasAttribute("data-excel-fixed")) fitExcelText(target);
      }
    });
    function refresh() {
      if (disposed) return;
      for (const block of editor.querySelectorAll(":scope > [data-raw][data-k='table']")) {
        if (mounted.has(block)) continue;
        const table = parseNoteTable(block.dataset.src);
        if (table) {
          mountTable(block, table, host2);
          mounted.add(block);
        }
      }
      excelLayout.disconnect();
      for (const block of editor.querySelectorAll(":scope > [data-excel-id][data-raw]")) {
        const grid = block.querySelector(":scope > .note-excel-grid");
        if (!grid) continue;
        excelLayout.observe(grid);
        if (!mounted.has(block)) {
          mountNoteExcel(block, { ...excel, changed: () => {
            changed();
            refreshViews();
          } });
          mounted.add(block);
        }
      }
      refreshViews();
    }
    function remember(run, replay, matchesHistory) {
      const entry = { run, replay, matchesHistory, stale: false };
      redoStack.length = 0;
      undoStack.push(entry);
      if (undoStack.length > 20) undoStack.shift();
      return entry;
    }
    function undo(entry = undoStack.at(-1)) {
      if (!entry || entry !== undoStack.at(-1)) return false;
      if (entry.stale || !editor.isConnected) return false;
      undoStack.pop();
      if (entry.run() === false) return false;
      if (entry.replay) redoStack.push(entry);
      else redoStack.length = 0;
      return true;
    }
    editor.addEventListener("input", (event) => {
      if (event.target.closest?.("[data-k='table'], [data-excel-visible]")) return;
      undoStack.forEach((entry) => {
        entry.stale = true;
      });
      if (event.inputType === "historyUndo" || event.inputType === "historyRedo") {
        const undo2 = undoStack.at(-1);
        const redo = redoStack.at(-1);
        if (undo2?.matchesHistory) undo2.stale = !undo2.matchesHistory(true);
        if (redo) redo.stale = !redo.matchesHistory?.(false);
      } else redoStack.length = 0;
      const restored = [...editor.querySelectorAll(':scope > [data-excel-id][data-raw],:scope > [data-raw][data-k="table"]')].some((block) => !mounted.has(block));
      const removed = [...excel?.ribbonHost?.children ?? []].some((ribbon) => ribbon._excelOwner && !editor.contains(ribbon._excelOwner));
      if (restored || removed || numberMetadataSignature !== numberMetadata()) queueMicrotask(refresh);
    }, true);
    editor.addEventListener("keydown", (event) => {
      if (event.isComposing || event.keyCode === 229) return;
      const mod = event.ctrlKey || event.metaKey;
      if (!mod && !event.altKey && ["Delete", "Backspace"].includes(event.key)) {
        const selection2 = editor.ownerDocument.getSelection();
        const range = selection2?.rangeCount === 1 && selection2.getRangeAt(0);
        if (range && range.startContainer === editor && range.endContainer === editor && range.endOffset === range.startOffset + 1) {
          const block = editor.childNodes[range.startOffset];
          if (block?.dataset && typeof excel?.commitDocument === "function") {
            const expected = excel.documentMarkdown();
            let next = block.dataset.excelId ? removeExcelNumberTable(expected, block.dataset.excelId) : null;
            if (block.dataset.numberMetadata && isExcelNumberContextMetadata(expected, { kind: "code", src: block.dataset.src })) {
              const { tableId } = JSON.parse(block.dataset.src.split(/\r\n?|\n/).slice(1, -1).join("\n"));
              next = replaceExcelNumberContext(expected, tableId, null);
            }
            if (next !== null) {
              event.preventDefault();
              event.stopPropagation();
              excel.commitDocument(next, { expected, label: "표 삭제" });
              return;
            }
          }
        }
      }
      if (!mod || event.altKey) return;
      const k = event.key.toLowerCase();
      const undoKey = (k === "z" || event.code === "KeyZ") && !event.shiftKey;
      const redoKey = k === "y" || event.code === "KeyY" || (k === "z" || event.code === "KeyZ") && event.shiftKey;
      if (!undoKey && !redoKey) return;
      const history = event.target.closest?.("[data-k='table'], [data-excel-visible]")?._tableHistory;
      if (history) {
        if (history.editing()) return;
        if (undoKey ? history.canUndo() : history.canRedo()) {
          event.preventDefault();
          event.stopPropagation();
          (undoKey ? history.undo : history.redo)();
          return;
        }
      }
      if (redoKey) {
        const entry2 = redoStack.at(-1);
        if (entry2 && !entry2.stale && editor.isConnected) {
          redoStack.pop();
          event.preventDefault();
          event.stopPropagation();
          if (entry2.replay()) undoStack.push(entry2);
          else toast("본문이 바뀌어서 다시 실행할 수 없어요.", { error: true });
        }
        return;
      }
      const entry = undoStack.at(-1);
      if (!entry || entry.stale) return;
      event.preventDefault();
      event.stopPropagation();
      undo(entry);
    }, true);
    function makeBlock(source) {
      const block = element4("div", "raw");
      block.contentEditable = "false";
      block.dataset.raw = "1";
      block.dataset.k = "table";
      block.dataset.src = source;
      return block;
    }
    function placeCaret(target, atStart) {
      editor.focus();
      const range = document.createRange();
      range.selectNodeContents(target);
      range.collapse(atStart);
      const selection2 = getSelection();
      selection2.removeAllRanges();
      selection2.addRange(range);
    }
    const editable = (node2) => node2 && !node2.matches("[data-raw]");
    const emptyLine = (node2) => editable(node2) && !node2.textContent.trim() && !node2.querySelector("img, ul, ol");
    function leave(block, direction) {
      const target = direction < 0 ? block.previousElementSibling : block.nextElementSibling;
      if (editable(target)) return placeCaret(target, direction > 0);
      const paragraph = Object.assign(element4("div"), { innerHTML: "<br>" });
      if (direction < 0) block.before(paragraph);
      else block.after(paragraph);
      placeCaret(paragraph, true);
      changed();
      return paragraph;
    }
    function removeBlock(block, message) {
      const source = block.dataset.src;
      const index = [...editor.children].indexOf(block);
      if (index < 0) return;
      const next = block.nextElementSibling;
      const previous = block.previousElementSibling;
      block.remove();
      if (!editor.children.length) editor.append(Object.assign(element4("div"), { innerHTML: "<br>" }));
      if (editable(next)) placeCaret(next, true);
      else if (editable(previous)) placeCaret(previous, false);
      else {
        const paragraph = Object.assign(element4("div"), { innerHTML: "<br>" });
        (next || previous || editor.lastElementChild).before(paragraph);
        placeCaret(paragraph, true);
      }
      changed();
      const entry = remember(() => {
        if (!editor.isConnected) return false;
        const restored = makeBlock(source);
        editor.insertBefore(restored, editor.children[index] || null);
        refresh();
        restored.focus();
        changed();
        return true;
      });
      toast(message, { action: { label: "되돌리기", run: () => {
        if (!undo(entry)) throw new Error("그 뒤에 편집해서 되돌릴 수 없어요.");
      } } });
    }
    const host2 = { changed, removeBlock, leave };
    function caretTop() {
      const anchor = getSelection()?.anchorNode;
      let top = anchor?.nodeType === Node.ELEMENT_NODE ? anchor : anchor?.parentElement;
      while (top && top !== editor && top.parentElement !== editor) top = top.parentElement;
      return top && top !== editor && editor.contains(top) ? top : null;
    }
    function place(block, replace) {
      const top = caretTop();
      if (top && replace && emptyLine(top)) top.replaceWith(block);
      else if (top) top.after(block);
      else editor.append(block);
      if (block === editor.lastElementChild) {
        const paragraph = element4("div");
        paragraph.append(document.createElement("br"));
        block.after(paragraph);
        return paragraph;
      }
      return null;
    }
    function insert() {
      const block = makeBlock(["| 열 1 | 열 2 |", "| --- | --- |", "|  |  |"].join(editor.dataset.eol || "\n"));
      place(block, false);
      refresh();
      block.querySelector("textarea")?.focus();
      changed();
    }
    function clipboardTable(tableBlock) {
      const eol = editor.dataset.eol || "\n";
      const note = editor.closest(".note-column-stack") || editor;
      let excelSource = null;
      let notesBlock = tableBlock;
      if (tableBlock.excel) {
        const reservedIds = new Set([...note.querySelectorAll("[data-raw][data-excel-id]")].map((block) => block.dataset.excelId));
        let id;
        do {
          id = crypto.randomUUID();
        } while (reservedIds.has(id));
        let table = excelTableFromPaste(tableBlock, {
          id,
          rowIds: tableBlock.rows.map((_, index) => `r${index + 1}`),
          columnIds: Array.from({ length: tableBlock.cols }, (_, index) => `c${index + 1}`)
        });
        if (table) {
          const applied = applyObservedExcelFormulas(table, tableBlock);
          table = applied.table;
          notesBlock = applied.notesBlock;
        }
        excelSource = serializeExcelTable(table, eol);
      }
      return { excelSource, notesBlock, sourceFor: (format) => format && excelSource || tableBlockToSource(tableBlock, { format, eol }) };
    }
    function pasteBlock(tableBlock, via) {
      const top = caretTop();
      const replaced = top && emptyLine(top) ? top : null;
      const note = editor.closest(".note-column-stack") || editor;
      const { excelSource, notesBlock, sourceFor } = clipboardTable(tableBlock);
      const blockFor = (format) => {
        if (format && excelSource) {
          const template = document.createElement("template");
          template.innerHTML = mdToHtml(excelSource);
          const block = template.content.firstElementChild;
          ["data-gap", "data-i", "data-end"].forEach((name) => block.removeAttribute(name));
          return block;
        }
        return makeBlock(sourceFor(format));
      };
      let current = blockFor(true);
      let pastedSource = current.dataset.src;
      let trailing = place(current, true);
      const finish = (focus) => {
        refreshExcelTableViews(note);
        refresh();
        changed();
        if (!focus) return;
        const cell = current.querySelector("textarea");
        if (cell) cell.focus();
        else if (editable(current.nextElementSibling)) placeCaret(current.nextElementSibling, true);
        else trailing = leave(current, 1);
      };
      finish(true);
      const currentIsUnchanged = () => editor.isConnected && current.parentElement === editor && current.dataset.src === pastedSource;
      const entry = remember(() => {
        if (!currentIsUnchanged()) return false;
        if (replaced) current.replaceWith(replaced);
        else current.remove();
        if (trailing && emptyLine(trailing) && (replaced || editor.childElementCount > 1)) trailing.remove();
        if (replaced) placeCaret(replaced, true);
        refreshExcelTableViews(note);
        changed();
        return true;
      });
      const restyle = (value) => {
        if (entry.stale || !currentIsUnchanged()) {
          hidePasteChip();
          toast("붙여넣은 뒤 편집해서 방식을 바꿀 수 없어요.", { error: true });
          return;
        }
        const next = blockFor(value);
        current.replaceWith(next);
        current = next;
        pastedSource = next.dataset.src;
        finish(!excelSource);
      };
      const size = tableBlock.rows.length + "행 × " + tableBlock.cols + "열";
      const notes = pasteNotes(notesBlock, { preserveMerges: Boolean(excelSource) });
      if (tableBlock.excel && !excelSource) notes.push("Excel 서식 전체를 저장할 수 없어 일반 표로 붙였어요.");
      showPasteChip({
        message: (excelSource ? "Excel 표로 붙여넣었어요 · " : via === "html" ? "표로 붙여넣었어요 · " : "탭 구분 텍스트를 표로 붙여넣었어요 · ") + size,
        notes,
        canFormat: Boolean(excelSource) || tableBlock.hasFormat,
        format: true,
        onFormat: restyle,
        onUndo: () => {
          if (!undo(entry)) toast("붙여넣은 뒤 편집해서 되돌릴 수 없어요.", { error: true });
        }
      });
    }
    editor.addEventListener("focusin", (event) => {
      if (!event.target.closest?.("[data-k='table']")) hidePasteChip();
    });
    function clearHistory() {
      undoStack.length = 0;
      redoStack.length = 0;
    }
    function forget(entry) {
      for (const stack of [undoStack, redoStack]) {
        const index = stack.indexOf(entry);
        if (index >= 0) stack.splice(index, 1);
      }
    }
    return {
      refresh,
      refreshViews,
      insert,
      pasteBlock,
      clipboardTable,
      remember,
      undo,
      forget,
      clearHistory,
      destroy: () => {
        disposed = true;
        chartView?.destroy();
        excelLayout.disconnect();
        for (const block of editor.querySelectorAll("[data-excel-id]")) block._excelQueryCleanup?.();
      }
    };
  }

  // web/js/note-paste.js
  var IMAGE_EXT = { "image/png": ".png", "image/jpeg": ".jpg", "image/gif": ".gif", "image/webp": ".webp", "image/bmp": ".bmp" };
  var SOURCE_ATTRS = ["data-gap", "data-i", "data-pre", "data-end", "data-sig"];
  function isPhotoPosition(node2) {
    const element6 = node2?.nodeType === Node.ELEMENT_NODE ? node2 : node2?.parentElement;
    return Boolean(element6 && !element6.closest('a, code, pre, [contenteditable="false"]'));
  }
  async function storeImages(images, { upload, fileUrl, origin = globalThis.location?.origin, onProgress, read = fetch }) {
    const refs = /* @__PURE__ */ new Map();
    const failed = { file: 0, web: 0, other: 0, unsupported: 0, big: 0, error: 0 };
    let done = 0;
    for (const image of images) {
      const kind = classifyImageSrc(image.src, origin);
      try {
        let file = null;
        if (kind === "data") {
          const data = decodeDataUri(image.src);
          if (!data) {
            failed.unsupported++;
            continue;
          }
          if (data.bytes.length > DOC_LIMITS.imageBytes) {
            failed.big++;
            continue;
          }
          file = new File([data.bytes], "image" + data.ext, { type: data.type });
        } else if (kind === "blob") {
          const url = new URL(image.src, origin);
          const res = await read(url, { mode: "same-origin", redirect: "error" });
          if (!res.ok) throw new Error("read failed");
          const name = url.searchParams.get("name");
          if (kind === "app" && name && !/[)\s\/\\]/.test(name) && fileUrl) {
            const rel = "files/" + name;
            if (new URL(fileUrl(rel), origin).href === url.href) {
              await res.body?.cancel();
              refs.set(image.src, rel);
              continue;
            }
          }
          const blob = await res.blob();
          const type = (blob.type || "").toLowerCase().replace("image/jpg", "image/jpeg");
          if (!IMAGE_EXT[type]) {
            failed.unsupported++;
            continue;
          }
          if (blob.size > DOC_LIMITS.imageBytes) {
            failed.big++;
            continue;
          }
          file = new File([blob], "image" + IMAGE_EXT[type], { type });
        } else {
          failed[kind === "file" ? "file" : kind === "web" ? "web" : "other"]++;
          continue;
        }
        onProgress?.(++done, images.length);
        refs.set(image.src, await upload(file, file.name));
      } catch {
        failed.error++;
      }
    }
    return { refs, failed };
  }
  function createNotePaste(ctx) {
    const { ed, fileUrl, upload, noteTables, setStatus, schedule, applyFolds } = ctx;
    const eol = () => ed.dataset.eol || "\n";
    let editVersion = 0;
    const edited = () => {
      editVersion++;
    };
    const onInput = (e) => {
      if (e.target.closest?.(".note-editor")) edited();
    };
    document.addEventListener("input", onInput, true);
    function bookmark() {
      const sel = getSelection();
      if (!sel.rangeCount || !ed.contains(sel.getRangeAt(0).commonAncestorContainer)) return null;
      const { startContainer, startOffset, endContainer, endOffset } = sel.getRangeAt(0);
      const element6 = startContainer.nodeType === Node.ELEMENT_NODE ? startContainer : startContainer.parentElement;
      if (element6.closest('[contenteditable="false"]')) return null;
      const version = editVersion;
      return {
        restore() {
          if (!valid2()) return moved();
          const range = document.createRange();
          range.setStart(startContainer, startOffset);
          range.setEnd(endContainer, endOffset);
          ed.focus({ preventScroll: true });
          sel.removeAllRanges();
          sel.addRange(range);
          return true;
        },
        current() {
          const r = sel.rangeCount && sel.getRangeAt(0);
          if (valid2() && ed.contains(document.activeElement) && r && r.startContainer === startContainer && r.startOffset === startOffset && r.endContainer === endContainer && r.endOffset === endOffset) return true;
          return moved();
        }
      };
      function valid2() {
        return ed.isConnected && version === editVersion && ed.contains(startContainer) && ed.contains(endContainer);
      }
      function moved() {
        if (ed.isConnected) setStatus("이미지 삽입 위치가 바뀌었어요. 다시 붙여넣어 주세요.", true);
        return false;
      }
    }
    function caretTop() {
      const anchor = getSelection()?.anchorNode;
      if (!anchor || !ed.contains(anchor)) return null;
      let top = anchor.nodeType === Node.ELEMENT_NODE ? anchor : anchor.parentElement;
      while (top && top !== ed && top.parentElement !== ed) top = top.parentElement;
      return top && top !== ed ? top : null;
    }
    const emptyLine = (node2) => node2.matches("div:not([data-raw]),p") && !node2.textContent.trim() && !node2.querySelector("img,table,ul,ol");
    function nodesFor(md) {
      const template = document.createElement("template");
      template.innerHTML = mdToHtml(md, fileUrl);
      return [...template.content.children].map((node2) => {
        SOURCE_ATTRS.forEach((name) => node2.removeAttribute(name));
        if (!node2.hasAttribute("data-raw")) node2.removeAttribute("data-src");
        return node2;
      });
    }
    function placeCaret(target) {
      const range = document.createRange();
      range.selectNodeContents(target);
      range.collapse(true);
      const selection2 = getSelection();
      selection2.removeAllRanges();
      selection2.addRange(range);
    }
    function insertBlocks(nodes) {
      const top = caretTop();
      let replaced = null;
      if (top && emptyLine(top)) {
        replaced = top;
        top.replaceWith(...nodes);
      } else if (top) top.after(...nodes);
      else ed.append(...nodes);
      let trailing = null;
      const last = nodes[nodes.length - 1];
      if (!last.nextElementSibling) {
        trailing = document.createElement("div");
        trailing.append(document.createElement("br"));
        last.after(trailing);
      }
      return { replaced, trailing };
    }
    function finish(nodes, trailing) {
      noteTables.refresh();
      applyFolds();
      ed.focus({ preventScroll: true });
      placeCaret(trailing || nodes[nodes.length - 1].nextElementSibling || nodes[nodes.length - 1]);
      (trailing || nodes[nodes.length - 1]).scrollIntoView?.({ block: "nearest" });
      schedule();
    }
    function nativePhotoPaste(block, refs, notes, markup) {
      const insert = (format) => document.execCommand("insertHTML", false, markup(format));
      if (!insert(true)) {
        setStatus("이미지를 이 위치에 붙일 수 없어요.", true);
        return;
      }
      let version = editVersion;
      let saved = htmlToMd(ed);
      const undo = () => {
        if (ed.isConnected && version === editVersion && htmlToMd(ed) === saved) {
          ed.focus({ preventScroll: true });
          if (document.execCommand("undo")) return true;
        }
        toast("내용이 바뀌어서 되돌릴 수 없어요.", { error: true });
        return false;
      };
      showPasteChip({
        message: "그림이 있는 내용을 붙여넣었어요",
        notes: [describeDoc(block, refs.size), ...notes],
        canFormat: block.hasFormat,
        format: true,
        onUndo: undo,
        onFormat(value) {
          if (!undo()) return false;
          if (!insert(value)) {
            document.execCommand("redo");
            return false;
          }
          version = editVersion;
          saved = htmlToMd(ed);
          return true;
        }
      });
    }
    async function pasteFiles(files, guard) {
      const destination = bookmark();
      if (!destination) return;
      if (!isPhotoPosition(getSelection().getRangeAt(0).startContainer)) {
        setStatus("이미지는 링크·코드 밖의 본문에 넣어 주세요.", true);
        return;
      }
      if (guard()) return;
      const pictures = [];
      setStatus("이미지 저장 중…");
      try {
        for (const file of files) {
          const ext = IMAGE_EXT[file.type];
          if (!ext) throw new Error("지원하지 않는 이미지 형식이에요.");
          const rel = await upload(file, "image" + ext);
          const image = document.createElement("img");
          image.src = fileUrl(rel);
          image.dataset.file = rel;
          image.alt = "";
          pictures.push(image.outerHTML);
        }
        if (!destination.current() || guard()) return;
        if (!document.execCommand("insertHTML", false, pictures.join(" "))) throw new Error("본문에 삽입할 수 없어요.");
        setStatus("이미지 붙여넣음 · 눌러서 크기 변경");
      } catch (error2) {
        setStatus("이미지 실패: " + error2.message, true);
      }
    }
    async function pasteDoc(block, guardBulletPaste, hasBitmap = false) {
      const sel = getSelection();
      const hadSelection = sel?.rangeCount && !sel.isCollapsed && ed.contains(sel.anchorNode);
      let stored = { refs: /* @__PURE__ */ new Map(), failed: {} };
      if (block.images.length) {
        if (!isPhotoPosition(sel?.rangeCount && sel.getRangeAt(0).startContainer)) {
          setStatus("이미지는 링크·코드 밖의 본문에 넣어 주세요.", true);
          return { done: true, notes: [] };
        }
        const destination = bookmark();
        if (!destination || guardBulletPaste()) return { done: true, notes: [] };
        stored = await storeImages(block.images, {
          upload,
          fileUrl,
          onProgress: (done, total) => setStatus("그림 저장 중… " + done + "/" + total)
        });
        if (!destination.current() || guardBulletPaste()) return { done: true, notes: [] };
        if (stored.failed.error) {
          if (hasBitmap && !docHasContent(block, stored.refs)) return { done: false, notes: docNotes(block, stored.failed) };
          setStatus("이미지를 읽거나 저장하지 못했어요. 다시 붙여넣어 주세요.", true);
          return { done: true, notes: [] };
        }
        setStatus("");
      }
      const { refs, failed } = stored;
      const richTables = /* @__PURE__ */ new Map();
      for (const item of block.items) {
        if (item.k === "table" && item.block.excel) richTables.set(item.block, noteTables.clipboardTable(item.block));
      }
      const notes = docNotes(block, failed, refs, richTables);
      if (!docHasContent(block, refs)) return { done: false, notes };
      if (isInlineDoc(block)) {
        document.execCommand("insertHTML", false, inlineToHtml(inlineMarkdown(block, true), fileUrl));
        schedule();
        return { done: true, notes };
      }
      let format = true;
      const tableSource = (table, format2) => richTables.get(table)?.sourceFor(format2);
      const render = (format2) => nodesFor(docToMarkdown(block, { format: format2, refs, eol: eol(), tableSource }));
      let nodes = render(format);
      if (!nodes.length) return { done: false, notes };
      const range = sel?.rangeCount && sel.getRangeAt(0);
      const caret = range?.startContainer;
      const target = caret?.nodeType === Node.ELEMENT_NODE ? caret : caret?.parentElement;
      const bullets = block.items.every((item) => item.k === "li") && nodes.every((node2) => node2.matches("ul"));
      const photoItem = block.items.length === 1 && block.items[0].k === "li" && nodes[0].firstElementChild;
      if (block.images.length && photoItem && target?.closest("li") && !target.closest('[contenteditable="false"]') && !photoItem.hasAttribute("data-m")) {
        nativePhotoPaste(block, refs, notes, (value) => (value ? nodes : render(false))[0].firstElementChild.innerHTML);
        return { done: true, notes };
      }
      if (bullets && (range?.collapsed || block.images.length) && target && ed.contains(target) && !target.closest('ol, pre, code, [data-raw], [contenteditable="false"]')) {
        if (guardBulletPaste()) return { done: true, notes };
        const listHtml2 = (list) => list.map((node2) => node2.outerHTML).join("");
        if (block.images.length) {
          nativePhotoPaste(block, refs, notes, (value) => listHtml2(value ? nodes : render(false)));
          return { done: true, notes };
        }
        if (document.execCommand("insertHTML", false, listHtml2(nodes))) return { done: true, notes };
      }
      if (block.images.length && nodes.length === 1 && block.items[0].k === "p" && !block.items[0].level) {
        nativePhotoPaste(block, refs, notes, (value) => (value ? nodes : render(false))[0].innerHTML);
        return { done: true, notes };
      }
      if (hadSelection && !document.execCommand("delete")) return { done: false, notes };
      let { replaced, trailing } = insertBlocks(nodes);
      const nextSibling = (trailing || nodes.at(-1)).nextSibling;
      finish(nodes, trailing);
      let version = editVersion;
      const attached = () => ed.isConnected && nodes.every((node2) => node2.parentNode === ed);
      let afterUndo;
      let afterPaste = htmlToMd(ed);
      const putBack = () => {
        const content = trailing ? [...nodes, trailing] : nodes;
        if (replaced) {
          if (replaced.parentNode !== ed) return false;
          replaced.replaceWith(...content);
        } else if (nextSibling?.parentNode === ed) nextSibling.before(...content);
        else if (!nextSibling) ed.append(...content);
        else return false;
        return true;
      };
      const entry = noteTables.remember(() => {
        if (!attached() || hadSelection && version !== editVersion) return false;
        if (replaced) nodes[0].before(replaced);
        nodes.forEach((node2) => node2.remove());
        trailing?.remove();
        if (hadSelection) {
          ed.focus({ preventScroll: true });
          if (!document.execCommand("undo")) {
            putBack();
            return false;
          }
        }
        version = editVersion;
        afterUndo = htmlToMd(ed);
        hidePasteChip();
        noteTables.refresh();
        applyFolds();
        schedule();
        return true;
      }, () => {
        if (!ed.isConnected || htmlToMd(ed) !== afterUndo) return false;
        if (hadSelection) {
          if (version !== editVersion) return false;
          ed.focus({ preventScroll: true });
          if (!document.execCommand("redo")) return false;
          ({ replaced, trailing } = insertBlocks(nodes));
        } else if (!putBack()) return false;
        finish(nodes, trailing);
        version = editVersion;
        return true;
      }, (applied) => {
        if (applied && !attached() || htmlToMd(ed) !== (applied ? afterPaste : afterUndo)) return false;
        version = editVersion;
        return true;
      });
      const restyle = (value) => {
        format = value;
        const next = render(format);
        if (!next.length || entry.stale || !attached()) return false;
        nodes[0].before(...next);
        nodes.forEach((node2) => node2.remove());
        nodes = next;
        noteTables.refresh();
        applyFolds();
        afterPaste = htmlToMd(ed);
        schedule();
      };
      showPasteChip({
        message: (block.source ? block.source + " 내용을 " : "서식을 ") + "변환해 붙여넣었어요",
        notes: [describeDoc(block, refs.size), ...notes].filter(Boolean),
        canFormat: block.hasFormat,
        format,
        onFormat: restyle,
        onUndo: () => {
          if (!noteTables.undo(entry)) toast("이미 내용이 바뀌어서 되돌릴 수 없어요.", { error: true });
        }
      });
      return { done: true, notes };
    }
    return {
      pasteDoc,
      pasteFiles,
      bookmark,
      hide: hidePasteChip,
      invalidate: edited,
      destroy() {
        edited();
        document.removeEventListener("input", onInput, true);
      }
    };
  }

  // web/js/lineeditor.js
  var store = {
    get(k, d) {
      try {
        const v = localStorage.getItem(k);
        return v === null ? d : v;
      } catch {
        return d;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, v);
      } catch {
      }
    }
  };
  var editorKeys = {
    on: store.get("gptv01.editorKeys", "on") !== "off",
    subs: /* @__PURE__ */ new Set(),
    set(v) {
      this.on = v;
      store.set("gptv01.editorKeys", v ? "on" : "off");
      this.subs.forEach((f) => f(v));
    },
    subscribe(f) {
      this.subs.add(f);
      return () => this.subs.delete(f);
    }
  };

  // web/js/note-lines.js
  var LIST = "ul,ol";
  var LINE = "li,div,p,h1,h2,h3";
  function lineAt(root, node2, offset, end) {
    if (node2 === root) {
      const child = root.childNodes[end ? offset - 1 : offset];
      return child?.nodeType === 1 ? child.matches(LIST) ? end ? [...child.querySelectorAll("li")].at(-1) : child.querySelector("li") : child : null;
    }
    const el4 = node2.nodeType === 1 ? node2 : node2.parentElement;
    return el4.closest("li") || [...root.children].find((child) => child.contains(el4));
  }
  function selectedLines(root) {
    const selection2 = getSelection();
    if (!selection2?.rangeCount) return [];
    const range = selection2.getRangeAt(0);
    if (!root.contains(range.commonAncestorContainer)) return [];
    if ([...root.querySelectorAll("[data-raw],.fold-hid")].some((node2) => range.intersectsNode(node2))) return [];
    const first = lineAt(root, range.startContainer, range.startOffset, false);
    const last = lineAt(root, range.endContainer, range.endOffset, true);
    const lines = [...root.querySelectorAll(LINE)].filter(
      (line) => (line.parentElement === root || line.matches("li")) && !line.closest("[data-raw],.fold-hid")
    );
    const a = lines.indexOf(first);
    const b = lines.indexOf(last);
    if (a < 0 || b < a) return [];
    const end = b > a && range.endContainer !== root && range.endOffset === 0 ? b : b + 1;
    return lines.slice(a, end);
  }
  var mark = (line) => line.dataset.m || "";
  var setMark = (line, value) => {
    if (value) line.dataset.m = value;
    else delete line.dataset.m;
  };
  function markedItems(root) {
    let lines = selectedLines(root);
    if (!lines.length) return lines;
    if (lines.some((line) => line.parentElement.tagName !== "UL")) {
      document.execCommand("insertUnorderedList");
      lines = selectedLines(root);
    }
    return lines.filter((line) => line.parentElement.tagName === "UL");
  }
  function listGroups(lines) {
    const selected = new Set(lines);
    const groups2 = /* @__PURE__ */ new Map();
    for (const line of lines) {
      const list = line.parentElement;
      if (!line.matches("li") || !list.matches(LIST)) continue;
      let owner = list.parentElement.closest("li");
      while (owner && !selected.has(owner)) owner = owner.parentElement.closest("li");
      if (owner) continue;
      if (!groups2.has(list)) groups2.set(list, []);
      groups2.get(list).push(line);
    }
    return groups2;
  }
  function sublist(owner, tagName) {
    let list = [...owner.children].at(-1);
    if (list?.tagName !== tagName) {
      list = document.createElement(tagName);
      owner.append(list);
    }
    return list;
  }
  function shiftDepth(list, items, deeper) {
    const first = items[0];
    if (deeper) {
      const prev = first.previousElementSibling;
      if (!prev?.matches("li")) return false;
      sublist(prev, list.tagName).append(...items);
    } else {
      const parent = list.parentElement;
      if (!parent.matches("li")) return false;
      if (parent.parentElement.tagName !== list.tagName) return false;
      const following = [];
      for (let n = items.at(-1).nextElementSibling; n; n = n.nextElementSibling) following.push(n);
      if (following.length) sublist(items.at(-1), list.tagName).append(...following);
      parent.after(...items);
      if (!list.children.length) list.remove();
    }
    return true;
  }
  function moveItems(items, up) {
    const adjacent = up ? items[0].previousElementSibling : items.at(-1).nextElementSibling;
    if (!adjacent?.matches("li")) return false;
    if (up) adjacent.before(...items);
    else adjacent.after(...items);
    return true;
  }
  var paragraphDepth = (line) => Number(line?.dataset.indent) || 0;
  function shiftParagraphs(root, lines, deeper) {
    let changed = false;
    for (const line of lines) {
      if (line.parentElement !== root || !line.matches("div,p") || !line.textContent.trim()) continue;
      const depth = paragraphDepth(line);
      const previous = line.previousElementSibling;
      const next = deeper ? Math.max(depth, Math.min(depth + 1, previous ? paragraphDepth(previous) + 1 : 0)) : Math.max(0, depth - 1);
      if (next === depth) continue;
      if (next) {
        line.dataset.indent = next;
        line.style.setProperty("--note-depth", Math.min(next, 10));
      } else {
        delete line.dataset.indent;
        line.style.removeProperty("--note-depth");
      }
      changed = true;
    }
    return changed;
  }
  var plainLine = (node2) => node2?.matches("div:not([data-raw]),p");
  function movePlainTree(root, blocks2, first, up) {
    const depth = paragraphDepth(blocks2[first]);
    const endOfTree = (start) => {
      let end2 = start + 1;
      while (plainLine(blocks2[end2]) && paragraphDepth(blocks2[end2]) > depth) end2++;
      return end2;
    };
    const end = endOfTree(first);
    if (up) {
      let prev = first - 1;
      while (plainLine(blocks2[prev]) && paragraphDepth(blocks2[prev]) > depth) prev--;
      if (plainLine(blocks2[prev]) && paragraphDepth(blocks2[prev]) === depth) {
        blocks2[prev].before(...blocks2.slice(first, end));
        return true;
      }
      return depth || end > first + 1 ? false : null;
    }
    if (!plainLine(blocks2[end])) return depth || end > first + 1 ? false : null;
    if (paragraphDepth(blocks2[end]) !== depth) return false;
    const anchor = blocks2[endOfTree(end)] || null;
    for (const line of blocks2.slice(first, end)) root.insertBefore(line, anchor);
    return true;
  }
  var headingLevel = (node2) => /^H[1-3]$/.test(node2.tagName) ? Number(node2.tagName[1]) : 0;
  function moveTopBlocks(root, lines, up) {
    if (!lines.length || lines.some((line) => line.parentElement !== root)) return false;
    const blocks2 = [...root.children];
    const first = blocks2.indexOf(lines[0]);
    const last = blocks2.indexOf(lines.at(-1));
    const level = headingLevel(lines[0]);
    if (lines.length === 1 && plainLine(lines[0])) {
      const moved = movePlainTree(root, blocks2, first, up);
      if (moved !== null) return moved;
    }
    if (lines.length === 1 && level) {
      const endOfSection = (start) => {
        let end2 = start + 1;
        while (end2 < blocks2.length && (!headingLevel(blocks2[end2]) || headingLevel(blocks2[end2]) > level)) end2++;
        return end2;
      };
      const end = endOfSection(first);
      if (up) {
        let prev = first - 1;
        while (prev >= 0 && (!headingLevel(blocks2[prev]) || headingLevel(blocks2[prev]) > level)) prev--;
        if (prev < 0 || headingLevel(blocks2[prev]) !== level) return false;
        blocks2[prev].before(...blocks2.slice(first, end));
      } else {
        if (end >= blocks2.length || headingLevel(blocks2[end]) !== level) return false;
        const anchor = blocks2[endOfSection(end)] || null;
        for (const block of blocks2.slice(first, end)) root.insertBefore(block, anchor);
      }
      return true;
    }
    const adjacent = blocks2[up ? first - 1 : last + 1];
    if (!adjacent || headingLevel(adjacent) || lines.some(headingLevel) || last - first + 1 !== lines.length) return false;
    if (up) adjacent.before(...lines);
    else adjacent.after(...lines);
    return true;
  }
  function preserveSelection(edit) {
    const selection2 = getSelection();
    const { anchorNode, anchorOffset, focusNode, focusOffset } = selection2;
    const changed = edit();
    if (changed && anchorNode?.isConnected && focusNode?.isConnected) {
      selection2.setBaseAndExtent(anchorNode, anchorOffset, focusNode, focusOffset);
    }
    return changed;
  }
  function runNoteLineAction(root, action) {
    const lines = selectedLines(root);
    if (action === "bullet") {
      if (!lines.length) return false;
      return document.execCommand("insertUnorderedList");
    }
    if (["cycle", "done", "star", "check"].includes(action)) {
      const items = markedItems(root);
      const allChecked = items.every((item) => item.hasAttribute("data-m"));
      const allStarred = items.every((item) => mark(item) === "*");
      for (const item of items) {
        const current = mark(item);
        if (action === "cycle") setMark(item, MARK_ORDER[(MARK_ORDER.indexOf(current) + 1) % MARK_ORDER.length]);
        if (action === "done") setMark(item, current === "x" ? " " : "x");
        if (action === "star") setMark(item, allStarred ? "" : "*");
        if (action === "check") setMark(item, allChecked ? "" : current || " ");
      }
      return items.length > 0;
    }
    if (["indent", "outdent"].includes(action)) {
      return preserveSelection(() => {
        let changed = shiftParagraphs(root, lines, action === "indent");
        for (const [list, items] of listGroups(lines)) {
          changed = shiftDepth(list, items, action === "indent") || changed;
        }
        return changed;
      });
    }
    if (["up", "down"].includes(action)) {
      const groups2 = listGroups(lines);
      if (!groups2.size) return preserveSelection(() => moveTopBlocks(root, lines, action === "up"));
      if (groups2.size !== 1 || lines.some((line) => !line.matches("li"))) return false;
      const [items] = groups2.values();
      return preserveSelection(() => moveItems(items, action === "up"));
    }
    return false;
  }

  // web/js/note-format.js
  var NS2 = "http://www.w3.org/2000/svg";
  var SIZE_NAMES = ["극소", "소", "보통", "중", "대", "특대"];
  var COLOR_NAMES = ["기본색", "빨강", "주황", "초록", "파랑", "보라", "회색"];
  var HL_NAMES = ["노랑", "연두", "하늘", "분홍", "살구"];
  var MARKER = "#010203";
  var ICONS2 = {
    body: '<path d="M5 7h14M5 12h14M5 17h9"/>',
    bullet: '<path d="M10 7h10M10 12h10M10 17h10"/><path d="M4.5 7h.01M4.5 12h.01M4.5 17h.01" stroke-width="2.6"/>',
    number: '<path d="M11 7h9M11 12h9M11 17h9M4.5 5.8l1.5-1v5M4 14.2h2.3L4 17.4h2.5"/>',
    check: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M8 12.2l2.6 2.6L16.2 9"/>',
    table: '<rect x="3.5" y="5" width="17" height="14" rx="2.5"/><path d="M3.5 10h17M3.5 14.5h17M10 5v14"/>',
    bold: '<path d="M7 5h5.5a3.2 3.2 0 0 1 0 6.4H7zM7 11.4h6.5a3.3 3.3 0 0 1 0 6.6H7z"/>',
    italic: '<path d="M10 5h7M7 19h7M14.6 5l-5.2 14"/>',
    underline: '<path d="M7 4.5v7a5 5 0 0 0 10 0v-7M5 20h14"/>',
    strike: '<path d="M4.5 12h15M16.2 7.6C15.6 6 14 5 12 5c-2.4 0-4.2 1.2-4.2 3.1 0 1.5 1.2 2.2 2.9 2.9M8 16.6c.6 1.5 2.2 2.4 4.2 2.4 2.5 0 4.2-1.2 4.2-3"/>',
    clear: '<path d="M8.8 19.5H19M5.4 14.6l7.2-7.2a2 2 0 0 1 2.8 0l2.6 2.6a2 2 0 0 1 0 2.8l-6 6.2H8.8l-3.4-3.4a2 2 0 0 1 0-1z"/><path d="M9.2 10.8l5 5"/>',
    size: '<path d="M3.5 18l4.5-11 4.5 11M5.3 14h5.4M15.5 18l2.5-6 2.5 6M16.4 16h3.2"/>',
    color: '<path d="M6.5 16l5.5-11.5L17.5 16M8.5 12h7"/><path d="M5 20h14" stroke-width="2.4"/>',
    marker: '<path d="M14.5 5.5l4 4-8 8H6.5v-4zM13 7l4 4M4.5 20.5h15"/>'
  };
  function svg2(name) {
    const s = document.createElementNS(NS2, "svg");
    s.setAttribute("class", "i");
    s.setAttribute("viewBox", "0 0 24 24");
    s.setAttribute("aria-hidden", "true");
    s.innerHTML = ICONS2[name];
    return s;
  }
  var el2 = (tag, cls, text) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== void 0) e.textContent = text;
    return e;
  };
  function mountFormatBar(ed, bar2, o) {
    const run = (cmd, val) => document.execCommand(cmd, false, val);
    const caretEl = () => {
      const n = getSelection().anchorNode;
      const e = n && (n.nodeType === 3 ? n.parentElement : n);
      return e && ed.contains(e) ? e : null;
    };
    const noInline = () => {
      const a = document.activeElement;
      if (a && a !== ed && ed.contains(a) && /^(TEXTAREA|INPUT)$/.test(a.tagName)) return true;
      const c = caretEl();
      return !!(c && c.closest("[data-raw], .note-table"));
    };
    const inlineStyle = (from, prop) => {
      for (let n = from; n && n !== ed; n = n.parentElement) {
        const v = n.style && n.style[prop];
        if (v) return v;
      }
      return "";
    };
    const setBlock = (tag) => {
      const cur = caretEl()?.closest("h1,h2,h3");
      run("formatBlock", cur && cur.tagName === tag.toUpperCase() ? "div" : tag);
    };
    const sizeNodes = /* @__PURE__ */ new WeakSet();
    const redoSizes = [];
    let undoChanges = null;
    const sizeChanges = new MutationObserver((changes) => {
      if (undoChanges) undoChanges = undoChanges.concat(changes);
    });
    o.cleanups.push(() => sizeChanges.disconnect());
    const replaceSizeMarker = (getSize) => {
      let replaced = false;
      for (const node2 of ed.querySelectorAll('[style*="xxx-large"], font[size="7"]')) {
        if (node2.style.fontSize !== "xxx-large" && node2.getAttribute("size") !== "7") continue;
        const size = getSize(node2);
        if (size === void 0) continue;
        if (node2.tagName === "FONT") node2.removeAttribute("size");
        node2.style.fontSize = size;
        if (!node2.getAttribute("style")) node2.removeAttribute("style");
        sizeNodes.add(node2);
        replaced = true;
      }
      sizeChanges.takeRecords();
      return replaced;
    };
    let pendingSize = null;
    ed.addEventListener("beforeinput", (e) => {
      if (e.target !== ed || e.inputType !== "historyUndo") return;
      sizeChanges.takeRecords();
      undoChanges = [];
    });
    ed.addEventListener("input", (e) => {
      if (e.target !== ed) return;
      const changes = [...undoChanges || [], ...sizeChanges.takeRecords()];
      undoChanges = null;
      if (e.inputType === "historyUndo") {
        const before = /* @__PURE__ */ new Map();
        const style = document.createElement("span").style;
        for (const { target, oldValue } of changes) {
          if (!sizeNodes.has(target) || before.has(target)) continue;
          style.cssText = oldValue || "";
          before.set(target, style.fontSize);
        }
        redoSizes.push(before);
      } else if (e.inputType === "historyRedo") {
        const before = redoSizes.pop();
        if (before?.size) replaceSizeMarker((node2) => before.get(node2));
      } else {
        redoSizes.length = 0;
        if (pendingSize !== null && replaceSizeMarker(() => pendingSize)) pendingSize = null;
      }
    });
    const setSize = (size) => {
      sizeChanges.observe(ed, { subtree: true, attributeFilter: ["style"], attributeOldValue: true });
      pendingSize = null;
      const collapsed = getSelection().isCollapsed;
      if (!run("fontSize", 7)) return;
      if (!replaceSizeMarker(() => size) && collapsed) pendingSize = size;
    };
    const setPresetSize = (px) => setSize(px === BASE_PX ? "" : `${px}px`);
    const caretSize = () => inlineStyle(caretEl(), "fontSize");
    const curSizeIdx = () => {
      const e = caretEl();
      if (!e) return SIZES.indexOf(BASE_PX);
      const size = caretSize();
      if (size.endsWith("pt")) return SIZES.indexOf(parseFloat(size) * 4 / 3);
      const px = parseFloat(size);
      if (px) return sizeIndex(px, SIZES);
      return e.closest("h1,h2,h3") ? -1 : SIZES.indexOf(BASE_PX);
    };
    const stepSize = (dir) => {
      if (!caretEl()) return;
      const i = curSizeIdx();
      const size = caretSize();
      if (i < 0 && size.endsWith("pt")) {
        const px = parseFloat(size) * 4 / 3;
        const next = dir > 0 ? SIZES.find((z) => z > px) : SIZES.findLast((z) => z < px);
        if (next !== void 0) setPresetSize(next);
        return;
      }
      setPresetSize(SIZES[stepSizeIndex(i < 0 ? BASE_PX : SIZES[i], dir, SIZES)]);
    };
    const resetColor = () => {
      run("foreColor", MARKER);
      ed.querySelectorAll('span[style*="color"], font[color]').forEach((n) => {
        if (rgbToHex(n.style.color || n.getAttribute("color")) !== MARKER) return;
        n.style.removeProperty("color");
        n.removeAttribute("color");
        if (!n.getAttribute("style")) n.removeAttribute("style");
      });
    };
    const curColorIdx = () => {
      const i = presetIndex(inlineStyle(caretEl(), "color"), COLORS);
      return i < 0 ? 0 : i;
    };
    const setColor = (i) => {
      if (i === 0 || curColorIdx() === i) resetColor();
      else run("foreColor", COLORS[i]);
    };
    const curHlIdx = () => {
      const e = caretEl();
      return e ? presetIndex(inlineStyle(e, "backgroundColor"), HLS) : -1;
    };
    const setHighlight = (i) => {
      run("hiliteColor", i < 0 || curHlIdx() === i ? "transparent" : HLS[i]);
    };
    const toggleHighlight = () => setHighlight(0);
    const clearFormat = () => {
      run("removeFormat");
      run("hiliteColor", "transparent");
    };
    const exec = (name) => () => run(name);
    const items = [];
    const add = (parent, spec) => {
      const b = el2("button", "nb" + (spec.cls ? " " + spec.cls : ""));
      b.type = "button";
      b.tabIndex = -1;
      if (spec.icon) b.append(svg2(spec.icon));
      if (spec.text) b.append(el2("span", "nb-tx", spec.text));
      if (spec.color) b.style.setProperty("--c", spec.color);
      if (spec.none) b.classList.add("none");
      if (spec.state) b.setAttribute("aria-pressed", "false");
      b.addEventListener("mousedown", (e) => e.preventDefault());
      b.addEventListener("click", () => {
        if (b.getAttribute("aria-disabled") === "true") return;
        ed.focus();
        spec.fn();
        o.schedule();
        sync();
      });
      parent.append(b);
      items.push({ btn: b, label: spec.label, keys: spec.keys, state: spec.state, always: spec.always });
      return b;
    };
    const group = (label, icon2) => {
      const g2 = el2("span", "nb-grp");
      g2.setAttribute("role", "group");
      g2.setAttribute("aria-label", label);
      if (icon2) {
        const gi = el2("span", "nb-gi");
        gi.append(svg2(icon2));
        g2.append(gi);
      }
      bar2.append(g2);
      return g2;
    };
    const sep = () => bar2.append(Object.assign(el2("span", "nb-sep"), { role: "separator" }));
    const blockIs = (tag) => (c) => tag ? !!c.el?.closest(tag) : !c.el?.closest("h1,h2,h3");
    let savedSizeSelection = null;
    const rememberSizeSelection = () => {
      const sel = getSelection();
      savedSizeSelection = null;
      if (!ed.contains(sel.anchorNode) || !ed.contains(sel.focusNode) || noInline()) return;
      const range = sel.getRangeAt(0).cloneRange();
      savedSizeSelection = {
        range,
        anchor: sel.anchorNode,
        focus: sel.focusNode,
        backward: sel.anchorNode !== range.startContainer || sel.anchorOffset !== range.startOffset
      };
    };
    const currentSizeSelection = () => {
      const saved = savedSizeSelection;
      return saved && ed.contains(saved.anchor) && ed.contains(saved.focus) ? saved : null;
    };
    const restoreSizeSelection = ({ range, backward }) => {
      ed.focus({ preventScroll: true });
      const sel = getSelection();
      if (backward) sel.setBaseAndExtent(range.endContainer, range.endOffset, range.startContainer, range.startOffset);
      else sel.setBaseAndExtent(range.startContainer, range.startOffset, range.endContainer, range.endOffset);
    };
    const addPointSize = (parent) => {
      const label = el2("label", "nb-point");
      const input2 = el2("input");
      input2.type = "number";
      input2.min = NOTE_SIZE_PT_MIN;
      input2.max = NOTE_SIZE_PT_MAX;
      input2.step = "0.01";
      input2.placeholder = "직접";
      input2.setAttribute("aria-label", "글자 크기 직접 입력 (포인트)");
      const hint = `${NOTE_SIZE_PT_MIN}~${NOTE_SIZE_PT_MAX}pt, 소수 둘째 자리까지 입력 후 Enter`;
      input2.title = hint;
      const clearError = () => input2.setCustomValidity("");
      input2.addEventListener("input", clearError);
      input2.addEventListener("blur", () => {
        input2.value = "";
        clearError();
      });
      input2.addEventListener("pointerdown", () => {
        if (ed.contains(document.activeElement)) rememberSizeSelection();
      });
      input2.addEventListener("keydown", (e) => {
        if (e.isComposing || e.keyCode === 229 || !["Enter", "Escape"].includes(e.key)) return;
        e.preventDefault();
        e.stopPropagation();
        const saved = currentSizeSelection();
        if (e.key === "Escape") {
          if (saved) restoreSizeSelection(saved);
          else ed.focus({ preventScroll: true });
          return;
        }
        const pt = noteSizeInPoints(input2.value);
        const protectedBlock = pt !== null && saved && [...ed.querySelectorAll("[data-raw], .note-table")].some((node2) => saved.range.intersectsNode(node2));
        if (pt === null || !saved || protectedBlock) {
          input2.setCustomValidity(pt === null ? hint : "크기를 바꿀 수 있는 본문에 커서를 두거나 글자를 선택하세요.");
          input2.reportValidity();
          return;
        }
        restoreSizeSelection(saved);
        setSize(`${pt}pt`);
        o.schedule();
        sync();
      });
      label.append(input2, el2("span", "", "pt"));
      parent.append(label);
      ed.addEventListener("focusout", (e) => {
        if (e.target === ed) rememberSizeSelection();
      });
      ed.addEventListener("focusin", (e) => {
        if (e.target !== ed) savedSizeSelection = null;
      });
    };
    bar2.setAttribute("role", "toolbar");
    bar2.setAttribute("aria-label", "서식 도구 모음");
    let g = group("블록");
    add(g, { icon: "body", label: "본문", keys: KEYS.body, fn: () => run("formatBlock", "div"), state: blockIs(null) });
    [["제목 1", "h1"], ["제목 2", "h2"], ["제목 3", "h3"]].forEach(([label, tag]) => add(g, { text: "H" + tag[1], label, keys: KEYS[tag], fn: () => setBlock(tag), state: blockIs(tag) }));
    sep();
    g = group("목록");
    add(g, { icon: "bullet", label: "글머리 목록", keys: KEYS.bullet, fn: () => o.lineAction("bullet"), state: (c) => !!c.el?.closest("ul") && !c.el.closest("li[data-m]") });
    add(g, { icon: "number", label: "번호 목록", fn: exec("insertOrderedList"), state: (c) => !!c.el?.closest("ol") });
    add(g, { icon: "check", label: "체크 목록", fn: () => o.lineAction("check"), state: (c) => !!c.el?.closest("li[data-m]") });
    add(g, { icon: "table", label: "표 추가", fn: () => o.insertTable(), always: true });
    sep();
    g = group("글자 모양");
    add(g, { icon: "bold", label: "굵게", keys: KEYS.bold, fn: exec("bold"), state: () => document.queryCommandState("bold") });
    add(g, { icon: "italic", label: "기울임", keys: KEYS.italic, fn: exec("italic"), state: () => document.queryCommandState("italic") });
    add(g, { icon: "underline", label: "밑줄", keys: KEYS.underline, fn: exec("underline"), state: () => document.queryCommandState("underline") });
    add(g, { icon: "strike", label: "취소선", keys: KEYS.strike, fn: exec("strikeThrough"), state: () => document.queryCommandState("strikeThrough") });
    if (!o.compact) {
      sep();
      g = group("글자 크기", "size");
      SIZES.forEach((px, i) => add(g, {
        text: String(px),
        cls: "num",
        label: `글자 크기 ${px}px (${SIZE_NAMES[i]})`,
        keys: i === 0 ? `${KEYS.sizeUp} / ${KEYS.sizeDown}` : "",
        fn: () => setPresetSize(curSizeIdx() === i ? BASE_PX : px),
        state: (c) => c.sizeIdx === i
      }));
      addPointSize(g);
      sep();
      g = group("글자색", "color");
      COLORS.forEach((c, i) => add(g, {
        cls: "sw" + (i === 0 ? " auto" : ""),
        color: i ? c : "",
        label: `글자색 ${COLOR_NAMES[i]}`,
        fn: () => setColor(i),
        state: (ctx) => ctx.colorIdx === i
      }));
    }
    sep();
    g = group("형광펜", "marker");
    add(g, { cls: "sw", none: true, label: "형광펜 없음", fn: () => setHighlight(-1), state: (c) => c.hlIdx < 0 });
    HLS.forEach((c, i) => add(g, {
      cls: "sw",
      color: c,
      label: `형광펜 ${HL_NAMES[i]}`,
      keys: i === 0 ? KEYS.highlight : "",
      fn: () => setHighlight(i),
      state: (ctx) => ctx.hlIdx === i
    }));
    sep();
    add(bar2, { icon: "clear", label: "서식 지우기", keys: KEYS.clear, fn: clearFormat });
    const sw = el2("button", "nb-switch");
    sw.type = "button";
    sw.setAttribute("role", "switch");
    sw.append(el2("span", "nb-knob"), el2("span", "nb-sw-l", "단축키"));
    sw.addEventListener("mousedown", (e) => e.preventDefault());
    sw.addEventListener("click", () => editorKeys.set(!editorKeys.on));
    sw.tabIndex = -1;
    items.push({ btn: sw, label: "편집기 단축키", keys: "", nostate: true });
    const retip = () => {
      const on = editorKeys.on;
      for (const it of items) {
        const t = it.btn === sw ? `편집기 단축키 ${on ? "켜짐" : "꺼짐"} · 눌러서 ${on ? "끄기" : "켜기"}` : tip(it.label, it.keys, on);
        it.btn.title = t;
        it.btn.setAttribute("aria-label", it.btn === sw ? "편집기 단축키" : it.label);
      }
      sw.setAttribute("aria-checked", String(on));
    };
    retip();
    o.cleanups.push(editorKeys.subscribe(retip));
    const read = () => {
      const sel = getSelection();
      const inside = sel.rangeCount > 0 && ed.contains(sel.anchorNode);
      const e = inside ? caretEl() : null;
      return {
        el: e,
        raw: inside ? noInline() : false,
        sizeIdx: e ? curSizeIdx() : -1,
        colorIdx: e ? curColorIdx() : 0,
        hlIdx: e ? curHlIdx() : -1
      };
    };
    function sync() {
      const ctx = read();
      for (const it of items) {
        if (it.btn === sw) continue;
        const off = ctx.raw && !it.always;
        if (off) it.btn.setAttribute("aria-disabled", "true");
        else it.btn.removeAttribute("aria-disabled");
        if (it.state) it.btn.setAttribute("aria-pressed", String(!off && !!ctx.el && !!it.state(ctx)));
      }
    }
    let raf = 0;
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(() => {
        raf = 0;
        sync();
      });
    };
    const onSel = () => {
      if (!o.compact && document.activeElement === ed) rememberSizeSelection();
      if (ed.contains(getSelection().anchorNode)) queue();
    };
    document.addEventListener("selectionchange", onSel);
    ed.addEventListener("focusin", queue);
    ed.addEventListener("focusout", queue);
    o.cleanups.push(() => {
      document.removeEventListener("selectionchange", onSel);
      cancelAnimationFrame(raf);
    });
    const live = () => items.map((i) => i.btn);
    const setStop = (b) => live().forEach((x) => {
      x.tabIndex = x === b ? 0 : -1;
    });
    setStop(items[0].btn);
    bar2.addEventListener("focusin", (e) => {
      if (live().includes(e.target)) setStop(e.target);
    });
    bar2.addEventListener("keydown", (e) => {
      const all = live();
      const i = all.indexOf(document.activeElement);
      if (i < 0) return;
      let to = -1;
      if (e.key === "ArrowRight") to = (i + 1) % all.length;
      else if (e.key === "ArrowLeft") to = (i - 1 + all.length) % all.length;
      else if (e.key === "Home") to = 0;
      else if (e.key === "End") to = all.length - 1;
      else if (e.key === "Escape") {
        e.preventDefault();
        ed.focus();
        return;
      }
      if (to < 0) return;
      e.preventDefault();
      setStop(all[to]);
      all[to].focus();
    });
    bar2.append(sw);
    function handleKey(e) {
      const a = formatKeyAction(e, editorKeys.on);
      if (!a) return false;
      if (a.type === "fold") {
        e.preventDefault();
        o.fold(a.value);
        return true;
      }
      if (noInline()) return false;
      e.preventDefault();
      if (a.type === "block") a.value === "0" ? run("formatBlock", "div") : setBlock("h" + a.value);
      else if (a.type === "size") stepSize(a.value);
      else if (a.type === "clear") clearFormat();
      else if (a.type === "strike") run("strikeThrough");
      o.schedule();
      queue();
      return true;
    }
    function menuItems() {
      const c = read();
      const off = c.raw && "표·코드 블록 안에서는 쓸 수 없어요";
      const keys = (k) => editorKeys.on ? k : "";
      const go = (fn) => () => {
        ed.focus();
        fn();
        o.schedule();
        queue();
      };
      const toggle = (label, cmd, key3, always) => ({ label, keys: always ? key3 : keys(key3), checked: !off && c.el ? document.queryCommandState(cmd) : false, disabled: off, run: go(exec(cmd)) });
      const radio = (label, checked2, run2, extra = {}) => ({ label, radio: true, checked: !off && Boolean(c.el) && checked2, disabled: off, run: go(run2), ...extra });
      const block = (tag, label, key3) => radio(label, blockIs(tag)(c), tag ? () => setBlock(tag) : () => run("formatBlock", "div"), { keys: keys(key3) });
      return [
        [
          toggle("굵게", "bold", KEYS.bold, true),
          toggle("기울임", "italic", KEYS.italic, true),
          toggle("밑줄", "underline", KEYS.underline, true),
          toggle("취소선", "strikeThrough", KEYS.strike),
          { label: "형광펜", keys: keys(KEYS.highlight), checked: !off && c.hlIdx === 0, disabled: off, run: go(toggleHighlight) }
        ],
        [
          { label: "문단 모양", icon: "body", items: [
            block(null, "본문", KEYS.body),
            block("h1", "제목 1", KEYS.h1),
            block("h2", "제목 2", KEYS.h2),
            block("h3", "제목 3", KEYS.h3),
            { separator: true },
            { label: "글머리 목록", keys: keys(KEYS.bullet), checked: !!c.el?.closest("ul") && !c.el.closest("li[data-m]"), disabled: off, run: go(() => o.lineAction("bullet")) },
            { label: "번호 목록", checked: !!c.el?.closest("ol"), disabled: off, run: go(exec("insertOrderedList")) },
            { label: "체크 목록", checked: !!c.el?.closest("li[data-m]"), disabled: off, run: go(() => o.lineAction("check")) }
          ] },
          ...o.compact ? [] : [
            { label: "글자 크기", icon: "size", items: [
              ...SIZES.map((px, i) => radio(`${px}px · ${SIZE_NAMES[i]}`, c.sizeIdx === i, () => setPresetSize(curSizeIdx() === i ? BASE_PX : px))),
              { separator: true },
              { label: "키우기", keys: keys(KEYS.sizeUp), disabled: off, run: go(() => stepSize(1)) },
              { label: "줄이기", keys: keys(KEYS.sizeDown), disabled: off, run: go(() => stepSize(-1)) }
            ] },
            { label: "글자색", icon: "color", items: COLORS.map((color2, i) => radio(COLOR_NAMES[i], c.colorIdx === i, () => setColor(i), { swatch: i ? color2 : "auto" })) }
          ],
          { label: "형광펜 색", icon: "marker", items: [
            radio("없음", c.hlIdx < 0, () => setHighlight(-1)),
            ...HLS.map((color2, i) => radio(HL_NAMES[i], c.hlIdx === i, () => setHighlight(i), { swatch: color2 }))
          ] }
        ],
        [{ label: "서식 지우기", icon: "fmt-clear", keys: keys(KEYS.clear), disabled: off, run: go(clearFormat) }]
      ];
    }
    return { handleKey, toggleHighlight, sync: queue, syncNow: sync, shortcutSwitch: sw, menuItems, isRaw: noInline };
  }

  // web/js/note-arrows.js
  var SKIP = "code, pre, a, [data-excel-id], [data-excel-row], .md-comment";
  var PAIRS = { ">": ["->", "→"], "-": ["<-", "←"] };
  var HISTORY = "mi-arrow-history:";
  var nextConversion = 0;
  function allowedBefore(rest, arrow) {
    if (arrow === "→" && rest.endsWith("-")) return false;
    const token = rest.split(/\s/).pop();
    return !/:\/\/|^www\.|[A-Za-z]:[\\/]|^\\\\/.test(token);
  }
  function blockOf(ed, node2) {
    let el4 = node2.parentElement;
    while (el4 && el4 !== ed && getComputedStyle(el4).display.startsWith("inline")) el4 = el4.parentElement;
    return el4 || ed;
  }
  function lineChars(ed, node2, offset) {
    const block = blockOf(ed, node2);
    const walker = document.createTreeWalker(block, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    const chars = [];
    for (let t = walker.nextNode(); t; t = walker.nextNode()) {
      if (t.nodeType === 1) {
        if (t.tagName === "BR" || !getComputedStyle(t).display.startsWith("inline")) chars.push({ sep: true });
        continue;
      }
      const end = t === node2 ? offset : t.data.length;
      for (let i = 0; i < end; i++) chars.push({ node: t, index: i });
      if (t === node2) break;
    }
    return chars;
  }
  var charOf = (c) => c.sep ? "\n" : c.node.data[c.index];
  function bindArrows(ed) {
    let key3 = null;
    let ready = null;
    const conversions = /* @__PURE__ */ new Map();
    let historySource = null;
    let busy = false;
    const historyMarkers = () => {
      const markers = /* @__PURE__ */ new Set(), walk2 = document.createTreeWalker(ed, NodeFilter.SHOW_COMMENT);
      for (let node2 = walk2.nextNode(); node2; node2 = walk2.nextNode()) {
        if (node2.data.startsWith(HISTORY)) markers.add(node2.data.slice(HISTORY.length));
      }
      return markers;
    };
    const onKeydown = (e) => {
      key3 = !e.isComposing && e.keyCode !== 229 && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.length === 1 ? e.key : null;
    };
    const onBefore = (e) => {
      if (busy) return;
      historySource = e.inputType === "historyUndo" || e.inputType === "historyRedo" ? historyMarkers() : null;
      const typed = key3;
      key3 = null;
      ready = null;
      if (busy || e.isComposing || e.inputType !== "insertText" || typed === null || e.data !== typed || !PAIRS[typed]) return;
      const sel = getSelection();
      if (!sel.isCollapsed || !sel.anchorNode || !ed.contains(sel.anchorNode)) return;
      ready = typed;
    };
    const onInput = (e) => {
      if (busy) return;
      if (e.inputType === "historyUndo" || e.inputType === "historyRedo") {
        const sel2 = getSelection();
        const restored = historyMarkers();
        for (const [id2, entry] of conversions) {
          if (restored.has(id2) && entry.size && ed.contains(entry.node)) entry.node.parentElement.style.fontSize = entry.size;
        }
        if (historySource !== null && !sel2.isCollapsed && ed.contains(sel2.anchorNode) && (sel2.toString() === "->" || sel2.toString() === "<-")) {
          const owns = [...historySource].some((id2) => !restored.has(id2) && conversions.get(id2)?.pair === sel2.toString());
          if (owns) sel2.collapseToEnd();
        }
        historySource = null;
        return;
      }
      const typed = ready;
      ready = null;
      if (typed === null || e.inputType !== "insertText" || e.data !== typed) return;
      const sel = getSelection();
      const node2 = sel.anchorNode;
      if (!sel.isCollapsed || !node2 || node2.nodeType !== 3 || !ed.contains(node2)) return;
      const chars = lineChars(ed, node2, sel.anchorOffset);
      if (chars.length < 2) return;
      const [a, b] = chars.slice(-2);
      const [pair, arrow] = PAIRS[typed];
      if (a.sep || b.sep || a.node.data[a.index] + b.node.data[b.index] !== pair) return;
      if (a.node.parentElement !== b.node.parentElement) return;
      if (a.node.parentElement.closest(SKIP)) return;
      const rest = chars.slice(0, -2).map(charOf).join("");
      if (!allowedBefore(rest, arrow)) return;
      const caret = document.createRange();
      caret.setStart(node2, sel.anchorOffset);
      caret.collapse(true);
      const range = document.createRange();
      range.setStart(a.node, a.index);
      range.setEnd(b.node, b.index + 1);
      busy = true;
      let done = false;
      const id = String(++nextConversion);
      const fragment = document.createElement("div");
      fragment.append(document.createComment(HISTORY + id), document.createTextNode(arrow));
      const block = blockOf(ed, a.node);
      let size = "";
      for (let inline = a.node.parentElement; inline && inline !== block && inline !== ed; inline = inline.parentElement) {
        if (!size && inline.style.fontSize.endsWith("pt")) size = inline.style.fontSize;
        const wrapper = inline.cloneNode(false);
        wrapper.append(...fragment.childNodes);
        fragment.append(wrapper);
      }
      try {
        sel.removeAllRanges();
        sel.addRange(range);
        done = document.execCommand("insertHTML", false, fragment.innerHTML);
      } catch {
        done = false;
      }
      if (!done || !sel.isCollapsed) {
        sel.removeAllRanges();
        sel.addRange(caret);
      }
      busy = false;
      if (done) {
        const node3 = sel.anchorNode?.nodeType === 3 ? sel.anchorNode : null;
        if (size && node3 && ed.contains(node3)) node3.parentElement.style.fontSize = size;
        conversions.set(id, { pair, size, node: node3 });
      }
    };
    ed.addEventListener("keydown", onKeydown, true);
    ed.addEventListener("beforeinput", onBefore);
    ed.addEventListener("input", onInput);
    return () => {
      ed.removeEventListener("keydown", onKeydown, true);
      ed.removeEventListener("beforeinput", onBefore);
      ed.removeEventListener("input", onInput);
    };
  }

  // web/js/note-autolink.js
  var OPENING = /^[([{<"'“‘«]+/u;
  var PUNCTUATION = /[.,!?;:…。，！？；：>"'”’»]/u;
  var PAIRS2 = { ")": "(", "]": "[", "}": "{" };
  var SKIP2 = 'a, code, pre, [data-raw], [contenteditable="false"]';
  var nextLinkId = 0;
  function urlEnd(token) {
    const balance = { "(": 0, "[": 0, "{": 0 };
    for (const char of token) {
      if (Object.hasOwn(balance, char)) balance[char]++;
      else if (PAIRS2[char]) balance[PAIRS2[char]]--;
    }
    let end = token.length;
    while (end) {
      const char = token[end - 1];
      if (PUNCTUATION.test(char)) end--;
      else if (balance[PAIRS2[char]] < 0) {
        balance[PAIRS2[char]]++;
        end--;
      } else break;
    }
    return end;
  }
  function typedLink(text) {
    const token = /\S+$/u.exec(text);
    if (!token) return null;
    const leading = OPENING.exec(token[0])?.[0].length || 0;
    const raw = token[0].slice(leading);
    const end = urlEnd(raw);
    const url = raw.slice(0, end);
    if (!LINK_HREF.test(url) || url.indexOf(":") === url.length - 1 || /[\\\u0000-\u001f\u007f]/u.test(url)) return null;
    try {
      const parsed2 = new URL(markdownUrl(url));
      if (/^(https?|ftp):$/i.test(parsed2.protocol) && (!/^[a-z]+:\/\/[^/?#]/i.test(url) || !parsed2.hostname || parsed2.username || parsed2.password)) return null;
    } catch {
      return null;
    }
    return { start: token.index + leading, url, suffix: raw.slice(end) };
  }
  function beforeRun(node2, stop) {
    while (node2 && node2 !== stop) {
      if (!node2.previousSibling) {
        node2 = node2.parentNode;
        continue;
      }
      node2 = node2.previousSibling;
      while (node2.lastChild) node2 = node2.lastChild;
      if (node2.nodeType === Node.TEXT_NODE && node2.data) return node2.data.at(-1);
      if (node2.nodeType === Node.ELEMENT_NODE && node2.matches("br,img")) break;
    }
    return " ";
  }
  function bindAutoLink(ed) {
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    let space = false, composing = false;
    let beforeUndo = [];
    const autoLinks = () => [...ed.querySelectorAll("a[data-auto-link]")].map((link) => link.dataset.autoLink);
    ed.addEventListener("compositionstart", () => {
      composing = true;
      space = false;
    }, options);
    ed.addEventListener("compositionend", () => {
      composing = false;
      space = false;
    }, options);
    ed.addEventListener("keydown", (event) => {
      space = !composing && !event.isComposing && event.keyCode !== 229 && event.key === " " && !event.ctrlKey && !event.altKey && !event.metaKey && !event.repeat;
    }, options);
    ed.addEventListener("keyup", () => {
      space = false;
    }, options);
    ed.addEventListener("beforeinput", (event) => {
      const typed = space;
      space = false;
      if (event.inputType === "historyUndo") {
        beforeUndo = autoLinks();
        return;
      }
      if (!typed || composing || event.isComposing || event.defaultPrevented || !event.cancelable || event.inputType !== "insertText" || event.data !== " ") return;
      const selection2 = getSelection();
      const node2 = selection2?.anchorNode;
      if (!selection2?.isCollapsed || node2?.nodeType !== Node.TEXT_NODE || !ed.contains(node2) || node2.parentElement.closest(SKIP2)) return;
      const at2 = selection2.anchorOffset;
      if (at2 < node2.length && /\S/u.test(node2.data[at2])) return;
      const match = typedLink(node2.data.slice(0, at2));
      if (!match) return;
      const block = node2.parentElement.closest("div, p, li, h1, h2, h3") || ed;
      if (match.start === 0 && /\S/u.test(beforeRun(node2, block))) return;
      const link = markNoteLink(document.createElement("a"));
      link.setAttribute("href", markdownUrl(match.url));
      link.textContent = match.url;
      link.dataset.autoLink = ++nextLinkId + ":" + match.url + match.suffix;
      const fragment = document.createElement("div");
      fragment.append(link, document.createTextNode(match.suffix + " "));
      const range = document.createRange();
      range.setStart(node2, match.start);
      range.setEnd(node2, at2);
      selection2.removeAllRanges();
      selection2.addRange(range);
      if (document.execCommand("insertHTML", false, fragment.innerHTML)) event.preventDefault();
      else selection2.collapse(node2, at2);
    }, options);
    ed.addEventListener("input", (event) => {
      const links = beforeUndo;
      beforeUndo = [];
      if (event.inputType !== "historyUndo" || !links.length) return;
      const selection2 = getSelection();
      if (!selection2?.rangeCount || selection2.isCollapsed || !ed.contains(selection2.anchorNode)) return;
      const selected = selection2.toString();
      const retained = new Set(autoLinks());
      if (links.some((key3) => !retained.has(key3) && key3.slice(key3.indexOf(":") + 1) === selected)) selection2.collapseToEnd();
    }, options);
    return () => listeners.abort();
  }

  // web/js/note-menu.js
  function askLink(ed, ranges, schedule, current = "") {
    const sheet = openSheet({ title: "링크 걸기", sub: "선택한 글에 주소를 걸어요. 저장 형식은 [글](주소)예요." });
    const input2 = el("input", "txt-in");
    input2.type = "url";
    input2.style.cssText = "width:100%;height:36px;font-size:13px";
    input2.placeholder = "https://";
    input2.value = current;
    input2.setAttribute("aria-label", "링크 주소");
    const err = el("p", "error");
    err.setAttribute("role", "alert");
    const apply = () => {
      const url = input2.value.trim();
      if (!LINK_HREF.test(url)) {
        err.textContent = "https:// · http:// · mailto: · onenote: · ftp:// 주소만 걸 수 있어요.";
        input2.focus();
        return;
      }
      sheet.close();
      ed.focus();
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(ranges);
      document.execCommand("createLink", false, url);
      ed.querySelectorAll("a[href]:not([data-md])").forEach(markNoteLink);
      schedule();
    };
    input2.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        apply();
      }
    });
    sheet.body.append(input2, err);
    sheet.foot.append(button("취소", "", () => sheet.close()), button("링크 걸기", "pri", apply));
    input2.focus();
    input2.select();
  }
  function registerNoteMenu(ed, { fmt, noteTables, schedule }) {
    return registerContext(ed, (ctx) => {
      const target = ctx.target;
      if (target.closest(".note-table, [data-raw]") || !ed.contains(target)) return null;
      const sel = getSelection();
      const hasText2 = Boolean(sel && !sel.isCollapsed && ed.contains(sel.anchorNode));
      const link = target.closest("a[href]");
      const live = link && ed.contains(link) ? link : null;
      const linkItems = live ? [
        { label: "링크 열기", icon: "open", keys: "Ctrl+클릭", disabled: !LINK_HREF.test(live.getAttribute("href") || "") && "열 수 없는 주소", run: () => window.GPTEditor.openExternalLink(live.href) },
        { label: "링크 주소 복사", icon: "copy", run: () => navigator.clipboard.writeText(live.getAttribute("href") || "") },
        { label: "링크 해제", icon: "link", run: () => {
          const range = document.createRange();
          range.selectNodeContents(live);
          const s = getSelection();
          s.removeAllRanges();
          s.addRange(range);
          document.execCommand("unlink");
          schedule();
        } }
      ] : [{
        label: "링크 걸기…",
        icon: "link",
        disabled: !hasText2 && "글을 먼저 선택하세요",
        run: () => askLink(ed, sel.getRangeAt(0).cloneRange(), schedule)
      }];
      return [
        textGroup(ed),
        ...fmt.menuItems(),
        linkItems,
        [{ label: "표 삽입", icon: "grid", run: () => noteTables.insert() }]
      ];
    });
  }

  // web/js/note.js
  var getFolds = async () => /* @__PURE__ */ new Set();
  var setFolds = () => {
  };
  var SAVE_DELAY_MS = 700;
  var WIDTH_CHOICES = [["auto", "자동"], ["small", "소형"], ["480", "480"], ["720", "720"], ["orig", "원본"]];
  var photoDrag = null;
  function el3(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== void 0) e.textContent = text;
    return e;
  }
  function mountEditor(cfg) {
    const root = el3("div", "rich" + (cfg.compact && !cfg.shared ? " compact" : ""));
    const bar2 = el3("div", "note-bar");
    const status = el3("span", cfg.compact ? "memo-stat" : "jstatus", "");
    status.setAttribute("role", "status");
    const ed = el3("div", "note-editor");
    const excelRibbonHost = el3("div", "excel-ribbon-host");
    ed.contentEditable = "true";
    ed.spellcheck = false;
    ed.setAttribute("role", "textbox");
    ed.setAttribute("aria-multiline", "true");
    ed.setAttribute("aria-label", cfg.label || "본문");
    if (cfg.placeholder) ed.dataset.ph = cfg.placeholder;
    loadInto(ed, cfg.content || "", cfg.fileUrl, cfg.journalExcerpt);
    document.execCommand("defaultParagraphSeparator", false, "div");
    document.execCommand("styleWithCSS", false, true);
    const cleanups = [];
    let last = htmlToMd(ed);
    let timer3 = null;
    let chain = Promise.resolve();
    let pending = 0;
    let saveFailed = false;
    const setStatus = (t, bad = false) => {
      status.textContent = t;
      status.classList.toggle("error", bad);
      if (cfg.shared && t.startsWith("이미지")) cfg.report?.(t, bad);
    };
    const markEmpty = () => ed.classList.toggle("is-empty", !ed.textContent.trim() && !ed.querySelector("img"));
    const save = () => {
      clearTimeout(timer3);
      timer3 = null;
      const lost = hiddenLost();
      if (lost.length) {
        if (!composing) revertLost(lost);
        return chain;
      }
      const md = htmlToMd(ed);
      if (md === last && !pending) return chain;
      setStatus("저장 중…");
      pending++;
      chain = chain.then(() => md === last ? void 0 : cfg.save(md)).then(() => {
        saveFailed = false;
        last = md;
        if (md === htmlToMd(ed)) goodMd = md;
        setStatus(md === htmlToMd(ed) ? "저장됨" : "편집 중…");
      }).catch((e) => {
        saveFailed = true;
        setStatus("저장 실패", true);
        cfg.onError?.(e, save);
        if (!cfg.onError) setStatus("저장 실패: " + e.message, true);
      }).finally(() => {
        pending--;
      });
      return chain;
    };
    const schedule = () => {
      cfg.draftChanged?.();
      setStatus("편집 중…");
      markEmpty();
      clearTimeout(timer3);
      timer3 = setTimeout(save, SAVE_DELAY_MS);
    };
    const closest = (sel) => {
      const n = getSelection().anchorNode;
      const e = n && (n.nodeType === 3 ? n.parentElement : n);
      const hit = e && e.closest(sel);
      return hit && ed.contains(hit) ? hit : null;
    };
    const run = (cmd, val) => document.execCommand(cmd, false, val);
    const lineAction = (action) => {
      if (revealFolded(foldedOwners(selectionRange()))) return;
      if (!runNoteLineAction(ed, action)) return;
      applyFolds();
      schedule();
    };
    let folded = /* @__PURE__ */ new Set();
    let pendingFolds = cfg.foldScope ? /* @__PURE__ */ new Map() : null;
    const setFold = (key3, on) => {
      if (on) folded.add(key3);
      else folded.delete(key3);
      pendingFolds?.set(key3, on);
    };
    const kids = () => [...ed.children];
    const info = (c) => ({ level: /^H[1-3]$/.test(c.tagName) ? +c.tagName[1] : 0, text: c.textContent });
    const rawOwnText = (li) => [...li.childNodes].filter((node2) => node2.nodeType === Node.TEXT_NODE || node2.nodeType === Node.ELEMENT_NODE && !node2.matches("ul,ol")).map((node2) => node2.textContent).join("").trim();
    const ownText = (li) => rawOwnText(li).slice(0, 60);
    function lineFiles(line) {
      const files = [];
      for (const child of line.children) {
        if (child.matches("ul,ol")) continue;
        if (child.matches("img[data-file]")) files.push(child.dataset.file);
        else for (const image of child.querySelectorAll("img[data-file]")) files.push(image.dataset.file);
      }
      return files;
    }
    const listsFingerprint = (lists) => JSON.stringify(lists.map((l) => [...l.querySelectorAll("li")].map((li) => {
      let depth = 0;
      for (let up = li.parentElement?.closest("li"); up && l.contains(up); up = up.parentElement?.closest("li")) depth++;
      return [depth, rawOwnText(li)];
    })));
    const hashText = (t) => {
      let h = 5381;
      for (let i = 0; i < t.length; i++) h = (h << 5) + h + t.charCodeAt(i) | 0;
      return (h >>> 0).toString(36);
    };
    function foldKeys(entries) {
      const withPictures = new Set(entries.filter((e) => e.pictures.length).map((e) => e.base));
      const seen = /* @__PURE__ */ new Map();
      const nextKey = (base) => {
        const n = seen.get(base) || 0;
        seen.set(base, n + 1);
        return base + "|" + n;
      };
      for (const entry of entries) {
        entry.legacyKey = nextKey(entry.base);
        entry.key = withPictures.has(entry.base) ? nextKey(entry.base + "|img|" + hashText(JSON.stringify(entry.pictures))) : entry.legacyKey;
      }
      return entries;
    }
    function pictureLocations(lines) {
      return lines.flatMap((line, index) => {
        const files = lineFiles(line);
        return files.length ? [[index, files]] : [];
      });
    }
    function lineParents() {
      const hasImages = !!ed.querySelector("li img[data-file]");
      return foldKeys([...ed.querySelectorAll("li")].flatMap((li) => {
        const lists = [...li.children].filter((c) => c.matches("ul,ol") && c.querySelector("li"));
        if (!lists.length) return [];
        const path = [];
        for (let up = li.parentElement?.closest("li"); up; up = up.parentElement?.closest("li")) path.unshift(up);
        const fp = listsFingerprint(lists);
        const base = `l|${path.map(ownText).join("/")}/${ownText(li)}|${hashText(fp)}`;
        const pictures = hasImages ? pictureLocations([...path, li, ...li.querySelectorAll("li")]) : [];
        return [{ li, lists, base, pictures }];
      }));
    }
    const paragraphItem = (node2, files = []) => JSON.stringify([paragraphDepth(node2), rawOwnText(node2), ...files]);
    const paragraphs = /* @__PURE__ */ new Map();
    const hiddenParagraphs = /* @__PURE__ */ new Map();
    function planParagraphs(blocks2, restoreKey) {
      paragraphs.clear();
      hiddenParagraphs.clear();
      if (!cfg.paragraphFolds) return;
      const entries = [];
      for (const [index, parent] of blocks2.entries()) {
        if (!plainLine(parent) || !(rawOwnText(parent) || parent.querySelector("img[data-file]"))) continue;
        let end = index + 1;
        while (plainLine(blocks2[end]) && paragraphDepth(blocks2[end]) > paragraphDepth(parent)) end++;
        if (end === index + 1) continue;
        const children = blocks2.slice(index + 1, end);
        const lines = [parent, ...children];
        const base = "p|" + hashText(JSON.stringify(lines.map((line) => paragraphItem(line))));
        entries.push({ parent, children, base, pictures: pictureLocations(lines) });
      }
      for (const entry of foldKeys(entries)) {
        const { parent, children, key: key3 } = entry;
        restoreKey?.(entry);
        paragraphs.set(parent, key3);
        parent.dataset.fk = key3;
        parent.dataset.fold = folded.has(key3) ? "1" : "0";
        if (!folded.has(key3)) continue;
        for (const child of children) {
          if (!hiddenParagraphs.has(child)) hiddenParagraphs.set(child, /* @__PURE__ */ new Set());
          hiddenParagraphs.get(child).add(parent);
          child.classList.add("fold-hid");
        }
      }
    }
    const persistFolds = () => {
      if (!cfg.foldScope || pendingFolds) return;
      const live = /* @__PURE__ */ new Set([
        ...lineParents().map((p) => p.key),
        ...paragraphs.values()
      ]);
      const heads = pruneFolds(kids().map(info), folded);
      folded = /* @__PURE__ */ new Set([...heads, ...[...folded].filter((key3) => live.has(key3))]);
      setFolds(cfg.foldScope, folded, { preserveParagraphs: !cfg.paragraphFolds });
    };
    let foldBtn = null;
    function applyFolds(restoreKey) {
      const list = kids();
      const plan = foldPlan(list.map(info), folded);
      list.forEach((c, i) => {
        c.classList.toggle("fold-hid", plan[i].hidden);
        if (plan[i].key && plan[i].count) {
          c.dataset.fold = plan[i].folded ? "1" : "0";
          c.dataset.fk = plan[i].key;
        } else {
          delete c.dataset.fold;
          delete c.dataset.fk;
        }
      });
      planParagraphs(list, restoreKey);
      ed.querySelectorAll("[data-lk]").forEach((li) => {
        delete li.dataset.lk;
        delete li.dataset.lf;
      });
      ed.querySelectorAll(".li-fold-c").forEach((l) => l.classList.remove("li-fold-c"));
      for (const entry of lineParents()) {
        restoreKey?.(entry);
        const { li, lists, key: key3 } = entry;
        const on = folded.has(key3);
        li.dataset.lk = key3;
        li.dataset.lf = on ? "1" : "0";
        lists.forEach((l) => l.classList.toggle("li-fold-c", on));
      }
      if (foldBtn) {
        const keys = list.filter((node2) => node2.dataset.fk);
        foldBtn.hidden = keys.length === 0;
        const all = keys.length > 0 && keys.every((node2) => node2.dataset.fold === "1");
        foldBtn.setAttribute("aria-pressed", String(all));
        foldBtn.textContent = all ? "모두 펼치기" : "모두 접기";
      }
    }
    const toggleFold = (h, to) => {
      const k = h.dataset.fk;
      if (!k) return;
      const on = to ?? !folded.has(k);
      setFold(k, on);
      applyFolds();
      persistFolds();
      rememberParagraphFolds();
      if (on) {
        const r = document.createRange();
        r.selectNodeContents(h);
        r.collapse(false);
        const s = getSelection();
        if (!ed.contains(s.anchorNode) || closest(".fold-hid")) {
          s.removeAllRanges();
          s.addRange(r);
        }
      }
    };
    const listItems = (list) => [...list.querySelectorAll("li")].map((li) => {
      let depth = 0;
      for (let up = li.parentElement?.closest("li"); up && list.contains(up); up = up.parentElement?.closest("li")) depth++;
      return JSON.stringify([depth, rawOwnText(li), ...lineFiles(li)]);
    });
    let hiddenSnap = [];
    const takeSnap = () => {
      hiddenSnap = [
        ...[...ed.querySelectorAll(".li-fold-c")].map((node2) => ({ node: node2, items: listItems(node2) })),
        ...[...hiddenParagraphs].map(([node2, owners]) => ({
          node: node2,
          items: [paragraphItem(node2, lineFiles(node2))],
          owners: [...owners].map((owner) => owner.dataset.fk)
        }))
      ];
    };
    const hiddenLost = () => hiddenSnap.filter(({ node: node2, items, owners }) => {
      if (!ed.contains(node2)) return true;
      if (owners) return paragraphItem(node2, lineFiles(node2)) !== items[0];
      const have = /* @__PURE__ */ new Map();
      for (const k of listItems(node2)) have.set(k, (have.get(k) || 0) + 1);
      return items.some((k) => {
        const n = have.get(k) || 0;
        have.set(k, n - 1);
        return n <= 0;
      });
    });
    let goodMd = last;
    let goodTimer = 0;
    function rememberParagraphFolds() {
      if (!cfg.paragraphFolds) return;
      clearTimeout(goodTimer);
      takeSnap();
      goodMd = htmlToMd(ed);
    }
    const noteGood = () => {
      clearTimeout(goodTimer);
      goodTimer = setTimeout(() => {
        if (!composing && !hiddenLost().length) goodMd = htmlToMd(ed);
      }, 250);
    };
    function revertLost(lost) {
      clearTimeout(goodTimer);
      clearTimeout(timer3);
      timer3 = null;
      const gone = new Set(lost.filter(({ owners }) => !owners).map(({ items }) => JSON.stringify(items)));
      for (const { owners } of lost) owners?.forEach((key3) => setFold(key3, false));
      loadInto(ed, goodMd ?? last, cfg.fileUrl, cfg.journalExcerpt);
      noteTables.clearHistory();
      noteTables.refresh();
      markEmpty();
      applyFolds();
      for (const p of lineParents()) if (folded.has(p.key) && p.lists.some((l) => gone.has(JSON.stringify(listItems(l))))) toggleLine(p.li, false);
      takeSnap();
      if (lost.some(({ owners }) => owners)) persistFolds();
      toast("접힌 하위 줄이 사라지는 변경이라 되돌리고 펼쳤어요. 다시 선택해 편집하세요.", { ms: 5e3 });
      schedule();
    }
    function checkHidden() {
      if (composing) return true;
      const lost = hiddenLost();
      if (!lost.length) {
        if (hiddenParagraphs.size) rememberParagraphFolds();
        else {
          takeSnap();
          noteGood();
        }
        return true;
      }
      revertLost(lost);
      return false;
    }
    const toggleLine = (li, to) => {
      const k = li.dataset.lk;
      if (!k) return;
      const on = to ?? !folded.has(k);
      setFold(k, on);
      applyFolds();
      persistFolds();
      takeSnap();
      goodMd = htmlToMd(ed);
      const s = getSelection();
      if (on && s?.rangeCount && li.querySelector(".li-fold-c") && !ed.contains(s.anchorNode)) return;
      if (on && s?.anchorNode && [...li.querySelectorAll(".li-fold-c")].some((l) => l.contains(s.anchorNode))) {
        const r = document.createRange();
        r.setStartBefore(li.querySelector(".li-fold-c"));
        r.collapse(true);
        s.removeAllRanges();
        s.addRange(r);
      }
    };
    const foldAll = () => {
      const heads = kids().filter((c) => c.dataset.fk);
      const allOn = heads.length && heads.every((h) => h.dataset.fold === "1");
      heads.forEach((h) => setFold(h.dataset.fk, !allOn));
      applyFolds();
      persistFolds();
      rememberParagraphFolds();
    };
    const foldAtCaret = (to) => {
      const n = getSelection().anchorNode;
      const e = n && (n.nodeType === 3 ? n.parentElement : n);
      const line = e && ed.contains(e) ? e.closest("li[data-lk]") : null;
      if (line && ed.contains(line)) {
        toggleLine(line, to);
        return;
      }
      let top = e && ed.contains(e) ? e : null;
      while (top && top.parentElement !== ed) top = top.parentElement;
      if (!top) return;
      if (paragraphs.has(top)) {
        toggleFold(top, to);
        return;
      }
      const i = ownerHeading(kids().map(info), kids().indexOf(top));
      if (i >= 0) toggleFold(kids()[i], to);
    };
    if (cfg.foldScope) getFolds(cfg.foldScope).then((s) => {
      const pending2 = pendingFolds;
      pendingFolds = null;
      folded = s;
      for (const [key3, on] of pending2) setFold(key3, on);
      let upgraded = false;
      applyFolds(({ key: key3, legacyKey }) => {
        if (key3 === legacyKey || !folded.delete(legacyKey)) return;
        if (!pending2.has(key3)) folded.add(key3);
        upgraded = true;
      });
      if (upgraded || pending2.size) setFolds(cfg.foldScope, folded, { preserveParagraphs: !cfg.paragraphFolds });
      takeSnap();
    });
    const noteTables = bindNoteTables(ed, () => {
      applyFolds();
      schedule();
      cfg.onExcelChanged?.();
    }, {
      documentMarkdown: cfg.documentMarkdown || (() => htmlToMd(ed)),
      commitDocument: cfg.commitExcelDocument,
      documentHistory: cfg.excelDocumentHistory,
      ribbonHost: excelRibbonHost,
      viewKey: cfg.tableViewKey || cfg.draftKey
    });
    noteTables.refresh();
    cleanups.push(noteTables.destroy);
    const fmt = mountFormatBar(ed, bar2, {
      compact: cfg.compact,
      schedule,
      lineAction,
      insertTable: noteTables.insert,
      fold: foldAtCaret,
      cleanups
    });
    cleanups.push(registerNoteMenu(ed, { fmt, noteTables, schedule }));
    foldBtn = el3("button", "nb txt fold-all", "모두 접기");
    foldBtn.type = "button";
    foldBtn.hidden = true;
    foldBtn.title = "제목 아래 내용을 모두 접거나 펼치기 · Ctrl+Shift+[ / ]";
    foldBtn.setAttribute("aria-pressed", "false");
    foldBtn.addEventListener("mousedown", (e) => e.preventDefault());
    foldBtn.addEventListener("click", foldAll);
    bar2.insertBefore(foldBtn, fmt.shortcutSwitch);
    if (!cfg.compact && !cfg.shared) bar2.append(status);
    const imagesOf = (dt) => [...dt?.files || []].filter((f) => f.type.startsWith("image/"));
    const notePaste = createNotePaste({ ed, fileUrl: cfg.fileUrl, upload: cfg.upload, noteTables, setStatus, schedule, applyFolds });
    cleanups.push(notePaste.destroy);
    let composing = false;
    if (cfg.upload) {
      const insertPhoto = el3("button", "nb txt", "이미지 삽입");
      insertPhoto.type = "button";
      const picker = el3("input");
      picker.type = "file";
      picker.accept = "image/png,image/jpeg,image/gif,image/webp,image/bmp";
      picker.multiple = true;
      picker.hidden = true;
      bar2.insertBefore(insertPhoto, foldBtn);
      bar2.append(picker);
      let lastCaret = null;
      let pendingCaret = null;
      ed.addEventListener("focusout", () => {
        lastCaret = notePaste.bookmark();
      });
      insertPhoto.addEventListener("mousedown", () => {
        if (document.activeElement === ed) lastCaret = notePaste.bookmark();
      });
      insertPhoto.addEventListener("click", () => {
        if (composing) return;
        pendingCaret = document.activeElement === ed ? notePaste.bookmark() : lastCaret;
        if (!pendingCaret) {
          toast("본문에서 이미지를 넣을 위치를 선택해 주세요.");
          return;
        }
        picker.value = "";
        picker.click();
      });
      picker.addEventListener("cancel", () => {
        pendingCaret = null;
      });
      picker.addEventListener("change", (e) => {
        const target = pendingCaret;
        pendingCaret = null;
        const files = imagesOf(picker);
        picker.value = "";
        if (files.length && target?.restore()) notePaste.pasteFiles(files, () => guardFolded(e, selectionRange(), true));
      });
    }
    ed.addEventListener("compositionstart", () => {
      composing = true;
      const range = selectionRange();
      const hit = range && !range.collapsed ? foldedOwners(range) : /* @__PURE__ */ new Set();
      if (!hit.size) return;
      getSelection().collapse(range.startContainer, range.startOffset);
      revealFolded(hit);
    });
    ed.addEventListener("compositionend", () => {
      composing = false;
      queueMicrotask(() => {
        applyFolds();
        checkHidden();
      });
    });
    ed.addEventListener("paste", async (e) => {
      e.preventDefault();
      const clip = e.clipboardData;
      const text = clip.getData("text/plain");
      const html = clip.getData("text/html");
      const bitmaps = text.trim() || composing ? [] : imagesOf(clip);
      const plan = composing ? null : planPaste({ html, text, keepSingleExcelCell: true, notePictures: true });
      const range = selectionRange();
      const parent = paragraphAt(range?.startContainer);
      const blockPaste = plan?.kind === "table" || (plan?.kind === "doc" ? !isInlineDoc(plan.block) : /[\r\n]/.test(text));
      if (blockPaste && parent?.dataset.fold === "1" && guardFolded(e, range, true)) return;
      if (plan?.kind === "table") {
        noteTables.pasteBlock(plan.block, plan.via);
        return;
      }
      const doc = plan?.kind === "doc" ? await notePaste.pasteDoc(plan.block, () => guardFolded(e, selectionRange(), true), bitmaps.length > 0) : null;
      if (doc?.done) return;
      if (bitmaps.length) {
        await notePaste.pasteFiles(bitmaps, () => guardFolded(e, selectionRange(), true));
        return;
      }
      if (text) {
        run("insertText", text);
        schedule();
      } else if (doc?.notes.length) {
        toast(doc.notes[0], { error: true });
      }
    });
    const dragScope = cfg.documentMarkdown || ed;
    const isPhotoMove = () => photoDrag?.scope === dragScope;
    ed.addEventListener("dragstart", (e) => {
      if (composing || !e.target.matches("img[data-file]") || e.target.closest('[contenteditable="false"]')) return;
      selectPhoto(e.target);
      e.dataTransfer.clearData();
      e.dataTransfer.setData("text/html", e.target.outerHTML);
      e.dataTransfer.effectAllowed = "move";
      photoDrag = { image: e.target, editor: ed, scope: dragScope };
      hideBar(true);
    });
    const clearPhotoDrag = () => {
      if (photoDrag?.editor === ed) photoDrag = null;
    };
    const guardOutsideDrop = (e) => {
      if (photoDrag?.editor === ed && !e.target.closest(".note-editor")) e.preventDefault();
    };
    document.addEventListener("dragend", clearPhotoDrag, true);
    document.addEventListener("drop", guardOutsideDrop, true);
    cleanups.push(() => {
      document.removeEventListener("dragend", clearPhotoDrag, true);
      document.removeEventListener("drop", guardOutsideDrop, true);
      clearPhotoDrag();
    });
    const dropRange = (e) => {
      if (composing || !isPhotoPosition(e.target)) return null;
      const range = document.caretRangeFromPoint(e.clientX, e.clientY);
      return range && ed.contains(range.startContainer) && isPhotoPosition(range.startContainer) ? range : null;
    };
    ed.addEventListener("dragover", (e) => {
      if (photoDrag) {
        if (!isPhotoMove() || !dropRange(e)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = "none";
        }
        return;
      }
      if ([...e.dataTransfer.items].some((item) => item.kind === "file" && item.type.startsWith("image/"))) e.preventDefault();
    });
    ed.addEventListener("drop", async (e) => {
      if (photoDrag) {
        const range2 = dropRange(e);
        if (!isPhotoMove() || !range2 || !photoDrag.editor.contains(photoDrag.image)) e.preventDefault();
        else guardFolded(e, range2);
        return;
      }
      const imgs = imagesOf(e.dataTransfer);
      if (!imgs.length) return;
      e.preventDefault();
      const range = dropRange(e);
      if (!range) return;
      ed.focus({ preventScroll: true });
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      await notePaste.pasteFiles(imgs, () => guardFolded(e, selectionRange(), true));
    });
    const ib = el3("div", "imgbar");
    ib.setAttribute("role", "toolbar");
    ib.setAttribute("aria-label", "이미지 크기");
    ib.hidden = true;
    const ibChips = /* @__PURE__ */ new Map();
    for (const [v, label] of WIDTH_CHOICES) {
      const b = el3("button", "chip", label);
      b.type = "button";
      b.title = v === "auto" ? "본문 폭에 맞춰 자동" : v === "small" ? `소형 ${SMALL_PX}px` : v === "orig" ? "원본 크기" : `${v}px 고정`;
      b.addEventListener("mousedown", (e) => e.preventDefault());
      b.addEventListener("click", () => setWidth(v));
      ibChips.set(v, b);
      ib.append(b);
    }
    const num = el3("input", "imgnum");
    num.type = "number";
    num.min = String(MIN_W);
    num.max = "2400";
    num.step = "10";
    num.setAttribute("aria-label", "이미지 너비 (px)");
    num.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        setWidth(String(clampWidth(num.value)));
        ed.focus();
      }
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        hideBar(true);
        ed.focus();
      }
    });
    num.addEventListener("change", () => num.value && setWidth(String(clampWidth(num.value))));
    const dims = el3("span", "imgdim", "");
    ib.append(num, el3("span", "imgdim", "px"), dims);
    const handle = el3("button", "imgrz");
    handle.type = "button";
    handle.hidden = true;
    handle.title = "끌어서 크기 조절";
    handle.setAttribute("aria-label", "이미지 크기 끌어서 조절");
    root.append(ib, handle);
    let img = null;
    let pinned = false;
    let hideT = null;
    const modeOf = (i) => i.dataset.w || "auto";
    function placeBar() {
      if (!img || !img.isConnected) return hideBar(true);
      const r = root.getBoundingClientRect();
      const b = img.getBoundingClientRect();
      ib.style.left = Math.max(4, Math.min(b.left - r.left, r.width - ib.offsetWidth - 4)) + "px";
      const above = b.top - r.top - ib.offsetHeight - 8;
      ib.style.top = (above >= 4 ? above : b.bottom - r.top + 8) + "px";
      handle.style.left = b.right - r.left - 9 + "px";
      handle.style.top = b.bottom - r.top - 9 + "px";
    }
    function paintBar() {
      const m = modeOf(img);
      for (const [v, b] of ibChips) b.setAttribute("aria-pressed", String(v === m));
      num.value = String(/^\d+$/.test(m) ? m : Math.round(img.getBoundingClientRect().width));
      dims.textContent = img.naturalWidth ? `원본 ${img.naturalWidth}×${img.naturalHeight}` : "";
    }
    function showBar(target, pin = false) {
      clearTimeout(hideT);
      if (pin) pinned = true;
      img = target;
      ib.hidden = false;
      handle.hidden = false;
      paintBar();
      placeBar();
      if (!target.complete) target.addEventListener("load", () => {
        if (img === target) {
          paintBar();
          placeBar();
        }
      }, { once: true });
    }
    function hideBar(force = false) {
      if (pinned && !force) return;
      clearTimeout(hideT);
      pinned = false;
      ib.hidden = true;
      handle.hidden = true;
      img = null;
    }
    const hideSoon = () => {
      clearTimeout(hideT);
      hideT = setTimeout(() => {
        if (!ib.matches(":hover") && !handle.matches(":hover") && !ib.contains(document.activeElement)) hideBar();
      }, 260);
    };
    function setWidth(v, quiet = false) {
      if (!img) return;
      if (v === "auto") {
        delete img.dataset.w;
        img.style.width = "";
      } else if (v === "orig") {
        img.dataset.w = "orig";
        img.style.width = "";
      } else if (v === "small") {
        img.dataset.w = "small";
        img.style.width = imgCssWidth("small");
      } else {
        const w = String(clampWidth(v));
        img.dataset.w = w;
        img.style.width = w + "px";
      }
      if (!img.getAttribute("style")) img.removeAttribute("style");
      paintBar();
      placeBar();
      if (!quiet) schedule();
    }
    ed.addEventListener("mouseover", (e) => {
      if (pinned || isPhotoMove()) return;
      if (e.target.tagName === "IMG") showBar(e.target);
      else hideSoon();
    });
    ed.addEventListener("mouseleave", hideSoon);
    ib.addEventListener("mouseleave", hideSoon);
    function selectPhoto(image) {
      ed.focus({ preventScroll: true });
      const range = document.createRange();
      range.selectNode(image);
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
    }
    ed.addEventListener("click", (e) => {
      if (e.target.matches("img[data-file]") && !e.target.closest('[contenteditable="false"]') && !e.shiftKey) {
        selectPhoto(e.target);
        showBar(e.target, true);
      } else if (pinned) hideBar(true);
    });
    handle.addEventListener("pointerdown", (e) => {
      if (!img) return;
      e.preventDefault();
      handle.setPointerCapture(e.pointerId);
      const target = img;
      const x0 = e.clientX;
      const w0 = target.getBoundingClientRect().width;
      const cs = getComputedStyle(ed);
      const maxW = Math.max(MIN_W, ed.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
      const move = (ev) => {
        const w = Math.max(MIN_W, Math.min(maxW, Math.round((w0 + ev.clientX - x0) / 10) * 10));
        target.dataset.w = String(w);
        target.style.width = w + "px";
        paintBar();
        placeBar();
      };
      const up = () => {
        handle.removeEventListener("pointermove", move);
        handle.removeEventListener("pointerup", up);
        handle.removeEventListener("pointercancel", up);
        pinned = true;
        schedule();
      };
      handle.addEventListener("pointermove", move);
      handle.addEventListener("pointerup", up);
      handle.addEventListener("pointercancel", up);
    });
    const onSel = () => {
      if (isPhotoMove()) return;
      const s = getSelection();
      if (!s.rangeCount || !ed.contains(s.anchorNode)) return;
      const r = s.getRangeAt(0);
      const n = r.startContainer === r.endContainer && r.endOffset - r.startOffset === 1 ? r.startContainer.childNodes[r.startOffset] : null;
      if (n && n.tagName === "IMG") showBar(n, true);
      else if (pinned && !ib.contains(document.activeElement)) hideBar(true);
    };
    document.addEventListener("selectionchange", onSel);
    cleanups.push(() => document.removeEventListener("selectionchange", onSel));
    const onScroll = () => img && placeBar();
    window.addEventListener("resize", onScroll);
    cleanups.push(() => window.removeEventListener("resize", onScroll));
    const foldableHeading = "h1[data-fk],h2[data-fk],h3[data-fk]";
    const onHeadingChevron = (e) => e.target.matches(foldableHeading) && e.offsetX < 16;
    const paragraphAt = (node2) => {
      const el4 = node2?.nodeType === Node.ELEMENT_NODE ? node2 : node2?.parentElement;
      const parent = el4?.closest("div[data-fk],p[data-fk]");
      return paragraphs.has(parent) ? parent : null;
    };
    const onParagraphChevron = (e) => {
      if (!paragraphs.has(e.target)) return false;
      const left = parseFloat(getComputedStyle(e.target, "::before").left);
      return e.offsetX >= left && e.offsetX < left + 14;
    };
    ed.addEventListener("click", (e) => {
      const t = e.target;
      const link = t.closest?.("a[data-md]");
      if (link && journalSourceLink.test(link.getAttribute("href") || "")) {
        e.preventDefault();
        location.hash = link.getAttribute("href");
        return;
      }
      if (link && (e.ctrlKey || e.metaKey) && LINK_HREF.test(link.getAttribute("href") || "")) {
        e.preventDefault();
        window.GPTEditor.openExternalLink(link.href);
        return;
      }
      if (t.matches("li[data-m]") && e.offsetX >= -24 && e.offsetX < 0) {
        t.dataset.m = t.dataset.m === "x" ? " " : "x";
        schedule();
      } else if (e.detail <= 1 && t.matches("li[data-lk]") && e.offsetX >= -48 && e.offsetX < -24) {
        toggleLine(t);
      } else if (e.detail <= 1 && (onHeadingChevron(e) || onParagraphChevron(e))) {
        toggleFold(t);
      }
    });
    const selectionRange = () => {
      const sel = getSelection();
      return sel?.rangeCount && ed.contains(sel.anchorNode) ? sel.getRangeAt(0) : null;
    };
    function foldedOwners(range, paragraph = false) {
      const owners = /* @__PURE__ */ new Set();
      if (!range) return owners;
      const hit = [...ed.querySelectorAll(".li-fold-c")].filter((l) => range.intersectsNode(l));
      for (const [child, parents] of hiddenParagraphs) {
        if (range.intersectsNode(child)) parents.forEach((parent) => owners.add(parent));
      }
      if (paragraph) {
        const node2 = range.startContainer;
        const parent = paragraphAt(node2);
        if (parent?.dataset.fold === "1") owners.add(parent);
        const li = (node2.nodeType === 1 ? node2 : node2.parentElement)?.closest("li[data-lf='1']");
        if (li && ed.contains(li)) {
          const after = document.createRange();
          after.setStart(range.startContainer, range.startOffset);
          after.setEndAfter(li.lastChild);
          for (const l of li.querySelectorAll(":scope > .li-fold-c")) if (after.intersectsNode(l) && !hit.includes(l)) hit.push(l);
        }
      }
      hit.forEach((list) => owners.add(list.parentElement));
      return owners;
    }
    function revealFolded(owners) {
      if (!owners.size) return false;
      for (const node2 of owners) {
        if (node2.matches("li")) toggleLine(node2, false);
        else toggleFold(node2, false);
      }
      toast("접힌 하위 줄이 있어 펼쳤어요. 다시 선택해 편집하세요.", { ms: 4500 });
      return true;
    }
    function guardFolded(e, range, paragraph = false) {
      const owners = foldedOwners(range, paragraph);
      if (!owners.size) return false;
      e.preventDefault();
      e.stopImmediatePropagation();
      return revealFolded(owners);
    }
    ed.addEventListener("beforeinput", (e) => {
      const t = e.inputType;
      if (e.isComposing || t === "insertCompositionText" || !/^(delete|insertFromPaste|insertFromDrop|insertReplacementText|insertText|insertLineBreak|insertParagraph|insertFromYank)/.test(t)) return;
      const target = e.getTargetRanges?.()[0];
      let range = selectionRange();
      if (target) {
        range = document.createRange();
        range.setStart(target.startContainer, target.startOffset);
        range.setEnd(target.endContainer, target.endOffset);
      }
      if (isPhotoMove() && t === "deleteByDrag") {
        const source = photoDrag.image;
        const moved = range?.cloneContents();
        if (photoDrag.editor !== ed || !range?.intersectsNode(source) || moved.textContent || moved.querySelectorAll("img").length !== 1 || moved.querySelector("ul, ol, br")) {
          e.preventDefault();
          return;
        }
      }
      if (isPhotoMove() && t === "insertFromDrop" && photoDrag.image.isConnected) {
        e.preventDefault();
        return;
      }
      guardFolded(e, range, t === "insertParagraph" || t === "insertLineBreak");
    }, true);
    for (const type of ["paste", "cut"]) ed.addEventListener(type, (e) => {
      guardFolded(e, selectionRange());
    }, true);
    ed.addEventListener("mousedown", (e) => {
      const line = e.detail >= 2 && e.target.closest?.("li");
      if (e.detail >= 2 && (line && ed.contains(line) && line.dataset.lk || paragraphAt(e.target)) && !e.target.closest("a[data-md],[data-raw]")) e.preventDefault();
    });
    ed.addEventListener("dblclick", (e) => {
      const line = e.target.closest?.("li");
      if (line && ed.contains(line) && line.dataset.lk && !e.target.closest("a[data-md],[data-raw]")) {
        e.preventDefault();
        toggleLine(line);
        return;
      }
      const block = paragraphAt(e.target) || e.target.closest(foldableHeading);
      if (block?.parentElement !== ed || e.target.closest("a[data-md],[data-raw]") || onHeadingChevron(e) || onParagraphChevron(e)) return;
      e.preventDefault();
      toggleFold(block);
    });
    let enterFromItem = null;
    ed.addEventListener("keydown", (e) => {
      enterFromItem = null;
      if (e.isComposing || e.keyCode === 229) return;
      const sourceHref = e.target.closest?.("a[data-md]")?.getAttribute("href") || "";
      if (e.key === "Enter" && journalSourceLink.test(sourceHref)) {
        e.preventDefault();
        location.hash = sourceHref;
        return;
      }
      if (e.key === "Escape" && !ib.hidden) {
        hideBar(true);
        return;
      }
      const stamp = cfg.dateTimeShortcuts && e.target === ed && !composing && dateTimeAction(e, editorKeys.on);
      if (stamp) {
        const selection2 = getSelection();
        if (!selection2?.rangeCount || !ed.contains(selection2.anchorNode) || !ed.contains(selection2.focusNode)) return;
        const range = selection2.getRangeAt(0);
        if ([...ed.querySelectorAll('[contenteditable="false"]')].some((block) => range.intersectsNode(block))) return;
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat) {
          const { anchorNode, anchorOffset, focusNode, focusOffset } = selection2;
          selection2.removeAllRanges();
          selection2.setBaseAndExtent(anchorNode, anchorOffset, focusNode, focusOffset);
          if (run("insertText", dateTimeText(stamp)) && selection2.isCollapsed && ed.contains(selection2.anchorNode)) {
            const { anchorNode: endNode, anchorOffset: endOffset } = selection2;
            selection2.removeAllRanges();
            selection2.collapse(endNode, endOffset);
          }
        }
        return;
      }
      const headingOne = (e.ctrlKey || e.metaKey) && e.altKey && (e.code === "Digit1" || e.key === "1");
      const action = headingOne ? null : keyAction(e, editorKeys.on);
      if (["indent", "outdent", "bullet", "cycle", "done", "star", "up", "down"].includes(action)) {
        e.preventDefault();
        lineAction(action);
        return;
      }
      if (action === "enter") enterFromItem = closest("li");
      if (action === "highlight") {
        e.preventDefault();
        fmt.toggleHighlight();
        schedule();
        fmt.sync();
        return;
      }
      fmt.handleKey(e);
    });
    ed.addEventListener("input", (e) => {
      if (e.inputType === "insertParagraph" && enterFromItem) {
        const item = closest("li");
        if (item && item !== enterFromItem) delete item.dataset.m;
      }
      enterFromItem = null;
      schedule();
      cfg.onExcelChanged?.();
      applyFolds();
      checkHidden();
      if (img) placeBar();
    });
    if (cfg.autoLink) cleanups.push(bindAutoLink(ed));
    cleanups.push(bindArrows(ed));
    ed.addEventListener("blur", save);
    const onHide = () => {
      save();
    };
    window.addEventListener("pagehide", onHide);
    cleanups.push(() => window.removeEventListener("pagehide", onHide));
    ed.addEventListener("scroll", onScroll);
    root.append(bar2, excelRibbonHost, ed);
    if (cfg.compact && !cfg.shared) root.append(status);
    markEmpty();
    applyFolds();
    return {
      el: root,
      toolbar: bar2,
      excelToolbar: excelRibbonHost,
      refreshExcelViews: noteTables.refreshViews,
      flush: save,
      getMd: () => htmlToMd(ed),
      // Replace the text from outside (another view saved). The caller decides when it is safe (not typing).
      setMd(md) {
        notePaste.invalidate();
        noteTables.clearHistory();
        loadInto(ed, md || "", cfg.fileUrl, cfg.journalExcerpt);
        noteTables.refresh();
        last = htmlToMd(ed);
        hideBar(true);
        markEmpty();
        applyFolds();
        takeSnap();
        goodMd = last;
        setStatus("");
      },
      // Take the text another view saved, unless the user is typing here.
      syncFrom(md) {
        if (this.isBusy()) return;
        if ((md || "") !== htmlToMd(ed)) this.setMd(md);
      },
      // A shared note's document queue owns failures across columns and merges.
      isBusy: () => ed.contains(document.activeElement) || ib.contains(document.activeElement) || composing || timer3 !== null || pending > 0 || !cfg.shared && saveFailed,
      contains: (n) => root.contains(n),
      focus: () => ed.focus(),
      destroy() {
        clearTimeout(timer3);
        clearTimeout(goodTimer);
        clearTimeout(hideT);
        cleanups.forEach((f) => f());
      }
    };
  }

  // web/js/note-column-layout.js
  var BOUNDARY = "<!-- column -->";
  var ROW_BOUNDARY = "<!-- row -->";
  var MAX_COLUMNS = 4;
  var MAX_ROWS2 = 6;
  var ENDING = /(?:\r\n|\r|\n)$/;
  var BEGINNING = /^(?:\r\n|\r|\n)/;
  var isRowSeparator = (separator2) => separator2.startsWith(ROW_BOUNDARY);
  function splitColumns(md) {
    const { blocks: blocks2, eol, pre } = segment(md);
    const parts = [];
    const separators = [];
    let pos = pre.length;
    let start = 0;
    let inRow = 1;
    let rows = 1;
    for (const block of blocks2) {
      const column = block.kind === "comment" && block.src === BOUNDARY && inRow < MAX_COLUMNS;
      const row = block.kind === "comment" && block.src === ROW_BOUNDARY && rows < MAX_ROWS2;
      if (column || row) {
        parts.push(md.slice(start, pos));
        const following = BEGINNING.exec(block.gap)?.[0] || "";
        separators.push(block.src + following);
        start = pos + block.src.length + following.length;
        if (row) {
          rows++;
          inRow = 1;
        } else inRow++;
      }
      pos += block.src.length + block.gap.length;
    }
    parts.push(md.slice(start));
    return { parts, separators, eol };
  }
  function joinColumns({ parts, separators, eol }) {
    let md = parts[0];
    separators.forEach((separator2, i) => {
      if (md && !ENDING.test(md)) md += eol;
      md += separator2;
      const next = parts[i + 1];
      if (next && !ENDING.test(separator2)) md += eol;
      md += next;
    });
    return md;
  }
  function rowsOf2(separators) {
    const rows = [[0]];
    separators.forEach((separator2, i) => {
      if (isRowSeparator(separator2)) rows.push([i + 1]);
      else rows.at(-1).push(i + 1);
    });
    return rows;
  }
  var rowIndexOf = (rows, index) => rows.findIndex((row) => row.includes(index));
  var kinds3 = (separators) => separators.map((s) => isRowSeparator(s) ? "r" : "c").join("");
  function verified(proposal) {
    const split = splitColumns(joinColumns(proposal));
    const ok2 = split.parts.length === proposal.parts.length && kinds3(split.separators) === kinds3(proposal.separators);
    return ok2 ? proposal : null;
  }
  function insertColumn(document2, index, side) {
    const rows = rowsOf2(document2.separators);
    if (rows[rowIndexOf(rows, index)].length >= MAX_COLUMNS) return null;
    const parts = [...document2.parts];
    const separators = [...document2.separators];
    parts.splice(side === "left" ? index : index + 1, 0, "");
    separators.splice(index, 0, BOUNDARY + document2.eol);
    return verified({ ...document2, parts, separators });
  }
  function addRowBelow(document2, row) {
    const rows = rowsOf2(document2.separators);
    if (rows.length >= MAX_ROWS2) return null;
    const last = rows[row].at(-1);
    const parts = [...document2.parts];
    const separators = [...document2.separators];
    parts.splice(last + 1, 0, "");
    separators.splice(last, 0, ROW_BOUNDARY + document2.eol);
    return verified({ ...document2, parts, separators });
  }
  var hasText = (text) => text.trim() !== "";
  function mergeText(first, second, eol) {
    if (!hasText(first)) return second;
    if (!hasText(second)) return first;
    let trailing = 0;
    for (let rest = first; ENDING.test(rest); trailing++) rest = rest.replace(ENDING, "");
    return first + eol.repeat(Math.max(0, 2 - trailing)) + second;
  }
  function mergeTarget(separators, index) {
    const rows = rowsOf2(separators);
    const r = rowIndexOf(rows, index);
    const row = rows[r];
    const pos = row.indexOf(index);
    if (row.length > 1) return pos ? row[pos - 1] : row[1];
    return r ? rows[r - 1].at(-1) : rows[1]?.[0] ?? -1;
  }
  function deleteColumn(document2, index, mode) {
    if (document2.parts.length < 2) return null;
    const rows = rowsOf2(document2.separators);
    const row = rows[rowIndexOf(rows, index)];
    const parts = [...document2.parts];
    const separators = [...document2.separators];
    const target = mergeTarget(document2.separators, index);
    let merged = null;
    if (mode === "merge" && hasText(parts[index])) {
      merged = target < index ? mergeText(parts[target], parts[index], document2.eol) : mergeText(parts[index], parts[target], document2.eol);
      parts[target] = merged;
    }
    const marker = row.length > 1 ? row[0] === index ? index : index - 1 : index ? index - 1 : index;
    parts.splice(index, 1);
    separators.splice(marker, 1);
    const next = verified({ ...document2, parts, separators });
    return next && { ...next, target: merged === null ? -1 : target, merged };
  }
  var equalWidths = (count) => {
    const base = Math.floor(100 / count);
    return Array.from({ length: count }, (_, i) => base + Number(i < 100 % count));
  };
  var validRow = (widths, count) => Array.isArray(widths) && widths.length === count && widths.every((width) => Number.isInteger(width) && width > 0) && widths.reduce((sum, width) => sum + width, 0) === 100;
  function layoutFor(meta, shape) {
    const counts = Array.isArray(shape) ? shape : [shape];
    const mode = meta?.mode === "scroll" ? "scroll" : "fit";
    const stored = Array.isArray(meta?.rows) ? meta.rows : counts.length === 1 && meta?.widths ? [meta.widths] : [];
    const usable = stored.length === counts.length;
    return { mode, rows: counts.map((count, i) => usable && validRow(stored[i], count) ? [...stored[i]] : equalWidths(count)) };
  }
  function layoutMeta(layout) {
    if (layout.rows.length > 1) return { mode: layout.mode, rows: layout.rows.map((row) => [...row]) };
    return layout.rows[0].length > 1 ? { mode: layout.mode, widths: [...layout.rows[0]] } : { mode: layout.mode };
  }
  function resizePair(widths, index, left) {
    const total = widths[index] + widths[index + 1];
    const min = Math.min(10, Math.floor(total / 2));
    const next = [...widths];
    next[index] = Math.min(total - min, Math.max(min, Math.round(left)));
    next[index + 1] = total - next[index];
    return next;
  }
  function widthsAfterInsert(widths, pos, side) {
    const width = widths[pos];
    if (width < 2) return equalWidths(widths.length + 1);
    const added = Math.floor(width / 2);
    const kept = width - added;
    const next = [...widths];
    next.splice(pos, 1, ...side === "left" ? [added, kept] : [kept, added]);
    return next;
  }
  function widthsAfterDelete(widths, pos) {
    const next = [...widths];
    const heir = pos ? pos - 1 : 1;
    next[heir] += next[pos];
    next.splice(pos, 1);
    return next;
  }

  // web/js/note-columns.js
  var conflictedDrafts = /* @__PURE__ */ new Map();
  window.addEventListener("beforeunload", (event) => {
    if (!conflictedDrafts.size) return;
    event.preventDefault();
    event.returnValue = "";
  });
  var SVG_NS2 = "http://www.w3.org/2000/svg";
  var ICONS3 = {
    left: "M7.5 3h6v10h-6z M3.5 6v4 M1.5 8h4",
    right: "M2.5 3h6v10h-6z M12.5 6v4 M10.5 8h4",
    row: "M2.5 2.5h11v6h-11z M8 10.5v4 M6 12.5h4",
    remove: "M3 4.5h10 M6.5 4.5V3h3v1.5 M4.5 4.5l.6 8.5h5.8l.6-8.5 M7 7v4 M9 7v4"
  };
  var KEY_HELP = [
    ["Alt+Shift+←", "현재 단의 왼쪽에 단 추가"],
    ["Alt+Shift+→", "현재 단의 오른쪽에 단 추가"],
    ["Alt+Shift+↓", "현재 행 아래에 새 행 추가"],
    ["Alt+Shift+Delete", "현재 단 삭제"],
    ["Ctrl+Z", "방금 한 단·행 변경 되돌리기 (그 뒤에 입력하면 일반 실행 취소)"]
  ];
  function element5(tag, cls, text = "") {
    const node2 = document.createElement(tag);
    node2.className = cls;
    if (text) node2.textContent = text;
    return node2;
  }
  function chip(text, action) {
    const button4 = element5("button", "chip", text);
    button4.type = "button";
    button4.addEventListener("click", action);
    return button4;
  }
  function iconButton2(id, label, action) {
    const button4 = element5("button", "note-col-btn");
    button4.type = "button";
    button4.title = label;
    button4.setAttribute("aria-label", label);
    const svg3 = document.createElementNS(SVG_NS2, "svg");
    svg3.setAttribute("viewBox", "0 0 16 16");
    svg3.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(SVG_NS2, "path");
    path.setAttribute("d", ICONS3[id]);
    svg3.append(path);
    button4.append(svg3);
    button4.addEventListener("mousedown", (event) => event.preventDefault());
    button4.addEventListener("click", action);
    return button4;
  }
  var cloneLayout = (layout) => ({ mode: layout.mode, rows: layout.rows.map((row) => [...row]) });
  function mountNoteColumns(mountEditor2, cfg) {
    const { compact, content = "", draftKey, save, saveLayout } = cfg;
    const recoveredDraft = conflictedDrafts.get(draftKey);
    const root = element5("div", compact ? "rich compact note-layout" : "note-layout");
    const tools = element5("div", "note-layout-tools");
    const format = element5("div", "note-format-host");
    const drawer = compact ? null : element5("details", "note-tools-drawer");
    const drawerBody = compact ? null : element5("div", "note-tools-body");
    const excelTools = compact ? null : element5("div", "note-excel-tools");
    const summary = compact ? null : element5("summary", "", "편집 도구");
    if (drawer) {
      root.classList.add("note-workspace");
      root.dataset.editContext = "text";
      drawerBody.append(tools, format, excelTools);
      drawer.append(summary, drawerBody);
      drawer.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && !event.isComposing && event.keyCode !== 229) {
          event.preventDefault();
          drawer.open = false;
          summary.focus();
        }
      });
      root.addEventListener("focusin", (event) => {
        if (!event.target.closest(".note-editor")) return;
        const table = !!event.target.closest("[data-excel-visible]");
        root.dataset.editContext = table ? "table" : "text";
        summary.textContent = table ? "표 편집 도구" : "편집 도구";
        if (table) drawer.open = true;
      });
    }
    const viewport = element5("div", "note-column-viewport");
    const stack = element5("div", "note-column-stack");
    const status = element5("span", "jstatus note-layout-status");
    status.setAttribute("role", "status");
    const retry = chip("다시 저장", async () => {
      if (conflict) {
        try {
          const draft = getMd();
          await navigator.clipboard.writeText(draft);
          const latest = await cfg.loadLatest();
          if (disposed || !conflict || draft !== getMd()) return;
          conflictedDrafts.delete(draftKey);
          setMd(latest.content, latest.revision, latest.layout);
          updateStatus("초안을 복사하고 최신 본문을 불러왔어요");
        } catch (error2) {
          toast(`초안을 복사하거나 본문을 불러오지 못했어요 · ${error2.message}`, { error: true });
        }
        return;
      }
      if (documentError) saveDocument().catch(() => {
      });
      if (layoutError) persistLayout();
    });
    retry.hidden = true;
    viewport.append(stack);
    if (drawer) root.append(viewport, drawer);
    else root.append(tools, format, viewport);
    let source = splitColumns(recoveredDraft ?? content);
    let layout = layoutFor(cfg.layout, rowsOf2(source.separators).map((row) => row.length));
    let currentColumn = 0;
    let last = content;
    let revision = cfg.revision;
    let documentChain = Promise.resolve();
    let layoutChain = Promise.resolve();
    let pending = 0;
    let lastLayout = null;
    let conflict = recoveredDraft !== void 0;
    let documentError = conflict;
    let layoutError = false;
    let columns = [];
    let scopeCount = 0;
    let disposed = false;
    const undoStack = [];
    const excelUndo = [];
    const excelRedo = [];
    function focusExcel(location3) {
      if (!location3) {
        root.querySelector(".note-editor")?.focus();
        return;
      }
      const block = root.querySelector(`[data-excel-id="${CSS.escape(location3.tableId)}"]`);
      if (location3.clearSelection && block?._excelRestoreFocus) {
        block._excelRestoreFocus(location3);
        return;
      }
      const target = block?.querySelector(`[data-excel-row="${CSS.escape(location3.rowId)}"][data-excel-column="${CSS.escape(location3.columnId)}"]`) || block?.querySelector("td");
      target?.focus();
    }
    function commitExcelDocument(next, { expected, location: location3 } = {}) {
      if (disposed || conflict || typeof next !== "string" || typeof expected !== "string" || expected !== getMd()) {
        updateStatus("본문이 바뀌었거나 저장 충돌이 있어 적용하지 않았어요. 패널을 다시 여세요.", true);
        return false;
      }
      if (next === expected) return true;
      const entry = { before: expected, after: next, layout: cloneLayout(layout), location: location3 };
      excelUndo.push(entry);
      if (excelUndo.length > 20) excelUndo.shift();
      excelRedo.length = 0;
      rebuild(next, entry.layout);
      focusExcel(location3);
      saveDocument().catch(() => {
      });
      return true;
    }
    function restoreExcelDocument(reverse) {
      const from = reverse ? excelUndo : excelRedo, to = reverse ? excelRedo : excelUndo;
      const entry = from.at(-1);
      if (!entry || conflict || getMd() !== (reverse ? entry.after : entry.before)) return false;
      from.pop();
      to.push(entry);
      rebuild(reverse ? entry.before : entry.after, entry.layout);
      focusExcel(entry.location);
      saveDocument().catch(() => {
      });
      return true;
    }
    root.addEventListener("keydown", (event) => {
      if (event.isComposing || event.keyCode === 229 || event.altKey || !(event.ctrlKey || event.metaKey) || event.target.closest?.(".note-excel-rich-field") || event.target.matches("input,textarea,select")) return;
      const key3 = event.key.toLowerCase();
      const undo2 = key3 === "z" && !event.shiftKey, redo = key3 === "y" || key3 === "z" && event.shiftKey;
      if ((undo2 || redo) && restoreExcelDocument(undo2)) {
        event.preventDefault();
        event.stopPropagation();
      }
    }, true);
    function updateStatus(message, bad = false) {
      status.textContent = conflict ? "다른 곳에서 본문이 변경됐어요 · 초안은 아직 저장되지 않았어요" : documentError ? "본문 저장 실패" : layoutError ? "배치 저장 실패" : message;
      status.classList.toggle("error", documentError || layoutError || bad);
      retry.hidden = !(documentError || layoutError);
      retry.textContent = conflict ? "초안 복사 후 최신 본문 열기" : "다시 저장";
    }
    function presentSource() {
      return {
        ...source,
        parts: columns.map(({ editor, initial }, index) => {
          const value = editor.getMd();
          return value === initial ? source.parts[index] : value;
        })
      };
    }
    function getMd() {
      return joinColumns(presentSource());
    }
    function saveDocument() {
      const md = getMd();
      refreshExcelTableViews(stack);
      if (conflict) {
        conflictedDrafts.set(draftKey, md);
        return documentChain;
      }
      if (!pending && md === last) return documentChain;
      pending++;
      updateStatus("저장 중…");
      const result = documentChain.then(async () => {
        if (conflict) return;
        if (md !== last) revision = await save(md, revision);
        last = md;
        documentError = false;
        updateStatus(md === getMd() ? "저장됨" : "편집 중…");
      }).catch((error2) => {
        documentError = true;
        if (error2.status === 409 && draftKey && cfg.loadLatest) {
          conflict = true;
          conflictedDrafts.set(draftKey, getMd());
        }
        updateStatus("");
        throw error2;
      }).finally(() => {
        pending--;
      });
      documentChain = result.catch(() => {
      });
      return result;
    }
    function persistLayout() {
      cfg.draftChanged?.();
      if (!saveLayout) return;
      const next = layoutMeta(layout);
      const key3 = JSON.stringify(next);
      layoutChain = layoutChain.then(async () => {
        if (lastLayout !== key3) await saveLayout(next);
        lastLayout = key3;
        layoutError = false;
        updateStatus("배치 저장됨");
      }).catch(() => {
        layoutError = true;
        updateStatus("");
      });
    }
    const where = (index = currentColumn) => {
      const rows = rowsOf2(source.separators);
      const row = rowIndexOf(rows, index);
      return { rows, row, pos: rows[row].indexOf(index) };
    };
    const hasContent = (col) => col.editor.getMd().trim() !== "";
    const snapshot3 = () => ({ md: getMd(), layout: cloneLayout(layout), focus: currentColumn });
    function remember(snap) {
      undoStack.push({ snap, stale: false });
      if (undoStack.length > 20) undoStack.shift();
    }
    function finishStructure(focusIndex) {
      arrange();
      activate(Math.max(0, Math.min(focusIndex, columns.length - 1)));
      columns[currentColumn].editor.focus();
      saveDocument().catch(() => {
      });
      persistLayout();
    }
    function restore(snap) {
      rebuild(snap.md, snap.layout);
      currentColumn = Math.min(snap.focus, columns.length - 1);
      finishStructure(currentColumn);
    }
    function undo() {
      const entry = undoStack.at(-1);
      if (!entry) return false;
      if (entry.stale) {
        undoStack.length = 0;
        updateStatus("그 뒤에 편집해서 단·행 변경은 되돌릴 수 없어요.", true);
        return false;
      }
      undoStack.pop();
      restore(entry.snap);
      updateStatus("단·행 변경을 되돌렸어요");
      return true;
    }
    root.addEventListener("input", () => undoStack.forEach((entry) => {
      entry.stale = true;
    }), true);
    function addColumn(col, side) {
      closePanel();
      const index = columns.indexOf(col);
      const next = insertColumn(presentSource(), index, side);
      if (!next) {
        const { rows, row: row2 } = where(index);
        updateStatus(rows[row2].length >= MAX_COLUMNS ? `한 행에는 단을 ${MAX_COLUMNS}개까지 둘 수 있어요.` : "열린 코드 블록이나 주석을 먼저 닫아 주세요.", true);
        return;
      }
      remember(snapshot3());
      const { row, pos } = where(index);
      const at2 = side === "left" ? index : index + 1;
      source.separators = next.separators;
      source.parts.splice(at2, 0, "");
      columns.splice(at2, 0, makeColumn(""));
      layout.rows[row] = widthsAfterInsert(layout.rows[row], pos, side);
      finishStructure(at2);
      updateStatus("단을 추가했어요 · Ctrl+Z로 되돌리기");
    }
    function addRow(col) {
      closePanel();
      const index = columns.indexOf(col);
      const { rows, row } = where(index);
      const next = addRowBelow(presentSource(), row);
      if (!next) {
        updateStatus(rows.length >= MAX_ROWS2 ? `행은 ${MAX_ROWS2}개까지 둘 수 있어요.` : "열린 코드 블록이나 주석을 먼저 닫아 주세요.", true);
        return;
      }
      remember(snapshot3());
      const at2 = rows[row].at(-1) + 1;
      source.separators = next.separators;
      source.parts.splice(at2, 0, "");
      columns.splice(at2, 0, makeColumn(""));
      layout.rows.splice(row + 1, 0, [100]);
      finishStructure(at2);
      updateStatus("아래에 새 행을 추가했어요 · Ctrl+Z로 되돌리기");
    }
    function removeColumn(col, mode) {
      closePanel();
      const index = columns.indexOf(col);
      const { rows, row, pos } = where(index);
      const next = deleteColumn(presentSource(), index, mode);
      if (!next) {
        updateStatus(columns.length < 2 ? "마지막 단은 삭제할 수 없어요." : "열린 코드 블록이나 주석을 먼저 닫아 주세요.", true);
        return;
      }
      const wholeRow = rows[row].length === 1;
      const snap = snapshot3();
      remember(snap);
      col.editor.destroy();
      col.editor.toolbar.remove();
      col.cell.remove();
      columns.splice(index, 1);
      source.parts.splice(index, 1);
      source.separators = next.separators;
      let focusIndex = Math.min(index, columns.length - 1);
      if (next.merged !== null) {
        focusIndex = next.target > index ? next.target - 1 : next.target;
        const heir = columns[focusIndex];
        heir.editor.setMd(next.merged);
        heir.initial = heir.editor.getMd();
        source.parts[focusIndex] = next.merged;
      }
      if (wholeRow) layout.rows.splice(row, 1);
      else layout.rows[row] = widthsAfterDelete(layout.rows[row], pos);
      finishStructure(focusIndex);
      const noun = wholeRow ? "행" : `${index + 1}단`;
      toast(`${noun}을 삭제했어요${next.merged !== null ? " · 내용은 옆 단에 합쳤어요" : ""}`, {
        action: { label: "되돌리기", run: () => {
          if (!undo()) throw new Error("그 뒤에 편집해서 되돌릴 수 없어요.");
        } }
      });
    }
    let panel = null;
    function closePanel(refocus = false) {
      if (!panel) return;
      const owner = panel.owner;
      panel.node.remove();
      owner.cell.removeAttribute("data-open");
      panel = null;
      if (refocus) owner.editor.focus();
    }
    function askDelete(col) {
      closePanel();
      if (columns.length < 2) {
        updateStatus("마지막 단은 삭제할 수 없어요.", true);
        return;
      }
      if (!hasContent(col)) {
        removeColumn(col, "drop");
        return;
      }
      const index = columns.indexOf(col);
      const alone = where(index).rows[where(index).row].length === 1;
      const mergeLabel = `${mergeTarget(source.separators, index) < index ? "앞" : "뒤"} ${alone ? "행" : "단"}에 합치기`;
      let mode = "merge";
      const node2 = element5("div", "note-col-confirm");
      node2.setAttribute("role", "alertdialog");
      node2.setAttribute("aria-label", alone ? "행 삭제 확인" : "단 삭제 확인");
      node2.append(element5("p", "note-col-confirm-t", `${alone ? "이 행" : "이 단"}에 내용이 있어요. 어떻게 할까요?`));
      const choices = element5("div", "note-col-choices");
      choices.setAttribute("role", "group");
      const buttons = [["merge", mergeLabel], ["drop", "내용까지 삭제"]].map(([value, text]) => {
        const button4 = chip(text, () => {
          mode = value;
          paintChoices();
        });
        button4.dataset.mode = value;
        return button4;
      });
      const paintChoices = () => buttons.forEach((button4) => button4.setAttribute("aria-pressed", String(button4.dataset.mode === mode)));
      paintChoices();
      choices.append(...buttons);
      const actions = element5("div", "note-col-confirm-a");
      const confirm = chip("삭제", () => removeColumn(col, mode));
      confirm.classList.add("danger");
      const cancel = chip("취소", () => closePanel(true));
      actions.append(confirm, cancel);
      node2.append(choices, actions);
      node2.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          closePanel(true);
        }
      });
      col.cell.append(node2);
      col.cell.dataset.open = "1";
      panel = { node: node2, owner: col };
      buttons[0].focus();
    }
    function activate(index) {
      currentColumn = index;
      columns.forEach(({ editor }, i) => {
        editor.toolbar.hidden = i !== currentColumn;
        if (editor.excelToolbar && excelTools) editor.excelToolbar.hidden = i !== currentColumn;
      });
      paintTools();
    }
    const add = chip("단 추가", () => addColumn(columns[currentColumn], "right"));
    const addBelow = chip("행 추가", () => addRow(columns[currentColumn]));
    const helpButton = chip("단·표 단축키", () => {
      const open = help.hidden;
      help.hidden = !open;
      helpButton.setAttribute("aria-expanded", String(open));
    });
    helpButton.setAttribute("aria-expanded", "false");
    helpButton.setAttribute("aria-controls", "note-layout-help");
    const help = element5("dl", "note-layout-help");
    help.id = "note-layout-help";
    help.hidden = true;
    const helpRows = [...KEY_HELP, ["표", "표 안의 칸에서는 아래 키가 표를 편집해요 (단·행 키보다 우선)"], ...TABLE_KEY_HELP];
    for (const [keys, text] of helpRows) {
      const dt = element5("dt", "");
      const kbd = element5("kbd", "", keys);
      dt.append(kbd);
      help.append(dt, element5("dd", "", text));
    }
    const modeButtons = /* @__PURE__ */ new Map([
      ["fit", chip("맞춤", () => setMode("fit"))],
      ["scroll", chip("스크롤", () => setMode("scroll"))]
    ]);
    function setMode(mode) {
      if (layout.mode === mode) return;
      layout = { ...layout, mode };
      paint3();
      persistLayout();
    }
    if (saveLayout) {
      tools.append(add, addBelow, ...modeButtons.values(), helpButton);
    }
    if (drawer) {
      const dock = element5("div", "note-save-dock");
      dock.append(status, retry);
      root.append(dock);
    } else tools.append(status, retry);
    if (saveLayout) (drawerBody || root).insertBefore(help, format);
    root.addEventListener("keydown", (event) => {
      if (event.isComposing || event.keyCode === 229) return;
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === "z") {
        const entry = undoStack.at(-1);
        if (entry && !entry.stale) {
          event.preventDefault();
          undo();
        }
        return;
      }
      if (!saveLayout || !event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey) return;
      const owner = columns.find((col) => col.cell.contains(event.target)) || columns[currentColumn];
      if (!owner) return;
      const handlers = {
        ArrowLeft: () => addColumn(owner, "left"),
        ArrowRight: () => addColumn(owner, "right"),
        ArrowDown: () => addRow(owner),
        Delete: () => askDelete(owner)
      };
      const run = handlers[event.key];
      if (!run) return;
      event.preventDefault();
      run();
    });
    if (saveLayout) {
      registerContext(root, (ctx) => {
        const col = columns.find((c) => c.cell.contains(ctx.target));
        if (!col) return null;
        const off = (button4, why) => button4.disabled && why;
        const undoable = undoStack.at(-1);
        return [
          [
            { label: "왼쪽에 단 추가", icon: "col-left", keys: "Alt+Shift+←", disabled: off(col.buttons.left, `한 행에 단은 ${MAX_COLUMNS}개까지`), run: () => addColumn(col, "left") },
            { label: "오른쪽에 단 추가", icon: "col-right", keys: "Alt+Shift+→", disabled: off(col.buttons.right, `한 행에 단은 ${MAX_COLUMNS}개까지`), run: () => addColumn(col, "right") },
            { label: "아래에 행 추가", icon: "row-below", keys: "Alt+Shift+↓", disabled: off(col.buttons.row, `행은 ${MAX_ROWS2}개까지`), run: () => addRow(col) }
          ],
          [
            { label: "단·행 변경 되돌리기", icon: "undo", keys: "Ctrl+Z", disabled: !(undoable && !undoable.stale) && "되돌릴 변경이 없어요", run: () => {
              if (!undo()) updateStatus("되돌릴 수 없어요.", true);
            } },
            { label: "이 단 삭제", icon: "trash", danger: true, keys: "Alt+Shift+Delete", disabled: off(col.buttons.remove, "마지막 단은 삭제할 수 없어요"), run: () => askDelete(col) }
          ]
        ];
      });
    }
    function paintTools() {
      if (!columns.length) return;
      const { rows, row } = where(Math.min(currentColumn, columns.length - 1));
      if (!saveLayout) return;
      add.disabled = rows[row].length >= MAX_COLUMNS;
      addBelow.disabled = rows.length >= MAX_ROWS2;
      rowsOf2(source.separators).forEach((indexes, r, all) => indexes.forEach((i, pos) => {
        const col = columns[i];
        const label = indexes.length > 1 ? `${pos + 1}단` : all.length > 1 ? `${r + 1}행` : "본문";
        col.tools.setAttribute("aria-label", `${label} 도구`);
        col.buttons.left.disabled = indexes.length >= MAX_COLUMNS;
        col.buttons.right.disabled = indexes.length >= MAX_COLUMNS;
        col.buttons.row.disabled = all.length >= MAX_ROWS2;
        const only2 = columns.length < 2;
        const text = only2 ? "마지막 단은 삭제할 수 없어요" : indexes.length > 1 ? "이 단 삭제 · Alt+Shift+Delete" : "이 행 삭제 · Alt+Shift+Delete";
        col.buttons.remove.disabled = only2;
        col.buttons.remove.title = text;
        col.buttons.remove.setAttribute("aria-label", text.split(" · ")[0]);
        col.editor.el.querySelector(".note-editor")?.setAttribute("aria-label", i ? `본문 ${label}` : cfg.label || "본문");
      }));
    }
    let grids = [];
    function paint3() {
      const span = Math.max(...layout.rows.map((row) => row.length));
      root.dataset.columns = String(columns.length);
      root.dataset.span = String(span);
      root.dataset.rows = String(layout.rows.length);
      root.dataset.mode = compact ? "stack" : layout.mode;
      stack.style.setProperty("--note-columns", String(span));
      grids.forEach(({ el: el4, indexes }, r) => {
        const widths = layout.rows[r] || [];
        const tracks = widths.flatMap((width, index) => [
          ...index && !compact ? ["12px"] : [],
          `minmax(0, ${width}fr)`
        ]);
        el4.style.gridTemplateColumns = compact ? "minmax(0, 1fr)" : tracks.join(" ");
        for (const handle of el4.querySelectorAll("[data-boundary]")) {
          const index = Number(handle.dataset.boundary);
          const left = widths[index];
          const total = left + widths[index + 1];
          const min = Math.min(10, Math.floor(total / 2));
          handle.setAttribute("aria-valuenow", String(left));
          handle.setAttribute("aria-valuemin", String(min));
          handle.setAttribute("aria-valuemax", String(total - min));
          handle.setAttribute("aria-valuetext", `${left}% · ${total - left}%`);
        }
      });
      const many = span > 1;
      for (const [mode, button4] of modeButtons) {
        button4.hidden = !many;
        button4.setAttribute("aria-pressed", String(layout.mode === mode));
      }
      paintTools();
    }
    function makeHandle(row, index) {
      const divider = element5("div", "note-column-divider");
      divider.tabIndex = 0;
      divider.dataset.boundary = String(index);
      divider.setAttribute("role", "separator");
      divider.setAttribute("aria-orientation", "vertical");
      const prefix2 = layout.rows.length > 1 ? `${row + 1}행 ` : "";
      divider.setAttribute("aria-label", `${prefix2}${index + 1}단과 ${index + 2}단 너비 조절`);
      divider.title = "드래그 또는 좌우 방향키로 너비 조절";
      divider.addEventListener("keydown", (event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        if (event.altKey) return;
        event.preventDefault();
        const delta = (event.key === "ArrowLeft" ? -1 : 1) * (event.shiftKey ? 5 : 1);
        layout.rows[row] = resizePair(layout.rows[row], index, layout.rows[row][index] + delta);
        paint3();
        persistLayout();
      });
      divider.addEventListener("pointerdown", (event) => {
        if (event.button !== 0) return;
        event.preventDefault();
        divider.focus();
        divider.setPointerCapture(event.pointerId);
        const original = layout.rows[row];
        const start = event.clientX;
        const measure = grids[row].indexes.reduce((total, i) => total + columns[i].editor.el.getBoundingClientRect().width, 0);
        if (!measure) return;
        const move = (pointer) => {
          layout.rows[row] = resizePair(original, index, original[index] + (pointer.clientX - start) * 100 / measure);
          paint3();
        };
        const finish = (pointer) => {
          divider.removeEventListener("pointermove", move);
          divider.removeEventListener("pointerup", finish);
          divider.removeEventListener("pointercancel", finish);
          divider.removeEventListener("lostpointercapture", finish);
          if (pointer.type !== "pointerup") {
            layout.rows[row] = original;
            paint3();
          } else if (layout.rows[row][index] !== original[index]) persistLayout();
        };
        divider.addEventListener("pointermove", move);
        divider.addEventListener("pointerup", finish);
        divider.addEventListener("pointercancel", finish);
        divider.addEventListener("lostpointercapture", finish);
      });
      return divider;
    }
    function makeColumn(markdown) {
      const scope = scopeCount++;
      const editor = mountEditor2({
        ...cfg,
        shared: true,
        report: updateStatus,
        content: markdown,
        documentMarkdown: getMd,
        commitExcelDocument,
        excelDocumentHistory: { undo: () => restoreExcelDocument(true), redo: () => restoreExcelDocument(false) },
        onExcelChanged: () => {
          for (const col2 of columns ?? []) col2.editor.refreshExcelViews?.();
        },
        label: scope ? `본문 ${scope + 1}단` : cfg.label || "본문",
        foldScope: scope && cfg.foldScope ? `${cfg.foldScope}:column:${scope + 1}` : cfg.foldScope,
        save: saveDocument
      });
      const cell = element5("div", "note-column");
      const colTools = element5("div", "note-col-tools");
      colTools.setAttribute("role", "toolbar");
      const col = { editor, initial: editor.getMd(), cell, tools: colTools, buttons: {} };
      if (saveLayout) {
        col.buttons = {
          left: iconButton2("left", "왼쪽에 단 추가 · Alt+Shift+←", () => addColumn(col, "left")),
          right: iconButton2("right", "오른쪽에 단 추가 · Alt+Shift+→", () => addColumn(col, "right")),
          row: iconButton2("row", "아래에 행 추가 · Alt+Shift+↓", () => addRow(col)),
          remove: iconButton2("remove", "이 단 삭제 · Alt+Shift+Delete", () => askDelete(col))
        };
        col.buttons.remove.classList.add("danger");
        colTools.append(...Object.values(col.buttons));
        cell.append(editor.el, colTools);
      } else {
        cell.append(editor.el);
      }
      editor.el.addEventListener("focusin", () => activate(columns.indexOf(col)));
      editor.toolbar.hidden = true;
      format.append(editor.toolbar);
      if (excelTools) excelTools.append(editor.excelToolbar);
      return col;
    }
    function arrange() {
      const shape = rowsOf2(source.separators);
      grids = compact ? [{ el: element5("div", "note-column-grid"), indexes: shape.flat() }] : shape.map((indexes) => ({ el: element5("div", "note-column-grid"), indexes }));
      grids.forEach(({ el: el4, indexes }, r) => {
        const children = [];
        indexes.forEach((i, pos) => {
          if (pos && !compact) children.push(makeHandle(r, pos - 1));
          children.push(columns[i].cell);
        });
        el4.replaceChildren(...children);
      });
      stack.replaceChildren(...grids.map(({ el: el4 }) => el4));
      refreshExcelTableViews(stack);
      paint3();
    }
    function rebuild(md, meta) {
      closePanel();
      columns.forEach(({ editor }) => editor.destroy());
      columns = [];
      format.replaceChildren();
      excelTools?.replaceChildren();
      source = splitColumns(md);
      layout = layoutFor(meta ?? layout, rowsOf2(source.separators).map((row) => row.length));
      scopeCount = 0;
      currentColumn = 0;
      columns = source.parts.map((part) => makeColumn(part));
      arrange();
      activate(0);
    }
    function setMd(md, nextRevision, meta) {
      rebuild(md, meta);
      last = md;
      revision = nextRevision;
      conflict = false;
      documentError = false;
      undoStack.length = 0;
      excelUndo.length = 0;
      excelRedo.length = 0;
    }
    columns = source.parts.map((part) => makeColumn(part));
    arrange();
    activate(0);
    updateStatus("");
    const isBusy = () => pending > 0 || documentError || conflict || columns.some(({ editor }) => editor.isBusy());
    return {
      el: root,
      toolsBody: drawerBody,
      getMd,
      getLayout: () => layoutMeta(layout),
      syncFrom(md, nextRevision, meta) {
        if (pending > 0 || conflict || getMd() !== last || !nextRevision) return;
        if (md === last) {
          revision = nextRevision;
          return;
        }
        const here = document.activeElement;
        const cell = here instanceof Element ? here.closest("td[data-excel-row]") : null;
        const index = here instanceof Element && root.contains(here) ? columns.findIndex(({ cell: c }) => c.contains(here)) : -1;
        const where2 = cell ? {
          table: cell.closest("[data-excel-id]")?.dataset.excelId,
          row: cell.dataset.excelRow,
          column: cell.dataset.excelColumn
        } : null;
        setMd(md, nextRevision, meta);
        if (index < 0) return;
        const next = columns[Math.min(index, columns.length - 1)];
        const same = where2 && [...next.cell.querySelectorAll("[data-excel-id]")].find((b) => b.dataset.excelId === where2.table)?.querySelector(`td[data-excel-row="${CSS.escape(where2.row)}"][data-excel-column="${CSS.escape(where2.column)}"]`);
        if (same) same.focus({ preventScroll: true });
        else next.editor.focus();
      },
      isBusy,
      getRevision: () => revision,
      contains: (node2) => root.contains(node2),
      focus: () => columns[currentColumn].editor.focus(),
      async flush() {
        await Promise.all(columns.map(({ editor }) => editor.flush()));
        if (!disposed && last !== getMd()) await saveDocument().catch(() => {
        });
        await layoutChain;
        return last === getMd() && !layoutError;
      },
      destroy() {
        disposed = true;
        columns.forEach(({ editor }) => editor.destroy());
      }
    };
  }
  return __toCommonJS(entry_exports);
})();
