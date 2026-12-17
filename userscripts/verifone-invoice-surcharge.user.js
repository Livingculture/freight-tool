// ==UserScript==
// @name         Living Culture Verifone Invoice Amount
// @namespace    livingculture
// @version      0.1.4
// @description  Fill the Verifone NZ payment link amount from an invoice amount plus 1.8%.
// @match        https://nz.live.verifone.cloud/payments/payment-tools/pay-by-link/create*
// @run-at       document-idle
// @grant        none
// @downloadURL  https://raw.githubusercontent.com/Livingculture/freight-tool/main/userscripts/verifone-invoice-surcharge.user.js
// @updateURL    https://raw.githubusercontent.com/Livingculture/freight-tool/main/userscripts/verifone-invoice-surcharge.user.js
// ==/UserScript==

(() => {
  'use strict';

  const route = '/payments/payment-tools/pay-by-link/create';
  if (location.hostname !== 'nz.live.verifone.cloud' || location.pathname.replace(/\/$/, '') !== route) return;
  const id = 'lc-verifone-invoice-amount';
  const existingStyles = document.getElementById(id + '-styles');
  const css = existingStyles || document.createElement('style');
  if (css.dataset.invoiceStartupFocus) return;
  css.dataset.invoiceStartupFocus = 'true';
  css.id = id + '-styles';
  css.textContent = `
    .lc-invoice-position { position: relative; }
    #${id} { box-sizing: border-box; max-width: 100%; width: 260px; margin: 10px 0; padding: 10px 12px;
      border: 1px solid #c13b44; border-radius: 12px; color: #891c29; background: #fff4f5; }
    #${id}[data-side] { position: absolute; margin: 0; }
    #${id} label { display: block; font-size: 14px; font-weight: 700; }
    #${id} input { box-sizing: border-box; width: 100%; height: 36px; margin-top: 4px; padding: 0 10px;
      border: 1px solid #c13b44; border-radius: 8px; color: #30181a; background: white; font: inherit; text-align: right; }
    #${id} input:focus { outline: 2px solid #891c29; outline-offset: 2px; }
    #${id} output { display: block; margin-top: 3px; font-size: 12px; }
  `;
  if (!existingStyles) document.head.append(css);

  const clean = value => String(value ?? '').replace(/\s+/g, ' ').trim();
  const isAmountLabel = value => /^transaction amount\s*\*?$/i.test(clean(value));
  const editable = input => input instanceof HTMLInputElement && ['text', 'number', 'tel'].includes(input.type) &&
    !input.disabled && !input.readOnly && input.getClientRects().length > 0;
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
  const money = new Intl.NumberFormat('en-NZ', { style: 'currency', currency: 'NZD' });

  function cents(value) {
    const text = clean(value).replace(/^(?:NZD\s*\$?|NZ\$|\$)\s*/i, '');
    if (!/^(?:\d{1,12}|\d{1,3}(?:,\d{3}){1,3})(?:\.\d{0,2})?$/.test(text)) return null;
    const [whole, fraction = ''] = text.replace(/,/g, '').split('.');
    return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, '0'));
  }

  function hasNZD(group) {
    if (Array.from(group.querySelectorAll('input')).some(input => input.value === 'NZD')) return true;
    const text = document.createTreeWalker(group, NodeFilter.SHOW_TEXT);
    while (text.nextNode()) {
      if (/\bNZD\b/i.test(text.currentNode.nodeValue)) return true;
    }
    return false;
  }

  function findAmount() {
    if (Array.from(document.querySelectorAll('input[type="radio"]:checked, [role="radio"][aria-checked="true"]')).some(radio =>
      /amount\s*&\s*product/i.test(clean(radio.closest('label,[role="radio"]')?.textContent || radio.labels?.[0]?.textContent ||
        radio.getAttribute('aria-label') || radio.parentElement?.textContent)))) return null;
    const labels = Array.from(document.querySelectorAll('label, span, div, p')).filter(label =>
      isAmountLabel(label.textContent) && !Array.from(label.children).some(child => isAmountLabel(child.textContent)));
    const matches = new Map();
    for (const label of labels) {
      const associated = label.closest('label')?.control;
      for (let group = label.parentElement; group && group !== document.body; group = group.parentElement) {
        const inputs = Array.from(group.querySelectorAll('input')).filter(input => editable(input) && !input.closest('#' + id));
        if (!inputs.length) continue;
        if (inputs.length !== 1 || (associated && associated !== inputs[0])) break;
        const currencySelect = Array.from(group.querySelectorAll('select')).find(select =>
          Array.from(select.options).some(option => option.value === 'NZD'));
        if (currencySelect && currencySelect.value !== 'NZD') break;
        if (!currencySelect && !hasNZD(group)) continue;
        const anchor = group.matches('label') ? group.parentElement : group;
        if (anchor?.parentElement) matches.set(inputs[0], { amount: inputs[0], anchor, label });
        break;
      }
    }
    return matches.size === 1 ? matches.values().next().value : null;
  }

  let mounted;
  let frame;
  let startedFocus = false;

  function startInvoiceFocus(amount, invoice) {
    if (startedFocus) return;
    startedFocus = true;
    const active = document.activeElement;
    if (active && active !== amount && active !== invoice && active !== document.body && active !== document.documentElement) return;

    // Verifone can focus its own amount field after the helper has mounted.
    const listeners = new AbortController();
    const options = { capture: true, signal: listeners.signal };
    let pending;
    const timeout = window.setTimeout(stop, 2500);
    function stop() {
      window.clearTimeout(timeout);
      cancelAnimationFrame(pending);
      listeners.abort();
    }
    function stopOnUserAction(event) {
      if (event.isTrusted) stop();
    }
    function restoreFocus(event) {
      if (event.target !== amount) return;
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(() => {
        if (invoice.isConnected && document.activeElement === amount) invoice.focus({ preventScroll: true });
      });
    }
    document.addEventListener('pointerdown', stopOnUserAction, options);
    document.addEventListener('keydown', stopOnUserAction, options);
    document.addEventListener('input', stopOnUserAction, options);
    document.addEventListener('focusin', restoreFocus, options);
    invoice.focus({ preventScroll: true });
  }

  function refresh() {
    frame = undefined;
    const target = location.pathname.replace(/\/$/, '') === route ? findAmount() : null;
    if (existingStyles) {
      const invoice = document.getElementById(id)?.querySelector('input');
      if (target && invoice) {
        startInvoiceFocus(target.amount, invoice);
        observer.disconnect();
      }
      return;
    }
    if (mounted && (!target || mounted.amount !== target.amount || !mounted.box.isConnected)) {
      mounted.remove();
      mounted = undefined;
    }
    if (target && !mounted) mounted = mount(target);
    else mounted?.position();
  }
  function schedule() {
    if (frame === undefined) frame = requestAnimationFrame(refresh);
  }

  function mount({ amount, anchor, label }) {
    const box = document.createElement('div');
    box.id = id;
    const invoiceLabel = document.createElement('label');
    const input = document.createElement('input');
    const note = document.createElement('output');
    input.id = id + '-input';
    input.inputMode = 'decimal';
    input.autocomplete = 'off';
    input.placeholder = 'NZD';
    note.id = id + '-fee';
    note.setAttribute('aria-live', 'polite');
    input.setAttribute('aria-describedby', note.id);
    invoiceLabel.htmlFor = input.id;
    invoiceLabel.textContent = 'Invoice Amount';
    note.textContent = 'Adds a 1.8% card surcharge';
    box.append(invoiceLabel, input, note);
    anchor.after(box);
    const initialNote = note.textContent;
    let sideParent;
    let addedPosition = false;
    let applied = null;
    let applying = false;
    function write(value) {
      applying = true;
      setter.call(amount, value);
      amount.dispatchEvent(new Event('input', { bubbles: true }));
      amount.dispatchEvent(new Event('change', { bubbles: true }));
      applying = false;
    }
    function manualEdit() {
      if (applying || applied === null || cents(amount.value) === applied) return;
      applied = null;
      input.value = '';
      note.textContent = initialNote;
    }
    function position() {
      const left = Math.ceil(amount.getBoundingClientRect().right + 16);
      let parent;
      let right;
      let available;
      // The amount's column can be narrow even when the payment panel has room beside it.
      for (let element = anchor.parentElement; element && element !== document.body; element = element.parentElement) {
        const rect = element.getBoundingClientRect();
        const paddingRight = parseFloat(getComputedStyle(element).paddingRight) || 0;
        const contentRight = rect.left + element.clientLeft + element.clientWidth - paddingRight;
        right = Math.min(contentRight, document.documentElement.clientWidth - 12);
        available = Math.floor(right - left);
        if (available >= 180) {
          parent = element;
          break;
        }
      }
      if (sideParent !== parent) {
        if (addedPosition) sideParent.classList.remove('lc-invoice-position');
        sideParent = parent;
        addedPosition = parent && getComputedStyle(parent).position === 'static';
        if (addedPosition) parent.classList.add('lc-invoice-position');
        let sibling = anchor;
        if (parent) {
          while (sibling.parentElement !== parent) sibling = sibling.parentElement;
        }
        sibling.after(box);
      }
      box.toggleAttribute('data-side', Boolean(parent));
      if (!parent) {
        box.style.removeProperty('width');
        box.style.removeProperty('left');
        box.style.removeProperty('top');
        return;
      }
      const rect = parent.getBoundingClientRect();
      const width = Math.min(260, available);
      box.style.width = width + 'px';
      box.style.left = right - width - rect.left - parent.clientLeft + parent.scrollLeft + 'px';
      box.style.top = Math.max(0, label.getBoundingClientRect().top - rect.top - parent.clientTop + parent.scrollTop - 9) + 'px';
    }
    amount.addEventListener('input', manualEdit);
    input.addEventListener('keydown', event => { if (event.key === 'Enter') event.preventDefault(); });
    input.addEventListener('input', () => {
      const value = cents(input.value);
      if (value === null || value === 0n) {
        if (applied !== null && cents(amount.value) === applied) write('');
        applied = null;
        note.textContent = input.value.trim() ? 'Enter a positive amount in NZD' : initialNote;
        return;
      }
      const surcharge = (value * 18n + 500n) / 1000n;
      const total = value + surcharge;
      const formatted = `${total / 100n}.${String(total % 100n).padStart(2, '0')}`;
      if (total !== applied || cents(amount.value) !== total) write(formatted);
      applied = total;
      note.textContent = cents(amount.value) === total
        ? `1.8% surcharge ${money.format(Number(surcharge) / 100)}`
        : 'Check the amount accepted by Verifone';
    });
    const observer = new ResizeObserver(schedule);
    for (let element = anchor.parentElement; element && element !== document.body; element = element.parentElement) {
      observer.observe(element);
    }
    observer.observe(amount);
    position();
    startInvoiceFocus(amount, input);
    return { amount, box, position, remove() {
      observer.disconnect();
      amount.removeEventListener('input', manualEdit);
      if (addedPosition) sideParent.classList.remove('lc-invoice-position');
      box.remove();
    } };
  }

  const observer = new MutationObserver(records => {
    if (records.some(record => !record.target.closest?.('#' + id))) schedule();
  });
  observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true,
    attributeFilter: ['disabled', 'readonly', 'hidden', 'aria-checked'] });
  document.addEventListener('change', schedule);
  window.addEventListener('resize', schedule);
  window.addEventListener('popstate', schedule);
  schedule();
})();
