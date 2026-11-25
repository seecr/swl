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

__all__ = ["SessionSecretKey"]

import secrets
import string

from swl.utils import write_private

ALPHABET = string.ascii_letters + string.digits


class SessionSecretKey:
    """The key that signs the session cookies: read from path, or made (64 random letters
    and digits, from `secrets`) and written there, readable by the owner only."""

    def __init__(self, path):
        if path.exists():
            self.key = path.read_text().strip()
        else:
            self.key = "".join(secrets.choice(ALPHABET) for _ in range(64))
            write_private(path, self.key, exclusive=True)
