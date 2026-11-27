import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Search, Eye } from "lucide-react";
import { PageHeader } from "@/admin/components/admin-shell";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useOrders, ordersService, type OrderStatus } from "@/admin/services/orders";
import { paymentMethodLabel, paymentStatusLabel, type PaymentStatus } from "@/lib/payment";
import { statusConflict } from "@/admin/lib/order-status";

export const Route = createFileRoute("/_adminGuard/admin/orders")({
  head: () => ({
    meta: [{ title: "Orders — Vielinea Admin" }, { name: "robots", content: "noindex" }],
  }),
  component: OrdersPage,
});

// The order-lifecycle statuses an admin can set. "paid" is deliberately NOT
// here: it is a payment concept, shown in the separate Payment status column,
// not an order-lifecycle state. The backend still accepts "paid" for any legacy
// order, so such a value is still shown and selectable per row (below) — it is
// never hidden, and existing order data is never changed.
const ORDER_STATUSES: OrderStatus[] = [
  "pending",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];

function OrdersPage() {
  const orders = useOrders();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<string>("all");
  // The id, not a snapshot: the dialog reads the live row, so payment and
  // status changes made in the list show up in it as soon as it refetches.
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = orders.find((o) => o.id === selectedId) ?? null;
  const rows = useMemo(
    () =>
      orders.filter((o) => {
        if (filter !== "all" && o.status !== filter) return false;
        // The order number is what a customer quotes, so it has to be
        // searchable here — the internal uuid is kept as a fallback.
        if (
          query.trim() &&
          !`${o.orderNumber} ${o.id} ${o.customerName} ${o.customerEmail}`
            .toLowerCase()
            .includes(query.toLowerCase())
        )
          return false;
        return true;
      }),
    [orders, query, filter],
  );
  return (
    <div>
      <PageHeader title="Orders" description={`${orders.length} orders`} />
      <Card className="mb-4">
        <CardContent className="p-4 flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-64">
            <Search className="absolute left-2.5 top-2.5 size-3.5 text-muted-foreground" />
            <Input
              placeholder="Search by order number or customer"
              className="pl-8"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <Select value={filter} onValueChange={setFilter}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {ORDER_STATUSES.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-widest text-muted-foreground border-b border-border">
                <th className="p-3">Order</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Total</th>
                <th>Payment method</th>
                <th>Payment status</th>
                <th>Order status</th>
                <th>Placed</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id} className="border-b border-border/60 last:border-b-0">
                  {/* The order number, not the uuid — this is the reference
                      the customer sees on their account and quotes to support. */}
                  <td className="p-3 font-mono text-xs">{o.orderNumber}</td>
                  <td>
                    <div>{o.customerName}</div>
                    <div className="text-xs text-muted-foreground">{o.customerEmail}</div>
                  </td>
                  <td>{o.items.reduce((s, i) => s + i.quantity, 0)}</td>
                  <td>${o.total.toFixed(2)}</td>
                  {/* Payment method, payment status and order status are three
                      distinct concepts, each in its own labelled column. */}
                  <td className="text-xs">{paymentMethodLabel(o.paymentMethod)}</td>
                  <td>
                    {/* The one place payment status is changed. */}
                    <Select
                      value={o.paymentStatus}
                      onValueChange={(v) => {
                        const next = v as PaymentStatus;
                        if (
                          statusConflict(o.status, next) &&
                          !confirm(
                            `Order ${o.orderNumber} is marked “paid”. Set its payment back to pending anyway? The order status is not changed.`,
                          )
                        )
                          return;
                        ordersService.updatePaymentStatus(o.id, next);
                      }}
                    >
                      <SelectTrigger className="w-28 h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="pending">Pending</SelectItem>
                        <SelectItem value="paid">Paid</SelectItem>
                      </SelectContent>
                    </Select>
                  </td>
                  <td>
                    <Select
                      value={o.status}
                      onValueChange={(v) => {
                        const next = v as OrderStatus;
                        // Cancelling is the one move a mis-click shouldn't make.
                        if (next === "cancelled" && !confirm(`Cancel order ${o.orderNumber}?`))
                          return;
                        // The two columns are independent and nothing syncs
                        // them, so say so instead of silently contradicting.
                        if (
                          statusConflict(next, o.paymentStatus) &&
                          !confirm(
                            `The payment for ${o.orderNumber} is still pending. Mark the order “paid” anyway? Payment status is changed separately, in the Payment column.`,
                          )
                        )
                          return;
                        // updateStatus() reports its own success/failure.
                        ordersService.updateStatus(o.id, next);
                      }}
                    >
                      <SelectTrigger className="w-32 h-8">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(ORDER_STATUSES.includes(o.status)
                          ? ORDER_STATUSES
                          : [o.status, ...ORDER_STATUSES]
                        ).map((s) => (
                          <SelectItem key={s} value={s}>
                            {s}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {statusConflict(o.status, o.paymentStatus) && (
                      <p className="mt-1 text-[11px] text-destructive max-w-32">
                        Payment still pending
                      </p>
                    )}
                  </td>
                  <td className="text-muted-foreground">
                    {new Date(o.createdAt).toLocaleDateString()}
                  </td>
                  <td className="text-right pr-3">
                    <Button size="sm" variant="ghost" onClick={() => setSelectedId(o.id)}>
                      <Eye className="size-3.5" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {selected && (
        <Dialog open onOpenChange={(o) => !o && setSelectedId(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Order {selected.orderNumber}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs uppercase tracking-widest text-muted-foreground mb-1">
                    Customer
                  </div>
                  <div>{selected.customerName}</div>
                  <div className="text-muted-foreground">{selected.customerEmail}</div>
                </div>
                <div>
                  <div className="text-xs uppercase tracking-widest text-muted-foreground mb-1">
                    Shipping
                  </div>
                  <div>{selected.address}</div>
                </div>
              </div>
              <div>
                <div className="text-xs uppercase tracking-widest text-muted-foreground mb-2">
                  Items
                </div>
                <div className="border border-border rounded divide-y divide-border">
                  {selected.items.map((it, i) => (
                    <div key={i} className="p-3 flex justify-between">
                      <span>
                        {it.title}{" "}
                        <span className="text-muted-foreground text-xs">
                          · {it.size} × {it.quantity}
                        </span>
                      </span>
                      <span>${(it.price * it.quantity).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="flex justify-between border-t border-border pt-3">
                <span>Subtotal</span>
                <span>${selected.subtotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span>Shipping</span>
                <span>${selected.shipping.toFixed(2)}</span>
              </div>
              <div className="flex justify-between font-medium">
                <span>Total</span>
                <span>${selected.total.toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-t border-border pt-3">
                <span>Payment method</span>
                <span>{paymentMethodLabel(selected.paymentMethod)}</span>
              </div>
              <div className="flex justify-between">
                <span>Payment status</span>
                <span>{paymentStatusLabel(selected.paymentStatus)}</span>
              </div>
              {selected.cardLast4 && (
                <div className="flex justify-between">
                  <span>Card</span>
                  <span>
                    {selected.cardBrand} •••• {selected.cardLast4}
                  </span>
                </div>
              )}
              {selected.paymentReference && (
                <div className="flex justify-between">
                  <span>Provider reference</span>
                  <span className="font-mono text-xs">{selected.paymentReference}</span>
                </div>
              )}
              <div className="pt-2 flex items-center gap-2">
                <Badge>{selected.status}</Badge>
                <Badge variant={selected.paymentStatus === "paid" ? "default" : "outline"}>
                  {paymentStatusLabel(selected.paymentStatus)}
                </Badge>
              </div>
              {statusConflict(selected.status, selected.paymentStatus) && (
                <p className="text-xs text-destructive">
                  {statusConflict(selected.status, selected.paymentStatus)}.
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Order status and payment status are changed in the orders list.
              </p>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
