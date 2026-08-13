/**
 * Páginas a exibir na paginação numerada, com reticências nos buracos.
 *
 * Sempre inclui a primeira e a última página e mostra `siblings` vizinhos ao
 * redor da atual. Um buraco de exatamente 1 página vira a própria página (não
 * vale uma reticência para esconder um número só).
 */
export type PageItem = number | "ellipsis";

export function pageRange(current: number, total: number, siblings = 1): PageItem[] {
  if (total <= 1) return total === 1 ? [1] : [];

  const wanted = new Set<number>([1, total]);
  for (let p = current - siblings; p <= current + siblings; p++) {
    if (p >= 1 && p <= total) wanted.add(p);
  }

  const sorted = [...wanted].sort((a, b) => a - b);
  const items: PageItem[] = [];
  let prev = 0;
  for (const p of sorted) {
    if (p - prev === 2) items.push(p - 1);
    else if (p - prev > 2) items.push("ellipsis");
    items.push(p);
    prev = p;
  }
  return items;
}
