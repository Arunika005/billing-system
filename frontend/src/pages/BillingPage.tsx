import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Minus, Plus, ShoppingCart, Trash } from "@phosphor-icons/react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Divider } from "@astryxdesign/core/Divider";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Grid } from "@astryxdesign/core/Grid";
import { Heading } from "@astryxdesign/core/Heading";
import { useHotkeys } from "@astryxdesign/core/hooks";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Kbd } from "@astryxdesign/core/Kbd";
import { StackItem } from "@astryxdesign/core/Layout";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Section } from "@astryxdesign/core/Section";
import { Selector } from "@astryxdesign/core/Selector";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Switch } from "@astryxdesign/core/Switch";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { VStack } from "@astryxdesign/core/VStack";

import { api, ApiError } from "@/api/client";
import type { Customer, Product, Sale } from "@/api/types";
import { InvoiceDialog } from "@/components/Billing/InvoiceDialog";
import { useShortcutSettings } from "@/context/ShortcutContext";
import { getMalayalamProductLabel, matchesBilingualProductSearch } from "@/data/keralaLocale";
import { formatINR, roundMoney } from "@/lib/format";

interface BillingPageProps {
  onSaleCompleted: () => Promise<void>;
}

interface CartLine {
  product: Product;
  quantity: number;
}

const PAYMENT_OPTIONS = [
  { value: "CASH", label: "Cash" },
  { value: "DEBIT", label: "Debit / UPI" },
  { value: "CREDIT", label: "Credit (Customer Account)" },
];

/**
 * Mode A Operational POS Billing & Checkout:
 * Bilingual/barcode product lookup, stock-guarded cart, Cash/Debit/Credit checkout,
 * and printable tax invoice dialog.
 */
export function BillingPage({ onSaleCompleted }: BillingPageProps) {
  const showToast = useToast();
  const { hasShortcuts, setHasShortcuts } = useShortcutSettings();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [products, setProducts] = useState<Product[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [cart, setCart] = useState<CartLine[]>([]);
  const [paymentMode, setPaymentMode] = useState<"CASH" | "DEBIT" | "CREDIT">("CASH");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>("");
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [completedSale, setCompletedSale] = useState<Sale | null>(null);

  const loadData = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const [prodRes, custRes] = await Promise.all([api.listProducts(), api.listCustomers()]);
      setProducts(prodRes.items);
      setCustomers(custRes.items);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load billing catalog.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const focusSearch = useCallback(() => {
    searchInputRef.current?.focus();
  }, []);

  useHotkeys([
    {
      keys: "/",
      onPress: focusSearch,
      isDisabled: !hasShortcuts || Boolean(completedSale),
    },
    {
      keys: "F8",
      onPress: focusSearch,
      isDisabled: Boolean(completedSale),
    },
  ]);

  const filteredProducts = useMemo(() => {
    const q = search.trim();
    if (!q) return products;
    return products.filter((p) => matchesBilingualProductSearch(p, q));
  }, [products, search]);

  const cartQtyByProduct = useMemo(() => {
    const map = new Map<number, number>();
    for (const line of cart) {
      map.set(line.product.id, line.quantity);
    }
    return map;
  }, [cart]);

  const addToCart = (product: Product) => {
    setCheckoutError(null);
    const currentQty = cartQtyByProduct.get(product.id) ?? 0;
    if (product.stock_qty <= 0 || currentQty >= product.stock_qty) {
      showToast({
        body: `Only ${product.stock_qty} ${product.unit} of ${product.name} available in stock.`,
        type: "error",
      });
      return;
    }

    setCart((prev) => {
      const existing = prev.find((line) => line.product.id === product.id);
      if (existing) {
        return prev.map((line) =>
          line.product.id === product.id ? { ...line, quantity: line.quantity + 1 } : line,
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateCartQuantity = (productId: number, nextQty: number) => {
    setCheckoutError(null);
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((line) => line.product.id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((line) => {
        if (line.product.id !== productId) return line;
        const clamped = Math.min(nextQty, line.product.stock_qty);
        return { ...line, quantity: clamped };
      }),
    );
  };

  const removeFromCart = (productId: number) => {
    setCheckoutError(null);
    setCart((prev) => prev.filter((line) => line.product.id !== productId));
  };

  const handleSearchKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    const code = search.trim().toLowerCase();
    if (!code) return;
    const exact = products.find(
      (p) => p.sku.toLowerCase() === code || (p.barcode ?? "").toLowerCase() === code,
    );
    if (exact) {
      event.preventDefault();
      addToCart(exact);
      setSearch("");
    }
  };

  const totals = useMemo(() => {
    let subtotal = 0;
    let taxAmount = 0;
    for (const line of cart) {
      const base = roundMoney(line.quantity * line.product.selling_price);
      const tax = roundMoney(base * (line.product.gst_rate / 100));
      subtotal = roundMoney(subtotal + base);
      taxAmount = roundMoney(taxAmount + tax);
    }
    return {
      subtotal,
      taxAmount,
      totalAmount: roundMoney(subtotal + taxAmount),
      itemCount: cart.reduce((sum, line) => sum + line.quantity, 0),
    };
  }, [cart]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => String(c.id) === selectedCustomerId) ?? null,
    [customers, selectedCustomerId],
  );

  const customerOptions = useMemo(
    () =>
      customers.map((c) => ({
        value: String(c.id),
        label: `${c.name} (${c.phone}) · Credit: ${formatINR(c.credit_balance)}`,
      })),
    [customers],
  );

  const canCheckout =
    cart.length > 0 &&
    !isCheckingOut &&
    (paymentMode !== "CREDIT" || Boolean(selectedCustomer));

  const handleCompleteSale = async () => {
    if (cart.length === 0) {
      setCheckoutError("Add at least one product to the cart.");
      return;
    }
    if (paymentMode === "CREDIT" && !selectedCustomer) {
      setCheckoutError("Please select an existing customer for a CREDIT sale.");
      return;
    }

    setIsCheckingOut(true);
    setCheckoutError(null);
    try {
      const res = await api.createSale({
        payment_mode: paymentMode,
        customer_id: selectedCustomer ? selectedCustomer.id : null,
        items: cart.map((line) => ({
          product_id: line.product.id,
          quantity: line.quantity,
        })),
      });
      setCompletedSale(res.item);
      setCart([]);
      setPaymentMode("CASH");
      setSelectedCustomerId("");
      await Promise.all([loadData(), onSaleCompleted()]);
      showToast({
        body: `Invoice ${res.item.invoice_no} completed (${formatINR(res.item.total_amount)})`,
        type: "info",
      });
    } catch (err) {
      setCheckoutError(err instanceof ApiError ? err.message : "Failed to complete checkout.");
    } finally {
      setIsCheckingOut(false);
    }
  };

  return (
    <>
      <VStack gap={4}>
        <Section variant="transparent" padding={0} paddingBlockEnd={3} dividers={["bottom"]}>
          <HStack justify="between" align="end" wrap="wrap" gap={3}>
            <VStack gap={1}>
              <Heading level={1} weight="bold">
                Billing & Checkout
              </Heading>
              <MetadataList columns="multi" orientation="horizontal">
                <MetadataListItem label="Catalog SKUs">
                  <Text weight="semibold" className="tabular-mono">
                    {products.length}
                  </Text>
                </MetadataListItem>
                <MetadataListItem label="Cart Items">
                  <Text weight="semibold" className="tabular-mono">
                    {totals.itemCount}
                  </Text>
                </MetadataListItem>
                <MetadataListItem label="Bill Total">
                  <Text weight="bold" className="tabular-mono">
                    {formatINR(totals.totalAmount)}
                  </Text>
                </MetadataListItem>
              </MetadataList>
            </VStack>

            <Switch
              size="sm"
              label="Single-key shortcuts"
              value={hasShortcuts}
              onChange={setHasShortcuts}
            />
          </HStack>
        </Section>

        {loadError && (
          <Banner
            status="error"
            title="Could not load catalog"
            description={loadError}
            endContent={<Button size="sm" variant="secondary" label="Retry" onClick={loadData} />}
          />
        )}

        <Grid gap={4} columns={{ minWidth: 320 }}>
          {/* Left: Product Catalog & Barcode Lookup */}
          <VStack gap={3} className="ledger-sheet" padding={4}>
            <HStack gap={2} align="end">
              <StackItem size="fill">
                <TextInput
                  ref={searchInputRef}
                  label="Search or Scan Barcode"
                  isLabelHidden
                  placeholder="Search product name, SKU, or scan barcode (Enter)..."
                  value={search}
                  onChange={setSearch}
                  onKeyDown={handleSearchKeyDown}
                  hasClear
                  width="100%"
                />
              </StackItem>
              <Kbd keys="/" />
            </HStack>

            {isLoading ? (
              <VStack gap={2}>
                <Skeleton height={48} />
                <Skeleton height={48} />
                <Skeleton height={48} />
              </VStack>
            ) : filteredProducts.length === 0 ? (
              <EmptyState
                title="No matching products"
                description="Try a different name, Malayalam label, SKU, or barcode."
              />
            ) : (
              <VStack gap={1}>
                {filteredProducts.map((product) => {
                  const inCart = cartQtyByProduct.get(product.id) ?? 0;
                  const remaining = product.stock_qty - inCart;
                  const malayalam = getMalayalamProductLabel(product.sku, product.name);
                  return (
                    <Section
                      key={product.id}
                      variant="transparent"
                      padding={0}
                      paddingBlockEnd={2}
                      dividers={["bottom"]}
                    >
                      <HStack justify="between" align="center" gap={2}>
                        <VStack gap={0.5}>
                          <Text weight="semibold">{product.name}</Text>
                          <HStack gap={2} align="center" wrap="wrap">
                            {malayalam && <Text type="supporting">{malayalam}</Text>}
                            <Text type="supporting" className="code-mono">
                              {product.sku}
                            </Text>
                            <HStack gap={1} align="center">
                              <StatusDot
                                variant={
                                  product.stock_qty <= 0
                                    ? "error"
                                    : product.stock_qty <= product.reorder_level
                                      ? "warning"
                                      : "success"
                                }
                                label={`Stock ${product.stock_qty}`}
                              />
                              <Text type="supporting" className="tabular-mono">
                                {product.stock_qty} {product.unit}
                              </Text>
                            </HStack>
                          </HStack>
                        </VStack>

                        <HStack gap={2} align="center">
                          <Text weight="semibold" className="tabular-mono">
                            {formatINR(product.selling_price)}
                          </Text>
                          <Button
                            size="sm"
                            variant="secondary"
                            icon={<Icon icon={Plus} size="sm" />}
                            label="Add"
                            isDisabled={remaining <= 0}
                            onClick={() => addToCart(product)}
                          />
                        </HStack>
                      </HStack>
                    </Section>
                  );
                })}
              </VStack>
            )}
          </VStack>

          {/* Right: Shopping Cart & Checkout */}
          <VStack gap={3} className="ledger-sheet" padding={4}>
            <HStack justify="between" align="center">
              <HStack gap={2} align="center">
                <Icon icon={ShoppingCart} size="md" />
                <Heading level={2} weight="bold">
                  Current Bill
                </Heading>
              </HStack>
              {cart.length > 0 && (
                <Button size="sm" variant="ghost" label="Clear" onClick={() => setCart([])} />
              )}
            </HStack>

            <Divider />

            {cart.length === 0 ? (
              <EmptyState
                title="Cart is empty"
                description="Select products from the catalog or scan a barcode to start billing."
              />
            ) : (
              <VStack gap={2}>
                {cart.map((line) => (
                  <Section
                    key={line.product.id}
                    variant="transparent"
                    padding={0}
                    paddingBlockEnd={2}
                    dividers={["bottom"]}
                  >
                    <HStack justify="between" align="center" gap={2} wrap="wrap">
                      <VStack gap={0.5}>
                        <Text weight="semibold">{line.product.name}</Text>
                        <Text type="supporting" className="tabular-mono">
                          {formatINR(line.product.selling_price)} × {line.quantity} (GST{" "}
                          {line.product.gst_rate}%)
                        </Text>
                      </VStack>

                      <HStack gap={1} align="center">
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<Icon icon={Minus} size="sm" />}
                          label="Decrease"
                          isIconOnly
                          onClick={() => updateCartQuantity(line.product.id, line.quantity - 1)}
                        />
                        <Text weight="semibold" className="tabular-mono">
                          {line.quantity}
                        </Text>
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<Icon icon={Plus} size="sm" />}
                          label="Increase"
                          isIconOnly
                          isDisabled={line.quantity >= line.product.stock_qty}
                          onClick={() => updateCartQuantity(line.product.id, line.quantity + 1)}
                        />
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<Icon icon={Trash} size="sm" />}
                          label="Remove"
                          isIconOnly
                          onClick={() => removeFromCart(line.product.id)}
                        />
                      </HStack>
                    </HStack>
                  </Section>
                ))}
              </VStack>
            )}

            <Divider />

            <VStack gap={2}>
              <HStack justify="between">
                <Text type="supporting">Subtotal</Text>
                <Text className="tabular-mono">{formatINR(totals.subtotal)}</Text>
              </HStack>
              <HStack justify="between">
                <Text type="supporting">GST Tax</Text>
                <Text className="tabular-mono">{formatINR(totals.taxAmount)}</Text>
              </HStack>
              <HStack justify="between" align="center">
                <Heading level={3} weight="bold">
                  Grand Total
                </Heading>
                <Heading level={3} weight="bold" className="tabular-mono">
                  {formatINR(totals.totalAmount)}
                </Heading>
              </HStack>
            </VStack>

            <Divider />

            <Selector
              label="Payment Mode"
              isRequired
              options={PAYMENT_OPTIONS}
              value={paymentMode}
              onChange={(val) => {
                setCheckoutError(null);
                setPaymentMode((val as "CASH" | "DEBIT" | "CREDIT") || "CASH");
              }}
            />

            {paymentMode === "CREDIT" && (
              <VStack gap={2}>
                <Selector
                  label="Select Customer"
                  isRequired
                  placeholder="Choose customer for credit..."
                  options={customerOptions}
                  value={selectedCustomerId}
                  onChange={(val) => {
                    setCheckoutError(null);
                    setSelectedCustomerId(val ?? "");
                  }}
                />
                {selectedCustomer && (
                  <Text type="supporting" className="tabular-mono">
                    Current Outstanding Credit: {formatINR(selectedCustomer.credit_balance)} → After
                    Bill: {formatINR(roundMoney(selectedCustomer.credit_balance + totals.totalAmount))}
                  </Text>
                )}
              </VStack>
            )}

            {checkoutError && <Banner status="error" title={checkoutError} />}

            <Button
              variant="primary"
              label={isCheckingOut ? "Completing Sale..." : `Complete Sale · ${formatINR(totals.totalAmount)}`}
              isLoading={isCheckingOut}
              isDisabled={!canCheckout}
              onClick={handleCompleteSale}
            />
          </VStack>
        </Grid>
      </VStack>

      <InvoiceDialog sale={completedSale} onClose={() => setCompletedSale(null)} />
    </>
  );
}
