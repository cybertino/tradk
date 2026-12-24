/** What a document needs of a quote or an order; the shop's actions return more. */
export interface Sale {
  name: string | null;
  email: string | null;
  phone: string | null;
  address: string | null;
  city: string | null;
  region: string | null;
  postalCode: string | null;
  country: string | null;
  note: string | null;
  currency: string;
  total: number;
  createdAt: Date;
  items: SaleItem[];
}

export interface SaleItem {
  name: string;
  variantName: string | null;
  sku: string | null;
  quantity: number;
  /** In the currency's smallest unit, as the total. */
  unitPrice: number;
  total: number;
}
