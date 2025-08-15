/**
 * Representation of a favorite product associated with a client. Each
 * favorite holds a snapshot of relevant product information at the time
 * of favoriting. Persisting a snapshot rather than fetching details on
 * each request improves performance and avoids reliance on an external
 * service when listing favorites.
 */
export interface ProductRatingSnapshot {
  rate: number;
  count: number;
}

export interface Favorite {
  id: string;
  clientId: string;
  productId: number;
  productTitle: string;
  productImage: string;
  productPrice: number;
  productRating?: ProductRatingSnapshot;
  createdAt: Date;
}
