## begin license ##
#
# "SWL"(Seecr Web Lib) makes developing webbased apps easier
#
# Copyright (C) 2024 Seecr (Seek You Too B.V.) https://seecr.nl
#
# This file is part of "Seecr Web Lib"
#
# "Seecr Web Lib" is licensed under the MIT License; see the LICENSE file.
# SPDX-License-Identifier: MIT
#
## end license ##

import importlib
import os
from urllib.parse import urlencode


def url(location, **params):
    return location if len(params) == 0 else "{}?{}".format(location, urlencode(params))


class Views:
    def __init__(self, name, view_list):
        self._views = {
            view_name: importlib.import_module("." + view_name, name)
            for view_name in view_list
        }

    @property
    def modules(self):
        return self._views.values()

    def __getattr__(self, key):
        if key in self._views:
            return self._views[key]
        return super().__getattribute__(key)


def write_private(path, text, exclusive=False):
    """Write text to path, readable by its owner only (0600), also when the file already
    existed: for secrets such as a key or a password. exclusive: never replace an existing
    file (FileExistsError), e.g. when two processes start at once."""
    flags = os.O_WRONLY | os.O_CREAT | (os.O_EXCL if exclusive else os.O_TRUNC)
    fd = os.open(path, flags, 0o600)
    os.fchmod(fd, 0o600)  # an existing file keeps its mode with os.open
    with os.fdopen(fd, "w") as f:
        f.write(text)
