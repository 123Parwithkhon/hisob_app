export const toMinor = (value: number): number => Math.round(value * 100);
export const fromMinor = (minor: number): number => minor / 100;
export const addMoney = (a: number, b: number): number => fromMinor(toMinor(a) + toMinor(b));