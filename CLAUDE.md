# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# SWL (Seecr Web Lib)

Python library for interactive web apps: Starlette on the server, Jinja templates, htmx 4 in the
browser. MIT license. Maintained by Seecr (Johan Jonkers, Thijs Janssen).

## State of the project

- The browser side is htmx 4 (it was jQuery with `data-swl-*` attributes up to 4.3.0; a breaking
  change).
- SWL's modal/dialog are native `<dialog>`, toast and context menu are popovers, styled by
  `swl.css` with `--swl-*` variables; SWL needs no framework JavaScript. `"ui.framework"`:
  "bootstrap" (default), "tabler" (Bootstrap-based), "bulma" or "swl" (SWL's own `swl-base.css`,
  no framework) picks the web resources and `SWL.ui` (classes for inputs/buttons, see
  `swl/frameworks.py`). Layout classes (swl-nav, swl-columns, swl-card, swl-tabs) live in swl.css.
  The example runs with each: `python -m swl_tasks --framework bulma`.
  Pico CSS was considered and rejected (no longer maintained).

## Where things are

- `swl/swl.py`, `swl/actions.py`: app setup, action registration (`__actions__`, `register(name)`
  gives `/action/<md5>` urls; actions need a logged-in user unless `authenticated=False`).
- `swl/responses.py`: `swl.success()` / `swl.fail()` builder. Output = HTML with `<hx-partial>`
  elements (from `hydrate`) + an `HX-Trigger` header with SWL events (`swl-call`, `swl-rehydrate`,
  `swl-modal-open/-close`, `swl-contextmenu`, `swl-toast`, `swl-reset-form`, `swl-error`, ...),
  `HX-Redirect`, `HX-Replace-Url`. Empty response = 204, fail = 422 (+ `HX-Reswap: none`).
- `swl/static/swl/swl.js`: browser side (event handlers, dialogs via `swl.ui`, `swl_action`,
  `swl.rehydrate`, `swl.kickstart`, toasts); `color.js` (the colour field, loaded by swl-run.js after swl.js);
  `swl-run.js` boots it; `websocket.js` = live updates
  (`data-swl-on-changed` placeholders reload when the dispatcher signals a change, and all of
  them after a reconnect). `swl/dispatcher.py`: `signal_change(obj, users=[identities])` sends
  a change only to those users' pages (`websocket.user.identity`).
- `swl/static/swl/tree.js` + `swl/tree.py` (`tree_node`): optional trees with jstree (needs
  jQuery, loaded by the app, e.g. via `paths.extra_resources`); the server drives them with
  `.call("tree_init" | "tree_select" | "tree_rename" | "tree_create" | "tree_delete" |
  "tree_refresh", ...)`. JS tests in `swl/test/js-test/tree.test.js`.
- `swl/i18n.py`: translations (Babel/gettext): `_()`, `ngettext`, `N_`, `I18n` (locales,
  selector, catalogs), `I18nMiddleware` (`swl.i18n_middleware`), Jinja `_`/`{% trans %}`
  and `format_*` filters. SWL's catalogs in `swl/locale` (domain `swl`; nl, de, fr);
  `python -m swl.i18n_tool extract|update|compile swl --domain swl` after changing texts.
- `swl/templates/swl/`: `base.j2` (loads htmx + htmx-config meta), `placeholder.j2` (macro),
  `kickstart.j2`, `modal-content.j2`, account/users views (`swl/views/account.py`).
- `swl/templates/swl/layouts/`: optional page layouts (sidebar, topbar, retro) with
  `swl-layouts.css` and `layouts.js`; their menu is `swl.set_menu` (`swl/menu.py`, `MenuItem`).
- `swl/resources/<framework>-web-resources.json`: CDN scripts/styles per framework, all from
  cdn.jsdelivr.net with SRI hashes (htmx is `htmx.org@4.0.2`); `web_resources.py` loads them.
- `swl/test_utils.py`: `assert_success(response)` (returns the events), `assert_fail(response, msg)`.
- `doc/reference.md`: full reference (deep links, tabs, debugging).
- `site/`: the website (Hugo), published to GitHub Pages by `.github/workflows/pages.yml` after
  each release; `make` in `site/` builds it and the reference PDF (pandoc + Typst,
  template `site/pdf/reference.typ`). Not part of the package.
- `example/`: task-list example app (`swl_tasks`), README walks one click end to end.
  Run: `pip install -e example && python -m swl_tasks`, login demo / demo-password.

## Key conventions (htmx 4 specifics that bite)

- Attributes only inherit when written as `hx-vals:inherited` / `hx-confirm:inherited`.
- Non-form elements (placeholders, links) post only `hx-vals` + `hx-include`, plus `placeholder=<id>`.
- `HX-Trigger` events fire after the swap; the source may be detached, so listen on `document`.
- Recipes for rehydrate live on the element (`hx-post` + `hx-vals`), not in sessionStorage.
- Deep links: actions call `set_url(...)`, the page route renders that screen; `kickstart` only for
  state only an action can produce (it waits until placeholders settle: 100 ms quiet, max 5 s).
- Values from users/urls into `hx-vals` or kickstart: always `|tojson`.
- Bootstrap tabs: `hx-trigger="show.bs.tab"`, plus `load, ` on the initially active tab. Without
  Bootstrap: `<nav class="swl-tabs">` with `aria-selected` buttons (see `doc/reference.md`).

## Testing

- Python: `pytest swl example/swl_tasks` (tests are `*_test.py` next to the code; needs
  `pip install -e ".[dev]" -e example/`). pytest runs with `-n5` (xdist) and
  `asyncio_mode = auto` from `pyproject.toml`; for one test use
  `pytest -n0 swl/responses_test.py::test_name`.
- JavaScript: QUnit tests in `swl/test/js-test/swl.test.js`, served by `python -m swl.test.server`
  (open http://localhost:8000/). Headless: `python -m swl.test.run_js_tests` (needs `playwright`
  and `python -m playwright install chromium`; exits 1 on a failure).
- Style: flake8 (`.flake8`, max line length 90, wrap by hand, no formatter), isort with the black
  profile; both from the `dev` extra in `pyproject.toml` (which includes `test`: pytest and
  friends, also what apps need for `swl.test_utils`). CI (`.github/workflows/test.yml`) runs
  pytest on 3.11-3.14, the JS tests, flake8 and isort.
- Before every commit: `flake8 swl example`, `isort --check-only swl example` and the Python
  tests must pass. The pre-push hook (`.githooks/pre-push`, on with
  `git config core.hooksPath .githooks`, once per clone) runs them and stops a push that would
  make CI fail.

## Working agreements

- Python >= 3.11; all dependencies come from PyPI. `env/` is a local virtualenv, ignored.
- Versions come from git tags via `setuptools_scm` (tags like `5.0.0`); `swl/_version.py` is
  generated and git-ignored. Pushing a version tag to GitHub publishes that version to PyPI
  and makes a GitHub release from its CHANGELOG section (`.github/workflows/publish.yml`), and
  PyPI never accepts a version twice. Don't push tags
  unless asked. `.github/workflows/test.yml` runs the tests on every push.
- An x.y.0 release (y goes up) gets highlights: a quote (`> ...`) right below its heading in
  CHANGELOG.md, a few sentences on the main changes since the previous x.y. The website shows
  them as the banner on its home page until the next x.y (`site/news.py`); publishing an x.y.0
  tag without them fails. Bug-fix releases (x.y.z) need none.
- Never push or publish to PyPI; that is the maintainers' decision. No
  `Claude-Session:` lines in commit messages.
- Keep changes on a branch; report behaviour changes and anything left undone.
