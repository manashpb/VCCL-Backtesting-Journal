"""Add missing categories/tags from a read-only Trading Journal database."""
from contextlib import closing
import argparse
import json
from pathlib import Path
import sqlite3


def sync(source_path, target_path, backup_path):
    if source_path.resolve() == target_path.resolve():
        raise ValueError('Trading and backtesting databases must be different')
    if not source_path.is_file() or not target_path.is_file():
        raise ValueError('Both journal databases must already exist')
    if backup_path.exists():
        raise ValueError('Backup path already exists')
    source = sqlite3.connect(source_path.resolve().as_uri() + '?mode=ro', uri=True)
    target = sqlite3.connect(target_path)
    target.execute('PRAGMA foreign_keys=ON')
    try:
        categories = source.execute('SELECT id,name FROM tag_categories ORDER BY id').fetchall()
        tags = source.execute('SELECT categoryId,name FROM tags ORDER BY id').fetchall()
        backup_path.parent.mkdir(parents=True, exist_ok=True)
        with closing(sqlite3.connect(backup_path)) as backup:
            target.backup(backup)
        added_categories = added_tags = 0
        with target:
            mapping = {}
            for category_id, name in categories:
                cursor = target.execute('INSERT OR IGNORE INTO tag_categories(name) VALUES (?)', (name,))
                added_categories += cursor.rowcount
                mapping[category_id] = target.execute('SELECT id FROM tag_categories WHERE name=?', (name,)).fetchone()[0]
            for category_id, name in tags:
                cursor = target.execute('INSERT OR IGNORE INTO tags(categoryId,name) VALUES (?,?)', (mapping[category_id], name))
                added_tags += cursor.rowcount
            for category_id, name in tags:
                assert target.execute('SELECT 1 FROM tags WHERE categoryId=? AND name=?', (mapping[category_id],name)).fetchone()
        return {'categories_added':added_categories,'tags_added':added_tags,'total_categories':target.execute('SELECT count(*) FROM tag_categories').fetchone()[0],'total_tags':target.execute('SELECT count(*) FROM tags').fetchone()[0]}
    finally:
        source.close();target.close()


if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--source',type=Path,required=True)
    p.add_argument('--target',type=Path,required=True)
    p.add_argument('--backup',type=Path,required=True)
    args = p.parse_args()
    print(json.dumps(sync(args.source,args.target,args.backup)))
