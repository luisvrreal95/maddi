import type { GetBillboardOutput } from "@/lib/api.gen";

export type Billboard = GetBillboardOutput;

// What the list already loaded, so a detail opens with its photo and figures in place while it refreshes.
const loaded = new Map<string, Billboard>();

export function rememberBillboards(billboards: Billboard[]): void {
  for (const billboard of billboards) loaded.set(billboard.id, billboard);
}

export function recallBillboard(id: string): Billboard | undefined {
  return loaded.get(id);
}
