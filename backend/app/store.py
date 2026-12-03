"""Storage: one DynamoDB table (PK/SK strings). MemoryStore is used by tests and the dev server."""

from __future__ import annotations

import json
import os
from decimal import Decimal
from pathlib import Path
from typing import Any


def _to_plain(value: Any) -> Any:
    if isinstance(value, Decimal):
        return int(value) if value == value.to_integral_value() else float(value)
    if isinstance(value, dict):
        return {k: _to_plain(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_to_plain(v) for v in value]
    return value


class Store:
    def get(self, pk: str, sk: str) -> dict | None: ...
    def put(self, item: dict) -> None: ...
    def delete(self, pk: str, sk: str) -> None: ...
    def query(self, pk: str, prefix: str = "", newest_first: bool = False, limit: int | None = None) -> list[dict]: ...


class DynamoStore(Store):
    def __init__(self, table_name: str):
        import boto3  # provided by the Lambda runtime

        self.table = boto3.resource("dynamodb").Table(table_name)

    def get(self, pk, sk):
        item = self.table.get_item(Key={"PK": pk, "SK": sk}).get("Item")
        return _to_plain(item) if item else None

    def put(self, item):
        self.table.put_item(Item=json.loads(json.dumps(item), parse_float=Decimal))

    def delete(self, pk, sk):
        self.table.delete_item(Key={"PK": pk, "SK": sk})

    def query(self, pk, prefix="", newest_first=False, limit=None):
        from boto3.dynamodb.conditions import Key

        cond = Key("PK").eq(pk) & Key("SK").begins_with(prefix) if prefix else Key("PK").eq(pk)
        kwargs: dict[str, Any] = {"KeyConditionExpression": cond, "ScanIndexForward": not newest_first}
        items: list[dict] = []
        while True:
            if limit:
                kwargs["Limit"] = limit - len(items)
            page = self.table.query(**kwargs)
            items += page.get("Items", [])
            if "LastEvaluatedKey" not in page or (limit and len(items) >= limit):
                break
            kwargs["ExclusiveStartKey"] = page["LastEvaluatedKey"]
        return [_to_plain(i) for i in items]


class MemoryStore(Store):
    """In-memory store; optionally persisted to a JSON file (dev server)."""

    def __init__(self, path: str | None = None):
        self.path = Path(path) if path else None
        self.items: dict[tuple[str, str], dict] = {}
        if self.path and self.path.exists():
            for item in json.loads(self.path.read_text()):
                self.items[(item["PK"], item["SK"])] = item

    def _save(self):
        if self.path:
            self.path.write_text(json.dumps(list(self.items.values()), ensure_ascii=False))

    def get(self, pk, sk):
        item = self.items.get((pk, sk))
        return json.loads(json.dumps(item)) if item else None

    def put(self, item):
        self.items[(item["PK"], item["SK"])] = json.loads(json.dumps(item))
        self._save()

    def delete(self, pk, sk):
        self.items.pop((pk, sk), None)
        self._save()

    def query(self, pk, prefix="", newest_first=False, limit=None):
        found = sorted((i for (p, s), i in self.items.items() if p == pk and s.startswith(prefix)), key=lambda i: i["SK"])
        if newest_first:
            found.reverse()
        return json.loads(json.dumps(found[:limit] if limit else found))


def default_store() -> Store:
    if os.environ.get("TABLE_NAME"):
        return DynamoStore(os.environ["TABLE_NAME"])
    return MemoryStore(os.environ.get("DEV_DATA_FILE"))
