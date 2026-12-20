from importlib.metadata import PackageNotFoundError, version

from .client import (
    RemoteCraft,
    RemoteCraftCommandError,
    RemoteCraftConnectionError,
    RemoteCraftError,
    RemoteCraftNavigationError,
    RemoteCraftPauseError,
    RemoteCraftProtocolError,
    RemoteCraftTargetError,
    RemoteCraftTimeoutError,
    PlayerPosition,
)
from .models import Block, Entity, Position

try:
    __version__ = version("remotecraft")
except PackageNotFoundError:  # pragma: no cover - only possible from an unpackaged source tree
    __version__ = "0.0.0"

__all__ = [
    "Block",
    "Entity",
    "RemoteCraft",
    "RemoteCraftCommandError",
    "RemoteCraftConnectionError",
    "RemoteCraftError",
    "RemoteCraftNavigationError",
    "RemoteCraftPauseError",
    "RemoteCraftProtocolError",
    "RemoteCraftTargetError",
    "RemoteCraftTimeoutError",
    "PlayerPosition",
    "Position",
    "__version__",
]
