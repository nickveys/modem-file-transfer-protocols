export interface SampleFile {
  name: string;
  blurb: string;
  data: Uint8Array;
}

const encoder = new TextEncoder();

export const SAMPLES: SampleFile[] = [
  {
    name: 'hello-modem.txt',
    blurb: 'A friendly greeting — one short block for every protocol.',
    data: encoder.encode(
      'HELLO, MODEM!\n\nThis is a tiny file, sent the old way — one packet at a time,\nwaiting for an ACK before the next one goes out.\n',
    ),
  },
  {
    name: 'bbs-note.txt',
    blurb: 'A longer text file that fills several blocks.',
    data: encoder.encode(
      'SYSOP NOTE — Welcome to the 2400-baud lounge.\n'.repeat(12) +
        '\nDial in, log on, and pick a protocol. XMODEM was the safe\nchoice, YMODEM added filenames, ZMODEM went wild, and\nKermit tried to survive phone lines that ate bits.\n',
    ),
  },
  {
    name: 'byte-pattern.bin',
    blurb: 'All 256 byte values — watch how ZMODEM escapes control bytes.',
    data: Uint8Array.from({ length: 256 }, (_, i) => i),
  },
];

export const MAX_FILE_BYTES = 256 * 1024;