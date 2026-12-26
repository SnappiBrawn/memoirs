import { describe, expect, it } from 'vitest';
import { parseSrt } from './srt';

describe('parseSrt', () => {
  it('parses SRT blocks with BOM and multi-line captions', () => {
    const raw =
      '\uFEFF1\r\n00:00:13,200 --> 00:00:15,400\r\nUnder the stars\r\nwe gently sway\r\n\r\n2\r\n00:00:15,500 --> 00:00:17,700\r\nHolding hearts';

    expect(parseSrt(raw)).toEqual([
      { start: 13.2, end: 15.4, text: 'Under the stars we gently sway' },
      { start: 15.5, end: 17.7, text: 'Holding hearts' },
    ]);
  });
});
