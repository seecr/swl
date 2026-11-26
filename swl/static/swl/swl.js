/* begin license *
 *
 * "SWL"(Seecr Web Lib) makes developing webbased apps easier
 *
 * Copyright (C) 2024-2026 Seecr (Seek You Too B.V.) https://seecr.nl
 *
 * This file is part of "Seecr Web Lib"
 *
 * "Seecr Web Lib" is licensed under the MIT License; see the LICENSE file.
 * SPDX-License-Identifier: MIT
 *
 * end license */

/*
 * SWL on top of htmx 4.
 *
 * htmx issues the requests (hx-post, hx-trigger, hx-vals, hx-confirm, ...) and swaps the
 * <hx-partial> elements of an SWL response into the page. This module handles the SWL events that
 * the server sends in the HX-Trigger header (see swl/responses.py) and adds:
 *  - the SWL dialog for hx-confirm and for errors,
 *  - error reporting for failed requests,
 *  - rehydrating placeholders ("swl-refresh"),
 *  - data-swl-validate, and the "placeholder" / event_x / event_y request parameters.
 *
 * Everything is set up once, on document, when this module is loaded.
 */

import { _get } from "./lang.js"
import { _icon } from "./icons.js"

const REFRESH_EVENT = "swl-refresh";
const FORM_ELEMENTS = "button, input, select, textarea, form";

/* ---------------------------------------------------------------- utilities */

function _call_function(name, ...args) {
    let fn = window[name];
    if (typeof fn !== "function") {
        console.error("SWL: function not found: " + name);
        ui.error(_get("error_unknown_function") + ": " + name);
        return undefined;
    }
    try {
        return fn(...args);
    } catch (error) {
        console.error("SWL: error in function " + name, error);
        ui.error(_get("error_function_failed") + ": " + name);
        return undefined;
    }
}

function _as_list(value) {
    if (value === undefined || value === null) {
        return [];
    }
    return Array.isArray(value) ? value : [value];
}

function _set_values(body, values) {
    for (let [key, value] of Object.entries(values || {})) {
        body.delete(key);
        for (let each of _as_list(value)) {
            if (each !== null && each !== undefined) {
                body.append(key, each);
            }
        }
    }
}

/* Add the values of a form, a form field, or the named fields inside an element. */
function _add_fields(body, node) {
    if (node instanceof HTMLFormElement) {
        for (let [key, value] of new FormData(node)) {
            body.append(key, value);
        }
        return;
    }
    let fields = node.matches("[name]") ? [node] : node.querySelectorAll("[name]");
    for (let field of fields) {
        if (field.disabled || field.matches("button") || (["checkbox", "radio"].includes(field.type) && !field.checked)) {
            continue;
        }
        if (field.type === "select-multiple") {
            for (let option of field.selectedOptions) {
                body.append(field.name, option.value);
            }
        } else {
            body.append(field.name, field.value);
        }
    }
}

function _on(event_name, handler, capture = false) {
    document.addEventListener(event_name, handler, capture);
}

/* ---------------------------------------------------------------- dialog */

/* The SWL dialog (swl/dialog.j2): a native <dialog> for confirmations and messages. */
function _dialog() {
    return document.querySelector("dialog.swl-dialog") ?? document.querySelector(".swl-dialog");
}

// icon: a name of an SWL icon (icons.js), state: swl-icon-warning, -danger or -info
function _show_dialog(icon, state, title, message, buttons, on_escape) {
    let dialog = _dialog();
    if (!dialog) {
        console.error("SWL: dialog not found; message: " + message);
        return null;
    }
    for (let elem of dialog.querySelectorAll("[data-swl-lang-key]")) {
        elem.textContent = _get(elem.dataset.swlLangKey);
    }
    let icon_elem = dialog.querySelector(".swl-dialog-header h5 i");
    if (icon_elem) {
        icon_elem.className = `${_icon(icon)} swl-icon ${state}`;
    }
    let title_elem = dialog.querySelector(".swl-dialog-header h5 span");
    if (title_elem && title !== null) {
        title_elem.textContent = title;
    }
    let message_elem = dialog.querySelector("#swl-dialog-msg");
    if (message_elem) {
        message_elem.textContent = message ?? "";
    }
    let close = () => dialog.close ? dialog.close() : (dialog.style.display = "none");
    for (let button of dialog.querySelectorAll("button")) {
        button.style.display = "none";
        button.onclick = null;
    }
    let first = null;
    for (let [selector, on_click] of Object.entries(buttons)) {
        let button = dialog.querySelector(selector);
        if (button) {
            button.style.display = "";
            button.onclick = () => { close(); on_click(); };
            first = first ?? button;
        }
    }
    // Escape answers like the first button (No, Ok)
    dialog.oncancel = (e) => { e.preventDefault(); close(); on_escape(); };
    if (dialog.showModal) {
        if (!dialog.open) {
            dialog.showModal();
        }
    } else {
        dialog.style.display = "block";
    }
    first?.focus();
    return dialog;
}

const ui = {
    confirm: (message) => new Promise((resolve) => {
        let shown = _show_dialog("confirm", "swl-icon-warning", null, message, {
            ".swl-btn-decline": () => resolve(false),
            ".swl-btn-confirm": () => resolve(true),
        }, () => resolve(false));
        if (!shown) {
            resolve(window.confirm(message));
        }
    }),
    error: (message) => _show_dialog("error", "swl-icon-danger", _get("error"), message, {".swl-btn-ok": () => {}}, () => {}),
    info: (message) => _show_dialog("info", "swl-icon-info", _get("info"), message, {".swl-btn-ok": () => {}}, () => {}),
};

/* ---------------------------------------------------------------- modal */

/*
 * The modal (swl/modal.j2) is a native <dialog>. An application that still has its own
 * Bootstrap modal markup with id "swl-modal" (a div.modal) gets the Bootstrap modal instead.
 */
function _modal() {
    return document.getElementById("swl-modal");
}

function _is_native(modal) {
    return modal instanceof HTMLDialogElement;
}

function _modal_is_open(modal) {
    return _is_native(modal) ? modal.open : modal.classList.contains("show");
}

function _bootstrap_modal(modal) {
    return bootstrap.Modal.getOrCreateInstance(modal, {keyboard: false, backdrop: "static"});
}

/* Run methods once the modal is shown; right away when it already is. */
function _call_on_modal_shown(modal, methods) {
    methods = _as_list(methods);
    if (methods.length == 0) {
        return;
    }
    let call_all = () => methods.forEach((method_name) => _call_function(method_name));
    if (_modal_is_open(modal)) {
        call_all();
    } else {
        modal.addEventListener(_is_native(modal) ? "swl-modal-shown" : "shown.bs.modal", call_all, {once: true});
    }
}

function _open_modal(modal, size, scrollable) {
    if (!_is_native(modal)) {
        let dialog = modal.querySelector(".modal-dialog");
        dialog.classList.toggle("modal-dialog-scrollable", scrollable);
        dialog.classList.remove("modal-sm", "modal-lg", "modal-xl");
        dialog.classList.add("modal-" + size);
        _bootstrap_modal(modal).show();
        return;
    }
    modal.classList.remove("swl-modal-sm", "swl-modal-lg", "swl-modal-xl");
    modal.classList.add("swl-modal-" + size);
    modal.classList.toggle("swl-modal-scrollable", scrollable);
    if (!modal.open) {
        modal.showModal();
        modal.dispatchEvent(new CustomEvent("swl-modal-shown"));
    }
}

function _close_modal(modal) {
    if (_is_native(modal)) {
        modal.close();
    } else {
        _bootstrap_modal(modal).hide();
    }
}

/* The modal does not close on Escape (like a form you could lose by accident); use its close button. */
_on("cancel", (e) => {
    if (e.target === _modal()) {
        e.preventDefault();
    }
}, true);

/* A button with data-swl-close (or Bootstrap's data-bs-dismiss="modal") closes the <dialog> it is in. */
_on("click", (e) => {
    let button = e.target.closest?.("[data-swl-close], [data-bs-dismiss=modal]");
    let dialog = button?.closest("dialog");
    if (dialog) {
        dialog.close();
    }
});

/* ---------------------------------------------------------------- SWL response events */

_on("swl-error", (e) => ui.error(e.detail.message || _get("error_server")));

_on("swl-call", (e) => {
    for (let each of e.detail.calls || []) {
        _call_function(each.method, each.kwargs);
    }
});

/* Ask placeholders to reload; context is added to the request (see htmx:config:request below). */
_on("swl-rehydrate", (e) => {
    for (let [id, context] of Object.entries(e.detail.placeholders || {})) {
        rehydrate(id, context);
    }
});

/* Store how a placeholder reloads itself: on the element, as hx-post and hx-vals. */
_on("swl-recipe", (e) => {
    for (let [id, recipe] of Object.entries(e.detail.recipes || {})) {
        let elem = document.getElementById(id);
        if (!elem) {
            continue;
        }
        elem.setAttribute("hx-post", recipe.action);
        elem.setAttribute("hx-vals", JSON.stringify(recipe.context || {}));
        if (!elem.hasAttribute("hx-trigger")) {
            elem.setAttribute("hx-trigger", REFRESH_EVENT);
        }
        htmx.process(elem);
    }
});

_on("swl-reset-form", (e) => {
    let form = e.target.form || e.target.closest?.("form");
    form?.reset();
});

_on("swl-session-store", (e) => {
    for (let [key, value] of Object.entries(e.detail.values || {})) {
        window.sessionStorage.setItem(key, JSON.stringify(value));
    }
});

_on("swl-modal-open", (e) => {
    let modal = _modal();
    if (!modal) {
        ui.error("Modal dialog not found.");
        return;
    }
    _open_modal(modal, e.detail.size || "lg", e.detail.scrollable == true);
});

_on("swl-modal-call", (e) => {
    let modal = _modal();
    if (modal) {
        _call_on_modal_shown(modal, e.detail.calls);
    }
});

_on("swl-modal-close", () => {
    let modal = _modal();
    if (modal) {
        _close_modal(modal);
    }
});

/* The context menu (swl/contextmenu.j2) is a popover: a click outside it or Escape closes it. */
_on("swl-contextmenu", (e) => {
    let menu = document.getElementById("swl-contextmenu");
    if (!menu) {
        ui.error("Context dialog not found.");
        return;
    }
    // x and y are page coordinates; the popover is positioned in the viewport
    let left = e.detail.x - window.scrollX - 8;
    let top = e.detail.y - window.scrollY - 8;
    if (menu.matches(":popover-open")) {
        menu.hidePopover();
    }
    Object.assign(menu.style, {left: left + "px", top: top + "px"});
    menu.showPopover();
    // keep it inside the window
    let rect = menu.getBoundingClientRect();
    if (rect.right > window.innerWidth) {
        menu.style.left = Math.max(0, window.innerWidth - rect.width - 4) + "px";
    }
    if (rect.bottom > window.innerHeight) {
        menu.style.top = Math.max(0, window.innerHeight - rect.height - 4) + "px";
    }
    let hide = () => { if (menu.matches(":popover-open")) menu.hidePopover(); };
    menu.onmouseleave = hide;
    menu.onclick = (click) => { if (click.target.closest("button, a")) hide(); };
});

/*
 * The help balloon (swl/info.j2): a popover opened by its (i) button (popovertarget), so the
 * browser opens and closes it (a click elsewhere, Escape). Here it is placed: below the
 * button, above it when there is no room below, and always inside the window. It stays
 * invisible until placed (data-swl-placed), so it never flashes in a corner. The colour panel
 * (color_input) is placed the same way.
 */
const INFO_GAP = 6;
const INFO_EDGE = 8;

function place_info(text) {
    let button = document.querySelector(`[popovertarget="${CSS.escape(text.id)}"]`);
    if (!button) {
        return;
    }
    let b = button.getBoundingClientRect();
    let t = text.getBoundingClientRect();
    // the colour panel opens like a menu, from the button's left edge; a balloon is centred
    let left = text.matches(".swl-color-panel") ? b.left : b.left + b.width / 2 - t.width / 2;
    left = Math.max(INFO_EDGE, Math.min(left, window.innerWidth - t.width - INFO_EDGE));
    let top = b.bottom + INFO_GAP;
    if (top + t.height > window.innerHeight - INFO_EDGE && b.top - INFO_GAP - t.height >= INFO_EDGE) {
        top = b.top - INFO_GAP - t.height;
    }
    Object.assign(text.style, {left: left + "px", top: top + "px"});
    text.setAttribute("data-swl-placed", "");
}

const PLACED_POPOVERS = ".swl-info-text, .swl-color-panel";

document.addEventListener("toggle", (e) => {
    if (!e.target.matches?.(PLACED_POPOVERS)) {
        return;
    }
    if (e.newState === "open") {
        place_info(e.target);
    } else {
        e.target.removeAttribute("data-swl-placed");
    }
}, true);  // toggle does not bubble

/* scrolling (the page, a modal's body) or resizing moves the button: the balloon goes along */
function _place_open_infos() {
    for (let text of document.querySelectorAll(`:is(${PLACED_POPOVERS}):popover-open`)) {
        place_info(text);
    }
}
document.addEventListener("scroll", _place_open_infos, true);
window.addEventListener("resize", _place_open_infos);

/*
 * The colour field (color_input in swl/inputs.j2): a hidden input with "#rrggbb", a button
 * that shows it and opens the panel (a popover, placed like the help balloon), with colours
 * to click, perhaps "No colour", and red/green/blue fields for a colour of one's own. Choosing sets the hidden input
 * and sends it input and change events, as if one had typed in it. The red/green/blue fields
 * have no name; their own events stay here, so a form that listens for changes only hears
 * the hidden input.
 */
const COLOR_RE = /^#[0-9a-f]{6}$/;
const COLOR_COLUMNS = 6;

function _color_parts(field) {
    let panel = field.querySelector(".swl-color-panel");
    return {
        input: field.querySelector('input[type="hidden"]'),
        button: field.querySelector(".swl-color-button"),
        panel: panel,
        swatches: [...panel.querySelectorAll(".swl-color-swatch")],
        clear: panel.querySelector(".swl-color-clear"),
        channels: [...panel.querySelectorAll(".swl-color-custom input")],
    };
}

function _hex(rgb) {
    return "#" + rgb.map((n) => n.toString(16).padStart(2, "0")).join("");
}

/* shows `value` everywhere in the field; the red/green/blue fields only when asked, so they
 * are not changed under the fingers of someone typing in them */
function _show_color(field, value, channels_too) {
    let parts = _color_parts(field);
    for (let sample of field.querySelectorAll(".swl-color-sample:not(.swl-color-clear *)")) {
        if (value) {
            sample.style.backgroundColor = value;
        } else {
            sample.removeAttribute("style");  // no colour: struck through (swl.css)
        }
    }
    field.querySelector(".swl-color-value").textContent = value;
    for (let swatch of parts.swatches) {
        swatch.setAttribute("aria-pressed", swatch.dataset.swlColor === value ? "true" : "false");
    }
    parts.clear?.setAttribute("aria-pressed", value ? "false" : "true");
    if (channels_too) {
        parts.channels.forEach((channel, i) => {
            channel.value = value ? parseInt(value.slice(1 + 2 * i, 3 + 2 * i), 16) : "";
        });
    }
}

/*
 * Sets the colour of a color_input (the .swl-color element or anything in it) to "#rrggbb"
 * (or "" for none). With notify the hidden input gets input and change events.
 */
function set_color(elem, value, notify = false) {
    let field = elem.closest(".swl-color");
    value = (value || "").toLowerCase();
    if (value && !COLOR_RE.test(value)) {
        throw new Error("SWL: not a colour (#rrggbb): " + value);
    }
    let input = _color_parts(field).input;
    let changed = input.value !== value;
    input.value = value;
    _show_color(field, value, true);
    if (notify && changed) {
        input.dispatchEvent(new Event("input", {bubbles: true}));
        input.dispatchEvent(new Event("change", {bubbles: true}));
    }
}

function _close_color_panel(field) {
    let parts = _color_parts(field);
    if (parts.panel.matches(":popover-open")) {
        parts.panel.hidePopover();
    }
    parts.button.focus();
}

/* a colour, or "No colour" (clear) */
document.addEventListener("click", (e) => {
    let swatch = e.target.closest?.(".swl-color-swatch, .swl-color-clear");
    if (!swatch) {
        return;
    }
    let field = swatch.closest(".swl-color");
    set_color(field, swatch.dataset.swlColor || "", true);
    _close_color_panel(field);
});

/* opening: the red/green/blue fields show the current colour, the chosen one has the focus */
document.addEventListener("toggle", (e) => {
    if (!e.target.matches?.(".swl-color-panel") || e.newState !== "open") {
        return;
    }
    let field = e.target.closest(".swl-color");
    let parts = _color_parts(field);
    _show_color(field, parts.input.value, true);
    let chosen = [...parts.swatches, parts.clear].find((s) => s?.getAttribute("aria-pressed") === "true");
    (chosen || parts.swatches[0] || parts.channels[0])?.focus();
}, true);

/* red/green/blue: the colour follows the typing (input), change when one leaves a field */
for (let type of ["input", "change"]) {
    document.addEventListener(type, (e) => {
        if (!e.target.matches?.(".swl-color-custom input")) {
            return;
        }
        e.stopPropagation();
        let field = e.target.closest(".swl-color");
        let parts = _color_parts(field);
        let rgb = parts.channels.map((c) => c.valueAsNumber);
        if (rgb.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
            return;  // not (yet) a colour, e.g. an empty field or 300
        }
        let value = _hex(rgb);
        let input = parts.input;
        if (input.value !== value) {
            input.value = value;
            _show_color(field, value, false);
            input.dispatchEvent(new Event("input", {bubbles: true}));
        }
        if (type === "change") {
            input.dispatchEvent(new Event("change", {bubbles: true}));
        }
    }, true);  // capture: before a form's own listeners
}

/* Enter in red/green/blue closes the panel (and does not send the form); arrow keys move
 * through the colours */
document.addEventListener("keydown", (e) => {
    let field = e.target.closest?.(".swl-color-panel")?.closest(".swl-color");
    if (!field) {
        return;
    }
    if (e.key === "Enter" && e.target.matches(".swl-color-custom input")) {
        e.preventDefault();
        e.target.dispatchEvent(new Event("change", {bubbles: true}));
        _close_color_panel(field);
        return;
    }
    let step = {ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLOR_COLUMNS, ArrowDown: COLOR_COLUMNS}[e.key];
    let swatches = _color_parts(field).swatches;
    let i = swatches.indexOf(e.target);
    if (step && i >= 0) {
        e.preventDefault();
        swatches[Math.max(0, Math.min(swatches.length - 1, i + step))].focus();
    }
});

/*
 * "Saved" for a moment at an element (SuccessResponse.saved). SWL is the mechanism, the
 * application decides how it looks: the content is a copy of the <template> in the element's
 * .swl-saved element (default: a check and SWL's text "saved"), shown with the class
 * swl-saved-shown. After `delay` ms the class goes, and once faded out the copy too: a screen
 * reader reads out the content of a role="status" element when it is added, so it must not
 * stay. A new save restarts it. Without a .swl-saved element one is added at the end.
 */
const SAVED_SHOWN = "swl-saved-shown";
const SAVED_CONTENT = "swl-saved-content";

function _saved_content(elem) {
    let template = elem.querySelector(":scope > template");
    if (template) {
        return template.content.cloneNode(true);
    }
    let content = document.createDocumentFragment();
    content.append(Object.assign(document.createElement("i"), {className: `${_icon("saved")} swl-icon`}), " ", _get("saved"));
    content.firstChild.setAttribute("aria-hidden", "true");
    return content;
}

function _show_saved(elem, delay) {
    let shown = elem._swl_saved = {};  // a later save replaces it
    elem.querySelector(`:scope > .${SAVED_CONTENT}`)?.remove();
    let content = document.createElement("span");
    content.className = SAVED_CONTENT;
    content.append(_saved_content(elem));
    elem.append(content);
    elem.classList.add(SAVED_SHOWN);
    setTimeout(() => {
        if (elem._swl_saved !== shown) {
            return;
        }
        elem.classList.remove(SAVED_SHOWN);
        let remove = () => {
            if (elem._swl_saved === shown) {
                content.remove();
            }
        };
        elem.addEventListener("transitionend", remove, {once: true});
        setTimeout(remove, 1000);  // also without a transition
    }, delay);
}

_on("swl-saved", (e) => {
    for (let {id, delay} of e.detail.targets || []) {
        let target = document.getElementById(id);
        if (!target) {
            continue;
        }
        let elem = target.matches(".swl-saved") ? target : target.querySelector(".swl-saved");
        if (!elem) {
            elem = document.createElement("span");
            elem.className = "swl-saved";
            elem.setAttribute("role", "status");
            target.append(elem);
        }
        _show_saved(elem, delay);  // the server's (response.saved.delay)
    }
});

/* The toast (swl/toast.j2) is a popover that hides itself after `delay` ms. */
let _toast_timer = null;
_on("swl-toast", (e) => {
    let elem = document.getElementById("toast");
    if (!elem) {
        return;
    }
    elem.removeAttribute("style");
    if (e.detail.background) {
        elem.style.backgroundColor = e.detail.background;
        elem.style.backdropFilter = "none";
    }
    clearTimeout(_toast_timer);
    if (elem.matches(":popover-open")) {
        elem.hidePopover();  // and show again: on top of a modal that opened in the meantime
    }
    elem.showPopover();
    _toast_timer = setTimeout(() => {
        if (elem.matches(":popover-open")) {
            elem.hidePopover();
        }
    }, e.detail.delay + 200);  // the server's (response.toast.delay) + the time to fade in
});

/* ---------------------------------------------------------------- htmx integration */

/* Extra request parameters, data-swl-validate */
_on("htmx:config:request", (e) => {
    let ctx = e.detail.ctx;
    let elem = ctx.sourceElement;
    let body = ctx.request.body;
    let source_event = ctx.sourceEvent;

    let validate = elem.getAttribute?.("data-swl-validate");
    if (validate && !_call_function(validate)) {
        e.preventDefault();  // cancels the request
        return;
    }
    if (!(body instanceof FormData)) {
        return;
    }
    if (!elem.matches?.(FORM_ELEMENTS)) {
        // htmx would post every named field inside the element (or its enclosing form). A placeholder,
        // link or swl_action call only sends its own values and the fields named in its hx-include.
        body = new FormData();
        let include = elem.getAttribute?.("hx-include");
        if (include) {
            for (let node of htmx.findAll(elem, include)) {
                _add_fields(body, node);
            }
        }
        _set_values(body, ctx.vals);
        _set_values(body, ctx.values);
        ctx.request.body = body;
    }
    if (elem.id && !body.has("placeholder")) {
        body.set("placeholder", elem.id);
    }
    if (source_event?.type === REFRESH_EVENT) {
        _set_values(body, source_event.detail?.context);
    }
    if (source_event?.type === "contextmenu") {
        body.set("event_x", source_event.pageX);
        body.set("event_y", source_event.pageY);
    }
});

/* hx-confirm uses the SWL dialog (hx-confirm="js:..." is left to htmx) */
_on("htmx:confirm", (e) => {
    let question = e.detail.ctx.confirm;
    if (question.startsWith("js:") || question.startsWith("javascript:")) {
        return;
    }
    e.preventDefault();
    ui.confirm(question).then((ok) => ok ? e.detail.issueRequest() : e.detail.dropRequest());
});

/* A request that was redirected (e.g. to the login page after the session expired) becomes a page load. */
_on("htmx:before:response", (e) => {
    let raw = e.detail.ctx.response.raw;
    if (raw.redirected) {
        e.preventDefault();
        window.location.href = raw.url;
    }
});

function _message_for_status(status) {
    let message;
    if (status === 401 || status === 403) {
        message = _get("error_forbidden");
    } else if (status === 404) {
        message = _get("error_not_found");
    } else if (status === 413) {
        message = _get("error_too_large");  // e.g. nginx's client_max_body_size
    } else {
        message = _get("error_server");
    }
    return message + " (HTTP " + status + ")";
}

_on("htmx:response:error", (e) => {
    let ctx = e.detail.ctx;
    if ((ctx.hx?.trigger || "").includes("swl-error")) {
        return;  // a FailResponse; its message is shown by the swl-error handler
    }
    ui.error(_message_for_status(ctx.response.status));
});

_on("htmx:error", (e) => {
    let error = e.detail.error;
    if (error?.name === "AbortError") {
        return;  // replaced by a newer request (hx-sync) or cancelled
    }
    ui.error(error instanceof TypeError ? _get("error_network") : _get("error_server"));
});

/* Wait cursor while requests are running */
let _running = 0;
let _last_activity = Date.now();
_on("htmx:before:request", () => {
    _running++;
    _last_activity = Date.now();
    document.documentElement.classList.add("swl-wait");
});
_on("htmx:finally:request", (e) => {
    let ctx = e.detail.ctx;
    if (ctx.swl_result) {  // a swl_action call: tell it how it went
        ctx.swl_result.ok = (ctx.response?.status ?? 500) < 400 && !String(ctx.status).startsWith("error");
    }
    _running = Math.max(0, _running - 1);
    _last_activity = Date.now();
    if (_running == 0) {
        document.documentElement.classList.remove("swl-wait");
    }
});

/*
 * Resolves when the page has settled: no requests running and none for `quiet` ms. Placeholders
 * that load placeholders that load placeholders start their requests one after another, so a
 * single moment without requests is not enough. Gives up waiting after `max_wait` ms (for pages
 * that poll).
 */
function _settled(quiet = 100, max_wait = 5000) {
    let start = Date.now();
    return new Promise((resolve) => {
        (function check() {
            let now = Date.now();
            if ((_running === 0 && now - _last_activity >= quiet) || now - start >= max_wait) {
                resolve();
            } else {
                setTimeout(check, 25);
            }
        })();
    });
}

/*
 * Pressing Enter in a field submits its form. A bare <form> (no action, method or htmx request
 * attribute) only groups fields for SWL actions, so that would just reload the page: prevent it.
 */
_on("submit", (e) => {
    let form = e.target;
    if (form instanceof HTMLFormElement && !form.hasAttribute("action") && !form.hasAttribute("method")
            && !form.matches("[hx-post],[hx-get],[hx-put],[hx-patch],[hx-delete],[hx-action]")) {
        e.preventDefault();
    }
});

/* ---------------------------------------------------------------- API */

/*
 * Post to an action from javascript; the response is handled like any other.
 * values: an object, a JSON string ('{"a": 1}') or a query string ("a=1&b=2").
 * Resolves to true when the action succeeded, false when it failed (swl.fail(), an HTTP error,
 * no connection), e.g. to undo something in the page that the server refused.
 */
async function swl_action(action, values) {
    if (typeof values === "string") {
        values = values.trim().startsWith("{") ? JSON.parse(values) : Object.fromEntries(new URLSearchParams(values));
    }
    let result = {ok: false};
    await htmx.ajax("POST", action, {values: values || {}, swap: "none", swl_result: result});
    return result.ok;
}

/*
 * Post to an action once the page has loaded and its placeholders have loaded too, so the action
 * can hydrate elements inside them. Used by swl/kickstart.j2 to rebuild a page from a deep link.
 */
async function kickstart(action, values) {
    if (document.readyState !== "complete") {
        await new Promise((resolve) => window.addEventListener("load", resolve, {once: true}));
    }
    await _settled();
    return swl_action(action, values);
}

/* Reload a placeholder (an element or its id), optionally with extra context. */
function rehydrate(placeholder, context) {
    let elem = typeof placeholder === "string" ? document.getElementById(placeholder) : placeholder;
    if (elem) {
        htmx.trigger(elem, REFRESH_EVENT, {context: context || {}}, false);  // no bubbling: nested placeholders stay put
    }
}

/* FormData with values (an object; a list gives a value more than once, null none). */
function form_data(values) {
    let body = new FormData();
    _set_values(body, values);
    return body;
}

export { swl_action, kickstart, rehydrate, form_data, ui, place_info, set_color };
