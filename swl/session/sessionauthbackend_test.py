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

from starlette.responses import PlainTextResponse
from starlette.routing import Route
from starlette.testclient import TestClient

from swl import SWL
from swl.test_utils import assert_success, create_app, login_user
from swl.userbase import Userbase
from swl.views import account

from .sessionauthbackend import ADMIN_SCOPE, SessionAuthBackend


class Conn:
    def __init__(self, username):
        self.session = {"username": username}


async def test_scopes(tmp_path):
    userbase = Userbase.for_testing(tmp_path)
    userbase.create("boss", "secret123", admin=True)
    userbase.create("bob", "secret123")
    backend = SessionAuthBackend(userbase=userbase)

    credentials, user = await backend.authenticate(Conn("boss"))
    assert credentials.scopes == ["authenticated", ADMIN_SCOPE]
    assert user.username == "boss"
    credentials, user = await backend.authenticate(Conn("bob"))
    assert credentials.scopes == ["authenticated"]


async def test_user_gone(tmp_path):
    userbase = Userbase.for_testing(tmp_path)
    backend = SessionAuthBackend(userbase=userbase)
    assert await backend.authenticate(Conn("nobody")) is None
    assert await backend.authenticate(Conn("not a name!")) is None

    class NoSession:
        session = {}

    assert await backend.authenticate(NoSession()) is None


async def page(request, **kwargs):
    return PlainTextResponse(f"logged in: {request.user.is_authenticated}")


async def test_deleted_user_is_logged_out(tmp_path):
    userbase = Userbase.for_testing(tmp_path)
    userbase.create("admin", "admin_password", admin=True)
    userbase.create("bob", "secret123")
    swl = SWL(config={})
    swl.register_modules(account)
    swl.register_action_kwargs(userbase=userbase)
    route = Route("/page", endpoint=swl.endpoint(page, authenticated=False))
    client = TestClient(await create_app(swl, userbase, routes=[route]))

    login_user(client, "bob", "secret123")
    assert client.get("/page").text == "logged in: True"

    userbase.delete("bob")
    # a page that looks at request.user: was an error 500 (request.user was None)
    response = client.get("/page")
    assert response.status_code == 200
    assert response.text == "logged in: False"
    response = client.post(swl.register("show_account"))
    assert response.status_code == 403
    login = client.post(
        "/login", data={"username": "admin", "password": "admin_password"}
    )
    assert_success(login)
