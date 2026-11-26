## begin license ##
#
# "SWL"(Seecr Web Lib) makes developing webbased apps easier
#
# Copyright (C) 2026 Seecr (Seek You Too B.V.) https://seecr.nl
#
# This file is part of "Seecr Web Lib"
#
# "Seecr Web Lib" is licensed under the MIT License; see the LICENSE file.
# SPDX-License-Identifier: MIT
#
## end license ##

import sys
import types
from contextlib import contextmanager

import pytest

from .utils import Views, write_private


@contextmanager
def append_to_syspath(path):
    orig_path = sys.path[:]
    sys.path.append(path)
    try:
        yield
    finally:
        sys.path = orig_path


def test_Views(tmp_path):
    views_dir = tmp_path / "views"
    views_dir.mkdir(parents=True, exist_ok=True)

    (views_dir / "__init__.py").write_text("")
    (views_dir / "a_view.py").write_text("")
    (views_dir / "b_view.py").write_text("")

    with append_to_syspath(tmp_path.as_posix()):
        views = Views(views_dir.stem, ["a_view"])
        assert isinstance(views.a_view, types.ModuleType)
        assert len(views.modules) == 1
        assert list(views.modules)[0] is views.a_view

    with append_to_syspath(tmp_path.as_posix()):
        views = Views(views_dir.stem, ["a_view", "b_view"])
        assert isinstance(views.a_view, types.ModuleType)
        assert isinstance(views.b_view, types.ModuleType)
        assert len(views.modules) == 2


def test_write_private(tmp_path):
    path = tmp_path / "secret"
    write_private(path, "one")
    assert path.read_text() == "one"
    assert path.stat().st_mode & 0o777 == 0o600

    path.chmod(0o644)
    write_private(path, "two")
    assert path.read_text() == "two"
    assert path.stat().st_mode & 0o777 == 0o600

    with pytest.raises(FileExistsError):
        write_private(path, "three", exclusive=True)
    assert path.read_text() == "two"
