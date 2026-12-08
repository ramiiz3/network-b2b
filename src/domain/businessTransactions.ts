export type PurchaseOrderStatus =
  | 'Draft'
  | 'Issued'
  | 'Acknowledged'
  | 'In production'
  | 'Shipped'
  | 'Delivered'
  | 'Completed'
  | 'Cancelled';

export type PurchaseOrderActor = 'buyer' | 'supplier';

/** Enforces which commercial party may move an order to its next lifecycle stage. */
export function canTransitionPurchaseOrder(
  current: PurchaseOrderStatus,
  next: PurchaseOrderStatus,
  actor: PurchaseOrderActor,
): boolean {
  if (actor === 'buyer') {
    return (
      (current === 'Draft' && next === 'Issued') ||
      (current === 'Delivered' && next === 'Completed') ||
      ((current === 'Draft' || current === 'Issued') && next === 'Cancelled')
    );
  }

  return (
    (current === 'Issued' && next === 'Acknowledged') ||
    (current === 'Acknowledged' && next === 'In production') ||
    (current === 'In production' && next === 'Shipped') ||
    (current === 'Shipped' && next === 'Delivered')
  );
}

export function purchaseOrderTransitionNote(next: PurchaseOrderStatus): string {
  const notes: Record<PurchaseOrderStatus, string> = {
    Draft: 'Order draft created.',
    Issued: 'Buyer issued the order to the supplier.',
    Acknowledged: 'Supplier acknowledged the order.',
    'In production': 'Supplier marked the order in production or preparation.',
    Shipped: 'Supplier marked the order as shipped.',
    Delivered: 'Supplier marked the order as delivered; buyer confirmation is required.',
    Completed: 'Buyer confirmed completion of the order.',
    Cancelled: 'Buyer cancelled the order before fulfilment.',
  };
  return notes[next];
}
