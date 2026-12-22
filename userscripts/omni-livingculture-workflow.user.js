// ==UserScript==
// @name         Omni Living Culture Workflow
// @namespace    livingculture-omni
// @version      0.1.234
// @description  Adds Living Culture workflow tools and NZSO tracking to Cin7 Omni quotes and sales orders.
// @author       Living Culture
// @match        https://go.cin7.com/Cloud/TransactionEntry/TransactionEntry.aspx*
// @match        https://go.cin7.com/Cloud/*
// @grant        GM_xmlhttpRequest
// @grant        GM_openInTab
// @grant        GM_getResourceText
// @grant        unsafeWindow
// @resource     staffReps https://raw.githubusercontent.com/Livingculture/freight-tool/5381f783522d23f0a243b970fa8bd9cf0edd0d74/userscripts/livingculture-reps.json
// @resource     staffUpdatesWidget https://raw.githubusercontent.com/Livingculture/freight-tool/33c91f265329d527a4e25b3c48c2ceac2e046210/userscripts/workflow-updates-dropdown.js
// @connect      living-culture-workflow.vercel.app
// @connect      living-culture-freight.vercel.app
// @connect      qvoacxmzsmulhnllfntfl.supabase.co
// @connect      supabase.co
// @run-at       document-start
// @downloadURL  https://raw.githubusercontent.com/Livingculture/freight-tool/main/userscripts/omni-livingculture-workflow.user.js
// @updateURL    https://raw.githubusercontent.com/Livingculture/freight-tool/main/userscripts/omni-livingculture-workflow.user.js
// ==/UserScript==

(function () {
  'use strict';

  // Receipt helpers run the proven pilot sequence without booting normal order tools.
  if (continueNativeReceiptWorker()) return;

  const BUTTON_ID = 'lc-site-visit-inline-button-v2';
  const HUBSPOT_BUTTON_ID = 'lc-hubspot-deal-inline-button-v1';
  const QUOTE_REVIEW_BUTTON_ID = 'lc-quote-review-inline-button-v1';
  const QUOTE_PDF_BUTTON_ID = 'lc-quote-pdf-download-button-v2';
  const LEGACY_QUOTE_PDF_BUTTON_ID = 'lc-quote-pdf-download-button-v1';
  const CONVERT_ORDER_BUTTON_ID = 'lc-convert-sales-order-button';
  const CLONE_QUOTE_BUTTON_ID = 'lc-clone-quote-button';
  const CLONE_QUOTE_INTENT_KEY = 'lc-omni-clone-quote-intent';
  const CLONE_QUOTE_SAVE_KEY = 'lc-omni-clone-quote-save';
  const CONVERT_ORDER_INTENT_KEY = 'lc-omni-convert-sales-order-intent';
  const CONVERT_ORDER_SAVE_KEY = 'lc-omni-convert-sales-order-save';
  const CUSTOMER_PHOTOS_BUTTON_ID = 'lc-omni-customer-photos-button';
  const VIEW_CUSTOMER_ALBUM_BUTTON_ID = 'lc-omni-view-customer-album-button';
  const VIEW_CUSTOMER_ALBUMS_BUTTON_ID = 'lc-omni-view-customer-albums-button';
  const CUSTOMER_PHOTOS_ACTIONS_ID = 'lc-omni-customer-photo-actions';
  const ACTION_ROW_ID = 'lc-cin7-action-row-v1';
  const OMNI_TOOLS_BAR_ID = 'lc-omni-workflow-tools-bar';
  const STAFF_HELP_BAR_ID = 'lc-omni-staff-help-bar';
  const STAFF_HELP_BUTTON_ID = 'lc-omni-staff-help-button';
  const STAFF_HELP_DIALOG_ID = 'lc-omni-staff-help-dialog';
  const COPY_DELIVERY_BILLING_ID = 'lc-omni-copy-delivery-to-billing';
  const SHOWROOM_DELIVERY_PANEL_ID = 'lc-omni-showroom-delivery';
  const SHOWROOM_DELIVERY_OPTIONS = [
    { key:'pilkington', label:'Collect AKL Warehouse', address:'Collect AKL Warehouse', aliases:['Collect from Pilkington'], collection:true },
    { key:'chch-warehouse', label:'Collect Chch Warehouse', address:'Collect Chch Warehouse', collection:true },
    { key:'hamilton', label:'Hamilton S/R', address:'Deliver to Hamilton S/R' },
    { key:'penrose', label:'Penrose S/R', address:'Deliver to Penrose S/R' },
    { key:'christchurch', label:'Christchurch S/R', address:'Deliver to Christchurch S/R' },
    { key:'napier', label:'Napier S/R', address:'Deliver to Napier S/R' },
    { key:'whangarei', label:'Whangarei S/R', address:'Deliver to Whangarei S/R' },
    { key:'wairau', label:'Wairau S/R', address:'Deliver to Wairau S/R' },
    { key:'tauranga', label:'Tauranga S/R', address:'Deliver to Tauranga S/R' }
  ];
  const STAFF_GUIDE_URL = 'https://living-culture-freight.vercel.app/omni-help.html';
  const FLOATING_BAR_ID = 'lc-cin7-floating-actions-v1';
  const OVERLAY_ID = 'lc-site-visit-overlay-v2';
  const WORKFLOW_API_URL = 'https://living-culture-workflow.vercel.app/api/site-visits';
  const OMNI_ORDER_SYNC_API_URL = 'https://living-culture-workflow.vercel.app/api/omni/orders';
  const OMNI_ORDER_SEARCH_API_URL = 'https://living-culture-workflow.vercel.app/api/omni/order-search';
  const OMNI_BACKFILL_QUEUE_API_URL = 'https://living-culture-workflow.vercel.app/api/omni/backfill-queue';
  const QUOTE_REVIEW_API_URL = 'https://living-culture-workflow.vercel.app/api/quote-reviews';
  const WORKFLOW_PLANNER_URL = 'https://living-culture-workflow.vercel.app/';
  const CUSTOMER_PHOTOS_API_URL = 'https://living-culture-workflow.vercel.app/api/customer-photos';
  const CUSTOMER_UPLOAD_MAX_BYTES = 10 * 1024 * 1024;
  const CUSTOMER_UPLOAD_ACCEPT = [
    'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/heic', 'image/heif',
    'application/pdf', 'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/csv', 'text/plain',
    '.jpg', '.jpeg', '.png', '.webp', '.gif', '.heic', '.heif', '.pdf', '.doc', '.docx',
    '.xls', '.xlsx', '.ppt', '.pptx', '.csv', '.txt'
  ].join(',');
  const CUSTOMER_UPLOAD_EXTENSIONS = new Set([
    'jpg', 'jpeg', 'png', 'webp', 'gif', 'heic', 'heif', 'pdf', 'doc', 'docx',
    'xls', 'xlsx', 'ppt', 'pptx', 'csv', 'txt'
  ]);
  const HUBSPOT_API_URL = 'https://living-culture-workflow.vercel.app/api/hubspot/create-deal';
  const HUBSPOT_LEAD_SOURCE_OPTIONS_URL = 'https://living-culture-workflow.vercel.app/api/hubspot/lead-source-options';
  const HUBSPOT_LEAD_SOURCE_CACHE_KEY = 'lc-hubspot-lead-source-options-v1';
  const HUBSPOT_LEAD_SOURCE_FALLBACK = {
    label: 'Leads Source',
    options: [
      ['S/R', 'Walk in'], ['Call', 'Call'], ['Email', 'Email'], ['Ticket', 'Ticket'],
      ['Repeat customer', 'Repeat customer'], ['Referral customer', 'Referral customer'],
      ['AKL Homeshow', 'AKL Homeshow'], ['Waikato Homeshow', 'Waikato Homeshow'],
      ['Canterbury Homeshow', 'Canterbury Homeshow'], ['Fieldays Exhibition', 'Fieldays Exhibition']
    ].map(([label, value]) => ({ label, value }))
  };
  const HUBSPOT_GATE_CLASS = 'lc-omni-hubspot-gated-action';
  const HUBSPOT_GATE_STORAGE_PREFIX = 'lc-omni-hubspot-deal-complete:';
  const QUOTE_PDF_UNLOCK_PREFIX = 'lc-omni-quote-pdf-unlocked:';
  const HUBSPOT_PENDING_DRAFT_KEY = 'lc-omni-hubspot-pending-draft-v1';
  const completedHubSpotSteps = new Set();
  const hubSpotPrerequisiteClicks = new Map();
  let hubSpotPrerequisiteHooksInstalled = false;
  let omniStaffGateIdentity = { email:'', expiresAt:0 };
  let omniStaffGateCheck = null;
  let omniStaffGateRequest = 0;
  const QUOTE_PDF_HANDOFF_KEY = 'lc-omni-quote-pdf-handoff-v3';
  const QUOTE_PDF_TIMEOUT_MS = 45000;
  const QUOTE_PDF_RECEIPT_TIMEOUT_MS = 120000;
  const QUOTE_PDF_RETRY_MS = 2000;
  const quotePdfLinkCache = new Map();
  const HUBSPOT_GATED_LABELS = new Set([
    'go to admin',
    'approve & email',
    'approve back to list',
    'approve'
  ]);
  const EXISTING_QUOTE_SAVE_LABELS = new Set([
    'save',
    'save & email',
    'save back to list',
    'save & back to list',
    'save to admin'
  ]);
  const API_KEY = '';
  const STATUSES = ['To be confirmed', 'Site Visit Confirmed', 'Completed', 'Hold'];
  const POPUP_STATUSES = ['To be confirmed', 'Site Visit Confirmed'];
  const VISIT_BY = JSON.parse(GM_getResourceText('staffReps'));
  const LC_BRANCHES = [
    ['', 'LC Branch'],
    ['AKL', 'AKL · Wairau'],
    ['PEN', 'PEN · Penrose'],
    ['CHCH', 'CHCH · Christchurch'],
    ['HAM', 'HAM · Hamilton'],
    ['TGA', 'TGA · Tauranga'],
    ['WHG', 'WHG · Whangarei'],
    ['NPE', 'NPE · Napier']
  ];
  let apiProductCache = [];
  let apiLineItemCache = [];
  const workflowRepOptions = VISIT_BY;
  let hubSpotLeadSourceOptionsPromise = null;
  let omniLayoutResizeObserver = null;
  let siteVisitBookingsCache = { key: '', bookings: [] };
  let siteVisitSaving = false;
  let delegatedClickHandlerInstalled = false;
  let lastHandledAction = { id: '', at: 0 };
  let omniOrderSyncTimer = null;
  let omniOrderSyncInFlight = false;
  let omniOrderSyncQueued = false;
  let lastOmniOrderSyncDigest = '';
  const TIME_OPTIONS = (() => {
    const options = [''];
    for (let hour = 8; hour <= 20; hour += 1) {
      for (let minute = 0; minute < 60; minute += 30) {
        const isPm = hour >= 12;
        const displayHour = hour % 12 === 0 ? 12 : hour % 12;
        const displayMinute = String(minute).padStart(2, '0');
        options.push(`${displayHour}:${displayMinute}${isPm ? 'pm' : 'am'}`);
      }
    }
    return options;
  })();

  function clean(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
  }

  function cleanMultiline(value) {
    return String(value || '')
      .replace(/\r\n/g, '\n')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n[ \t]+/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function escapeHtml(value) {
    return String(value || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function normalizeLabel(value) {
    return clean(value || '')
      .toLowerCase()
      .replace(/[*:]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function isOmniPage() {
    return location.hostname === 'go.cin7.com' && /\/Cloud\/TransactionEntry\/TransactionEntry\.aspx/i.test(location.pathname);
  }

  function extractOrderId(text) {
    const match = clean(text).match(/\b(?:NZSO-?\d+[A-Z]?|SFOR\d+(?:-[A-Z0-9]+)?)\b(?![-A-Z0-9])/i);
    if (!match) return '';
    const value = match[0].toUpperCase();
    return /^NZSO\d+[A-Z]?$/i.test(value) ? value.replace(/^NZSO/i, 'NZSO-') : value;
  }

  function omniHeadingDraft() {
    if (!isOmniPage()) return { customerName: '', orderId: '', documentType: '' };
    const headingTextOf = node => clean(Array.from(node.childNodes).filter(child => !child.id?.startsWith('lc-')).map(child => child.textContent || '').join(' '));
    const cached = omniHeadingDraft.cache;
    const headingText = cached?.node?.isConnected ? headingTextOf(cached.node) : '';
    if (cached?.url === location.href && headingText === cached.text && headingText) return { ...cached.value };
    if (cached?.url === location.href && !cached.node && Date.now() - cached.at < 100) return { ...cached.value };
    const headingNodes = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"]'));
    const node = headingNodes.find(element => /(?:Edit|New)\s+(?:Quote|Sales Order)\s*-/i.test(headingTextOf(element)) && extractOrderId(headingTextOf(element)) && isVisible(element));
    const pageText = node ? headingTextOf(node) : clean(document.body?.innerText || document.body?.textContent || '');
    const pageMatch = pageText.match(/(?:Edit|New)\s+(Quote|Sales Order)\s*-\s*(.+?)\s*-\s*((?:NZSO-?\d+[A-Z]?|SFOR\d+(?:-[A-Z0-9]+)?))\b(?![-A-Z0-9])/i);
    if (pageMatch) {
      const value = {
        customerName: clean(pageMatch[2]),
        orderId: extractOrderId(pageMatch[3]),
        documentType: /sales order/i.test(pageMatch[1]) ? 'sales-order' : 'quote'
      };
      omniHeadingDraft.cache = { node, text:node ? headingTextOf(node) : '', value, url:location.href, at:Date.now() };
      return { ...value };
    }
    const headings = Array.from(document.querySelectorAll('h1, h2, h3, [role="heading"]'))
      .filter(isVisible)
      .map(node => clean(node.textContent || ''))
      .filter(Boolean);
    const heading = headings.find(text => /(?:Edit|New)\s+(?:Quote|Sales Order)/i.test(text) && extractOrderId(text)) ||
      headings.find(text => extractOrderId(text)) ||
      clean(document.title || '');
    const orderId = extractOrderId(heading);
    const customerMatch = heading.match(/^(?:Edit|New)\s+(?:Quote|Sales Order)\s*-\s*(.+?)\s*-\s*(?:NZSO-?\d+[A-Z]?|SFOR\d+(?:-[A-Z0-9]+)?)\b/i);
    return {
      customerName: clean(customerMatch?.[1] || ''),
      orderId,
      documentType: /sales order/i.test(heading) ? 'sales-order' : /quote/i.test(heading) ? 'quote' : ''
    };
  }

  function hubSpotGateOrderId() {
    return omniHeadingDraft().orderId || extractOrderId(document.title || '') || extractOrderId(document.body?.innerText || '');
  }

  function omniProfileEmail(profile) {
    if (!Array.from(profile.querySelectorAll('h1,h2,h3,h4,h5,h6,legend,div,span,strong'))
      .some(node => clean(node.textContent).toLowerCase() === 'user details')) return '';
    const emails = new Set();
    const isEmailLabel = value => /^(?:email|email address)$/i.test(clean(value).replace(/:$/, '').trim());
    const labels = Array.from(profile.querySelectorAll('label,td,th,dt,span,strong,b,div,p'))
      .filter(node => isEmailLabel(node.textContent) || isEmailLabel(Array.from(node.childNodes).filter(child => child.nodeType === 3).map(child => child.textContent).join(' ')));
    for (const label of labels) {
      const linked = label.getAttribute('for') && profile.getElementById(label.getAttribute('for'));
      const cell = label.closest('td,th,dt');
      for (const node of [linked, label, label.nextElementSibling, cell?.nextElementSibling, label.parentElement]) {
        if (!node) continue;
        const value = clean(node.value || node.textContent);
        if (value.length > 160) continue;
        const matches = value.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
        for (const email of matches) emails.add(email.toLowerCase());
      }
    }
    return emails.size === 1 ? Array.from(emails)[0] : '';
  }

  function isOmniWorkflowGateExempt() {
    return isOmniPage() && omniStaffGateIdentity.email === 'bronwyn@livingculture.co.nz'
      && Date.now() < omniStaffGateIdentity.expiresAt;
  }

  async function refreshOmniWorkflowGateIdentity() {
    if (!isOmniPage()) return;
    const request = ++omniStaffGateRequest;
    omniStaffGateCheck?.abort();
    const controller = new AbortController();
    omniStaffGateCheck = controller;
    omniStaffGateIdentity = { email:'', expiresAt:0 };
    scheduleButtonPass();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      // This fixed, read-only URL is Omni's signed-in User Details page, not a quote contact.
      const url = new URL('/Cloud/Customers/UserDetails.aspx', location.origin);
      const response = await fetch(url.href, { credentials:'same-origin', cache:'no-store', signal:controller.signal });
      const finalUrl = new URL(response.url);
      if (!response.ok || finalUrl.origin !== url.origin || finalUrl.pathname.toLowerCase() !== url.pathname.toLowerCase() || finalUrl.search) return;
      const profile = new DOMParser().parseFromString(await response.text(), 'text/html');
      const email = omniProfileEmail(profile);
      if (request === omniStaffGateRequest) omniStaffGateIdentity = { email, expiresAt:Date.now() + 65000 };
    } catch { /* Unknown identity keeps the normal workflow checks in place. */ }
    finally {
      clearTimeout(timeout);
      if (request === omniStaffGateRequest) {
        omniStaffGateCheck = null;
        scheduleButtonPass();
      }
    }
  }

  function installOmniWorkflowGateIdentity() {
    if (!isOmniPage() || window.parent !== window) return;
    void refreshOmniWorkflowGateIdentity();
    setInterval(() => { if (document.visibilityState === 'visible') void refreshOmniWorkflowGateIdentity(); }, 60000);
    document.addEventListener('visibilitychange', () => {
      ++omniStaffGateRequest;
      omniStaffGateCheck?.abort();
      omniStaffGateIdentity = { email:'', expiresAt:0 };
      scheduleButtonPass();
      if (document.visibilityState === 'visible') void refreshOmniWorkflowGateIdentity();
    });
    window.addEventListener('pageshow', event => { if (event.persisted) void refreshOmniWorkflowGateIdentity(); });
    document.addEventListener('click', event => {
      const link = event.target.closest?.('a');
      if (link && /^(?:log out|change account)$/i.test(clean(link.textContent))) {
        ++omniStaffGateRequest;
        omniStaffGateCheck?.abort();
        omniStaffGateIdentity = { email:'', expiresAt:0 };
        scheduleButtonPass();
      }
    }, true);
  }

  function hubSpotGateStorageKey(orderId) {
    const normalizedOrderId = extractOrderId(orderId);
    return normalizedOrderId ? `${HUBSPOT_GATE_STORAGE_PREFIX}${normalizedOrderId}` : '';
  }

  function isHubSpotStepComplete(orderId) {
    const key = hubSpotGateStorageKey(orderId);
    if (!key) return false;
    if (completedHubSpotSteps.has(key)) return true;
    try {
      return window.localStorage.getItem(key) === '1';
    } catch (error) {
      return false;
    }
  }

  function quotePdfUnlockKey(orderId) {
    const normalizedOrderId = extractOrderId(orderId);
    return normalizedOrderId ? `${QUOTE_PDF_UNLOCK_PREFIX}${normalizedOrderId}` : '';
  }

  function isQuotePdfUnlocked(orderId) {
    if (isOmniWorkflowGateExempt()) return true;
    const key = quotePdfUnlockKey(orderId);
    if (!key) return false;
    if (isHubSpotStepComplete(orderId)) {
      try { window.localStorage.setItem(key, '1'); } catch (error) { /* HubSpot completion still unlocks this page. */ }
      return true;
    }
    try { return window.localStorage.getItem(key) === '1'; } catch (error) { return false; }
  }

  function markHubSpotStepComplete(orderId) {
    const key = hubSpotGateStorageKey(orderId);
    if (!key) return;
    completedHubSpotSteps.add(key);
    void prepareQuotePdfLink(currentQuotePdfOrderId()).catch(() => {});
    try {
      window.localStorage.setItem(key, '1');
      window.localStorage.setItem(quotePdfUnlockKey(orderId), '1');
    } catch (error) {
      // The controls still unlock for the current page even if storage is unavailable.
    }
    applyHubSpotApprovalGate(orderId);
  }

  function ensureHubSpotGateStyles() {
    if (document.getElementById('lc-omni-hubspot-gate-styles')) return;
    const style = document.createElement('style');
    style.id = 'lc-omni-hubspot-gate-styles';
    style.textContent = `.${HUBSPOT_GATE_CLASS} { display: none !important; }
      #${LEGACY_QUOTE_PDF_BUTTON_ID} { display: none !important; }
      #${QUOTE_PDF_BUTTON_ID}[data-hubspot-locked] { opacity: .5 !important; cursor: not-allowed !important; }`;
    (document.head || document.documentElement).appendChild(style);
  }

  // Temporary operational override: keep the prerequisite tracking code intact
  // so it can be restored after the current staff access issue is resolved.
  const HUBSPOT_PREREQUISITES_REQUIRED = false;

  function hubSpotPrerequisites() {
    if (!HUBSPOT_PREREQUISITES_REQUIRED) return [];
    if (!isOmniPage()) return [];
    if (isOmniWorkflowGateExempt()) return [];
    const heading = omniHeadingDraft();
    const order = extractOrderId(heading.orderId);
    if (!/^NZSO-\d+[A-Z]?$/.test(order)) return ['Save as Draft to obtain an NZSO number'];
    if (isQuotePdfUnlocked(order)) return [];
    if (heading.documentType !== 'quote' && !findButtonByLabel('Save As Draft') && !findButtonByLabel('Save To Draft')) return [];
    const key = order ? `lc-omni-hubspot-prerequisites:${order}` : '';
    const clicks = readHubSpotPrerequisiteSteps(key);
    claimPendingHubSpotDraft(key, clicks, heading);
    if (!clicks.quoteMemo && hasPersistedQuoteMemo()) {
      clicks.quoteMemo = true;
      persistHubSpotPrerequisiteSteps(key, clicks);
    }
    const saveLabel = findButtonByLabel('Save As Draft') || findButtonByLabel('Save To Draft') ? 'Save as Draft' : 'Save';
    return [!clicks.savedDraft && saveLabel, !clicks.quoteMemo && 'Quote Memo Info'].filter(Boolean);
  }

  function persistHubSpotPrerequisiteSteps(key, steps) {
    if (!key) return;
    hubSpotPrerequisiteClicks.set(key, steps);
    const value = JSON.stringify(steps);
    try { sessionStorage.setItem(key, value); } catch (error) { /* Memory and local storage remain available. */ }
    try { localStorage.setItem(key, value); } catch (error) { /* Memory and session storage remain available. */ }
  }

  function rememberPendingHubSpotDraft() {
    const heading = omniHeadingDraft();
    try {
      sessionStorage.setItem(HUBSPOT_PENDING_DRAFT_KEY, JSON.stringify({
        at:Date.now(),
        customer:clean(heading.customerName).toLowerCase(),
      }));
    } catch (error) { /* A current numbered quote can still record the click directly. */ }
  }

  function claimPendingHubSpotDraft(key, steps, heading) {
    if (!key || steps.savedDraft || heading.documentType !== 'quote') return;
    let pending = null;
    try { pending = JSON.parse(sessionStorage.getItem(HUBSPOT_PENDING_DRAFT_KEY) || 'null'); } catch (error) { return; }
    const currentCustomer = clean(heading.customerName).toLowerCase();
    const sameCustomer = !pending?.customer || !currentCustomer || pending.customer === currentCustomer;
    if (!pending || Date.now() - Number(pending.at || 0) > 300000 || !sameCustomer) return;
    try { sessionStorage.removeItem(HUBSPOT_PENDING_DRAFT_KEY); } catch (error) { /* The completed step is still recorded below. */ }
    steps.savedDraft = true;
    persistHubSpotPrerequisiteSteps(key, steps);
  }

  function hasPersistedQuoteMemo() {
    const labelled = document.querySelector('[aria-label="Delivery Instructions"], [data-lc-delivery-label] textarea, [data-lc-delivery-label] input:not([type="hidden"]), [data-lc-delivery-label] [contenteditable="true"]');
    const value = labelled?.isContentEditable ? labelled.textContent : labelled?.value || labelled?.getAttribute?.('value');
    return Boolean(clean(value || readMultilineNearLabel('Delivery Instructions')));
  }

  function readHubSpotPrerequisiteSteps(key) {
    const records = [hubSpotPrerequisiteClicks.get(key) || {}];
    for (const storage of ['localStorage', 'sessionStorage']) {
      try { records.push(JSON.parse(window[storage].getItem(key) || '{}')); } catch (error) { /* Other storage and in-memory steps remain usable. */ }
    }
    const steps = {};
    for (const step of ['savedDraft', 'quoteMemo']) if (records.some(record => record?.[step] === true)) steps[step] = true;
    hubSpotPrerequisiteClicks.set(key, steps);
    // Also migrate completion recorded by earlier versions in session storage.
    if (Object.keys(steps).length) {
      try {
        const value = JSON.stringify(steps);
        if (localStorage.getItem(key) !== value) localStorage.setItem(key, value);
      } catch (error) { /* Current-tab steps still work without persistent storage. */ }
    }
    return steps;
  }

  function applyHubSpotPrerequisiteGate() {
    const button = document.getElementById(HUBSPOT_BUTTON_ID);
    if (!button) return;
    const missing = hubSpotPrerequisites();
    if (missing.length) {
      button.dataset.prerequisiteLocked = '1';
      button.disabled = true;
      button.title = `Click ${missing.join(' and ')} before using HubSpot Deal.`;
      button.style.opacity = '.5';
      button.style.cursor = 'not-allowed';
    } else if (button.dataset.prerequisiteLocked) {
      delete button.dataset.prerequisiteLocked;
      button.disabled = false;
      button.title = '';
      button.style.opacity = '';
      button.style.cursor = 'pointer';
    }
  }

  function installHubSpotPrerequisiteHooks() {
    if (!isOmniPage() || hubSpotPrerequisiteHooksInstalled) return;
    hubSpotPrerequisiteHooksInstalled = true;
    document.addEventListener('click', event => {
      const control = event.target.closest?.('button, a, input[type="button"], input[type="submit"]');
      if (!control || control.disabled) return;
      const label = normalizeLabel(control.value || control.textContent || '');
      const step = control.id === 'lc-omni-quote-memo-button' || label === 'quote memo info' ? 'quoteMemo'
        : !control.id?.startsWith('lc-') && (
          label === 'save as draft'
          || label === 'save to draft'
          || (omniHeadingDraft().documentType === 'quote'
            && !findButtonByLabel('Save As Draft')
            && !findButtonByLabel('Save To Draft')
            && EXISTING_QUOTE_SAVE_LABELS.has(label))
        ) ? 'savedDraft' : '';
      const order = extractOrderId(hubSpotGateOrderId());
      if (!step) return;
      if (!order) {
        if (step === 'savedDraft') rememberPendingHubSpotDraft();
        return;
      }
      const key = `lc-omni-hubspot-prerequisites:${order}`;
      const clicks = readHubSpotPrerequisiteSteps(key);
      clicks[step] = true;
      persistHubSpotPrerequisiteSteps(key, clicks);
      applyHubSpotPrerequisiteGate();
    }, true);
    document.addEventListener('input', event => {
      if (!(event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLInputElement || event.target?.isContentEditable)) return;
      window.setTimeout(applyHubSpotPrerequisiteGate, 0);
    }, true);
    window.addEventListener('storage', event => {
      const order = extractOrderId(hubSpotGateOrderId());
      if (!order || ![`lc-omni-hubspot-prerequisites:${order}`, hubSpotGateStorageKey(order), quotePdfUnlockKey(order)].includes(event.key)) return;
      applyHubSpotPrerequisiteGate();
      applyHubSpotApprovalGate();
    });
  }

  function applyHubSpotApprovalGate(completedOrderId = '') {
    if (!isOmniPage()) return;
    ensureHubSpotGateStyles();
    const currentOrderId = hubSpotGateOrderId();
    const unlocked = isOmniWorkflowGateExempt() || Boolean(
      currentOrderId &&
      (extractOrderId(completedOrderId) === currentOrderId || isHubSpotStepComplete(currentOrderId))
    );

    document.querySelectorAll('button, a, input[type="button"], input[type="submit"]').forEach((element) => {
      if (element.id?.startsWith('lc-')) return;
      const label = normalizeLabel(element.value || element.textContent || '');
      if (!HUBSPOT_GATED_LABELS.has(label)) return;
      element.classList.toggle(HUBSPOT_GATE_CLASS, !unlocked);
    });

    const downloadButton = document.getElementById(QUOTE_PDF_BUTTON_ID);
    if (downloadButton) {
      downloadButton.classList.remove(HUBSPOT_GATE_CLASS);
      const downloadUnlocked = omniHeadingDraft().documentType === 'sales-order' || isQuotePdfUnlocked(currentOrderId);
      if (!downloadUnlocked) {
        downloadButton.dataset.hubspotLocked = '1';
        downloadButton.disabled = true;
        downloadButton.title = 'Confirm the HubSpot Deal step before downloading this quote.';
      } else if (downloadButton.dataset.hubspotLocked) {
        delete downloadButton.dataset.hubspotLocked;
        downloadButton.disabled = false;
        downloadButton.title = '';
      }
    }
    addConvertToSalesOrderButton();
  }

  function deriveBranchFromRep(repName) {
    const raw = clean(repName);
    const code = raw.split('-')[0].trim().toUpperCase();
    if (!code) return '';
    if (code === 'NAP') return 'NPE';
    return LC_BRANCHES.some(([branchCode]) => branchCode === code) ? code : '';
  }

  function cleanProductLine(value) {
    let text = clean(value)
      .replace(/\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi, ' ')
      .replace(/\b[0-9a-f]{12,}\b/gi, ' ')
      .replace(/\bnull\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    const skuStart = text.match(/\b[A-Z]{2,5}\d{4,}(?:-\d+)?\b/);
    if (skuStart && typeof skuStart.index === 'number') {
      text = text.slice(skuStart.index);
    }

    const descOnly = text.match(/\b[A-Z]{2,5}\d{4,}(?:-\d+)?\s*:\s*(.+?)(?=\s+\b[A-Z]{2,5}\d{4,}(?:-\d+)?\s*:|$)/);
    if (descOnly && descOnly[1]) {
      text = clean(descOnly[1]);
    } else {
      text = text.replace(/^[A-Z]{2,5}\d{4,}(?:-\d+)?\s*:\s*/i, '').trim();
    }

    if (!text) return '';
    if (/^total:?$/i.test(text)) return '';
    if (/add more items|export|import|before tax|tax|discount|subtotal|total/i.test(text) && text.length < 48) return '';
    if (/^\d[\d\s,.-]*$/.test(text)) return '';
    return text;
  }

  function cleanQuantity(value) {
    const text = clean(value);
    if (!text) return '';
    const match = text.match(/-?\d+(?:\.\d+)?/);
    if (!match) return '';
    const number = Number(match[0]);
    if (!Number.isFinite(number) || number <= 0) return '';
    return Number.isInteger(number) ? String(number) : String(number).replace(/\.0+$/, '');
  }

  function productLineWithQuantity(productText, quantityText) {
    const product = cleanProductLine(productText);
    if (!product) return '';
    if (/^\d+(?:\.\d+)?\s*x\s+/i.test(product)) return product;
    const quantity = cleanQuantity(quantityText);
    return quantity ? `${quantity} x ${product}` : product;
  }

  function productCompareKey(value) {
    return cleanProductLine(value)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function parseNumberText(value) {
    const match = clean(value).replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
    if (!match) return '';
    const number = Number(match[0]);
    return Number.isFinite(number) ? String(number) : '';
  }

  function parseMoneyText(value) {
    const match = clean(value).replace(/,/g, '').match(/-?\d+(?:\.\d{1,4})?/);
    if (!match) return '';
    const number = Number(match[0]);
    return Number.isFinite(number) ? number.toFixed(2) : '';
  }

  function readObjectValue(object, names) {
    if (!object || typeof object !== 'object') return '';
    const entries = Object.entries(object);
    for (const wanted of names) {
      const found = entries.find(([key]) => key.toLowerCase() === wanted.toLowerCase());
      if (found && found[1] !== null && found[1] !== undefined) return found[1];
    }
    for (const wanted of names) {
      const found = entries.find(([key]) => key.toLowerCase().includes(wanted.toLowerCase()));
      if (found && found[1] !== null && found[1] !== undefined) return found[1];
    }
    return '';
  }

  function skuFromText(value) {
    const match = clean(value).match(/\b[A-Z]{1,8}\d{3,}(?:-\d+)?\b/);
    return match ? match[0].toUpperCase() : '';
  }

  function lineItemCompareKey(item) {
    return [
      clean(item?.sku).toUpperCase(),
      cleanProductLine(item?.name).toLowerCase()
    ].filter(Boolean).join('|');
  }

  function isHubSpotProductLineItem(item) {
    const name = clean(item?.name);
    if (!name) return false;
    if (/^shipping\b/i.test(name)) return false;
    if (/\b(freight|delivery|courier|install(?:ation)?\s*(?:team|fee|service)?|additional charges?|service charge)\b/i.test(name)) return false;
    return true;
  }

  function enrichLineItemsFromApi(items) {
    const apiProductItems = apiLineItemCache.filter(isHubSpotProductLineItem);
    if (!apiProductItems.length) return items;
    if (items.length && items.every((item) => !clean(item.price) && !clean(item.total)) && apiProductItems.length === items.length) {
      return apiProductItems;
    }

    const apiByKey = new Map();
    apiProductItems.forEach((item) => {
      const key = lineItemCompareKey(item);
      if (key) apiByKey.set(key, item);
    });

    return items.map((item, index) => {
      const apiItem = apiByKey.get(lineItemCompareKey(item)) || apiProductItems[index] || {};
      return {
        ...item,
        price: clean(item.price) || clean(apiItem.price),
        total: clean(item.total) || clean(apiItem.total)
      };
    });
  }

  function tableHeaderMap(table) {
    const headerRow = Array.from(table.querySelectorAll('tr')).find((row) =>
      Array.from(row.querySelectorAll('th,td')).some((cell) => /product|description|quantity|price|total/i.test(cell.textContent || ''))
    );
    if (!headerRow) return {};

    return Array.from(headerRow.querySelectorAll('th,td')).reduce((map, cell, index) => {
      const label = normalizeLabel(cell.textContent || '');
      if (label) map[label] = index;
      return map;
    }, {});
  }

  function indexForHeader(headers, names) {
    for (const name of names) {
      if (typeof headers[name] === 'number') return headers[name];
    }
    const labels = Object.keys(headers);
    for (const label of labels) {
      if (names.some((name) => label.includes(name))) return headers[label];
    }
    return -1;
  }

  function cellText(cells, index) {
    if (index < 0 || !cells[index]) return '';
    const cell = cells[index];
    const control = cell.querySelector('input:not([type="hidden"]), textarea, select');
    return clean(
      control?.value ||
      control?.getAttribute('value') ||
      cell.getAttribute('title') ||
      cell.getAttribute('aria-label') ||
      cell.textContent ||
      ''
    );
  }

  function extractOmniTableLineItems() {
    const items = [];
    const tables = Array.from(document.querySelectorAll('table')).filter(isVisible);
    for (const table of tables) {
      const headers = tableHeaderMap(table);
      const codeIndex = indexForHeader(headers, ['code']);
      const productIndex = indexForHeader(headers, ['product']);
      const quantityIndex = indexForHeader(headers, ['qty ordered', 'quantity', 'qty']);
      const optionIndex = indexForHeader(headers, ['option1', 'option 1']);
      const commentsIndex = indexForHeader(headers, ['comments', 'comment']);
      const priceIndex = indexForHeader(headers, ['unit price', 'price']);
      const amountIndex = indexForHeader(headers, ['amount nzd', 'amount', 'total']);
      if (codeIndex < 0 || productIndex < 0 || quantityIndex < 0) continue;

      for (const row of Array.from(table.querySelectorAll('tr')).filter(isVisible)) {
        const cells = Array.from(row.querySelectorAll('td,th'));
        if (cells.length <= Math.max(codeIndex, productIndex, quantityIndex)) continue;
        const sku = clean(cellText(cells, codeIndex)).toUpperCase();
        const name = clean(cellText(cells, productIndex));
        const quantity = cleanQuantity(cellText(cells, quantityIndex));
        if (!sku || !name || !quantity) continue;
        if (/^(?:code|search\.\.\.)$/i.test(sku) || /^(?:product|search\.\.\.)$/i.test(name)) continue;
        if (!/^[A-Z0-9][A-Z0-9._/-]{2,}$/i.test(sku)) continue;
        const option = clean(cellText(cells, optionIndex));
        const comments = clean(cellText(cells, commentsIndex));
        const price = parseMoneyText(cellText(cells, priceIndex));
        const total = parseMoneyText(cellText(cells, amountIndex));
        items.push({ sku, name, quantity, option, comments, price, total });
      }
    }
    const seen = new Set();
    return items.filter(item => {
      const key = [item.sku, item.name, item.quantity, item.option].join('|').toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).slice(0, 30);
  }

  function omniProductText(items = extractOmniTableLineItems()) {
    return items.map(item => {
      const option = item.option ? ` (${item.option})` : '';
      const comments = item.comments ? ` — ${item.comments}` : '';
      return `${item.quantity} x ${item.sku}: ${item.name}${option}${comments}`;
    }).join('\n');
  }

  function extractHubSpotLineItems() {
    if (isOmniPage()) {
      const commercialItems = extractOmniHubSpotCommercialItems();
      if (commercialItems !== null) return commercialItems;
      const omniItems = extractOmniTableLineItems();
      if (omniItems.length) {
        return omniItems.map(item => ({
          name: item.option ? `${item.name} - ${item.option}` : item.name,
          sku: item.sku,
          quantity: item.quantity,
          price: item.price,
          total: item.total
        }));
      }
    }
    const items = [];
    const tables = Array.from(document.querySelectorAll('table')).filter(isVisible);

    for (const table of tables) {
      const headers = tableHeaderMap(table);
      const productIndex = indexForHeader(headers, ['product']);
      const quantityIndex = indexForHeader(headers, ['quantity', 'qty']);
      const priceIndex = indexForHeader(headers, ['price', 'unit price']);
      const totalIndex = indexForHeader(headers, ['total', 'amount']);

      if (productIndex < 0 || quantityIndex < 0) continue;

      const rows = Array.from(table.querySelectorAll('tbody tr, tr')).filter(isVisible);
      for (const row of rows) {
        const cells = Array.from(row.querySelectorAll('td,th'));
        if (cells.length <= Math.max(productIndex, quantityIndex)) continue;

        const rowText = clean(row.textContent || '');
        if (!rowText || /^(product|description)\b/i.test(rowText)) continue;
        if (/^total:?$/i.test(rowText) || /add more items|export|import/i.test(rowText)) continue;

        const productCell = cells[productIndex];
        const productLink = productCell?.querySelector('a');
        const productControl = productCell?.querySelector('input:not([type="hidden"]), textarea, select');
        const rawName = productControl?.value ||
          productControl?.getAttribute('value') ||
          productLink?.textContent ||
          productLink?.getAttribute('title') ||
          productLink?.getAttribute('aria-label') ||
          productCell?.textContent ||
          '';
        const name = cleanProductLine(rawName);
        const quantity = parseNumberText(cellText(cells, quantityIndex));
        const price = parseMoneyText(cellText(cells, priceIndex));
        const total = parseMoneyText(cellText(cells, totalIndex));
        const rowControlValues = Array.from(row.querySelectorAll('input:not([type="hidden"]), textarea, select'))
          .map(control => clean(control.value || control.getAttribute('value') || ''))
          .filter(Boolean)
          .join(' ');
        const sku = skuFromText(rowText) || skuFromText(rowControlValues) || skuFromText(rawName);

        if (!name || !quantity) continue;
        if (/tax|discount|subtotal|total/i.test(name) && name.length < 30) continue;
        if (!isHubSpotProductLineItem({ name, sku })) continue;

        items.push({
          name,
          sku,
          quantity,
          price,
          total
        });
      }
    }

    const enrichedItems = items.length ? enrichLineItemsFromApi(items) : apiLineItemCache.filter(isHubSpotProductLineItem);

    const unique = [];
    const seen = new Set();
    for (const item of enrichedItems) {
      const key = [item.sku, item.name, item.quantity, item.price, item.total].map(clean).join('|').toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      unique.push(item);
    }
    return unique.slice(0, 30);
  }

  function extractOmniHubSpotCommercialItems() {
    const label = text => clean(text).toLowerCase().replace(/^\d+\s*/, '').replace(/[^a-z0-9]/g, '');
    const read = cell => {
      if (!cell) return '';
      const controls = [...cell.querySelectorAll('input:not([type="hidden"]),textarea,select')].filter(isVisible);
      const live = controls.map(control => clean(control.value)).find(Boolean);
      return live || clean(cell.textContent);
    };
    const number = text => {
      const value = clean(text).replace(/(?:NZD|NZ\$|\$|,|%)/gi, '').trim();
      return /^-?\d+(?:\.\d+)?$/.test(value) ? Number(value) : null;
    };
    const grids = [];
    for (const table of [...document.querySelectorAll('table')].filter(isVisible)) {
      const rows = [...table.rows].filter(row => row.closest('table') === table && isVisible(row));
      const header = rows.find(row => {
        const names = [...row.cells].map(cell => label(cell.textContent));
        return ['code','product','qtyordered','unitprice'].every(name => names.includes(name));
      });
      if (header) grids.push({rows,header,headers:[...header.cells].map(cell => label(cell.textContent))});
    }
    if (!grids.length) return null;
    if (grids.length !== 1) throw new Error('More than one Omni product grid is visible. Close other previews before creating the HubSpot deal.');
    const {rows,header,headers} = grids[0];
    const cell = (row,name) => row.cells[headers.indexOf(name)];
    const items = rows.filter(row => row !== header && label(read(cell(row,'bomload'))) !== 'use').map(row => {
      const sku = read(cell(row,'code')), name = read(cell(row,'product')), quantity = number(read(cell(row,'qtyordered')));
      if (!sku || /^search\b/i.test(sku) || !name || quantity === null || quantity <= 0) return null;
      const unitPrice = number(read(cell(row,'unitprice')));
      const totalCell = cell(row,'amountnzd') || cell(row,'amount');
      const total = number(read(totalCell));
      const discountPercent = number(read(cell(row,'disc')));
      const discountAmount = number(read(cell(row,'totaldiscount')));
      const fullyDiscounted = discountPercent !== null && discountPercent >= 100
        || unitPrice !== null && unitPrice > 0 && discountAmount !== null
          && discountAmount + 0.01 >= unitPrice * quantity;
      const netTotal = total !== null ? total : fullyDiscounted ? 0 : null;
      let price = '';
      if (netTotal !== null && netTotal >= 0) {
        const targetCents = Math.round(netTotal * 100);
        // HubSpot accepts up to six decimals for line-item unit prices. Use the
        // least precision needed for quantity x unit price to match Omni's
        // displayed two-decimal line amount.
        for (let decimals = 2; decimals <= 6; decimals += 1) {
          const candidate = (netTotal / quantity).toFixed(decimals);
          if (Math.round(Number(candidate) * quantity * 100) === targetCents) {
            const [whole, fraction = ''] = candidate.split('.');
            price = whole + '.' + fraction.replace(/0+$/, '').padEnd(2, '0');
            break;
          }
        }
        // Trust the net line amount entered in Omni. A six-decimal fallback
        // keeps unusual bundle calculations from blocking the entire deal;
        // staff can verify the selected lines in the review before sending.
        if (!price) price = (netTotal / quantity).toFixed(6);
      } else if (!totalCell && unitPrice !== null && unitPrice >= 0 && !(discountPercent > 0) && !(discountAmount > 0)) price = unitPrice.toFixed(2);
      const options = ['option1','option2','option3'].map(option => read(cell(row,option))).filter(Boolean);
      return {sku,name:options.length ? name + ' - ' + options.join(', ') : name,quantity:String(quantity),
        price,total:netTotal === null ? '' : netTotal.toFixed(2),
        listPrice:unitPrice === null ? '' : unitPrice.toFixed(2),discountPercent,discountAmount,priceIsNet:true,
        description:[unitPrice !== null ? 'Omni unit price: NZD ' + unitPrice.toFixed(2) : '',discountPercent !== null ? 'Discount: ' + discountPercent + '%' : '',discountAmount !== null ? 'Line discount: NZD ' + discountAmount.toFixed(2) : '',netTotal !== null ? 'Net line amount: NZD ' + netTotal.toFixed(2) : ''].filter(Boolean).join('; ')};
    }).filter(Boolean);
    if (items.length > 50) throw new Error('This quote has more than 50 commercial lines. Review the HubSpot transfer manually; no lines were sent.');
    return items;
  }

  function lineItemsFromProductText(productText) {
    const lines = cleanMultiline(productText)
      .split('\n')
      .map(clean)
      .filter(Boolean);
    const items = [];

    for (const line of lines) {
      const quantityMatch = line.match(/^(\d+(?:\.\d+)?)\s*x\s+(.+)$/i);
      const quantity = quantityMatch ? cleanQuantity(quantityMatch[1]) || '1' : '1';
      const rawName = quantityMatch ? quantityMatch[2] : line;
      const name = cleanProductLine(rawName);
      if (!name) continue;
      if (!isHubSpotProductLineItem({ name, sku: skuFromText(line) })) continue;
      items.push({
        name,
        sku: skuFromText(line),
        quantity,
        price: '',
        total: ''
      });
    }

    const unique = [];
    const seen = new Set();
    for (const item of items) {
      const key = [item.sku, item.name, item.quantity].map(clean).join('|').toLowerCase();
      if (!key || seen.has(key) || !isHubSpotProductLineItem(item)) continue;
      seen.add(key);
      unique.push(item);
    }
    return unique.slice(0, 30);
  }

  function extractQuoteProductLines() {
    const products = [];
    const tables = Array.from(document.querySelectorAll('table')).filter(isVisible);

    for (const table of tables) {
      const headerCells = Array.from(table.querySelectorAll('thead th, tr th'))
        .map((cell) => normalizeLabel(cell.textContent || ''));
      const hasProductHeader = headerCells.includes('product');
      const hasQuantityHeader = headerCells.includes('quantity');
      const hasPriceHeader = headerCells.includes('price');

      // Target the quote lines table shape only.
      if (!hasProductHeader || !hasQuantityHeader || !hasPriceHeader) continue;

      const rows = Array.from(table.querySelectorAll('tbody tr, tr'))
        .filter(isVisible);

      for (const row of rows) {
        const rowText = clean(row.textContent || '');
        if (!rowText) continue;
        if (/^total:?$/i.test(rowText) || /^add more items/i.test(rowText)) continue;
        if (/additional charges and services/i.test(rowText)) continue;

        const cells = Array.from(row.querySelectorAll('td,th'));
        const productColumnIndex = headerCells.indexOf('product');
        const quantityColumnIndex = headerCells.indexOf('quantity');
        const productCell = cells[productColumnIndex >= 0 ? productColumnIndex : 1] || row.querySelector('td:nth-child(2), th:nth-child(2)') || row.querySelector('td,th');
        const quantityCell = quantityColumnIndex >= 0 ? cells[quantityColumnIndex] : null;
        const productLink = productCell?.querySelector('a') || row.querySelector('a');
        const productText = productLineWithQuantity(
          productLink?.textContent ||
          productLink?.getAttribute('title') ||
          productLink?.getAttribute('aria-label') ||
          '',
          quantityCell?.textContent || ''
        );

        // Accept product lines that include a SKU prefix pattern in the visible row.
        if (!productText || !/\b[A-Z]{1,8}\d{3,}(?:-\d+)?\b/.test(rowText)) continue;
        products.push(productText);
      }
    }

    const unique = [];
    const seen = new Set();
    for (const line of products) {
      const cleaned = cleanProductLine(line);
      if (!cleaned) continue;
      const key = productCompareKey(cleaned);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      unique.push(cleaned);
    }
    return unique.slice(0, 8);
  }

  function getAnchorBestProductText(anchor) {
    if (!anchor) return '';
    const candidates = [
      anchor.getAttribute('title'),
      anchor.getAttribute('aria-label'),
      anchor.dataset?.originalTitle,
      anchor.dataset?.title,
      anchor.textContent
    ];
    for (const candidate of candidates) {
      const line = cleanProductLine(candidate || '');
      if (line) return line;
    }
    return '';
  }

  function siteVisitPlannerUrl(payload) {
    const params = new URLSearchParams();
    params.set('planner', 'site-visit');
    params.set('siteVisit', '1');
    params.set('tab', 'site-visit');
    params.set('view', 'site-visit');
    if (payload.lcBranch) params.set('siteVisitBranch', payload.lcBranch);
    if (payload.bookedDate) params.set('siteVisitDate', payload.bookedDate);
    if (payload.orderId) params.set('siteVisitOrderId', payload.orderId.toUpperCase());
    if (payload.id) params.set('siteVisitId', payload.id);
    return `${WORKFLOW_PLANNER_URL}?${params.toString()}`;
  }

  function openPlannerWithCard(url) {
    try {
      if (typeof GM_openInTab === 'function') {
        GM_openInTab(url, { active: true, insert: true });
        return true;
      }
    } catch (error) {}
    return false;
  }

  function extractProductLines() {
    if (isOmniPage()) {
      const productText = omniProductText();
      if (productText) return productText;
    }
    const quoteProducts = extractQuoteProductLines();
    if (quoteProducts.length) return quoteProducts.join('\n');

    const products = [];

    // Primary: quote line anchors that usually look like "SKU: Description".
    const quoteAnchors = Array.from(document.querySelectorAll('table a'))
      .filter(isVisible)
      .map((anchor) => getAnchorBestProductText(anchor))
      .filter(Boolean);

    if (quoteAnchors.length) {
      quoteAnchors.forEach((line) => products.push(line));
    }

    const productHeaders = Array.from(document.querySelectorAll('th, td, div, span'))
      .filter(isVisible)
      .filter((node) => normalizeLabel(node.textContent || '') === 'product');

    for (const header of productHeaders) {
      const table = header.closest('table');
      if (!table) continue;

      const headerRow = header.closest('tr');
      if (!headerRow) continue;
      const headerCells = Array.from(headerRow.children);
      const productColumnIndex = headerCells.indexOf(header.closest('th, td'));
      if (productColumnIndex < 0) continue;

      const rows = Array.from(table.querySelectorAll('tbody tr'));
      for (const row of rows) {
        if (!isVisible(row)) continue;
        const cells = Array.from(row.children);
        if (!cells[productColumnIndex]) continue;
        const cell = cells[productColumnIndex];

        const anchor = cell.querySelector('a');
        const raw = cleanProductLine(anchor ? getAnchorBestProductText(anchor) : cell.textContent || '');
        if (!raw) continue;

        products.push(raw);
      }
    }

    // Additional fallback: rows that contain SKU + product description in adjacent cells.
    if (!products.length) {
      const rows = Array.from(document.querySelectorAll('table tr')).filter(isVisible);
      rows.forEach((row) => {
        const cells = Array.from(row.querySelectorAll('td,th'));
        if (!cells.length) return;
        const rowText = clean(row.textContent || '');
        if (!/\b[A-Z]{1,8}\d{3,}(?:-\d+)?\b/.test(rowText)) return;

        const bestCell = cells
          .map((cell) => {
            const line = cleanProductLine(cell.textContent || '');
            return { line, len: line.length };
          })
          .filter((item) => item.line && item.len > 10)
          .sort((a, b) => b.len - a.len)[0];

        if (bestCell?.line) products.push(bestCell.line);
      });
    }

    // Fallback for editable line inputs if table selectors fail.
    if (!products.length) {
      const inputs = document.querySelectorAll(
        'input[placeholder*="product" i], input[placeholder*="description" i], textarea[placeholder*="description" i]'
      );
      inputs.forEach((node) => {
        if (!isVisible(node)) return;
        const value = cleanProductLine(node.value || '');
        if (!value) return;
        products.push(value);
      });
    }

    const unique = [];
    const seen = new Set();
    for (const line of products) {
      const key = line.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      unique.push(line);
    }

    // If we still have nothing useful from DOM, allow API-captured lines as final fallback.
    if (!unique.length && apiProductCache.length) {
      return apiProductCache.join('\n');
    }

    return unique.slice(0, 8).join('\n');
  }

  function collectProductCandidatesFromObject(node, out) {
    if (!node) return;
    if (Array.isArray(node)) {
      node.forEach((item) => collectProductCandidatesFromObject(item, out));
      return;
    }
    if (typeof node !== 'object') return;

    const keys = Object.keys(node);
    const keySet = new Set(keys.map((key) => key.toLowerCase()));
    const possibleLine =
      keySet.has('product') ||
      keySet.has('productname') ||
      keySet.has('itemname') ||
      keySet.has('description') ||
      keySet.has('itemdescription') ||
      keySet.has('sku') ||
      keySet.has('productsku');

    if (possibleLine) {
      const candidates = [
        node.ProductName,
        node.Product,
        node.ItemName,
        node.Description,
        node.ItemDescription,
        node.Comment,
        node.ProductDescription
      ];
      candidates.forEach((raw) => {
        const value = clean(raw);
        if (!value) return;
        if (/^total:?$/i.test(value)) return;
        if (/^\d[\d\s,.-]*$/.test(value)) return;
        if (/tax|discount|subtotal|total/i.test(value) && value.length < 30) return;
        if (!/[a-z]/i.test(value)) return;
        out.push(value);
      });
    }

    keys.forEach((key) => {
      collectProductCandidatesFromObject(node[key], out);
    });
  }

  function collectLineItemCandidatesFromObject(node, out) {
    if (!node) return;
    if (Array.isArray(node)) {
      node.forEach((item) => collectLineItemCandidatesFromObject(item, out));
      return;
    }
    if (typeof node !== 'object') return;

    const keySet = new Set(Object.keys(node).map((key) => key.toLowerCase()));
    const hasProduct =
      keySet.has('product') ||
      keySet.has('productname') ||
      keySet.has('itemname') ||
      keySet.has('description') ||
      keySet.has('itemdescription') ||
      keySet.has('sku') ||
      keySet.has('productsku') ||
      keySet.has('productcode');
    const hasQuantity =
      keySet.has('quantity') ||
      keySet.has('qty') ||
      keySet.has('orderquantity') ||
      keySet.has('orderedquantity');

    if (hasProduct && hasQuantity) {
      const rawName = readObjectValue(node, [
        'ProductName',
        'Product',
        'ItemName',
        'Description',
        'ItemDescription',
        'ProductDescription',
        'Name'
      ]);
      const name = cleanProductLine(rawName);
      const quantity = cleanQuantity(readObjectValue(node, [
        'Quantity',
        'Qty',
        'OrderQuantity',
        'OrderedQuantity'
      ]));
      const price = parseMoneyText(readObjectValue(node, [
        'Price',
        'UnitPrice',
        'Unit Price',
        'SalePrice',
        'SellPrice',
        'Sale Price',
        'UnitCost',
        'Unit Cost'
      ]));
      const total = parseMoneyText(readObjectValue(node, [
        'Total',
        'LineTotal',
        'Line Total',
        'Amount',
        'Subtotal',
        'SubTotal'
      ]));
      const sku = clean(readObjectValue(node, [
        'SKU',
        'Sku',
        'ProductSKU',
        'ProductSku',
        'ProductCode',
        'Code'
      ])).toUpperCase() || skuFromText(rawName);

      if (name && quantity && (price || total)) {
        out.push({ name, sku, quantity, price, total });
      }
    }

    Object.keys(node).forEach((key) => {
      collectLineItemCandidatesFromObject(node[key], out);
    });
  }

  function extractProductsFromApiPayload(payload) {
    const candidates = [];
    collectProductCandidatesFromObject(payload, candidates);
    const unique = [];
    const seen = new Set();
    for (const rawLine of candidates) {
      const line = cleanProductLine(rawLine);
      if (!line) continue;
      const key = line.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      unique.push(line);
    }
    return unique.slice(0, 8);
  }

  function extractLineItemsFromApiPayload(payload) {
    const candidates = [];
    collectLineItemCandidatesFromObject(payload, candidates);
    const unique = [];
    const seen = new Set();
    for (const item of candidates) {
      const key = [item.sku, item.name, item.quantity, item.price, item.total].map(clean).join('|').toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      unique.push(item);
    }
    return unique.slice(0, 30);
  }

  function inspectApiTextForProducts(text) {
    if (!text || typeof text !== 'string') return;
    if (text.length < 5 || text[0] !== '{' && text[0] !== '[') return;
    try {
      const json = JSON.parse(text);
      const products = extractProductsFromApiPayload(json);
      if (products.length) apiProductCache = products;
      const lineItems = extractLineItemsFromApiPayload(json);
      if (lineItems.length) apiLineItemCache = lineItems;
    } catch (error) {
      // Not JSON payload
    }
  }

  function hookNetworkForProductLines() {
    const nativeFetch = window.fetch;
    if (nativeFetch && !window.__lcSiteVisitFetchHooked) {
      window.__lcSiteVisitFetchHooked = true;
      window.fetch = async function patchedFetch(...args) {
        const response = await nativeFetch.apply(this, args);
        try {
          const url = String((args[0] && args[0].url) || args[0] || '');
          if (/sale|quote|order|advancedsale/i.test(url)) {
            response.clone().text().then(inspectApiTextForProducts).catch(() => {});
          }
        } catch (error) {
          // ignore
        }
        return response;
      };
    }

    if (!window.__lcSiteVisitXhrHooked) {
      window.__lcSiteVisitXhrHooked = true;
      const open = XMLHttpRequest.prototype.open;
      const send = XMLHttpRequest.prototype.send;
      XMLHttpRequest.prototype.open = function patchedOpen(method, url, ...rest) {
        this.__lcReqUrl = String(url || '');
        return open.call(this, method, url, ...rest);
      };
      XMLHttpRequest.prototype.send = function patchedSend(...args) {
        this.addEventListener('load', function onLoad() {
          try {
            if (!/sale|quote|order|advancedsale/i.test(this.__lcReqUrl || '')) return;
            if (typeof this.responseText !== 'string') return;
            inspectApiTextForProducts(this.responseText);
          } catch (error) {
            // ignore
          }
        });
        return send.apply(this, args);
      };
    }
  }

  function localDateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  function siteVisitBranchCode(value) {
    const raw = clean(value).toUpperCase();
    if (!raw) return '';
    return raw.split(/[\s/-]+/)[0] || '';
  }

  function parseSiteVisitTime(value) {
    const raw = clean(value).toLowerCase();
    const match = raw.match(/^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/);
    if (!match) return null;
    let hour = Number(match[1]);
    const minute = Number(match[2] || 0);
    const meridiem = match[3] || '';
    if (!Number.isFinite(hour) || !Number.isFinite(minute) || minute < 0 || minute >= 60) return null;
    if (meridiem === 'pm' && hour < 12) hour += 12;
    if (meridiem === 'am' && hour === 12) hour = 0;
    if (hour < 0 || hour > 23) return null;
    return (hour * 60) + minute;
  }

  function normaliseVisitorName(value) {
    return clean(value).toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function visitorNameParts(value) {
    const text = clean(value);
    if (!text) return [];
    return text
      .replace(/\band\b/gi, '/')
      .split(/[\/,&+]+/g)
      .map((part) => clean(part))
      .filter(Boolean);
  }

  function visitorNameKeys(value) {
    const text = clean(value);
    if (!text) return [];
    const keys = new Set();
    const parts = visitorNameParts(text);

    (parts.length ? parts : [text]).forEach((part) => {
      const full = normaliseVisitorName(part);
      const first = normaliseVisitorName(part.split(/\s+/)[0]);
      if (full) keys.add(full);
      if (first) keys.add(first);
    });

    return Array.from(keys);
  }

  function singleVisitByOptions() {
    const names = workflowRepOptions.length ? workflowRepOptions : VISIT_BY;
    const seen = new Set();
    return [...names, 'James', 'Ray']
      .flatMap(visitorNameParts)
      .map(clean)
      .filter(Boolean)
      .filter((name) => {
        const key = normaliseVisitorName(name);
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      })
      .sort((left, right) => left.localeCompare(right));
  }

  function visitByOptions(exclude = '') {
    const excluded = normaliseVisitorName(exclude);
    const options = singleVisitByOptions();
    return [''].concat(options.filter((name) => normaliseVisitorName(name) !== excluded));
  }

  function quoteCreatorVisitor(rep) {
    const options = singleVisitByOptions();
    const full = normaliseVisitorName(rep);
    const stripBranch = value => clean(value).replace(/^[A-Z]{2,5}\s*[-\u2013\u2014]\s*/i, '');
    const name = normaliseVisitorName(stripBranch(rep));
    if (!name) return '';
    const exact = options.find(option => normaliseVisitorName(option) === full);
    if (exact) return exact;
    const plain = options.find(option => normaliseVisitorName(option) === name);
    if (plain) return plain;
    const matches = options.filter(option => normaliseVisitorName(stripBranch(option)) === name);
    return matches.length === 1 ? matches[0] : '';
  }

  function selectedVisitBy() {
    const first = clean(field('lcSvVisitBy')?.value || '');
    const second = clean(field('lcSvVisitBy2')?.value || '');
    return Array.from(new Set([first, second].filter(Boolean))).join(' / ');
  }

  function setSelectOptions(select, options, blankLabel, currentValue = '') {
    if (!select) return;
    select.innerHTML = options.map((value) => {
      const label = value || blankLabel;
      return `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`;
    }).join('');
    if (options.includes(currentValue)) select.value = currentValue;
  }

  function refreshVisitBySelects() {
    const first = field('lcSvVisitBy');
    const second = field('lcSvVisitBy2');
    let firstValue = clean(first?.value || '') || quoteCreatorVisitor(first?.dataset.quoteCreator || '');
    const secondValue = clean(second?.value || '');
    if (!visitByOptions(secondValue).includes(firstValue)) firstValue = quoteCreatorVisitor(first?.dataset.quoteCreator || firstValue);
    setSelectOptions(first, visitByOptions(secondValue), 'Visit by', firstValue);
    setSelectOptions(second, visitByOptions(first?.value || ''), 'Second rep (optional)', secondValue);
  }

  function loadRepOptions() {
    refreshVisitBySelects();
    return Promise.resolve(workflowRepOptions);
  }

  function sameVisitor(left, right) {
    const leftKeys = new Set(visitorNameKeys(left));
    if (!leftKeys.size) return false;
    return visitorNameKeys(right).some((key) => leftKeys.has(key));
  }

  function bookingBlocksSelectedVisitor(booking, selectedVisitBy) {
    if (!clean(selectedVisitBy)) return false;
    return sameVisitor(booking?.visitBy, selectedVisitBy);
  }

  function conflictBookingForTime(optionTime, bookings) {
    const optionStart = parseSiteVisitTime(optionTime);
    if (optionStart === null) return null;
    return (bookings || []).find((booking) => {
      if (Number.isFinite(booking.teslaStart) && Number.isFinite(booking.teslaEnd)) {
        return optionStart - 20 < booking.teslaEnd && optionStart + 40 > booking.teslaStart;
      }
      const bookedStart = parseSiteVisitTime(booking.time);
      if (bookedStart === null) return false;
      return Math.abs(optionStart - bookedStart) < 60;
    }) || null;
  }

  function hasBookingConflict(optionTime, bookings) {
    return Boolean(conflictBookingForTime(optionTime, bookings));
  }

  function existingSiteVisit(payload, bookings) {
    const order = clean(payload.orderId).toUpperCase();
    const time = parseSiteVisitTime(payload.time);
    if (!order || time === null) return null;
    const visitors = value => visitorNameParts(value).map(normaliseVisitorName).sort().join('/');
    return (bookings || []).find(booking => clean(booking.orderId).toUpperCase() === order
      && clean(booking.bookedDate) === payload.bookedDate
      && parseSiteVisitTime(booking.time) === time
      && siteVisitBranchCode(booking.lcBranch) === siteVisitBranchCode(payload.lcBranch)
      && visitors(booking.visitBy) === visitors(payload.visitBy)) || null;
  }

  function bookingsCacheKey(date, branch, visitBy, teslaBooked) {
    return `${clean(date)}|${siteVisitBranchCode(branch)}|${clean(visitBy)}|${teslaBooked}`;
  }

  function fetchSiteVisitBookings(date, branch, visitBy, teslaBooked) {
    const bookedDate = clean(date);
    const branchCode = siteVisitBranchCode(branch);
    const selectedVisitBy = clean(visitBy);
    if (!bookedDate) return Promise.resolve([]);
    const url = new URL(WORKFLOW_API_URL);
    url.searchParams.set('date', bookedDate);
    if (teslaBooked) url.searchParams.set('tesla', '1');
    if (branchCode && !selectedVisitBy) url.searchParams.set('branch', branchCode);
    if (selectedVisitBy) url.searchParams.set('visitBy', selectedVisitBy);

    const headers = {};
    if (API_KEY) headers.Authorization = `Bearer ${API_KEY}`;

    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: 'GET',
        url: url.toString(),
        headers,
        timeout: 15000,
        onload: (response) => {
          if (response.status >= 500) {
            reject(new Error('Workflow service is temporarily unavailable. Please try again shortly.'));
            return;
          }
          try {
            const data = JSON.parse(response.responseText || '{}');
            if (response.status >= 200 && response.status < 300 && data.ok) {
              if (teslaBooked && (data.teslaSupported !== true || data.teslaVisitLeadMinutes !== 20)) {
                reject(new Error('Tesla availability is not available yet. Please try again shortly.'));
                return;
              }
              resolve(Array.isArray(data.bookings) ? data.bookings : []);
            } else {
              reject(new Error(data.error || `Booking lookup failed (${response.status}).`));
            }
          } catch (error) {
            reject(new Error(`Workflow service returned an unreadable response (${response.status || 'network error'}).`));
          }
        },
        onerror: () => reject(new Error('Could not connect to workflow service. Please try again shortly.')),
        ontimeout: () => reject(new Error('Workflow service timed out. Please try again shortly.'))
      });
    });
  }

  function isVisible(element) {
    if (!element) return false;
    const style = window.getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return false;
    const rect = element.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function findButtonByLabel(label) {
    return Array.from(document.querySelectorAll('button, a, div, span'))
      .filter(isVisible)
      .find((element) => clean(element.textContent || '').toLowerCase() === label.toLowerCase());
  }

  function findCommentsAnchor() {
    const headings = Array.from(document.querySelectorAll('legend, label, h1, h2, h3, h4, div, span'))
      .filter(isVisible)
      .filter((node) => normalizeLabel(node.textContent || '') === 'comments');
    return headings[0] || null;
  }

  function removeQuoteReviewButton() {
    document.getElementById(QUOTE_REVIEW_BUTTON_ID)?.remove();
    const bar = document.getElementById(FLOATING_BAR_ID);
    if (bar && !bar.children.length) bar.remove();
  }

  function ensureActionRow() {
    let row = document.getElementById(ACTION_ROW_ID);
    if (row && document.body.contains(row)) return row;

    const commentsAnchor = findCommentsAnchor();
    if (!commentsAnchor) return null;

    row = document.createElement('div');
    row.id = ACTION_ROW_ID;
    row.style.display = 'grid';
    row.style.gridTemplateColumns = '1fr auto 1fr';
    row.style.alignItems = 'center';
    row.style.gap = '12px';
    row.style.margin = '0 0 10px 0';
    row.style.width = '100%';
    row.style.position = 'relative';
    row.style.zIndex = '2147483600';
    row.style.pointerEvents = 'auto';
    commentsAnchor.insertAdjacentElement('beforebegin', row);
    return row;
  }

  function findOmniActionAnchor() {
    return document.getElementById('lc-omni-china-warehouse-button') ||
      document.getElementById('lc-omni-product-availability-button') ||
      document.getElementById('lc-omni-containers-open') ||
      findButtonByLabel('Foshan Warehouse') ||
      findButtonByLabel('NZ Availability') ||
      findButtonByLabel('LC Containers') ||
      findButtonByLabel('Actions') ||
      findButtonByLabel('Go to Admin');
  }

  function placeOmniActionButton(button, anchor) {
    if (!button) return false;
    let toolsBar = document.getElementById(OMNI_TOOLS_BAR_ID);
    if (!toolsBar) {
      toolsBar = document.createElement('div');
      toolsBar.id = OMNI_TOOLS_BAR_ID;
      toolsBar.style.visibility = 'hidden';
      document.body.appendChild(toolsBar);
    }
    button.style.position = 'static';
    button.style.left = '';
    button.style.top = '';
    button.style.margin = '0';
    button.style.height = '36px';
    if (button.parentElement !== toolsBar) toolsBar.appendChild(button);
    return true;
  }

  function visibleOmniControl(label) {
    const target = normalizeLabel(label);
    return Array.from(document.querySelectorAll('button, input[type="button"], input[type="submit"], a, [role="button"]'))
      .filter((element) => isVisible(element))
      .find((element) => normalizeLabel(element.value || element.textContent || '') === target) || null;
  }

  function leftmostOmniSaveButton() {
    const labels = ['Save As Draft', 'Save To Draft', 'Save', 'Save & Email', 'Save Back to List', 'Save to Admin', 'Approve Back to List', 'Approve'];
    return labels
      .map(visibleOmniControl)
      .filter(Boolean)
      .sort((left, right) => left.getBoundingClientRect().left - right.getBoundingClientRect().left)[0] || null;
  }

  function omniFooterPanel(saveButton) {
    let element = saveButton?.parentElement || null;
    while (element && element !== document.body) {
      const text = clean(element.textContent || '');
      if (isVisible(element) && /\bBranch\s*:/i.test(text)) {
        return element;
      }
      element = element.parentElement;
    }
    return null;
  }

  function layoutOmniWorkflowButtons() {
    if (!isOmniPage()) return;
    const saveButton = leftmostOmniSaveButton();
    const footer = saveButton ? omniFooterPanel(saveButton) : null;
    if (!footer) {
      const toolsBar = document.getElementById(OMNI_TOOLS_BAR_ID);
      if (toolsBar) toolsBar.style.visibility = 'hidden';
      return;
    }
    const buttons = [
      document.getElementById(BUTTON_ID),
      document.getElementById(QUOTE_REVIEW_BUTTON_ID),
      document.getElementById(HUBSPOT_BUTTON_ID),
      document.getElementById(QUOTE_PDF_BUTTON_ID),
      document.getElementById('lc-omni-pro-forma-button'),
      document.getElementById(CLONE_QUOTE_BUTTON_ID),
      document.getElementById(CONVERT_ORDER_BUTTON_ID),
      document.getElementById('lc-omni-jobs-overview-button'),
      document.getElementById('lc-omni-drawings-button'),
      document.getElementById('lc-omni-workflow-nav-link')
    ].filter(Boolean);
    if (!buttons.length) return;

    let toolsBar = document.getElementById(OMNI_TOOLS_BAR_ID);
    if (!toolsBar) {
      toolsBar = document.createElement('div');
      toolsBar.id = OMNI_TOOLS_BAR_ID;
      document.body.appendChild(toolsBar);
    }
    const anchor = footer;
    if (!anchor || anchor === document.body) return;
    if (toolsBar.parentElement !== anchor.parentElement || toolsBar.nextElementSibling !== anchor) {
      anchor.insertAdjacentElement('beforebegin', toolsBar);
    }
    toolsBar.style.cssText = 'position:relative;box-sizing:border-box;display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:12px 48px;min-height:38px;margin:7px 0;padding:0 8px;background:transparent;';
    toolsBar.style.setProperty('gap', '12px 48px', 'important');

    buttons.forEach((button, index) => {
      button.style.display = 'inline-flex';
      button.style.setProperty('align-items', 'center', 'important');
      button.style.setProperty('justify-content', 'center', 'important');
      button.style.setProperty('text-align', 'center', 'important');
      button.style.setProperty('padding', '0 14px', 'important');
      button.style.boxSizing = 'border-box';
      button.style.setProperty('width', '160px', 'important');
      button.style.setProperty('min-width', '160px', 'important');
      button.style.setProperty('max-width', '160px', 'important');
      button.style.flex = '0 0 auto';
      button.style.position = 'static';
      button.style.left = '';
      button.style.top = '';
      button.style.zIndex = '';
      button.style.margin = '0';
      button.style.setProperty('height', '36px', 'important');
      button.style.paddingLeft = window.innerWidth < 1180 ? '9px' : '14px';
      button.style.paddingRight = window.innerWidth < 1180 ? '9px' : '14px';
      button.style.fontSize = window.innerWidth < 1180 ? '12px' : '14px';
      if (button.id === CONVERT_ORDER_BUTTON_ID) {
        button.style.setProperty('font-size', '12px', 'important');
        button.style.whiteSpace = 'normal';
        button.style.lineHeight = '1.2';
      }
      button.style.pointerEvents = 'auto';
      if (button.parentElement !== toolsBar || toolsBar.children[index] !== button) toolsBar.appendChild(button);
    });
  }

  function observeOmniLayout() {
    if (!isOmniPage() || typeof ResizeObserver === 'undefined') return;
    if (!omniLayoutResizeObserver) omniLayoutResizeObserver = new ResizeObserver(() => {
      window.clearTimeout(omniLayoutResizeObserver.lcPassTimer);
      omniLayoutResizeObserver.lcPassTimer = window.setTimeout(scheduleButtonPass, 300);
    });
    document.querySelectorAll('textarea').forEach(element => omniLayoutResizeObserver.observe(element));
    const anchor = findOmniActionAnchor();
    if (anchor) omniLayoutResizeObserver.observe(anchor);
    const saveButton = leftmostOmniSaveButton();
    if (saveButton) omniLayoutResizeObserver.observe(omniFooterPanel(saveButton) || saveButton);
  }

  function placeActionButton(button, slot) {
    const row = ensureActionRow();
    if (!row || !button) return false;
    button.style.position = 'static';
    button.style.left = '';
    button.style.top = '';
    button.style.zIndex = '';
    button.style.marginLeft = '0';
    button.style.marginBottom = '0';
    button.style.pointerEvents = 'auto';
    button.style.boxShadow = '';
    button.style.justifySelf = slot === 'right' ? 'end' : slot === 'center' ? 'center' : 'start';
    button.style.gridColumn = slot === 'right' ? '3' : slot === 'center' ? '2' : '1';
    row.appendChild(button);
    return true;
  }

  function isSimpleSaleReady() {
    if (isOmniPage()) {
      const text = clean(document.body?.textContent || '');
      return /Created Date/i.test(text) && /(?:Selected Customer|Customer)/i.test(text) && /(?:Code|Product)/i.test(text);
    }
    const text = clean(document.body?.textContent || '');
    if (!/Customer details/i.test(text)) return false;
    if (!/Accounting details/i.test(text)) return false;
    if (!/Shipping details/i.test(text)) return false;
    if (!/Comments/i.test(text)) return false;
    if (!findButtonByLabel('Quote')) return false;
    return true;
  }

  function readValueNearLabel(labelText) {
    const wanted = normalizeLabel(labelText);

    const fieldsets = Array.from(document.querySelectorAll('fieldset'))
      .filter(isVisible)
      .filter((fieldset) => {
        const legend = fieldset.querySelector('legend');
        return normalizeLabel(legend?.textContent || '') === wanted;
      });

    for (const fieldset of fieldsets) {
      const directControl = fieldset.querySelector('input:not([type="hidden"]), textarea, select');
      if (directControl) {
        const value = clean(directControl.value || directControl.getAttribute('value') || '');
        if (value) return value;
      }

      const displayNode = fieldset.querySelector('.select2-chosen, .chosen-container .chosen-single span, .k-input, .ui-select-match-text');
      if (displayNode) {
        const value = clean(displayNode.textContent || '');
        if (value && value !== 'choose...' && value !== 'type to search...') return value;
      }
    }

    const labels = Array.from(document.querySelectorAll('label, legend, span, div'))
      .filter(isVisible)
      .filter((node) => normalizeLabel(node.textContent || '') === wanted);

    for (const label of labels) {
      const root = label.closest('fieldset, .row, .col, .form-group, .input-group, div');
      if (!root) continue;
      const controls = Array.from(root.querySelectorAll('input:not([type="hidden"]), textarea, select'));
      for (const control of controls) {
        const value = clean(control.value || control.getAttribute('value') || '');
        if (value) return value;
      }

      const displayNodes = root.querySelectorAll('.select2-chosen, .chosen-container .chosen-single span, .k-input, .ui-select-match-text');
      for (const node of displayNodes) {
        const value = clean(node.textContent || '');
        if (value && value !== 'choose...' && value !== 'type to search...') return value;
      }
    }
    return '';
  }

  function readMultilineNearLabel(labelText) {
    const wanted = normalizeLabel(labelText);

    const fieldsets = Array.from(document.querySelectorAll('fieldset'))
      .filter(isVisible)
      .filter((fieldset) => normalizeLabel(fieldset.querySelector('legend')?.textContent || '') === wanted);

    for (const fieldset of fieldsets) {
      const textarea = fieldset.querySelector('textarea');
      if (textarea) {
        const value = cleanMultiline(textarea.value || textarea.textContent || '');
        if (value) return value;
      }
    }

    const labels = Array.from(document.querySelectorAll('label, legend, span, div'))
      .filter(isVisible)
      .filter((node) => normalizeLabel(node.textContent || '') === wanted);

    for (const label of labels) {
      const root = label.closest('fieldset, .row, .col, .form-group, .input-group, div');
      const textarea = root?.querySelector('textarea');
      if (!textarea) continue;
      const value = cleanMultiline(textarea.value || textarea.textContent || '');
      if (value) return value;
    }

    return readValueNearLabel(labelText);
  }

  function readOmniControlByLabel(labelText) {
    const wanted = normalizeLabel(labelText);
    const labels = Array.from(document.querySelectorAll('label, legend, span, div, td'))
      .filter(isVisible)
      .filter(node => normalizeLabel(node.textContent || '') === wanted)
      .sort((left, right) => left.children.length - right.children.length);

    for (const label of labels) {
      const labelRect = label.getBoundingClientRect();
      const nearby = Array.from(document.querySelectorAll('input:not([type="hidden"]), textarea, select'))
        .filter(isVisible)
        .map(control => ({ control, rect: control.getBoundingClientRect() }))
        .filter(({ rect }) => Math.abs((rect.top + rect.height / 2) - (labelRect.top + labelRect.height / 2)) < 34)
        .filter(({ rect }) => rect.left >= labelRect.left - 4)
        .sort((left, right) => {
          const leftDistance = Math.abs(left.rect.top - labelRect.top) + Math.max(0, left.rect.left - labelRect.right);
          const rightDistance = Math.abs(right.rect.top - labelRect.top) + Math.max(0, right.rect.left - labelRect.right);
          return leftDistance - rightDistance;
        });
      for (const { control } of nearby) {
        const value = clean(control.value || control.getAttribute('value') || '');
        if (value && !/^search\.\.\.$/i.test(value)) return value;
      }
    }
    return '';
  }

  function findOmniSectionHeading(text) {
    const wanted = normalizeLabel(text);
    const candidates = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"],legend,div,span,strong,b,td,th'))
      .filter(isVisible)
      .map(node => ({
        node,
        ownText:normalizeLabel(Array.from(node.childNodes).filter(child => !child.id?.startsWith('lc-')).map(child => child.textContent || '').join(' ')),
        fullText:normalizeLabel(node.textContent || '')
      }))
      .filter(({ ownText,fullText }) => ownText === wanted || fullText === wanted)
      .sort((left, right) => Number(left.ownText !== wanted) - Number(right.ownText !== wanted)
        || Number(!left.node.matches('h1,h2,h3,h4,h5,h6,[role="heading"],legend')) - Number(!right.node.matches('h1,h2,h3,h4,h5,h6,[role="heading"],legend'))
        || left.node.children.length - right.node.children.length);
    return candidates[0]?.node || null;
  }

  function findOmniSectionField(heading, labels) {
    if (!heading) return null;
    const wanted = labels.map(normalizeLabel);
    const headingRect = heading.getBoundingClientRect();
    const labelNodes = Array.from(document.querySelectorAll('label,legend,span,div,td'))
      .filter(isVisible)
      .filter(node => wanted.includes(normalizeLabel(node.textContent || '')))
      .map(node => ({ node, rect:node.getBoundingClientRect() }))
      .filter(({ rect }) => rect.top >= headingRect.bottom - 12)
      .sort((left, right) => {
        const leftDistance = Math.abs(left.rect.left - headingRect.left) * 2 + Math.max(0, left.rect.top - headingRect.bottom);
        const rightDistance = Math.abs(right.rect.left - headingRect.left) * 2 + Math.max(0, right.rect.top - headingRect.bottom);
        return leftDistance - rightDistance;
      });
    for (const { node, rect:labelRect } of labelNodes) {
      const direct = (node instanceof HTMLLabelElement && node.htmlFor ? document.getElementById(node.htmlFor) : null)
        || node.querySelector?.('input:not([type="hidden"]),textarea,select');
      if (direct && isVisible(direct)) return direct;
      const nearby = Array.from(document.querySelectorAll('input:not([type="hidden"]),textarea,select'))
        .filter(isVisible)
        .map(control => ({ control, rect:control.getBoundingClientRect() }))
        .filter(({ rect }) => Math.abs((rect.top + rect.height / 2) - (labelRect.top + labelRect.height / 2)) < 34)
        .filter(({ rect }) => rect.left >= labelRect.right - 8)
        .sort((left, right) => Math.abs(left.rect.left - labelRect.right) - Math.abs(right.rect.left - labelRect.right));
      if (nearby[0]) return nearby[0].control;
    }
    return null;
  }

  function setOmniControlValue(control, value) {
    if (!control || control.value === value) return;
    const prototype = control instanceof HTMLSelectElement ? HTMLSelectElement.prototype
      : control instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(prototype, 'value')?.set;
    if (setter) setter.call(control, value);
    else control.value = value;
    control.dispatchEvent(new Event('input', { bubbles:true }));
    control.dispatchEvent(new Event('change', { bubbles:true }));
  }

  function addressControlsForHeading(heading, otherHeading) {
    if (!heading) return [];
    const selector = 'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]),textarea,select';
    const sortControls = controls => controls.filter(isVisible).sort((left,right) => {
      const leftRect=left.getBoundingClientRect(),rightRect=right.getBoundingClientRect();
      return leftRect.top-rightRect.top || leftRect.left-rightRect.left;
    });
    for (let container=heading.parentElement; container && container!==document.body; container=container.parentElement) {
      if (otherHeading && container.contains(otherHeading)) continue;
      const controls=sortControls(Array.from(container.querySelectorAll(selector)));
      if (controls.length>=6) return controls.slice(0,9);
    }
    const headingRect=heading.getBoundingClientRect(),otherRect=otherHeading?.getBoundingClientRect();
    const gap=otherRect ? Math.abs(otherRect.left-headingRect.left) : Math.max(420,headingRect.width);
    const isLeft=!otherRect || headingRect.left<otherRect.left;
    const left=isLeft ? headingRect.left-gap*.45 : (headingRect.left+otherRect.left)/2;
    const right=isLeft && otherRect ? (headingRect.left+otherRect.left)/2 : headingRect.left+gap*.9;
    return sortControls(Array.from(document.querySelectorAll(selector)).filter(control => {
      const rect=control.getBoundingClientRect(),center=rect.left+rect.width/2;
      return rect.top>=headingRect.bottom-12 && center>=left && center<right;
    })).slice(0,9);
  }

  function deliveryBillingFields() {
    const delivery = findOmniSectionHeading('Delivery Address');
    const billing = findOmniSectionHeading('Billing Address');
    if (!delivery || !billing) return null;
    const definitions = [
      [['Delivery First Name','First Name'],['Billing First Name','First Name']],
      [['Delivery Last Name','Last Name'],['Billing Last Name','Last Name']],
      [['Delivery Company','Company'],['Billing Company','Company']],
      [['Delivery Address 1'],['Billing Address 1']],
      [['Delivery Address 2'],['Billing Address 2']],
      [['Delivery City'],['Billing City']],
      [['Delivery State/Region'],['Billing State/Region']],
      [['Delivery Postal Code'],['Billing Postal Code']],
      [['Delivery Country'],['Billing Country']]
    ];
    const deliveryControls=addressControlsForHeading(delivery,billing);
    const billingControls=addressControlsForHeading(billing,delivery);
    const fields = definitions.map(([sourceLabels,targetLabels],index) => ({
      source:findOmniSectionField(delivery,sourceLabels) || deliveryControls[index] || null,
      target:findOmniSectionField(billing,targetLabels) || billingControls[index] || null
    }));
    return { delivery,billing,fields };
  }

  function copyDeliveryAddressToBilling() {
    const address = deliveryBillingFields();
    if (!address) return false;
    address.fields.forEach(({ source,target }) => { if (source && target && source !== target && !target.disabled && !target.readOnly) setOmniControlValue(target, source.value || ''); });
    return true;
  }

  function ensureDeliveryBillingCopy() {
    if (!isOmniPage()) return;
    const delivery=findOmniSectionHeading('Delivery Address');
    const billing=findOmniSectionHeading('Billing Address');
    if (!delivery || !billing) { document.getElementById(COPY_DELIVERY_BILLING_ID)?.remove(); return; }
    let label = document.getElementById(COPY_DELIVERY_BILLING_ID);
    if (!label) {
      label = document.createElement('label');
      label.id = COPY_DELIVERY_BILLING_ID;
      label.title = 'Copy the delivery address to Billing Address and keep it matched while ticked.';
      label.style.cssText = 'display:inline-flex;align-items:center;gap:7px;max-width:100%;color:#173f6e;font:600 12px Arial,sans-serif;white-space:normal;cursor:pointer;';
      label.innerHTML = '<input type="checkbox" style="width:18px;height:18px;margin:0;cursor:pointer"> Same as delivery address';
      label.querySelector('input').addEventListener('change', event => { if (event.currentTarget.checked) copyDeliveryAddressToBilling(); });
    }
    billing.style.display = 'flex';
    billing.style.alignItems = 'center';
    billing.style.flexWrap = 'wrap';
    billing.style.gap = '6px 12px';
    if (label.parentElement !== billing) billing.appendChild(label);
    const address=deliveryBillingFields();
    (address?.fields || []).forEach(({ source }) => {
      if (!source || source.dataset.lcBillingCopyHook === '1') return;
      source.dataset.lcBillingCopyHook = '1';
      const sync = () => {
        if (document.querySelector(`#${COPY_DELIVERY_BILLING_ID} input`)?.checked) copyDeliveryAddressToBilling();
      };
      source.addEventListener('input', sync);
      source.addEventListener('change', sync);
    });
  }

  function showroomFromDeliveryAddress(value) {
    const address = clean(value).toLowerCase();
    return SHOWROOM_DELIVERY_OPTIONS.find(showroom => showroom.address.toLowerCase() === address
      || showroom.aliases?.some(alias => alias.toLowerCase() === address)) || null;
  }

  function omniDestinationFreightControl() {
    const helper = document.getElementById('lc-omni-freight-description-select');
    if (helper) return helper;
    const label = Array.from(document.querySelectorAll('label, span, div, td')).filter(isVisible)
      .filter(node => normalizeLabel(node.textContent || '') === 'freight')
      .sort((a,b) => a.children.length-b.children.length)[0];
    if (!label) return null;
    const rect = label.getBoundingClientRect();
    const control = Array.from(document.querySelectorAll('input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]),select'))
      .filter(isVisible).filter(control => {
        const field = control.getBoundingClientRect();
        return field.left >= rect.right-8 && Math.abs(field.top+field.height/2-rect.top-rect.height/2) <= 6;
      }).sort((a,b) => a.getBoundingClientRect().left-b.getBoundingClientRect().left)[0] || null;
    if (!control || control.type === 'number' || /amount|total|cost/i.test(control.name || control.id)
      || /^[\d,.$\s]+$/.test(control.value || '')) return null;
    return control;
  }

  function setOmniDestinationFreight(showroom) {
    const control = omniDestinationFreightControl();
    const panel = document.getElementById(SHOWROOM_DELIVERY_PANEL_ID);
    if (!control || control.disabled || control.readOnly || !panel) return;
    const value = !showroom ? 'Ship from Warehouse' : showroom.collection ? showroom.label : 'Collect from Showroom';
    if (control.value === value) return;
    setOmniControlValue(control,value);
    control.dispatchEvent(new Event('blur',{ bubbles:true }));
  }

  function syncOmniShowroomDeliveryPanelSelection() {
    const panel = document.getElementById(SHOWROOM_DELIVERY_PANEL_ID);
    const address = deliveryBillingFields();
    const addressOne = address?.fields?.[3]?.source;
    if (!panel || !addressOne) return;
    const selected = showroomFromDeliveryAddress(addressOne.value);
    panel.querySelectorAll('input[type="checkbox"]').forEach(input => {
      input.checked = input.value === selected?.key;
      input.disabled = addressOne.disabled || addressOne.readOnly;
      input.closest('label')?.classList.toggle('is-selected', input.checked);
    });
    if (!selected) setOmniDestinationFreight(null);
  }

  function applyOmniShowroomDelivery(showroomKey) {
    const showroom = SHOWROOM_DELIVERY_OPTIONS.find(option => option.key === showroomKey);
    const address = deliveryBillingFields();
    const addressOne = address?.fields?.[3]?.source;
    if (!showroom || !addressOne || addressOne.disabled || addressOne.readOnly) return false;
    if (!showroomFromDeliveryAddress(addressOne.value)) {
      const panel = document.getElementById(SHOWROOM_DELIVERY_PANEL_ID);
      if (panel) panel.dataset.originalAddress = addressOne.value || '';
    }
    setOmniControlValue(addressOne, showroom.address);
    setOmniDestinationFreight(showroom);
    if (document.querySelector(`#${COPY_DELIVERY_BILLING_ID} input`)?.checked) copyDeliveryAddressToBilling();
    syncOmniShowroomDeliveryPanelSelection();
    lastOmniOrderSyncDigest = '';
    scheduleOmniWorkflowSync(500, true);
    return true;
  }

  function clearOmniShowroomDelivery() {
    const address = deliveryBillingFields();
    const addressOne = address?.fields?.[3]?.source;
    if (!addressOne || addressOne.disabled || addressOne.readOnly) return false;
    const selected = showroomFromDeliveryAddress(addressOne.value);
    const panel = document.getElementById(SHOWROOM_DELIVERY_PANEL_ID);
    const original = panel?.dataset.originalAddress || '';
    if (panel) delete panel.dataset.originalAddress;
    if (selected) setOmniControlValue(addressOne, original);
    setOmniDestinationFreight(null);
    if (document.querySelector(`#${COPY_DELIVERY_BILLING_ID} input`)?.checked) copyDeliveryAddressToBilling();
    syncOmniShowroomDeliveryPanelSelection();
    lastOmniOrderSyncDigest = '';
    scheduleOmniWorkflowSync(500, true);
    return true;
  }

  function positionOmniShowroomDeliveryPanel(panel, delivery, billing, addressOne, fields) {
    if (panel.parentElement !== document.body) document.body.appendChild(panel);
    const deliveryRect = delivery.getBoundingClientRect();
    const billingRect = billing.getBoundingClientRect();
    const addressRect = addressOne.getBoundingClientRect();
    const leftEdge = Math.max(deliveryRect.left+130, addressRect.right)+14;
    const available = billingRect.left-leftEdge-14;
    const docked = available < 130 || window.innerWidth < 900;
    panel.dataset.layout = docked ? 'docked' : 'gap';
    const first = fields[0]?.target?.getBoundingClientRect() || addressRect;
    const last = fields[8]?.target?.getBoundingClientRect() || first;
    const fieldHeight = Math.max(1, last.bottom-first.top);
    panel.style.cssText = docked
      ? 'position:fixed;right:12px;bottom:12px;width:min(260px,calc(100vw - 24px));max-height:60vh;overflow:auto;'
      : `position:absolute;left:${Math.round(window.scrollX+leftEdge)}px;width:${Math.min(250,Math.floor(available))}px;max-height:${fieldHeight}px;overflow:auto;`;
    if (!docked) panel.style.top = `${Math.round(window.scrollY+first.top+(fieldHeight-panel.getBoundingClientRect().height)/2)}px`;
  }

  function ensureOmniShowroomDelivery() {
    if (!isOmniPage()) return;
    const address = deliveryBillingFields();
    const addressOne = address?.fields?.[3]?.source;
    if (!address?.delivery || !address?.billing || !addressOne) {
      document.getElementById(SHOWROOM_DELIVERY_PANEL_ID)?.remove();
      return;
    }
    let panel = document.getElementById(SHOWROOM_DELIVERY_PANEL_ID);
    if (!panel) {
      panel = document.createElement('section');
      panel.id = SHOWROOM_DELIVERY_PANEL_ID;
      panel.setAttribute('aria-label','Delivery destination');
      panel.innerHTML = `
        <div class="lc-omni-showroom-options">
          ${SHOWROOM_DELIVERY_OPTIONS.map(showroom => `<label title="${escapeHtml(showroom.address)}"><input type="checkbox" value="${escapeHtml(showroom.key)}"><span>${escapeHtml(showroom.label)}</span></label>`).join('')}
        </div>`;
      panel.querySelectorAll('input[type="checkbox"]').forEach(input => input.addEventListener('change', event => {
        if (event.currentTarget.checked) applyOmniShowroomDelivery(event.currentTarget.value);
        else clearOmniShowroomDelivery();
      }));
      document.body.appendChild(panel);
    }
    if (!document.getElementById('lc-omni-showroom-delivery-style')) {
      const style = document.createElement('style');
      style.id = 'lc-omni-showroom-delivery-style';
      style.textContent = `
        #${SHOWROOM_DELIVERY_PANEL_ID}{z-index:100;box-sizing:border-box;padding:6px;border:0;background:#fff;color:#263b43;font:12px/1.3 Arial,sans-serif}
        #${SHOWROOM_DELIVERY_PANEL_ID}[data-layout="docked"]{border:1px solid #9db3c1;border-radius:4px;box-shadow:0 2px 8px #173f6e22}
        #${SHOWROOM_DELIVERY_PANEL_ID} .lc-omni-showroom-options{display:grid;gap:2px}
        #${SHOWROOM_DELIVERY_PANEL_ID} label{display:flex;align-items:center;gap:6px;min-height:26px;padding:3px 2px;border-radius:3px;cursor:pointer;white-space:normal}
        #${SHOWROOM_DELIVERY_PANEL_ID} label span{min-width:0;overflow-wrap:break-word}
        #${SHOWROOM_DELIVERY_PANEL_ID} label.is-selected{background:#dff5f1;color:#087e73;font-weight:700}
        #${SHOWROOM_DELIVERY_PANEL_ID} input{width:16px;height:16px;flex:none;margin:0;accent-color:#087e73;cursor:pointer}
      `;
      (document.head || document.documentElement).appendChild(style);
    }
    if (addressOne.dataset.lcShowroomDeliveryHook !== '1') {
      addressOne.dataset.lcShowroomDeliveryHook = '1';
      addressOne.addEventListener('input',syncOmniShowroomDeliveryPanelSelection);
      addressOne.addEventListener('change',syncOmniShowroomDeliveryPanelSelection);
    }
    if (panel.addressControl !== addressOne) {
      delete panel.dataset.originalAddress;
      panel.addressControl = addressOne;
    }
    syncOmniShowroomDeliveryPanelSelection();
    positionOmniShowroomDeliveryPanel(panel,address.delivery,address.billing,addressOne,address.fields);
    const selected = showroomFromDeliveryAddress(addressOne.value);
    const freight = selected && omniDestinationFreightControl();
    if (selected && freight && !clean(freight.value)) setOmniDestinationFreight(selected);
  }

  function omniSalesRep() {
    const createdByLabel = Array.from(document.querySelectorAll('label, legend, span, div, td'))
      .filter(isVisible)
      .filter(node => normalizeLabel(node.textContent || '') === 'created by')
      .sort((left, right) => left.children.length - right.children.length)[0];
    const labelRect = createdByLabel?.getBoundingClientRect();
    const createdBy = labelRect
      ? Array.from(document.querySelectorAll('select'))
        .filter(isVisible)
        .map(control => ({ control, rect: control.getBoundingClientRect() }))
        .filter(({ rect }) => rect.left >= labelRect.left - 8 && rect.left <= labelRect.right + 280)
        .filter(({ rect }) => rect.top >= labelRect.top - 6 && rect.top <= labelRect.bottom + 60)
        .sort((left, right) => {
          const leftDistance = Math.abs(left.rect.left - labelRect.left) + Math.abs(left.rect.top - labelRect.bottom);
          const rightDistance = Math.abs(right.rect.left - labelRect.left) + Math.abs(right.rect.top - labelRect.bottom);
          return leftDistance - rightDistance;
        })
        .map(({ control }) => clean(control.selectedOptions?.[0]?.textContent || control.value || ''))
        .find(Boolean) || ''
      : '';
    const rep = createdBy || readOmniControlByLabel('Created By') ||
      readOmniControlByLabel('Sales Rep') ||
      readOmniControlByLabel('Processed By') ||
      readValueNearLabel('Created By') ||
      readValueNearLabel('Sales rep') ||
      readValueNearLabel('Processed By');
    if (!rep) return rep;
    if (/^[A-Z]{2,5}\s*[-–—]/i.test(rep)) return quoteCreatorVisitor(rep) || rep;
    const branch = clean(document.body?.innerText || document.body?.textContent || '')
      .match(/\bBranch\s*:\s*([A-Z]{2,5})\b/i)?.[1]?.toUpperCase() || '';
    const proposed = branch ? `${branch}-${rep}` : rep;
    const exact = workflowRepOptions.find(option => clean(option).toLowerCase() === proposed.toLowerCase());
    if (exact) return exact;
    const byName = workflowRepOptions.find(option => {
      const parts = clean(option).split(/[-–—]/);
      const optionName = clean(parts.slice(1).join('-') || parts[0]);
      const optionBranch = clean(parts[0]).toUpperCase();
      return optionName.toLowerCase() === rep.toLowerCase() && (!branch || optionBranch === branch);
    });
    return byName || quoteCreatorVisitor(rep) || proposed;
  }

  function readCin7CommentsTextarea() {
    const commentsAnchor = findCommentsAnchor();
    if (!commentsAnchor) return readMultilineNearLabel('Comments');

    const anchorRect = commentsAnchor.getBoundingClientRect();
    const candidates = Array.from(document.querySelectorAll('textarea'))
      .filter(isVisible)
      .map((textarea) => ({ textarea, rect: textarea.getBoundingClientRect() }))
      .filter(({ rect }) => rect.top >= anchorRect.bottom - 2)
      .filter(({ rect }) => Math.abs(rect.left - anchorRect.left) < Math.max(80, anchorRect.width + 80))
      .sort((a, b) => {
        const topDiff = a.rect.top - b.rect.top;
        return Math.abs(topDiff) > 2 ? topDiff : a.rect.left - b.rect.left;
      });

    for (const { textarea } of candidates) {
      const value = cleanMultiline(textarea.value || textarea.textContent || '');
      if (value) return value;
    }

    return readMultilineNearLabel('Comments');
  }

  function readMoneyNearLabels(labels) {
    const moneyPattern = /(?:NZ)?\$\s*-?\d[\d,]*(?:\.\d{1,2})?|-?\d[\d,]*\.\d{2}/i;
    const moneyValue = (value) => {
      const match = clean(value).match(moneyPattern);
      if (!match) return null;
      const number = Number(match[0].replace(/[^\d.-]/g, ''));
      return Number.isFinite(number) ? { raw: match[0], number } : null;
    };
    const candidates = [];

    for (const label of labels) {
      const value = readValueNearLabel(label);
      const money = moneyValue(value);
      if (money) candidates.push(money);
    }

    const bodyText = document.body ? document.body.innerText : '';
    const lines = bodyText.split('\n').map(clean).filter(Boolean);
    const wantedLabels = labels.map(normalizeLabel);
    for (let index = 0; index < lines.length; index += 1) {
      const normalisedLine = normalizeLabel(lines[index]);
      if (!wantedLabels.some(label => normalisedLine === label || normalisedLine.startsWith(label))) continue;
      const nearby = lines.slice(index, index + 4).join(' ');
      const match = nearby.match(moneyPattern);
      if (match) {
        const money = moneyValue(match[0]);
        if (money) candidates.push(money);
      }
    }

    if (candidates.length) {
      return candidates
        .filter(candidate => candidate.number > 0)
        .sort((a, b) => b.number - a.number)[0]?.raw || candidates[0].raw;
    }

    const moneyMatches = bodyText.match(new RegExp(moneyPattern.source, 'gi')) || [];
    return moneyMatches.length ? moneyMatches.at(-1) : '';
  }

  function readPhoneNumber() {
    const validPhone = (value) => {
      const text = clean(value);
      const digits = text.replace(/\D+/g, '');
      if (digits.length < 8 || digits.length > 12) return '';
      if (!/^(?:64|0)/.test(digits)) return '';
      if (/^0+$/.test(digits)) return '';
      return text;
    };
    const labelled = readValueNearLabel('Phone') ||
      readValueNearLabel('Phone number') ||
      readValueNearLabel('Mobile') ||
      readValueNearLabel('Customer phone') ||
      readValueNearLabel('Contact phone');
    const labelledPhone = validPhone(labelled);
    if (labelledPhone) return labelledPhone;

    const bodyText = document.body ? document.body.innerText : '';
    const lines = bodyText.split('\n').map(clean).filter(Boolean);
    for (let index = 0; index < lines.length; index += 1) {
      const label = normalizeLabel(lines[index]);
      if (!/^(phone|phone number|mobile|customer phone|contact phone)$/.test(label)) continue;
      const nearby = lines.slice(index, index + 4).join(' ');
      const match = nearby.match(/(?:\+?64|0)\s*(?:\d[\s().-]*){7,11}\d/);
      const phone = validPhone(match?.[0]);
      if (phone) return phone;
    }

    return '';
  }

  function cin7Draft() {
    const omniHeading = omniHeadingDraft();
    const omniValue = (...labels) => labels.map(label => readOmniControlByLabel(label) || readValueNearLabel(label)).find(Boolean) || '';
    const addressParts = [
      omniValue('Delivery Address 1', 'Shipping Address Line 1', 'Billing Address 1'),
      omniValue('Delivery Address 2', 'Shipping Address Line 2', 'Billing Address 2'),
      omniValue('Delivery City', 'Shipping City', 'Billing City'),
      omniValue('Delivery State/Region', 'Shipping State/Region', 'Billing State/Region'),
      omniValue('Delivery Postal Code', 'Shipping Postal Code', 'Billing Postal Code'),
      omniValue('Delivery Country', 'Shipping Country', 'Billing Country')
    ].map(clean).filter((value, index, values) => value && values.findIndex(other => other.toLowerCase() === value.toLowerCase()) === index);
    const reference = readValueNearLabel('Reference') || readValueNearLabel('Customer PO No');
    const rep = omniSalesRep();
    const pageText = document.body ? document.body.innerText : '';
    const titleOrderId = extractOrderId(document.title || '');
    const pageOrderId = extractOrderId(pageText);
    const referenceOrderId = extractOrderId(reference);
    const customerName = omniHeading.customerName || readValueNearLabel('Customer') || readValueNearLabel('Selected Customer') || readValueNearLabel('Company');
    const comments = readCin7CommentsTextarea();
    let productText = extractProductLines();
    if (productText && customerName && clean(productText).toLowerCase() === clean(customerName).toLowerCase()) {
      productText = '';
    }

    return {
      status: 'To be confirmed',
      bookedDate: localDateKey(),
      time: '',
      orderId: omniHeading.orderId || referenceOrderId || titleOrderId || pageOrderId || reference,
      placedBy: rep,
      visitBy: '',
      customerName,
      address: addressParts.join(', '),
      phone: readPhoneNumber(),
      email: omniValue('Email Address', 'Email', 'Contact Email'),
      product: productText,
      comments: /^\d+(?:\.\d+)?$/.test(comments) ? '' : comments,
      area: deriveBranchFromRep(rep),
      sourceUrl: window.location.href
    };
  }

  function hubspotDraft() {
    const draft = cin7Draft();
    const amount = readMoneyNearLabels([
      'Invoice total',
      'Invoice amount',
      'Invoice value',
      'Amount',
      'Amount paid',
      'Grand total',
      'Order total',
      'Sale total',
      'Total after tax',
      'Total',
      'Total before tax'
    ]);
    const notes = readMultilineNearLabel('Quote memo') ||
      draft.comments ||
      readValueNearLabel('Shipping notes') ||
      readValueNearLabel('Memo') ||
      '';
    const structuredLineItems = extractHubSpotLineItems();
    const lineItems = structuredLineItems.length
      ? structuredLineItems
      : lineItemsFromProductText(draft.product);

    return {
      orderId: draft.orderId,
      saleNumber: draft.orderId,
      reference: readValueNearLabel('Reference') || draft.orderId,
      customerName: draft.customerName,
      email: draft.email,
      phone: draft.phone,
      address: draft.address,
      amount,
      total: amount,
      salesRep: draft.placedBy,
      product: draft.product,
      lineItems,
      notes,
      sourceUrl: draft.sourceUrl
    };
  }

  function omniPaymentSummary() {
    const text = document.body?.innerText || document.body?.textContent || '';
    const amount = label => {
      const match = text.match(new RegExp(`\\b${label}\\s*:?\\s*(?:NZD|NZ\\$|\\$)?\\s*(-?[\\d,]+(?:\\.\\d+)?)`, 'i'));
      if (!match) return null;
      const number = Number(match[1].replace(/,/g, ''));
      return Number.isFinite(number) ? number : null;
    };
    const paidAmount = amount('Total Paid');
    const balanceDue = amount('Total Owing');
    if (paidAmount === null || balanceDue === null) return { paid: null, paidAmount, balanceDue, paymentStatus: '', total: null };
    const total = Math.round((paidAmount + balanceDue) * 100) / 100;
    const paid = total > 0 && paidAmount > 0 && balanceDue <= 0.01;
    return { total, paidAmount, balanceDue, paid, paymentStatus: paid ? 'PAID' : paidAmount > 0 ? 'PART PAID' : 'UNPAID' };
  }

  function omniDateInputs(labelText) {
    const label = Array.from(document.querySelectorAll('label, legend, span, div, td'))
      .filter(isVisible)
      .find(node => normalizeLabel(node.textContent || '').replace(/^\d+\s*/, '') === normalizeLabel(labelText));
    if (!label) return [];
    const linked = label.getAttribute('for') && document.getElementById(label.getAttribute('for'));
    let controls = linked ? [linked] : [];
    for (let root = linked?.parentElement || label; root && root !== document.body; root = root.parentElement) {
      const candidates = Array.from(root.querySelectorAll('input:not([type="hidden"]):not([type="image"]):not([type="button"]):not([type="submit"])')).filter(isVisible);
      if (candidates.length > 2) break;
      if (candidates.length > controls.length) controls = candidates;
      if (controls.length === 2) break;
    }
    if (!controls.length) {
      const rect = label.getBoundingClientRect();
      controls = Array.from(document.querySelectorAll('input')).filter(isVisible).filter(input => {
        const field = input.getBoundingClientRect();
        return field.left >= rect.left - 4 && field.left < rect.left + 200 && field.top >= rect.bottom - 4 && field.top < rect.bottom + 120;
      }).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left);
    }
    return controls.filter(input => input instanceof HTMLInputElement && !['hidden','image','button','submit'].includes(input.type)).sort((a, b) => {
      const timeField = input => input.type === 'time' || /time|hour|minute/i.test(`${input.id} ${input.name} ${input.getAttribute('aria-label') || ''}`)
        || /^\d{1,2}:\d{2}/.test(clean(input.value));
      const timeDifference = Number(timeField(a)) - Number(timeField(b));
      const first = a.getBoundingClientRect(), second = b.getBoundingClientRect();
      return timeDifference || first.top - second.top || first.left - second.left;
    });
  }

  function omniFullyDispatchedInputs() {
    return omniDateInputs('Fully Dispatched');
  }

  function omniWorkflowDate(labelText) {
    const value = clean(omniDateInputs(labelText)[0]?.value);
    return /^(?:\d{4}-\d{2}-\d{2}|\d{1,2}[\/-]\d{1,2}[\/-]\d{4})(?:\s|$)/.test(value) ? value : '';
  }

  function omniFullyDispatchedState() {
    const controls = omniFullyDispatchedInputs();
    if (!controls.length) return null;
    const value = clean(controls[0].value);
    return /^(?:\d{4}-\d{2}-\d{2}|\d{1,2}[\/-]\d{1,2}[\/-]\d{4})(?:\s|$)/.test(value);
  }

  function quoteWorkflowRequestAction(orderNumber) {
    try {
      const action = window.localStorage.getItem(`lc-workflow-quote-request:${orderNumber}`);
      if (['site-visit','quote-review'].includes(action)) return action;
    } catch {}
    return quoteWorkflowRequestAction.requested?.[orderNumber] || '';
  }

  function requestQuoteWorkflowTracking(action) {
    const heading = omniHeadingDraft();
    if (heading.documentType !== 'quote' || !/^NZSO-\d+[A-Z]?$/.test(heading.orderId) || !['site-visit','quote-review'].includes(action)) return;
    quoteWorkflowRequestAction.requested ||= {};
    quoteWorkflowRequestAction.requested[heading.orderId] = action;
    try { window.localStorage.setItem(`lc-workflow-quote-request:${heading.orderId}`,action); } catch {}
    scheduleOmniWorkflowSync(0,true);
  }

  function omniStockServiceLine(sku, name) {
    const collection = text => /^(?:click\s*(?:&|and)?\s*collect|customer\s+collection|pick[ -]?up(?:\s+(?:fee|charge|service))?)(?:\s*[-:]\s*.+|\s*\([^)]*\))?$/i.test(clean(text));
    const service = text => /^(?:(?:standard|express|economy|local|rural|urban|nationwide|international|free|flat rate|frontdoor|front door|white glove) )?(?:shipping|delivery|freight)(?: (?:charges?|fees?|costs?|services?|surcharges?))?(?: \d+)?$/i
      .test(clean(text).replace(/\([^)]*\)/g, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim());
    return /^AS/i.test(sku) || service(sku) || service(name) || collection(sku) || collection(name);
  }

  function omniStockRequirementRows(table, headings, read, visible) {
    const rows = Array.from(table.querySelectorAll('tr')).filter(row => row.closest('table') === table && visible(row));
    const bom = headings.indexOf('bomload'), code = headings.indexOf('code'), quantity = headings.indexOf('qtyordered');
    if (bom < 0) return rows;
    return rows.filter((row, index) => {
      if (read(row.children[bom]).toLowerCase() !== 'make') return true;
      const components = [];
      for (let next = index + 1; next < rows.length && read(rows[next].children[bom]).toLowerCase() === 'use'; next++) components.push(rows[next]);
      if (!components.length || components.some(component => {
        const qty = Number(read(component.children[quantity]).replace(/,/g, ''));
        return !read(component.children[code]) || !Number.isFinite(qty) || qty <= 0;
      })) return true;
      const bracket = read(row.children[code]).toUpperCase().match(/\(([^()]*)\)/)?.[1];
      if (bracket) {
        const codes = components.map(component => read(component.children[code]).toUpperCase()).sort((a, b) => b.length - a.length);
        const unmatched = codes.reduce((text, sku) => text.split(sku).join(''), bracket);
        if (unmatched.replace(/[\s,;+|/]/g, '')) return true;
      }
      // Expanded Use quantities already contain the ordered component totals.
      return false;
    });
  }

  function omniWorkflowStockStatus(message, payload) {
    const root = document.getElementById('lc-omni-quote-stock');
    if (!root?.shadowRoot) return;
    if (payload) {
      if (omniHeadingDraft().orderId !== payload.orderNumber) return;
      try {
        if (JSON.parse(root.dataset.workflowStock || '{}').checkedAt !== payload.stockCheckedAt) return;
      } catch { return; }
    }
    let status = root.shadowRoot.getElementById('workflow-sync');
    if (!status) {
      const info = root.shadowRoot.querySelector('.info');
      if (!info) return;
      status = document.createElement('span');
      status.id = 'workflow-sync';
      status.setAttribute('role', 'status');
      info.appendChild(status);
    }
    status.textContent = `Workflow 0.1.183: ${message}`;
    status.title = 'Workflow stock reader 0.1.183';
    root.dataset.workflowSyncStatus = message;
  }

  function omniProductStockObservation() {
    const root = document.getElementById('lc-omni-quote-stock');
    if (!root) return null;
    const reject = reason => {
      root.dataset.workflowStockError = reason;
      omniWorkflowStockStatus(reason);
      return null;
    };
    if (!root.dataset.workflowStock) return reject('stock panel needs updating');
    try {
      const report = JSON.parse(root.dataset.workflowStock);
      // Page date libraries can replace Date.parse. Use the same document's
      // monotonic clock, with constructor-based parsing for older stock panels.
      const checkedAt = typeof report.checkedAt === 'string' ? new Date(report.checkedAt).getTime() : NaN;
      const age = typeof report.checkedAtTick === 'number' && Number.isFinite(report.checkedAtTick)
        ? performance.now() - report.checkedAtTick : Date.now() - checkedAt;
      if (report.page !== location.pathname + location.search) return reject('stock belongs to a different page');
      if (!Number.isFinite(checkedAt) || !Number.isFinite(age)) return reject('stock timestamp could not be read');
      if (age < -60000) return reject('stock timestamp is in the future; refresh stock');
      if (age > 120000) return reject(`stock check expired (${Math.round(age / 1000)}s); refresh stock`);
      if (report.complete !== true) return reject('checking stock; previous Workflow result kept');
      if (!Array.isArray(report.lines) || !report.lines.length) return reject('stock check contains no products');
      const table = root.previousElementSibling;
      if (table?.tagName !== 'TABLE') return reject('order table is not beside stock panel');
      // Match the stock panel's headings: Omni adds number badges and <br>
      // elements, whose textContent does not contain word separators.
      const header = value => clean(value).toLowerCase().replace(/[^a-z]/g, '');
      const headerRow = Array.from(table.querySelectorAll('tr')).find(row => {
        const labels = Array.from(row.children, cell => header(cell.textContent));
        return isVisible(row) && labels.includes('code') && labels.includes('qtyordered');
      });
      if (!headerRow) return reject('order quantity headings not recognised');
      const headers = Array.from(headerRow.children, cell => header(cell.textContent));
      const code = headers.indexOf('code'), quantity = headers.indexOf('qtyordered'), name = headers.indexOf('product');
      if (code < 0 || quantity < 0) return reject('order columns not recognised');
      const value = cell => {
        const field = cell?.querySelector('input:not([type="hidden"]),textarea,select');
        return clean(field?.value) || clean(cell?.textContent);
      };
      const required = new Map();
      for (const row of omniStockRequirementRows(table, headers, value, isVisible)) {
        if (row === headerRow || !isVisible(row)) continue;
        const cells = Array.from(row.children), sku = value(cells[code]).toUpperCase();
        const qty = Number(value(cells[quantity]).replace(/,/g, ''));
        if (!sku || omniStockServiceLine(sku, name >= 0 ? value(cells[name]) : '') || !Number.isFinite(qty) || qty <= 0) continue;
        required.set(sku, (required.get(sku) || 0) + qty);
      }
      if (required.size !== report.lines.length || report.lines.some(line => !required.has(line.sku) || required.get(line.sku) !== line.quantity
        || !(line.available === null || typeof line.available === 'number' && Number.isFinite(line.available)))) return reject('stock products or quantities do not match order');
      if (new Set(report.lines.map(line => line.sku)).size !== required.size) return reject('duplicate stock products');
      delete root.dataset.workflowStockError;
      const shortage = report.lines.some(line => line.available !== null && line.available < line.quantity);
      const known = report.complete === true && report.lines.every(line => line.available !== null);
      const partial = known && shortage && report.lines.some(line => line.available > 0);
      return { ready:shortage ? false : known ? true : null, partial, checkedAt:report.checkedAt };
    } catch { return reject('stock result could not be read'); }
  }

  function omniReviewLineItems() {
    const label = text => clean(text).toLowerCase().replace(/[^a-z]/g, '');
    const read = cell => clean(cell?.querySelector('input:not([type="hidden"]),textarea,select')?.value) || clean(cell?.textContent);
    const number = text => {
      const value = clean(text).replace(/(?:NZD|NZ\$|\$|,|%)/gi, '').trim();
      return /^-?\d+(?:\.\d+)?$/.test(value) ? Number(value) : null;
    };
    for (const row of document.querySelectorAll('table tr')) {
      const headers = Array.from(row.children, cell => label(cell.textContent));
      const code = headers.indexOf('code'), qty = headers.indexOf('qtyordered'), price = headers.indexOf('unitprice');
      const total = headers.indexOf('amountnzd'), discount = headers.indexOf('totaldiscount'), bom = headers.indexOf('bomload'), product = headers.indexOf('product');
      if (code < 0 || qty < 0 || price < 0 || total < 0 || !isVisible(row)) continue;
      return Array.from(row.closest('table').querySelectorAll('tr')).filter(line => line !== row && line.closest('table') === row.closest('table') && isVisible(line))
        .filter(line => bom < 0 || read(line.children[bom]).toLowerCase() !== 'use')
        .map(line => ({ sku:read(line.children[code]), product:product < 0 ? '' : read(line.children[product]),
          qty:number(read(line.children[qty])), price:number(read(line.children[price])), total:number(read(line.children[total])),
          discountAmount:discount < 0 ? null : number(read(line.children[discount])) }))
        .filter(line => line.sku && !/^search\b/i.test(line.sku) && line.qty !== null && line.qty !== 0);
    }
    return null;
  }

  function omniWorkflowSnapshot() {
    if (!isOmniPage()) return null;
    const heading = omniHeadingDraft();
    if (!/^NZSO-\d+[A-Z]?$/i.test(heading.orderId) || !heading.documentType) return null;
    const draft = cin7Draft();
    const labelled = (...labels) => labels
      .map(label => readOmniControlByLabel(label) || readValueNearLabel(label))
      .map(clean)
      .find(Boolean) || '';
    const bodyText = clean(document.body?.innerText || document.body?.textContent || '');
    const branch = bodyText.match(/\bBranch\s*:\s*([A-Z]{2,5})\b/i)?.[1]?.toUpperCase() || deriveBranchFromRep(draft.placedBy);
    const payment = omniPaymentSummary();
    const stockValue = labelled('Stock Status', 'Stock Ready', 'In Stock');
    const stock = omniProductStockObservation();
    const internalComments = readMultilineNearLabel('Internal Comments');
    const deliveryInstructions = readMultilineNearLabel('Delivery Instructions');

    return {
      orderNumber: heading.orderId,
      documentType: heading.documentType,
      documentTypeObservedAt: new Date(window.performance?.timeOrigin || Date.now()).toISOString(),
      quoteWorkflowAction: quoteWorkflowRequestAction(heading.orderId),
      secondaryType: labelled('Secondary Type'),
      customerName: heading.customerName || draft.customerName,
      address: draft.address,
      phone: draft.phone,
      email: draft.email,
      salesRep: draft.placedBy,
      branch,
      product: draft.product,
      notes: draft.comments,
      internalComments,
      deliveryInstructions,
      freightDescription: omniWorkflowFreightDescription(),
      stage: omniWorkflowStage(),
      total: payment.total ?? readMoneyNearLabels(['Invoiced Total', 'Acceptance Total', 'Order Total', 'Grand Total', 'Total']),
      createdDate: omniWorkflowDate('Created Date'),
      invoiceDate: omniWorkflowDate('Invoice Date'),
      fullyDispatched: omniFullyDispatchedState(),
      paid: payment.paid,
      paidAmount: payment.paidAmount,
      balanceDue: payment.balanceDue,
      paymentStatus: payment.paymentStatus,
      stockReady: stock ? stock.ready : stockValue ? /\b(?:ready|available|in stock|yes|true)\b/i.test(stockValue) : null,
      stockSource: stock ? 'omni-products' : '',
      stockPartial: stock?.partial === true,
      stockCheckedAt: stock?.checkedAt || '',
      lineItems: omniReviewLineItems(),
      sourceUrl: window.location.href,
      syncSource: 'omni-detail-page',
      detailSyncVersion: 1
    };
  }

  function omniWorkflowStageControl() {
    const label = Array.from(document.querySelectorAll('label, legend, span, div, td, th, b, strong'))
      .filter(isVisible)
      .filter(node => normalizeLabel(node.textContent || '') === 'stage')
      .sort((a, b) => a.children.length - b.children.length)[0];
    if (!label) return null;
    const linked = label.getAttribute('for') && document.getElementById(label.getAttribute('for'));
    const rect = label.getBoundingClientRect();
    const select = linked?.tagName === 'SELECT' ? linked : Array.from(document.querySelectorAll('select')).filter(isVisible)
      .filter(control => {
        const field = control.getBoundingClientRect();
        return field.left >= rect.left - 4 && field.left <= rect.right + 240 && Math.abs(field.top - rect.top) < 40;
      }).sort((a, b) => Math.abs(a.getBoundingClientRect().left - rect.right) - Math.abs(b.getBoundingClientRect().left - rect.right))[0];
    return select || null;
  }

  function omniWorkflowStage() {
    const select = omniWorkflowStageControl();
    return select ? clean(select.selectedOptions[0]?.textContent || '') : null;
  }

  function omniWorkflowFreightDescription() {
    const editable = document.getElementById('lc-omni-freight-description-select');
    if (editable) return clean(editable.value);
    const label = Array.from(document.querySelectorAll('label, span, div, td')).filter(isVisible)
      .filter(node => normalizeLabel(node.textContent || '') === 'freight')
      .sort((a, b) => a.children.length - b.children.length)[0];
    if (!label) return null;
    const rect = label.getBoundingClientRect();
    const input = Array.from(document.querySelectorAll('input:not([type="hidden"])')).filter(isVisible)
      .filter(control => {
        const field = control.getBoundingClientRect();
        return field.left >= rect.right - 8 && Math.abs(field.top + field.height / 2 - rect.top - rect.height / 2) <= 6;
      }).sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)[0];
    if (!input || /^[\d,.$\s]+$/.test(input.value)) return null;
    return clean(input.value);
  }

  function syncOmniWorkflowRecord(options = {}) {
    const payload = omniWorkflowSnapshot();
    if (!payload) return;
    const digest = JSON.stringify(payload);
    if (omniOrderSyncInFlight) {
      omniOrderSyncQueued = true;
      return;
    }
    if (!options.force && digest === lastOmniOrderSyncDigest) return;

    omniOrderSyncInFlight = true;
    if (payload.stockSource === 'omni-products') omniWorkflowStockStatus('sending stock result...', payload);
    const headers = { 'Content-Type': 'application/json' };
    if (API_KEY) headers.Authorization = `Bearer ${API_KEY}`;
    try { GM_xmlhttpRequest({
      method: 'POST',
      url: OMNI_ORDER_SYNC_API_URL,
      headers,
      data: JSON.stringify({ ...payload, includeProgress:true }),
      timeout: 20000,
      onload: (response) => {
        finishOmniWorkflowSync();
        if (response.status >= 200 && response.status < 300) {
          lastOmniOrderSyncDigest = digest;
          if (new URL(location.href).searchParams.get('lcBackfill') === '1') {
            try { localStorage.setItem('lc-omni-backfill-result-v1', JSON.stringify({ orderNumber:payload.orderNumber, ok:true, at:Date.now() })); } catch {}
            window.setTimeout(() => window.close(), 500);
          }
          void linkExistingCustomerAlbumToQuote({ ...payload, orderId:payload.orderNumber });
          try {
            const result = JSON.parse(response.responseText);
            if (payload.stockSource === 'omni-products') {
              const stock = result.jobProgress?.steps?.find(step => step.label === 'Stock');
              const expected = payload.stockReady === true ? 'In Stock' : payload.stockPartial ? 'Part Stock' : payload.stockReady === false ? 'Awaiting Stock' : 'Not recorded';
              omniWorkflowStockStatus(stock?.status === expected
                ? `confirmed ${stock.status} at ${new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' })}`
                : 'server has not confirmed stock', payload);
            }
            if (omniHeadingDraft().orderId === payload.orderNumber && omniWorkflowStage() === payload.stage) {
              applyOmniWorkflowResponse(result);
            }
          } catch (error) {
            if (payload.stockSource === 'omni-products') omniWorkflowStockStatus('server response could not be read', payload);
            console.warn('[LC Workflow] Workflow status could not be read.', error);
          }
          return;
        }
        if (payload.stockSource === 'omni-products') omniWorkflowStockStatus(`sync failed (HTTP ${response.status})`, payload);
        console.warn(`[LC Workflow] Omni order sync failed (${response.status}).`);
      },
      onerror: () => {
        finishOmniWorkflowSync();
        if (payload.stockSource === 'omni-products') omniWorkflowStockStatus('connection failed', payload);
        console.warn('[LC Workflow] Could not connect to the Omni order sync service.');
      },
      ontimeout: () => {
        finishOmniWorkflowSync();
        if (payload.stockSource === 'omni-products') omniWorkflowStockStatus('sync timed out', payload);
        console.warn('[LC Workflow] Omni order sync timed out.');
      }
    }); } catch (error) {
      finishOmniWorkflowSync();
      if (payload.stockSource === 'omni-products') omniWorkflowStockStatus('request blocked before sending', payload);
      console.warn('[LC Workflow] Omni order sync request could not start.', error);
    }
  }

  function finishOmniWorkflowSync() {
    omniOrderSyncInFlight = false;
    if (omniOrderSyncQueued) {
      omniOrderSyncQueued = false;
      scheduleOmniWorkflowSync(100, true);
    }
  }

  function installOmniWorkflowChangeHooks() {
    document.addEventListener('lc-omni-stock-updated', () => scheduleOmniWorkflowSync(100, true));
    document.addEventListener('change', (event) => {
      if (!(event.target instanceof HTMLSelectElement)) return;
      if (event.target === omniWorkflowStageControl() && omniWorkflowStageKey(omniWorkflowStage()) === 'dispatched') {
        scheduleOmniDispatchDate({ orderNumber:omniHeadingDraft().orderId, dispatchedAt:new Date().toISOString() });
      }
      scheduleOmniWorkflowSync(350, true);
    }, true);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') scheduleOmniWorkflowSync(350);
    });
    window.setInterval(() => {
      if (document.visibilityState === 'visible') scheduleOmniWorkflowSync(350);
    }, 30000);
  }

  let omniQuoteConversionLoaded = false;
  let convertedSalesOrderSaveTimer = null;
  const collectionDispatchAttempts = new Set();

  function finishOmniConversionNavigation() {
    if (!isOmniPage() || omniHeadingDraft().documentType !== 'sales-order') return;
    continueSaveConvertedSalesOrder();
    const url = new URL(window.location.href);
    if (url.searchParams.get('ConvertQuoteToSalesOrder')?.toLowerCase() !== 'yes') return;
    omniQuoteConversionLoaded = true;
    url.searchParams.delete('ConvertQuoteToSalesOrder');
    window.history.replaceState(window.history.state, '', url.href);
  }

  function omniHasStockShortage() {
    for (const table of Array.from(document.querySelectorAll('table')).filter(isVisible)) {
      const headers = tableHeaderMap(table);
      const stockIndex = indexForHeader(headers, ['stock']);
      const quantityIndex = indexForHeader(headers, ['qty ordered', 'quantity ordered']);
      const productIndex = indexForHeader(headers, ['product']);
      const codeIndex = indexForHeader(headers, ['code']);
      if (stockIndex < 0 || quantityIndex < 0 || productIndex < 0) continue;
      for (const row of Array.from(table.querySelectorAll('tr')).filter(isVisible)) {
        const cells = Array.from(row.querySelectorAll('th,td'));
        const name = cellText(cells, productIndex);
        const sku = cellText(cells, codeIndex);
        const quantity = Number(cellText(cells, quantityIndex).replace(/,/g, ''));
        if (!name || /^assembly\b/i.test(name) || /^AS\d/i.test(sku) || !(quantity > 0)) continue;
        const available = cellText(cells, stockIndex).match(/(-?[\d,]+(?:\.\d+)?)\s*available\b/i);
        if (available && Number(available[1].replace(/,/g, '')) < quantity) return true;
      }
    }
    return false;
  }

  function omniCollectionDispatchAllowed() {
    return !omniQuoteConversionLoaded
      && new URL(window.location.href).searchParams.get('ConvertQuoteToSalesOrder')?.toLowerCase() !== 'yes'
      && !omniHasStockShortage();
  }

  function claimOmniCollectionDispatch(collection, kind = 'date') {
    const cycles = claimOmniCollectionDispatch.cycles || (claimOmniCollectionDispatch.cycles = new Map());
    let cycle = cycles.get(collection.orderNumber) || '';
    try { cycle = sessionStorage.getItem(`lc-omni-dispatch-cycle:${collection.orderNumber}`) || cycle; } catch {}
    const key = `lc-omni-collection-dispatch:${kind}:${collection.orderNumber}:${collection.dispatchedAt || collection.collectedAt}${kind !== 'undo' && cycle ? `:${cycle}` : ''}`;
    if (collectionDispatchAttempts.has(key)) return false;
    try { if (sessionStorage.getItem(key)) return false; } catch {}
    // Mark before native events: stock validation may clear the field or reload the page.
    collectionDispatchAttempts.add(key);
    try { sessionStorage.setItem(key, 'attempted'); } catch {}
    return true;
  }

  function omniWorkflowStageKey(value) {
    return clean(value).toLowerCase().replace(/\s+/g, ' ').replace(/\s*-\s*wms$/, '')
      .replace(/^fully\s+dispatched$/, 'dispatched').replace(/^full\s+packed$/, 'fully packed');
  }

  function scheduleOmniDispatchDate(completion) {
    clearTimeout(scheduleOmniDispatchDate.timer);
    let waits = 0;
    const settle = () => {
      if (omniHeadingDraft().orderId !== completion.orderNumber || omniWorkflowStageKey(omniWorkflowStage()) !== 'dispatched') return;
      const pageWindow = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
      if (pageWindow.jQuery?.active > 0) {
        if (waits++ < 5) scheduleOmniDispatchDate.timer = setTimeout(settle, 1000);
        return;
      }
      fillOmniShowroomDispatch(completion, 'date-settled-v3');
      scheduleOmniWorkflowSync(350, true);
    };
    scheduleOmniDispatchDate.timer = setTimeout(settle, 1500);
  }

  function applyOmniWorkflowDispatch(completion) {
    const heading = omniHeadingDraft();
    if (omniQuoteConversionLoaded || new URL(window.location.href).searchParams.get('ConvertQuoteToSalesOrder')?.toLowerCase() === 'yes') return false;
    if (!isOmniPage() || heading.documentType !== 'sales-order' || completion?.orderNumber !== heading.orderId
      || !Number.isFinite(Date.parse(completion?.dispatchedAt || completion?.collectedAt || ''))) return false;
    const stage = omniWorkflowStageControl();
    const dispatched = stage && Array.from(stage.options).filter(option => omniWorkflowStageKey(option.textContent) === 'dispatched' && !option.disabled);
    let changed = false;
    if (stage && !stage.disabled && dispatched.length === 1 && stage.value !== dispatched[0].value
      && claimOmniCollectionDispatch(completion, 'stage')) {
      stage.value = dispatched[0].value;
      stage.dispatchEvent(new Event('input', { bubbles:true }));
      stage.dispatchEvent(new Event('change', { bubbles:true }));
      stage.title = 'Dispatched from Workflow completion. Save the Omni order to retain it.';
      changed = true;
    }
    const filled = fillOmniShowroomDispatch(completion);
    if (changed || filled) scheduleOmniDispatchDate(completion);
    return filled || changed;
  }

  function applyOmniWorkflowResponse(payload) {
    if(Object.prototype.hasOwnProperty.call(payload,'jobProgress'))renderOmniJobProgress(payload.jobProgress);
    // Only a stale reversal is superseded by completion; a fresh Dispatch instruction uses its own ID.
    if (!payload.workflowUndo || (payload.fulfillmentDispatch && omniWorkflowStageKey(payload.workflowUndo.stage) !== 'dispatched')) return applyOmniWorkflowDispatch(payload.fulfillmentDispatch);
    const heading = omniHeadingDraft(), undo = payload.workflowUndo;
    if (!isOmniPage() || heading.documentType !== 'sales-order' || undo.orderNumber !== heading.orderId || omniQuoteConversionLoaded) return false;
    const stage = omniWorkflowStageControl();
    const key = omniWorkflowStageKey;
    const options = stage && Array.from(stage.options).filter(option => !option.disabled && key(option.textContent) === key(undo.stage));
    if (!stage || stage.disabled || options.length !== 1 || !claimOmniCollectionDispatch({orderNumber:heading.orderId,dispatchedAt:undo.id}, 'undo')) return false;
    claimOmniCollectionDispatch.cycles.set(heading.orderId, undo.id);
    try { sessionStorage.setItem(`lc-omni-dispatch-cycle:${heading.orderId}`, undo.id); } catch {}
    stage.value = options[0].value;
    if (undo.clearDispatchDate) {
      for (const input of omniFullyDispatchedInputs()) {
        if (input.disabled || input.readOnly || !clean(input.value)) continue;
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, '');
        input.dispatchEvent(new Event('input', {bubbles:true}));
        input.dispatchEvent(new Event('change', {bubbles:true}));
      }
    }
    stage.dispatchEvent(new Event('input', {bubbles:true}));
    stage.dispatchEvent(new Event('change', {bubbles:true}));
    stage.title = 'Stage updated from Workflow. Save the Omni order to retain it.';
    if (key(undo.stage) === 'dispatched' && payload.fulfillmentDispatch) {
      fillOmniShowroomDispatch(payload.fulfillmentDispatch);
      scheduleOmniDispatchDate(payload.fulfillmentDispatch);
    }
    return true;
  }

  function fillOmniShowroomDispatch(collection, attemptKind = 'date-v3') {
    const heading = omniHeadingDraft();
    if (!isOmniPage() || heading.documentType !== 'sales-order' || !collection
      || collection.orderNumber !== heading.orderId || !(collection.dispatchedAt || collection.collectedAt)) return false;
    const collected = new Date(collection.dispatchedAt || collection.collectedAt);
    if (!Number.isFinite(collected.getTime())) return false;
    const [dateInput, timeInput] = omniFullyDispatchedInputs();
    if (!dateInput || dateInput.disabled || clean(dateInput.value)) return false;
    let jq = null, kendo = null, datepicker = false;
    try {
      const pageWindow = typeof unsafeWindow !== 'undefined' ? unsafeWindow : window;
      jq = typeof pageWindow.jQuery === 'function' ? pageWindow.jQuery(dateInput) : null;
      kendo = jq?.data?.('kendoDatePicker');
      datepicker = typeof jq?.datepicker === 'function' && (jq.hasClass?.('hasDatepicker') || jq.data?.('datepicker'));
    } catch {}
    const flatpickr = dateInput._flatpickr;
    if (dateInput.readOnly && !kendo?.value && !datepicker && !flatpickr?.setDate) return false;
    if (!omniCollectionDispatchAllowed()) {
      if (omniQuoteConversionLoaded || new URL(window.location.href).searchParams.get('ConvertQuoteToSalesOrder')?.toLowerCase() === 'yes'
        || !collection.dispatchedAt || omniWorkflowStageKey(omniWorkflowStage()) !== 'dispatched') return false;
    }
    if (!claimOmniCollectionDispatch(collection, attemptKind)) return false;
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-NZ', { timeZone: 'Pacific/Auckland',
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(collected).map(part => [part.type, part.value]));
    const set = (input, value) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    };
    const day = new Date(Number(parts.year), Number(parts.month) - 1, Number(parts.day), 12);
    let widgetUsed = false;
    try {
      if (kendo?.value) { kendo.value(day); kendo.trigger?.('change'); widgetUsed = true; }
      else if (datepicker) {
        jq.datepicker('setDate', day);
        const onSelect = jq.datepicker('option', 'onSelect');
        if (typeof onSelect === 'function') onSelect.call(dateInput, dateInput.value, jq.data?.('datepicker'));
        widgetUsed = true;
      }
      else if (flatpickr?.setDate) { flatpickr.setDate(day, true); widgetUsed = true; }
    } catch (error) { console.warn('[LC Workflow] Dispatch calendar update failed.', error); }
    if (widgetUsed && clean(dateInput.value)) {
      dateInput.dispatchEvent(new Event('input', { bubbles:true }));
      dateInput.dispatchEvent(new Event('change', { bubbles:true }));
    } else if (!dateInput.readOnly) {
      set(dateInput, dateInput.type === 'date' ? `${parts.year}-${parts.month}-${parts.day}` : `${parts.day}-${parts.month}-${parts.year}`);
    }
    if (!clean(dateInput.value)) return false;
    if (timeInput && !timeInput.disabled && !timeInput.readOnly && !clean(timeInput.value)) {
      set(timeInput, timeInput.type === 'time' ? `${parts.hour}:${parts.minute}` : `${Number(parts.hour) % 12 || 12}:${parts.minute} ${Number(parts.hour) < 12 ? 'am' : 'pm'}`);
    }
    dateInput.title = 'Filled from the dispatch or Workflow completion time. Save the Omni order to retain it.';
    return true;
  }

  let collectionDispatchInFlight = false;
  function checkOmniShowroomCollection() {
    if (!isOmniPage() || document.visibilityState !== 'visible' || collectionDispatchInFlight) return;
    if (omniQuoteConversionLoaded || new URL(window.location.href).searchParams.get('ConvertQuoteToSalesOrder')?.toLowerCase() === 'yes') return;
    const heading = omniHeadingDraft();
    if (!['sales-order','quote'].includes(heading.documentType) || !/^NZSO-\d+[A-Z]?$/.test(heading.orderId)) return;
    const requestedStage = omniWorkflowStage();
    const versionKey = `${heading.orderId}|${heading.documentType}|${requestedStage}`;
    const cachedVersion = checkOmniShowroomCollection.cachedVersion;
    const inlineSnapshot = omniWorkflowSnapshot();
    collectionDispatchInFlight = true;
    const headers = { 'Content-Type': 'application/json' };
    if (API_KEY) headers.Authorization = `Bearer ${API_KEY}`;
    GM_xmlhttpRequest({ method: 'POST', url: OMNI_ORDER_SYNC_API_URL, headers,
      data: JSON.stringify({ ...(inlineSnapshot || {}), action: 'fulfillment-dispatch', orderNumber: heading.orderId, includeProgress:true,
        knownVersion:cachedVersion?.key === versionKey ? cachedVersion.version : undefined }), timeout: 15000,
      onload: response => {
        collectionDispatchInFlight = false;
        if (omniHeadingDraft().orderId !== heading.orderId || omniWorkflowStage() !== requestedStage) return;
        if (response.status < 200 || response.status >= 300) { omniJobProgressStatus('Progress refresh failed',heading.orderId); return; }
        try {
          const payload = JSON.parse(response.responseText);
          if (!payload.unchanged) applyOmniWorkflowResponse(payload);
          if (payload.syncVersion) checkOmniShowroomCollection.cachedVersion = {
            key:`${heading.orderId}|${heading.documentType}|${omniWorkflowStage()}`, version:payload.syncVersion
          };
        } catch (error) { omniJobProgressStatus('Progress refresh failed',heading.orderId); console.warn('[LC Workflow] Workflow status lookup failed.', error); }
      },
      onerror: () => { collectionDispatchInFlight = false; omniJobProgressStatus('Progress refresh failed',heading.orderId); },
      ontimeout: () => { collectionDispatchInFlight = false; omniJobProgressStatus('Progress refresh timed out',heading.orderId); }
    });
  }

  function scheduleOmniWorkflowSync(delay = 1200, force = false) {
    if (!isOmniPage()) return;
    if (omniOrderSyncTimer && !force) return;
    window.clearTimeout(omniOrderSyncTimer);
    omniOrderSyncTimer = window.setTimeout(() => {
      omniOrderSyncTimer = null;
      syncOmniWorkflowRecord({ force });
    }, delay);
  }

  function copyTextToClipboard(text) {
    const value = clean(text);
    if (!value) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(value).catch(() => {});
      return;
    }
    const textarea = document.createElement('textarea');
    textarea.value = value;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
    } catch (error) {
      // Clipboard copy is a convenience only.
    }
    textarea.remove();
  }

  function hubspotLineItemSummary(lineItems) {
    const items = Array.isArray(lineItems) ? lineItems.filter(isHubSpotProductLineItem) : [];
    if (!items.length) return '';
    return items.slice(0, 6).map((item) => {
      const quantity = clean(item.quantity) || '1';
      const name = clean(item.name);
      const price = clean(item.price);
      const total = clean(item.total);
      const money = price ? `$${price}` : total ? `total $${total}` : 'price missing';
      return `- ${quantity} x ${name}: ${money}`;
    }).join('\n');
  }

  function fetchHubSpotLeadSourceOptions() {
    if (hubSpotLeadSourceOptionsPromise) return hubSpotLeadSourceOptionsPromise;
    hubSpotLeadSourceOptionsPromise = new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: 'GET',
        url: HUBSPOT_LEAD_SOURCE_OPTIONS_URL,
        onload: (response) => {
          try {
            const data = JSON.parse(response.responseText || '{}');
            if (response.status >= 200 && response.status < 300 && data.ok) {
              const options = Array.isArray(data.options) ? data.options : [];
              const result = {
                label: clean(data.label) || 'Lead Source',
                options: options
                  .map(option => ({
                    label: clean(option.label) || clean(option.value),
                    value: clean(option.value)
                  }))
                  .filter(option => option.value)
              };
              try { localStorage.setItem(HUBSPOT_LEAD_SOURCE_CACHE_KEY, JSON.stringify(result)); } catch (error) {}
              resolve(result);
              return;
            }
            reject(new Error(data.error || `Lead source lookup failed (${response.status}).`));
          } catch (error) {
            reject(error);
          }
        },
        onerror: () => reject(new Error('Could not load HubSpot lead sources.'))
      });
    }).catch((error) => {
      hubSpotLeadSourceOptionsPromise = null;
      throw error;
    });
    return hubSpotLeadSourceOptionsPromise;
  }

  function cachedHubSpotLeadSourceOptions() {
    try {
      const cached = JSON.parse(localStorage.getItem(HUBSPOT_LEAD_SOURCE_CACHE_KEY) || 'null');
      if (cached?.label && Array.isArray(cached.options) && cached.options.length) return cached;
    } catch (error) {}
    return HUBSPOT_LEAD_SOURCE_FALLBACK;
  }

  function closeHubSpotLeadSourceModal() {
    const overlay = document.getElementById('lc-hs-lead-source-overlay');
    if (overlay) overlay.remove();
  }

  function closeHubSpotModal() {
    const overlay = document.getElementById('lc-hs-modal-overlay');
    if (overlay) overlay.remove();
  }

  function hubSpotModal(title, lines, options = {}) {
    ensureStyles();
    closeHubSpotModal();
    const lineItems = Array.isArray(lines)
      ? lines
      : String(lines || '').split('\n');
    const primaryText = options.primaryText || 'OK';
    const cancelText = options.cancelText || '';
    const primaryClass = options.intent === 'danger' ? 'lc-hs-modal-danger' : 'lc-hs-modal-primary';

    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.id = 'lc-hs-modal-overlay';
      overlay.innerHTML = `
        <div class="lc-hs-modal-panel">
          <h3>${escapeHtml(title)}</h3>
          <div class="lc-hs-modal-body">
            ${lineItems.map((line) => {
              const text = String(line || '');
              return text
                ? `<p>${escapeHtml(text)}</p>`
                : '<div class="lc-hs-modal-gap"></div>';
            }).join('')}
          </div>
          <div class="lc-hs-lead-source-actions">
            ${cancelText ? `<button type="button" class="lc-hs-lead-source-cancel" id="lcHsModalCancel">${escapeHtml(cancelText)}</button>` : ''}
            <button type="button" class="${primaryClass}" id="lcHsModalPrimary">${escapeHtml(primaryText)}</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);

      const finish = (value) => {
        closeHubSpotModal();
        resolve(value);
      };
      document.getElementById('lcHsModalPrimary').addEventListener('click', () => finish(true));
      const cancel = document.getElementById('lcHsModalCancel');
      if (cancel) cancel.addEventListener('click', () => finish(false));
      overlay.addEventListener('click', event => {
        if (event.target === overlay) finish(!cancelText);
      });
      document.getElementById('lcHsModalPrimary').focus();
    });
  }

  function hubSpotMessage(title, lines, options = {}) {
    return hubSpotModal(title, lines, {
      ...options,
      primaryText: options.primaryText || 'OK'
    });
  }

  function hubSpotConfirm(title, lines) {
    return hubSpotModal(title, lines, {
      primaryText: 'Create Deal',
      cancelText: 'Cancel'
    });
  }

  function hubSpotDealReview(payload, leadSource) {
    ensureStyles();
    closeHubSpotModal();
    const lineItems = Array.isArray(payload.lineItems) ? payload.lineItems : [];

    return new Promise((resolve) => {
      const overlay = document.createElement('div');
      overlay.id = 'lc-hs-modal-overlay';
      overlay.innerHTML = `
        <div class="lc-hs-modal-panel lc-hs-review-panel">
          <h3>Create HubSpot Deal?</h3>
          <div class="lc-hs-modal-body">
            ${payload.orderId ? `<p>Sale: ${escapeHtml(payload.orderId)}</p>` : ''}
            ${payload.customerName ? `<p>Customer: ${escapeHtml(payload.customerName)}</p>` : ''}
            ${payload.salesRep ? `<p>Rep: ${escapeHtml(payload.salesRep)}</p>` : ''}
            ${payload.phone ? `<p>Phone: ${escapeHtml(payload.phone)}</p>` : ''}
            ${leadSource?.label ? `<p>Lead Source: ${escapeHtml(leadSource.label)}</p>` : ''}
            ${payload.amount ? `<p>Amount: ${escapeHtml(payload.amount)}</p>` : ''}
            <p>Line items: <span id="lcHsSelectedLineItemCount">0</span></p>
          </div>
          <label class="lc-hs-option-check">
            <input type="checkbox" id="lcHsCopyContactTimeline" checked>
            <span>Add all existing contact email activity to this deal (optional)</span>
          </label>
          ${lineItems.length ? `
            <div class="lc-hs-line-review" aria-label="HubSpot line items">
              ${lineItems.map((item, index) => {
                const quantity = clean(item.quantity) || '1';
                const name = clean(item.name);
                const sku = clean(item.sku);
                const price = clean(item.price);
                const total = clean(item.total);
                const money = price ? `$${price}${item.priceIsNet ? ' net each' : ''}` : total ? `total $${total}` : 'PRICE MISSING';
                const pricing = item.priceIsNet && clean(item.listPrice) ? ` (Omni unit $${clean(item.listPrice)}${item.discountPercent > 0 ? ', discount ' + item.discountPercent + '%' : ''}${item.discountAmount > 0 ? ', line discount $' + item.discountAmount.toFixed(2) : ''}; line total $${total})` : '';
                const checked = isHubSpotProductLineItem(item) ? 'checked' : '';
                const product = sku ? `${sku}: ${name}` : name;
                return `
                  <label class="lc-hs-line-review-item">
                    <input type="checkbox" data-line-index="${index}" ${checked}>
                    <span>${escapeHtml(`${quantity} x ${product}: ${money}${pricing}`)}</span>
                  </label>
                `;
              }).join('')}
            </div>
          ` : ''}
          <div class="lc-hs-lead-source-actions">
            <button type="button" class="lc-hs-lead-source-cancel" id="lcHsModalCancel">Cancel</button>
            <button type="button" class="lc-hs-modal-primary" id="lcHsModalPrimary">Create Deal</button>
          </div>
        </div>
      `;
      document.body.appendChild(overlay);

      const updateCount = () => {
        const count = Array.from(overlay.querySelectorAll('input[data-line-index]:checked')).length;
        const countNode = overlay.querySelector('#lcHsSelectedLineItemCount');
        if (countNode) countNode.textContent = String(count);
      };
      updateCount();

      const finish = (value) => {
        closeHubSpotModal();
        resolve(value);
      };

      overlay.querySelectorAll('input[data-line-index]').forEach(input => {
        input.addEventListener('change', updateCount);
      });
      document.getElementById('lcHsModalPrimary').addEventListener('click', () => {
        const selectedLineItems = Array.from(overlay.querySelectorAll('input[data-line-index]:checked'))
          .map(input => lineItems[Number(input.getAttribute('data-line-index'))])
          .filter(Boolean);
        finish({
          confirmed: true,
          lineItems: selectedLineItems,
          copyContactTimeline: Boolean(overlay.querySelector('#lcHsCopyContactTimeline')?.checked)
        });
      });
      document.getElementById('lcHsModalCancel').addEventListener('click', () => finish({ confirmed: false }));
      overlay.addEventListener('click', event => {
        if (event.target === overlay) finish({ confirmed: false });
      });
      document.getElementById('lcHsModalPrimary').focus();
    });
  }

  async function chooseHubSpotLeadSource() {
    ensureStyles();
    closeHubSpotLeadSourceModal();
    let leadSourceData = cachedHubSpotLeadSourceOptions();
    const overlay = document.createElement('div');
    overlay.id = 'lc-hs-lead-source-overlay';
    overlay.innerHTML = `
      <div class="lc-hs-lead-source-panel">
        <h3>Create HubSpot Deal</h3>
        <label for="lcHsLeadSourceSelect">Lead Source</label>
        <select id="lcHsLeadSourceSelect"><option value="">Choose lead source...</option>${leadSourceData.options.map(option => `<option value="${escapeHtml(option.value)}">${escapeHtml(option.label)}</option>`).join('')}</select>
        <div class="lc-hs-lead-source-actions">
          <button type="button" class="lc-hs-lead-source-primary" id="lcHsLeadSourceContinue">Continue</button>
          <button type="button" class="lc-hs-lead-source-cancel" id="lcHsLeadSourceCancel">Cancel</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);
    const cancelled = new Promise((resolve) => {
      const cancel = () => { closeHubSpotLeadSourceModal(); resolve(null); };
      overlay.querySelector('#lcHsLeadSourceCancel').addEventListener('click', cancel);
      overlay.addEventListener('click', event => { if (event.target === overlay) cancel(); });
    });
    overlay.querySelector('label').textContent = leadSourceData.label;
    const select = overlay.querySelector('#lcHsLeadSourceSelect');
    const continueButton = overlay.querySelector('#lcHsLeadSourceContinue');
    let selectionStarted = false;
    for (const event of ['pointerdown', 'mousedown', 'keydown', 'change']) {
      select.addEventListener(event, () => { selectionStarted = true; });
    }
    select.focus();
    void fetchHubSpotLeadSourceOptions().then((fresh) => {
      // Replacing native options while the picker is open dismisses it in Chrome.
      if (!overlay.isConnected || !fresh.options.length || selectionStarted) return;
      if (JSON.stringify(fresh.options) === JSON.stringify(leadSourceData.options)) return;
      const previousValue = select.value;
      leadSourceData = fresh;
      overlay.querySelector('label').textContent = fresh.label;
      select.innerHTML = `<option value="">Choose lead source...</option>${fresh.options.map(option => `<option value="${escapeHtml(option.value)}">${escapeHtml(option.label)}</option>`).join('')}`;
      if (fresh.options.some(option => option.value === previousValue)) select.value = previousValue;
    }).catch(() => {});
    const chosen = new Promise((resolve) => continueButton.addEventListener('click', () => {
        const selected = leadSourceData.options.find(option => option.value === clean(select.value));
        if (!selected) { window.alert('Choose a lead source before continuing.'); return; }
        closeHubSpotLeadSourceModal();
        resolve(selected);
      }));
    return Promise.race([cancelled, chosen]);
  }

  async function submitHubSpotDeal(button) {
    const missing = hubSpotPrerequisites();
    if (missing.length) {
      applyHubSpotPrerequisiteGate();
      await hubSpotMessage('HubSpot Deal', [`Click ${missing.join(' and ')} before using HubSpot Deal.`], { intent:'danger' });
      return;
    }
    let payload;
    try { payload = hubspotDraft(); }
    catch (error) { await hubSpotMessage('HubSpot Pricing', [error.message || 'Could not read the Omni product prices.'], {intent:'danger'}); return; }
    if (isOmniPage() && (!/^NZSO-\d+[A-Z]?$/i.test(String(payload.orderId || '').trim()) || extractOrderId(payload.orderId) !== extractOrderId(omniHeadingDraft().orderId))) {
      await hubSpotMessage('HubSpot Deal', ['Save As Draft first, then wait for the NZSO number to appear before sending to HubSpot.'], { intent:'danger' });
      return;
    }

    if (!payload.customerName && !payload.email && !payload.phone) {
      await hubSpotMessage('HubSpot Deal', ['Customer name, email, or phone is required before creating a HubSpot deal.'], { intent: 'danger' });
      return;
    }

    let leadSource = null;
    try {
      leadSource = await chooseHubSpotLeadSource();
    } catch (error) {
      await hubSpotMessage('HubSpot Deal', [error.message || 'Could not load HubSpot lead sources.'], { intent: 'danger' });
      return;
    }
    if (!leadSource) return;
    payload.leadSource = leadSource.value;

    const review = await hubSpotDealReview(payload, leadSource);
    if (!review?.confirmed) {
      return;
    }
    if (isOmniPage() && (!/^NZSO-\d+[A-Z]?$/i.test(String(payload.orderId || '').trim()) || extractOrderId(payload.orderId) !== extractOrderId(omniHeadingDraft().orderId) || hubSpotPrerequisites().length)) return;
    payload.lineItems = Array.isArray(review.lineItems) ? review.lineItems : [];
    if (isOmniPage()) {
      const unpriced = payload.lineItems.filter(item => item.priceIsNet ? !clean(item.price) : !clean(item.price) && !clean(item.total));
      if (unpriced.length) {
        await hubSpotMessage('HubSpot Pricing', ['No deal was sent. These selected lines have no confirmed price:', ...unpriced.map(item => `${item.sku || ''}: ${item.name || 'Product'}`), 'Wait for Omni to finish loading or correct the prices before trying again.'], {intent:'danger'});
        return;
      }
    }
    payload.copyContactTimeline = Boolean(review.copyContactTimeline);
    markHubSpotStepComplete(payload.orderId);

    const originalText = button.textContent;
    button.disabled = true;
    button.textContent = 'Sending...';

    GM_xmlhttpRequest({
      method: 'POST',
      url: HUBSPOT_API_URL,
      headers: { 'Content-Type': 'application/json' },
      data: JSON.stringify(payload),
      onload: (response) => {
        let data = {};
        try {
          data = JSON.parse(response.responseText || '{}');
        } catch (error) {
          data = {};
        }

        if (response.status >= 200 && response.status < 300 && data.ok) {
          button.textContent = data.orderDealAssociated
            ? 'HubSpot Linked'
            : data.duplicate ? 'Already in HubSpot' : 'HubSpot Created';
          const message = data.duplicate
            ? `HubSpot deal already exists:\n${data.dealName || data.dealId}`
            : `HubSpot deal created:\n${data.dealName || data.dealId}`;
          if (data.hubspotUrl) {
            copyTextToClipboard(data.hubspotUrl);
            const linkStatus = data.orderDealAssociated
              ? `Cin7 order deal linked: ${data.orderDealAssociation?.orderDealName || payload.orderId}.`
              : data.orderDealAssociation?.reason === 'order_deal_pending'
                ? `Cin7 order deal not linked yet: waiting for Cin7 sync to create ${data.orderDealAssociation.orderDealName || 'the Order Deal'}.`
                : data.orderDealAssociation?.reason
                ? `Cin7 order deal not linked: ${data.orderDealAssociation.error || data.orderDealAssociation.reason}.`
                : 'Cin7 order deal not linked.';
            const lineItemStatus = data.lineItems
              ? `Line items: ${data.lineItems.created || 0} added, ${data.lineItems.skipped || 0} already there${data.lineItems.errors?.length ? `, ${data.lineItems.errors.length} error(s): ${data.lineItems.errors[0]}` : ''}.`
              : '';
            const orderLineItems = data.orderDealAssociation?.orderDealLineItems;
            const orderLineItemStatus = orderLineItems
              ? `DEAR line items: ${orderLineItems.created || 0} added, ${orderLineItems.skipped || 0} already there${orderLineItems.errors?.length ? `, ${orderLineItems.errors.length} error(s): ${orderLineItems.errors[0]}` : ''}.`
              : '';
            const timelineStatus = data.timelineActivity
              ? `Email activity: ${data.timelineActivity.associated || 0} added, ${data.timelineActivity.skipped || 0} already there${data.timelineActivity.errors?.length ? `, ${data.timelineActivity.errors.length} error(s): ${data.timelineActivity.errors[0]}` : ''}.`
              : '';
            const orderTimeline = data.orderDealAssociation?.orderDealTimelineActivity;
            const orderTimelineStatus = orderTimeline
              ? `DEAR email activity: ${orderTimeline.associated || 0} added, ${orderTimeline.skipped || 0} already there${orderTimeline.errors?.length ? `, ${orderTimeline.errors.length} error(s): ${orderTimeline.errors[0]}` : ''}.`
              : '';
            hubSpotMessage(data.duplicate ? 'HubSpot Deal Exists' : 'HubSpot Deal Created', [
              message,
              '',
              linkStatus,
              lineItemStatus,
              orderLineItemStatus,
              timelineStatus,
              orderTimelineStatus,
              '',
              'HubSpot link copied:',
              data.hubspotUrl
            ].filter((line, index, list) => line || (list[index - 1] && list[index + 1])));
          } else {
            hubSpotMessage(data.duplicate ? 'HubSpot Deal Exists' : 'HubSpot Deal Created', [message]);
          }
          window.setTimeout(() => {
            button.disabled = false;
            button.textContent = originalText;
          }, 2500);
          return;
        }

        button.disabled = false;
        button.textContent = originalText;
        hubSpotMessage('HubSpot Deal Failed', [data.error || `HubSpot deal failed (${response.status}).`], { intent: 'danger' });
      },
      onerror: () => {
        button.disabled = false;
        button.textContent = originalText;
        hubSpotMessage('HubSpot Deal Failed', ['Could not connect to the HubSpot workflow API.'], { intent: 'danger' });
      }
    });
  }

  function confirmOmniQuoteReview(payload) {
    return new Promise(resolve => {
      document.getElementById('lc-omni-quote-review-confirm')?.remove();
      const overlay = document.createElement('div');
      overlay.id = 'lc-omni-quote-review-confirm';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(12,29,54,.48);font-family:Arial,sans-serif;box-sizing:border-box;';

      const panel = document.createElement('div');
      panel.style.cssText = 'width:min(480px,calc(100vw - 40px));overflow:hidden;background:#fff;border:1px solid #b9c9dc;border-radius:8px;box-shadow:0 20px 60px rgba(7,28,58,.28);color:#172b4d;';

      const header = document.createElement('div');
      header.textContent = 'Send Quote for Review';
      header.style.cssText = 'padding:16px 20px;background:#13377e;color:#fff;font-size:19px;font-weight:700;';

      const content = document.createElement('div');
      content.style.cssText = 'padding:18px 20px 20px;';
      const details = document.createElement('div');
      details.style.cssText = 'display:grid;grid-template-columns:auto 1fr;gap:9px 14px;padding:14px 16px;margin-bottom:16px;background:#f1f4f8;border:1px solid #d8e0ea;border-radius:6px;font-size:14px;line-height:1.35;';
      [['Quote', payload.orderId], ['Customer', payload.customerName], ['Rep', payload.salesRep]].forEach(([label, value]) => {
        const key = document.createElement('strong');
        key.textContent = `${label}:`;
        const text = document.createElement('span');
        text.textContent = value || '—';
        details.append(key, text);
      });

      const notesLabel = document.createElement('label');
      notesLabel.textContent = 'Optional notes';
      notesLabel.style.cssText = 'display:block;margin:0 0 7px;color:#172b4d;font-size:13px;font-weight:700;';
      const notes = document.createElement('textarea');
      notes.rows = 4;
      notes.placeholder = 'Add any notes for the quote review…';
      notes.style.cssText = 'display:block;width:100%;box-sizing:border-box;resize:vertical;padding:10px 11px;border:1px solid #9fb4cf;border-radius:4px;background:#fff;color:#172b4d;font:14px Arial,sans-serif;line-height:1.4;outline:none;';
      notes.addEventListener('focus', () => { notes.style.borderColor = '#13377e'; notes.style.boxShadow = '0 0 0 2px rgba(19,55,126,.14)'; });
      notes.addEventListener('blur', () => { notes.style.borderColor = '#9fb4cf'; notes.style.boxShadow = 'none'; });

      const actions = document.createElement('div');
      actions.style.cssText = 'display:flex;justify-content:flex-end;gap:9px;margin-top:18px;';
      const cancel = document.createElement('button');
      cancel.type = 'button';
      cancel.textContent = 'Cancel';
      cancel.style.cssText = 'height:38px;padding:0 16px;border:1px solid #13377e;border-radius:4px;background:#fff;color:#13377e;font:700 13px Arial,sans-serif;cursor:pointer;';
      const send = document.createElement('button');
      send.type = 'button';
      send.textContent = 'Send Review';
      send.style.cssText = 'height:38px;padding:0 17px;border:1px solid #13377e;border-radius:4px;background:#13377e;color:#fff;font:700 13px Arial,sans-serif;cursor:pointer;';

      const finish = value => { overlay.remove(); resolve(value); };
      cancel.addEventListener('click', () => finish(null));
      send.addEventListener('click', () => finish(cleanMultiline(notes.value || '')));
      overlay.addEventListener('click', event => { if (event.target === overlay) finish(null); });
      overlay.addEventListener('keydown', event => { if (event.key === 'Escape') finish(null); });
      actions.append(cancel, send);
      content.append(details, notesLabel, notes, actions);
      panel.append(header, content);
      overlay.appendChild(panel);
      document.body.appendChild(overlay);
      window.setTimeout(() => notes.focus(), 0);
    });
  }

  async function submitQuoteReview(button) {
    const payload = {
      ...hubspotDraft(),
      notes: ''
    };

    if (!payload.orderId && !payload.customerName) {
      window.alert('Quote number or customer name is required before sending a quote for review.');
      return;
    }

    const notes = await confirmOmniQuoteReview(payload);
    if (notes === null) return;
    payload.notes = notes;

    const originalText = button.textContent;
    button.disabled = true;
    button.textContent = 'Sending...';

    GM_xmlhttpRequest({
      method: 'POST',
      url: QUOTE_REVIEW_API_URL,
      headers: {
        'Content-Type': 'application/json',
        ...(API_KEY ? { Authorization: `Bearer ${API_KEY}` } : {})
      },
      data: JSON.stringify(payload),
      onload: (response) => {
        let data = {};
        try {
          data = JSON.parse(response.responseText || '{}');
        } catch (error) {
          data = {};
        }

        if (response.status >= 200 && response.status < 300 && data.ok) {
          button.textContent = data.duplicate ? 'Review Updated' : 'Review Sent';
          window.alert(
            data.duplicate
              ? `Quote review updated:\n${payload.orderId || payload.customerName || 'Cin7 quote'}`
              : `Quote review sent to Workflow:\n${payload.orderId || payload.customerName || 'Cin7 quote'}`
          );
          window.open(`${WORKFLOW_PLANNER_URL}?planner=quote-review`, '_blank', 'noopener,noreferrer');
          window.setTimeout(() => {
            button.disabled = false;
            button.textContent = originalText;
          }, 2500);
          return;
        }

        button.disabled = false;
        button.textContent = originalText;
        window.alert(data.error || `Quote review failed (${response.status}).`);
      },
      onerror: () => {
        button.disabled = false;
        button.textContent = originalText;
        window.alert('Could not connect to the Quote Review workflow API.');
      }
    });
  }

  function ensureStyles() {
    if (document.getElementById('lc-site-visit-style')) return;
    const style = document.createElement('style');
    style.id = 'lc-site-visit-style';
    style.textContent = `
      #${OVERLAY_ID}{position:fixed;inset:0;background:rgba(0,0,0,.42);z-index:2147483645;display:none;align-items:center;justify-content:center;font-family:Arial,sans-serif}
      #${OVERLAY_ID}.open{display:flex}
      .lc-sv-panel{width:min(640px,94vw);max-height:92vh;background:#fff;border-radius:6px;overflow:auto;box-shadow:0 20px 50px rgba(0,0,0,.35);border:1px solid #b8c9dc}
      .lc-sv-head{display:flex;justify-content:space-between;align-items:center;padding:15px 17px;border-bottom:1px solid #0b3f7f;background:#073b7a}
      .lc-sv-head h3{margin:0;font-size:24px;color:#fff}
      .lc-sv-body{padding:14px 16px;display:grid;gap:10px}
      .lc-sv-grid{display:grid;grid-template-columns:1fr 1fr;gap:10px}
      .lc-sv-field{display:grid;gap:5px}
      .lc-sv-field label{font-size:12px;font-weight:800;color:#243b57}
      .lc-sv-field input,.lc-sv-field textarea,.lc-sv-field select{border:1px solid #9fb5cf;border-radius:4px;padding:9px 10px;font-size:14px;color:#26374a;background:#fff}
      .lc-sv-field select option:disabled{color:#9b2d25;background:#fff0ee;font-weight:700}
      .lc-sv-field textarea{min-height:72px;resize:vertical}
      .lc-sv-time-wrap{position:relative}
      .lc-sv-time-button{width:100%;border:1px solid #9fb5cf;border-radius:4px;padding:9px 10px;background:#fff;color:#26374a;font-size:14px;text-align:left;cursor:pointer}
      .lc-sv-time-menu{display:none;position:absolute;left:0;right:0;top:calc(100% + 4px);z-index:2147483647;max-height:310px;overflow:auto;background:#fff;border:1px solid #b9c8c5;border-radius:10px;box-shadow:0 14px 34px rgba(0,0,0,.22);padding:4px}
      .lc-sv-time-menu.open{display:grid;gap:2px}
      .lc-sv-time-option{border:0;border-radius:6px;background:#fff;color:#243c38;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;font-size:14px;text-align:left;cursor:pointer}
      .lc-sv-time-option:hover,.lc-sv-time-option.selected{background:#edf5f3}
      .lc-sv-time-option.unavailable{background:#fff0ee;color:#9b2d25;cursor:not-allowed;opacity:1;text-decoration:line-through}
      .lc-sv-time-option small{font-size:11px;font-weight:800;text-decoration:none}
      .lc-sv-actions{display:flex;gap:10px;padding-top:4px}
      .lc-sv-actions button{border:1px solid #073b7a;border-radius:4px;padding:10px 12px;font-weight:800;cursor:pointer}
      .lc-sv-primary{background:#073b7a;border-color:#073b7a;color:#fff;flex:1}
      .lc-sv-primary:disabled{opacity:.65;cursor:wait}
      .lc-sv-close{background:#fff;color:#073b7a}
      .lc-sv-msg{font-size:12px;font-weight:700;min-height:16px}
      .lc-sv-msg.error{color:#9b2d25}
      .lc-sv-msg.ok{color:#2d7a45}
      #lc-hs-lead-source-overlay{position:fixed;inset:0;background:rgba(0,0,0,.38);z-index:2147483646;display:flex;align-items:center;justify-content:center;font-family:Arial,sans-serif}
      .lc-hs-lead-source-panel{width:min(420px,92vw);background:#fff;border:1px solid #d3dedb;border-radius:10px;box-shadow:0 18px 44px rgba(0,0,0,.28);padding:18px;display:grid;gap:12px}
      .lc-hs-lead-source-panel h3{margin:0;color:#253b36;font-size:22px;line-height:1.2}
      .lc-hs-lead-source-panel label{font-size:12px;font-weight:800;color:#365f59}
      .lc-hs-lead-source-panel select{border:1px solid #b9c8c5;border-radius:8px;padding:10px;font-size:14px;color:#2e2e2e;background:#fff}
      .lc-hs-lead-source-actions{display:flex;gap:10px;justify-content:flex-end}
      .lc-hs-lead-source-actions button{border:1px solid #b6c8c5;border-radius:8px;padding:9px 12px;font-weight:800;cursor:pointer}
      .lc-hs-lead-source-primary{background:#ff5c35;border-color:#ff5c35;color:#fff}
      .lc-hs-lead-source-cancel{background:#fff;color:#305f58}
      #lc-hs-modal-overlay{position:fixed;inset:0;background:rgba(0,0,0,.38);z-index:2147483646;display:flex;align-items:center;justify-content:center;font-family:Arial,sans-serif}
      .lc-hs-modal-panel{width:min(520px,92vw);max-height:82vh;overflow:auto;background:#fff;border:1px solid #d3dedb;border-radius:10px;box-shadow:0 18px 44px rgba(0,0,0,.28);padding:18px;display:grid;gap:14px}
      .lc-hs-modal-panel h3{margin:0;color:#253b36;font-size:22px;line-height:1.2}
      .lc-hs-modal-body{display:grid;gap:6px;color:#2e3f3b;font-size:15px;line-height:1.35}
      .lc-hs-modal-body p{margin:0;overflow-wrap:anywhere}
      .lc-hs-modal-gap{height:8px}
      .lc-hs-review-panel{width:min(650px,94vw)}
      .lc-hs-option-check{display:grid;grid-template-columns:22px 1fr;gap:8px;align-items:start;border:1px solid #dbe5e2;border-radius:8px;padding:10px;background:#fbfdfc;color:#2e3f3b;font-size:14px;line-height:1.3}
      .lc-hs-option-check input{margin-top:1px;width:16px;height:16px;accent-color:#ff5c35}
      .lc-hs-line-review{display:grid;gap:8px;max-height:340px;overflow:auto;border:1px solid #dbe5e2;border-radius:8px;padding:10px;background:#fbfdfc}
      .lc-hs-line-review-item{display:grid;grid-template-columns:22px 1fr;gap:8px;align-items:start;color:#2e3f3b;font-size:15px;line-height:1.3}
      .lc-hs-line-review-item input{margin-top:2px;width:16px;height:16px;accent-color:#ff5c35}
      .lc-hs-line-review-item span{overflow-wrap:anywhere}
      .lc-hs-modal-primary{background:#ff5c35;border-color:#ff5c35!important;color:#fff}
      .lc-hs-modal-danger{background:#b42318;border-color:#b42318!important;color:#fff}
      @media (max-width:680px){.lc-sv-grid{grid-template-columns:1fr}}
    `;
    document.head.appendChild(style);
  }

  function field(id) {
    return document.getElementById(id);
  }

  function setMessage(text, error) {
    const el = field('lcSvMsg');
    if (!el) return;
    el.textContent = text || '';
    el.className = `lc-sv-msg ${error ? 'error' : 'ok'}`;
  }

  function fillForm(data) {
    field('lcSvStatus').value = data.status || 'To be confirmed';
    field('lcSvDate').value = data.bookedDate || localDateKey();
    field('lcSvTime').value = data.time || '';
    field('lcSvOrder').value = data.orderId || '';
    field('lcSvPlacedBy').value = data.placedBy || '';
    field('lcSvVisitBy').dataset.quoteCreator = isOmniPage() && !data.visitBy ? data.placedBy || '' : '';
    field('lcSvVisitBy').value = '';
    field('lcSvVisitBy2').value = '';
    refreshVisitBySelects();
    const visitors = visitorNameParts(data.visitBy || (isOmniPage() ? quoteCreatorVisitor(data.placedBy) : ''));
    field('lcSvVisitBy').value = visitors[0] || '';
    refreshVisitBySelects();
    field('lcSvVisitBy2').value = visitors[1] || '';
    field('lcSvCustomer').value = data.customerName || '';
    field('lcSvAddress').value = data.address || '';
    field('lcSvPhone').value = data.phone || '';
    field('lcSvEmail').value = data.email || '';
    field('lcSvProduct').value = data.product || '';
    field('lcSvComments').value = data.comments || '';
    field('lcSvArea').value = data.area || '';
    field('lcSvTesla').checked = false;
    updateSubmitButtonLabel();
    refreshSiteVisitBookings();
  }

  function formatDateForLabel(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!match) return raw;
    return `${match[3]}/${match[2]}/${match[1]}`;
  }

  function updateSubmitButtonLabel() {
    const button = field('lcSvSubmitBtn');
    if (!button) return;
    if (siteVisitSaving) { button.textContent = 'Booking site visit…'; return; }
    const dateValue = field('lcSvDate')?.value || '';
    const timeValue = clean(field('lcSvTime')?.value || '');
    const dateText = formatDateForLabel(dateValue);
    const suffix = [dateText, timeValue].filter(Boolean).join(' · ');
    button.textContent = suffix ? `Book Site Visit (${suffix})` : 'Book Site Visit';
  }

  function timeConflictLabel(conflict) {
    if (!conflict) return '';
    if (Number.isFinite(conflict.teslaStart)) return 'Tesla already booked';
    const visitor = clean(conflict.visitBy);
    const order = clean(conflict.orderId);
    const customer = clean(conflict.customerName);
    if (visitor) return `${visitor} booked`;
    if (order) return `${order} booked`;
    if (customer) return `${customer} booked`;
    return 'booked';
  }

  function closeTimeMenu() {
    const menu = field('lcSvTimeMenu');
    const button = field('lcSvTimeButton');
    if (menu) menu.classList.remove('open');
    if (button) button.setAttribute('aria-expanded', 'false');
  }

  function renderTimeOptions(bookings) {
    const timeInput = field('lcSvTime');
    const timeButton = field('lcSvTimeButton');
    const timeMenu = field('lcSvTimeMenu');
    if (!timeInput || !timeButton || !timeMenu) return;

    const selectedTime = clean(timeInput.value);
    const payload = readForm();
    timeButton.textContent = selectedTime || 'Time';
    timeMenu.innerHTML = TIME_OPTIONS.map((value) => {
      const display = value || 'Time TBC';
      const conflict = value ? conflictBookingForTime(value, bookings) : null;
      const existing = value && existingSiteVisit({ ...payload, time: value }, bookings);
      const disabled = (Boolean(conflict) && !existing) || (!value && Boolean(field('lcSvTesla')?.checked));
      const reason = timeConflictLabel(conflict);
      const optionLabel = existing ? `${display} (already booked)` : disabled ? `${display} unavailable` : display;
      return `
        <button
          type="button"
          class="lc-sv-time-option ${value === selectedTime ? 'selected' : ''} ${disabled ? 'unavailable' : ''}"
          data-lc-sv-time="${escapeHtml(value)}"
          ${disabled ? 'disabled' : ''}
          title="${escapeHtml(reason || (disabled ? 'A start time is required for the Tesla.' : ''))}">
          <span>${escapeHtml(optionLabel)}</span>
          ${disabled ? `<small>${escapeHtml(reason)}</small>` : ''}
        </button>
      `;
    }).join('');

    timeMenu.querySelectorAll('[data-lc-sv-time]').forEach((option) => {
      option.addEventListener('click', () => {
        timeInput.value = clean(option.dataset.lcSvTime || '');
        closeTimeMenu();
        updateSubmitButtonLabel();
      });
    });
  }

  function updateTimeOptionAvailability(bookings) {
    const timeInput = field('lcSvTime');
    if (!timeInput) return;
    const selectedTime = clean(timeInput.value);
    renderTimeOptions(bookings);
    if (selectedTime && hasBookingConflict(selectedTime, bookings) && !existingSiteVisit(readForm(), bookings)) {
      timeInput.value = '';
      renderTimeOptions(bookings);
      updateSubmitButtonLabel();
      setMessage('That time is already booked. Check the Time dropdown for availability.', true);
    }
  }

  function refreshSiteVisitBookings() {
    const dateValue = field('lcSvDate')?.value || localDateKey();
    const branchValue = field('lcSvArea')?.value || '';
    const visitByValue = selectedVisitBy();
    const tesla = field('lcSvTesla');
    const eligible = ['AKL', 'PEN'].includes(siteVisitBranchCode(branchValue));
    if (tesla) {
      tesla.closest('label').hidden = !eligible;
      if (!eligible) tesla.checked = false;
    }
    const teslaBooked = Boolean(tesla?.checked);
    const key = bookingsCacheKey(dateValue, branchValue, visitByValue, teslaBooked);
    if (siteVisitBookingsCache.key === key) {
      updateTimeOptionAvailability(siteVisitBookingsCache.bookings);
      return;
    }
    siteVisitBookingsCache = { key, bookings: [] };
    updateTimeOptionAvailability([]);
    setMessage('Checking booked site visit times...', false);
    fetchSiteVisitBookings(dateValue, branchValue, visitByValue, teslaBooked)
      .then((bookings) => {
        if (siteVisitBookingsCache.key !== key) return;
        siteVisitBookingsCache = { key, bookings, ready: true };
        if (siteVisitSaving || field('lcSvOpenSaved')?.hidden === false) return;
        updateTimeOptionAvailability(bookings);
        if (bookings.length) {
          setMessage(`${bookings.length} unavailable site visit time${bookings.length === 1 ? '' : 's'} found for this booking.`, false);
        } else {
          setMessage('', false);
        }
      })
      .catch((error) => {
        if (siteVisitBookingsCache.key !== key) return;
        if (siteVisitSaving || field('lcSvOpenSaved')?.hidden === false) return;
        setMessage(error.message || 'Could not check existing site visit bookings.', true);
      });
  }

  function readForm() {
    return {
      status: clean(field('lcSvStatus').value),
      bookedDate: clean(field('lcSvDate').value) || localDateKey(),
      time: clean(field('lcSvTime').value),
      teslaBooked: field('lcSvTesla').checked,
      orderId: clean(field('lcSvOrder').value),
      placedBy: clean(field('lcSvPlacedBy').value),
      visitBy: selectedVisitBy(),
      customerName: clean(field('lcSvCustomer').value),
      address: clean(field('lcSvAddress').value),
      phone: clean(field('lcSvPhone').value),
      email: clean(field('lcSvEmail').value),
      product: clean(field('lcSvProduct').value),
      comments: clean(field('lcSvComments').value),
      lcBranch: clean(field('lcSvArea').value).toUpperCase(),
      area: clean(field('lcSvArea').value).toUpperCase(),
      sourceUrl: window.location.href
    };
  }

  function closePanel() {
    if (siteVisitSaving) return;
    const overlay = field(OVERLAY_ID);
    if (overlay) overlay.classList.remove('open');
  }

  function submitSiteVisit(event) {
    event.preventDefault();
    event.stopPropagation();
    if (siteVisitSaving || field('lcSvOpenSaved')?.hidden === false) return;
    const payload = readForm();
    const existing = existingSiteVisit(payload, siteVisitBookingsCache.bookings);
    if (existing) {
      showSavedSiteVisit(existing, payload, true);
      return;
    }
    if (!payload.customerName && !payload.orderId && !payload.address) {
      setMessage('Add customer, order ID, or address before save.', true);
      return;
    }
    if (payload.teslaBooked && !payload.time) {
      setMessage('Choose a start time to book the Tesla.', true);
      return;
    }
    if (payload.teslaBooked && !siteVisitBookingsCache.ready) {
      setMessage('Tesla availability has not loaded. Untick and retick Book Tesla to retry.', true);
      return;
    }
    if (payload.time && hasBookingConflict(payload.time, siteVisitBookingsCache.bookings)) {
      setMessage('That time is already booked. Choose another time from the Time dropdown.', true);
      return;
    }
    siteVisitSaving = true;
    field('lcSvSubmitBtn').disabled = true;
    updateSubmitButtonLabel();
    setMessage('Saving site visit card...', false);
    function finish() {
      siteVisitSaving = false;
      field('lcSvSubmitBtn').disabled = false;
      updateSubmitButtonLabel();
    }

    const headers = { 'Content-Type': 'application/json' };
    if (API_KEY) headers.Authorization = `Bearer ${API_KEY}`;

    try {
      GM_xmlhttpRequest({
        method: 'POST',
        url: WORKFLOW_API_URL,
        headers,
        data: JSON.stringify(payload),
        timeout: 20000,
        onload: (response) => {
          finish();
          if (response.status >= 500) {
            setMessage('Workflow service is temporarily unavailable. Please try again shortly.', true);
            return;
          }
          let data = {};
          try {
            data = JSON.parse(response.responseText || '{}');
          } catch (error) {
            const redirectedToLogin = response.finalUrl?.includes('/login') ||
              String(response.responseText || '').toLowerCase().includes('/login');
            setMessage(
              redirectedToLogin
                ? 'Workflow login required. Open the Workflow planner, log in, then save again.'
                : `Workflow API returned an unreadable response (${response.status}).`,
              true
            );
            return;
          }
          if (response.status >= 200 && response.status < 300 && data.ok) {
            showSavedSiteVisit(data.siteVisit || payload, payload, Boolean(data.existing));
          } else {
            const loginRequired = response.status === 401 || response.status === 403 ||
              response.status === 307 || response.finalUrl?.includes('/login');
            setMessage(
              loginRequired
                ? 'Workflow login required. Open the Workflow planner, log in, then save again.'
                : data.error || `Save failed (${response.status}).`,
              true
            );
          }
        },
        onerror: () => { finish(); setMessage('Could not connect to Workflow. Please try again shortly.', true); },
        ontimeout: () => { finish(); setMessage('Workflow did not confirm the save. Try again to check whether it was booked.', true); }
      });
    } catch (error) {
      finish();
      setMessage('Could not start the Workflow booking request. Please try again.', true);
    }
  }

  function showSavedSiteVisit(visit, payload, existing) {
    const url = siteVisitPlannerUrl({ ...payload, ...visit });
    const link = field('lcSvOpenSaved');
    link.href = url;
    link.hidden = false;
    field('lcSvSubmitBtn').disabled = true;
    setMessage(existing
      ? `Already booked for ${formatDateForLabel(visit.bookedDate || payload.bookedDate)} · ${visit.time || 'Time TBC'} (${visit.status || 'current status'}). Open the card to make changes.`
      : `Site visit saved for ${formatDateForLabel(payload.bookedDate)} · ${payload.time || 'Time TBC'}.`, false);
    if (openPlannerWithCard(url)) window.setTimeout(closePanel, 1000);
  }

  function ensureOverlay() {
    if (field(OVERLAY_ID)) return;
    ensureStyles();
    const overlay = document.createElement('div');
    overlay.id = OVERLAY_ID;
    overlay.innerHTML = `
      <div class="lc-sv-panel">
        <div class="lc-sv-head">
          <h3>New site visit card</h3>
        </div>
        <form id="lcSvForm" class="lc-sv-body">
          <div class="lc-sv-grid">
            <div class="lc-sv-field"><label>Visit By</label><select id="lcSvVisitBy"></select></div>
            <div class="lc-sv-field"><label>Second Rep</label><select id="lcSvVisitBy2"></select></div>
          </div>
          <div class="lc-sv-grid">
            <div class="lc-sv-field"><label>Status</label><select id="lcSvStatus">${POPUP_STATUSES.map((s) => `<option>${s}</option>`).join('')}</select></div>
            <div class="lc-sv-field"><label>LC Branch</label><select id="lcSvArea">${LC_BRANCHES.map(([value, label]) => `<option value="${value}">${label}</option>`).join('')}</select></div>
          </div>
          <div class="lc-sv-grid">
            <div class="lc-sv-field"><label>Booked Date</label><input id="lcSvDate" type="date" /></div>
            <div class="lc-sv-field">
              <label>Time</label>
              <div class="lc-sv-time-wrap">
                <input id="lcSvTime" type="hidden" />
                <button type="button" class="lc-sv-time-button" id="lcSvTimeButton" aria-expanded="false">Time</button>
                <div class="lc-sv-time-menu" id="lcSvTimeMenu"></div>
              </div>
            </div>
          </div>
          <label hidden><input id="lcSvTesla" type="checkbox" /> Book Tesla (20 min before, 40 min after visit starts)</label>
          <div class="lc-sv-grid">
            <div class="lc-sv-field"><label>Order ID</label><input id="lcSvOrder" /></div>
            <div class="lc-sv-field"><label>Placed By</label><input id="lcSvPlacedBy" list="lcWorkflowReps" /><datalist id="lcWorkflowReps">${workflowRepOptions.map(rep => `<option value="${escapeHtml(rep)}"></option>`).join('')}</datalist></div>
          </div>
          <div class="lc-sv-field"><label>Customer Name</label><input id="lcSvCustomer" /></div>
          <div class="lc-sv-field"><label>Address</label><textarea id="lcSvAddress"></textarea></div>
          <div class="lc-sv-grid">
            <div class="lc-sv-field"><label>Phone</label><input id="lcSvPhone" /></div>
            <div class="lc-sv-field"><label>Email</label><input id="lcSvEmail" /></div>
          </div>
          <div class="lc-sv-field"><label>Product</label><textarea id="lcSvProduct"></textarea></div>
          <div class="lc-sv-field"><label>Comments</label><textarea id="lcSvComments"></textarea></div>
          <div id="lcSvMsg" class="lc-sv-msg" role="status" aria-live="polite"></div>
          <a id="lcSvOpenSaved" target="_blank" rel="noopener noreferrer" hidden>Open saved site visit</a>
          <div class="lc-sv-actions">
            <button type="button" class="lc-sv-primary" id="lcSvSubmitBtn">Book Site Visit</button>
            <button type="button" class="lc-sv-close" id="lcSvCloseBtn">Close</button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(overlay);
    field('lcSvCloseBtn').addEventListener('click', closePanel);
    field('lcSvSubmitBtn').addEventListener('click', submitSiteVisit, true);
    field('lcSvForm').addEventListener('submit', submitSiteVisit, true);
    field('lcSvDate').addEventListener('change', () => {
      updateSubmitButtonLabel();
      refreshSiteVisitBookings();
    });
    field('lcSvArea').addEventListener('change', refreshSiteVisitBookings);
    field('lcSvTesla').addEventListener('change', refreshSiteVisitBookings);
    field('lcSvVisitBy').addEventListener('change', () => {
      delete field('lcSvVisitBy').dataset.quoteCreator;
      refreshVisitBySelects();
      refreshSiteVisitBookings();
    });
    field('lcSvVisitBy2').addEventListener('change', () => {
      refreshVisitBySelects();
      refreshSiteVisitBookings();
    });
    field('lcSvTimeButton').addEventListener('click', () => {
      const menu = field('lcSvTimeMenu');
      const button = field('lcSvTimeButton');
      const open = !menu.classList.contains('open');
      renderTimeOptions(siteVisitBookingsCache.bookings);
      menu.classList.toggle('open', open);
      button.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    overlay.addEventListener('click', (event) => {
      if (field('lcSvTimeMenu')?.contains(event.target) || field('lcSvTimeButton') === event.target) return;
      closeTimeMenu();
      if (event.target === overlay) closePanel();
    });
    renderTimeOptions([]);
    refreshVisitBySelects();
    void loadRepOptions();
    updateSubmitButtonLabel();
  }

  function openPanel() {
    ensureOverlay();
    if (siteVisitSaving) return;
    field('lcSvOpenSaved').hidden = true;
    field('lcSvSubmitBtn').disabled = false;
    fillForm(cin7Draft());
    setMessage('', false);
    field(OVERLAY_ID).classList.add('open');
  }

  function nativeConvertToSalesOrderControl() {
    return Array.from(document.querySelectorAll('a, button, input[type="button"], input[type="submit"]'))
      .find(element => element.id !== CONVERT_ORDER_BUTTON_ID && normalizeLabel(element.value || element.textContent || '') === 'convert to sales order');
  }

  function rememberConvertedSalesOrderSave(orderId, quoteNumber) {
    if (!orderId || !quoteNumber) return false;
    try {
      sessionStorage.setItem(CONVERT_ORDER_SAVE_KEY, JSON.stringify({ orderId, quoteNumber, at: Date.now() }));
      return true;
    } catch {
      return false;
    }
  }

  function nativeConvertedSalesOrderSaveControl() {
    const control = visibleOmniControl('Save');
    return control && !control.disabled && !String(control.id || '').startsWith('lc-') ? control : null;
  }

  function continueSaveConvertedSalesOrder() {
    if (convertedSalesOrderSaveTimer) return;
    let intent;
    try { intent = JSON.parse(sessionStorage.getItem(CONVERT_ORDER_SAVE_KEY) || 'null'); } catch { return; }
    if (!intent) return;
    const invalid = !intent.at || Date.now() - intent.at > 120000 || intent.at > Date.now()
      || intent.orderId !== currentQuotePdfOrderId() || intent.quoteNumber !== hubSpotGateOrderId();
    if (invalid) {
      try { sessionStorage.removeItem(CONVERT_ORDER_SAVE_KEY); } catch {}
      return;
    }
    let attempts = 0;
    const trySave = () => {
      attempts += 1;
      if (omniHeadingDraft().documentType !== 'sales-order') {
        if (attempts < 80) return;
        window.clearInterval(convertedSalesOrderSaveTimer);
        convertedSalesOrderSaveTimer = null;
        return;
      }
      const save = nativeConvertedSalesOrderSaveControl();
      if (!save) {
        if (attempts < 80) return;
        window.clearInterval(convertedSalesOrderSaveTimer);
        convertedSalesOrderSaveTimer = null;
        return;
      }
      window.clearInterval(convertedSalesOrderSaveTimer);
      convertedSalesOrderSaveTimer = null;
      // Consume before clicking because Omni's Save may synchronously reload the page.
      try { sessionStorage.removeItem(CONVERT_ORDER_SAVE_KEY); } catch {}
      save.click();
    };
    convertedSalesOrderSaveTimer = window.setInterval(trySave, 125);
    trySave();
  }

  function confirmConvertToSalesOrder(button, event) {
    if (document.getElementById('lc-convert-order-confirm')) return Promise.resolve(false);
    return new Promise(resolve => {
      const overlay = document.createElement('div');
      overlay.id = 'lc-convert-order-confirm';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;background:rgba(15,35,60,.16);';
      const panel = document.createElement('div');
      panel.setAttribute('role', 'dialog');
      panel.setAttribute('aria-modal', 'true');
      panel.setAttribute('aria-labelledby', 'lc-convert-order-title');
      panel.style.cssText = 'position:fixed;left:0;top:0;width:360px;max-width:calc(100vw - 16px);box-sizing:border-box;background:#fff;border:1px solid #a6bddb;border-radius:6px;box-shadow:0 8px 24px rgba(0,0,0,.22);font:13px Arial;color:#172b49;overflow:hidden;';
      const title = document.createElement('div');
      title.id = 'lc-convert-order-title';
      title.textContent = 'Convert to Sales Order';
      title.style.cssText = 'background:#063b78;color:white;padding:12px;font-size:16px;font-weight:700;';
      const body = document.createElement('p');
      body.textContent = `Convert ${hubSpotGateOrderId()} to a sales order? Save any unsaved quote changes before continuing.`;
      body.style.cssText = 'margin:0;padding:12px;line-height:1.4;';
      const footer = document.createElement('div');
      footer.style.cssText = 'display:flex;justify-content:flex-end;gap:8px;padding:0 12px 12px;';
      const cancel = document.createElement('button');
      cancel.type = 'button'; cancel.textContent = 'Cancel';
      cancel.style.cssText = 'height:36px;width:80px;border:1px solid #063b78;border-radius:4px;background:#fff;color:#063b78;font:700 13px Arial;cursor:pointer;';
      const confirm = document.createElement('button');
      confirm.type = 'button'; confirm.textContent = 'Convert';
      confirm.style.cssText = 'height:36px;width:160px;border:1px solid #063b78;border-radius:4px;background:#063b78;color:#fff;font:700 13px Arial;cursor:pointer;';
      const close = accepted => {
        overlay.remove();
        if (!accepted && button?.isConnected) button.focus({ preventScroll: true });
        resolve(accepted);
      };
      let newPointerPress = false;
      confirm.addEventListener('pointerdown', pointerEvent => { newPointerPress = pointerEvent.isTrusted; });
      confirm.addEventListener('click', clickEvent => {
        // The opening press can end over this button. Require another press or keyboard activation.
        if (clickEvent.isTrusted && (newPointerPress || clickEvent.detail === 0)) close(true);
      });
      cancel.addEventListener('click', () => close(false));
      overlay.addEventListener('click', clickEvent => { if (clickEvent.target === overlay) close(false); });
      overlay.addEventListener('keydown', keyEvent => {
        if (keyEvent.key === 'Escape') { keyEvent.preventDefault(); close(false); }
        if (keyEvent.key === 'Tab') {
          keyEvent.preventDefault();
          (document.activeElement === confirm ? cancel : confirm).focus();
        }
      });
      footer.append(cancel, confirm); panel.append(title, body, footer); overlay.appendChild(panel); document.body.appendChild(overlay);
      const anchor = button?.getBoundingClientRect();
      const pointerEvent = event && (event.type === 'pointerdown' || event.detail !== 0);
      const x = pointerEvent && Number.isFinite(event.clientX) ? event.clientX : anchor ? anchor.left + anchor.width / 2 : window.innerWidth / 2;
      const y = pointerEvent && Number.isFinite(event.clientY) ? event.clientY : anchor ? anchor.top + anchor.height / 2 : window.innerHeight / 2;
      const confirmRect = confirm.getBoundingClientRect();
      panel.style.left = `${Math.max(8, Math.min(x - confirmRect.left - confirmRect.width / 2, window.innerWidth - panel.offsetWidth - 8))}px`;
      panel.style.top = `${Math.max(8, Math.min(y - confirmRect.top - confirmRect.height / 2, window.innerHeight - panel.offsetHeight - 8))}px`;
      confirm.focus({ preventScroll: true });
    });
  }

  async function convertQuoteToSalesOrder(button, event) {
    if ((!isOmniWorkflowGateExempt() && !isHubSpotStepComplete(hubSpotGateOrderId())) || omniHeadingDraft().documentType !== 'quote') return;
    const quoteNumber = hubSpotGateOrderId();
    if (!await confirmConvertToSalesOrder(button || document.getElementById(CONVERT_ORDER_BUTTON_ID), event)) return;
    if (quoteNumber !== hubSpotGateOrderId() || (!isOmniWorkflowGateExempt() && !isHubSpotStepComplete(quoteNumber)) || omniHeadingDraft().documentType !== 'quote') return;
    const nativeAction = nativeConvertToSalesOrderControl();
    if (nativeAction && !nativeAction.disabled) {
      rememberConvertedSalesOrderSave(currentQuotePdfOrderId(), quoteNumber);
      nativeAction.click();
      return;
    }
    const goToAdmin = Array.from(document.querySelectorAll('a, button, input[type="button"], input[type="submit"]'))
      .find(element => normalizeLabel(element.value || element.textContent || '') === 'go to admin' && !element.disabled);
    const orderId = currentQuotePdfOrderId();
    if (!goToAdmin || !orderId) {
      window.alert('The native Go to Admin action could not be found. Convert the quote from Omni\'s Actions menu.');
      return;
    }
    try {
      sessionStorage.setItem(CONVERT_ORDER_INTENT_KEY, JSON.stringify({ orderId, quoteNumber: hubSpotGateOrderId(), at: Date.now() }));
      goToAdmin.click();
    } catch (error) {
      try { sessionStorage.removeItem(CONVERT_ORDER_INTENT_KEY); } catch {}
      window.alert('Could not open the conversion action. Use Go to Admin and Convert to Sales Order in Omni\'s Actions menu.');
    }
  }

  function continueConvertToSalesOrderFromAdmin() {
    let intent;
    try { intent = JSON.parse(sessionStorage.getItem(CONVERT_ORDER_INTENT_KEY) || 'null'); } catch { return; }
    if (!intent) return;
    sessionStorage.removeItem(CONVERT_ORDER_INTENT_KEY);
    if (!intent.at || Date.now() - intent.at > 120000 || intent.at > Date.now()
      || intent.orderId !== currentQuotePdfOrderId() || intent.quoteNumber !== hubSpotGateOrderId()) return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      const action = nativeConvertToSalesOrderControl();
      attempts += 1;
      if (!action && attempts === 1) {
        const actionsMenu = Array.from(document.querySelectorAll('a, button, input[type="button"], input[type="submit"]'))
          .find(element => normalizeLabel(element.value || element.textContent || '') === 'actions');
        actionsMenu?.click();
      }
      if (action && !action.disabled) {
        window.clearInterval(timer);
        rememberConvertedSalesOrderSave(intent.orderId, intent.quoteNumber);
        action.click();
      } else if (attempts >= 40) {
        window.clearInterval(timer);
        window.alert('Omni\'s Convert to Sales Order action was not found. Choose it from the Actions menu.');
      }
    }, 125);
  }

  function nativeCopyAllItemsControl() {
    return Array.from(document.querySelectorAll('a, button, input[type="button"], input[type="submit"]'))
      .find(element => normalizeLabel(element.value || element.textContent || '') === 'copy all items' && !element.disabled);
  }

  function cloneCurrentQuote() {
    if (!isOmniPage() || omniHeadingDraft().documentType !== 'quote') return;
    const orderId = currentQuotePdfOrderId();
    const sourceNumber = hubSpotGateOrderId();
    const button = document.getElementById(CLONE_QUOTE_BUTTON_ID);
    const admin = findButtonByLabel('Go to Admin');
    if (!orderId || !sourceNumber || !admin || admin.disabled) {
      window.alert('Could not open the Cin7 Admin copy action. Save the quote, then use Go to Admin and Actions > Copy All Items.');
      return;
    }
    let existing = null;
    try { existing = JSON.parse(sessionStorage.getItem(CLONE_QUOTE_INTENT_KEY) || 'null'); } catch {}
    if (existing?.at && Date.now() - existing.at < 30000) {
      window.alert('A clone attempt is already opening. Wait for Cin7 Admin before trying again.');
      return;
    }
    const intent = { orderId, quoteNumber:sourceNumber, customerName:omniHeadingDraft().customerName || '', at:Date.now() };
    sessionStorage.setItem(CLONE_QUOTE_INTENT_KEY, JSON.stringify(intent));
    if (button) {
      button.disabled = true;
      button.setAttribute('aria-busy', 'true');
      button.textContent = 'Opening Admin…';
    }
    try {
      admin.setAttribute('target', '_self');
      admin.setAttribute('formtarget', '_self');
      if (admin.form) admin.form.target = '_self';
      admin.click();
    } catch (error) {
      sessionStorage.removeItem(CLONE_QUOTE_INTENT_KEY);
      if (button) { button.disabled = false; button.removeAttribute('aria-busy'); button.textContent = 'Clone Quote'; }
      window.alert('Could not open Cin7 Admin. Use Go to Admin and Actions > Copy All Items.');
      return;
    }
    window.setTimeout(() => {
      if (location.pathname.includes('/TransactionEntry/')
        && sessionStorage.getItem(CLONE_QUOTE_INTENT_KEY) === JSON.stringify(intent)) {
        sessionStorage.removeItem(CLONE_QUOTE_INTENT_KEY);
        if (button) { button.disabled = false; button.removeAttribute('aria-busy'); button.textContent = 'Clone Quote'; }
        window.alert('Cin7 did not open Admin. No clone was started. Use Go to Admin and Actions > Copy All Items.');
      }
    }, 8000);
  }

  function continueCloneQuoteFromAdmin() {
    let intent;
    try { intent = JSON.parse(sessionStorage.getItem(CLONE_QUOTE_INTENT_KEY) || 'null'); } catch { return; }
    if (!intent) return;
    if (!intent.at || Date.now() - intent.at > 120000 || intent.at > Date.now()) {
      sessionStorage.removeItem(CLONE_QUOTE_INTENT_KEY);
      return;
    }
    if (intent.orderId !== currentQuotePdfOrderId() || intent.quoteNumber !== hubSpotGateOrderId()) {
      sessionStorage.removeItem(CLONE_QUOTE_INTENT_KEY);
      window.alert('Cin7 opened a different order, so cloning was stopped. No copy was started.');
      return;
    }
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts++;
      const action = nativeCopyAllItemsControl();
      if (action) {
        window.clearInterval(timer);
        sessionStorage.removeItem(CLONE_QUOTE_INTENT_KEY);
        clickNativeCloneAction(action, intent);
      }
      else if (attempts === 1) findButtonByLabel('Actions')?.click();
      else if (attempts >= 60) {
        window.clearInterval(timer);
        sessionStorage.removeItem(CLONE_QUOTE_INTENT_KEY);
        window.alert('Cin7 Admin did not show Copy All Items. No clone was started. Open Actions and choose Copy All Items manually.');
      }
    }, 125);
  }

  function clickNativeCloneAction(action, sourceIntent = null) {
    sessionStorage.setItem(CLONE_QUOTE_SAVE_KEY, JSON.stringify({
      orderId: sourceIntent?.orderId || currentQuotePdfOrderId(), quoteNumber: sourceIntent?.quoteNumber || hubSpotGateOrderId(),
      customerName: sourceIntent?.customerName || omniHeadingDraft().customerName || '', at: Date.now()
    }));
    try {
      action.setAttribute('target', '_self');
      action.setAttribute('formtarget', '_self');
      if (action.form) action.form.target = '_self';
      action.click();
      continueSaveClonedQuote();
    } catch (error) {
      sessionStorage.removeItem(CLONE_QUOTE_SAVE_KEY);
      throw error;
    }
  }

  function continueSaveClonedQuote() {
    if (!isOmniPage() || window.parent !== window) return;
    let intent;
    try { intent = JSON.parse(sessionStorage.getItem(CLONE_QUOTE_SAVE_KEY) || 'null'); } catch { return; }
    if (!intent) return;
    if (!intent.at || Date.now() - intent.at > 120000 || intent.at > Date.now()) {
      sessionStorage.removeItem(CLONE_QUOTE_SAVE_KEY);
      return;
    }
    let attempts = 0;
    const timer = window.setInterval(() => {
      if (sessionStorage.getItem(CLONE_QUOTE_SAVE_KEY) !== JSON.stringify(intent)) { window.clearInterval(timer); return; }
      attempts++;
      const draft = omniHeadingDraft();
      const newQuoteHeading = Array.from(document.querySelectorAll('h1, h2, h3, [role="heading"]'))
        .some(node => /^new\s+quote\b/i.test(clean(node.textContent || '')));
      const differentQuote = draft.orderId && draft.orderId !== intent.quoteNumber
        && currentQuotePdfOrderId() && currentQuotePdfOrderId() !== intent.orderId;
      const customerName = draft.customerName || readValueNearLabel('Selected Customer');
      const sameCustomer = !intent.customerName || clean(customerName).toLowerCase() === clean(intent.customerName).toLowerCase();
      const save = visibleOmniControl('Save') || visibleOmniControl('Save As Draft');
      if (draft.documentType === 'quote' && (newQuoteHeading || differentQuote) && sameCustomer && save && !save.disabled) {
        window.clearInterval(timer);
        sessionStorage.removeItem(CLONE_QUOTE_SAVE_KEY);
        save.click();
      } else if (attempts >= 120) {
        window.clearInterval(timer);
        sessionStorage.removeItem(CLONE_QUOTE_SAVE_KEY);
        window.alert('The cloned quote could not be confirmed for automatic saving. Save the new quote manually.');
      }
    }, 250);
  }

  function currentQuotePdfOrderId() {
    const params = new URL(location.href).searchParams;
    for (const wanted of ['OrderId', 'idOrder', 'ID']) {
      const entry = Array.from(params.entries()).find(([key]) => key.toLowerCase() === wanted.toLowerCase());
      if (entry && /^\d+$/.test(entry[1])) return entry[1];
    }
    const hiddenOrderId = Array.from(document.querySelectorAll('input[type="hidden"]'))
      .find((input) => /(?:^|[_$-])(?:orderid|idorder)(?:$|[_$-])/i.test(input.name || input.id || '') && /^\d+$/.test(input.value || ''));
    if (hiddenOrderId) return hiddenOrderId.value;
    const htmlMatch = (document.documentElement?.innerHTML || '').match(/(?:OrderId|idOrder)\D{0,40}(\d{4,})/i);
    return htmlMatch?.[1] || '';
  }

  function currentCustomerAppsLink() {
    const entry = Array.from(new URL(location.href).searchParams.entries())
      .find(([key]) => key.toLowerCase() === 'idcustomerappslink');
    return entry && /^\d+$/.test(entry[1]) ? entry[1] : '1328007';
  }

  function quotePdfSidCandidates() {
    const candidates = [];
    const add = (value) => {
      const match = clean(value).match(/^\d{6,}$/);
      if (match) candidates.push(match[0]);
    };
    const addFromUrl = (value) => {
      try {
        const url = new URL(value, location.href);
        ['SID', 'TransactionID', 'SaleID', 'OrderID', 'idOrder'].forEach((name) => {
          const entry = Array.from(url.searchParams.entries()).find(([key]) => key.toLowerCase() === name.toLowerCase());
          if (entry) add(entry[1]);
        });
      } catch (error) {}
    };
    addFromUrl(location.href);
    Array.from(document.querySelectorAll('a, button, input')).forEach((element) => {
      const source = [
        element.getAttribute('href'),
        element.getAttribute('onclick'),
        element.getAttribute('formaction')
      ].filter(Boolean).join(' ');
      addFromUrl(source);
      if (/go to admin|quote/i.test(clean(element.textContent || element.value || ''))) {
        try {
          const linkedUrl = new URL(element.getAttribute('href') || element.getAttribute('formaction') || '', location.href);
          const linkedId = Array.from(linkedUrl.searchParams.entries()).find(([key]) => key.toLowerCase() === 'id')?.[1];
          add(linkedId);
        } catch (error) {}
      }
      Array.from(source.matchAll(/(?:SID|TransactionID|SaleID|OrderID|idOrder)\D{0,30}(\d{6,})/gi)).forEach((match) => add(match[1]));
    });
    Array.from(document.querySelectorAll('input[type="hidden"]'))
      .filter((input) => /(?:sid|transactionid|saleid|orderid|idorder)/i.test(`${input.name || ''} ${input.id || ''}`))
      .forEach((input) => add(input.value));
    Array.from(document.querySelectorAll('input[type="hidden"]'))
      .filter((input) => /^(?:id|.*[_$-]id)$/i.test(input.name || input.id || ''))
      .forEach((input) => add(input.value));
    const html = document.documentElement?.innerHTML || '';
    Array.from(html.matchAll(/(?:SID|TransactionID|SaleID|OrderID|idOrder)\D{0,50}(\d{6,})/gi)).forEach((match) => add(match[1]));
    return Array.from(new Set(candidates));
  }

  function requestQuotePdf(orderId, sid) {
    const url = new URL('https://go.cin7.com/Cloud/Docs/PDF/');
    url.searchParams.set('T', 'Quote');
    url.searchParams.set('idWebSite', '27265');
    url.searchParams.set('UN', 'vi');
    // Cin7 uses ID=363 for the Quote PDF document route. The quote itself is
    // identified by SID; the OrderId from the edit-page URL is not this ID.
    url.searchParams.set('ID', '363');
    if (sid) url.searchParams.set('SID', sid);
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: 'GET',
        url: url.href,
        responseType: 'arraybuffer',
        timeout: QUOTE_PDF_TIMEOUT_MS,
        onload: (response) => {
          const bytes = new Uint8Array(response.response || new ArrayBuffer(0));
          const isPdf = bytes.length > 4 && String.fromCharCode(...bytes.slice(0, 4)) === '%PDF';
          const preview = new TextDecoder('latin1').decode(bytes.slice(0, Math.min(bytes.length, 12000)));
          const isCin7ErrorPdf = /invalid\s+url/i.test(preview);
          if (response.status >= 200 && response.status < 300 && isPdf && !isCin7ErrorPdf && bytes.length > 3000) resolve(response.response);
          else reject(new Error(`Cin7 returned HTTP ${response.status}.`));
        },
        onerror: () => reject(new Error('Could not connect to the Cin7 quote PDF.')),
        ontimeout: () => reject(new Error('The Cin7 quote PDF timed out.'))
      });
    });
  }

  function saveQuotePdfBuffer(buffer, quoteNumber, template = 'quote') {
    const blobUrl = URL.createObjectURL(new Blob([buffer], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = template === 'receipt' || template === 'invoice' ? `${quoteNumber}-receipt.pdf` : `${quoteNumber}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(blobUrl), 30000);
  }

  function quotePdfTemplateLabel(template) {
    if (template === 'receipt' || template === 'invoice') return 'Dynamic Receipt';
    return template === 'custom' ? 'Custom Quote' : 'Quote';
  }

  function quotePdfTemplateMatches(element, template = 'quote') {
    const labels = [
      element.textContent,
      element.value,
      element.getAttribute?.('aria-label'),
      element.getAttribute?.('title'),
      element.getAttribute?.('data-original-title')
    ].map(normalizeLabel).filter(Boolean);
    if (template === 'quote') return labels.some(label => ['quote', 'standard quote'].includes(label));
    if (template === 'receipt' || template === 'invoice') {
      const rawHref = element.getAttribute?.('href') || element.getAttribute?.('formaction') || '';
      if (rawHref && !/^(?:javascript:|#)/i.test(rawHref)) {
        try {
          const url = new URL(rawHref.replace(/&amp;/gi, '&'), location.href);
          if (url.protocol !== 'https:' || url.hostname !== 'go.cin7.com') return false;
          if (/\/Cloud\/Docs\/PDF\/?$/i.test(url.pathname)) {
            const nativeTemplate = normalizeLabel(url.searchParams.get('T') || '');
            return nativeTemplate === 'receipt' || nativeTemplate === 'order 5';
          }
        } catch { return false; }
      }
      return labels.some(label => (label.includes('dynamic receipt') || label === 'receipt') && !label.includes('dynamic invoice'));
    }
    return labels.includes(normalizeLabel(quotePdfTemplateLabel(template)));
  }

  function findQuotePdfAdminControl(template = 'quote') {
    const roots = [document];
    for (let index = 0; index < roots.length; index += 1) {
      const root = roots[index];
      for (const element of root.querySelectorAll('*')) {
        if (element.shadowRoot) roots.push(element.shadowRoot);
      }
      for (const frame of root.querySelectorAll('iframe, frame')) {
        try { if (frame.contentDocument) roots.push(frame.contentDocument); } catch (error) {}
      }
    }
    const controls = roots.flatMap(root => Array.from(root.querySelectorAll(
      'a, button, input[type="button"], input[type="submit"], [role="button"], option'
    ))).filter(element => quotePdfTemplateMatches(element, template));

    // Background worker tabs can report zero layout dimensions even though the
    // Admin link is present and usable. Prefer a visible control, then fall back
    // to the exact semantic match. Receipt matching remains deliberately exact
    // so Dynamic Invoice can never be selected here.
    return controls.find(isVisible) || controls.find(element => {
      if (element.disabled || element.getAttribute('aria-disabled') === 'true') return false;
      return element.tagName === 'A'
        ? Boolean(element.getAttribute('href') || element.getAttribute('onclick') || element.onclick)
        : true;
    }) || null;
  }

  function findNativeReceiptDownloadControl() {
    const documents = [document];
    for (const frame of document.querySelectorAll('iframe, frame')) {
      try { if (frame.contentDocument) documents.push(frame.contentDocument); } catch (error) {}
    }
    const controls = documents.flatMap(root => Array.from(root.querySelectorAll(
      'a, button, input[type="button"], input[type="submit"], [role="button"]'
    ))).filter(element => {
      const label = normalizeLabel(element.value || element.textContent || element.getAttribute('aria-label') || element.getAttribute('title') || '');
      return ['download', 'download pdf', 'download receipt'].includes(label) && !element.disabled && element.getAttribute('aria-disabled') !== 'true';
    });
    return controls.find(isVisible) || controls[0] || null;
  }

  function activateNativeReceiptControl(control) {
    if (control.tagName === 'OPTION') {
      const select = control.closest('select');
      if (!select) return false;
      select.value = control.value;
      select.dispatchEvent(new Event('input', { bubbles:true }));
      select.dispatchEvent(new Event('change', { bubbles:true }));
      return true;
    }
    control.setAttribute('target', '_top');
    control.setAttribute('formtarget', '_top');
    const form = control.form || control.closest?.('form');
    if (form) form.target = '_top';
    control.click();
    return true;
  }

  function prepareQuotePdfControlSameTab(control) {
    control.setAttribute('target', '_self');
    control.setAttribute('formtarget', '_self');
    const form = control.form || control.closest?.('form');
    if (form) {
      form.target = '_self';
      form.setAttribute('target', '_self');
    }
  }

  function showQuotePdfTemplateMenu(button) {
    const menuId = 'lc-quote-pdf-template-menu';
    if (document.getElementById(menuId)) return;
    const menu = document.createElement('div');
    menu.id = menuId;
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', 'Quote template');
    menu.style.cssText = 'position:fixed;z-index:2147483647;width:160px;box-sizing:border-box;padding:4px;background:#fff;border:1px solid #a6bddb;border-radius:6px;box-shadow:0 6px 18px rgba(0,0,0,.18);';
    const close = () => {
      menu.remove();
      button.setAttribute('aria-expanded', 'false');
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', keydown, true);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
    const outside = event => {
      if (!menu.contains(event.target) && !button.contains(event.target)) close();
    };
    const keydown = event => {
      if (event.key === 'Escape') { close(); button.focus(); }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const options = Array.from(menu.children);
        const index = options.indexOf(document.activeElement);
        options[(index + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length].focus();
      }
    };
    ['quote', 'custom'].forEach(template => {
      const option = document.createElement('button');
      option.type = 'button';
      option.setAttribute('role', 'menuitem');
      option.textContent = quotePdfTemplateLabel(template);
      option.style.cssText = 'display:block;width:100%;height:34px;border:0;border-radius:3px;background:#fff;color:#123b76;text-align:left;padding:0 10px;font:600 13px Arial;cursor:pointer;';
      option.addEventListener('focus', () => { option.style.background = '#edf3fa'; });
      option.addEventListener('blur', () => { option.style.background = '#fff'; });
      option.addEventListener('mouseenter', () => { option.style.background = '#edf3fa'; });
      option.addEventListener('mouseleave', () => { option.style.background = '#fff'; });
      option.addEventListener('click', () => {
        close();
        void downloadCurrentQuotePdf(button, template);
      });
      menu.appendChild(option);
    });
    document.body.appendChild(menu);
    const rect = button.getBoundingClientRect();
    menu.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - 168))}px`;
    const height = menu.offsetHeight;
    menu.style.top = `${Math.max(8, rect.bottom + height + 4 <= window.innerHeight ? rect.bottom + 4 : rect.top - height - 4)}px`;
    button.setAttribute('aria-expanded', 'true');
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', keydown, true);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    menu.firstElementChild.focus({ preventScroll: true });
  }

  function requestAdminQuoteHref(orderId, template = 'quote') {
    const adminUrl = new URL('https://go.cin7.com/Cloud/ShoppingCartAdmin/Orders/OrderDetail.aspx');
    adminUrl.searchParams.set('idCustomerAppsLink', currentCustomerAppsLink());
    adminUrl.searchParams.set('idOrder', orderId);
    adminUrl.searchParams.set('idWebSite', '27265');
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: 'GET',
        url: adminUrl.href,
        timeout: 15000,
        onload: (response) => {
          if (response.status < 200 || response.status >= 300) {
            reject(new Error(`Cin7 Admin returned HTTP ${response.status}.`));
            return;
          }
          const parsed = new DOMParser().parseFromString(response.responseText || '', 'text/html');
          const links = Array.from(parsed.querySelectorAll('a[href]'));
          const quoteLink = links.find(link => {
            return quotePdfTemplateMatches(link, template)
              && /\/Cloud\/Docs\/PDF/i.test(link.getAttribute('href') || '');
          }) || (template === 'quote' && links.find((link) => {
            const href = link.getAttribute('href') || '';
            return normalizeLabel(link.textContent || '') !== 'custom quote'
              && /\/Cloud\/Docs\/PDF/i.test(href) && /(?:\?|&)T=Quote(?:&|$)/i.test(href.replace(/&amp;/gi, '&'));
          }));
          if (!quoteLink) {
            reject(new Error(`Cin7 Admin did not include its signed ${quotePdfTemplateLabel(template)} link.`));
            return;
          }
          resolve(new URL((quoteLink.getAttribute('href') || '').replace(/&amp;/gi, '&'), adminUrl).href);
        },
        onerror: () => reject(new Error('Could not connect to Cin7 Admin.')),
        ontimeout: () => reject(new Error('Cin7 Admin timed out.'))
      });
    });
  }

  function requestCurrentAdminReceiptHref() {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: 'GET',
        url: location.href,
        timeout: 15000,
        onload: response => {
          if (response.status < 200 || response.status >= 300) {
            reject(new Error(`Cin7 Admin returned HTTP ${response.status}.`));
            return;
          }
          const parsed = new DOMParser().parseFromString(response.responseText || '', 'text/html');
          const control = Array.from(parsed.querySelectorAll('a[href]'))
            .find(element => quotePdfTemplateMatches(element, 'receipt'));
          const href = control?.getAttribute('href') || '';
          if (!href) {
            reject(new Error("Cin7 Admin did not include its Dynamic Receipt action."));
            return;
          }
          resolve(new URL(href.replace(/&amp;/gi, '&'), location.href).href);
        },
        onerror: () => reject(new Error('Could not connect to the converted Cin7 Admin order.')),
        ontimeout: () => reject(new Error('The converted Cin7 Admin order timed out.'))
      });
    });
  }

  function fetchSignedQuotePdf(url) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method: 'GET',
        url,
        responseType: 'arraybuffer',
        timeout: 15000,
        onload: (response) => {
          const bytes = new Uint8Array(response.response || new ArrayBuffer(0));
          const isPdf = bytes.length > 3000 && String.fromCharCode(...bytes.slice(0, 4)) === '%PDF';
          if (response.status >= 200 && response.status < 300 && isPdf) resolve(response.response);
          else reject(new Error('Cin7 did not return a valid quote PDF.'));
        },
        onerror: () => reject(new Error('Could not connect to Cin7\'s quote PDF.')),
        ontimeout: () => reject(new Error('Cin7\'s quote PDF timed out.'))
      });
    });
  }
  function prepareQuotePdfLink(orderId, template = 'quote') {
    if (!orderId) return Promise.reject(new Error('Quote order ID is missing.'));
    const key = `${orderId}:${template}`;
    const cached = quotePdfLinkCache.get(key);
    if (cached && Date.now() - cached.at < 60000) return cached.promise;
    const entry = { at: Date.now(), promise: null };
    entry.promise = requestAdminQuoteHref(orderId, template).catch(error => {
      if (quotePdfLinkCache.get(key) === entry) quotePdfLinkCache.delete(key);
      throw error;
    });
    quotePdfLinkCache.set(key, entry);
    return entry.promise;
  }

  async function downloadCurrentQuotePdf(button, template = 'quote') {
    const downloadLabel = template === 'receipt' || template === 'invoice' ? 'Download Receipt' : 'Download Quote';
    const heading = omniHeadingDraft();
    if (heading.documentType !== 'sales-order' && !isQuotePdfUnlocked(hubSpotGateOrderId())) {
      applyHubSpotApprovalGate();
      window.alert('Confirm the HubSpot Deal step before downloading this quote.');
      return;
    }
    const quoteNumber = heading.orderId || extractOrderId(document.body?.innerText || '');
    if (!quoteNumber) {
      window.alert('The NZSO number could not be found on this page.');
      return;
    }
    if (template === 'receipt' || template === 'invoice') {
      await downloadReceiptOnOrder(button, quoteNumber);
      return;
    }
    if (typeof GM_openInTab !== 'function') {
      window.alert('Update Living Culture All-in-One to enable background downloads.');
      return;
    }
    const nativeReceipt = template === 'receipt' || template === 'invoice';
    // Keep Cin7's native ID conversion, but never select the worker tab.
    const requestId = crypto.randomUUID();
    const workerUrl = new URL(location.href);
    workerUrl.searchParams.set('lcQuotePdfWorker', '1');
    workerUrl.searchParams.set('lcQuotePdfRequest', requestId);
    const handoffKey = `${QUOTE_PDF_HANDOFF_KEY}:${requestId}`;
    const resultKey = `${handoffKey}:result`;
    const handoff = { requestId, quoteNumber, template, receiptOpened:false, startedAt: Date.now() };
    localStorage.setItem(handoffKey, JSON.stringify(handoff));
    if (template === 'receipt' || template === 'invoice') localStorage.setItem(QUOTE_PDF_HANDOFF_KEY, JSON.stringify(handoff));
    let worker = null;
    button.disabled = true;
    button.textContent = 'Downloading…';
    let finished = false;
    let timeout = 0;
    let closedCheck = 0;
    const cleanup = () => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timeout);
      window.clearInterval(closedCheck);
      window.removeEventListener('storage', complete);
      localStorage.removeItem(handoffKey);
      localStorage.removeItem(resultKey);
      try {
        const shared = JSON.parse(localStorage.getItem(QUOTE_PDF_HANDOFF_KEY) || 'null');
        if (shared?.requestId === requestId) localStorage.removeItem(QUOTE_PDF_HANDOFF_KEY);
      } catch (error) {}
      try { worker?.close(); } catch (error) {}
      button.disabled = false;
      button.textContent = downloadLabel;
    };
    const complete = event => {
      if (event.key !== resultKey || !event.newValue || event.storageArea !== localStorage) return;
      let result;
      try { result = JSON.parse(event.newValue); } catch (error) { return; }
      cleanup();
      if (result.error) window.alert(result.error);
    };
    window.addEventListener('storage', complete);
    try {
      worker = GM_openInTab(workerUrl.href, { active:false, insert:true, setParent:true });
      if (!worker) throw new Error('Could not open the background download tab.');
    } catch (error) {
      cleanup();
      window.alert(error.message || 'Could not open the background download tab.');
      return;
    }
    closedCheck = window.setInterval(() => {
      if (!worker.closed) return;
      window.setTimeout(() => {
        if (finished) return;
        cleanup();
      }, 500);
    }, 500);
    timeout = window.setTimeout(() => {
      if (finished) return;
      try { worker.close(); } catch (error) {}
      cleanup();
      window.alert(template === 'receipt' || template === 'invoice'
        ? 'Cin7 took too long to prepare the Dynamic Receipt PDF.'
        : 'Cin7 took too long to prepare the PDF.');
    }, quotePdfTimeout(template) + 5000);
  }

  function continueNativeReceiptWorker() {
    const sessionKey = 'lc-native-receipt-worker';
    const token = new URL(location.href).searchParams.get('lcNativeReceipt');
    let state;
    try { state = JSON.parse(sessionStorage.getItem(sessionKey) || 'null'); } catch {}
    if (token && /^[a-f0-9-]{36}$/i.test(token) && state?.id!==token) {
      state={id:token,stage:'edit'};sessionStorage.setItem(sessionKey,JSON.stringify(state));
    }
    if (!state?.id || !/^[a-f0-9-]{36}$/i.test(state.id)) return false;
    if (window.parent !== window) return true;
    let handoff;
    try { handoff = JSON.parse(localStorage.getItem(`lc-native-receipt:${state.id}`) || 'null'); } catch {}
    if (!handoff || Date.now()-handoff.startedAt > 180000) {
      sessionStorage.removeItem(sessionKey); return true;
    }
    const channel = new BroadcastChannel(`lc-native-receipt:${state.id}`);
    let busy = false, timer;
    const cleanLabel = value => String(value || '').replace(/\s+/g,' ').trim().toLowerCase();
    const finish = (error,buffer) => {
      busy = true; clearInterval(timer); sessionStorage.removeItem(sessionKey);
      channel.postMessage(buffer ? {buffer} : {error});
    };
    const stage = value => { state.stage=value; sessionStorage.setItem(sessionKey,JSON.stringify(state)); };
    const controls = () => {
      const roots=[document],seen=new Set(),result=[];
      for(let i=0;i<roots.length && i<30;i++) {
        const root=roots[i]; if(seen.has(root))continue; seen.add(root);
        result.push(...root.querySelectorAll('a,button,input[type="button"],input[type="submit"],[role="button"]'));
        for(const frame of root.querySelectorAll('iframe,frame')) {try{if(frame.contentDocument)roots.push(frame.contentDocument);}catch{}}
        for(const element of root.querySelectorAll('*'))if(element.shadowRoot)roots.push(element.shadowRoot);
      }
      return result.filter(element=>!element.disabled && element.getAttribute('aria-disabled')!=='true');
    };
    const tick = () => {
      if(busy)return;
      if(!localStorage.getItem(`lc-native-receipt:${state.id}`)) {busy=true;clearInterval(timer);return;}
      const heading=[...document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"]')].map(element=>element.textContent).join(' ')
        || document.title || document.body?.innerText || '';
      const order=heading.match(/\bNZSO-?\d+[A-Z]?\b(?![-A-Z0-9])/i)?.[0]?.replace(/^NZSO(?!-)/i,'NZSO-').toUpperCase();
      if(order && order!==handoff.quoteNumber) {finish('The receipt helper opened a different order. Download cancelled.');return;}
      if(Date.now()-handoff.startedAt>175000) {finish('Cin7 did not prepare the receipt in time. Please try again.');return;}
      if(state.stage==='edit') {
        if(!order || !/edit\s+sales order/i.test(heading))return;
        const admin=controls().find(element=>[element.value,element.textContent,element.getAttribute('aria-label'),element.title].some(label=>cleanLabel(label)==='go to admin'));
        if(!admin)return;
        stage('admin');
        // The pilot's native click handles server postbacks and attached JS handlers.
        admin.setAttribute('target','_self');admin.setAttribute('formtarget','_self');
        const form=admin.form || admin.closest('form');if(form)form.target='_self';
        admin.click();return;
      }
      if(state.stage!=='admin')return;
      let url;
      for(const element of controls()) {
        const raw=element.getAttribute('href') || element.getAttribute('formaction') || '';
        if(!raw || /^(?:javascript:|#)/i.test(raw))continue;
        try {
          const candidate=new URL(raw.replace(/&amp;/gi,'&'),location.href);
          if(candidate.origin===location.origin && /^\/Cloud\/Docs\/PDF\/?$/i.test(candidate.pathname)
            && ['receipt','order 5'].includes(cleanLabel(candidate.searchParams.get('T')))) {url=candidate.href;break;}
        }catch{}
      }
      if(!url)return;
      busy=true;
      GM_xmlhttpRequest({method:'GET',url,responseType:'arraybuffer',timeout:120000,
        onload:response=>{
          if(!localStorage.getItem(`lc-native-receipt:${state.id}`))return;
          const bytes=new Uint8Array(response.response || new ArrayBuffer(0));
          if(response.status>=200 && response.status<300 && bytes.length>=32 && String.fromCharCode(...bytes.slice(0,5))==='%PDF-') {
            finish('',response.response);return;
          }
          finish(response.status<200 || response.status>=300 ? `Cin7 returned HTTP ${response.status} for the receipt.` : 'Cin7 did not return a receipt PDF. Please try again.');
        },
        onerror:()=>finish('Could not retrieve the receipt PDF.'),
        ontimeout:()=>finish('Cin7 timed out while generating the receipt PDF.')
      });
    };
    const start=()=>{timer=setInterval(tick,500);tick();};
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
    return true;
  }

  async function downloadReceiptOnOrder(button, quoteNumber) {
    if (button.disabled) return;
    button.disabled = true; button.textContent = 'Downloading…';
    const id=crypto.randomUUID(),key=`lc-native-receipt:${id}`;
    let worker,channel,timer;
    try {
      if(typeof GM_openInTab!=='function' || typeof BroadcastChannel!=='function')throw new Error('Update All-in-One and refresh Omni to enable receipt downloads.');
      const url=new URL(location.href);url.searchParams.set('lcNativeReceipt',id);
      localStorage.setItem(key,JSON.stringify({quoteNumber,startedAt:Date.now()}));
      channel=new BroadcastChannel(key);
      const buffer=await new Promise((resolve,reject)=>{
        channel.onmessage=event=>{
          if(event.data?.error){reject(new Error(event.data.error));return;}
          const bytes=new Uint8Array(event.data?.buffer || new ArrayBuffer(0));
          if(bytes.length<32 || String.fromCharCode(...bytes.slice(0,5))!=='%PDF-'){reject(new Error('Cin7 did not return a receipt PDF.'));return;}
          resolve(event.data.buffer);
        };
        timer=setTimeout(()=>reject(new Error('Cin7 did not prepare the receipt in time. Please try again.')),180000);
        worker=GM_openInTab(url.href,{active:false,insert:true,setParent:true});
        if(!worker)reject(new Error('The receipt helper could not start. Check Tampermonkey permissions.'));
      });
      saveQuotePdfBuffer(buffer,quoteNumber,'receipt');
    } catch (error) {
      window.alert(error.message || 'Could not download the receipt.');
    } finally {
      clearTimeout(timer);channel?.close();localStorage.removeItem(key);
      try{worker?.close();}catch{}
      button.disabled = false; button.textContent = 'Download Receipt';
    }
  }

  function quotePdfTimeout(template = 'quote') {
    return template === 'receipt' || template === 'invoice'
      ? QUOTE_PDF_RECEIPT_TIMEOUT_MS
      : QUOTE_PDF_TIMEOUT_MS;
  }

  function quotePdfWorkerHandoff() {
    const sessionKey = `${QUOTE_PDF_HANDOFF_KEY}:worker`;
    const urlId = new URL(location.href).searchParams.get('lcQuotePdfRequest');
    if (urlId && /^[a-zA-Z0-9-]{16,80}$/.test(urlId)) sessionStorage.setItem(sessionKey, urlId);
    const requestId = sessionStorage.getItem(sessionKey);
    try {
      return JSON.parse(localStorage.getItem(requestId ? `${QUOTE_PDF_HANDOFF_KEY}:${requestId}` : QUOTE_PDF_HANDOFF_KEY) || 'null');
    } catch (error) { return null; }
  }

  function completeQuotePdfWorker(handoff, error = '') {
    sessionStorage.removeItem(`${QUOTE_PDF_HANDOFF_KEY}:receipt-opened`);
    if (handoff.requestId) {
      const key = `${QUOTE_PDF_HANDOFF_KEY}:${handoff.requestId}`;
      localStorage.setItem(`${key}:result`, JSON.stringify({error}));
      localStorage.removeItem(key);
      try {
        const shared = JSON.parse(localStorage.getItem(QUOTE_PDF_HANDOFF_KEY) || 'null');
        if (shared?.requestId === handoff.requestId) localStorage.removeItem(QUOTE_PDF_HANDOFF_KEY);
      } catch (parseError) {}
      sessionStorage.removeItem(`${QUOTE_PDF_HANDOFF_KEY}:worker`);
      if (window.opener) window.close();
    } else {
      if (error) window.alert(error);
      window.opener?.postMessage('lc-quote-pdf-finished', location.origin);
      if (window.opener) window.close();
    }
  }

  function continueQuotePdfFromEditWorker() {
    if (window.parent !== window || new URL(location.href).searchParams.get('lcQuotePdfWorker') !== '1') return false;
    const handoff = quotePdfWorkerHandoff();
    if (!handoff?.quoteNumber || Date.now() - Number(handoff.startedAt || 0) > quotePdfTimeout(handoff?.template)) {
      if (handoff?.requestId) completeQuotePdfWorker(handoff, 'The document download request expired. Please try again.');
      window.close();
      return true;
    }
    let attempts = 0;
    let clicked = false;
    const timer = window.setInterval(() => {
      attempts += 1;
      const current = omniHeadingDraft();
      if (current.orderId && current.orderId !== handoff.quoteNumber) {
        window.clearInterval(timer);
        completeQuotePdfWorker(handoff, 'The background tab opened a different quote. Download cancelled.');
        return;
      }
      const goToAdmin = Array.from(document.querySelectorAll('a, button, input[type="button"], input[type="submit"]'))
        .filter(isVisible)
        .find(element => normalizeLabel(element.value || element.textContent || '') === 'go to admin' && !element.disabled);
      if (!clicked && goToAdmin) {
        clicked = true;
        goToAdmin.setAttribute('target', '_self');
        goToAdmin.setAttribute('formtarget', '_self');
        if (goToAdmin.form) goToAdmin.form.target = '_self';
        goToAdmin.click();
        return;
      }
      if (attempts < 80) return;
      window.clearInterval(timer);
      if (!handoff.requestId) localStorage.removeItem(QUOTE_PDF_HANDOFF_KEY);
      completeQuotePdfWorker(handoff, clicked
        ? 'Cin7 did not open its Admin page from the quote.'
        : 'Cin7\'s Go to Admin button could not be found on this quote.');
    }, 250);
    return true;
  }

  function continueQuotePdfFromEditFrame() {
    return window.parent !== window && new URL(location.href).searchParams.get('lcQuotePdfBackground') === '1';
  }

  function downloadSignedQuotePdf(url, quoteNumber, template = 'quote', finished = () => {}) {
    const canRetry = template === 'receipt' || template === 'invoice';
    const deadline = Date.now() + quotePdfTimeout(template);
    let completed = false;
    const finish = error => {
      if (completed) return;
      completed = true;
      finished(error);
    };
    const retryOrFinish = error => {
      const remaining = deadline - Date.now();
      if (canRetry && remaining > QUOTE_PDF_RETRY_MS) {
        window.setTimeout(requestPdf, QUOTE_PDF_RETRY_MS);
        return;
      }
      finish(canRetry ? 'Cin7 took too long to prepare the Dynamic Receipt PDF.' : error);
    };
    const requestPdf = () => {
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        finish(canRetry ? 'Cin7 took too long to prepare the Dynamic Receipt PDF.' : 'Cin7\'s PDF timed out.');
        return;
      }
      GM_xmlhttpRequest({
        method: 'GET',
        url,
        responseType: 'arraybuffer',
        timeout: Math.max(1000, Math.min(30000, remaining)),
        onload(response) {
          const bytes = new Uint8Array(response.response || new ArrayBuffer(0));
          const isPdf = canRetry
            ? bytes.length >= 32 && String.fromCharCode(...bytes.slice(0, 5)) === '%PDF-'
            : bytes.length > 3000 && String.fromCharCode(...bytes.slice(0, 4)) === '%PDF';
          if (response.status >= 200 && response.status < 300 && isPdf) {
            saveQuotePdfBuffer(response.response, quoteNumber, template);
            finish();
            return;
          }
          const stillPreparing = response.status === 202 || response.status === 429
            || (response.status >= 500 && response.status <= 504)
            || (response.status >= 200 && response.status < 300 && !isPdf);
          if (canRetry && stillPreparing) retryOrFinish('Cin7 did not return a valid PDF.');
          else finish('Cin7 did not return a valid PDF.');
        },
        onerror: () => retryOrFinish('Could not connect to Cin7\'s PDF.'),
        ontimeout: () => retryOrFinish('Cin7\'s PDF timed out.')
      });
    };
    requestPdf();
  }

  function continueQuotePdfFromAdmin() {
    const handoff = quotePdfWorkerHandoff();
    const startedAt = Number(handoff?.startedAt || 0);
    const timeoutMs = quotePdfTimeout(handoff?.template);
    if (!handoff?.quoteNumber || !startedAt || Date.now() - startedAt > timeoutMs) return;
    const complete = error => completeQuotePdfWorker(handoff, error);
    let finished = false;
    let clickedControl = null;
    let pollTimer = 0;
    let expiryTimer = 0;
    let observer = null;

    const cleanup = () => {
      if (pollTimer) window.clearInterval(pollTimer);
      if (expiryTimer) window.clearTimeout(expiryTimer);
      observer?.disconnect();
    };

    const fail = () => {
      if (finished) return;
      finished = true;
      cleanup();
      if (!handoff.requestId) localStorage.removeItem(QUOTE_PDF_HANDOFF_KEY);
      complete(clickedControl
        ? `Cin7 did not open the ${quotePdfTemplateLabel(handoff.template)} from the Admin page.`
        : `Cin7's ${quotePdfTemplateLabel(handoff.template)} link could not be found on the Admin page.`);
    };

    const findQuote = () => {
      if (finished) return;

      if (handoff.template === 'receipt' || handoff.template === 'invoice') {
        const receiptOpenedKey = `${QUOTE_PDF_HANDOFF_KEY}:receipt-opened`;
        const receiptOpened = handoff.receiptOpened || sessionStorage.getItem(receiptOpenedKey) === handoff.requestId;
        if (!receiptOpened) {
          if (clickedControl) return;
          clickedControl = document.documentElement;
          requestCurrentAdminReceiptHref().then(href => {
            if (finished) return;
            finished = true;
            cleanup();
            // Fetch the generated PDF directly; Chrome's PDF toolbar is not page DOM.
            downloadSignedQuotePdf(href, handoff.quoteNumber, handoff.template, complete);
          }).catch(error => {
            if (finished) return;
            clickedControl = null;
            const liveControl = findQuotePdfAdminControl('receipt');
            if (liveControl) {
              const rawHref = liveControl.getAttribute('href') || liveControl.getAttribute('formaction') || '';
              if (rawHref && !/^javascript:/i.test(rawHref) && rawHref !== '#') {
                finished = true;
                cleanup();
                downloadSignedQuotePdf(new URL(rawHref, location.href).href, handoff.quoteNumber, handoff.template, complete);
                return;
              }
              const nextHandoff = {...handoff, receiptOpened:true};
              localStorage.setItem(`${QUOTE_PDF_HANDOFF_KEY}:${handoff.requestId}`, JSON.stringify(nextHandoff));
              localStorage.setItem(QUOTE_PDF_HANDOFF_KEY, JSON.stringify(nextHandoff));
              sessionStorage.setItem(receiptOpenedKey, handoff.requestId || 'legacy');
              activateNativeReceiptControl(liveControl);
            }
          });
          return;
        }
        const receiptControl = findNativeReceiptDownloadControl();
        if (!receiptControl || clickedControl === receiptControl) return;
        clickedControl = receiptControl;
        activateNativeReceiptControl(receiptControl);
        window.setTimeout(() => {
          if (finished) return;
          finished = true;
          cleanup();
          complete();
        }, 15000);
        return;
      }

      const quoteControl = findQuotePdfAdminControl(handoff.template);
      if (!quoteControl) return;

      const rawHref = quoteControl.getAttribute('href') || quoteControl.getAttribute('formaction') || '';
      const href = rawHref && !/^javascript:/i.test(rawHref)
        ? new URL(rawHref, location.href).href
        : '';

      if (href && /\/Cloud\/Docs\/PDF/i.test(href)) {
        finished = true;
        cleanup();
        if (!handoff.requestId) localStorage.removeItem(QUOTE_PDF_HANDOFF_KEY);
        downloadSignedQuotePdf(href, handoff.quoteNumber, handoff.template, complete);
        return;
      }
      if (quoteControl !== clickedControl) {
        clickedControl = quoteControl;
        prepareQuotePdfControlSameTab(quoteControl);
        if (href && rawHref !== '#' && !/^javascript:/i.test(rawHref)) {
          window.location.assign(href);
        } else {
          quoteControl.click();
        }
      }
    };

    observer = new MutationObserver(findQuote);
    observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['href', 'formaction'],
    });
    pollTimer = window.setInterval(findQuote, 500);
    expiryTimer = window.setTimeout(fail, Math.max(500, timeoutMs - (Date.now() - startedAt)));
    findQuote();
  }

  function shouldHandleAction(button) {
    const now = Date.now();
    if (lastHandledAction.id === button.id && now - lastHandledAction.at < 900) return false;
    lastHandledAction = { id: button.id, at: now };
    return true;
  }

  function customerPhotosRequest({ method = 'GET', url = CUSTOMER_PHOTOS_API_URL, headers = {}, data = null }) {
    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method,
        url,
        headers,
        data,
        timeout: 60000,
        onload: (response) => {
          const redirectedToLogin = /\/login(?:\?|$)/i.test(response.finalUrl || '');
          let payload = null;
          try { payload = JSON.parse(response.responseText || '{}'); } catch (error) {}
          if (redirectedToLogin || response.status === 401 || response.status === 403) {
            reject(new Error('Please open Workflow and sign in once, then try Upload Photos again.'));
            return;
          }
          if (response.status < 200 || response.status >= 300 || !payload) {
            reject(new Error(payload?.error || `Customer photo upload failed (${response.status || 'network error'}).`));
            return;
          }
          resolve(payload);
        },
        onerror: () => reject(new Error('Could not connect to Workflow customer photos.')),
        ontimeout: () => reject(new Error('Workflow took too long to upload the photos.'))
      });
    });
  }

  function customerPhotosSignedUpload(prepared, file) {
    return new Promise((resolve, reject) => {
      if (!prepared?.signedUrl || !prepared?.anonKey) {
        reject(new Error('Workflow did not return a valid private upload link.'));
        return;
      }
      const form = new FormData();
      form.append('cacheControl', '3600');
      form.append('', file, file.name);
      GM_xmlhttpRequest({
        method: 'PUT',
        url: prepared.signedUrl,
        headers: {
          apikey: prepared.anonKey,
          Authorization: `Bearer ${prepared.anonKey}`,
          'x-upsert': 'false'
        },
        data: form,
        timeout: 120000,
        onload: (response) => {
          if (response.status >= 200 && response.status < 300) {
            resolve(true);
            return;
          }
          let payload = null;
          try { payload = JSON.parse(response.responseText || '{}'); } catch (error) {}
          const detail = payload?.message || payload?.error || response.statusText;
          reject(new Error(detail || `Private file upload failed (${response.status || 'network error'}).`));
        },
        onerror: () => reject(new Error('Could not connect to private customer photo storage.')),
        ontimeout: () => reject(new Error('The private file upload took too long.'))
      });
    });
  }

  const customerAlbumLinkAttempts = new Set();

  async function linkExistingCustomerAlbumToQuote(snapshot = null) {
    if (!isOmniPage() || !isSimpleSaleReady()) return;
    const draft = snapshot || cin7Draft();
    const quoteNumber = clean(draft.orderId);
    const email = clean(draft.email).toLowerCase();
    const customerName = clean(draft.customerName).toLowerCase();
    if (!quoteNumber || !email || !customerName) return;
    const attemptKey = `${quoteNumber.toLowerCase()}|${email}|${customerName}`;
    if (customerAlbumLinkAttempts.has(attemptKey)) return;
    customerAlbumLinkAttempts.add(attemptKey);
    try {
      const lookupUrl = new URL(CUSTOMER_PHOTOS_API_URL);
      lookupUrl.searchParams.set('email', email);
      const lookup = await customerPhotosRequest({ url: lookupUrl.toString() });
      const matches = (Array.isArray(lookup.albums) ? lookup.albums : []).filter((album) =>
        clean(album.customer_email).toLowerCase() === email && clean(album.customer_name).toLowerCase() === customerName
      );
      if (!matches.length) return;
      let album = matches[0];
      if (matches.length > 1) {
        const merged = await customerPhotosRequest({
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          data: JSON.stringify({ action: 'merge', primaryId: album.id, albumIds: matches.map((item) => item.id) })
        });
        album = merged.album;
      }
      const linkedNumbers = Array.from(new Set([...(album.quote_numbers || []), ...(album.job_numbers || []), quoteNumber].map(clean).filter(Boolean)));
      if ([...(album.quote_numbers || []), ...(album.job_numbers || [])].some((number) => clean(number).toLowerCase() === quoteNumber.toLowerCase())) return;
      await customerPhotosRequest({
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        data: JSON.stringify({
          id: album.id,
          customerName: album.customer_name || draft.customerName,
          customerEmail: album.customer_email || draft.email,
          customerPhone: album.customer_phone || draft.phone,
          siteAddress: album.site_address || draft.address,
          title: album.customer_name || draft.customerName,
          notes: album.notes,
          linkedNumbers
        })
      });
      console.info(`[LC Customer Photos] Linked ${quoteNumber} to the existing album for ${draft.customerName}.`);
    } catch (error) {
      customerAlbumLinkAttempts.delete(attemptKey);
      console.warn('[LC Customer Photos] Automatic album linking will retry.', error);
    }
  }

  async function uploadCustomerPhotosFromOmni(button, files) {
    const draft = cin7Draft();
    const selectedFiles = Array.from(files || []);
    if (!draft.orderId || !draft.customerName) {
      window.alert('The quote number and customer name are required before uploading photos.');
      return;
    }
    const invalidFile = selectedFiles.find((file) => {
      const extension = clean(file?.name).split('.').pop()?.toLowerCase() || '';
      return !CUSTOMER_UPLOAD_EXTENSIONS.has(extension) || Number(file?.size || 0) > CUSTOMER_UPLOAD_MAX_BYTES;
    });
    if (invalidFile) {
      window.alert(`${invalidFile.name || 'A selected file'} must be a supported image, PDF or Office document and no larger than 10 MB.`);
      return;
    }
    button.disabled = true;
    button.textContent = 'Preparing…';
    let uploadedCount = 0;
    try {
      const lookupUrl = new URL(CUSTOMER_PHOTOS_API_URL);
      if (draft.email) lookupUrl.searchParams.set('email', draft.email);
      else lookupUrl.searchParams.set('quote', draft.orderId);
      const lookup = await customerPhotosRequest({ url: lookupUrl.toString() });
      const customerKey = clean(draft.customerName).toLowerCase();
      const matchingAlbums = (Array.isArray(lookup.albums) ? lookup.albums : [])
        .filter((item) => !draft.email || clean(item.customer_name).toLowerCase() === customerKey);
      let album = matchingAlbums[0] || null;
      if (matchingAlbums.length > 1) {
        button.textContent = 'Combining albums…';
        const merged = await customerPhotosRequest({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          data: JSON.stringify({ action: 'merge', primaryId: album.id, albumIds: matchingAlbums.map((item) => item.id) })
        });
        album = merged.album;
      }
      if (!album) {
        button.textContent = 'Creating album…';
        const created = await customerPhotosRequest({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          data: JSON.stringify({
            customerName: draft.customerName,
            customerEmail: draft.email,
            customerPhone: draft.phone,
            siteAddress: draft.address,
            title: draft.customerName,
            linkedNumbers: [draft.orderId]
          })
        });
        album = created.album;
      } else {
        const linkedNumbers = Array.from(new Set([...(album.quote_numbers || []), ...(album.job_numbers || []), draft.orderId].map(clean).filter(Boolean)));
        const updated = await customerPhotosRequest({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          data: JSON.stringify({
            id: album.id,
            customerName: draft.customerName,
            customerEmail: draft.email,
            customerPhone: draft.phone || album.customer_phone,
            siteAddress: album.site_address || draft.address,
            title: draft.customerName,
            notes: album.notes,
            linkedNumbers
          })
        });
        album = { ...album, ...updated.album };
      }
      if (!album?.id) throw new Error('Workflow could not create the customer photo album.');

      for (let index = 0; index < selectedFiles.length; index += 1) {
        const file = selectedFiles[index];
        button.textContent = `Uploading ${index + 1} of ${selectedFiles.length}…`;
        const prepared = await customerPhotosRequest({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          data: JSON.stringify({
            action: 'prepare-upload',
            albumId: album.id,
            fileName: file.name,
            fileSize: file.size,
            mimeType: file.type
          })
        });
        await customerPhotosSignedUpload(prepared, file);
        const result = await customerPhotosRequest({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          data: JSON.stringify({
            action: 'complete-upload',
            albumId: album.id,
            path: prepared.path,
            fileName: file.name,
            fileSize: file.size,
            mimeType: prepared.contentType || file.type
          })
        });
        uploadedCount += Array.isArray(result.photos) ? result.photos.length : 1;
      }
      window.alert(`${uploadedCount} file${uploadedCount === 1 ? '' : 's'} uploaded to ${draft.orderId} - ${draft.customerName}.`);
    } catch (error) {
      const partial = uploadedCount
        ? ` ${uploadedCount} earlier file${uploadedCount === 1 ? ' was' : 's were'} uploaded successfully.`
        : '';
      window.alert(`${error?.message || 'The customer files could not be uploaded.'}${partial}`);
    } finally {
      button.disabled = false;
      button.textContent = 'Upload Photos';
    }
  }

  function chooseCustomerPhotos(button) {
    const picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = CUSTOMER_UPLOAD_ACCEPT;
    picker.multiple = true;
    picker.style.display = 'none';
    picker.addEventListener('change', () => {
      const files = picker.files;
      picker.remove();
      if (files?.length) void uploadCustomerPhotosFromOmni(button, files);
    }, { once: true });
    document.body.appendChild(picker);
    picker.click();
  }

  async function encodeAnnotatedCustomerPhoto(canvas) {
    const output = document.createElement('canvas');
    const maxBytes = 3 * 1024 * 1024;
    let scale = Math.min(1, 2560 / Math.max(canvas.width, canvas.height));
    for (let pass = 0; pass < 3; pass += 1) {
      output.width = Math.max(1, Math.round(canvas.width * scale));
      output.height = Math.max(1, Math.round(canvas.height * scale));
      const context = output.getContext('2d');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, output.width, output.height);
      context.drawImage(canvas, 0, 0, output.width, output.height);
      for (const quality of [0.9, 0.8, 0.7]) {
        const blob = await new Promise(resolve => output.toBlob(resolve, 'image/jpeg', quality));
        if (!blob) throw new Error('Could not create the marked-up photo.');
        if (blob.type === 'image/jpeg' && blob.size <= maxBytes) return blob;
      }
      scale *= 0.75;
    }
    throw new Error('The marked-up photo is too large to upload. Your edits are still open; please try again.');
  }

  function customerPhotoBlob(url) {
    return new Promise((resolve, reject) => GM_xmlhttpRequest({
      method: 'GET', url, responseType: 'arraybuffer', timeout: 30000,
      onload: (response) => {
        const bytes = response.response;
        if ((response.status < 200 || response.status >= 300) && !bytes?.byteLength) { reject(new Error(`Could not load the photo (${response.status || 'storage blocked'}).`)); return; }
        if (!bytes?.byteLength) { reject(new Error('The photo file was empty.')); return; }
        const contentType = /content-type:\s*([^;\r\n]+)/i.exec(response.responseHeaders || '')?.[1] || 'image/jpeg';
        resolve(new Blob([bytes], { type: contentType }));
      },
      onerror: () => reject(new Error('Could not load the photo.')),
      ontimeout: () => reject(new Error('The photo took too long to load.'))
    }));
  }

  async function showOmniPhotoEditor(photo, albumId, refreshAlbum) {
    document.getElementById('lc-omni-photo-editor')?.remove();
    const overlay = document.createElement('div');
    overlay.id = 'lc-omni-photo-editor';
    overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(5,22,35,.86);font-family:Arial,sans-serif;box-sizing:border-box;';
    const modal = document.createElement('section');
    modal.style.cssText = 'width:min(1500px,97vw);height:95vh;display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;background:#fff;border-radius:12px;overflow:hidden;color:#183f3a;box-shadow:0 25px 80px #0009;';
    const header = document.createElement('header');
    header.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:13px 18px;border-bottom:1px solid #d5e1e5;';
    header.innerHTML = '<div><strong style="font-size:19px">Mark up photo</strong><div style="color:#647a77;margin-top:3px">Drag an end handle to adjust it, or drag the middle to move the whole line.</div></div>';
    const close = document.createElement('button'); close.type = 'button'; close.textContent = 'Close'; close.style.cssText = 'padding:9px 14px;border:0;border-radius:6px;background:#063b78;color:#fff;font-weight:700;cursor:pointer;';
    const tools = document.createElement('div'); tools.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 18px;background:#edf3f6;';
    const stage = document.createElement('div'); stage.style.cssText = 'position:relative;min-height:0;display:flex;align-items:center;justify-content:center;overflow:auto;padding:10px;background:#263238;color:#fff;';
    const canvas = document.createElement('canvas'); canvas.style.cssText = 'display:block;max-width:100%;max-height:100%;width:auto;height:auto;cursor:crosshair;touch-action:none;box-shadow:0 3px 20px #0008;';
    const footer = document.createElement('footer'); footer.style.cssText = 'display:flex;justify-content:space-between;align-items:center;padding:11px 18px;border-top:1px solid #d5e1e5;color:#647a77;';
    footer.innerHTML = '<span>The original photo will remain in the album.</span>';
    const save = document.createElement('button'); save.type = 'button'; save.textContent = 'Save annotated copy'; save.disabled = true; save.style.cssText = 'padding:10px 16px;border:0;border-radius:6px;background:#063b78;color:#fff;font-weight:700;cursor:pointer;';
    header.appendChild(close); stage.appendChild(canvas); footer.appendChild(save); modal.append(header, tools, stage, footer); overlay.appendChild(modal); document.body.appendChild(overlay);

    let image = null, marks = [], draft = null, selected = null, dragging = null, tool = 'measure', colour = '#ff3b30', labelBox = null;
    const toolButton = (text, value) => { const button = document.createElement('button'); button.type = 'button'; button.textContent = text; button.style.cssText = 'padding:8px 11px;border:1px solid #9eb7bc;border-radius:6px;background:#fff;color:#183f3a;font-weight:700;cursor:pointer;'; button.onclick = () => { labelBox?.remove(); labelBox = null; draft = null; tool = value; [...tools.querySelectorAll('[data-tool]')].forEach((item) => { item.style.background = '#fff'; item.style.color = '#183f3a'; }); button.style.background = '#09a8bc'; button.style.color = '#fff'; canvas.style.cursor = value === 'select' ? 'move' : 'crosshair'; paint(); updateSave(); }; button.dataset.tool = value; tools.appendChild(button); return button; };
    const selectButton = toolButton('Select / Move', 'select'); const measureButton = toolButton('Measurement', 'measure'); toolButton('Line', 'line'); toolButton('Text Note', 'text'); measureButton.click();
    const colourLabel = document.createElement('label'); colourLabel.innerHTML = 'Colour '; colourLabel.style.fontWeight = '700'; const colourInput = document.createElement('input'); colourInput.type = 'color'; colourInput.value = colour; colourInput.oninput = () => { colour = colourInput.value; }; colourLabel.appendChild(colourInput); tools.appendChild(colourLabel);
    const actionButton = (text, action) => { const button = document.createElement('button'); button.type = 'button'; button.textContent = text; button.style.cssText = 'padding:8px 11px;border:1px solid #9eb7bc;border-radius:6px;background:#fff;color:#183f3a;font-weight:700;cursor:pointer;'; button.onclick = action; tools.appendChild(button); return button; };
    actionButton('Undo', () => { marks.pop(); selected = null; paint(); updateSave(); });
    const deleteButton = actionButton('Delete selected', () => { if (selected === null) return; marks.splice(selected, 1); selected = null; paint(); updateSave(); }); deleteButton.disabled = true;
    actionButton('Clear', () => { marks = []; selected = null; paint(); updateSave(); });

    function updateSave() { save.disabled = !marks.length || !!labelBox; deleteButton.disabled = selected === null; }
    function draw(mark, isSelected) {
      const context = canvas.getContext('2d'), scale = Math.max(1, Math.min(canvas.width, canvas.height) / 900), angle = Math.atan2(mark.y2 - mark.y1, mark.x2 - mark.x1);
      context.save(); context.lineCap = 'round';
      if (mark.tool === 'text') { const label = mark.label || 'Note', size = 24 * scale, padding = 8 * scale; context.font = `bold ${size}px Arial`; const width = context.measureText(label).width; context.fillStyle = 'rgba(255,255,255,.9)'; context.fillRect(mark.x1 - padding, mark.y1 - size - padding, width + padding * 2, size + padding * 2); context.fillStyle = mark.color; context.textAlign = 'left'; context.textBaseline = 'alphabetic'; context.fillText(label, mark.x1, mark.y1); if (isSelected) { context.strokeStyle = mark.color; context.lineWidth = 3 * scale; context.setLineDash([8 * scale, 5 * scale]); context.strokeRect(mark.x1 - padding, mark.y1 - size - padding, width + padding * 2, size + padding * 2); } context.restore(); return; }
      if (isSelected) { context.strokeStyle = '#fff'; context.lineWidth = 11 * scale; context.setLineDash([10 * scale, 7 * scale]); context.beginPath(); context.moveTo(mark.x1, mark.y1); context.lineTo(mark.x2, mark.y2); context.stroke(); context.setLineDash([]); }
      context.strokeStyle = mark.color; context.fillStyle = mark.color; context.lineWidth = 4 * scale; context.beginPath(); context.moveTo(mark.x1, mark.y1); context.lineTo(mark.x2, mark.y2); context.stroke();
      if (mark.tool === 'measure') {
        const arrow = 15 * scale; [[mark.x1, mark.y1, angle], [mark.x2, mark.y2, angle + Math.PI]].forEach(([x, y, direction]) => { context.beginPath(); context.moveTo(x, y); context.lineTo(x + Math.cos(direction - .55) * arrow, y + Math.sin(direction - .55) * arrow); context.moveTo(x, y); context.lineTo(x + Math.cos(direction + .55) * arrow, y + Math.sin(direction + .55) * arrow); context.stroke(); });
        if (mark.label) { const size = 22 * scale, x = (mark.x1 + mark.x2) / 2, y = (mark.y1 + mark.y2) / 2; context.font = `bold ${size}px Arial`; context.textAlign = 'center'; context.textBaseline = 'middle'; const width = context.measureText(mark.label).width; context.fillStyle = 'rgba(255,255,255,.9)'; context.fillRect(x - width / 2 - 8 * scale, y - size / 2 - 4 * scale, width + 16 * scale, size + 8 * scale); context.fillStyle = mark.color; context.fillText(mark.label, x, y); }
      }
      if (isSelected) { context.fillStyle = '#fff'; context.strokeStyle = mark.color; context.lineWidth = 3 * scale; [[mark.x1, mark.y1], [mark.x2, mark.y2]].forEach(([x, y]) => { context.beginPath(); context.arc(x, y, 8 * scale, 0, Math.PI * 2); context.fill(); context.stroke(); }); }
      context.restore();
    }
    function paint() { if (!image) return; const context = canvas.getContext('2d'); context.clearRect(0, 0, canvas.width, canvas.height); context.drawImage(image, 0, 0); marks.forEach((mark, index) => draw(mark, index === selected)); if (draft) draw(draft, false); }
    function point(event) { const rect = canvas.getBoundingClientRect(); return { x: (event.clientX - rect.left) * canvas.width / rect.width, y: (event.clientY - rect.top) * canvas.height / rect.height }; }
    function hit(x, y) { const scale = canvas.width / canvas.getBoundingClientRect().width, tolerance = 14 * scale; for (let index = marks.length - 1; index >= 0; index -= 1) { const mark = marks[index]; if (mark.tool === 'text') { const width = Math.max(70, (mark.label?.length || 4) * 14) * scale; if (x >= mark.x1 - tolerance && x <= mark.x1 + width && y >= mark.y1 - 35 * scale && y <= mark.y1 + tolerance) return index; continue; } const length = (mark.x2 - mark.x1) ** 2 + (mark.y2 - mark.y1) ** 2, position = length ? Math.max(0, Math.min(1, ((x - mark.x1) * (mark.x2 - mark.x1) + (y - mark.y1) * (mark.y2 - mark.y1)) / length)) : 0; if (Math.hypot(x - mark.x1 - position * (mark.x2 - mark.x1), y - mark.y1 - position * (mark.y2 - mark.y1)) <= tolerance) return index; } return null; }
    function endpoint(mark, x, y) { if (mark.tool === 'text') return null; const tolerance = 18 * canvas.width / canvas.getBoundingClientRect().width; if (Math.hypot(x - mark.x1, y - mark.y1) <= tolerance) return 1; if (Math.hypot(x - mark.x2, y - mark.y2) <= tolerance) return 2; return null; }
    function askLabel(mark, clientX, clientY) {
      document.querySelectorAll('[data-lc-measurement-entry]').forEach((entry) => entry.remove());
      labelBox?.remove();
      draft = null;
      const rect = canvas.getBoundingClientRect();
      const x = clientX ?? rect.left + ((mark.x1 + mark.x2) / 2 / canvas.width) * rect.width;
      const y = clientY ?? rect.top + ((mark.y1 + mark.y2) / 2 / canvas.height) * rect.height;
      const entry = document.createElement('form');
      entry.dataset.lcMeasurementEntry = '1';
      entry.style.cssText = `position:fixed;z-index:2147483647;left:${Math.min(innerWidth - 190, Math.max(10, x + 12))}px;top:${Math.min(innerHeight - 60, Math.max(10, y - 20))}px;display:flex;gap:4px;width:180px;padding:5px;background:#fff;border:2px solid #09a8bc;border-radius:7px;box-shadow:0 4px 16px #0007;`;
      labelBox = entry;
      const input = document.createElement('input'); input.placeholder = mark.tool === 'text' ? 'Type note' : 'e.g. 2400 mm'; input.style.cssText = 'width:112px;min-width:0;border:0;outline:0;padding:5px;font-weight:700;';
      const yes = document.createElement('button'); yes.type = 'submit'; yes.textContent = '✓';
      const no = document.createElement('button'); no.type = 'button'; no.textContent = '×';
      [yes, no].forEach((button) => button.style.cssText = 'width:25px;border:0;border-radius:4px;background:#063b78;color:#fff;font-weight:800;');
      const closeEntry = () => { entry.remove(); if (labelBox === entry) labelBox = null; paint(); updateSave(); };
      entry.onsubmit = (event) => { event.preventDefault(); marks.push({ ...mark, label: input.value.trim() || (mark.tool === 'text' ? 'Note' : 'Measurement') }); closeEntry(); };
      no.onclick = closeEntry;
      input.onkeydown = (event) => { if (event.key === 'Escape') closeEntry(); };
      entry.append(input, yes, no); document.body.appendChild(entry); input.focus(); updateSave();
    }
    canvas.onpointerdown = (event) => { if (labelBox) return; const value = point(event); canvas.setPointerCapture(event.pointerId); if (tool === 'select') { selected = hit(value.x, value.y); dragging = selected === null ? null : { index: selected, endpoint: endpoint(marks[selected], value.x, value.y), ...value }; paint(); updateSave(); return; } selected = null; draft = { tool, color: colour, x1: value.x, y1: value.y, x2: value.x, y2: value.y }; if (tool === 'text') { askLabel(draft, event.clientX, event.clientY); return; } updateSave(); };
    canvas.onpointermove = (event) => { const value = point(event); if (dragging) { const dx = value.x - dragging.x, dy = value.y - dragging.y, mark = marks[dragging.index]; if (dragging.endpoint === 1) Object.assign(mark, { x1: value.x, y1: value.y }); else if (dragging.endpoint === 2) Object.assign(mark, { x2: value.x, y2: value.y }); else Object.assign(mark, { x1: mark.x1 + dx, y1: mark.y1 + dy, x2: mark.x2 + dx, y2: mark.y2 + dy }); dragging.x = value.x; dragging.y = value.y; paint(); return; } if (draft) { draft.x2 = value.x; draft.y2 = value.y; paint(); } };
    canvas.onpointerup = () => { if (dragging) { dragging = null; return; } if (!draft) return; if (Math.hypot(draft.x2 - draft.x1, draft.y2 - draft.y1) < 8) { draft = null; paint(); return; } if (draft.tool === 'measure') { const completed = draft; draft = null; askLabel(completed); } else { marks.push(draft); draft = null; paint(); updateSave(); } };
    close.onclick = () => { labelBox?.remove(); overlay.remove(); };
    overlay.onclick = (event) => { if (event.target === overlay) close.click(); };
    save.onclick = async () => {
      save.disabled = true;
      save.textContent = 'Saving…';
      selected = null;
      paint();
      try {
        const blob = await encodeAnnotatedCustomerPhoto(canvas);
        const form = new FormData();
        const name = (photo.file_name || 'customer-photo').replace(/\.[^.]+$/, '');
        form.set('albumId', albumId);
        form.set('caption', `Annotated - ${photo.caption || photo.file_name || 'customer photo'}`);
        form.append('photos', new File([blob], `${name}-annotated.jpg`, { type: 'image/jpeg' }));
        await customerPhotosRequest({ method: 'POST', data: form });
        overlay.remove();
        await refreshAlbum();
      } catch (error) {
        window.alert(error?.message || 'The marked-up photo could not be saved.');
        save.textContent = 'Save annotated copy';
        updateSave();
      }
    };
    try { const blob = await customerPhotoBlob(photo.url), url = URL.createObjectURL(blob); image = new Image(); image.onload = () => { canvas.width = image.naturalWidth; canvas.height = image.naturalHeight; paint(); URL.revokeObjectURL(url); }; image.src = url; } catch (error) { window.alert(error?.message || 'Could not load the photo editor.'); overlay.remove(); }
  }

  function closeCustomerAlbumPopup() {
    document.getElementById('lc-omni-customer-album-popup')?.remove();
  }

  async function showCustomerAlbumsPopup(button) {
    button.disabled = true;
    button.textContent = 'Loading…';
    try {
      const result = await customerPhotosRequest({ url: CUSTOMER_PHOTOS_API_URL });
      const albums = Array.isArray(result.albums) ? result.albums : [];
      closeCustomerAlbumPopup();
      const overlay = document.createElement('div');
      overlay.id = 'lc-omni-customer-album-popup';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(12,29,54,.55);font-family:Arial,sans-serif;box-sizing:border-box;';
      const panel = document.createElement('section');
      panel.style.cssText = 'width:min(1180px,calc(100vw - 40px));max-height:calc(100vh - 48px);display:flex;flex-direction:column;overflow:hidden;background:#fff;border:1px solid #b9c9dc;border-radius:10px;box-shadow:0 20px 60px rgba(7,28,58,.3);color:#183f3a;';
      const header = document.createElement('header');
      header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:16px;padding:15px 18px;background:#063b78;color:#fff;';
      const heading = document.createElement('strong'); heading.textContent = 'Customer Photo Albums'; heading.style.fontSize = '19px';
      const close = document.createElement('button'); close.type = 'button'; close.textContent = 'Close'; close.style.cssText = 'height:34px;padding:0 14px;border:1px solid #fff;border-radius:5px;background:#fff;color:#063b78;font-weight:700;cursor:pointer;'; close.onclick = closeCustomerAlbumPopup;
      const search = document.createElement('input'); search.type = 'search'; search.placeholder = 'Search customer, email or linked number'; search.style.cssText = 'margin:14px 18px 4px;padding:11px 13px;border:1px solid #b9ced1;border-radius:8px;font:inherit;color:#183f3a;';
      const body = document.createElement('div'); body.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(285px,1fr));gap:13px;padding:14px 18px 18px;overflow:auto;';
      const render = () => {
        const term = clean(search.value).toLowerCase(); body.replaceChildren();
        const visible = albums.filter((album) => !term || [album.customer_name, album.customer_email, ...(album.quote_numbers || []), ...(album.job_numbers || [])].some((value) => clean(value).toLowerCase().includes(term)));
        visible.forEach((album) => {
          const card = document.createElement('button'); card.type = 'button'; card.style.cssText = 'display:grid;grid-template-columns:92px minmax(0,1fr);gap:12px;align-items:center;text-align:left;padding:10px;border:1px solid #d5e1e5;border-radius:10px;background:#fff;color:#183f3a;cursor:pointer;';
          const preview = document.createElement('div'); preview.style.cssText = 'width:92px;height:78px;border-radius:7px;background:#edf3f6;overflow:hidden;display:flex;align-items:center;justify-content:center;color:#647a77;font-size:12px;';
          const firstPhoto = (album.photos || []).find((photo) => photo.url);
          if (firstPhoto) { const image = document.createElement('img'); image.src = firstPhoto.url; image.alt = ''; image.style.cssText = 'width:100%;height:100%;object-fit:cover;'; preview.appendChild(image); } else preview.textContent = 'No photos';
          const details = document.createElement('div');
          const name = document.createElement('strong'); name.textContent = album.customer_name || 'Customer album'; name.style.cssText = 'display:block;font-size:16px;margin-bottom:5px;';
          const email = document.createElement('span'); email.textContent = album.customer_email || 'No email'; email.style.cssText = 'display:block;color:#58706d;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
          const numbers = document.createElement('small'); numbers.textContent = [...(album.quote_numbers || []), ...(album.job_numbers || [])].join(', ') || 'No linked numbers'; numbers.style.cssText = 'display:block;margin-top:6px;color:#063b78;font-weight:700;';
          const count = document.createElement('small'); count.textContent = `${(album.photos || []).length} photo${(album.photos || []).length === 1 ? '' : 's'}`; count.style.cssText = 'display:block;margin-top:3px;color:#647a77;';
          details.append(name, email, numbers, count); card.append(preview, details);
          card.onclick = () => {
            body.replaceChildren(); search.style.display = 'none';
            const toolbar = document.createElement('div'); toolbar.style.cssText = 'grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;';
            const back = document.createElement('button'); back.type = 'button'; back.textContent = '← All Albums'; back.style.cssText = 'padding:9px 13px;border:0;border-radius:6px;background:#063b78;color:#fff;font-weight:700;cursor:pointer;';
            const title = document.createElement('strong'); title.textContent = album.customer_name || 'Customer album';
            back.onclick = () => { search.style.display = 'block'; render(); }; toolbar.append(back, title); body.appendChild(toolbar);
            (album.photos || []).forEach((photo) => { if (!photo.url) return; const imageButton = document.createElement('button'); imageButton.type = 'button'; imageButton.style.cssText = 'padding:8px;border:1px solid #d5e1e5;border-radius:10px;background:#fff;cursor:zoom-in;'; const image = document.createElement('img'); image.src = photo.url; image.alt = photo.caption || photo.file_name || 'Customer photo'; image.style.cssText = 'display:block;width:100%;height:220px;object-fit:cover;border-radius:7px;'; imageButton.appendChild(image); imageButton.onclick = () => void showOmniPhotoEditor(photo, album.id, async () => { closeCustomerAlbumPopup(); await showCustomerAlbumsPopup(button); }); body.appendChild(imageButton); });
            if (!(album.photos || []).length) { const empty = document.createElement('p'); empty.textContent = 'No photos in this album.'; body.appendChild(empty); }
          };
          body.appendChild(card);
        });
        if (!visible.length) { const empty = document.createElement('p'); empty.textContent = albums.length ? 'No albums match this search.' : 'You do not have any customer photo albums yet.'; empty.style.cssText = 'grid-column:1/-1;padding:30px;text-align:center;color:#647a77;'; body.appendChild(empty); }
      };
      search.oninput = render; header.append(heading, close); panel.append(header, search, body); overlay.appendChild(panel); overlay.onclick = (event) => { if (event.target === overlay) closeCustomerAlbumPopup(); }; document.body.appendChild(overlay); render();
    } catch (error) { window.alert(error?.message || 'The customer albums could not be loaded.'); }
    finally { button.disabled = false; button.textContent = 'View Albums'; }
  }

  async function showCustomerAlbumPopup(button) {
    const draft = cin7Draft();
    if (!draft.orderId) {
      window.alert('The quote number is required to view its photo album.');
      return;
    }
    button.disabled = true;
    button.textContent = 'Loading…';
    try {
      const lookupUrl = new URL(CUSTOMER_PHOTOS_API_URL);
      if (draft.email) lookupUrl.searchParams.set('email', draft.email);
      else lookupUrl.searchParams.set('quote', draft.orderId);
      const result = await customerPhotosRequest({ url: lookupUrl.toString() });
      const customerKey = clean(draft.customerName).toLowerCase();
      const matches = (Array.isArray(result.albums) ? result.albums : [])
        .filter((item) => !draft.email || clean(item.customer_name).toLowerCase() === customerKey);
      let album = matches[0] || null;
      if (matches.length > 1) {
        const merged = await customerPhotosRequest({
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          data: JSON.stringify({ action: 'merge', primaryId: album.id, albumIds: matches.map((item) => item.id) })
        });
        album = merged.album;
      }
      if (!album) {
        window.alert(`No photo album has been created for ${draft.orderId}.`);
        return;
      }

      closeCustomerAlbumPopup();
      const overlay = document.createElement('div');
      overlay.id = 'lc-omni-customer-album-popup';
      overlay.style.cssText = 'position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(12,29,54,.5);font-family:Arial,sans-serif;box-sizing:border-box;';
      const panel = document.createElement('section');
      panel.style.cssText = 'width:min(1120px,calc(100vw - 40px));max-height:calc(100vh - 48px);display:flex;flex-direction:column;overflow:hidden;background:#fff;border:1px solid #b9c9dc;border-radius:10px;box-shadow:0 20px 60px rgba(7,28,58,.3);color:#172b4d;';
      const header = document.createElement('header');
      header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:16px;padding:15px 18px;background:#063b78;color:#fff;';
      const title = document.createElement('strong');
      title.textContent = `Photo Album · ${draft.orderId}`;
      title.style.cssText = 'font-size:18px;';
      const close = document.createElement('button');
      close.type = 'button';
      close.textContent = 'Close';
      close.style.cssText = 'height:34px;padding:0 14px;border:1px solid #fff;border-radius:5px;background:#fff;color:#063b78;font-weight:700;cursor:pointer;';
      close.addEventListener('click', closeCustomerAlbumPopup);
      const preview = document.createElement('div');
      preview.style.cssText = 'display:none;position:relative;flex:1;min-height:0;padding:18px;background:#eef3f7;overflow:auto;text-align:center;';
      const previewImage = document.createElement('img');
      previewImage.alt = 'Customer photo preview';
      previewImage.style.cssText = 'display:block;max-width:100%;max-height:calc(100vh - 150px);width:auto;height:auto;margin:0 auto;border-radius:8px;box-shadow:0 8px 30px rgba(7,28,58,.24);object-fit:contain;';
      const back = document.createElement('button');
      back.type = 'button';
      back.textContent = 'Back to Album';
      back.style.cssText = 'position:sticky;top:0;float:left;z-index:2;height:36px;padding:0 14px;border:0;border-radius:5px;background:#063b78;color:#fff;font-weight:700;cursor:pointer;';
      const gallery = document.createElement('div');
      gallery.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:16px;padding:18px;overflow:auto;min-height:220px;';
      back.addEventListener('click', () => {
        preview.style.display = 'none';
        gallery.style.display = 'grid';
        panel.style.width = 'min(1120px,calc(100vw - 40px))';
      });
      preview.append(back, previewImage);

      const renderEmpty = () => {
        if (gallery.children.length) return;
        const empty = document.createElement('p');
        empty.textContent = 'No photos have been uploaded to this album.';
        empty.style.cssText = 'grid-column:1/-1;padding:30px;text-align:center;color:#61758d;';
        gallery.appendChild(empty);
      };

      (Array.isArray(album.photos) ? album.photos : []).forEach((photo) => {
        const card = document.createElement('article');
        card.style.cssText = 'display:flex;flex-direction:column;gap:8px;padding:9px;background:#fff;border:1px solid #d5e1e5;border-radius:10px;';
        if (photo.url) {
          const image = document.createElement('img');
          image.src = photo.url;
          image.alt = photo.caption || photo.file_name || 'Customer photo';
          image.title = 'Click to enlarge';
          image.style.cssText = 'display:block;width:100%;height:230px;object-fit:cover;border-radius:7px;background:#eef3f7;cursor:zoom-in;';
          image.addEventListener('click', () => {
            void showOmniPhotoEditor(photo, album.id, async () => {
              closeCustomerAlbumPopup();
              await showCustomerAlbumPopup(button);
            });
          });
          card.appendChild(image);
        }
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = 'Remove';
        remove.style.cssText = 'align-self:flex-end;border:0;background:transparent;color:#b42318;font-weight:700;cursor:pointer;padding:4px 2px;';
        remove.addEventListener('click', async () => {
          if (!window.confirm('Remove this photo from the album?')) return;
          remove.disabled = true;
          remove.textContent = 'Removing…';
          try {
            await customerPhotosRequest({
              method: 'DELETE',
              headers: { 'Content-Type': 'application/json' },
              data: JSON.stringify({ photoId: photo.id })
            });
            card.remove();
            renderEmpty();
          } catch (error) {
            remove.disabled = false;
            remove.textContent = 'Remove';
            window.alert(error?.message || 'The photo could not be removed.');
          }
        });
        card.appendChild(remove);
        gallery.appendChild(card);
      });
      renderEmpty();
      header.append(title, close);
      panel.append(header, preview, gallery);
      overlay.appendChild(panel);
      overlay.addEventListener('click', (event) => { if (event.target === overlay) closeCustomerAlbumPopup(); });
      document.body.appendChild(overlay);
    } catch (error) {
      window.alert(error?.message || 'The customer photo album could not be loaded.');
    } finally {
      button.disabled = false;
      button.textContent = 'View Album';
    }
  }

  function handleActionButtonClick(button, event) {
    if (!button || button.disabled) return;
    if (!shouldHandleAction(button)) return;
    try {
      if (button.id === CUSTOMER_PHOTOS_BUTTON_ID) {
        chooseCustomerPhotos(button);
        return;
      }
      if (button.id === VIEW_CUSTOMER_ALBUM_BUTTON_ID) {
        void showCustomerAlbumPopup(button);
        return;
      }
      if (button.id === VIEW_CUSTOMER_ALBUMS_BUTTON_ID) {
        void showCustomerAlbumsPopup(button);
        return;
      }
      if (button.id === BUTTON_ID) {
        requestQuoteWorkflowTracking('site-visit');
        openPanel();
        return;
      }
      if (button.id === HUBSPOT_BUTTON_ID) {
        submitHubSpotDeal(button);
        return;
      }
      if (button.id === QUOTE_REVIEW_BUTTON_ID) {
        requestQuoteWorkflowTracking('quote-review');
        submitQuoteReview(button);
        return;
      }
      if (button.id === QUOTE_PDF_BUTTON_ID) {
        if (omniHeadingDraft().documentType === 'sales-order') void downloadCurrentQuotePdf(button, 'receipt');
        else showQuotePdfTemplateMenu(button);
      }
      if (button.id === CONVERT_ORDER_BUTTON_ID) void convertQuoteToSalesOrder(button, event);
      if (button.id === CLONE_QUOTE_BUTTON_ID) cloneCurrentQuote();
    } catch (error) {
      const message = error && error.message ? error.message : String(error || 'Unknown error');
      console.error('[LC Cin7 buttons] Button action failed:', error);
      window.alert(`LC Cin7 button failed:\n\n${message}`);
    }
  }

  function ensureDelegatedClickHandler() {
    if (delegatedClickHandlerInstalled) return;
    delegatedClickHandlerInstalled = true;
    const handleEvent = (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const button = target.closest(`#${CUSTOMER_PHOTOS_BUTTON_ID}, #${VIEW_CUSTOMER_ALBUM_BUTTON_ID}, #${VIEW_CUSTOMER_ALBUMS_BUTTON_ID}, #${BUTTON_ID}, #${HUBSPOT_BUTTON_ID}, #${QUOTE_REVIEW_BUTTON_ID}, #${QUOTE_PDF_BUTTON_ID}, #${CLONE_QUOTE_BUTTON_ID}, #${CONVERT_ORDER_BUTTON_ID}`);
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();
      handleActionButtonClick(button, event);
    };
    ['pointerdown', 'mousedown', 'click'].forEach((eventName) => {
      document.addEventListener(eventName, handleEvent, true);
    });
  }

  function wireActionButton(button) {
    if (!button || button.dataset.lcActionWired === '1') return;
    button.dataset.lcActionWired = '1';
    const run = (event) => {
      event.preventDefault();
      event.stopPropagation();
      handleActionButtonClick(button, event);
    };
    ['pointerdown', 'mousedown', 'click'].forEach((eventName) => {
      button.addEventListener(eventName, run, true);
    });
    button.onclick = run;
  }

  function addButton() {
    if (isOmniPage()) {
      const existing = document.getElementById(BUTTON_ID);
      if (existing) {
        placeOmniActionButton(existing, findOmniActionAnchor());
        return;
      }
      const anchor = findOmniActionAnchor();
      if (!anchor) return;
      const button = document.createElement('button');
      button.id = BUTTON_ID;
      button.type = 'button';
      button.textContent = 'Site Visit';
      styleInlineButton(button, '#05cbbf');
      wireActionButton(button);
      placeOmniActionButton(button, anchor);
      return;
    }
    if (document.getElementById(BUTTON_ID)) return;
    const commentsAnchor = findCommentsAnchor();
    const installAnchor = findButtonByLabel('Install Fees') || findButtonByLabel('Scan');
    const anchor = commentsAnchor || installAnchor;
    if (!anchor) return;

    const rect = installAnchor ? installAnchor.getBoundingClientRect() : { height: 34 };
    const button = document.createElement('button');
    button.id = BUTTON_ID;
    button.type = 'button';
    button.textContent = 'Site Visit';
    button.style.background = '#05cbbf';
    button.style.color = '#fff';
    button.style.border = '1px solid #05cbbf';
    button.style.borderRadius = '4px';
    button.style.padding = '0 14px';
    button.style.font = '700 14px Arial, sans-serif';
    button.style.cursor = 'pointer';
    button.style.height = `${Math.max(34, rect.height || 34)}px`;
    button.style.lineHeight = '1';
    button.style.marginLeft = commentsAnchor ? '0' : '8px';
    button.style.marginBottom = commentsAnchor ? '10px' : '0';
    button.style.whiteSpace = 'nowrap';
    button.style.verticalAlign = 'middle';
    button.style.pointerEvents = 'auto';
    button.addEventListener('mouseenter', () => {
      button.style.background = '#04b5aa';
      button.style.borderColor = '#04b5aa';
    });
    button.addEventListener('mouseleave', () => {
      button.style.background = '#05cbbf';
      button.style.borderColor = '#05cbbf';
    });
    wireActionButton(button);
    if (commentsAnchor && placeActionButton(button, 'left')) {
      return;
    } else {
      anchor.insertAdjacentElement('afterend', button);
    }
  }

  function addCustomerPhotosButton() {
    if (!isOmniPage()) {
      document.getElementById(CUSTOMER_PHOTOS_ACTIONS_ID)?.remove();
      return;
    }
    let button = document.getElementById(CUSTOMER_PHOTOS_BUTTON_ID);
    if (!button) {
      button = document.createElement('button');
      button.id = CUSTOMER_PHOTOS_BUTTON_ID;
      button.type = 'button';
      styleInlineButton(button, '#063b78');
      wireActionButton(button);
    }
    button.textContent = 'Upload Photos';
    button.title = 'Upload Customer Photos';
    button.style.background = '#063b78';
    button.style.borderColor = '#063b78';
    let viewButton = document.getElementById(VIEW_CUSTOMER_ALBUM_BUTTON_ID);
    if (!viewButton) {
      viewButton = document.createElement('button');
      viewButton.id = VIEW_CUSTOMER_ALBUM_BUTTON_ID;
      viewButton.type = 'button';
      viewButton.textContent = 'View Album';
      styleInlineButton(viewButton, '#063b78');
      wireActionButton(viewButton);
    }
    let viewAlbumsButton = document.getElementById(VIEW_CUSTOMER_ALBUMS_BUTTON_ID);
    if (!viewAlbumsButton) {
      viewAlbumsButton = document.createElement('button');
      viewAlbumsButton.id = VIEW_CUSTOMER_ALBUMS_BUTTON_ID;
      viewAlbumsButton.type = 'button';
      viewAlbumsButton.textContent = 'View Albums';
      styleInlineButton(viewAlbumsButton, '#063b78');
      wireActionButton(viewAlbumsButton);
    }
    const createdByLabel = Array.from(document.querySelectorAll('label, div, span, td'))
      .find((element) => normalizeLabel(element.textContent || '') === 'created by');
    let panel = createdByLabel?.parentElement || null;
    while (panel && panel !== document.body) {
      const rect = panel.getBoundingClientRect();
      const text = clean(panel.textContent || '');
      if (rect.width >= Math.min(600, window.innerWidth * 0.72) && rect.height >= 40 && rect.height <= 320 && /Processed By/i.test(text)) break;
      panel = panel.parentElement;
    }
    if (!panel || panel === document.body) {
      button.style.display = 'none';
      viewButton.style.display = 'none';
      viewAlbumsButton.style.display = 'none';
      return;
    }
    if (getComputedStyle(panel).position === 'static') panel.style.position = 'relative';
    let actions = document.getElementById(CUSTOMER_PHOTOS_ACTIONS_ID);
    if (!actions) {
      actions = document.createElement('div');
      actions.id = CUSTOMER_PHOTOS_ACTIONS_ID;
    }
    actions.style.cssText = 'position:absolute;right:18px;top:50%;transform:translateY(-50%);z-index:5;box-sizing:border-box;display:flex;flex-wrap:nowrap;align-items:center;justify-content:flex-end;gap:8px;width:max-content;margin:0;padding:0;';
    button.style.display = 'inline-flex';
    button.style.alignItems = 'center';
    button.style.justifyContent = 'center';
    button.style.position = 'static';
    button.style.transform = 'none';
    button.style.margin = '0';
    button.style.height = '36px';
    viewButton.style.display = 'inline-flex';
    viewButton.style.alignItems = 'center';
    viewButton.style.justifyContent = 'center';
    viewButton.style.position = 'static';
    viewButton.style.transform = 'none';
    viewButton.style.margin = '0';
    viewButton.style.height = '36px';
    viewAlbumsButton.style.display = 'inline-flex';
    viewAlbumsButton.style.alignItems = 'center';
    viewAlbumsButton.style.justifyContent = 'center';
    viewAlbumsButton.style.position = 'static';
    viewAlbumsButton.style.transform = 'none';
    viewAlbumsButton.style.margin = '0';
    viewAlbumsButton.style.height = '36px';
    [button, viewButton, viewAlbumsButton].forEach((control) => {
      if (control.parentElement !== actions) actions.appendChild(control);
    });
    if (actions.parentElement !== panel) panel.appendChild(actions);
  }

  function styleInlineButton(button, background = '#05cbbf') {
    button.style.display = 'inline-flex';
    button.style.setProperty('align-items', 'center', 'important');
    button.style.setProperty('justify-content', 'center', 'important');
    button.style.setProperty('text-align', 'center', 'important');
    button.style.background = background;
    button.style.color = '#fff';
    button.style.border = `1px solid ${background}`;
    button.style.borderRadius = '4px';
    button.style.padding = '0 14px';
    button.style.font = '700 14px Arial, sans-serif';
    button.style.cursor = 'pointer';
    button.style.height = '34px';
    button.style.lineHeight = '1';
    button.style.marginLeft = '8px';
    button.style.marginBottom = '0';
    button.style.whiteSpace = 'nowrap';
    button.style.verticalAlign = 'middle';
    button.style.pointerEvents = 'auto';
    button.addEventListener('mouseenter', () => {
      if (button.disabled) return;
      button.style.filter = 'brightness(.92)';
    });
    button.addEventListener('mouseleave', () => {
      button.style.filter = 'none';
    });
  }

  function addHubSpotButton() {
    const existing = document.getElementById(HUBSPOT_BUTTON_ID);
    if (existing) {
      if (isOmniPage()) placeOmniActionButton(existing, findOmniActionAnchor());
      return;
    }

    const siteVisitButton = document.getElementById(BUTTON_ID);
    const installAnchor = findButtonByLabel('Install Fees') || findButtonByLabel('Scan');
    const commentsAnchor = findCommentsAnchor();
    const omniAnchor = isOmniPage() ? (siteVisitButton || findOmniActionAnchor()) : null;
    const anchor = omniAnchor || siteVisitButton || installAnchor || commentsAnchor;
    if (!anchor) return;

    const rect = anchor.getBoundingClientRect();
    const button = document.createElement('button');
    button.id = HUBSPOT_BUTTON_ID;
    button.type = 'button';
    button.textContent = 'HubSpot Deal';
    styleInlineButton(button, '#ff5c35');
    button.style.height = `${Math.max(34, rect.height || 34)}px`;
    wireActionButton(button);

    if (isOmniPage()) {
      placeOmniActionButton(button, omniAnchor);
    } else if (commentsAnchor && placeActionButton(button, 'right')) {
      return;
    } else if (commentsAnchor && anchor === commentsAnchor) {
      commentsAnchor.insertAdjacentElement('beforebegin', button);
    } else {
      anchor.insertAdjacentElement('afterend', button);
    }
  }

  function addQuoteReviewButton() {
    if (!isOmniPage() && !isSimpleSaleReady()) {
      removeQuoteReviewButton();
      return;
    }

    const existingButton = document.getElementById(QUOTE_REVIEW_BUTTON_ID);
    const hubspotButton = document.getElementById(HUBSPOT_BUTTON_ID);
    const siteVisitButton = document.getElementById(BUTTON_ID);

    if (isOmniPage()) {
      if (!hubspotButton || !siteVisitButton) {
        removeQuoteReviewButton();
        return;
      }
      if (existingButton) {
        placeOmniActionButton(siteVisitButton, findOmniActionAnchor());
        placeOmniActionButton(existingButton, siteVisitButton);
        placeOmniActionButton(hubspotButton, existingButton);
        return;
      }

      const button = document.createElement('button');
      button.id = QUOTE_REVIEW_BUTTON_ID;
      button.type = 'button';
      button.textContent = 'Quote Review';
      styleInlineButton(button, '#f7c948');
      button.style.color = '#fff';
      button.style.borderColor = '#f0b429';
      button.style.textShadow = '0 1px 1px rgba(0,0,0,.28)';
      wireActionButton(button);
      placeOmniActionButton(siteVisitButton, findOmniActionAnchor());
      placeOmniActionButton(button, siteVisitButton);
      placeOmniActionButton(hubspotButton, button);
      return;
    }

    if (!hubspotButton || !siteVisitButton) {
      removeQuoteReviewButton();
      return;
    }

    if (existingButton) {
      placeActionButton(siteVisitButton, 'left');
      placeActionButton(existingButton, 'center');
      placeActionButton(hubspotButton, 'right');
      return;
    }

    const rect = siteVisitButton.getBoundingClientRect();
    const button = document.createElement('button');
    button.id = QUOTE_REVIEW_BUTTON_ID;
    button.type = 'button';
    button.textContent = 'Quote Review';
    styleInlineButton(button, '#f7c948');
    button.style.color = '#fff';
    button.style.borderColor = '#f0b429';
    button.style.textShadow = '0 1px 1px rgba(0,0,0,.28)';
    button.style.height = `${Math.max(34, rect.height || 34)}px`;
    wireActionButton(button);

    placeActionButton(siteVisitButton, 'left');
    placeActionButton(button, 'center');
    placeActionButton(hubspotButton, 'right');
  }

  function proFormaAmount(labelPattern, charge = false) {
    const numeric = value => {
      const raw = clean(value).replace(/(?:NZD|NZ\$|\$|,)/gi, '').trim();
      return /^-?\d+(?:\.\d+)?$/.test(raw) ? Number(raw) : null;
    };
    const labels = [...document.querySelectorAll('label,span,div,td,b,strong')].filter(isVisible)
      .filter(node => !node.closest('[id^="lc-"]') && labelPattern.test(clean(node.textContent)))
      .sort((a,b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top || a.children.length-b.children.length);
    for (const label of labels) {
      const rect = label.getBoundingClientRect();
      const matches = [...document.querySelectorAll(charge ? 'input:not([type="hidden"])' : 'span,div,td,b,strong')].filter(isVisible)
        .filter(node => !node.closest('[id^="lc-"]') && !node.contains(label) && node !== label)
        .map(node => ({ node, rect:node.getBoundingClientRect(), value:numeric(node.value ?? node.textContent) }))
        .filter(item => item.rect.left >= rect.right-4 && item.rect.left < rect.right+650
          && Math.abs(item.rect.top+item.rect.height/2-rect.top-rect.height/2)<18
          && (item.value !== null || charge && !clean(item.node.value)))
        .sort((a,b) => (charge ? b.rect.left-a.rect.left : a.rect.left-b.rect.left) || a.node.children.length-b.node.children.length);
      if (matches.length) return matches[0].value ?? 0;
      if (!charge) {
        const inline = clean(label.textContent).match(/:\s*(?:NZD|NZ\$|\$)?\s*(-?[\d,]+\.\d{2})\s*(?:NZD)?$/i);
        if (inline) return numeric(inline[1]);
      }
    }
    return null;
  }

  function proFormaQuoteData() {
    const heading = omniHeadingDraft();
    if (heading.documentType !== 'quote' || !/^NZSO-\d+[A-Z]?$/i.test(heading.orderId)) throw new Error('Open a numbered Omni quote first.');
    if (![...document.querySelectorAll('table th,table td')].filter(isVisible).some(cell=>clean(cell.textContent).toLowerCase().replace(/[^a-z]/g,'')==='amountnzd')) throw new Error('This preview supports NZD quotes only. The NZD amount column could not be confirmed.');
    const lines = extractOmniHubSpotCommercialItems();
    if (!lines?.length) throw new Error('No priced quote lines could be read.');
    const deliveryHeading = findOmniSectionHeading('Delivery Address'), billingHeading = findOmniSectionHeading('Billing Address');
    const address = (first,other) => {
      const fields = addressControlsForHeading(first,other);
      if (fields.length !== 9) throw new Error('Could not read all address fields.');
      const values = fields.map(field => clean(field.value));
      return [[values[0],values[1]].filter(Boolean).join(' '), ...values.slice(2)].filter(Boolean);
    };
    const contactHeading = findOmniSectionHeading('Contact');
    const contact = labels => clean(findOmniSectionField(contactHeading,labels)?.value).replace(/^Search\.\.\.$/i,'');
    const customer = address(billingHeading,deliveryHeading);
    const contactName = [contact(['First Name']),contact(['Last Name'])].filter(Boolean).join(' ');
    if (contactName && !customer.includes(contactName)) customer.unshift(contactName);
    const memo = [...document.querySelectorAll('button,label,span,b,strong')].filter(isVisible)
      .find(node=>normalizeLabel(node.textContent)==='quote memo info');
    const memoRect = memo?.getBoundingClientRect();
    const memoField = memoRect ? [...document.querySelectorAll('textarea')].filter(isVisible)
      .map(field=>({field,rect:field.getBoundingClientRect()}))
      .filter(item=>item.rect.top>=memoRect.bottom-4 && item.rect.top<memoRect.bottom+120 && Math.abs(item.rect.left-memoRect.left)<100)
      .sort((a,b)=>a.rect.top-b.rect.top)[0]?.field : null;
    const comments = cleanMultiline(memoField?.value || '');
    return { reference:heading.orderId, date:omniWorkflowDate('Created Date'), createdBy:omniSalesRep(),
      customer, delivery:address(deliveryHeading,billingHeading), email:contact(['Email Address']), phone:contact(['Mobile']) || contact(['Phone']),
      comments, lines, freightDescription:omniWorkflowFreightDescription() || '',
      freight:proFormaAmount(/^Freight\s*:?$/i,true), surcharge:proFormaAmount(/^Surcharge\s*:?$/i,true), discount:proFormaAmount(/^Discount\s*:?$/i,true),
      total:proFormaAmount(/^Total\s*(?::.*)?$/i), tax:proFormaAmount(/^Total Tax\s*(?:\(?[\d.]+%\)?)?\s*:?$/i),
      paid:proFormaAmount(/^Total Paid\s*:?$/i), balance:proFormaAmount(/^Total Owing\s*:?$/i) };
  }

  function openOmniProForma() {
    let quote;
    try { quote = proFormaQuoteData(); } catch(error) { window.alert(error.message); return; }
    const nonce = crypto.randomUUID(), url = new URL('/omni-pro-forma',WORKFLOW_PLANNER_URL);
    url.searchParams.set('target',location.origin); url.searchParams.set('nonce',nonce);
    const preview = window.open(url.href,'_blank');
    if (!preview) { window.alert('Allow pop-ups for Cin7 to open the pro forma preview.'); return; }
    const cleanup = () => { clearTimeout(timeout); window.removeEventListener('message',receive); };
    const receive = event => {
      if (event.origin !== url.origin || event.source !== preview || event.data?.type !== 'lc-pro-forma-ready' || event.data.nonce !== nonce) return;
      preview.postMessage({type:'lc-pro-forma-data',nonce,quote},url.origin); cleanup();
    };
    const timeout = window.setTimeout(cleanup,180000);
    window.addEventListener('message',receive);
  }

  function addOmniProFormaButton() {
    const id = 'lc-omni-pro-forma-button';
    if (!isOmniPage() || omniHeadingDraft().documentType !== 'quote') { document.getElementById(id)?.remove(); return; }
    const state = addOmniProFormaButton;
    if (!state.pending && (!state.checkedAt || Date.now()-state.checkedAt>60000)) {
      state.pending = true; state.checkedAt = Date.now();
      const complete = allowed => { state.pending=false; state.allowed=allowed; if (!allowed) document.getElementById(id)?.remove(); scheduleButtonPass(); };
      GM_xmlhttpRequest({method:'GET',url:new URL('/omni-pro-forma?access=1',WORKFLOW_PLANNER_URL).href,anonymous:false,timeout:15000,
        headers:{Accept:'application/json','Cache-Control':'no-cache'},
        onload:response=>{try{complete(response.status===200 && JSON.parse(response.responseText).allowed===true);}catch{complete(false);}},
        onerror:()=>complete(false),ontimeout:()=>complete(false)});
    }
    if (!state.allowed) return;
    const anchor = document.getElementById(QUOTE_PDF_BUTTON_ID);
    if (!anchor) return;
    let button = document.getElementById(id);
    if (!button) {
      button = document.createElement('button'); button.id=id; button.type='button'; button.textContent='Pro Forma Invoice';
      button.title='Preview a pro forma from the current quote'; styleInlineButton(button,'#166e57');
      button.addEventListener('click',event=>{event.preventDefault();event.stopPropagation();openOmniProForma();});
    }
    placeOmniActionButton(button,anchor);
  }

  function addQuotePdfButton() {
    document.getElementById(LEGACY_QUOTE_PDF_BUTTON_ID)?.remove();
    if (!isOmniPage()) {
      document.getElementById(QUOTE_PDF_BUTTON_ID)?.remove();
      return;
    }
    const hubspotButton = document.getElementById(HUBSPOT_BUTTON_ID);
    const anchor = hubspotButton || document.getElementById(QUOTE_REVIEW_BUTTON_ID) || document.getElementById(BUTTON_ID) || findOmniActionAnchor();
    if (!anchor) return;
    let button = document.getElementById(QUOTE_PDF_BUTTON_ID);
    if (!button) {
      button = document.createElement('button');
      button.id = QUOTE_PDF_BUTTON_ID;
      button.type = 'button';
      button.textContent = 'Download Quote';
      button.setAttribute('aria-haspopup', 'menu');
      button.setAttribute('aria-expanded', 'false');
      styleInlineButton(button, '#087f8c');
      wireActionButton(button);
    }
    button.classList.remove(HUBSPOT_GATE_CLASS);
    if (button.textContent !== 'Downloading…') button.textContent = omniHeadingDraft().documentType === 'sales-order' ? 'Download Receipt' : 'Download Quote';
    placeOmniActionButton(button, anchor);
  }

  function fillOmniInvoiceDate() {
    if (!isOmniPage() || omniHeadingDraft().documentType !== 'sales-order') return;
    const label = Array.from(document.querySelectorAll('label, legend, span, div, td'))
      .find(node => normalizeLabel(node.textContent || '').replace(/^3\s*/, '') === 'invoice date');
    if (!label) return;
    let inputs = [];
    const associated = label.getAttribute('for') && document.getElementById(label.getAttribute('for'));
    if (associated) inputs = [associated];
    for (let root = label; !inputs.length && root && root !== document.body; root = root.parentElement) {
      const candidates = Array.from(root.querySelectorAll('input:not([type="hidden"]):not([type="button"]):not([type="submit"]):not([type="image"])'));
      if (candidates.length > 2) return;
      inputs = candidates;
    }
    const dateInput = inputs[0];
    if (!dateInput || dateInput.disabled || dateInput.readOnly || dateInput.value.trim()) return;
    const now = new Date();
    const date = dateInput.type === 'date' ? localDateKey(now) : `${now.getDate()}-${now.getMonth() + 1}-${now.getFullYear()}`;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(dateInput, date);
    dateInput.dispatchEvent(new Event('input', { bubbles: true }));
    dateInput.dispatchEvent(new Event('change', { bubbles: true }));
    const timeInput = inputs[1];
    if (timeInput && !timeInput.value.trim() && !timeInput.disabled && !timeInput.readOnly) {
      const time = timeInput.type === 'time' ? `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
        : `${now.getHours() % 12 || 12}:${String(now.getMinutes()).padStart(2, '0')} ${now.getHours() < 12 ? 'am' : 'pm'}`;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(timeInput, time);
      timeInput.dispatchEvent(new Event('input', { bubbles: true }));
      timeInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }

  function addCloneQuoteButton() {
    if (!isOmniPage() || omniHeadingDraft().documentType !== 'quote') {
      document.getElementById(CLONE_QUOTE_BUTTON_ID)?.remove();
      return;
    }
    const download = document.getElementById(QUOTE_PDF_BUTTON_ID);
    if (!download) return;
    let button = document.getElementById(CLONE_QUOTE_BUTTON_ID);
    if (!button) {
      button = document.createElement('button');
      button.id = CLONE_QUOTE_BUTTON_ID;
      button.type = 'button';
      button.textContent = 'Clone Quote';
      styleInlineButton(button, '#173b78');
      wireActionButton(button);
    }
    placeOmniActionButton(button, download);
  }

  function addConvertToSalesOrderButton() {
    if (!isOmniPage() || omniHeadingDraft().documentType !== 'quote' || (!isOmniWorkflowGateExempt() && !isHubSpotStepComplete(hubSpotGateOrderId()))) {
      document.getElementById(CONVERT_ORDER_BUTTON_ID)?.remove();
      return;
    }
    const downloadButton = document.getElementById(QUOTE_PDF_BUTTON_ID);
    if (!downloadButton) return;
    let button = document.getElementById(CONVERT_ORDER_BUTTON_ID);
    if (!button) {
      button = document.createElement('button');
      button.id = CONVERT_ORDER_BUTTON_ID;
      button.type = 'button';
      button.textContent = 'Convert to Sales Order';
      styleInlineButton(button, '#063b78');
      wireActionButton(button);
    }
    placeOmniActionButton(button, document.getElementById(CLONE_QUOTE_BUTTON_ID) || downloadButton);
  }

  function installOmniInvoiceDateHooks() {
    if (!isOmniPage()) return;
    document.addEventListener('lc-omni-wecom-payment-sent', () => {
      fillOmniInvoiceDate();
      scheduleOmniWorkflowSync(100, true);
    });
    document.addEventListener('click', event => {
      const control = event.target.closest('button, a, input[type="button"], input[type="submit"]');
      if (control && /^(save|save & email|save back to list|save & back to list|save to admin)$/.test(normalizeLabel(control.value || control.textContent || ''))) fillOmniInvoiceDate();
    }, true);
  }

  let buttonPassScheduled = false;
  let omniDomObserver = null;
  let lastButtonPassAt = 0;
  let omniJobProgressCache = null;
  function omniJobProgressPlacement(heading) {
    const createdBy = Array.from(document.querySelectorAll('label,div,span,td'))
      .find(node => isVisible(node) && normalizeLabel(node.textContent || '').replace(/:$/, '') === 'created by');
    let nativePanel = createdBy?.parentElement;
    while (nativePanel && nativePanel !== document.body) {
      const rect = nativePanel.getBoundingClientRect();
      if (rect.width >= Math.min(600, window.innerWidth * 0.72) && rect.height >= 40 && rect.height <= 320 && /Processed By/i.test(clean(nativePanel.textContent || ''))) return { anchor: nativePanel, before: true };
      nativePanel = nativePanel.parentElement;
    }
    const matches = node => {
      const text = clean(node.textContent || '');
      return text.length <= 300 && /^(?:Edit|New)\s+(?:Sales Order|Quote)\b/i.test(text) && extractOrderId(text) === heading.orderId;
    };
    const candidates = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"],div,span,td'))
      .filter(node => !node.closest('#lc-omni-job-progress') && isVisible(node) && matches(node));
    let anchor = candidates.find(node => !Array.from(node.children).some(matches));
    if (anchor) {
      while (anchor.parentElement && anchor.parentElement !== document.body &&
        (/^(SPAN|TD|TH|TR|TBODY|THEAD|TFOOT|TABLE)$/.test(anchor.tagName) || getComputedStyle(anchor).display === 'inline')) anchor = anchor.parentElement;
      return { anchor, before: false };
    }
    anchor = document.getElementById(OMNI_TOOLS_BAR_ID);
    return anchor ? { anchor, before: true } : null;
  }
  function alignOmniJobProgress(panel, placement) {
    const anchor = placement.anchor;
    const adjacent = placement.before ? anchor.previousElementSibling : anchor.nextElementSibling;
    if (adjacent !== panel) anchor.insertAdjacentElement(placement.before ? 'beforebegin' : 'afterend', panel);
    const rect = anchor.getBoundingClientRect();
    const parent = panel.parentElement;
    const parentRect = parent.getBoundingClientRect();
    const parentStyle = getComputedStyle(parent);
    const contentLeft = parentRect.left + (parseFloat(parentStyle.borderLeftWidth) || 0) + (parseFloat(parentStyle.paddingLeft) || 0);
    panel.style.width = `${rect.width}px`;
    panel.style.marginLeft = `${Math.max(0, rect.left - contentLeft)}px`;
    panel.style.marginRight = '0';
  }
  function ensureOmniJobProgress(){
    const heading=omniHeadingDraft();
    const progressLabel=heading.documentType==='quote'?'Quote progress':'Job progress';
    let panel=document.getElementById('lc-omni-job-progress');
    if(!['sales-order','quote'].includes(heading.documentType)||!/^NZSO-\d+[A-Z]?$/.test(heading.orderId)){panel?.remove();return null;}
    if(panel&&panel.dataset.order!==heading.orderId){panel.remove();panel=null;}
    const placement=omniJobProgressPlacement(heading);
    if(!placement)return panel;
    if(panel){panel.shadowRoot.querySelector('.head strong').textContent=progressLabel;panel.shadowRoot.querySelector('.steps').setAttribute('aria-label',progressLabel);alignOmniJobProgress(panel,placement);return panel;}
    panel=document.createElement('section');panel.id='lc-omni-job-progress';panel.dataset.order=heading.orderId;panel.style.cssText='display:block;position:relative;top:auto;left:auto;right:auto;bottom:auto;float:none;clear:both;box-sizing:border-box;min-width:0;margin:12px 0 18px;max-width:100%;';
    const shadow=panel.attachShadow({mode:'open'});
    shadow.innerHTML=`<style>:host{font:12px Arial,sans-serif;color:#29434b}*{box-sizing:border-box}.strip{background:white;border-top:1px solid #d5e3e6;border-bottom:1px solid #d5e3e6;padding:14px 16px}.head{display:flex;justify-content:space-between;gap:12px;align-items:center;margin-bottom:14px}.head strong{font-size:14px}.steps{display:grid;grid-template-columns:repeat(11,minmax(0,1fr));list-style:none;margin:0;padding:0}.step{position:relative;text-align:center;min-width:0;padding:0 2px;font-size:11px}.step:before{content:'';position:absolute;top:12px;left:0;right:0;height:2px;background:#dce6e9}.step:first-child:before{left:50%}.step:last-child:before{right:50%}.dot{position:relative;display:flex;align-items:center;justify-content:center;width:26px;height:26px;margin:0 auto 8px;border:2px solid #cad8dd;border-radius:50%;background:white;font-size:14px;font-weight:700}.label{display:block;min-height:28px;overflow-wrap:anywhere}.state{display:block;font-size:10px;color:#6d8189;line-height:1.4;overflow-wrap:anywhere}.done .dot{background:#26805b;border-color:#26805b;color:white}.done:before{background:#83bda1}.done .state{color:#26704e}.active .dot{border-color:#00889f;box-shadow:0 0 0 4px #e2f3f6}.waiting .dot,.partial .dot{border-color:#d09a31;background:#fff4dd;color:#986b18}.skip .dot{background:#f0f4f5;border-color:#dce6e9}.foot{display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-top:12px;font-size:11px;color:#637b83}.next{font-weight:600;color:#29434b;margin-left:auto;text-align:right;overflow-wrap:anywhere;max-width:100%}@media(max-width:700px){.steps{grid-template-columns:repeat(4,minmax(0,1fr));row-gap:16px}.step:nth-child(4n):before{right:50%}.step:nth-child(4n+1):before{left:50%}.label{min-height:0;margin-bottom:5px}}</style><div class="strip"><div class="head"><strong>${progressLabel}</strong></div><ol class="steps" aria-label="${progressLabel}"></ol><div class="foot"><span class="updated" role="status">Loading ${progressLabel.toLowerCase()}...</span><span class="next"></span></div></div>`;
    shadow.querySelector('style').textContent += '.steps{grid-template-columns:repeat(var(--step-count,11),minmax(0,1fr))}@media(max-width:700px){.steps{grid-template-columns:repeat(4,minmax(0,1fr))}}.strip{container-type:inline-size}@container(max-width:700px){.steps{grid-template-columns:repeat(4,minmax(0,1fr));row-gap:16px}.step:nth-child(4n):before{right:50%}.step:nth-child(4n+1):before{left:50%}.label{min-height:0;margin-bottom:5px}}';
    alignOmniJobProgress(panel,placement);
    if(omniJobProgressCache?.orderNumber===heading.orderId)renderOmniJobProgress(omniJobProgressCache);
    return panel;
  }
  function omniJobProgressStatus(message,orderNumber){
    const panel=ensureOmniJobProgress();if(panel&&panel.dataset.order===orderNumber)panel.shadowRoot.querySelector('.updated').textContent=message;
  }
  function renderOmniJobProgress(progress){
    const panel=ensureOmniJobProgress();if(!panel)return;
    if(!progress){omniJobProgressCache=null;panel.shadowRoot.querySelector('.steps').replaceChildren();panel.shadowRoot.querySelector('.next').textContent='';omniJobProgressStatus('Progress not yet recorded',panel.dataset.order);return;}
    if(progress.orderNumber!==panel.dataset.order||!Array.isArray(progress.steps))return;
    omniJobProgressCache=progress;
    const states=new Set(['done','skip','partial','waiting','active','pending']);
    if(!panel.dataset.drawingStyles){
      panel.shadowRoot.querySelector('style').textContent += '.drawing-uploaded .dot{background:#9edce8;border-color:#00889f;color:#006d80}.drawing-uploaded .state{color:#006d80;font-weight:700}.drawing-upload-link{display:inline-block;margin-top:5px;color:#007c92;font-size:11px;text-decoration:underline}.drawing-upload-link:focus-visible{outline:2px solid #00889f;outline-offset:3px}';
      panel.dataset.drawingStyles='1';
    }
    panel.shadowRoot.querySelector('.steps').style.setProperty('--step-count',String(progress.steps.length));
    const drawingUrl=new URL('/drawings',WORKFLOW_PLANNER_URL);
    drawingUrl.searchParams.set('order',progress.orderNumber);
    panel.shadowRoot.querySelector('.steps').innerHTML=progress.steps.map(step=>`<li class="step ${states.has(step.state)?step.state:'pending'}${step.label==='Drawing'&&['Uploaded','Awaiting approval'].includes(step.status)?' drawing-uploaded':''}" title="${escapeHtml(`${step.label}: ${step.status}`)}"><span class="dot" aria-hidden="true">${step.state==='done'||step.label==='Drawing'&&step.status==='Awaiting approval'?'&#10003;':step.state==='skip'?'&ndash;':step.state==='partial'?'&#9680;':step.state==='waiting'?'!':''}</span><strong class="label">${escapeHtml(step.label)}</strong><span class="state">${escapeHtml(step.status)}</span>${step.label==='Drawing'&&step.status==='Required'?`<a class="drawing-upload-link" href="${escapeHtml(drawingUrl.href)}" target="_blank" rel="noopener noreferrer" aria-label="Upload drawing for ${escapeHtml(progress.orderNumber)}">Upload</a>`:''}</li>`).join('');
    panel.shadowRoot.querySelector('.next').textContent=progress.nextAction||'';
    panel.shadowRoot.querySelector('.drawing-upload-link')?.addEventListener('click',event=>{
      if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
      event.preventDefault();
      openDrawingsPopup(progress.orderNumber);
    });
    panel.shadowRoot.querySelector('.updated').textContent=`Checked ${new Intl.DateTimeFormat('en-NZ',{timeZone:'Pacific/Auckland',hour:'numeric',minute:'2-digit'}).format(new Date())}`;
  }

  function openStaffHelpPopup() {
    const existing = document.getElementById(STAFF_HELP_DIALOG_ID);
    if (existing) { existing.querySelector('button')?.focus(); return; }
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement;
    const dialog = document.createElement('dialog');
    dialog.id = STAFF_HELP_DIALOG_ID;
    dialog.setAttribute('aria-label', 'Living Culture Staff Guide');
    dialog.style.cssText = 'box-sizing:border-box;width:min(1060px,calc(100vw - 24px));height:min(900px,calc(100dvh - 24px));max-width:none;max-height:none;padding:0;border:1px solid #a6bddb;border-radius:6px;background:#fff;color:#172b49;overflow:hidden;box-shadow:0 20px 60px rgba(7,28,58,.3);';
    const style = document.createElement('style');
    style.textContent = `#${STAFF_HELP_DIALOG_ID}[open]{display:flex;flex-direction:column}#${STAFF_HELP_DIALOG_ID}::backdrop{background:rgba(7,28,58,.45)}`;
    const header = document.createElement('div');
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;background:#063b78;color:#fff;font:700 18px Arial,sans-serif;flex-shrink:0;';
    const title = document.createElement('span');
    title.textContent = 'Living Culture Staff Guide';
    const close = document.createElement('button');
    close.type = 'button';
    close.textContent = 'Close';
    close.style.cssText = 'width:80px;min-width:80px;height:34px;flex-shrink:0;padding:0 14px;border:1px solid #fff;border-radius:4px;background:#fff;color:#063b78;font:700 14px Arial,sans-serif;cursor:pointer;';
    close.addEventListener('click', () => dialog.close());
    header.append(title, close);
    const status = document.createElement('div');
    status.textContent = 'Loading staff guide...';
    status.setAttribute('role', 'status');
    status.style.cssText = 'padding:12px 16px;font:14px Arial,sans-serif;';
    const frame = document.createElement('iframe');
    frame.title = 'Living Culture staff reference';
    frame.src = STAFF_GUIDE_URL;
    frame.style.cssText = 'display:block;width:100%;flex:1;min-height:0;border:0;background:#fff;';
    frame.addEventListener('load', () => status.remove(), { once: true });
    const onMessage = event => {
      if (event.source === frame.contentWindow && event.origin === new URL(STAFF_GUIDE_URL).origin && event.data?.type === 'lc-staff-help-close') dialog.close();
    };
    window.addEventListener('message', onMessage);
    dialog.append(style, header, status, frame);
    dialog.addEventListener('click', event => {
      const bounds = dialog.getBoundingClientRect();
      if (event.target === dialog && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)) dialog.close();
    });
    dialog.addEventListener('close', () => {
      window.removeEventListener('message', onMessage);
      document.body.style.overflow = previousOverflow;
      dialog.remove();
      if (previousFocus?.isConnected) previousFocus.focus();
    }, { once: true });
    document.body.appendChild(dialog);
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    close.focus();
  }

  function addStaffUpdatesButton(help) {
    let button = document.getElementById('lc-omni-updates-button');
    if (!button) {
      button = document.createElement('button');
      button.id = 'lc-omni-updates-button';
      button.type = 'button';
      button.textContent = 'Updates';
      button.style.cssText = help.style.cssText;
      try {
        const source = GM_getResourceText('staffUpdatesWidget');
        const widget = new Function('window', source + '\nreturn window.LCUpdatesDropdown;')(window);
        widget.mount(button, {
          base: WORKFLOW_PLANNER_URL.replace(/\/$/, ''), external: true,
          request: () => new Promise((resolve, reject) => GM_xmlhttpRequest({
            method: 'GET', url: new URL('/api/workflow-updates?feed=1', WORKFLOW_PLANNER_URL).href,
            anonymous: false, timeout: 15000,
            headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' },
            onload: response => {
              try {
                if (response.status !== 200) throw new Error('Sign in to Workflow to view updates.');
                const feed = JSON.parse(response.responseText);
                // Omni always shows the staff view; approval tools belong in Workflow.
                resolve({ updates: feed.updates, userId: feed.userId, isAdmin: false });
              } catch (error) { reject(error); }
            },
            onerror: () => reject(new Error('Could not load updates.')),
            ontimeout: () => reject(new Error('Updates request timed out.'))
          }))
        });
      } catch (error) {
        console.warn('[Living Culture] Updates widget could not load', error);
        button.addEventListener('click', () => window.open(new URL('/updates', WORKFLOW_PLANNER_URL).href, '_blank', 'noopener'));
      }
    }
    if (help.nextElementSibling !== button) help.after(button);
  }

  function addStaffHelpButton() {
    if (!isOmniPage()) return;
    const toolsBar = document.getElementById('lc-omni-heading-actions') || document.getElementById(OMNI_TOOLS_BAR_ID);
    if (!toolsBar) return;
    let help = document.getElementById(STAFF_HELP_BUTTON_ID);
    if (help?.tagName !== 'BUTTON') { help?.remove(); help = null; }
    if (!help) {
      help = document.createElement('button');
      help.id = STAFF_HELP_BUTTON_ID;
      help.type = 'button';
      help.addEventListener('click', openStaffHelpPopup);
      help.setAttribute('aria-label', 'Staff Guide');
      help.title = 'Omni instructions and connected workflow guide';
      help.textContent = 'Staff Guide';
      help.style.cssText = 'box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;height:36px;flex:0 0 auto;padding:0 14px;border:1px solid #2563eb;border-radius:4px;background:#2563eb;color:#fff;font:700 14px Arial,sans-serif;text-decoration:none;white-space:nowrap;cursor:pointer;';
    }
    help.style.background = '#2563eb';
    help.style.color = '#fff';
    help.style.borderColor = '#2563eb';
    if (help.parentElement !== toolsBar || (toolsBar.id === 'lc-omni-heading-actions' && toolsBar.firstElementChild !== help)) toolsBar.prepend(help);
    addStaffUpdatesButton(help);
    document.getElementById(STAFF_HELP_BAR_ID)?.remove();
  }

  function openJobsOverviewPopup(currentJob = false) {
    const url = new URL('jobs', WORKFLOW_PLANNER_URL);
    url.searchParams.set('popup', '1');
    const order = hubSpotGateOrderId();
    if (currentJob === true && /^NZSO-\d+[A-Z]?$/i.test(order)) url.searchParams.set('order', order.toUpperCase());
    // A top-level popup preserves Workflow's same-site authenticated session.
    const width = Math.min(900, screen.availWidth || window.innerWidth);
    const height = Math.min(900, screen.availHeight || window.innerHeight);
    const left = Math.round((screen.availLeft || 0) + ((screen.availWidth || width) - width) / 2);
    const top = Math.round((screen.availTop || 0) + ((screen.availHeight || height) - height) / 2);
    const popup = window.open(url.href, '_blank', `popup=yes,width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`);
    if (!popup) {
      window.alert('Please allow popups for go.cin7.com, then click Jobs Overview again.');
      return;
    }
    popup.opener = null;
    popup.focus();
  }

  function addJobsOverviewButton() {
    if (!isOmniPage()) return;
    const toolsBar = document.getElementById(OMNI_TOOLS_BAR_ID);
    if (!toolsBar) return;
    let button = document.getElementById('lc-omni-jobs-overview-button');
    if (!button) {
      button = document.createElement('button');
      button.id = 'lc-omni-jobs-overview-button';
      button.type = 'button';
      button.textContent = 'Jobs Overview';
      button.title = 'Open all jobs overview in a popup';
      button.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;border:1px solid #176e58;border-radius:4px;background:#176e58;color:#fff;font:700 14px Arial,sans-serif;cursor:pointer;';
      button.addEventListener('click', openJobsOverviewPopup);
    }
    if (button.parentElement !== toolsBar) toolsBar.appendChild(button);
  }

  function installOmniOrderSearch() {
    if (!/\/Cloud\/ShoppingCartAdmin\/Orders\/OrdersList\.aspx/i.test(location.pathname) || window.parent !== window) return;
    const add = () => {
      if (document.getElementById('lc-omni-order-search')) return true;
      const reset = Array.from(document.querySelectorAll('button,input[type="button"],input[type="submit"],a'))
        .find(node => isVisible(node) && normalizeLabel(node.value || node.textContent) === 'reset');
      if (!reset?.parentElement) return false;
      const form = document.createElement('form');
      form.id = 'lc-omni-order-search';
      form.setAttribute('role', 'search');
      form.style.cssText = 'display:inline-flex;align-items:center;gap:8px;margin-left:8px;vertical-align:middle;max-width:100%;';
      const input = document.createElement('input');
      input.type = 'search'; input.placeholder = 'Sales order or quote'; input.autocomplete = 'off'; input.setAttribute('aria-label', 'Sales order or quote number');
      input.style.cssText = 'box-sizing:border-box;width:210px;max-width:42vw;height:36px;padding:0 10px;border:1px solid #06346d;border-radius:4px;background:#fff;color:#1f2937;font:14px Arial,sans-serif;';
      const button = document.createElement('button');
      button.type = 'submit'; button.textContent = 'Open'; button.title = 'Open a sales order or quote from your branch';
      button.style.cssText = 'box-sizing:border-box;height:36px;padding:0 16px;border:1px solid #06346d;border-radius:4px;background:#06346d;color:#fff;font:700 14px Arial,sans-serif;cursor:pointer;';
      const status = document.createElement('span');
      status.setAttribute('role', 'status'); status.style.cssText = 'font:13px Arial,sans-serif;color:#9b2c2c;white-space:nowrap;';
      form.append(input, button, status);
      reset.after(form);
      form.addEventListener('submit', event => {
        event.preventDefault();
        const compact = clean(input.value).toUpperCase().replace(/\s+/g, '').replace(/^NZSO-?/, '');
        if (!/^\d+[A-Z]?$/.test(compact)) { status.textContent = 'Enter a valid NZSO number'; input.focus(); return; }
        button.disabled = true; button.textContent = 'Opening…'; status.textContent = '';
        const url = new URL(OMNI_ORDER_SEARCH_API_URL); url.searchParams.set('number', `NZSO-${compact}`);
        GM_xmlhttpRequest({ method:'GET', url:url.href, anonymous:false, timeout:15000, headers:{Accept:'application/json','Cache-Control':'no-cache'},
          onload: response => {
            try {
              const payload = JSON.parse(response.responseText || '{}');
              if (response.status !== 200 || !/^https:\/\/go\.cin7\.com\//i.test(payload.url || '')) throw new Error(payload.error || 'The record could not be opened.');
              location.assign(payload.url);
            } catch (error) { status.textContent = error.message || 'The record could not be opened.'; button.disabled = false; button.textContent = 'Open'; }
          },
          onerror: () => { status.textContent = 'Could not search. Please retry.'; button.disabled = false; button.textContent = 'Open'; },
          ontimeout: () => { status.textContent = 'Search timed out. Please retry.'; button.disabled = false; button.textContent = 'Open'; }
        });
      });
      return true;
    };
    if (add()) return;
    const observer = new MutationObserver(() => { if (add()) observer.disconnect(); });
    observer.observe(document.documentElement, { childList:true, subtree:true });
    window.setTimeout(() => observer.disconnect(), 15000);
  }

  const OMNI_LIST_SYNC_CACHE_PREFIX = 'lc-omni-list-sync-v1:';
  const omniListSyncQueue = [];
  let omniListSyncActive = false;
  let omniListScanTimer = null;

  function omniListHeaderKey(value) {
    return clean(value).toLowerCase().replace(/[^a-z0-9]+/g, '');
  }

  function omniListMoney(value) {
    const match = clean(value).replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
    const amount = match ? Number(match[0]) : NaN;
    return Number.isFinite(amount) ? amount : null;
  }

  function omniListRowSnapshots() {
    const snapshots = [];
    for (const table of document.querySelectorAll('table')) {
      const rows = Array.from(table.querySelectorAll('tr')).filter(row => row.closest('table') === table);
      const header = rows.find(row => {
        const keys = Array.from(row.children, cell => omniListHeaderKey(cell.textContent));
        return keys.includes('ref') && keys.some(key => key === 'totalincl' || key === 'total')
          && keys.some(key => key === 'paid' || key === 'payment');
      });
      if (!header) continue;
      const keys = Array.from(header.children, cell => omniListHeaderKey(cell.textContent));
      const index = (...names) => keys.findIndex(key => names.includes(key));
      const refIndex = index('ref', 'reference');
      const totalIndex = index('totalincl', 'totalincludingtax', 'total');
      const paidIndex = index('paid', 'payment');
      const stageIndex = index('stage');
      const statusIndex = index('cin7status', 'status');
      const branchIndex = index('branch');
      const createdByIndex = index('createdby', 'salesrep');
      for (const row of rows.slice(rows.indexOf(header) + 1)) {
        if (row.children.length <= Math.max(refIndex, totalIndex, paidIndex)) continue;
        const cell = position => position >= 0 ? clean(row.children[position]?.textContent) : '';
        const orderNumber = cell(refIndex).toUpperCase().match(/NZSO-\d+[A-Z]?/)?.[0];
        if (!orderNumber) continue;
        const total = omniListMoney(cell(totalIndex));
        const paidMatch = cell(paidIndex).match(/\bPAID\s*:?\s*(\d+(?:\.\d+)?)\s*%/i);
        const paidPercent = paidMatch ? Math.max(0, Math.min(100, Number(paidMatch[1]))) : null;
        const paidAmount = total !== null && paidPercent !== null ? Math.round(total * paidPercent) / 100 : undefined;
        const balanceDue = total !== null && paidAmount !== undefined ? Math.max(0, Math.round((total - paidAmount) * 100) / 100) : undefined;
        const stage = cell(stageIndex) || cell(statusIndex);
        const dispatched = /\bdispatched\b/i.test(stage);
        const payload = {
          orderNumber,
          documentType: 'sales-order',
          syncSource: 'omni-list-page',
          sourceUrl: location.href,
          stage: stage || undefined,
          branch: cell(branchIndex) || undefined,
          salesRep: cell(createdByIndex) || undefined,
          total: total ?? undefined,
          fullyDispatched: dispatched || undefined,
          paid: paidPercent === null ? undefined : paidPercent >= 99.99,
          paidAmount,
          balanceDue,
          paymentStatus: paidPercent === null ? undefined : paidPercent >= 99.99 ? 'PAID' : paidPercent > 0 ? 'PART PAID' : 'UNPAID'
        };
        snapshots.push(payload);
      }
    }
    return snapshots;
  }

  function runOmniListSyncQueue() {
    if (omniListSyncActive || !omniListSyncQueue.length) return;
    omniListSyncActive = true;
    const item = omniListSyncQueue.shift();
    const headers = { 'Content-Type':'application/json' };
    if (API_KEY) headers.Authorization = `Bearer ${API_KEY}`;
    const finish = success => {
      if (success) {
        try { sessionStorage.setItem(item.cacheKey, item.digest); } catch {}
      }
      omniListSyncActive = false;
      window.setTimeout(runOmniListSyncQueue, 250);
    };
    try {
      GM_xmlhttpRequest({
        method:'POST', url:OMNI_ORDER_SYNC_API_URL, headers,
        data:JSON.stringify({ ...item.payload, includeProgress:true }), timeout:20000,
        onload:response => finish(response.status >= 200 && response.status < 300),
        onerror:() => finish(false), ontimeout:() => finish(false)
      });
    } catch { finish(false); }
  }

  function scanOmniOrderList() {
    if (!/\/Cloud\/ShoppingCartAdmin\/Orders\/OrdersList\.aspx/i.test(location.pathname) || window.parent !== window) return;
    for (const payload of omniListRowSnapshots()) {
      const digest = JSON.stringify(payload);
      const cacheKey = `${OMNI_LIST_SYNC_CACHE_PREFIX}${payload.orderNumber}`;
      let cached = '';
      try { cached = sessionStorage.getItem(cacheKey) || ''; } catch {}
      if (cached === digest || omniListSyncQueue.some(item => item.cacheKey === cacheKey && item.digest === digest)) continue;
      omniListSyncQueue.push({ payload, digest, cacheKey });
    }
    runOmniListSyncQueue();
  }

  function installOmniOrderListSync() {
    if (!/\/Cloud\/ShoppingCartAdmin\/Orders\/OrdersList\.aspx/i.test(location.pathname) || window.parent !== window) return;
    const schedule = () => {
      window.clearTimeout(omniListScanTimer);
      omniListScanTimer = window.setTimeout(scanOmniOrderList, 500);
    };
    schedule();
    new MutationObserver(schedule).observe(document.documentElement, { childList:true, subtree:true, characterData:true });
    window.setInterval(() => { if (document.visibilityState === 'visible') scanOmniOrderList(); }, 30000);
  }

  function installOmniDetailBackfill() {
    if (!/\/Cloud\/ShoppingCartAdmin\/Orders\/OrdersList\.aspx/i.test(location.pathname) || window.parent !== window) return;
    const owner = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const lockKey = 'lc-omni-backfill-lock-v1';
    const resultKey = 'lc-omni-backfill-result-v1';
    const failed = new Set();
    let activeTab = null;
    let activeOrder = '';
    let activeTimer = null;
    let retryTimer = null;
    let queueFailures = 0;
    let stopped = true;
    const status = () => {
      let node = document.getElementById('lc-omni-backfill-status');
      if (!node) {
        node = document.createElement('span');
        node.id = 'lc-omni-backfill-status';
        node.style.cssText = 'font:12px Arial,sans-serif;color:#4b5563;white-space:nowrap;';
        (document.getElementById('lc-omni-order-search') || document.body)?.appendChild(node);
      }
      return node;
    };
    const control = () => {
      let button = document.getElementById('lc-omni-backfill-control');
      if (!button) {
        button = document.createElement('button');
        button.id = 'lc-omni-backfill-control';
        button.type = 'button';
        button.style.cssText = 'margin-left:8px;padding:5px 9px;border:1px solid #0b3b76;border-radius:5px;background:#fff;color:#0b3b76;font:600 12px Arial,sans-serif;cursor:pointer;';
        status().insertAdjacentElement('afterend', button);
      }
      return button;
    };
    const ownsLock = () => {
      try {
        const current = JSON.parse(localStorage.getItem(lockKey) || '{}');
        if (current.owner && current.owner !== owner && Number(current.expiresAt) > Date.now()) return false;
        localStorage.setItem(lockKey, JSON.stringify({ owner, expiresAt:Date.now() + 120000 }));
        return true;
      } catch { return true; }
    };
    const release = () => {
      stopped = true;
      window.clearTimeout(activeTimer);
      window.clearTimeout(retryTimer);
      try { activeTab?.close?.(); } catch {}
      activeTab = null;
      activeOrder = '';
      control().textContent = 'Start background sync';
      try { const current = JSON.parse(localStorage.getItem(lockKey) || '{}'); if (current.owner === owner) localStorage.removeItem(lockKey); } catch {}
    };
    const retryQueue = reason => {
      if (stopped) return;
      queueFailures += 1;
      const delay = Math.min(60000, 10000 * queueFailures);
      status().textContent = `Background sync: ${reason}; retrying in ${Math.round(delay / 1000)}s`;
      window.clearTimeout(retryTimer);
      retryTimer = window.setTimeout(requestQueue, delay);
    };
    const requestQueue = () => {
      if (stopped || !ownsLock()) return;
      status().textContent = 'Background sync: checking…';
      GM_xmlhttpRequest({ method:'GET', url:OMNI_BACKFILL_QUEUE_API_URL, anonymous:false, timeout:45000,
        headers:{ Accept:'application/json', 'Cache-Control':'no-cache' },
        onload:response => {
          if (stopped) return;
          if (response.status !== 200) {
            let message = 'temporarily unavailable';
            try { message = JSON.parse(response.responseText || '{}').error || message; } catch {}
            if (response.status === 401 || response.status === 403) { status().textContent = `Background sync: ${message}`; release(); return; }
            retryQueue(message); return;
          }
          queueFailures = 0;
          let payload;
          try { payload = JSON.parse(response.responseText || '{}'); } catch { status().textContent = 'Background sync response error'; release(); return; }
          const items = Array.isArray(payload.items) ? payload.items.filter(item => item && !failed.has(item.orderNumber) && /^https:\/\/go\.cin7\.com\//i.test(item.url || '')) : [];
          if (!items.length) { status().textContent = failed.size ? `Background sync paused; ${failed.size} could not load` : 'Background sync complete'; release(); return; }
          process(items, Number(payload.remaining) || items.length);
        },
        onerror:() => retryQueue('connection failed'),
        ontimeout:() => retryQueue('service timed out')
      });
    };
    const process = (items, remaining) => {
      if (stopped || !ownsLock()) return;
      const item = items.shift();
      if (!item) { window.setTimeout(requestQueue, 10000); return; }
      activeOrder = item.orderNumber;
      status().textContent = `Background sync: ${activeOrder} (${remaining} remaining)`;
      const url = new URL(item.url); url.searchParams.set('lcBackfill', '1');
      try { activeTab = GM_openInTab(url.href, { active:false, insert:true, setParent:true }); }
      catch { failed.add(activeOrder); activeOrder = ''; window.setTimeout(() => process(items, Math.max(0, remaining - 1)), 10000); return; }
      window.clearTimeout(activeTimer);
      activeTimer = window.setTimeout(() => {
        try { activeTab?.close?.(); } catch {}
        failed.add(activeOrder); activeOrder = '';
        process(items, Math.max(0, remaining - 1));
      }, 60000);
    };
    window.addEventListener('storage', event => {
      if (event.key !== resultKey || !activeOrder || stopped) return;
      let result;
      try { result = JSON.parse(event.newValue || '{}'); } catch { return; }
      if (result.orderNumber !== activeOrder || result.ok !== true) return;
      window.clearTimeout(activeTimer);
      try { activeTab?.close?.(); } catch {}
      activeOrder = '';
      // Eight or fewer orders per minute keeps HubSpot below its write limit.
      window.setTimeout(requestQueue, 8000);
    });
    window.addEventListener('beforeunload', release, { once:true });
    status().textContent = 'Background sync paused';
    control().textContent = 'Start background sync';
    control().addEventListener('click', () => {
      if (!stopped) {
        release();
        status().textContent = 'Background sync paused';
        return;
      }
      stopped = false;
      queueFailures = 0;
      failed.clear();
      control().textContent = 'Pause background sync';
      requestQueue();
    });
  }

  function openDrawingsPopup(order) {
    const url = new URL('/drawings', WORKFLOW_PLANNER_URL);
    if (/^NZSO-\d+[A-Z]?$/i.test(order || '')) url.searchParams.set('order', order.toUpperCase());
    const width = Math.min(800, screen.availWidth || window.innerWidth);
    const height = Math.min(760, screen.availHeight || window.innerHeight);
    const left = Math.round((screen.availLeft || 0) + ((screen.availWidth || width) - width) / 2);
    const top = Math.round((screen.availTop || 0) + ((screen.availHeight || height) - height) / 2);
    const drawings = window.open(url.href, '_blank', `popup=yes,width=${width},height=${height},left=${left},top=${top},resizable=yes,scrollbars=yes`);
    if (!drawings) {
      window.alert('Please allow popups for go.cin7.com, then click Drawings again.');
      return;
    }
    drawings.opener = null;
    drawings.focus();
  }

  function addDrawingsButton() {
    if (!isOmniPage()) return;
    const existing = document.getElementById('lc-omni-drawings-button');
    if (omniHeadingDraft().documentType !== 'sales-order') {
      existing?.remove();
      return;
    }
    const toolsBar = document.getElementById(OMNI_TOOLS_BAR_ID);
    if (!toolsBar) return;
    let button = existing;
    if (!button) {
      button = document.createElement('button');
      button.id = 'lc-omni-drawings-button';
      button.type = 'button';
      button.textContent = 'Drawings';
      button.title = 'Open job drawings, uploads and signed approvals';
      button.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;border:1px solid #00889f;border-radius:4px;background:#00889f;color:#fff;font:700 14px Arial,sans-serif;cursor:pointer;';
      button.addEventListener('click', () => openDrawingsPopup(omniHeadingDraft().orderId));
    }
    if (button.parentElement !== toolsBar) toolsBar.appendChild(button);
  }

  function openIssueReportPopup() {
    const heading = omniHeadingDraft();
    const url = new URL('issue-report.html', WORKFLOW_PLANNER_URL);
    const parent = document.getElementById('lc-omni-report-issue')?.parentElement;
    const nativeHeading = parent?.id === 'lc-omni-heading-actions' ? parent.parentElement : parent;
    const order = nativeHeading ? extractOrderId(issueReportHeadingText(nativeHeading)) : heading.orderId;
    url.searchParams.set('order', /^NZSO-\d+[A-Z]?$/i.test(order) ? order : '');
    const customer = heading.customerName || readOmniControlByLabel('Selected Customer') || readValueNearLabel('Selected Customer') || readOmniControlByLabel('Customer') || readValueNearLabel('Customer');
    url.searchParams.set('customer', clean(customer));
    url.searchParams.set('sourceUrl', location.href);
    const popup = window.open(url.href, '_blank', 'popup=yes,width=620,height=720,resizable=yes,scrollbars=yes');
    if(!popup){window.alert('Please allow popups for go.cin7.com, then click Report Issue again.');return;}
    popup.opener = null;
    popup.focus();
  }

  function issueReportHeadingText(node) {
    return clean(Array.from(node.childNodes).filter(child => !child.id?.startsWith('lc-')).map(child => child.textContent || '').join(' '));
  }

  function addIssueReportButton() {
    if(!isOmniPage()) return;
    const draft = omniHeadingDraft();
    let button = document.getElementById('lc-omni-report-issue');
    const matches = node => {
      const text=issueReportHeadingText(node), order=extractOrderId(text);
      if (!/^(?:Edit|New)\s+(?:Quote|Sales Order)\b/i.test(text) || text.length>=350) return false;
      // When an NZSO is present, only its exact document title is eligible. This
      // prevents the expanded Omni navigation's "New Quote" item becoming the
      // anchor for the Staff Guide, Warranty and Report Issue buttons.
      if (draft.orderId) return order===draft.orderId;
      // A genuinely new quote has no NZSO yet. Omni sometimes renders its page
      // title as a plain div, so accept that title while explicitly excluding
      // similarly named navigation links and menu items.
      return !order
        && !node.closest('nav,aside,[role="navigation"],#omni-navigation,.navigation,.sidebar,.side-menu')
        && !node.matches('a,button,[role="link"],[role="menuitem"]');
    };
    const candidates = Array.from(document.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"],div,span,td'))
      .filter(node => !node.closest('#lc-omni-job-progress') && isVisible(node) && matches(node) && !Array.from(node.children).some(matches));
    const heading = candidates.find(node => node.matches('h1,h2,h3,h4,h5,h6,[role="heading"]')) || candidates[0];
    if(!heading){document.getElementById('lc-omni-heading-actions')?.remove();button?.remove();return;}
    if(!button){
      button = document.createElement('button');button.id = 'lc-omni-report-issue';button.type = 'button';
      button.textContent = 'Report Issue';button.title = 'Report any issue or error affecting Living Culture: sales, quotes, orders, stock, suppliers, production, assembly, products, delivery, installation, customer service, systems or internal processes';
      button.style.cssText = 'box-sizing:border-box;display:inline-flex;flex:0 0 auto;vertical-align:middle;align-items:center;height:36px;padding:7px 12px;border:1px solid #b85130;border-radius:4px;background:#fff0e9;color:#933c22;font:700 14px Arial,sans-serif;white-space:nowrap;cursor:pointer;';
      button.addEventListener('click', openIssueReportPopup);
    }
    heading.style.display = 'flex';heading.style.alignItems = 'center';heading.style.flexWrap = 'wrap';heading.style.gap = '8px 16px';heading.style.width = '100%';
    let actions = document.getElementById('lc-omni-heading-actions');
    if (!actions) {
      actions = document.createElement('span');actions.id = 'lc-omni-heading-actions';
      actions.style.cssText = 'display:inline-flex;flex-wrap:wrap;align-items:center;justify-content:flex-end;gap:8px;margin-left:auto;max-width:100%;';
    }
    if(actions.parentElement !== heading) heading.appendChild(actions);
    if(button.parentElement !== actions || actions.lastElementChild !== button) actions.appendChild(button);
  }

  function runButtonPass() {
    buttonPassScheduled = false;
    lastButtonPassAt = Date.now();
    // Our own toolbar changes must not trigger another full native-form scan.
    omniDomObserver?.disconnect();
    try {
      ensureOmniJobProgress();
      ensureDeliveryBillingCopy();
      ensureOmniShowroomDelivery();
      finishOmniConversionNavigation();
      observeOmniLayout();
      addCustomerPhotosButton();
      addButton();
      addHubSpotButton();
      applyHubSpotPrerequisiteGate();
      addQuoteReviewButton();
      addQuotePdfButton();
      addOmniProFormaButton();
      addCloneQuoteButton();
      applyHubSpotApprovalGate();
      addJobsOverviewButton();
      addDrawingsButton();
      addIssueReportButton();
      addStaffHelpButton();
      layoutOmniWorkflowButtons();
      scheduleOmniWorkflowSync();
    } finally {
      omniDomObserver?.observe(document.documentElement, { childList:true, subtree:true });
    }
  }

  function scheduleButtonPass() {
    if (buttonPassScheduled) return;
    buttonPassScheduled = true;
    const delay = Math.max(0, 200 - (Date.now() - lastButtonPassAt));
    if (delay) window.setTimeout(() => window.requestAnimationFrame(runButtonPass), delay);
    else window.requestAnimationFrame(runButtonPass);
  }

  function boot() {
    const workerHandoff = quotePdfWorkerHandoff();
    const isReceiptWorkerPage = workerHandoff?.requestId
      && (workerHandoff.template === 'receipt' || workerHandoff.template === 'invoice')
      && !new URL(location.href).searchParams.has('lcQuotePdfWorker');
    if (/\/Cloud\/ShoppingCartAdmin\//i.test(location.pathname) || isReceiptWorkerPage) {
      if (window.parent !== window) return;
      if (typeof lcAllInOne === 'undefined' || !lcAllInOne) installOmniOrderSearch();
      installOmniOrderListSync();
      if (!isReceiptWorkerPage || /\/Cloud\/ShoppingCartAdmin\//i.test(location.pathname)) {
        continueConvertToSalesOrderFromAdmin();
        continueCloneQuoteFromAdmin();
      }
      continueQuotePdfFromAdmin();
      return;
    }
    if (continueQuotePdfFromEditWorker()) return;
    if (continueQuotePdfFromEditFrame()) return;
    continueSaveClonedQuote();
    installOmniInvoiceDateHooks();
    installOmniWorkflowGateIdentity();
    installHubSpotPrerequisiteHooks();
    if (isOmniPage() && window.parent === window) {
      installOmniWorkflowChangeHooks();
      setTimeout(checkOmniShowroomCollection, 1500);
      setInterval(checkOmniShowroomCollection, 10000);
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkOmniShowroomCollection(); });
    }
    if (isOmniPage()) document.getElementById('lc-omni-hubspot-shortcut-button')?.remove();
    ensureDelegatedClickHandler();
    void loadRepOptions();
    setTimeout(() => { void linkExistingCustomerAlbumToQuote(); }, 2000);
    scheduleButtonPass();
    setTimeout(scheduleButtonPass, 500);
    setTimeout(scheduleButtonPass, 1500);
    setTimeout(scheduleButtonPass, 3000);
    setTimeout(scheduleButtonPass, 6000);
    if (isOmniPage()) {
      document.addEventListener('click', (event) => {
        const target = event.target instanceof Element ? event.target.closest('button, a, input[type="button"], input[type="submit"]') : null;
        const label = normalizeLabel(target?.value || target?.textContent || '');
        if (!/^(?:save|save & email|save back to list|save to admin|approve|approve & email|approve back to list)$/.test(label)) return;
        lastOmniOrderSyncDigest = '';
        scheduleOmniWorkflowSync(1800, true);
        window.setTimeout(() => scheduleOmniWorkflowSync(300, true), 4500);
      }, true);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }

  hookNetworkForProductLines();

  omniDomObserver = new MutationObserver((records) => {
    if (!document.body) return;
    if (records.some(record => !record.target.closest?.(`#${CUSTOMER_PHOTOS_ACTIONS_ID}, #${OMNI_TOOLS_BAR_ID}, #${STAFF_HELP_BAR_ID}, #${STAFF_HELP_DIALOG_ID}, #${OVERLAY_ID}`))) {
      window.clearTimeout(omniDomObserver.lcPassTimer);
      omniDomObserver.lcPassTimer = window.setTimeout(scheduleButtonPass, 300);
    }
  });
  omniDomObserver.observe(document.documentElement, { childList: true, subtree: true });
  if (isOmniPage() && document.body) scheduleButtonPass();

  window.addEventListener('resize', scheduleButtonPass);
})();
