import { useEffect, useState } from "react";
import { Banner } from "@astryxdesign/core/Banner";
import { BottomSheet } from "@astryxdesign/core/BottomSheet";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { Drawer, DrawerHeader } from "@astryxdesign/core/Drawer";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack } from "@astryxdesign/core/HStack";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { NumberInput } from "@astryxdesign/core/NumberInput";
import { Section } from "@astryxdesign/core/Section";
import { Selector } from "@astryxdesign/core/Selector";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { VStack } from "@astryxdesign/core/VStack";

import { api, ApiError } from "@/api/client";
import type { Customer, CustomerLedger } from "@/api/types";
import { formatINR, roundMoney } from "@/lib/format";

function formatDateTime(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" });
}

interface CustomerLedgerDrawerProps {
  customer: Customer | null;
  onClose: () => void;
  onPaymentRecorded: () => Promise<void>;
}

const PAYMENT_MODE_OPTIONS = [
  { value: "CASH", label: "Cash" },
  { value: "DEBIT", label: "Debit / UPI" },
];

/**
 * Customer credit ledger and settlement drawer (Drawer >=768px, BottomSheet <768px).
 */
export function CustomerLedgerDrawer({
  customer,
  onClose,
  onPaymentRecorded,
}: CustomerLedgerDrawerProps) {
  const showToast = useToast();
  const isPhone = useMediaQuery("(max-width: 767px)");

  const [ledger, setLedger] = useState<CustomerLedger | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [amount, setAmount] = useState<number>(0);
  const [paymentMode, setPaymentMode] = useState<"CASH" | "DEBIT">("CASH");
  const [notes, setNotes] = useState("");
  const [payError, setPayError] = useState<string | null>(null);
  const [isPaying, setIsPaying] = useState(false);

  useEffect(() => {
    if (!customer) {
      setLedger(null);
      setPayError(null);
      return;
    }

    let cancelled = false;
    setIsLoading(true);
    setLoadError(null);
    setPayError(null);
    setAmount(customer.credit_balance);
    setPaymentMode("CASH");
    setNotes("");

    api
      .getCustomerLedger(customer.id)
      .then((res) => {
        if (!cancelled) {
          setLedger(res);
          setAmount(res.customer.credit_balance);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "Failed to load customer ledger.");
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [customer]);

  const activeCustomer = ledger?.customer ?? customer;
  const currentBalance = activeCustomer ? roundMoney(activeCustomer.credit_balance) : 0;
  const parsedAmount = roundMoney(amount);
  const isOverpayment = parsedAmount > currentBalance;
  const isInvalidAmount = !Number.isFinite(parsedAmount) || parsedAmount <= 0 || isOverpayment;

  const handleRecordPayment = async () => {
    if (!activeCustomer) return;
    if (parsedAmount <= 0 || !Number.isFinite(parsedAmount)) {
      setPayError("Payment amount must be greater than zero.");
      return;
    }
    if (parsedAmount > currentBalance) {
      setPayError(`Payment cannot exceed outstanding credit (${formatINR(currentBalance)}).`);
      return;
    }

    setIsPaying(true);
    setPayError(null);
    try {
      await api.recordCustomerPayment(activeCustomer.id, {
        amount: parsedAmount,
        payment_mode: paymentMode,
        notes: notes.trim() || undefined,
      });
      const refreshed = await api.getCustomerLedger(activeCustomer.id);
      setLedger(refreshed);
      setAmount(refreshed.customer.credit_balance);
      setNotes("");
      await onPaymentRecorded();
      showToast({
        body: `Recorded ${formatINR(parsedAmount)} payment for ${activeCustomer.name}`,
        type: "info",
      });
    } catch (err) {
      setPayError(err instanceof ApiError ? err.message : "Failed to record payment.");
    } finally {
      setIsPaying(false);
    }
  };

  const content = activeCustomer && (
    <VStack gap={4}>
      <DrawerHeader
        title={activeCustomer.name}
        subtitle={`Phone: ${activeCustomer.phone}`}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
      />

      <MetadataList columns="multi" orientation="horizontal">
        <MetadataListItem label="Outstanding Credit">
          <Text weight="bold" className="tabular-mono">
            {formatINR(currentBalance)}
          </Text>
        </MetadataListItem>
        <MetadataListItem label="Sales">
          <Text weight="semibold" className="tabular-mono">
            {ledger?.sales.length ?? 0}
          </Text>
        </MetadataListItem>
        <MetadataListItem label="Payments">
          <Text weight="semibold" className="tabular-mono">
            {ledger?.payments.length ?? 0}
          </Text>
        </MetadataListItem>
      </MetadataList>

      <Divider />

      {loadError && <Banner status="error" title="Could not load ledger" description={loadError} />}

      {isLoading ? (
        <VStack gap={2}>
          <Skeleton height={44} />
          <Skeleton height={44} />
        </VStack>
      ) : (
        <>
          <Section variant="transparent" padding={0}>
            <VStack gap={3}>
              <Heading level={3} weight="semibold">
                Record Credit Payment
              </Heading>
              {currentBalance <= 0 ? (
                <Text type="supporting">This customer has no outstanding credit balance.</Text>
              ) : (
                <>
                  {payError && <Banner status="error" title={payError} />}
                  <FormLayout>
                    <Grid gap={3} columns={{ minWidth: 160 }}>
                      <NumberInput
                        label="Payment Amount (₹)"
                        isRequired
                        min={0}
                        step={10}
                        value={amount}
                        onChange={setAmount}
                        status={
                          isOverpayment
                            ? {
                                type: "error",
                                message: `Cannot exceed ${formatINR(currentBalance)}.`,
                              }
                            : undefined
                        }
                      />
                      <Selector
                        label="Payment Mode"
                        isRequired
                        options={PAYMENT_MODE_OPTIONS}
                        value={paymentMode}
                        onChange={(val) => setPaymentMode((val as "CASH" | "DEBIT") || "CASH")}
                      />
                    </Grid>
                    <TextInput
                      label="Notes"
                      isOptional
                      placeholder="Counter settlement, UPI ref..."
                      value={notes}
                      onChange={setNotes}
                    />
                  </FormLayout>
                  <HStack justify="end">
                    <Button
                      variant="primary"
                      label="Record Payment"
                      isLoading={isPaying}
                      isDisabled={isInvalidAmount}
                      onClick={handleRecordPayment}
                    />
                  </HStack>
                </>
              )}
            </VStack>
          </Section>

          <Divider />

          <VStack gap={2}>
            <Heading level={3} weight="semibold">
              Sales History
            </Heading>
            {!ledger || ledger.sales.length === 0 ? (
              <Text type="supporting">No sales recorded for this customer yet.</Text>
            ) : (
              ledger.sales.map((sale) => (
                <Section
                  key={sale.id}
                  variant="transparent"
                  padding={0}
                  paddingBlockEnd={2}
                  dividers={["bottom"]}
                >
                  <HStack justify="between" align="center" gap={2}>
                    <VStack gap={0.5}>
                      <Text weight="semibold" className="code-mono">
                        {sale.invoice_no}
                      </Text>
                      <Text type="supporting">
                        {formatDateTime(sale.created_at)} · {sale.payment_mode}
                      </Text>
                    </VStack>
                    <VStack gap={0.5} align="end">
                      <Text weight="semibold" className="tabular-mono">
                        {formatINR(sale.total_amount)}
                      </Text>
                      {sale.credit_amount > 0 && (
                        <Text type="supporting" className="tabular-mono">
                          Credit: {formatINR(sale.credit_amount)}
                        </Text>
                      )}
                    </VStack>
                  </HStack>
                </Section>
              ))
            )}
          </VStack>

          <Divider />

          <VStack gap={2}>
            <Heading level={3} weight="semibold">
              Payment History
            </Heading>
            {!ledger || ledger.payments.length === 0 ? (
              <Text type="supporting">No payments recorded yet.</Text>
            ) : (
              ledger.payments.map((pay) => (
                <Section
                  key={pay.id}
                  variant="transparent"
                  padding={0}
                  paddingBlockEnd={2}
                  dividers={["bottom"]}
                >
                  <HStack justify="between" align="center" gap={2}>
                    <VStack gap={0.5}>
                      <Text weight="semibold">{pay.payment_mode}</Text>
                      <Text type="supporting">
                        {formatDateTime(pay.created_at)}
                        {pay.notes ? ` · ${pay.notes}` : ""}
                      </Text>
                    </VStack>
                    <Text weight="semibold" className="tabular-mono">
                      -{formatINR(pay.amount)}
                    </Text>
                  </HStack>
                </Section>
              ))
            )}
          </VStack>
        </>
      )}
    </VStack>
  );

  if (isPhone) {
    return (
      <BottomSheet
        isOpen={Boolean(customer)}
        onOpenChange={(open) => {
          if (!open) onClose();
        }}
        label="Customer Ledger"
        padding={5}
      >
        {content}
      </BottomSheet>
    );
  }

  return (
    <Drawer
      isOpen={Boolean(customer)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      label="Customer Ledger"
      width={480}
      padding={6}
    >
      {content}
    </Drawer>
  );
}
