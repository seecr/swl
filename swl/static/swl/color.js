/* begin license *
 *
 * "SWL"(Seecr Web Lib) makes developing webbased apps easier
 *
 * Copyright (C) 2026 Seecr (Seek You Too B.V.) https://seecr.nl
 *
 * This file is part of "Seecr Web Lib"
 *
 * "Seecr Web Lib" is licensed under the MIT License; see the LICENSE file.
 * SPDX-License-Identifier: MIT
 *
 * end license */

/*
 * The colour field (color_input in swl/inputs.j2): a hidden input with "#rrggbb", a button
 * that shows it and opens the panel (a popover, placed like the help balloon by swl.js), with
 * colours to click, perhaps "No colour", and a hexadecimal and red/green/blue fields for a
 * colour of one's own. Choosing sets the hidden input and sends it input and change events, as
 * if one had typed in it. The hexadecimal and red/green/blue fields have no name; their own
 * events stay here, so a form that listens for changes only hears the hidden input.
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
        hex: panel.querySelector(".swl-color-hex"),
        channels: [...panel.querySelectorAll('.swl-color-custom input[type="number"]')],
    };
}

function _hex(rgb) {
    return "#" + rgb.map((n) => n.toString(16).padStart(2, "0")).join("");
}

/* what someone typed as a hexadecimal colour, as "#rrggbb", or null: the # may be left out, and
 * with `short` "#rgb" counts too (not while typing: it is also the start of "#rrggbb") */
function _parse_hex(text, short) {
    let digits = text.trim().toLowerCase().replace(/^#/, "");
    if (short && digits.length === 3) {
        digits = digits.replace(/./g, "$&$&");
    }
    let value = "#" + digits;
    return COLOR_RE.test(value) ? value : null;
}

/* the colour in the red/green/blue fields, or null, e.g. with an empty field or 300 */
function _parse_channels(channels) {
    let rgb = channels.map((c) => c.valueAsNumber);
    return rgb.some((n) => !Number.isInteger(n) || n < 0 || n > 255) ? null : _hex(rgb);
}

/* shows `value` everywhere in the field, except where someone is `typing` (the hexadecimal
 * field or one of red/green/blue), so nothing changes under their fingers */
function _show_color(field, value, typing = null) {
    let parts = _color_parts(field);
    for (let sample of field.querySelectorAll(".swl-color-sample:not(.swl-color-clear *)")) {
        if (value) {
            sample.style.backgroundColor = value;
        } else {
            sample.removeAttribute("style");  // no colour: struck through (swl.css)
        }
    }
    let text = field.querySelector(".swl-color-value");  // not there with show_value=False
    if (text) {
        text.textContent = value;
    }
    for (let swatch of parts.swatches) {
        swatch.setAttribute("aria-pressed", swatch.dataset.swlColor === value ? "true" : "false");
    }
    parts.clear?.setAttribute("aria-pressed", value ? "false" : "true");
    if (parts.hex && parts.hex !== typing) {
        parts.hex.value = value;
    }
    if (!parts.channels.includes(typing)) {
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
    _show_color(field, value);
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

/* opening: the hexadecimal and red/green/blue fields show the current colour, the chosen one has the focus */
document.addEventListener("toggle", (e) => {
    if (!e.target.matches?.(".swl-color-panel") || e.newState !== "open") {
        return;
    }
    let field = e.target.closest(".swl-color");
    let parts = _color_parts(field);
    _show_color(field, parts.input.value);
    let chosen = [...parts.swatches, parts.clear].find((s) => s?.getAttribute("aria-pressed") === "true");
    (chosen || parts.swatches[0] || parts.hex || parts.channels[0])?.focus();
}, true);

/* hexadecimal and red/green/blue: the colour follows the typing (input), change when one leaves
 * a field; the hexadecimal field then shows the colour as "#rrggbb" again, whatever was typed */
for (let type of ["input", "change"]) {
    document.addEventListener(type, (e) => {
        if (!e.target.matches?.(".swl-color-custom input")) {
            return;
        }
        e.stopPropagation();
        let field = e.target.closest(".swl-color");
        let parts = _color_parts(field);
        let input = parts.input;
        let is_hex = e.target === parts.hex;
        let value = is_hex ? _parse_hex(e.target.value, type === "change")
            : _parse_channels(parts.channels);
        if (is_hex && type === "change") {
            e.target.value = value ?? input.value;
        }
        if (value === null) {
            return;  // not (yet) a colour
        }
        if (input.value !== value) {
            input.value = value;
            _show_color(field, value, e.target);
            input.dispatchEvent(new Event("input", {bubbles: true}));
        }
        if (type === "change") {
            input.dispatchEvent(new Event("change", {bubbles: true}));
        }
    }, true);  // capture: before a form's own listeners
}

/* Enter in the hexadecimal or red/green/blue fields closes the panel (and does not send the form); arrow keys move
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

export { set_color };
