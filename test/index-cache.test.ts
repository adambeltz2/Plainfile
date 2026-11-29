import { describe, expect, it } from 'vitest';
import { isOrphanCache } from '../web/index-cache';

const ID = '694d85ce-5f66-4685-ba23-cec944195609';
const OTHER = '11111111-2222-4333-8444-555555555555';

describe('isOrphanCache', () => {
  it('keeps the saved index of a folder that is still remembered, and drops one that was forgotten', () => {
    expect(isOrphanCache(ID, new Set([ID]))).toBe(false);
    expect(isOrphanCache(OTHER, new Set([ID]))).toBe(true);
  });

  it('drops indexes saved under a plain folder name, from before folders had ids (two folders called "Notes" shared one)', () => {
    expect(isOrphanCache('Notes', new Set([ID]))).toBe(true);
  });

  it('keeps cloud folders, which are named by service and path', () => {
    expect(isOrphanCache('Dropbox: /Work', new Set([ID]))).toBe(false);
    expect(isOrphanCache('Dropbox', new Set([ID]))).toBe(false);
    expect(isOrphanCache('OneDrive: /Notes', new Set([ID]))).toBe(false);
  });

  it('does not mistake a local folder whose name starts with those words for a cloud folder', () => {
    expect(isOrphanCache('Dropboxed notes', new Set([ID]))).toBe(true);
  });
});
