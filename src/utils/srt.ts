export interface LyricCaption {
  start: number;
  end: number;
  text: string;
}

const SRT_TIMESTAMP =
  /^(\d{2}):(\d{2}):(\d{2}),(\d{3}) --> (\d{2}):(\d{2}):(\d{2}),(\d{3})$/;

function toSeconds(
  hours: string,
  minutes: string,
  seconds: string,
  milliseconds: string,
): number {
  return (
    Number(hours) * 3600 +
    Number(minutes) * 60 +
    Number(seconds) +
    Number(milliseconds) / 1000
  );
}

export function parseSrt(contents: string): LyricCaption[] {
  return contents
    .replace(/^\uFEFF/, '')
    .split(/\r?\n\s*\r?\n/)
    .flatMap((block) => {
      const lines = block.trim().split(/\r?\n/);
      const timeLineIndex = lines.findIndex((line) =>
        SRT_TIMESTAMP.test(line.trim()),
      );
      if (timeLineIndex < 0) return [];

      const match = lines[timeLineIndex].trim().match(SRT_TIMESTAMP);
      const text = lines
        .slice(timeLineIndex + 1)
        .join(' ')
        .trim();
      if (!match || !text) return [];

      return [
        {
          start: toSeconds(match[1], match[2], match[3], match[4]),
          end: toSeconds(match[5], match[6], match[7], match[8]),
          text,
        },
      ];
    });
}
