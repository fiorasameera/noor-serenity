import { zodResolver } from "@hookform/resolvers/zod";
import { Boxes, Info, Lock, X } from "lucide-react";
import { useEffect, useMemo } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import {
  ASSET_CONDITIONS,
  ASSET_GROUPS,
  ASSET_STATUS_CATEGORIES,
  ASSET_SUBGROUPS,
  DEFAULT_LOCATIONS,
  getConditionMeta,
  PROCUREMENT_SOURCES,
  resolveConditionFromPercent,
} from "../features/assets/assetCatalog";
import {
  calculateAssetDepreciation,
  getWibCurrentYear,
  resolveRecommendedUsefulLife,
} from "../features/assets/assetDepreciation";
import { formatAssetNumber } from "../features/assets/assetNumbering";
import type { AssetFormInput } from "../features/assets/assetRepository";
import { formatRupiah } from "../lib/emailKey";
import type {
  AssetConditionCode,
  AssetGroupCode,
  AssetRecord,
  AssetStatusCategory,
  ProcurementSource,
} from "../types/assets";
import { BarcodeDisplay } from "./BarcodeDisplay";
import { Badge, Button, FormField, inputClassName, SectionCard } from "./FormControls";

const currentYear = getWibCurrentYear();

const assetFormSchema = z
  .object({
    groupCode: z.enum(["10", "20", "30", "40", "50", "60", "70", "80", "90"]),
    subGroup: z.string().trim().min(1, "Sub kelompok wajib dipilih."),
    subGroupCustom: z.string().trim().optional(),
    name: z.string().trim().min(2, "Nama aset minimal 2 karakter.").max(140, "Maksimal 140 karakter."),
    quantity: z.number().int("Jumlah harus bilangan bulat.").min(0, "Jumlah minimal 0.").max(100_000),
    unit: z.string().trim().min(1, "Satuan wajib diisi.").max(24, "Maksimal 24 karakter."),
    acquisitionYear: z
      .number()
      .int("Tahun harus bilangan bulat.")
      .min(1980, "Tahun minimal 1980.")
      .max(2100, "Tahun maksimal 2100."),
    acquisitionPricePerUnit: z
      .number()
      .min(0, "Harga perolehan tidak boleh negatif.")
      .max(50_000_000_000, "Nominal terlalu besar."),
    useCustomUsefulLife: z.boolean(),
    usefulLifeYearsOverride: z.number().int().min(1).max(50).optional(),
    procurementSource: z.enum(["KAS", "WAKAF", "HIBAH", "LAINNYA"]),
    procurementSourceCustom: z.string().trim().optional(),
    condition: z.enum([
      "BAIK",
      "PERLU_PERAWATAN",
      "PERLU_PERBAIKAN",
      "RUSAK",
      "MUSNAH_HILANG",
    ]),
    conditionPercent: z.number().int().min(0).max(100),
    statusCategory: z.enum(["INVENTORY", "HABIS_PAKAI"]),
    location: z.string().trim().min(2, "Lokasi aset wajib diisi.").max(80),
    notes: z.string().trim().max(300, "Maksimal 300 karakter.").optional(),
  })
  .superRefine((val, ctx) => {
    if (val.subGroup === "LAINNYA" && (!val.subGroupCustom || val.subGroupCustom.length < 2)) {
      ctx.addIssue({
        code: "custom",
        path: ["subGroupCustom"],
        message: "Tuliskan nama sub kelompok lainnya minimal 2 karakter.",
      });
    }
    if (
      val.procurementSource === "LAINNYA" &&
      (!val.procurementSourceCustom || val.procurementSourceCustom.length < 2)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["procurementSourceCustom"],
        message: "Tuliskan keterangan sumber pengadaan lainnya.",
      });
    }
  });

type AssetFormValues = z.infer<typeof assetFormSchema>;

function toDefaultValues(editingItem: AssetRecord | null, defaultGroupCode?: AssetGroupCode): AssetFormValues {
  if (!editingItem) {
    const grp = defaultGroupCode ?? "10";
    return {
      groupCode: grp,
      subGroup: ASSET_SUBGROUPS[grp][0],
      subGroupCustom: "",
      name: "",
      quantity: 1,
      unit: "Unit",
      acquisitionYear: currentYear,
      acquisitionPricePerUnit: 0,
      useCustomUsefulLife: false,
      usefulLifeYearsOverride: undefined,
      procurementSource: "KAS",
      procurementSourceCustom: "",
      condition: "BAIK",
      conditionPercent: 90,
      statusCategory: "INVENTORY",
      location: DEFAULT_LOCATIONS[0],
      notes: "",
    };
  }

  return {
    groupCode: editingItem.groupCode,
    subGroup: editingItem.subGroup,
    subGroupCustom: editingItem.subGroupCustom ?? "",
    name: editingItem.name,
    quantity: editingItem.quantity,
    unit: editingItem.unit,
    acquisitionYear: editingItem.acquisitionYear,
    acquisitionPricePerUnit: editingItem.acquisitionPricePerUnit,
    useCustomUsefulLife: typeof editingItem.usefulLifeYearsOverride === "number",
    usefulLifeYearsOverride: editingItem.usefulLifeYearsOverride,
    procurementSource: editingItem.procurementSource,
    procurementSourceCustom: editingItem.procurementSourceCustom ?? "",
    condition: editingItem.condition,
    conditionPercent: editingItem.conditionPercent,
    statusCategory: editingItem.statusCategory,
    location: editingItem.location,
    notes: editingItem.notes ?? "",
  };
}

interface AssetFormModalProps {
  open: boolean;
  editingItem: AssetRecord | null;
  defaultGroupCode?: AssetGroupCode;
  previewSequenceNumber: number;
  saving: boolean;
  onClose: () => void;
  onSubmit: (payload: AssetFormInput) => Promise<void>;
}

export function AssetFormModal({
  open,
  editingItem,
  defaultGroupCode,
  previewSequenceNumber,
  saving,
  onClose,
  onSubmit,
}: AssetFormModalProps) {
  const {
    register,
    handleSubmit,
    control,
    reset,
    setValue,
    formState: { errors },
  } = useForm<AssetFormValues>({
    resolver: zodResolver(assetFormSchema),
    defaultValues: toDefaultValues(editingItem, defaultGroupCode),
  });

  useEffect(() => {
    if (open) {
      reset(toDefaultValues(editingItem, defaultGroupCode));
    }
  }, [open, editingItem, defaultGroupCode, reset]);

  const groupCode = useWatch({ control, name: "groupCode" });
  const subGroup = useWatch({ control, name: "subGroup" });
  const procurementSource = useWatch({ control, name: "procurementSource" });
  const condition = useWatch({ control, name: "condition" });
  const conditionPercent = useWatch({ control, name: "conditionPercent" });
  const statusCategory = useWatch({ control, name: "statusCategory" });
  const acquisitionYear = useWatch({ control, name: "acquisitionYear" });
  const acquisitionPricePerUnit = useWatch({ control, name: "acquisitionPricePerUnit" });
  const quantity = useWatch({ control, name: "quantity" });
  const useCustomUsefulLife = useWatch({ control, name: "useCustomUsefulLife" });
  const usefulLifeYearsOverride = useWatch({ control, name: "usefulLifeYearsOverride" });

  const subGroupOptions = ASSET_SUBGROUPS[groupCode] ?? ASSET_SUBGROUPS["10"];
  const recommendedYears = resolveRecommendedUsefulLife(acquisitionPricePerUnit || 0);

  const previewAssetNumber = useMemo(() => {
    if (editingItem) return editingItem.assetNumber;
    const safeYear =
      Number.isInteger(acquisitionYear) && acquisitionYear >= 1970 && acquisitionYear <= 2199
        ? acquisitionYear
        : currentYear;
    const safeSeq = Math.max(1, Math.min(9999, previewSequenceNumber));
    return formatAssetNumber(safeSeq, groupCode, safeYear);
  }, [editingItem, acquisitionYear, previewSequenceNumber, groupCode]);

  const previewDep = useMemo(() => {
    return calculateAssetDepreciation(
      {
        acquisitionPricePerUnit: Number(acquisitionPricePerUnit) || 0,
        acquisitionYear: Number(acquisitionYear) || currentYear,
        quantity: Number(quantity) || 0,
        statusCategory: statusCategory as AssetStatusCategory,
        condition: condition as AssetConditionCode,
        usefulLifeYearsOverride: useCustomUsefulLife ? usefulLifeYearsOverride : undefined,
        disposedAt: editingItem?.disposedAt,
      },
      currentYear,
    );
  }, [
    acquisitionPricePerUnit,
    acquisitionYear,
    quantity,
    statusCategory,
    condition,
    useCustomUsefulLife,
    usefulLifeYearsOverride,
    editingItem?.disposedAt,
  ]);

  if (!open) return null;

  async function handleFormSubmit(values: AssetFormValues) {
    await onSubmit({
      groupCode: values.groupCode as AssetGroupCode,
      subGroup: values.subGroup,
      subGroupCustom: values.subGroup === "LAINNYA" ? values.subGroupCustom : undefined,
      name: values.name,
      quantity: values.quantity,
      unit: values.unit,
      acquisitionYear: values.acquisitionYear,
      acquisitionPricePerUnit: values.acquisitionPricePerUnit,
      usefulLifeYearsOverride: values.useCustomUsefulLife ? values.usefulLifeYearsOverride : undefined,
      procurementSource: values.procurementSource as ProcurementSource,
      procurementSourceCustom:
        values.procurementSource === "LAINNYA" ? values.procurementSourceCustom : undefined,
      condition: values.condition as AssetConditionCode,
      conditionPercent: values.conditionPercent,
      statusCategory: values.statusCategory as AssetStatusCategory,
      location: values.location,
      notes: values.notes,
    });
  }

  return (
    <SectionCard
      title={editingItem ? `Edit Aset: ${editingItem.name}` : "Input Aset Baru (SIMANSET+)"}
      description="Lengkapi 11 data identitas aset. Nomor Aset 8 digit, penyusutan garis lurus, dan barcode Code 128 dihitung otomatis."
      icon={Boxes}
      action={
        <Button type="button" variant="ghost" size="icon" aria-label="Tutup form aset" onClick={onClose}>
          <X className="h-4 w-4" />
        </Button>
      }
    >
      <form onSubmit={(e) => void handleSubmit(handleFormSubmit)(e)} className="grid gap-6 lg:grid-cols-12">
        {/* Left: 11 Input Form */}
        <div className="space-y-4 lg:col-span-8">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="as-group" label="1. Kelompok Aset *" error={errors.groupCode?.message}>
              <select
                id="as-group"
                value={groupCode}
                onChange={(e) => {
                  const nextGrp = e.target.value as AssetGroupCode;
                  setValue("groupCode", nextGrp, { shouldValidate: true });
                  setValue("subGroup", ASSET_SUBGROUPS[nextGrp][0], { shouldValidate: true });
                  setValue("subGroupCustom", "");
                }}
                className={inputClassName}
              >
                {ASSET_GROUPS.map((g) => (
                  <option key={g.code} value={g.code}>
                    {g.code} — {g.name}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField id="as-subgroup" label="2. Sub Kelompok Aset *" error={errors.subGroup?.message}>
              <select
                id="as-subgroup"
                value={subGroup}
                onChange={(e) => {
                  setValue("subGroup", e.target.value, { shouldValidate: true });
                  if (e.target.value !== "LAINNYA") {
                    setValue("subGroupCustom", "");
                  }
                }}
                className={inputClassName}
              >
                {subGroupOptions.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          {subGroup === "LAINNYA" ? (
            <FormField
              id="as-subgroup-custom"
              label="Nama Sub Kelompok Lainnya *"
              error={errors.subGroupCustom?.message}
            >
              <input
                id="as-subgroup-custom"
                type="text"
                placeholder="Mis. PROYEKTOR / GENSET"
                {...register("subGroupCustom")}
                className={`${inputClassName} uppercase`}
              />
            </FormField>
          ) : null}

          <FormField
            id="as-name"
            label="3. Nama Aset (Merek, Model & Detail) *"
            hint="Contoh: AC DAIKIN 1 PK STANDART atau Sajadah Rol 120x700 (cm) Hijau"
            error={errors.name?.message}
          >
            <input
              id="as-name"
              type="text"
              placeholder="Mis. AC DAIKIN 1 PK STANDART"
              {...register("name")}
              className={inputClassName}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField id="as-qty" label="4. Jumlah Aset *" error={errors.quantity?.message}>
              <input
                id="as-qty"
                type="number"
                min={0}
                {...register("quantity", { valueAsNumber: true })}
                className={`${inputClassName} tabular-nums font-mono`}
              />
            </FormField>

            <FormField id="as-unit" label="Satuan *" error={errors.unit?.message}>
              <input
                id="as-unit"
                type="text"
                list="simanset-unit-presets"
                placeholder="Unit"
                {...register("unit")}
                className={inputClassName}
              />
              <datalist id="simanset-unit-presets">
                <option value="Unit" />
                <option value="Buah" />
                <option value="Set" />
                <option value="Paket" />
                <option value="Roll" />
                <option value="Exemplar" />
                <option value="Lembar" />
                <option value="Bilah" />
              </datalist>
            </FormField>

            <FormField id="as-year" label="5. Tahun Pengadaan *" error={errors.acquisitionYear?.message}>
              <input
                id="as-year"
                type="number"
                min={1980}
                max={2100}
                {...register("acquisitionYear", { valueAsNumber: true })}
                className={`${inputClassName} tabular-nums font-mono`}
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="as-price"
              label="6. Nilai Harga Aset / Unit (Rp) *"
              hint="Harga saat perolehan per 1 unit aset."
              error={errors.acquisitionPricePerUnit?.message}
            >
              <input
                id="as-price"
                type="number"
                min={0}
                step={1000}
                {...register("acquisitionPricePerUnit", { valueAsNumber: true })}
                className={`${inputClassName} tabular-nums font-mono`}
              />
            </FormField>

            <FormField
              id="as-source"
              label="7. Sumber Pengadaan Aset *"
              error={errors.procurementSource?.message}
            >
              <select
                id="as-source"
                {...register("procurementSource")}
                className={inputClassName}
              >
                {PROCUREMENT_SOURCES.map((src) => (
                  <option key={src.code} value={src.code}>
                    {src.label}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          {procurementSource === "LAINNYA" ? (
            <FormField
              id="as-source-custom"
              label="Detail Sumber Pengadaan Lainnya *"
              error={errors.procurementSourceCustom?.message}
            >
              <input
                id="as-source-custom"
                type="text"
                placeholder="Mis. Bantuan Pemkab / Swadaya Blok B"
                {...register("procurementSourceCustom")}
                className={inputClassName}
              />
            </FormField>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField id="as-cond" label="8. Kondisi Aset *" error={errors.condition?.message}>
              <select
                id="as-cond"
                value={condition}
                onChange={(e) => {
                  const nextCond = e.target.value as AssetConditionCode;
                  const meta = getConditionMeta(nextCond);
                  setValue("condition", nextCond, { shouldValidate: true });
                  setValue("conditionPercent", meta.defaultPct, { shouldValidate: true });
                }}
                className={inputClassName}
              >
                {ASSET_CONDITIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.shortLabel} ({c.rangeLabel})
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              id="as-cond-pct"
              label="Persentase Kondisi (%)"
              error={errors.conditionPercent?.message}
            >
              <input
                id="as-cond-pct"
                type="number"
                min={0}
                max={100}
                value={conditionPercent}
                onChange={(e) => {
                  const raw = Number.parseInt(e.target.value || "0", 10);
                  const clamped = Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 0;
                  setValue("conditionPercent", clamped, { shouldValidate: true });
                  setValue("condition", resolveConditionFromPercent(clamped), { shouldValidate: true });
                }}
                className={`${inputClassName} tabular-nums font-mono`}
              />
            </FormField>

            <FormField
              id="as-status"
              label="9. Kategori Status Aset *"
              error={errors.statusCategory?.message}
            >
              <select
                id="as-status"
                {...register("statusCategory")}
                className={inputClassName}
              >
                {ASSET_STATUS_CATEGORIES.map((st) => (
                  <option key={st.code} value={st.code}>
                    {st.label}
                  </option>
                ))}
              </select>
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="as-loc" label="11. Lokasi Penyimpanan / Penggunaan *" error={errors.location?.message}>
              <input
                id="as-loc"
                type="text"
                list="simanset-location-presets"
                placeholder="Mis. Ruang Utama Masjid"
                {...register("location")}
                className={inputClassName}
              />
              <datalist id="simanset-location-presets">
                {DEFAULT_LOCATIONS.map((loc) => (
                  <option key={loc} value={loc} />
                ))}
              </datalist>
            </FormField>

            <FormField
              id="as-notes"
              label="10. Keterangan / Tanda Khusus"
              error={errors.notes?.message}
            >
              <input
                id="as-notes"
                type="text"
                placeholder="Mis. Nomor seri / nama wakif / tanda khusus"
                {...register("notes")}
                className={inputClassName}
              />
            </FormField>
          </div>

          {/* Opsi Override Umur Ekonomis untuk kasus khusus */}
          {statusCategory === "INVENTORY" ? (
            <div className="rounded-xl border border-outline/20 bg-surface-container/45 p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs font-bold text-on-surface">
                  <input
                    type="checkbox"
                    {...register("useCustomUsefulLife")}
                    onChange={(e) => {
                      setValue("useCustomUsefulLife", e.target.checked);
                      if (e.target.checked && !usefulLifeYearsOverride) {
                        setValue("usefulLifeYearsOverride", recommendedYears);
                      }
                    }}
                    className="h-4 w-4 accent-primary"
                  />
                  <span>Sesuaikan Umur Ekonomis Manual (Rekomendasi tabel: {recommendedYears} Tahun)</span>
                </label>

                {useCustomUsefulLife ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      aria-label="Umur ekonomis manual dalam tahun"
                      min={1}
                      max={50}
                      {...register("usefulLifeYearsOverride", { valueAsNumber: true })}
                      className="min-h-10 w-24 rounded-[8px] border border-outline/45 bg-surface px-2.5 text-center font-mono text-sm font-bold text-on-surface"
                    />
                    <span className="text-xs font-semibold text-on-surface-variant">Tahun</span>
                  </div>
                ) : null}
              </div>
            </div>
          ) : null}
        </div>

        {/* Right: Live Output Preview (Nomor Aset, Barcode, Penyusutan) */}
        <aside className="flex flex-col justify-between gap-4 rounded-2xl border border-primary/25 bg-surface-container/55 p-4 lg:col-span-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold tracking-wider text-primary uppercase">
                Pratinjau Output SIMANSET+
              </p>
              {editingItem ? (
                <Badge tone="neutral">
                  <Lock className="h-3 w-3" aria-hidden="true" />
                  <span>Kode Tetap</span>
                </Badge>
              ) : (
                <Badge tone="success">Otomatis</Badge>
              )}
            </div>

            <div className="flex flex-col items-center gap-2 rounded-xl border border-outline/20 bg-surface p-3.5 text-center">
              <p className="text-[11px] font-bold tracking-wider text-on-surface-variant uppercase">
                Nomor Aset &amp; Barcode (Code 128)
              </p>
              <BarcodeDisplay value={previewAssetNumber} size="md" />
              {editingItem ? (
                <p className="text-[11px] text-on-surface-variant">
                  Nomor aset dikunci agar tetap sesuai stiker fisik yang tercetak.
                </p>
              ) : null}
            </div>

            <div className="space-y-2 rounded-xl border border-outline/20 bg-surface p-3.5 text-xs">
              <p className="font-bold text-on-surface">Simulasi Penyusutan ({currentYear})</p>
              {statusCategory === "HABIS_PAKAI" ? (
                <p className="text-on-surface-variant">
                  Aset Habis Pakai tidak mengalami penyusutan garis lurus. Nilai buku mengikuti nilai perolehan selama masih aktif.
                </p>
              ) : (
                <dl className="space-y-1.5">
                  <div className="flex justify-between gap-2">
                    <dt className="text-on-surface-variant">Umur Ekonomis</dt>
                    <dd className="font-mono font-bold text-on-surface">{previewDep.usefulLifeYears} Tahun</dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-on-surface-variant">Nilai Residu (10%)</dt>
                    <dd className="tabular-nums font-mono font-bold text-on-surface">
                      {formatRupiah(previewDep.residualValuePerUnit)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-on-surface-variant">Susutan / Tahun</dt>
                    <dd className="tabular-nums font-mono font-bold text-on-surface">
                      {formatRupiah(previewDep.annualDepreciationPerUnit)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2 border-t border-outline/15 pt-1.5">
                    <dt className="font-semibold text-on-surface">Nilai Buku / Unit</dt>
                    <dd className="tabular-nums font-mono font-bold text-primary">
                      {formatRupiah(previewDep.bookValuePerUnit)}
                    </dd>
                  </div>
                </dl>
              )}
              <div className="flex justify-between gap-2 border-t border-outline/15 pt-2 text-sm">
                <span className="font-bold text-on-surface">Total Nilai Buku</span>
                <span className="tabular-nums font-mono font-bold text-primary">
                  {formatRupiah(previewDep.totalBookValue)}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-xl border border-outline/15 bg-surface px-3 py-2.5 text-[11px] text-on-surface-variant">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span>
                Rekomendasi 3P untuk kondisi ini:{" "}
                <strong className="text-on-surface">{getConditionMeta(condition).actionHint}</strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2">
            <Button type="button" variant="outline" disabled={saving} onClick={onClose}>
              Batal
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Menyimpan..." : editingItem ? "Simpan Perubahan" : "Simpan Aset Baru"}
            </Button>
          </div>
        </aside>
      </form>
    </SectionCard>
  );
}
