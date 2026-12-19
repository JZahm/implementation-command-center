import { fixture } from "./fixture";
import { validate } from "./domain";
import type { Store } from "./model";
export const key = "icc.demo";
export function restore(value: string | null) {
  return validate(value === null ? fixture() : JSON.parse(value));
}
export function load() {
  try {
    return restore(localStorage.getItem(key));
  } catch {
    return null;
  }
}
export function save(s: Store) {
  validate(s);
  localStorage.setItem(key, JSON.stringify(s));
}
