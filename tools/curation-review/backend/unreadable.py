"""(T1232 follow-up) A review input that is THERE but cannot be read (not JSON): the same named-file answer a missing one
gets. `InputUnreadable` is a ValueError (the readers raised ValueError before), and `app.py` turns it into the 503 that
names the file and its re-make command, as it does a FileNotFoundError (T434); a plain ValueError was a 500."""
from __future__ import annotations


class InputUnreadable(ValueError):
    """`<file> cannot be read (<why>). Re-make it: <command>`"""
