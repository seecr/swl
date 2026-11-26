## begin license ##
#
# "SWL"(Seecr Web Lib) makes developing webbased apps easier
#
# Copyright (C) 2025-2026 Seecr (Seek You Too B.V.) https://seecr.nl
#
# This file is part of "Seecr Web Lib"
#
# "Seecr Web Lib" is licensed under the MIT License; see the LICENSE file.
# SPDX-License-Identifier: MIT
#
## end license ##

import importlib.resources
import json
import pathlib
from urllib.parse import urlsplit

# Fields an entry may have besides "href" (styles) or "src" (scripts): "integrity" (the
# SRI hash), and for tools that check for outdated libraries (SWL ignores them) "package"
# (the npm name and version, e.g. "jstree@3.3.17") or "own": true (our own file, not a
# library).
OPTIONAL_KEYS = ["integrity", "package", "own"]

# The resources of the frameworks SWL supports: see swl/frameworks.py
bootstrap_web_resources = (
    importlib.resources.files("swl.resources") / "bootstrap-web-resources.json"
)
web_resources = bootstrap_web_resources


def _checked(entry, url_key, kind, allowed):
    """A copy of a style (url_key "href") or script ("src") entry, with an "integrity"
    ("" when it has none); ValueError when it is not one."""
    if not isinstance(entry, dict):
        raise ValueError(f"Invalid {kind}: {entry!r}")
    if url_key not in entry:
        raise ValueError(f"Missing {url_key} in {kind} {entry!r}")
    if unknown := set(entry).difference([url_key, *allowed]):
        raise ValueError(f"Invalid key {', '.join(sorted(unknown))} in {kind} {entry!r}")
    return {"integrity": "", **entry}


def _load(path):
    if isinstance(path, str):
        path = pathlib.Path(path)
    return {} if path is None else json.loads(path.read_text())


def _replace_icons(styles, icons_stylesheet):
    if icons_stylesheet is not False:
        icons_stylesheet = _checked(
            dict(icons_stylesheet, icons=True), "href", "style", ["integrity", "icons"]
        )
    result, replaced = [], False
    for style in styles:
        if not style.get("icons"):
            result.append(style)
        elif not replaced:
            replaced = True
            if icons_stylesheet is not False:
                result.append(icons_stylesheet)
    if not replaced and icons_stylesheet is not False:
        result.append(icons_stylesheet)  # resources without an icon font of their own
    return result


class WebResources:
    """The styles and scripts swl/base.j2 loads: those in path (a JSON file with "styles"
    and "scripts"), followed by those in each of the extra files (e.g. a library only some
    applications use).

    The style with "icons": true is the icon font (Bootstrap Icons in SWL's own files).
    icons_stylesheet replaces it: a style ({"href": ..., "integrity": ...}), or False to
    leave it out; None keeps it (swl/icons.py).

    base_url replaces {BASE_URL} in the urls, e.g. an application's own resource file with
    "{BASE_URL}/lib/htmx-4.0.2/htmx.min.js" and "urls.cdn": "https://cdn.seecr.nl"."""

    def __init__(self, path=None, base_url=None, extra=(), icons_stylesheet=None):
        confs = [_load(path or web_resources)]
        if isinstance(extra, (str, pathlib.PurePath)):
            extra = [extra]
        confs.extend(_load(each) for each in extra or ())

        styles = [
            _checked(style, "href", "style", ["icons", *OPTIONAL_KEYS])
            for conf in confs
            for style in conf.get("styles", [])
        ]
        if icons_stylesheet is not None:
            styles = _replace_icons(styles, icons_stylesheet)
        self._styles = [
            {**style, "href": style["href"].format(BASE_URL=base_url)} for style in styles
        ]
        self._scripts = [
            {**script, "src": script["src"].format(BASE_URL=base_url)}
            for script in (
                _checked(script, "src", "script", OPTIONAL_KEYS)
                for conf in confs
                for script in conf.get("scripts", [])
            )
        ]

    @property
    def styles(self):
        return self._styles

    @property
    def scripts(self):
        return self._scripts

    @property
    def origins(self):
        """The origins ("https://cdn.jsdelivr.net") of the styles and scripts that come
        from another site, in order of first use."""
        urls = [s["href"] for s in self._styles] + [s["src"] for s in self._scripts]
        found = []
        for url in urls:
            parts = urlsplit(url)
            origin = f"{parts.scheme}://{parts.netloc}"
            if parts.scheme in ("http", "https") and origin not in found:
                found.append(origin)
        return found
