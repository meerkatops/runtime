// How a checks file is written, shared by gate.mjs and checks.mjs; a repo that copies gate.mjs copies this beside it.
import { chmodSync, closeSync, constants, fchmodSync, mkdirSync, openSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";

/**
 * Opens `path` to be written from empty, this user's alone, refusing a symlink there; its folder is made 0700, and one
 * that is ours alone (`own`) is tightened, while a folder the caller named is left as it is.
 * @param {string} path @param {boolean} own @returns {number} the file descriptor
 */
export function openPrivate(path, own) {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  if (own) chmodSync(dirname(path), 0o700);
  const fd = openSync(path, constants.O_WRONLY | constants.O_CREAT | constants.O_TRUNC | constants.O_NOFOLLOW, 0o600);
  fchmodSync(fd, 0o600);
  return fd;
}

/** @param {string} path @param {string} text @param {boolean} own as openPrivate's */
export function writePrivate(path, text, own) {
  const fd = openPrivate(path, own);
  try {
    writeFileSync(fd, text);
  } finally {
    closeSync(fd);
  }
}
