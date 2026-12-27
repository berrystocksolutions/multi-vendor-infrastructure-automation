import json
import unittest

from infrastructure_drift import Tools


def inventory(*resources: dict) -> str:
    return json.dumps({"schema_version": 1, "resources": list(resources)})


def resource(identifier: str, content: str = "192.0.2.10") -> dict:
    return {
        "provider": "cloudflare",
        "kind": "dns_record",
        "id": identifier,
        "name": f"{identifier}.example",
        "attributes": {"content": content},
    }


class InfrastructureDriftTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self) -> None:
        self.tool = Tools()

    async def test_identical_inventory(self) -> None:
        data = inventory(resource("api"))
        result = await self.tool.compare_infrastructure_inventory(data, data)
        self.assertTrue(result["in_sync"])
        self.assertEqual(result["summary"], {"missing": 0, "unexpected": 0, "changed": 0})

    async def test_reports_changed_missing_and_unexpected_without_values(self) -> None:
        desired = inventory(resource("api"), resource("missing"))
        actual = inventory(resource("api", "192.0.2.20"), resource("extra"))
        result = await self.tool.compare_infrastructure_inventory(desired, actual)
        self.assertFalse(result["in_sync"])
        self.assertEqual(result["summary"], {"missing": 1, "unexpected": 1, "changed": 1})
        self.assertEqual(
            {item["status"] for item in result["items"]}, {"changed", "missing", "unexpected"}
        )
        self.assertNotIn("192.0.2.", json.dumps(result))

    async def test_invalid_and_duplicate_resources_return_error_without_input(self) -> None:
        valid = inventory(resource("api"))
        for invalid in ("not-json-SECRET", inventory(resource("api"), resource("api"))):
            with self.subTest(invalid=invalid):
                result = await self.tool.compare_infrastructure_inventory(invalid, valid)
                self.assertIn("Invalid desired inventory", result["error"])
                self.assertNotIn("SECRET", json.dumps(result))

    async def test_empty_and_oversized_inventory_return_errors(self) -> None:
        valid = inventory(resource("api"))
        empty_result = await self.tool.compare_infrastructure_inventory(valid, inventory())
        self.assertIn("actual inventory must contain", empty_result["error"])
        size_result = await self.tool.compare_infrastructure_inventory("x" * 128_001, valid)
        self.assertIn("128000-byte limit", size_result["error"])


if __name__ == "__main__":
    unittest.main()
