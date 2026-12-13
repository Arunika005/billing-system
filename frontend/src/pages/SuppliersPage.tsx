import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PencilSimple, Plus } from "@phosphor-icons/react";
import { Banner } from "@astryxdesign/core/Banner";
import { Button } from "@astryxdesign/core/Button";
import { Dialog, DialogHeader } from "@astryxdesign/core/Dialog";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { FormLayout } from "@astryxdesign/core/FormLayout";
import { Grid } from "@astryxdesign/core/Grid";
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
import { TextArea } from "@astryxdesign/core/TextArea";
import { TextInput } from "@astryxdesign/core/TextInput";
import { useToast } from "@astryxdesign/core/Toast";
import { VStack } from "@astryxdesign/core/VStack";

import { api, ApiError } from "@/api/client";
import type { Supplier, SupplierPayload } from "@/api/types";
import { useShortcutSettings } from "@/context/ShortcutContext";

const EMPTY_SUPPLIER: SupplierPayload = {
  name: "",
  phone: "",
  email: "",
  gstin: "",
  address: "",
};

/**
 * Mode A Operational Supplier Directory:
 * Borderless MetadataList counts, State 32 GSTIN verification, phone List view <768px,
 * and WCAG 2.1.4 gated keyboard shortcuts (/ & F8).
 */
export function SuppliersPage() {
  const showToast = useToast();
  const isPhone = useMediaQuery("(max-width: 767px)");
  const { hasShortcuts, setHasShortcuts } = useShortcutSettings();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [search, setSearch] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [form, setForm] = useState<SupplierPayload>(EMPTY_SUPPLIER);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const loadSuppliers = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await api.listSuppliers({ search: search.trim() || undefined });
      setSuppliers(res.items);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : "Failed to load suppliers");
    } finally {
      setIsLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void loadSuppliers();
  }, [loadSuppliers]);

  const focusSearch = useCallback(() => {
    searchInputRef.current?.focus();
  }, []);

  useHotkeys([
    {
      keys: "/",
      onPress: focusSearch,
      isDisabled: !hasShortcuts || isDialogOpen,
    },
    {
      keys: "F8",
      onPress: focusSearch,
      isDisabled: isDialogOpen,
    },
  ]);

  const stats = useMemo(
    () => ({
      total: suppliers.length,
      active: suppliers.filter((s) => s.is_active === 1).length,
      gstVerified: suppliers.filter((s) => Boolean(s.gstin)).length,
    }),
    [suppliers],
  );

  const openAdd = () => {
    setEditing(null);
    setForm(EMPTY_SUPPLIER);
    setFormError(null);
    setIsDialogOpen(true);
  };

  const openEdit = (supplier: Supplier) => {
    setEditing(supplier);
    setForm({
      name: supplier.name,
      phone: supplier.phone,
      email: supplier.email ?? "",
      gstin: supplier.gstin ?? "",
      address: supplier.address ?? "",
    });
    setFormError(null);
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.phone.trim()) {
      setFormError("Supplier name and phone number are required.");
      return;
    }

    setIsSaving(true);
    setFormError(null);
    try {
      if (editing) {
        await api.updateSupplier(editing.id, form);
        showToast({ body: `Updated supplier ${form.name}`, type: "info" });
      } else {
        await api.createSupplier(form);
        showToast({ body: `Added supplier ${form.name}`, type: "info" });
      }
      setIsDialogOpen(false);
      await loadSuppliers();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Failed to save supplier");
    } finally {
      setIsSaving(false);
    }
  };

  const columns: TableColumn<Supplier>[] = [
    {
      key: "name",
      header: "Supplier",
      renderCell: (row) => (
        <VStack gap={0.5}>
          <Text weight="semibold">{row.name}</Text>
          {row.address && <Text type="supporting">{row.address}</Text>}
        </VStack>
      ),
    },
    {
      key: "phone",
      header: "Phone",
      renderCell: (row) => <Text className="tabular-mono">{row.phone}</Text>,
    },
    {
      key: "gstin",
      header: "GSTIN",
      renderCell: (row) => <Text className="code-mono">{row.gstin || "-"}</Text>,
    },
    {
      key: "is_active",
      header: "Status",
      renderCell: (row) => (
        <HStack gap={1.5} align="center">
          <StatusDot
            variant={row.is_active ? "success" : "neutral"}
            label={row.is_active ? "Active" : "Inactive"}
          />
          <Text type="supporting" weight="semibold">
            {row.is_active ? "Active" : "Inactive"}
          </Text>
        </HStack>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      align: "end",
      renderCell: (row) => (
        <Button
          size="sm"
          variant="ghost"
          icon={<Icon icon={PencilSimple} size="sm" />}
          label="Edit"
          onClick={() => openEdit(row)}
        />
      ),
    },
  ];

  const emptySupplierState = (
    <EmptyState
      title="No suppliers found"
      description="Add wholesale vendors before recording stock purchases."
      actions={<Button variant="primary" label="Add Supplier" onClick={openAdd} />}
    />
  );

  return (
    <>
      <VStack gap={4}>
        <Section variant="transparent" padding={0} paddingBlockEnd={3} dividers={["bottom"]}>
          <HStack justify="between" align="end" wrap="wrap" gap={3}>
            <VStack gap={1}>
              <Heading level={1} weight="bold">
                Suppliers Directory
              </Heading>
              <MetadataList columns="multi" orientation="horizontal">
                <MetadataListItem label="Total Vendors">
                  <Text weight="semibold" className="tabular-mono">
                    {stats.total}
                  </Text>
                </MetadataListItem>
                <MetadataListItem label="Active">
                  <Text weight="semibold" className="tabular-mono">
                    {stats.active}
                  </Text>
                </MetadataListItem>
                <MetadataListItem label="GST Registered">
                  <Text weight="semibold" className="tabular-mono">
                    {stats.gstVerified}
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
                label="Add Supplier"
                onClick={openAdd}
              />
            </HStack>
          </HStack>
        </Section>

        <HStack gap={2} align="end" width={360} maxWidth="100%">
          <StackItem size="fill">
            <TextInput
              ref={searchInputRef}
              label="Search Suppliers"
              isLabelHidden
              placeholder="Search vendor, phone, or GSTIN..."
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
            title="Could not load suppliers"
            description={loadError}
            endContent={<Button size="sm" variant="secondary" label="Retry" onClick={loadSuppliers} />}
          />
        )}

        {isLoading ? (
          <VStack gap={2}>
            <Skeleton height={48} />
            <Skeleton height={48} />
          </VStack>
        ) : isPhone ? (
          <VStack className="ledger-sheet">
            {suppliers.length === 0 ? (
              emptySupplierState
            ) : (
              <List hasDividers density="balanced">
                {suppliers.map((row) => (
                  <ListItem
                    key={row.id}
                    itemKey={row.id}
                    label={row.name}
                    description={`${row.phone} · ${row.gstin || "No GSTIN"}`}
                    endContent={
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={<Icon icon={PencilSimple} size="sm" />}
                        label="Edit"
                        isIconOnly
                        onClick={() => openEdit(row)}
                      />
                    }
                  />
                ))}
              </List>
            )}
          </VStack>
        ) : (
          <VStack className="ledger-sheet pos-table-scroll">
            <Table
              data={suppliers}
              columns={columns}
              idKey="id"
              hasHover
              density="balanced"
              emptyState={emptySupplierState}
            />
          </VStack>
        )}
      </VStack>

      <Dialog isOpen={isDialogOpen} onOpenChange={setIsDialogOpen} width={520} padding={6} purpose="form">
        <VStack gap={4}>
          <DialogHeader
            title={editing ? "Edit Supplier" : "Add Supplier"}
            subtitle="Store contact and State 32 GST billing details for purchase orders."
            onOpenChange={setIsDialogOpen}
            hasDivider
          />
          {formError && <Banner status="error" title={formError} />}
          <FormLayout>
            <TextInput
              label="Supplier Name"
              isRequired
              placeholder="Malabar Grains & Spices Pvt Ltd"
              value={form.name}
              onChange={(val) => setForm((prev) => ({ ...prev, name: val }))}
            />
            <Grid gap={3} columns={{ minWidth: 180 }}>
              <TextInput
                label="Phone"
                isRequired
                placeholder="9847101010"
                value={form.phone}
                onChange={(val) => setForm((prev) => ({ ...prev, phone: val }))}
              />
              <TextInput
                label="GSTIN"
                isOptional
                placeholder="32AABCT1234F1Z5"
                value={form.gstin ?? ""}
                onChange={(val) => setForm((prev) => ({ ...prev, gstin: val }))}
              />
            </Grid>
            <TextInput
              label="Email"
              isOptional
              type="email"
              placeholder="orders@vendor.in"
              value={form.email ?? ""}
              onChange={(val) => setForm((prev) => ({ ...prev, email: val }))}
            />
            <TextArea
              label="Address"
              isOptional
              placeholder="Market Road, Ernakulam"
              value={form.address ?? ""}
              onChange={(val) => setForm((prev) => ({ ...prev, address: val }))}
            />
          </FormLayout>
          <HStack justify="end" gap={2}>
            <Button variant="secondary" label="Cancel" onClick={() => setIsDialogOpen(false)} />
            <Button
              variant="primary"
              label={editing ? "Save Changes" : "Add Supplier"}
              isLoading={isSaving}
              onClick={handleSave}
            />
          </HStack>
        </VStack>
      </Dialog>
    </>
  );
}
