/** An image in the panel: one the product has, or one it will have. */
export interface PanelImage {
  id: string;
  url: string;
  thumbnailUrl?: string;
  alt: string | null;
}
