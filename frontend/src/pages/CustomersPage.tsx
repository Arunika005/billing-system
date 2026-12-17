import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PencilSimple, Plus, Receipt } from "@phosphor-icons/react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { Heading } from "@astryxdesign/core/Heading";
import { useHotkeys, useMediaQuery } from "@astryxdesign/core/hooks";
import { HStack } from "@astryxdesign/core/HStack";
import { Icon } from "@astryxdesign/core/Icon";
import { Kbd } from "@astryxdesign/core/Kbd";
import { StackItem } from "@astryxdesign/core/Layout";
import { List, ListItem } from "@astryxdesign/core/List";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { Section } from "@astryxdesign/core/Section";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Switch } from "@astryxdesign/core/Switch";
import { Table, type TableColumn } from "@astryxdesign/core/Table";
import { Text } from "@astryxdesign/core/Text";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { VStack } from "@astryxdesign/core/VStack";

import { api, ApiError } from "@/api/client";
import type { Customer, CustomerPayload } from "@/api/types";
import { CustomerLedgerDrawer } from "@/components/Customers/CustomerLedgerDrawer";
import { useShortcutSettings } from "@/context/ShortcutContext";
import { formatINR, roundMoney } from "@/lib/format";

const EMPTY_CUSTOMER: CustomerPayload = {
  name: "",
  phone: "",
};

/**
 * Mode A Operational Customer Management:
 * Customer directory, search by name/phone, add/edit profile, and credit ledger/payment drawer.
 */
export function CustomersPage() {
  const showToast = useToast();
  const isPhone = useMediaQuery("(max-width: 767px)");
  const { hasShortcuts, setHasShortcuts } = useShortcutSettings();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [customers, setCustomers] = useState<Customer[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [form, setForm] = useState<CustomerPayload>(EMPTY_CUSTOMER);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [ledgerCustomer, setLedgerCustomer] = useState<Customer | null>(null);

  const loadCustomers = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await api.listCustomers({ search: search.trim() || undefined });
      setCustomers(res.items);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load customers");
    } finally {
      setIsLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void loadCustomers();
  }, [loadCustomers]);

  const focusSearch = useCallback(() => {
    searchInputRef.current?.focus();
  }, []);

  useHotkeys([
    {
      keys: "/",
      onPress: focusSearch,
      isDisabled: !hasShortcuts || isDialogOpen || Boolean(ledgerCustomer),
    },
    {
      keys: "F8",
      onPress: focusSearch,
      isDisabled: isDialogOpen || Boolean(ledgerCustomer),
    },
  ]);

  const stats = useMemo(
    () => ({
      total: customers.length,
      totalCredit: roundMoney(customers.reduce((sum, c) => sum + c.credit_balance, 0)),
      withCredit: customers.filter((c) => c.credit_balance > 0).length,
    }),
    [customers],
  );

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_CUSTOMER);
    setFormError(null);
    setIsDialogOpen(true);
  };

  const openEdit = (customer: Customer) => {
    setEditing(customer);
    setForm({
      name: customer.name,
      phone: customer.phone,
    });
    setFormError(null);
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.phone.trim()) {
      setFormError("Customer name and phone number are required.");
      return;
    }

    setIsSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await api.updateCustomer(editing.id, form);
        showToast({ body: `Updated customer ${form.name.trim()}`, type: "info" });
      } else {
        await api.createCustomer(form);
        showToast({ body: `Added customer ${form.name.trim()}`, type: "info" });
      }
      setIsDialogOpen(false);
      await loadCustomers();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Failed to save customer");
    } finally {
      setIsSaving(false);
    }
  };

  const columns: TableColumn<Customer>[] = [
    {
      key: "name",
      header: "Customer",
      renderCell: (row) => <Text weight="semibold">{row.name}</Text>,
    },
    {
      key: "phone",
      header: "Phone",
      renderCell: (row) => <Text className="tabular-mono">{row.phone}</Text>,
    },
    {
      key: "credit_balance",
      header: "Credit Balance",
      align: "end",
      renderCell: (row) => (
        <HStack gap={1.5} align="center" justify="end">
          <StatusDot
            variant={row.credit_balance > 0 ? "warning" : "success"}
            label={row.credit_balance > 0 ? "Credit due" : "Settled"}
          />
          <Text weight="semibold" className="tabular-mono">
            {formatINR(row.credit_balance)}
          </Text>
        </HStack>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "end",
      renderCell: (row) => (
        <HStack gap={1} justify="end">
          <Button
            size="sm"
            variant="ghost"
            icon={<Icon icon={PencilSimple} size="sm" />}
            label="Edit"
            onClick={() => openEdit(row)}
          />
          <Button
            size="sm"
            variant="secondary"
            icon={<Icon icon={Receipt} size="sm" />}
            label="Ledger"
            onClick={() => setLedgerCustomer(row)}
          />
        </HStack>
      ),
    },
  ];

  const emptyCustomerState = (
    <EmptyState
      title="No customers found"
      description="Add regular customers to track credit sales and settlements."
      actions={<Button variant="primary" label="Add Customer" onClick={openAdd} />}
    />
  );

  return (
    <>
      <VStack gap={4}>
        <Section variant="transparent" padding={0} paddingBlockEnd={3} dividers={["bottom"]}>
          <HStack justify="between" align="end" wrap="wrap" gap={3}>
            <VStack gap={1}>
              <Heading level={1} weight="bold">
                Customer Management
              </Heading>
              <MetadataList columns="multi" orientation="horizontal">
                <MetadataListItem label="Total Customers">
                  <Text weight="semibold" className="tabular-mono">
                    {stats.total}
                  </Text>
                </MetadataListItem>
                <MetadataListItem label="Outstanding Credit">
                  <Text weight="semibold" className="tabular-mono">
                    {formatINR(stats.totalCredit)}
                  </Text>
                </MetadataListItem>
                <MetadataListItem label="Accounts Due">
                  <Text weight="semibold" className="tabular-mono">
                    {stats.withCredit}
                  </Text>
                </MetadataListItem>
              </MetadataList>
            </VStack>

            <HStack gap={3} align="center" wrap="wrap">
              <Switch
                size="sm"
                label="Single-key shortcuts"
                value={hasShortcuts}
                onChange={setHasShortcuts}
              />
              <Button
                variant="primary"
                icon={<Icon icon={Plus} size="sm" />}
                label="Add Customer"
                onClick={openAdd}
              />
            </HStack>
          </HStack>
        </Section>

        <HStack gap={2} align="end" width={360} maxWidth="100%">
          <StackItem size="fill">
            <TextInput
              ref={searchInputRef}
              label="Search Customers"
              isLabelHidden
              placeholder="Search customer name or phone..."
              value={search}
              onChange={(val) => setSearch(val)}
              hasClear
              width="100%"
            />
          </StackItem>
          <Kbd keys="/" />
        </HStack>

        {loadError && (
          <Banner
            status="error"
            title="Could not load customers"
            description={loadError}
            endContent={<Button size="sm" variant="secondary" label="Retry" onClick={loadCustomers} />}
          />
        )}

        {isLoading ? (
          <VStack gap={2}>
            <Skeleton height={48} />
            <Skeleton height={48} />
          </VStack>
        ) : isPhone ? (
          <VStack className="ledger-sheet">
            {customers.length === 0 ? (
              emptyCustomerState
            ) : (
              <List hasDividers density="balanced">
                {customers.map((row) => (
                  <ListItem
                    key={row.id}
                    itemKey={row.id}
                    label={row.name}
                    description={`${row.phone} · Credit: ${formatINR(row.credit_balance)}`}
                    endContent={
                      <HStack gap={1}>
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={<Icon icon={PencilSimple} size="sm" />}
                          label="Edit"
                          isIconOnly
                          onClick={() => openEdit(row)}
                        />
                        <Button
                          size="sm"
                          variant="secondary"
                          label="Ledger"
                          onClick={() => setLedgerCustomer(row)}
                        />
                      </HStack>
                    }
                  />
                ))}
              </List>
            )}
          </VStack>
        ) : (
          <VStack className="ledger-sheet pos-table-scroll">
            <Table
              data={customers}
              columns={columns}
              idKey="id"
              hasHover
              density="balanced"
              emptyState={emptyCustomerState}
            />
          </VStack>
        )}
      </VStack>

      <Dialog isOpen={isDialogOpen} onOpenChange={setIsDialogOpen} width={460} padding={6} purpose="form">
        <VStack gap={4}>
          <DialogHeader
            title={editing ? "Edit Customer" : "Add Customer"}
            subtitle="Credit balance updates automatically through billing and payments."
            onOpenChange={setIsDialogOpen}
            hasDivider
          />
          {formError && <Banner status="error" title={formError} />}
          <FormLayout>
            <TextInput
              label="Customer Name"
              isRequired
              placeholder="Ramesh Nair"
              value={form.name}
              onChange={(val) => setForm((prev) => ({ ...prev, name: val }))}
            />
            <TextInput
              label="Phone Number"
              isRequired
              placeholder="9847001122"
              value={form.phone}
              onChange={(val) => setForm((prev) => ({ ...prev, phone: val }))}
            />
          </FormLayout>
          <HStack justify="end" gap={2}>
            <Button variant="secondary" label="Cancel" onClick={() => setIsDialogOpen(false)} />
            <Button
              variant="primary"
              label={editing ? "Save Changes" : "Add Customer"}
              isLoading={isSaving}
              onClick={handleSave}
            />
          </HStack>
        </VStack>
      </Dialog>

      <CustomerLedgerDrawer
        customer={ledgerCustomer}
        onClose={() => setLedgerCustomer(null)}
        onPaymentRecorded={loadCustomers}
      />
    </>
  );
}
