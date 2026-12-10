"""Inter's files are served under a URL no update changes, each named by its content, kept for good.

Run in Home Assistant's image, as CI does, from the repository's root:

    docker run --rm -v "$PWD/custom_components:/config/custom_components:ro" \
      -v "$PWD/tests:/config/tests:ro" -w /config ghcr.io/home-assistant/home-assistant:stable \
      python3 -m unittest discover -s tests -v
"""

# SPDX-License-Identifier: GPL-3.0-only

from __future__ import annotations

import asyncio
from collections.abc import Callable
import hashlib
import os
from pathlib import Path
import posixpath
import tempfile
from typing import Any
import unittest
from unittest import mock

from aiohttp import ClientResponse, web
from aiohttp.test_utils import TestClient, TestServer
from homeassistant.components.http import KEY_HASS, StaticPathConfig

from custom_components.fluvy.const import FONTS_URL, FluvyRuntime
from custom_components.fluvy.frontend import FontsView, async_register_static

UPRIGHT = b"wOF2 the upright face " * 64
ITALIC = b"wOF2 the italic face " * 64
YEAR = "public, max-age=31536000, immutable"


def built_name(face: str, data: bytes) -> str:
    """Name a face's file as the build does (`packages/bundle/scripts/fonts.mjs`)."""
    return f"{face}-{hashlib.sha256(data).hexdigest()[:8]}.woff2"


class StandIn:
    """What a view asks of Home Assistant: whether it is stopping, and its executor."""

    is_stopping = False

    async def async_add_executor_job(self, target: Callable[..., Any], *args: Any) -> Any:
        """Run a blocking call off the loop, as Home Assistant does."""
        return await asyncio.get_running_loop().run_in_executor(None, target, *args)


class FontsViewTest(unittest.IsolatedAsyncioTestCase):
    """What the fonts' URL answers, through Home Assistant's own view machinery."""

    async def asyncSetUp(self) -> None:
        """Put a build's fonts in a folder and serve it."""
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.fonts = Path(folder.name) / "frontend" / "fonts"
        self.fonts.mkdir(parents=True)
        self.upright = built_name("inter-variable", UPRIGHT)
        (self.fonts / self.upright).write_bytes(UPRIGHT)
        (self.fonts / built_name("inter-italic-variable", ITALIC)).write_bytes(ITALIC)
        (self.fonts / "OFL-Inter.txt").write_text("SIL Open Font License", encoding="utf-8")
        self.client = await serve(FontsView(self.fonts))
        self.addAsyncCleanup(self.client.close)

    async def get(self, name: str, *, follow: bool = False) -> ClientResponse:
        """Ask for a file by its name under the fonts' URL."""
        return await self.client.get(f"{FONTS_URL}/{name}", allow_redirects=follow)

    async def test_a_face_is_served_by_its_name_and_kept_for_a_year(self) -> None:
        """Its name holds its content: no browser asks about it again."""
        response = await self.get(self.upright)
        self.assertEqual(response.status, 200)
        self.assertEqual(await response.read(), UPRIGHT)
        self.assertEqual(response.headers["Cache-Control"], YEAR)
        self.assertEqual(response.content_type, "font/woff2")

    async def test_another_builds_name_of_a_face_is_sent_to_the_one_held(self) -> None:
        """A page still running another build asks for its own cut: it gets this build's."""
        response = await self.get(built_name("inter-variable", b"an older cut"))
        self.assertEqual(response.status, 302)
        self.assertEqual(response.headers["Location"], f"{FONTS_URL}/{self.upright}")
        self.assertEqual(response.headers["Cache-Control"], "no-cache")
        followed = await self.get(built_name("inter-variable", b"an older cut"), follow=True)
        self.assertEqual(await followed.read(), UPRIGHT)
        self.assertEqual(followed.headers["Cache-Control"], YEAR)

    async def test_a_build_installed_before_a_restart_is_served_by_its_names(self) -> None:
        """HACS replaces the folder's files: the view that runs since the start serves the new."""
        newer = b"wOF2 a newer cut " * 64
        (self.fonts / self.upright).unlink()
        renamed = built_name("inter-variable", newer)
        (self.fonts / renamed).write_bytes(newer)
        response = await self.get(renamed)
        self.assertEqual((response.status, await response.read()), (200, newer))
        response = await self.get(self.upright)
        self.assertEqual(response.headers["Location"], f"{FONTS_URL}/{renamed}")

    async def test_where_a_copy_left_an_older_file_beside_it_the_newest_stands_in(self) -> None:
        """A release unzipped over another: each name is served, an unknown one gets the newest."""
        older = built_name("inter-variable", b"wOF2 an older cut")
        (self.fonts / older).write_bytes(b"wOF2 an older cut")
        stamp = (self.fonts / self.upright).stat().st_mtime_ns
        os.utime(self.fonts / older, ns=(stamp - 10**12, stamp - 10**12))
        self.assertEqual((await self.get(older)).status, 200)
        response = await self.get(built_name("inter-variable", b"a third cut"))
        self.assertEqual(response.headers["Location"], f"{FONTS_URL}/{self.upright}")

    async def test_nothing_but_a_face_by_its_built_name_is_served(self) -> None:
        """The licence, a plain name, another kind of file, a face the folder lacks, a way out."""
        for name in (
            "OFL-Inter.txt",
            "inter-variable.woff2",
            "Inter-Variable-0123abcd.woff2",
            "inter-variable-0123abcd.woff",
            "inter-variable-0123abcd.woff2.br",
            "inter-mono-0123abcd.woff2",
            "..%2Fmanifest.json",
            "%2E%2E%2F%2E%2E%2Fconst.py",
        ):
            with self.subTest(name=name):
                self.assertEqual((await self.get(name)).status, 404)

    async def test_without_its_folder_nothing_is_served(self) -> None:
        """A build gone from under a running Home Assistant: a plain 404, never an error."""
        for path in self.fonts.iterdir():
            path.unlink()
        self.fonts.rmdir()
        self.assertEqual((await self.get(self.upright)).status, 404)


class RegisterTest(unittest.IsolatedAsyncioTestCase):
    """What setup serves: the build under its own URL, its fonts under theirs."""

    async def test_the_build_and_its_fonts_are_served_side_by_side(self) -> None:
        """The build's folder as before; the fonts' view on its `fonts/`, beside the build's URL."""
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        frontend_dir = Path(folder.name) / "frontend"
        (frontend_dir / "fonts").mkdir(parents=True)
        (frontend_dir / "fonts" / built_name("inter-variable", UPRIGHT)).write_bytes(UPRIGHT)
        runtime = FluvyRuntime("1.29.0", "abcd1234", frontend_dir, Path(folder.name) / "theme")
        hass = mock.MagicMock()
        hass.http.async_register_static_paths = mock.AsyncMock()
        await async_register_static(hass, runtime)
        hass.http.async_register_static_paths.assert_awaited_once_with(
            [StaticPathConfig("/fluvy-frontend/1.29.0-abcd1234", str(frontend_dir), True)]
        )
        # the entry asks for `../fonts/` from its own folder
        self.assertEqual(posixpath.join(posixpath.dirname(runtime.url_base), "fonts"), FONTS_URL)
        (view,), _ = hass.http.register_view.call_args
        client = await serve(view)
        self.addAsyncCleanup(client.close)
        response = await client.get(f"{FONTS_URL}/{built_name('inter-variable', UPRIGHT)}")
        self.assertEqual(await response.read(), UPRIGHT)


async def serve(view: FontsView) -> TestClient:
    """Serve a view as Home Assistant registers one, on a server of its own."""
    hass = StandIn()
    app = web.Application()
    app[KEY_HASS] = hass
    view.register(hass, app, app.router)
    client = TestClient(TestServer(app))
    await client.start_server()
    return client


if __name__ == "__main__":
    unittest.main()
