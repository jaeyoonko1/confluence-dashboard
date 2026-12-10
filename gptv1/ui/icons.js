(() => {
  const shapes = {
    orbit:
      '<ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-38 12 12)"/><circle cx="12" cy="12" r="6.4"/><circle cx="19.4" cy="6.4" r="1.9" fill="currentColor"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
    note: '<path d="M5 3h10l4 4v14H5z M14 3v5h5 M8 12h8 M8 16h6"/>',
    search: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 5.5 5.5"/>',
    graph:
      '<circle cx="5" cy="12" r="2.5"/><circle cx="18" cy="5" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m7 11 9-5 M7 13l9 5"/>',
    incident: '<path d="m12 2 10 18H2z M12 8v5 M12 16v.5"/>',
    product: '<path d="m12 2 9 5v10l-9 5-9-5V7z M3 7l9 5 9-5 M12 12v10 M7.5 4.5l9 5"/>',
    program: '<path d="M3 7h7l2-3h7v13h-7l-2 3H3z"/>',
    equipment:
      '<rect x="4" y="4" width="16" height="13" rx="2"/><path d="M8 21h8 M12 17v4 M7 11h3l2-3 2 5 2-2h1"/>',
    eval: '<path d="M5 3v17h16 M8 15l4-5 4 2 5-7"/>',
    decision: '<path d="m12 2 9 4v6c0 5-4 8-9 10-5-2-9-5-9-10V6z M8 12l3 3 5-6"/>',
    evidence: '<path d="M4 3h12l4 4v14H4z M8 16l3-4 2 2 3-5"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v3 M12 20v3 M1 12h3 M20 12h3 M4 4l2 2 M18 18l2 2 M4 20l2-2 M18 6l2-2"/>',
    arrow: '<path d="M4 12h15 M14 7l5 5-5 5"/>',
    up: '<path d="M6 18 18 6 M7 6h11v11"/>',
    link: '<path d="m9 15 6-6 M8 16l-1 1a4 4 0 0 1-6-6l5-5a4 4 0 0 1 6 0 M16 8l1-1a4 4 0 0 1 6 6l-5 5a4 4 0 0 1-6 0" transform="translate(1 0) scale(.9)"/>',
    chevron: '<path d="m9 5 7 7-7 7"/>',
    plus: '<path d="M12 4v16 M4 12h16"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
    branch:
      '<path d="M6 6v12 M6 13c8 0 11-1 11-7"/><circle cx="6" cy="4" r="2"/><circle cx="6" cy="20" r="2"/><circle cx="17" cy="4" r="2"/>',
    folder: '<path d="M2 6h8l2 3h10v11H2z"/>',
    split: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="M12 4v16"/>',
    menu: '<path d="M3 6h18 M3 12h18 M3 18h18"/>',
    more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
    close: '<path d="m6 6 12 12 M18 6 6 18"/>',
    save: '<path d="m4 12 5 5L20 6"/>',
    move: '<path d="M3 6h7l2 3h9v11H3z M9 15h7m-3-3 3 3-3 3"/>',
    layers: '<path d="m12 3 10 5-10 5L2 8z M2 12l10 5 10-5 M2 16l10 5 10-5"/>',
    send: '<path d="M2 11 22 3l-6 18-5-7z M11 14 22 3"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',
    pulse: '<path d="M1 12h5l3-8 5 16 3-8h6"/>',
  };
  window.GPTIcon = (name, size = 18) =>
    '<svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
    (shapes[name] || shapes.layers) +
    '</svg>';
})();
