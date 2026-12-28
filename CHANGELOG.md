# Changelog

## 5.13.1 (2026-12-28)

### Fixed

- "The server could not be reached" no longer flashes by when the page goes to another one
  (e.g. `.redirect()`) while a live update still runs: the browser cuts that request off,
  which looked like a lost connection. The message now waits half a second, so a page that
  is gone does not show it.

## 5.13.0 (2026-12-16)

> A session that expired no longer leaves a page that looks fine but refuses everything: the
> page goes to the login by itself, and asks first when you have something open or filled in.

### Changed

- An action that needs a login answers 401 instead of 403 when nobody is logged in; 403 now
  only means: logged in, but not allowed. An application's tests that expect 403 for a user
  who is not logged in need 401.
- On a 401 the browser loads the page again, which goes to the login (and with single sign-on
  usually straight back). With a dialog open or a changed field it asks first, so nothing is
  lost. See "When the session expires" in the reference.
- The message for a 403 no longer mentions an expired session.

### Fixed

- `session["next"]`, the page to return to after the login, keeps the query of the url, so a
  deep link survives logging in.

## 5.12.0 (2026-12-16)

> The colour field also takes a hexadecimal colour: type or paste `#1c7ed6` next to
> red/green/blue. And its button can show just the colour, without the code.

### Added

- `color_input`: a colour of one's own can also be given as hexadecimal (`#1c7ed6`, `1c7ed6`
  or the short `#17d`), next to red/green/blue; each follows the other.
- `color_input(..., show_value=False)`: the button shows only the colour, without its
  `#rrggbb`. The default is unchanged.

## 5.11.1 (2026-12-01)

### Changed

- SWL depends on `starlette` instead of `starlette[full]`, plus the parts of `full` it
  uses: `jinja2` (templates), `itsdangerous` (sessions) and `python-multipart` (forms).
  `httpx` and `opentelemetry-api` are no longer installed with SWL; an application that
  uses them depends on them itself. (`pyyaml` still comes with `uvicorn[standard]`.)
  `starlette.testclient` uses `httpx2`, from the extra `test`.

## 5.11.0 (2026-11-30)

> Menu items in the layouts can carry a badge: a count or a short text after the label,
> which an action can renew with `hydrate`, so the menu shows at a glance what waits.

### Added

- A badge on a menu item of the layouts: `MenuItem(..., badge=lambda request: ...,
  badge_id="...")` shows what `badge` gives (text, or `Markup`, e.g. a count) after the
  label; with `badge_id` an action replaces it (`swl.success().hydrate(badge_id, html)`).
  An empty badge takes no space.

## 5.10.0 (2026-11-30)

> A maintenance release from a full review: safer by default (the session key only readable
> by its owner, actions are POSTed, login and password checks without hints to an attacker,
> no redirects to other sites), live updates no longer wait for a stalled page, and test tools
> are an extra. Nothing breaks: what goes away in SWL 6 still works and says so in the log.

### Deprecated

Each of these still works in 5.10 and goes away in SWL 6. The ones in Python or templates
give a `DeprecationWarning` (shown by pytest) and, once per process, a warning
`deprecated: ...` in the log (logger `swl`), so the log tells which applications still use
them.

- Calling an action with `GET` (`hx-get`, a plain link): use `POST` (`hx-post`). A `GET`
  can come from a link or an image on another site, with the session cookie, so SWL 6
  answers it with `405 Method Not Allowed`. The warning names the action.
- `footer(year, name, version)` from `swl/footer.j2`, the Seecr footer with Bootstrap
  classes (unchanged; it shows the global `VERSION`, not `version`). Use the neutral
  `swl_footer(year, name, version=None, owner=None, owner_url=None, class_="")` with the
  new `swl-footer` style; for the Seecr look: `swl_footer(year, name, VERSION,
  owner="seecr", owner_url="https://seecr.nl", class_="bg-seecr")`.
- `calls` in the event `swl-modal-open` (swl.js ignores it): the calls are in
  `swl-modal-call`. Only a test that reads `events["swl-modal-open"]["calls"]` needs to
  change, to `events["swl-modal-call"]["calls"]`. No warning.
- `xmlns` and `xml:lang` on `<html>` in `swl/base.j2` (left over from XHTML), for tests
  that look for the whole old `<html ...>` line. No warning.
- `session_store(key, value)` and its event `swl-session-store`: recipes live on the element
  (`hx-post` + `hx-vals`).
- `swl.breadcrumbs.Breadcrumbs` and `swl/breadcrumbs.j2` (Bootstrap only).
- A Bootstrap modal (a `div.modal`) as `swl-modal` instead of `swl/modal.j2` (a `<dialog>`).
  swl.js still opens it, with a warning in the browser console (once per page).

### Changed

- pytest, pytest-asyncio, pytest-xdist, seecr-testtools and httpx2 are no longer installed
  with SWL: they are the extra `test`, for tests that use `swl.test_utils`. An application
  puts `swl[test]` in its test dependencies. `setuptools-scm` is only needed to build SWL.
  For working on SWL: `pip install -e ".[dev]"` (tests, flake8 and isort);
  `requirements-dev.txt` is gone.
- Registering two actions with the same function name raises a `ValueError`; until now the
  last one silently replaced the first (they share a url).
- `SessionAuthBackend` gives administrators the scope `"role:admin"`, so
  `MenuItem(..., scope="role:admin")` works with SWL's own users.
- `change_password`: the current password is that of the user who is logged in, so an
  administrator can change another user's password with their own.
- Adding a user (`user_create`) needs a password of at least 8 characters, as changing one
  does, and a username of letters, digits, `-` and `_` (the form says so too).
- `open_modal(call=...)` sends its calls as `hydrate_modal(call=...)` does, in the event
  `swl-modal-call`; swl.js no longer reads the `calls` of `swl-modal-open`. Nothing changes in
  the browser.
- `swl.rehydrate()` (javascript) also takes the element itself, and `form_data(values)` is
  exported from `swl.js`; `websocket.js` and `tree.js` use them instead of their own copies.
- The colour field's javascript is in `color.js` (was in `swl.js`), loaded by `swl-run.js`.
  `window.swl.set_color` is unchanged; a module that imported `set_color` from `swl.js`
  imports it from `color.js`.
- Adding, deleting and switching administrators (`user_create`, `user_delete`,
  `user_set_admin`) are registered with `is_authorized=is_admin`
  (`swl.views.account.is_admin`, usable for your own actions): anyone else gets 403 (SWL's
  "not allowed" message) instead of a message of their own. The screens only show these to
  administrators.
- `swl/base.j2` is HTML5 (`<!DOCTYPE html>`, was XHTML 1.0 Strict, which browsers rendered
  the same way; `<html>` keeps `xmlns` and `xml:lang` for now, see Deprecated) and without the obsolete `shrink-to-fit=no` and `Content-Language`.
  `<html>` no longer has Bootstrap's `class="h-100"`; swl.css gives `html` the same
  `height: 100%`, now for every framework. The example looks the same in all four.
- Registering the same action function again with other settings (`authenticated`,
  `is_authorized`) raises a `ValueError`; it replaced the first registration silently.
- `base.j2` preconnects to the sites the styles and scripts actually come from
  (`SWL.preconnect`), instead of always to `urls.cdn`. `urls.cdn`, `{BASE_URL}` in resource
  files and `SWL.cdn_url` work as before.

### Fixed

- `hydrate(..., rehydrate=recipe)` added `"context": {}` to the caller's `recipe` dict; it
  uses a copy now.
- `swl/base.j2` and the layouts needed a template global `VERSION` from the application (and
  put the application's version on `swl.css?version=`); they use SWL's own version now. An
  application can drop `add_template_globals(VERSION=swl.SWL_VERSION)` unless its own
  templates use it. A stand-in for `SWL` in an application's tests without `SWL_VERSION` or
  `preconnect` (both new) still works: `base.j2` then uses `VERSION` and no preconnect.
- Live updates: `Dispatcher.signal_change` sent a change to one page after the other, without
  a timeout, so one stalled connection held up every other page and the action that
  signalled. Now it sends to all pages at once; a page that does not take the change within
  `send_timeout` seconds (default 5) is closed, so it reconnects and reloads. When even the
  close does not get through, the page is closed at its next ping.
- Login: an unknown username was answered faster than a wrong password (no hash was
  checked), which told which usernames exist; now both take a check. A broken hash in the
  passwd file counts as a wrong password, and a hash made with other (older) argon2 settings
  is replaced at the next login.
- `SessionSecretKey` made the key with `random` (not meant for secrets) and wrote it
  readable by everyone; now `secrets`, and a file only its owner can read (`0600`). An
  existing key file keeps working; `chmod 600` it.
- Login followed any `next`, also to another site (an open redirect); now only a path on the
  same site, otherwise `/`.
- A session of a deleted user made `request.user` `None`, so a page that looked at it failed
  (500); that session is now simply not logged in.
- `Userbase.ensure_admin` failed when a user "admin" existed that was no administrator. It is
  meant for a new, empty userbase, so one can log in: it now creates "admin" only when there
  are no users at all, and otherwise does nothing.
- The file `ensure_admin(file_path)` writes the first admin password to was readable by
  everyone; now only by its owner (`0600`).
- `user_set_admin` for a user that does not exist, and `user_create` with a username with
  other characters, gave an error 500; now a message. Deleting an administrator says why it
  is not done, instead of reporting success.

## 5.9.0 (2026-11-23)

> Colours: `color_input` is a colour field that looks and works the same in every browser,
> unlike `<input type="color">`: 16 colours, black and white to click, red/green/blue for a
> colour of one's own, and "No colour" for an optional field. The example's tasks have one.
> Also: Bootstrap 5.3.9, htmx 4.0.2, jQuery 4.1.0 and Tabler 1.7.5.

### Added

- `color_input` in `swl/inputs.j2`: a colour field that is the same in every browser, unlike
  `<input type="color">`. A button with the colour opens a panel with 16 colours, black and
  white, and red/green/blue (0-255) for a colour of one's own; the form gets `#rrggbb`. Own
  colours with `colors=[...]`, without red/green/blue with `custom=False`, "No colour" with
  `clear=True` (the default for an optional field);
  `swl.set_color(elem, value)` from code. Its texts are in nl, de, fr and es.
- The example: a task can have a colour (`color_input` in the task form), shown as a dot
  before its title.

### Changed

- Web resources: Bootstrap 5.3.9 (was 5.3.8), Bootstrap Icons 1.13.2 (was 1.13.1) and htmx
  4.0.2 (was 4.0.0). They are on cdn.jsdelivr.net and on cdn.seecr.nl, with the same
  integrity hashes.
- The tree example, the reference and the JS tests load jQuery 4.1.0 (was 3.7.1). jstree
  3.3.17 works with it; the tree tests pass.
- Tabler 1.7.5 (was 1.6.1) for `ui.framework: "tabler"`.

### Fixed

- Layouts with Bulma: the page background filled only the height of the content, with
  white below it; it now fills the window.

## 5.8.0 (2026-11-10)

> Layouts: a page with a menu in a few lines, with the menu on the left, in a bar at the top, or
> (an easter egg) on a desktop with a start button; the menu comes from `swl.set_menu`. SWL's
> icons have names, so an application can use its own icon set. And web resources may name
> their packages, for tools that check for outdated libraries.

### Added

- Your own icons: SWL's own icons (the close button of a modal, the confirm, error and info
  dialogs, "Saved", the account and user screens) have names (`swl/icons.py`), with Bootstrap
  Icons as the default. `ui.icons` gives an application's own classes for them, and
  `ui.icons_stylesheet` replaces the Bootstrap Icons stylesheet (or, with `false`, leaves it
  out). In templates: `SWL.icons.close`; `swl.js` reads them from `#swl-icons` in the page.
  SWL's icons now also have the class `swl-icon`; `swl.css` styles that instead of `.bi`.
- Web resources: an entry may have a `package` field (the npm name and version, e.g.
  `"jstree@3.3.17"`) or `"own": true` (your own file, not a library), for tools that check
  for outdated libraries. SWL ignores both; other unknown fields are still an error. An
  application that uses them needs this version of SWL.
- SWL's own resource files (the presets per `ui.framework` and the example's
  `tree-web-resources.json`) name their packages, and `swl-base.css` is marked `"own": true`;
  a test checks that each `package` matches the version in its url.
- Layouts: `swl/layouts/sidebar.j2` (the menu on the left), `swl/layouts/topbar.j2` (the menu
  in a bar at the top) and `swl/layouts/retro.j2` (an easter egg: a desktop with a window and
  a start menu). A page extends one and fills `content` (and `brand`, `toolbar`); using one is
  optional. They work with every `ui.framework` and on a phone (the menu opens from a button).
  `swl-layouts.css` and `layouts.js` come with them. Their own icons are named icons
  (`menu`, `manage`, `user`, `start`), so `ui.icons` changes them too.
- `swl.set_menu(title=, main=, admin=, user=)` and `swl.menu.MenuItem` (a link or an action,
  with the classes of its icon, e.g. `icon="bi bi-people"`, shown by `scope` or `check`): the
  menu of the layouts.
- The example has a switch for the layout, next to the language and the framework.

## 5.7.1 (2026-11-09)

### Fixed

- `SWL.password_managers_ignore` no longer adds `placeholder="off"`: a field showed "off" as
  its hint text (e.g. a username field in an app's users dialog).

## 5.7.0 (2026-11-04)

> Trees: a tree that the server fills and that tells it what happens in it, clicks and drag and
> drop; the example shows its tasks as one. Also: extra scripts and styles on top of the CSS
> framework's, and `swl_action()` tells whether the action succeeded.

### Added

- Trees: `static/swl/tree.js` drives [jstree](https://www.jstree.com) from the server.
  `.call("tree_init", tree_id=..., data_url=..., select_url=..., move_url=..., params=...)`
  makes an element a tree that loads its nodes from an action (JSON, made with the new
  `swl.tree.tree_node`), posts a click to `select_url` and a drag and drop to `move_url`
  (`dnd="same-parent"` or `"any"`, with jstree's types plugin for where nodes may go). When the
  move action fails, the tree reloads. `tree_select`, `tree_rename`, `tree_create`,
  `tree_delete` and `tree_refresh` change it from an action; `tree_refresh` selects a node
  only after the reload. Node texts are shown as text unless `html=True`. Optional: jstree
  needs jQuery, which only the pages with a tree load. `swl.css` gives jstree's default theme
  SWL's colours (also in dark mode). See "Trees" in the reference; the example has a tree view.
- `paths.extra_resources`: one or more JSON files with styles and scripts that `base.j2` loads
  after the framework's (or `paths.resources`), e.g. jQuery and jstree.

### Changed

- `swl_action()` resolves to `true` when the action succeeded and `false` when it failed
  (`swl.fail()`, an HTTP error, no connection); it resolved to nothing before.

## 5.6.0 (2026-11-03)

### Added

- Help balloons: `{% from "swl/info.j2" import info %}{{ info(text) }}` puts an explanation
  behind a small (i) button; clicking or tapping it shows the text in a balloon (a native
  popover, also on top of a modal), a click elsewhere or Escape closes it. For texts that
  would be a hover text on a computer, which a phone cannot show. `swl.js` places the
  balloon next to the button; `.swl-info` and `.swl-info-text` in `swl.css`. New text
  "More information" (the button's label for screen readers) in nl, de, fr and es.

## 5.5.0 (2026-11-03)

### Changed

- Modals: only the body scrolls by default (`open_modal(scrollable=True)`), so the header
  with the close button and the footer with the buttons stay in place; `scrollable=False`
  for the old behaviour. Content without a `.swl-modal-body` scrolls as a whole. The
  scrollable layout lets the body shrink now (before, a long body could be cut off).
- Modals and dialogs are at most as high as what is visible (`100dvh`, with `100vh` as a
  fallback): on Android the buttons of a long modal ended up behind the browser's bars.
  Below 576 pixels wide they take almost the whole width, with less padding.

### Added

- A message of its own for HTTP 413 ("This is too large to send (a file, perhaps)"), e.g.
  when nginx's `client_max_body_size` refuses an upload, instead of a server error.

## 5.4.1 (2026-11-03)

### Changed

- `configure_logging` sets Pillow's logger (`PIL`) to INFO, as it already did for uvicorn,
  python-multipart and the database libraries: at DEBUG Pillow logs every chunk of every
  image it reads ("STREAM b'IDAT' ..."), e.g. many lines for each PDF made with ReportLab.

## 5.4.0 (2026-11-03)

### Changed

- The form field macros of `swl/inputs.j2` (`text_input`, `password_input`, `number_input`,
  `date_input`, `textarea_input`) put the label above the control (`swl-field`) with the
  framework's classes (`SWL.ui`), like SWL's own forms, instead of Bootstrap floating labels.
  They now look right with every `ui.framework`. The arguments stay the same; the controls no
  longer get a `placeholder` (the floating label needed it). The `floating_label` macro is
  gone.
- `mandatory=True` of those macros now makes the control `required`; it did nothing before.

### Added

- `optional=True` for the `swl/inputs.j2` macros: "(optional)" after the label, quiet and
  never split over two lines (`swl-optional`). When most fields are required, mark the few
  optional ones instead of every required one. Translated in Dutch, German, French and
  Spanish.
- `hint="..."`: a help text below the control (`swl-hint`, linked with `aria-describedby`),
  and `id="..."`: a fixed id instead of a random one.
- `swl.StaticFiles`: Starlette's `StaticFiles` (same arguments) that sends
  `Cache-Control: no-cache`, so browsers check with the server before using their copy (a
  cheap 304 when unchanged) instead of running an old `swl.js` or application script for
  days after an update. A `?version=` on the page's script does not prevent that: modules
  import `./swl.js` without it. Mount `/static` (yours and SWL's) with it. The example and
  the documentation use it.
- `swl.success().saved(id)`: "Saved" for a moment at an element, for fields that save
  themselves when they change. SWL is the mechanism, the application decides how it looks:
  the content is a copy of the `<template>` in the element's `.swl-saved` element (default
  "✓ Saved", translated), shown with the class `swl-saved-shown` and removed again once
  faded out, so screen readers read it out (`role="status"`). Fades out after `delay` ms
  (config `response.saved.delay`, 2500); a new save restarts it.

## 5.3.0 (2026-11-01)

### Added

- `Dispatcher.signal_change(obj, users=[...])` sends a change only to the open pages of those
  users (their `websocket.user.identity`), so a qid that tells something, like a private
  conversation, does not reach everyone. `obj` may also be the qid itself.
- `Dispatcher(authenticated=True)` refuses websockets without a logged-in user (close code
  1008); `Dispatcher(identify=fn)` links a websocket to an identity in another way.
- `Dispatcher.connected_users()`: the identities with at least one open page.
- `Dispatcher.user_connected(identity)` and `user_disconnected(identity)`: hooks for
  subclasses, called when a user's first page connects and their last page closes (e.g.
  to show who is online).
- `Dispatcher(idle_timeout=...)` closes a page that sent nothing (no ping) for that many
  seconds, so a sleeping phone or a lost network does not stay "online".
- `UserbaseUser.identity`: the username.
- `websocket.js` reloads every placeholder with `data-swl-on-changed` after a reconnect, so
  changes signalled while the connection was down are not missed. It notices a dead connection
  by a ping without an answer (5 s), and pings at once when the page becomes visible again or
  the browser comes back online.
- Translations (`swl.i18n`): texts marked with `_()` / `ngettext` / `N_` in Python and
  `{{ _("...") }}` / `{% trans %}` in templates, translated with gettext (Babel) into the
  language of each request. `swl.i18n_middleware` chooses it: the application's selector, the
  cookie `swl_lang`, `Accept-Language`, the first of `i18n.locales`. Applications add
  their catalogs with `swl.i18n.add_translations(path)`; `python -m swl.i18n_tool` extracts
  and compiles them. Filters `format_date`, `format_time`, `format_datetime`,
  `format_skeleton`, `format_number`, `format_timedelta` in the request's language.
- SWL's own texts (dialog, account and user screens, `swl.views.account` messages) in Dutch,
  German, French and Spanish (`swl/locale`).
- The example speaks English, Dutch, German and Spanish (a language switch in the top bar),
  and has private tasks: only their owner sees them, and their changes go to the owner's
  pages only (`signal_change(..., users=[owner])`).
- `SWL.lang`: the language of the request; `base.j2` uses it for `<html lang>` unless the
  template sets `lang`.

### Changed

- The example only accepts websockets of logged-in users.
- `base.j2` puts the texts for `swl.js` in the page (`<script id="swl-lang">`), in the
  page's language; the `lang` attribute of `swl-run.js` and the JSON files in
  `static/swl/lang/` are only used by pages without it (deprecated).
- New dependency: `babel`.
- `Dispatcher._listeners` is a dict (websocket to identity) instead of a list.
- The modal header (`swl/modal-content.j2`) is a grid: icon, title and close button on one
  row, the subtitle below the title, also using the width under the close button. A long
  subtitle no longer squeezes the close button. The header's children changed: the
  `swl-modal-heading` wrapper is gone; the icon is in `.swl-modal-icon`, the close button
  has `.swl-modal-close`.

## 5.2.0 (2026-10-30)

### Added

- `swl.endpoint(..., paths=fn)`: `/.routes` lists the paths `fn` returns (each as a static
  route) instead of the route's pattern, e.g. only the existing projects for `/{slug}`. `fn`
  gets the same arguments as the page function, may be async and is called on every request
  to `/.routes`.

### Changed

- `swl.routes_endpoint.collect_routes` is async and takes the request as its second argument.

## 5.1.0 (2026-10-30)

### Added

- A website, <https://seecr.github.io/swl/>, with the reference online and as a PDF. It lives
  in `site/` (Hugo) and is published to GitHub Pages after each release.
- Config option `routes.allowlist`: who may read `/.routes` (`swl.routes_route`), a list or a
  comma-separated string of IPs/CIDRs. Without it the `ROUTES_ALLOWLIST` environment variable
  is used, as before.

## 5.0.1 (2026-10-29)

Packaging, documentation and CI; no changes in behaviour.

### Changed

- The PyPI page has a clearer description, keywords and classifiers, and the README's links
  work there too.
- The htmx migration guide is removed.
- `swl/static/swl/seecr-logo-zonder.png` is removed; SWL didn't use it.
- Unused imports are removed from `swl.dispatcher`, `swl.passwd`, `swl.swl` and
  `swl.userbase`. Import names like `BaseUser`, `WebSocket` or `Config` from where they are
  defined (Starlette, `seecr_stdlib.config`), not through these modules.

### Added

- `SECURITY.md`: how to report a security problem.
- `python -m swl.test.run_js_tests` runs the JavaScript (QUnit) tests in headless Chromium.
- CI runs the JavaScript tests and flake8, besides the Python tests on Python 3.11 to 3.14.
- Each release also gets a GitHub release with its section of this changelog.

## 5.0.0 (2026-10-29)

SWL moves its browser side to [htmx 4](https://four.htmx.org). The Python API (actions,
`register()`, `swl.success()` / `swl.fail()`) stays the same, but templates and JavaScript have
to be converted.

SWL is now released under the MIT License (it was GPL v2 or later), and is published on
[GitHub](https://github.com/seecr/swl) and [PyPI](https://pypi.org/project/swl/).

### Breaking

- **htmx instead of SWL's own jQuery code.**
  - The `data-swl-*` attributes are replaced by `hx-*` attributes; `data-swl-validate` and
    `data-swl-on-changed` stay.
  - jQuery is no longer loaded.
  - `rehydrate.js` is gone, and `swl.js` no longer exports `hydrate`, `start_hydrating`,
    `rehydrate_placeholder`, `arguments_from_elem` and `swl_arguments_from_elem`.
- **The response is HTML plus headers instead of JSON.**
  - Hydrated content arrives as `<hx-partial>` elements, and the other instructions as an
    `HX-Trigger` header.
  - An empty response is `204`; `swl.fail()` is `422`.
  - Tests use `swl.test_utils.assert_success()` and `assert_fail()` instead of
    `response.json()`.
- **`hydrate()` data can no longer be an action url** that is fetched next. Return a placeholder
  in the HTML instead.
- **Placeholders post only their own values** (`hx-vals` and `hx-include`), not the fields inside
  or around them.
- **The modal, message dialog, toast and context menu are native HTML.** The modal and dialog
  are `<dialog>` elements; the toast and context menu are popovers. They no longer need
  Bootstrap's JavaScript.
  - `swl/modal-content.j2` uses `swl-modal-*` classes instead of Bootstrap's `modal-header` /
    `modal-body`.
  - JavaScript that listened to `shown.bs.modal` / `hidden.bs.modal` uses `swl-modal-shown` /
    the dialog's `close` event.
  - Put context menu items in a `<div class="swl-menu">`.
  - A page with its own Bootstrap modal markup (`<div id="swl-modal" class="modal">`) still
    works.
- **Web resources come from cdn.jsdelivr.net**, with integrity hashes: htmx 4.0.0, Bootstrap
  5.3.8 (was 5.3.0), Bootstrap Icons 1.13.1 (was 1.11.3), Tabler 1.6.1 and Bulma 1.0.4.
  - `urls.cdn` now defaults to `https://cdn.jsdelivr.net` (was `https://cdn.seecr.nl`).
  - `swl/resources/default-web-resources.json` is renamed to `bootstrap-web-resources.json`.
- **The account and user screens have a new layout.** They have captions above the fields, an
  avatar, and toasts after a change. An application that styled their old Bootstrap markup should
  check them.

### Added

- **Choice of CSS framework**: `ui.framework` is `"bootstrap"` (the default), `"tabler"`,
  `"bulma"` or `"swl"`.
  - `"swl"` uses SWL's own `swl-base.css`, with no framework at all.
  - The choice sets the web resources, and `SWL.ui`: CSS classes for inputs, buttons and tables
    in that framework.
  - `paths.resources` still replaces the resources with your own file.
- **Theme variables** (`--swl-accent`, `--swl-bg`, ...) for SWL's own parts. They follow
  Bootstrap's, Tabler's or Bulma's colours.
- **Layout classes in `swl.css`** that work with every framework: `swl-container`, `swl-nav`,
  `swl-columns`, `swl-card`, `swl-tabs`, `swl-stack`, `swl-row`, `swl-field`, `swl-list`,
  `swl-link`, `swl-menu` and more.
- **Light and dark colours**: `/static/swl/theme.js` with `swl_theme.set("light" | "dark" |
  "auto")`, for every framework.
- **`FrameworkCookieMiddleware`**: lets a visitor choose the framework with a cookie, for demos
  and style guides.
- **`placeholder()` macro** (`swl/placeholder.j2`) for elements that load and reload
  themselves.
- **`swl.success().trigger(event, **detail)`**: fire your own JavaScript event.
- **`data-swl-close`** on a button closes the modal. `swl/modal-content.j2` has an optional
  `modal_footer` block.
- **Deep links.**
  - `kickstart` now waits until the page's placeholders have loaded, so it can rebuild nested
    screens.
  - Its `kwargs` may be a dict and are escaped safely.
  - `doc/reference.md` explains deep links: `set_url` plus a page route.
- **An example application** (`example/`, a task list) with a guided walkthrough. Run it with
  `--framework swl | bootstrap | tabler | bulma`.
- **Documentation**: `README.md` and `doc/reference.md` (with debugging and troubleshooting).

### Fixed

- Failing requests (HTTP errors, network errors) are reported in SWL's dialog, never swapped into
  the page. A request that ends on a redirect, for example to the login page after the session
  expired, becomes a page load.
- A function called by name (`call`, `data-swl-validate`, the modal's `call`) that is missing or
  fails is reported, and does not stop the rest of the response.
- The context menu posts the element's values and the click position correctly.
- `open_modal(call=...)` runs the function once per opening.
- A second toast while the first is still showing no longer causes an error.
- `SWL.globals` referred to an attribute that does not exist.
