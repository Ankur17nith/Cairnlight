export interface Category {
  id: string
  label: string
  blurb: string
  /** 7 rows of 7 characters, '#' for a lit dot. */
  icon: string[]
}

/**
 * The categories p/errfp puts an error in (see Fingerprint.Category). The
 * blurbs are plain descriptions of where each kind of message comes from.
 */
export const CATEGORIES: Category[] = [
  { id: 'typecheck', label: 'Type check', blurb: "The type-checker's messages, such as undefined: x. They are Go's own, which Gno reuses.", icon: ['#######', '#.....#', '#.###.#', '#.#.#.#', '#.###.#', '#.....#', '#######'] },
  { id: 'parse', label: 'Parse', blurb: 'Syntax errors from the parser, before the code is type-checked.', icon: ['..#.#..', '.#...#.', '#.....#', '.#...#.', '#.....#', '.#...#.', '..#.#..'] },
  { id: 'preprocess', label: 'Preprocess', blurb: "Errors Gno's own preprocessing raises before the code runs.", icon: ['#.....#', '.#...#.', '..#.#..', '...#...', '..#.#..', '.#...#.', '#.....#'] },
  { id: 'import', label: 'Import', blurb: 'A package that cannot be found or imported.', icon: ['...#...', '...#...', '...#...', '#######', '..###..', '...#...', '.......'] },
  { id: 'package', label: 'Package', blurb: 'Problems with the package itself: its files, its name, gnomod.toml.', icon: ['.#####.', '#.....#', '#######', '#.....#', '#.....#', '#.....#', '#######'] },
  { id: 'panic', label: 'Panic', blurb: 'Runtime panics, including a realm panicking with its own message.', icon: ['...#...', '..###..', '..#.#..', '.#...#.', '.#.#.#.', '#.....#', '#######'] },
  { id: 'test', label: 'Test', blurb: 'A test that failed, with its own output.', icon: ['.......', '......#', '.....#.', '#...#..', '.#.#...', '..#....', '.......'] },
  { id: 'tool', label: 'Tool', blurb: 'Messages from the gno command itself, such as a package that is not in the standard library.', icon: ['#.....#', '.#...#.', '..###..', '...#...', '...#...', '...#...', '...#...'] },
  { id: 'other', label: 'Other', blurb: 'Errors that no category rule claimed.', icon: ['.......', '.#####.', '.......', '.#####.', '.......', '.#####.', '.......'] },
]
