"""Import Quran content with an unpublished Telegram Serverless handler."""
import argparse
from contextlib import closing
import json
import os
from pathlib import Path
import shutil
import sqlite3
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
MAX_BATCH_BYTES = 100_000
BATCH_SIZE = 25
CLI = ["npm", "exec", "--yes", "--package=@tgcloud/cli@0.3.0", "--", "tgcloud"]

IMPORT_HANDLER = """\
import { db } from 'sdk';
import { ayahs } from '../schema.js';

export default async function ({ rows }) {
  const written = await db.insert(ayahs).values(rows)
    .onConflictDoNothing({ target: ayahs.id }).returning({ id: ayahs.id }).all();
  return { inserted: written.length };
}
"""


def text_json(data):
    return json.dumps(data, ensure_ascii=False, separators=(",", ":"))


def load_ayahs(directory):
    surahs = json.loads((ROOT / "quran.json").read_text(encoding="utf-8"))
    positions = {}
    for surah in surahs:
        for ayah in range(1, surah["ayahs"] + 1):
            positions[surah["number"], ayah] = len(positions) + 1
    rows = {i: dict(id=i, abuAdel=None, kuliev=None, tafsir=None, photo=None, audio=None)
            for i in positions.values()}
    sources = {
        "translations": "SELECT surah, ayah, translator, text FROM translations",
        "tafsir": "SELECT surah, ayah, 'tafsir', text FROM tafsirs",
        "ayah-photos": "SELECT surah, ayah, 'photo', file_id FROM ayah_photos",
        "keys": "SELECT CAST(key AS INTEGER), value FROM keys",
    }
    for database, query in sources.items():
        filename = f"{database}.db"
        for suffix in ("", "-wal"):
            source = ROOT / (filename + suffix)
            if source.is_file():
                shutil.copyfile(source, directory / source.name)
        with closing(sqlite3.connect(directory / filename)) as db:
            for record in db.execute(query):
                if database == "keys":
                    ayah_id, value = record
                    rows[ayah_id]["audio"] = value
                else:
                    surah, ayah, field, value = record
                    rows[positions[surah, ayah]][field] = value
    return list(rows.values())


def make_batches(rows):
    batch = []
    for row in rows:
        candidate = [*batch, row]
        if batch and (len(candidate) > BATCH_SIZE or
                      len(text_json({"rows": candidate}).encode()) > MAX_BATCH_BYTES):
            yield batch
            batch = [row]
        else:
            batch = candidate
        if len(batch) == 1 and len(text_json({"rows": batch}).encode()) > MAX_BATCH_BYTES:
            raise ValueError(f"Ayah {row['id']} exceeds the CLI payload limit")
    if batch:
        yield batch


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apply", action="store_true", help="write missing rows to Telegram")
    parser.add_argument("--from-id", type=int, default=1, help="resume from this global ayah ID")
    args = parser.parse_args()
    if args.apply and not os.environ.get("TGCLOUD_TOKEN"):
        parser.error("--apply requires TGCLOUD_TOKEN in the environment")
    with tempfile.TemporaryDirectory(prefix="m-hosary-import-") as temp:
        directory = Path(temp)
        rows = load_ayahs(directory)
        if not 1 <= args.from_id <= len(rows):
            parser.error(f"--from-id must be between 1 and {len(rows)}")
        batches = list(make_batches(rows[args.from_id - 1:]))
        print(f"{sum(map(len, batches))} ayahs in {len(batches)} batches", flush=True)
        for field in ("abuAdel", "kuliev", "tafsir", "photo", "audio"):
            print(f"{field}: {sum(bool(row[field]) for row in rows)}", flush=True)
        if not args.apply:
            return
        handlers = directory / "tgcloud" / "handlers"
        handlers.mkdir(parents=True)
        (directory / "tgcloud.jsonc").write_text("{}\n", encoding="utf-8")
        shutil.copyfile(ROOT / "tgcloud/schema.js", directory / "tgcloud/schema.js")
        (handlers / "message.js").write_text(IMPORT_HANDLER, encoding="utf-8")
        for batch in batches:
            print(f"Importing IDs {batch[0]['id']}–{batch[-1]['id']}", flush=True)
            status = subprocess.run(
                [*CLI, "run", "handlers/message", text_json({"rows": batch})], cwd=directory
            ).returncode
            if status:
                parser.exit(status, f"Resume with --apply --from-id {batch[0]['id']}\n")


if __name__ == "__main__":
    main()
