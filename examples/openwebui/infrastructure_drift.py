"""
title: Infrastructure Inventory Drift
author: Berrystock Solutions
author_url: https://github.com/berrystocksolutions
description: Compare two supplied infrastructure inventories without cloud access.
version: 0.1.0
requirements: multi-vendor-infrastructure-automation==0.1.0
"""

import asyncio

from pydantic import ValidationError

from mvia.drift import compare
from mvia.models import Inventory

_MAX_INVENTORY_BYTES = 128_000


def _compare_inventories(desired_json: str, actual_json: str) -> dict:
    inventories = []
    for label, content in (("desired", desired_json), ("actual", actual_json)):
        if len(content.encode("utf-8")) > _MAX_INVENTORY_BYTES:
            return {"error": f"{label} inventory exceeds the 128000-byte limit"}
        try:
            inventory = Inventory.model_validate_json(content)
        except ValidationError:
            return {
                "error": (
                    f"Invalid {label} inventory: expected schema_version 1 and valid resources "
                    "with unique provider/kind/id identities."
                )
            }
        if not inventory.resources:
            return {"error": f"{label} inventory must contain at least one resource"}
        inventories.append(inventory)

    report = compare(inventories[0], inventories[1])
    return {
        "scope": "supplied inventories only; discovery and completeness are not verified",
        "in_sync": report.in_sync,
        "summary": report.summary,
        "items": [
            {"status": item.status, "key": item.key, "differences": item.differences}
            for item in report.items
        ],
    }


class Tools:
    async def compare_infrastructure_inventory(self, desired_json: str, actual_json: str) -> dict:
        """
        Compare supplied desired and observed infrastructure inventories.
        Does not discover resources, check completeness, or modify infrastructure.
        :param desired_json: JSON inventory containing the intended resources.
        :param actual_json: JSON inventory containing the observed resources.
        """
        return await asyncio.to_thread(_compare_inventories, desired_json, actual_json)
