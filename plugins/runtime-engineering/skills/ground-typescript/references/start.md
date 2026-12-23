# Decide at the start

What a new TypeScript repo settles before its first file, in `package.json`, `tsconfig.json` and `eslint.config.js`; the starting files in `assets/` set each. A T or X id is the runtime-coding-rulebook's; the facts behind a row are in `rules.md`.

| Decision | Our answer | Page |
|---|---|---|
| Strictness | T1, plus `noImplicitOverride` and `noUncheckedSideEffectImports` | https://www.typescriptlang.org/tsconfig/ |
| Module format, Node | `"module": "nodenext"`, `"type": "module"`, `verbatimModuleSyntax` (T19) | https://www.typescriptlang.org/docs/handbook/modules/guides/choosing-compiler-options.html |
| Module format, bundled pages | X21; a React front end takes its whole tsconfig from /ground-react's starting files | |
| Erasable syntax | `erasableSyntaxOnly`: no enums, runtime namespaces, parameter properties or `import =` | https://www.typescriptlang.org/tsconfig/ and https://nodejs.org/docs/latest-v24.x/api/typescript.md |
| Run vs check vs ship | Node runs scripts and tests; `tsc --noEmit` checks (T8); `tsc` or the bundler emits, with `rewriteRelativeImportExtensions` | https://www.typescriptlang.org/tsconfig/ |
| Ambient types | `"types": ["node"]` named, since the default is empty | https://www.typescriptlang.org/docs/handbook/release-notes/typescript-6-0.html |
| Package face | `exports` and `imports` with `#`, no `paths` (T20); `outDir` and `rootDir` both set; a `source` condition runs `src` through `node --conditions=source` before any build | `rules.md`, Modules and packages |
| Library output | `declaration`, `rootDir`, `outDir`, lowest supported `target` | https://www.typescriptlang.org/docs/handbook/modules/guides/choosing-compiler-options.html |
| Tests | `node --conditions=source --test 'src/**/*.test.ts'` as the `test` script (T22, T25), scoped to `src` so emitted tests in `outDir` never run twice | https://nodejs.org/docs/latest-v24.x/api/test.md |
| Lint | `strictTypeChecked` with `parserOptions.projectService`, the config file named in `allowDefaultProject`; `import-x/no-cycle` with settings naming `.ts` and the `source` condition. The rules on are the rulebook's TypeScript tool gate | https://eslint.org/docs/latest/use/configure/configuration-files, https://typescript-eslint.io/getting-started/typed-linting/, https://typescript-eslint.io/packages/parser/ and https://github.com/un-ts/eslint-plugin-import-x/blob/master/docs/rules/no-cycle.md |
| Development tools | T24; `typescript` stays inside typescript-eslint's supported range; eslint-plugin-import-x, since eslint-plugin-import's peer range lags ESLint's current major | https://typescript-eslint.io/users/dependency-versions/ and https://github.com/un-ts/eslint-plugin-import-x/blob/master/README.md |

## Trap the pages name

Without `verbatimModuleSyntax`, a type imported without `type` passes `tsc` and fails at run time under type stripping; setting it makes `tsc` match Node. https://nodejs.org/docs/latest-v24.x/api/typescript.md and https://www.typescriptlang.org/tsconfig/#verbatimModuleSyntax
