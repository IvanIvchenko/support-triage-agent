export interface OrderRow {
  order_id: string;
  customer_email: string;
  item: string;
  category: string;
  amount: number;
  status: string;
  delivered_at: string | null;
  refunded: number | boolean;
  tracking_note: string | null;
  refunded_by_ticket?: string | null;
  refunded_amount?: number | string | null;
}
