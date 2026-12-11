import { useEffect, useState } from "react";

/** 넓은 화면 배치(지판 옆에 학습 패널) 기준. styles.css의 같은 미디어 쿼리와 맞춘다. */
export const WIDE_LAYOUT_QUERY = "(min-width: 860px) and (orientation: landscape), (min-width: 960px)";

export function useMediaQuery(query: string) {
  const get = () => (typeof window !== "undefined" && typeof window.matchMedia === "function" ? window.matchMedia(query).matches : false);
  const [matches, setMatches] = useState(get);
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const list = window.matchMedia(query);
    const onChange = () => setMatches(list.matches);
    onChange();
    list.addEventListener("change", onChange);
    return () => list.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}
