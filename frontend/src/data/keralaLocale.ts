import type { Product } from "@/api/types";

/**
 * Bilingual Malayalam labels for Kerala supermarket staples so operators scan
 * both Malayalam script and English names cleanly without extra tooltips.
 */
const MALAYALAM_BY_SKU: Record<string, string> = {
  "SKU-DAI-001": "മിൽമ ടോൺഡ് പാൽ 500ml",
  "SKU-DAI-002": "മിൽമ ഫ്രഷ് തൈര് 400g",
  "SKU-DAI-003": "മിൽമ ശുദ്ധ നെയ്യ് 200ml",
  "SKU-DAI-004": "എലൈറ്റ് മിൽക്ക് ബ്രഡ് 400g",
  "SKU-STP-001": "പവിഴം ജയ അരി 10kg",
  "SKU-STP-002": "പാലക്കാട് മട്ട അരി 5kg",
  "SKU-STP-003": "നിറപറ പുട്ടുപൊടി 1kg",
  "SKU-STP-004": "കേര ശുദ്ധ വെളിച്ചെണ്ണ 1L",
  "SKU-STP-005": "ഈസ്റ്റേൺ കാശ്മീരി മുളകുപൊടി 200g",
  "SKU-STP-006": "തുവര പരിപ്പ് 1kg",
  "SKU-BEV-001": "കണ്ണൻ ദേവൻ ചായപ്പൊടി 500g",
  "SKU-BEV-002": "ബ്രൂ റോസ്റ്റ് കാപ്പി 200g",
  "SKU-BEV-003": "ഫ്രൂട്ടി മാംഗോ ഡ്രിങ്ക് 1L",
  "SKU-BEV-004": "ബിസ്‌ലരി കുടിവെള്ളം 1L",
  "SKU-SNK-001": "നേന്ത്രൻ കായ വറുത്തത് 200g",
  "SKU-SNK-002": "എലൈറ്റ് ഈന്തപ്പഴം കേക്ക് 300g",
  "SKU-SNK-003": "ഗുഡ് ഡേ ബിസ്കറ്റ് 200g",
  "SKU-SNK-004": "മാഗി മസാല നൂഡിൽസ് 280g",
  "SKU-PER-001": "ചന്ദ്രിക ആയുർവേദ സോപ്പ് 125g",
  "SKU-PER-002": "മെഡിമിക്സ് ക്ലാസിക് സോപ്പ് 125g",
  "SKU-PER-003": "കോൾഗേറ്റ് ടൂത്ത് പേസ്റ്റ് 200g",
  "SKU-HOU-001": "ഉജാല ലിക്വിഡ് സുപ്രീം 250ml",
  "SKU-HOU-002": "എക്സോ ഡിഷ്‌വാഷ് ബാർ 500g",
  "SKU-HOU-003": "ഹാർപ്പിക് പവർ പ്ലസ് 500ml",
};

const MALAYALAM_BY_KEYWORD: Array<[RegExp, string]> = [
  [/milk/i, "പാൽ"],
  [/curd/i, "തൈര്"],
  [/ghee/i, "നെയ്യ്"],
  [/bread/i, "ബ്രഡ്"],
  [/matta rice/i, "മട്ട അരി"],
  [/jaya rice/i, "ജയ അരി"],
  [/puttu/i, "പുട്ടുപൊടി"],
  [/coconut oil/i, "വെളിച്ചെണ്ണ"],
  [/sunflower oil/i, "സൂര്യകാന്തി എണ്ണ"],
  [/chilli/i, "മുളകുപൊടി"],
  [/dal/i, "പരിപ്പ്"],
  [/sugar/i, "പഞ്ചസാര"],
  [/tea/i, "ചായപ്പൊടി"],
  [/coffee/i, "കാപ്പി"],
  [/water/i, "കുടിവെള്ളം"],
  [/chips/i, "കായ വറുത്തത്"],
  [/soap/i, "സോപ്പ്"],
];

export function getMalayalamProductLabel(sku: string, name: string): string {
  const exact = MALAYALAM_BY_SKU[sku];
  if (exact) return exact;
  if (/[\u0D00-\u0D7F]/.test(name)) return "";
  for (const [pattern, mlTerm] of MALAYALAM_BY_KEYWORD) {
    if (pattern.test(name)) return mlTerm;
  }
  return "";
}

export function matchesBilingualProductSearch(
  product: Pick<Product, "sku" | "barcode" | "name">,
  query: string,
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const ml = getMalayalamProductLabel(product.sku, product.name).toLowerCase();
  return (
    product.name.toLowerCase().includes(q) ||
    product.sku.toLowerCase().includes(q) ||
    (product.barcode ?? "").toLowerCase().includes(q) ||
    ml.includes(q)
  );
}
