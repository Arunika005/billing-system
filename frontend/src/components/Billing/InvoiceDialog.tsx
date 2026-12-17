import { useEffect } from "react";
import { Printer } from "@phosphor-icons/react";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { Divider } from "@astryxdesign/core/Divider";
import { Heading } from "@astryxdesign/core/Heading";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Section } from "@astryxdesign/core/Section";
import { Text } from "@astryxdesign/core/Text";
import { VStack } from "@astryxdesign/core/VStack";

import type { Sale } from "@/api/types";
import { formatINR } from "@/lib/format";

interface InvoiceDialogProps {
  sale: Sale | null;
  onClose: () => void;
}

function formatInvoiceDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

/** Printable retail tax invoice modal shown after successful checkout. */
export function InvoiceDialog({ sale, onClose }: InvoiceDialogProps) {
  useEffect(() => {
    if (!sale) return;
    document.body.classList.add("print-invoice");
    return () => document.body.classList.remove("print-invoice");
  }, [sale]);

  return (
    <Dialog
      isOpen={Boolean(sale)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      width={560}
      padding={6}
      aria-label="Sales Invoice"
    >
      {sale && (
        <VStack gap={4} data-print-invoice="true">
          <DialogHeader
            title={`Invoice ${sale.invoice_no}`}
            subtitle="Kairali Fresh · Kochi · State GST 32"
            onOpenChange={(open) => {
              if (!open) onClose();
            }}
            hasDivider
          />

          <MetadataList columns="multi" orientation="horizontal">
            <MetadataListItem label="Date">
              <Text className="tabular-mono">{formatInvoiceDate(sale.created_at)}</Text>
            </MetadataListItem>
            <MetadataListItem label="Payment Mode">
              <Text weight="semibold">{sale.payment_mode}</Text>
            </MetadataListItem>
            {sale.customer_name && (
              <MetadataListItem label="Customer">
                <Text weight="semibold">
                  {sale.customer_name} ({sale.customer_phone})
                </Text>
              </MetadataListItem>
            )}
          </MetadataList>

          <Divider />

          <VStack gap={2}>
            {sale.items.map((item) => (
              <Section
                key={item.id}
                variant="transparent"
                padding={0}
                paddingBlockEnd={2}
                dividers={["bottom"]}
              >
                <HStack justify="between" align="center" gap={3}>
                  <VStack gap={0.5}>
                    <Text weight="semibold">{item.product_name}</Text>
                    <Text type="supporting" className="tabular-mono">
                      {item.quantity} {item.unit} × {formatINR(item.unit_price)} (GST {item.gst_rate}%)
                    </Text>
                  </VStack>
                  <Text weight="semibold" className="tabular-mono">
                    {formatINR(item.line_total)}
                  </Text>
                </HStack>
              </Section>
            ))}
          </VStack>

          <VStack gap={1.5}>
            <HStack justify="between">
              <Text type="supporting">Subtotal</Text>
              <Text className="tabular-mono">{formatINR(sale.subtotal)}</Text>
            </HStack>
            <HStack justify="between">
              <Text type="supporting">GST Tax</Text>
              <Text className="tabular-mono">{formatINR(sale.tax_amount)}</Text>
            </HStack>
            <Divider />
            <HStack justify="between" align="center">
              <Heading level={3} weight="bold">
                Total
              </Heading>
              <Heading level={3} weight="bold" className="tabular-mono">
                {formatINR(sale.total_amount)}
              </Heading>
            </HStack>
            {sale.credit_amount > 0 && (
              <HStack justify="between">
                <Text type="supporting">Added to Customer Credit</Text>
                <Text weight="semibold" className="tabular-mono">
                  {formatINR(sale.credit_amount)}
                </Text>
              </HStack>
            )}
          </VStack>

          <HStack justify="end" gap={2} data-no-print="true">
            <Button
              variant="secondary"
              icon={<Icon icon={Printer} size="sm" />}
              label="Print Invoice"
              onClick={() => window.print()}
            />
            <Button variant="primary" label="New Bill" onClick={onClose} />
          </HStack>
        </VStack>
      )}
    </Dialog>
  );
}
