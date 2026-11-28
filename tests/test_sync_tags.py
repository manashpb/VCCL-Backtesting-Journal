from contextlib import closing
import hashlib
import importlib.util
from pathlib import Path
import sqlite3
import tempfile
import unittest

spec=importlib.util.spec_from_file_location('sync_tags',Path(__file__).resolve().parents[1]/'scripts'/'sync-journal-tags.py')
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class TagSyncTests(unittest.TestCase):
    def test_additive_idempotent_and_source_unchanged(self):
        with tempfile.TemporaryDirectory() as folder:
            root=Path(folder)
            source,target=root/'source.db',root/'target.db'
            for path in (source,target):
                with closing(sqlite3.connect(path)) as db:
                    db.executescript('CREATE TABLE tag_categories(id INTEGER PRIMARY KEY,name TEXT UNIQUE); CREATE TABLE tags(id INTEGER PRIMARY KEY,categoryId INTEGER REFERENCES tag_categories(id),name TEXT,UNIQUE(categoryId,name));')
            with closing(sqlite3.connect(source)) as db:
                db.executescript("INSERT INTO tag_categories VALUES(10,'Setup'),(20,'Execution'); INSERT INTO tags VALUES(30,10,'Breakout'),(31,10,'Reversal'),(32,20,'Breakout');")
            with closing(sqlite3.connect(target)) as db:
                db.executescript("INSERT INTO tag_categories VALUES(1,'Setup'),(2,'Custom'); INSERT INTO tags VALUES(1,1,'Breakout'),(2,2,'Keep me');")
            before=hashlib.sha256(source.read_bytes()).hexdigest()
            result=module.sync(source,target,root/'backup.db')
            self.assertEqual(result,{'categories_added':1,'tags_added':2,'total_categories':3,'total_tags':4})
            self.assertEqual(hashlib.sha256(source.read_bytes()).hexdigest(),before)
            with closing(sqlite3.connect(target)) as db:
                self.assertEqual(db.execute('SELECT name FROM tags WHERE id=2').fetchone()[0],'Keep me')
            self.assertEqual(module.sync(source,target,root/'backup2.db')['tags_added'],0)


if __name__=='__main__':unittest.main()
