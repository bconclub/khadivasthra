"use client";

import { useState, useEffect } from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { useSupabaseQuery } from "@/hooks/useSupabase";
import { getSettings, updateSettings } from "@/lib/services/settings";
import { getShipwaySetupStatus, type ShipwaySetupStatus } from "@/lib/services/shipway";
import { Button } from "@/components/ui/button";
import { CheckCircle2, CircleAlert, Loader2, RefreshCw, Save } from "lucide-react";
import toast from "react-hot-toast";
import type { SiteSettings, ShippingTier, PaymentGateway } from "@/types";
import { DEFAULT_CANCELLATION_POLICY } from "@/lib/policies";
import { previewInvoice, setInvoiceBusiness } from "@/lib/print-order";

const DEFAULT_TIERS: ShippingTier[] = [
  { max_items: 1, rate: 89 },
  { max_items: 3, rate: 119 },
  { max_items: 99, rate: 189 },
];

const inputClass = "w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-700 dark:bg-gray-800 dark:text-white focus:ring-2 focus:ring-coral focus:border-transparent";
const labelClass = "block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1";
const cardClass = "bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700 space-y-4";
const cardTitleClass = "font-semibold text-gray-900 dark:text-white";

export default function AdminSettingsPage() {
  const { data: settings, loading } = useSupabaseQuery(getSettings);
  const [saving, setSaving] = useState(false);

  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [storeName, setStoreName] = useState("");
  const [storeEmail, setStoreEmail] = useState("");
  const [storePhone, setStorePhone] = useState("");
  const [storeAddress, setStoreAddress] = useState("");
  const [shippingInfo, setShippingInfo] = useState("");
  const [returnPolicy, setReturnPolicy] = useState("");
  const [cancellationPolicy, setCancellationPolicy] = useState("");
  const [legalName, setLegalName] = useState("");
  const [gstin, setGstin] = useState("");
  const [registeredAddress, setRegisteredAddress] = useState("");
  const [defaultHsn, setDefaultHsn] = useState("");
  const [bankDetails, setBankDetails] = useState("");
  const [announcement, setAnnouncement] = useState("");
  const [codEnabled, setCodEnabled] = useState(true);
  const [gateway, setGateway] = useState<PaymentGateway>("razorpay");
  const [savingGateway, setSavingGateway] = useState(false);
  const [looksEnabled, setLooksEnabled] = useState(false);
  const [festiveEnabled, setFestiveEnabled] = useState(false);
  const [savingFestive, setSavingFestive] = useState(false);
  const [savingLooks, setSavingLooks] = useState(false);
  const [wholesaleEnabled, setWholesaleEnabled] = useState(false);
  const [savingWholesale, setSavingWholesale] = useState(false);
  const [combosEnabled, setCombosEnabled] = useState(false);
  const [savingCombos, setSavingCombos] = useState(false);
  const [tiers, setTiers] = useState<ShippingTier[]>(DEFAULT_TIERS);
  const [shipwayStatus, setShipwayStatus] = useState<ShipwaySetupStatus | null>(null);
  const [checkingShipway, setCheckingShipway] = useState(false);

  const checkShipway = async () => {
    setCheckingShipway(true);
    try {
      setShipwayStatus(await getShipwaySetupStatus());
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not check Shipway backend");
    } finally {
      setCheckingShipway(false);
    }
  };

  useEffect(() => {
    if (settings) {
      setWhatsappNumber(settings.whatsapp_number || "");
      setStoreName(settings.store_name || "");
      setStoreEmail(settings.store_email || "");
      setStorePhone(settings.store_phone || "");
      setStoreAddress(settings.store_address || "");
      setShippingInfo(settings.shipping_info || "");
      setReturnPolicy(settings.return_policy || "");
      setCancellationPolicy(settings.cancellation_policy || DEFAULT_CANCELLATION_POLICY);
      setLegalName(settings.legal_name || "");
      setGstin(settings.gstin || "");
      setRegisteredAddress(settings.registered_address || "");
      setDefaultHsn(settings.default_hsn || "");
      setBankDetails(settings.bank_details || "");
      setAnnouncement(settings.announcement_text || "");
      setCodEnabled(settings.cod_enabled ?? true);
      setGateway(settings.payment_gateway === "easebuzz" ? "easebuzz" : "razorpay");
      setLooksEnabled(settings.looks_enabled ?? false);
      setFestiveEnabled(settings.festive_enabled ?? false);
      setWholesaleEnabled(settings.wholesale_enabled ?? false);
      setCombosEnabled(settings.combos_enabled ?? false);
      if (settings.shipping_tiers && settings.shipping_tiers.length > 0) {
        setTiers(settings.shipping_tiers);
      }
    }
  }, [settings]);

  // A switch should behave like a switch: persist the moment it is flipped,
  // rather than silently waiting for the Save button further down the page.
  const toggleLooks = async () => {
    const next = !looksEnabled;
    setLooksEnabled(next);
    setSavingLooks(true);
    try {
      await updateSettings({ looks_enabled: next } as Partial<SiteSettings>);
      toast.success(next ? "Shop the Look is on" : "Shop the Look is off");
    } catch (err) {
      setLooksEnabled(!next);
      toast.error(err instanceof Error ? err.message : "Could not update Shop the Look");
    } finally {
      setSavingLooks(false);
    }
  };

  // Only one gateway takes online payments at a time. Saved on its own (not
  // with the form) because it changes live checkout the moment it lands.
  const switchGateway = async (next: PaymentGateway) => {
    if (next === gateway || savingGateway) return;
    const label = next === "easebuzz" ? "Easebuzz (Federal Bank)" : "Razorpay";
    if (!window.confirm(`Switch online payments to ${label}? Customers checking out from now on will pay through ${label}.`)) return;
    const prev = gateway;
    setGateway(next);
    setSavingGateway(true);
    try {
      await updateSettings({ payment_gateway: next } as Partial<SiteSettings>);
      toast.success(`Online payments now go through ${label}`);
    } catch (err) {
      setGateway(prev);
      toast.error(err instanceof Error ? err.message : "Could not switch payment gateway");
    } finally {
      setSavingGateway(false);
    }
  };

  // Column arrives with a migration; until then the switch is disabled.
  const hasFestiveColumn = !!settings && "festive_enabled" in settings;

  const toggleFestive = async () => {
    const next = !festiveEnabled;
    setFestiveEnabled(next);
    setSavingFestive(true);
    try {
      await updateSettings({ festive_enabled: next } as Partial<SiteSettings>);
      toast.success(next ? "Diwali section is on" : "Diwali section is off");
    } catch (err) {
      setFestiveEnabled(!next);
      toast.error(err instanceof Error ? err.message : "Could not update the Diwali section");
    } finally {
      setSavingFestive(false);
    }
  };

  const toggleWholesale = async () => {
    const next = !wholesaleEnabled;
    setWholesaleEnabled(next);
    setSavingWholesale(true);
    try {
      await updateSettings({ wholesale_enabled: next } as Partial<SiteSettings>);
      toast.success(next ? "Wholesale is on" : "Wholesale is off");
    } catch (err) {
      setWholesaleEnabled(!next);
      toast.error(err instanceof Error ? err.message : "Could not update Wholesale");
    } finally {
      setSavingWholesale(false);
    }
  };

  const toggleCombos = async () => {
    const next = !combosEnabled;
    setCombosEnabled(next);
    setSavingCombos(true);
    try {
      await updateSettings({ combos_enabled: next } as Partial<SiteSettings>);
      toast.success(next ? "Combos are on" : "Combos are off");
    } catch (err) {
      setCombosEnabled(!next);
      toast.error(err instanceof Error ? err.message : "Could not update Combos");
    } finally {
      setSavingCombos(false);
    }
  };

  // The column arrives with a migration; until then the box is read-only.
  const hasCancellationColumn = !!settings && "cancellation_policy" in settings;
  const hasBusinessColumns = !!settings && "gstin" in settings;
  const hasHsnColumn = !!settings && "default_hsn" in settings;
  const hasBankColumn = !!settings && "bank_details" in settings;

  const showInvoicePreview = (state: "Kerala" | "Karnataka") => {
    setInvoiceBusiness({ legal_name: legalName, gstin, registered_address: registeredAddress, default_hsn: defaultHsn, bank_details: bankDetails });
    previewInvoice(state);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateSettings({
        whatsapp_number: whatsappNumber,
        store_name: storeName,
        store_email: storeEmail,
        store_phone: storePhone,
        store_address: storeAddress,
        shipping_info: shippingInfo,
        return_policy: returnPolicy,
        ...(hasCancellationColumn ? { cancellation_policy: cancellationPolicy } : {}),
        ...(hasHsnColumn ? { default_hsn: defaultHsn.trim() } : {}),
        ...(hasBankColumn ? { bank_details: bankDetails.trim() } : {}),
        ...(hasBusinessColumns
          ? { legal_name: legalName.trim(), gstin: gstin.trim().toUpperCase(), registered_address: registeredAddress.trim() }
          : {}),
        announcement_text: announcement,
        cod_enabled: codEnabled,
        looks_enabled: looksEnabled,
        wholesale_enabled: wholesaleEnabled,
        combos_enabled: combosEnabled,
        shipping_tiers: tiers,
      } as Partial<SiteSettings>);
      toast.success("Settings saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <AdminShell>
        <div className="flex justify-center py-12">
          <Loader2 className="w-6 h-6 animate-spin text-coral" />
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell>
      <div className="space-y-6 max-w-2xl">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Store Settings</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">Configure your store details</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Payment Options */}
          <div className={cardClass}>
            <h2 className={cardTitleClass}>Payment Options</h2>
            <div>
              <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Online payment gateway</p>
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">Only one is live at a time. Switching applies immediately to new checkouts.</p>
              <div role="radiogroup" className="mt-3 grid grid-cols-2 gap-2">
                {([
                  { key: "razorpay", name: "Razorpay", note: "Current" },
                  { key: "easebuzz", name: "Easebuzz", note: "Federal Bank" },
                ] as const).map((g) => {
                  const active = gateway === g.key;
                  return (
                    <button
                      key={g.key}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      disabled={savingGateway}
                      onClick={() => switchGateway(g.key)}
                      className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left transition-colors disabled:opacity-60 ${
                        active
                          ? "border-coral bg-coral/5 ring-1 ring-coral"
                          : "border-gray-200 dark:border-gray-700 hover:border-gray-300 dark:hover:border-gray-600"
                      }`}
                    >
                      <span>
                        <span className="block text-sm font-medium text-gray-900 dark:text-white">{g.name}</span>
                        <span className="block text-xs text-gray-400 dark:text-gray-500">{g.note}</span>
                      </span>
                      {active && (savingGateway ? <Loader2 className="w-4 h-4 animate-spin text-coral" /> : <CheckCircle2 className="w-4 h-4 text-coral" />)}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">Cash on Delivery (COD)</p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">Allow customers to pay cash when the order is delivered</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={codEnabled}
                onClick={() => setCodEnabled(!codEnabled)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-coral focus:ring-offset-2 ${
                  codEnabled ? "bg-coral" : "bg-gray-200 dark:bg-gray-600"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    codEnabled ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Festive section */}
          <div className={cardClass}>
            <h2 className={cardTitleClass}>Diwali Section</h2>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Show &ldquo;Diwali Exclusive&rdquo; on the homepage
                </p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                  Festive block with the best-discounted products and a Guest List of categories.
                  Products are picked automatically from those with an MRP set. Saves the moment you flip it.
                </p>
                {!hasFestiveColumn && (
                  <p className="text-xs text-amber-600 mt-1">
                    Run the migration 20261024010000_festive_section.sql in Supabase to enable this switch.
                  </p>
                )}
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={festiveEnabled}
                onClick={toggleFestive}
                disabled={savingFestive || !hasFestiveColumn}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-coral focus:ring-offset-2 disabled:opacity-60 ${
                  festiveEnabled ? "bg-coral" : "bg-gray-200 dark:bg-gray-600"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    festiveEnabled ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Shop the Look */}
          <div className={cardClass}>
            <h2 className={cardTitleClass}>Shop the Look</h2>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Show Shop the Look on the site
                </p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                  Hides the homepage section and every look page. Saves the moment you flip it —
                  no need to press Save below.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={looksEnabled}
                onClick={toggleLooks}
                disabled={savingLooks}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-coral focus:ring-offset-2 disabled:opacity-60 ${
                  looksEnabled ? "bg-coral" : "bg-gray-200 dark:bg-gray-600"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    looksEnabled ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Combos */}
          <div className={cardClass}>
            <h2 className={cardTitleClass}>Combos</h2>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Show combo offers on the site
                </p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                  Hides every combo page and the homepage section while off. Saves the moment you
                  flip it.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={combosEnabled}
                onClick={toggleCombos}
                disabled={savingCombos}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-coral focus:ring-offset-2 disabled:opacity-60 ${
                  combosEnabled ? "bg-coral" : "bg-gray-200 dark:bg-gray-600"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    combosEnabled ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Wholesale */}
          <div className={cardClass}>
            <h2 className={cardTitleClass}>Wholesale</h2>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  Open the trade channel
                </p>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
                  Hides the wholesale catalogue, login and registration while off. Saves the moment
                  you flip it.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={wholesaleEnabled}
                onClick={toggleWholesale}
                disabled={savingWholesale}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none focus:ring-2 focus:ring-coral focus:ring-offset-2 disabled:opacity-60 ${
                  wholesaleEnabled ? "bg-coral" : "bg-gray-200 dark:bg-gray-600"
                }`}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                    wholesaleEnabled ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>

          {/* Shipping Tiers */}
          <div className={cardClass}>
            <h2 className={cardTitleClass}>Shipping Charges (flat tiers)</h2>
            <p className="text-xs text-gray-400 dark:text-gray-500 -mt-2">
              Customer pays a flat rate by cart size — the difference vs the real courier bill is absorbed by the brand.
            </p>
            <div className="space-y-2">
              {tiers.map((tier, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="text-sm text-gray-500 dark:text-gray-400 w-24 flex-shrink-0">
                    {i === 0 ? `Up to ${tier.max_items}` : `${(tiers[i - 1]?.max_items ?? 0) + 1}–${tier.max_items >= 99 ? "+" : tier.max_items}`} item{tier.max_items === 1 ? "" : "s"}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-gray-400">up to</span>
                    <input
                      type="number" min={1} value={tier.max_items}
                      onChange={(e) => setTiers(tiers.map((t, j) => j === i ? { ...t, max_items: parseInt(e.target.value) || 1 } : t))}
                      className={`${inputClass} w-20 text-center`}
                    />
                    <span className="text-xs text-gray-400">items →</span>
                    <span className="text-sm text-gray-500">₹</span>
                    <input
                      type="number" min={0} value={tier.rate}
                      onChange={(e) => setTiers(tiers.map((t, j) => j === i ? { ...t, rate: parseFloat(e.target.value) || 0 } : t))}
                      className={`${inputClass} w-24 text-center`}
                    />
                  </div>
                  {tiers.length > 1 && (
                    <button type="button" onClick={() => setTiers(tiers.filter((_, j) => j !== i))}
                      className="text-xs text-gray-400 hover:text-red-500">
                      Remove
                    </button>
                  )}
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setTiers([...tiers, { max_items: (tiers[tiers.length - 1]?.max_items ?? 0) + 2, rate: 0 }])}
              className="text-sm text-coral hover:underline"
            >
              + Add tier
            </button>
          </div>

          {/* Shipway */}
          <div className={cardClass}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className={cardTitleClass}>Shipway Backend</h2>
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                  Private credentials stay in Supabase. Shiprocket remains active until Shipway is ready.
                </p>
              </div>
              <Button type="button" variant="outline" onClick={checkShipway} disabled={checkingShipway}>
                {checkingShipway ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
                Check backend
              </Button>
            </div>
            {shipwayStatus && (
              <div className={`rounded-lg border p-4 ${shipwayStatus.ready_for_booking ? "border-green-200 bg-green-50 dark:border-green-900 dark:bg-green-950/20" : "border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/20"}`}>
                <div className="flex items-center gap-2 font-medium text-sm">
                  {shipwayStatus.ready_for_booking
                    ? <CheckCircle2 className="w-4 h-4 text-green-600" />
                    : <CircleAlert className="w-4 h-4 text-amber-600" />}
                  {shipwayStatus.ready_for_booking ? "Ready for a test shipment" : "Setup incomplete"}
                </div>
                {shipwayStatus.missing.length > 0 && (
                  <div className="mt-3">
                    <p className="text-xs text-gray-600 dark:text-gray-300 mb-1">Missing Supabase secrets:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {shipwayStatus.missing.map((name) => (
                        <code key={name} className="rounded bg-white/80 dark:bg-black/20 px-2 py-1 text-[11px]">{name}</code>
                      ))}
                    </div>
                  </div>
                )}
                {shipwayStatus.connection_error && (
                  <p className="mt-3 text-xs text-red-700 dark:text-red-300">{shipwayStatus.connection_error}</p>
                )}
                {shipwayStatus.warehouse && (() => {
                  const pickup = shipwayStatus.warehouse.available.find(
                    (item) => item.warehouse_id === shipwayStatus.warehouse?.warehouse_id,
                  );
                  return (
                    <p className="mt-3 text-xs text-gray-600 dark:text-gray-300">
                      Warehouse: {pickup?.title || shipwayStatus.warehouse.warehouse_id}
                      {pickup?.city ? `, ${pickup.city}` : ""}
                      {pickup?.pincode ? `, ${pickup.pincode}` : ""}. ID {shipwayStatus.warehouse.warehouse_id}.
                    </p>
                  );
                })()}
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-3">
                  Pickup {shipwayStatus.pickup_pincode}. Packaging {shipwayStatus.parcel_defaults.packaging_weight_kg} kg.
                  Minimum box {shipwayStatus.parcel_defaults.min_box_cm.join(" × ")} cm.
                </p>
                <p className="text-[11px] text-gray-400 dark:text-gray-500 mt-2">
                  Default warehouse is detected from Shipway. Warehouse ID secrets are optional overrides.
                </p>
              </div>
            )}
          </div>

          {/* Store Information */}
          <div className={cardClass}>
            <h2 className={cardTitleClass}>Store Information</h2>
            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className={labelClass}>Store Name</label>
                <input type="text" value={storeName} onChange={(e) => setStoreName(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Store Phone</label>
                <input type="text" value={storePhone} onChange={(e) => setStorePhone(e.target.value)} className={inputClass} />
              </div>
            </div>
            <div>
              <label className={labelClass}>Store Email</label>
              <input type="email" value={storeEmail} onChange={(e) => setStoreEmail(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Store Address</label>
              <textarea rows={2} value={storeAddress} onChange={(e) => setStoreAddress(e.target.value)} className={`${inputClass} resize-none`} />
            </div>
          </div>

          {/* WhatsApp */}
          <div className={cardClass}>
            <h2 className={cardTitleClass}>WhatsApp</h2>
            <div>
              <label className={labelClass}>WhatsApp Number</label>
              <input
                type="text" value={whatsappNumber} onChange={(e) => setWhatsappNumber(e.target.value)}
                className={inputClass} placeholder="918714090510"
              />
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Include country code without + (e.g., 918714090510)</p>
            </div>
          </div>

          {/* Business details (as per GST) */}
          <div className={cardClass}>
            <h2 className={cardTitleClass}>Business Details (as per GST)</h2>
            <p className="text-xs text-gray-400 dark:text-gray-500 -mt-2">
              Shown under Business Information on the Terms &amp; Conditions page and on printed tax invoices.
              Enter them exactly as on the GST certificate.
            </p>
            {!hasBusinessColumns && (
              <p className="text-xs text-amber-600">
                Run the migration 20261024020000_business_details.sql in Supabase to enable these fields.
              </p>
            )}
            <div>
              <label className={labelClass}>Legal business name</label>
              <input type="text" value={legalName} onChange={(e) => setLegalName(e.target.value)} disabled={!hasBusinessColumns} className={`${inputClass} disabled:opacity-60`} placeholder="As on GST certificate" />
            </div>
            <div>
              <label className={labelClass}>GSTIN</label>
              <input type="text" value={gstin} onChange={(e) => setGstin(e.target.value.toUpperCase())} disabled={!hasBusinessColumns} maxLength={15} className={`${inputClass} font-mono uppercase disabled:opacity-60`} placeholder="15-character GSTIN" />
            </div>
            <div>
              <label className={labelClass}>Registered address</label>
              <textarea rows={3} value={registeredAddress} onChange={(e) => setRegisteredAddress(e.target.value)} disabled={!hasBusinessColumns} className={`${inputClass} resize-y disabled:opacity-60`} placeholder="Principal place of business as on GST certificate" />
            </div>
            <div>
              <label className={labelClass}>Default HSN code</label>
              <input type="text" value={defaultHsn} onChange={(e) => setDefaultHsn(e.target.value.replace(/[^0-9]/g, ""))} disabled={!hasHsnColumn} maxLength={8} className={`${inputClass} font-mono disabled:opacity-60`} placeholder="e.g. 6211" />
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                Printed on invoices for products that don&apos;t have their own HSN code. Prices are taken as inclusive of 5% GST.
              </p>
            </div>
            <div>
              <label className={labelClass}>Bank details (B2B invoices)</label>
              <textarea rows={4} value={bankDetails} onChange={(e) => setBankDetails(e.target.value)} disabled={!hasBankColumn} className={`${inputClass} resize-y font-mono text-sm disabled:opacity-60`} placeholder={"Bank :\nBranch :\nBank IFSC :\nAccount No:"} />
              <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">Printed at the bottom of B2B invoices.</p>
            </div>
            <div>
              <label className={labelClass}>Invoice preview</label>
              <p className="text-xs text-gray-400 dark:text-gray-500 mb-2">
                Opens a sample invoice using the details above, saved or not, with the GST split for each case.
              </p>
              <div className="flex flex-wrap gap-2">
                {([["Kerala", "Inside Kerala (CGST + SGST)"], ["Karnataka", "Outside Kerala (IGST)"]] as const).map(([state, label]) => (
                  <Button key={state} type="button" variant="outline" size="sm" onClick={() => showInvoicePreview(state)}>
                    {label}
                  </Button>
                ))}
              </div>
            </div>
          </div>

          {/* Policies */}
          <div className={cardClass}>
            <h2 className={cardTitleClass}>Policies & Info</h2>
            <p className="text-xs text-gray-400 dark:text-gray-500 -mt-2">
              Shown on the Terms &amp; Conditions page (/return-policy). One point per line; short lines without a full stop become headings.
            </p>
            <div>
              <label className={labelClass}>Shipping Information</label>
              <textarea rows={8} value={shippingInfo} onChange={(e) => setShippingInfo(e.target.value)} className={`${inputClass} resize-y`} />
            </div>
            <div>
              <label className={labelClass}>Return Policy</label>
              <textarea rows={8} value={returnPolicy} onChange={(e) => setReturnPolicy(e.target.value)} className={`${inputClass} resize-y`} />
            </div>
            <div>
              <label className={labelClass}>Cancellation Policy</label>
              <textarea
                rows={8}
                value={cancellationPolicy}
                onChange={(e) => setCancellationPolicy(e.target.value)}
                disabled={!hasCancellationColumn}
                className={`${inputClass} resize-y disabled:opacity-60`}
              />
              {!hasCancellationColumn && (
                <p className="text-xs text-amber-600 mt-1">
                  Run the migration 20261024000000_cancellation_policy.sql in Supabase to enable this field.
                </p>
              )}
            </div>
          </div>

          {/* Announcement */}
          <div className={cardClass}>
            <h2 className={cardTitleClass}>Announcement Banner</h2>
            <div>
              <label className={labelClass}>Announcement Text</label>
              <input
                type="text" value={announcement} onChange={(e) => setAnnouncement(e.target.value)}
                className={inputClass} placeholder="Leave empty to hide banner"
              />
            </div>
          </div>

          <Button type="submit" variant="primary" size="lg" className="w-full" disabled={saving}>
            {saving ? (
              <><Loader2 className="w-4 h-4 animate-spin mr-2" /> Saving...</>
            ) : (
              <><Save className="w-4 h-4 mr-2" /> Save Settings</>
            )}
          </Button>
        </form>
      </div>
    </AdminShell>
  );
}
