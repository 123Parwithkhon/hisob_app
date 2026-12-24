// Демо живёт только в этой вкладке и под своим id, настоящие данные не трогает
export const DEMO_ID = "demo";
const FLAG = "hisob-ui:demo";

export function isDemo(): boolean {
  try {
    return sessionStorage.getItem(FLAG) === "1";
  } catch {
    return false;
  }
}
export const setDemo = (on: boolean): void =>
  on ? sessionStorage.setItem(FLAG, "1") : sessionStorage.removeItem(FLAG);