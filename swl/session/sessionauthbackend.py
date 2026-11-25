## begin license ##
#
# "SWL"(Seecr Web Lib) makes developing webbased apps easier
#
# Copyright (C) 2024, 2026 Seecr (Seek You Too B.V.) https://seecr.nl
#
# This file is part of "Seecr Web Lib"
#
# "Seecr Web Lib" is licensed under the MIT License; see the LICENSE file.
# SPDX-License-Identifier: MIT
#
## end license ##

from starlette.authentication import AuthCredentials, AuthenticationBackend

__all__ = ["SessionAuthBackend", "ADMIN_SCOPE"]


ADMIN_SCOPE = "role:admin"


class SessionAuthBackend(AuthenticationBackend):
    """The user whose username is in the session (account.login puts it there), from the
    userbase. Scopes: "authenticated", plus "role:admin" for an administrator (e.g. for
    MenuItem(scope="role:admin")). A user that no longer exists is not logged in."""

    def __init__(self, userbase, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self._userbase = userbase

    async def authenticate(self, conn):
        if (username := conn.session.get("username")) is None:
            return None
        try:
            user = self._userbase.get(username)
        except ValueError:  # not a valid username
            user = None
        if user is None:
            return None
        scopes = ["authenticated"]
        if getattr(user, "admin", False):
            scopes.append(ADMIN_SCOPE)
        return AuthCredentials(scopes), user
