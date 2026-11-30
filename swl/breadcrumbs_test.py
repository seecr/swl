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

import pytest
from seecr_stdlib.config import Config

from .breadcrumbs import Breadcrumbs
from .swl import SWL


def test_breadcrumbs_are_deprecated():
    with pytest.warns(DeprecationWarning, match="Breadcrumbs: gone in SWL 6"):
        crumbs = Breadcrumbs([])
    crumbs.add("Home", "/action/home")
    crumbs.add("Page", "/action/page", {"id": ["1"]})
    crumbs.add("Home", "/action/home")
    assert crumbs.as_dict() == [
        {"label": "Home", "action": "/action/home", "arguments": {}}
    ]


def test_breadcrumbs_template_is_deprecated():
    swl = SWL(config=Config({}))
    with pytest.warns(DeprecationWarning, match="swl/breadcrumbs.j2"):
        swl.template("swl/breadcrumbs.j2").render(
            breadcrumbs=[], register=lambda name: "/action/x"
        )
