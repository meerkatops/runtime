---
name: ground-python
description: Best practices for writing well-structured modern Python, grounded in the Python docs and respected guides, read this session. Use for any claim about Python, and before writing or reviewing Python.
---

# ground-python

Base every Python claim on a page read this session, with its URL beside it; the pages are in [sources](references/sources.md).

- Place code under `src/` and tests under `tests/`.
- Declare everything in `pyproject.toml`: build system, project, `requires-python` and dependency groups.
- Install editable into a virtual environment and run everything from it.
- Annotate public APIs fully, using built-in generics and `X | None`.
- Run pyright from `[tool.pyright]` in strict mode for new code.
- Set Ruff `lint.select` explicitly; run `ruff check --fix`, then `ruff format`.
- Catch specific exceptions, derive errors from `Exception` and raise `ValueError` for violated preconditions.
- Run pytest with `--import-mode=importlib` against the installed package.
- Vectorize over columns and profile before reaching for Numba or Cython.
- Fit every transform on training data inside a Pipeline and pass an integer `random_state`.
- Keep functions under 40 lines and lines under 100 characters.

The `python-engineer` agent builds by these practices and `python-review` judges by them.
