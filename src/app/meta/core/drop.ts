/** Takes out of `list` whatever is `gone`, the list itself staying the same one: an object from the
 *  save is changed in place, never swapped, since somebody may be holding it (D566). */
export function drop<T>(list: T[], gone: (x: T) => boolean): void {
  let n = 0;
  for (const x of [...list]) if (!gone(x)) list[n++] = x;
  list.length = n;
}
