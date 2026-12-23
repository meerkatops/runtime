# Decide at the start

What a new Python repo settles before its first file. Each answer goes in `pyproject.toml`, the folder layout and the README, so a builder never has to choose. Each line names the page that says why; Python's facts are in `rules.md`, our rules in the runtime-coding-rulebook by id.

| Decision | Our answer | Page |
|---|---|---|
| Version | The newest stable release that every package the project depends on supports, as the floor; never move ahead of a dependency: `requires-python` declares the minimum version supported and pins nothing; the interpreter a machine runs is set by the environment tool the README names | https://docs.python.org/3/whatsnew/ and https://packaging.python.org/en/latest/guides/writing-pyproject-toml/ |
| Manifest | `pyproject.toml` with `[build-system]` (always present), `[project]`, `[tool]` per tool | https://packaging.python.org/en/latest/guides/writing-pyproject-toml/ and https://packaging.python.org/en/latest/specifications/pyproject-toml/ |
| Layout | `src/<package>/` so the installed package is what runs, never the working copy; `tests/` beside it | https://packaging.python.org/en/latest/discussions/src-layout-vs-flat-layout/ |
| Environment | `python -m venv`, first party; a project manager with a lockfile is a third-party choice the README records | https://docs.python.org/3/library/venv.html |
| Build backend | One of the backends the tutorial lists, named in `[build-system]` | https://packaging.python.org/en/latest/tutorials/packaging-projects/ |
| Commands | `[project.scripts]` entries; a single file declares `# /// script` metadata | https://packaging.python.org/en/latest/guides/writing-pyproject-toml/ and https://packaging.python.org/en/latest/specifications/inline-script-metadata/ |
| Typing | pyright in strict mode, configured in `[tool.pyright]`: P1 | `rules.md` Types |
| Lint and format | ruff, with rule families added by `extend-select`; the gate's commands are the runtime-coding-rulebook's Python tool gate (P2) | `rules.md` Tools |
| Tests | pytest, configured in `[tool.pytest]` with `testpaths = ["tests"]` | `rules.md` Tools |
| Development tools | ruff, pyright and pytest are pinned in a `[dependency-groups]` `dev` group, which is not part of the built package's metadata; `pip install -e . --group dev` installs it. They are the tools the runtime-coding-rulebook's Python tool gate runs; the gate's commands live there | https://packaging.python.org/en/latest/specifications/dependency-groups/ and https://pip.pypa.io/en/stable/cli/pip_install/ |
| Native speed | A Rust extension module where a pure function is measured slow; the Python stays the interface | https://packaging.python.org/en/latest/guides/packaging-binary-extensions/ |

## A repo that does data or machine learning work

It settles these too, and the README records each answer.

| Decision | Our answer | Page |
|---|---|---|
| Array and dataframe library | NumPy for arrays; one dataframe library per repo, named in the README: Polars lazy frames for new work, pandas where a dependency needs it | https://numpy.org/doc/stable/user/whatisnumpy.html and https://docs.pola.rs/user-guide/concepts/lazy-api/ and https://pandas.pydata.org/docs/user_guide/scale.html |
| Data files | Parquet for tables, read lazily and by column; CSV only at the boundary, with its dtypes named | https://docs.pola.rs/user-guide/io/parquet/ and https://pandas.pydata.org/docs/user_guide/scale.html |
| Model storage | One model directory, named in config and outside the package; one fetch command fills it with `snapshot_download(..., revision=<full commit hash>, local_dir=...)`; the run sets `HF_HUB_OFFLINE=1` | https://huggingface.co/docs/huggingface_hub/guides/download and https://huggingface.co/docs/transformers/installation |
| Pinned revisions | A checked-in manifest lists each model's repo id and full commit hash | https://huggingface.co/docs/huggingface_hub/guides/download |
| Weight format | safetensors; a pickle-based file is loaded only when we wrote it | https://huggingface.co/docs/safetensors/index and https://docs.python.org/3/library/pickle.html |
| GPU and CPU wheels | The PyTorch build (CPU or a CUDA version) comes from the index its install selector names; `onnxruntime` or `onnxruntime-gpu`, never both; the README names the build for each machine | https://pytorch.org/get-started/locally/ and https://onnxruntime.ai/docs/get-started/with-python.html |
| Lockfile | A lockfile with file hashes is checked in, so a result can be rerun on the same versions; `pylock.toml` is the standard format | https://packaging.python.org/en/latest/specifications/pylock-toml/ |
| Device and dtype | Read from config and resolved once to a `torch.device` and a dtype that are passed down | https://docs.pytorch.org/docs/stable/notes/cuda.html and https://huggingface.co/docs/transformers/main_classes/model |
| Seeds | One seed in config, applied to every generator at the entry point | https://docs.pytorch.org/docs/stable/notes/randomness.html and https://numpy.org/doc/stable/reference/random/index.html |
| Notebooks | In `notebooks/`, importing the installed package; logic lives in `src/` | https://docs.python.org/3/tutorial/modules.html and https://nbformat.readthedocs.io/en/latest/format_description.html |
| Serving format | ONNX on ONNX Runtime where the model exports and its outputs validate; the providers list comes from config | https://huggingface.co/docs/transformers/serialization and https://onnxruntime.ai/docs/api/python/api_summary.html |
